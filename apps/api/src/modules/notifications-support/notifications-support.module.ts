import { Body, Controller, Get, Module, Post, Req, UseGuards } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Model, Types } from 'mongoose';
import { JwtAuthGuard } from '../../common/guards';
import { BookingDoc, ComplaintDoc, NotificationDoc } from '../../database/schemas';
import { IntegrationSettingsService } from '../integrations/integration-settings.service';
import { IntegrationsModule } from '../integrations/integrations.module';

@ApiTags('notifications-support')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1')
export class NotificationsSupportController {
  constructor(
    @InjectModel(NotificationDoc.name) private notificationModel: Model<NotificationDoc>,
    @InjectModel(BookingDoc.name) private bookingModel: Model<BookingDoc>,
    @InjectModel(ComplaintDoc.name) private complaintModel: Model<ComplaintDoc>,
    private integrations: IntegrationSettingsService,
  ) {}

  @Get('notifications')
  async listNotifications(@Req() req: any) {
    const notifications = await this.notificationModel
      .find({ userId: new Types.ObjectId(req.user.sub) })
      .sort({ createdAt: -1 })
      .limit(50);
    return { notifications };
  }

  @Post('support/ai-classify')
  classifyWaste(@Body() body: { description?: string; imageUrl?: string }) {
    const text = (body.description || '').toLowerCase();
    let categoryGroup = 'OTHER';
    let recyclability = 'CHECK_WITH_COLLECTOR';
    let guidance = 'Keep dry and segregated for inspection.';

    if (text.includes('paper') || text.includes('cardboard') || text.includes('book')) {
      categoryGroup = 'PAPER';
      recyclability = 'HIGHLY_RECYCLABLE';
      guidance = 'Keep dry and bundle flat; avoid oil stains.';
    } else if (text.includes('bottle') || text.includes('plastic') || text.includes('pet')) {
      categoryGroup = 'PLASTIC';
      recyclability = 'RECYCLABLE';
      guidance = 'Rinse and crush bottles before pickup.';
    } else if (text.includes('copper') || text.includes('iron') || text.includes('aluminium')) {
      categoryGroup = 'METALS';
      recyclability = 'HIGHLY_RECYCLABLE';
      guidance = 'High scrap value; keep separated by metal type.';
    } else if (text.includes('laptop') || text.includes('phone') || text.includes('battery')) {
      categoryGroup = 'ELECTRONIC_WASTE';
      recyclability = 'CERTIFIED_EWASTE_RECYCLING';
      guidance = 'Do not crush batteries; wipe personal data before handover.';
    }

    return {
      isEstimate: true,
      note: 'AI outputs are estimates, not authoritative pricing or safety determinations.',
      categoryGroup,
      recyclability,
      guidance,
    };
  }

  async ruleBasedReply(message: string, userId?: string): Promise<string> {
    const q = (message || '').toLowerCase();
    if (q.includes('booking') || q.includes('status') || q.includes('pickup')) {
      if (userId) {
        try {
          const latest = await this.bookingModel
            .findOne({ customerId: new Types.ObjectId(userId) })
            .sort({ createdAt: -1 });
          if (latest) {
            return `Your latest booking ${latest.bookingRef} is currently ${latest.status.replace(/_/g, ' ')}. Estimated value: ₹${latest.estimatedValueInr}.`;
          }
        } catch {
          // ignore
        }
      }
      return 'You do not have any bookings yet. Head to Book Pickup to schedule one!';
    }
    if (q.includes('price') || q.includes('rate')) {
      return 'Rates vary by city (Mysuru, Bengaluru, Mangaluru) and material grade. Check the Material Pricing page for live ₹/kg rates.';
    }
    return 'I can help you check booking status, explain recycling rates, or escalate a complaint to WRAPSCRAP Support.';
  }

  async callGemini(message: string, userId?: string): Promise<string> {
    const config = await this.integrations.getConfig();
    if (!config.geminiApiKey) {
      return this.ruleBasedReply(message, userId);
    }

    const systemPrompt =
      'You are WRAPSCRAP AI, a helpful recycling and waste management assistant for the WRAPSCRAP marketplace platform. Answer questions about bookings, rates, recycling guidelines, and sustainability. Keep answers concise and helpful. Do not make up pricing or authoritative determinations. Output only the reply text, no markdown formatting.';

    const payload = {
      contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nUser message: ${message}` }] }],
      // Gemini 3.x models use tokens for internal reasoning, so keep a larger output budget.
      generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
    };

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${config.geminiModel || 'gemini-3.8-flash'}:generateContent?key=${config.geminiApiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (res.ok && data?.candidates?.[0]?.content?.parts?.[0]?.text) {
        return data.candidates[0].content.parts[0].text.trim();
      }
      return this.ruleBasedReply(message, userId);
    } catch (err) {
      console.error('Gemini API error:', err);
      return this.ruleBasedReply(message, userId);
    }
  }

  @Post('support/assistant')
  async assistant(@Body('message') message: string, @Req() req: any) {
    const reply = await this.callGemini(message, req?.user?.sub);
    return { reply };
  }

  @Post('support/complaints')
  async createComplaint(
    @Body() body: { bookingRef?: string; subject: string; description: string },
    @Req() req: any,
  ) {
    const complaint = await this.complaintModel.create({
      userId: new Types.ObjectId(req.user.sub),
      bookingRef: body.bookingRef,
      subject: body.subject,
      description: body.description,
    });
    return { complaint };
  }
}

@Module({
  imports: [IntegrationsModule],
  controllers: [NotificationsSupportController],
})
export class NotificationsSupportModule {}
