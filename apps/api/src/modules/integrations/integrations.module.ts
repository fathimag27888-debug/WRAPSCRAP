import { BadRequestException, Body, Controller, Get, Module, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Model } from 'mongoose';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { UserDoc } from '../../database/schemas';
import { BillingService } from './billing.service';
import { IntegrationSettingsService } from './integration-settings.service';
import { MessagingService } from './messaging.service';

@ApiTags('admin-integrations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN')
@Controller('api/v1/admin')
export class IntegrationsAdminController {
  constructor(
    private settings: IntegrationSettingsService,
    private messaging: MessagingService,
    private billing: BillingService,
    @InjectModel(UserDoc.name) private userModel: Model<UserDoc>,
  ) {}

  // Legacy settings summary kept for older clients. The full Integration Center
  // endpoints live in IntegrationCenterModule under /admin/integrations.
  @Get('integrations/legacy')
  getSettings() {
    return this.settings.getPublicSettings();
  }

  @Patch('integrations')
  updateSettings(@Body() body: Record<string, unknown>, @Req() req: any) {
    return this.settings.updateSettings(body ?? {}, req.user.sub);
  }

  @Post('integrations/test/email')
  async testEmail(@Body('to') to: string | undefined, @Req() req: any) {
    const config = await this.settings.getConfig(true);
    const admin = await this.userModel.findById(req.user.sub).select('email phone name');
    const target = (to || admin?.email || '').trim();
    if (!target) return { ok: false, message: 'Add an email address to the admin account or type one to test.' };
    try {
      const sent = await this.messaging.sendEmail(config, {
        to: target,
        subject: 'WRAPSCRAP email test',
        html: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;">
          <h2 style="color:#0f5132;margin:0 0 8px;">Brevo email is connected</h2>
          <p>This test message was sent from the WRAPSCRAP admin portal.</p>
          <p style="color:#5c6f66;">Transport: ${config.brevoSmtpUser ? 'Brevo SMTP relay' : 'Brevo email API'}</p>
        </div>`,
      });
      return { ok: true, to: target, via: sent.via, messageId: sent.messageId, message: `Test email sent to ${target}.` };
    } catch (err: any) {
      return { ok: false, message: err?.message || 'Test email failed' };
    }
  }

  @Post('integrations/test/sms')
  async testSms(@Body('to') to: string | undefined, @Req() req: any) {
    const config = await this.settings.getConfig(true);
    const admin = await this.userModel.findById(req.user.sub).select('phone email name');
    const target = (to || admin?.phone || '').trim();
    if (!target) return { ok: false, message: 'Add a phone number to the admin account or type one to test.' };
    try {
      const sent = await this.messaging.sendSms(config, {
        to: target,
        content: 'WRAPSCRAP: Your Brevo SMS connection is working. This is a test message.',
      });
      return { ok: true, to: target, messageId: sent.messageId, message: `Test SMS sent to ${target}.` };
    } catch (err: any) {
      return { ok: false, message: err?.message || 'Test SMS failed' };
    }
  }

  @Post('integrations/test/gemini')
  async testGemini() {
    const config = await this.settings.getConfig(true);
    try {
      const result = await this.messaging.testGemini(config);
      return { ok: true, ...result, message: `Gemini replied: ${result.reply}` };
    } catch (err: any) {
      return { ok: false, message: err?.message || 'Gemini check failed' };
    }
  }

  @Post('integrations/test/razorpay')
  async testRazorpay() {
    const config = await this.settings.getConfig(true);
    try {
      const result = await this.messaging.testRazorpay(config);
      return { ok: true, ...result, message: `Razorpay ${result.mode} keys are valid.` };
    } catch (err: any) {
      return { ok: false, message: err?.message || 'Razorpay check failed' };
    }
  }

  @Get('invoices')
  async listInvoices() {
    return { invoices: await this.billing.listInvoices(100) };
  }

  @Get('invoices/:id')
  getInvoice(@Param('id') id: string) {
    return this.billing.getInvoiceHtml(id);
  }

  @Post('invoices/generate')
  generateInvoice(@Body('bookingId') bookingId: string) {
    if (!bookingId) throw new BadRequestException('bookingId is required');
    return this.billing.generateInvoiceForBooking(String(bookingId));
  }

  @Post('invoices/:id/send')
  sendInvoiceEmail(@Param('id') id: string, @Body('to') to?: string) {
    return this.billing.sendInvoiceEmail(id, to);
  }

  @Post('invoices/:id/resend')
  resendInvoice(@Param('id') id: string, @Body('to') to?: string) {
    return this.billing.resendInvoice(id, to);
  }
}

@ApiTags('customer-invoices')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/invoices')
export class CustomerInvoicesController {
  constructor(private billing: BillingService) {}

  @Get()
  async list(@Req() req: any) {
    return { invoices: await this.billing.listInvoicesForCustomer(req.user.sub) };
  }

  @Get(':id')
  get(@Param('id') id: string, @Req() req: any) {
    return this.billing.getInvoiceForCustomer(req.user.sub, id);
  }

  @Post('booking/:bookingId')
  generate(@Param('bookingId') bookingId: string, @Req() req: any) {
    return this.billing.generateInvoiceForBooking(bookingId, req.user.sub);
  }
}

@Module({
  controllers: [IntegrationsAdminController, CustomerInvoicesController],
  providers: [IntegrationSettingsService, MessagingService, BillingService],
  exports: [IntegrationSettingsService, MessagingService, BillingService],
})
export class IntegrationsModule {}
