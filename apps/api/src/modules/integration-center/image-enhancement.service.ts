import { BadRequestException, Injectable, Module, Post, Body, Req, UseGuards, Controller, ServiceUnavailableException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Model } from 'mongoose';
import { JwtAuthGuard } from '../../common/guards';
import { decryptJson, sanitizeErrorMessage } from '../../common/secrets';
import { IntegrationConfigDoc, IntegrationLogDoc } from '../../database/schemas';
import { IntegrationCenterModule } from './integration-center.module';

/**
 * Adapter based image enhancement. Reads the active, validated image-enhancement
 * integration. Remini is not supported because its public API was discontinued.
 */
@Injectable()
export class ImageEnhancementService {
  constructor(
    @InjectModel(IntegrationConfigDoc.name) private configModel: Model<IntegrationConfigDoc>,
    @InjectModel(IntegrationLogDoc.name) private logModel: Model<IntegrationLogDoc>,
  ) {}

  async enhance(input: { imageUrl: string; consent: boolean; userId?: string }) {
    if (!input.consent) {
      throw new BadRequestException('Explicit consent is required before sending a photo to an external provider.');
    }
    if (!input.imageUrl || !/^https?:\/\//.test(input.imageUrl)) {
      throw new BadRequestException('A public http(s) imageUrl is required');
    }
    const doc = await this.configModel.findOne({ provider: 'image-enhancement', isEnabled: true, isValidated: true });
    if (!doc) {
      throw new ServiceUnavailableException('Image enhancement is not configured and activated.');
    }
    const pub = (doc.publicConfiguration || {}) as Record<string, any>;
    const creds = decryptJson<Record<string, string>>(doc.encryptedCredentials as any);
    const provider = String(pub.provider || 'remini');
    if (provider === 'remini') {
      throw new ServiceUnavailableException("Remini's public API is discontinued. Configure a supported provider.");
    }
    const endpoint = String(pub.endpoint || '').trim();
    const apiKey = String(creds.apiKey || '').trim();
    if (!endpoint || !apiKey) {
      throw new ServiceUnavailableException('Image enhancement provider endpoint or key is missing.');
    }
    const authMethod = String(pub.authMethod || 'api-key-header');
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (authMethod === 'bearer') headers.Authorization = `Bearer ${apiKey}`;
    else if (authMethod === 'api-key-header') headers['x-api-key'] = apiKey;
    const url = authMethod === 'query' ? `${endpoint}${endpoint.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(apiKey)}` : endpoint;

    const started = Date.now();
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ image_url: input.imageUrl }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok) {
        const message = sanitizeErrorMessage(data?.message || data?.error || `Provider error (${res.status})`, [apiKey]);
        await this.log(input.userId, 'failure', message, { status: res.status, ms: Date.now() - started });
        throw new BadRequestException(message);
      }
      const resultField = String(pub.resultField || 'resultUrl');
      const statusField = String(pub.statusField || 'status');
      const resultUrl = data?.[resultField] || data?.resultUrl || data?.url || data?.output_url;
      if (!resultUrl) {
        await this.log(input.userId, 'failure', 'Provider response did not include a result URL', { ms: Date.now() - started });
        throw new BadRequestException('Provider response did not include a result URL');
      }
      await this.log(input.userId, 'success', 'Image enhancement completed', { ms: Date.now() - started });
      return { provider, resultUrl: String(resultUrl), processingStatus: String(data?.[statusField] || 'completed') };
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      const message = sanitizeErrorMessage(err, [apiKey]);
      await this.log(input.userId, 'failure', message, { ms: Date.now() - started });
      throw new BadRequestException(`Image enhancement failed: ${message}`);
    }
  }

  private async log(actorId: string | undefined, outcome: 'success' | 'failure', message: string, metadata: Record<string, unknown>) {
    await this.logModel
      .create({ provider: 'image-enhancement', action: 'enhance', outcome, message, metadata, actorId })
      .catch(() => undefined);
  }
}

@ApiTags('image-enhancement')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/images')
export class ImageEnhancementController {
  constructor(private service: ImageEnhancementService) {}

  @Post('enhance')
  enhance(@Body() body: { imageUrl?: string; consent?: boolean }, @Req() req: any) {
    return this.service.enhance({
      imageUrl: String(body?.imageUrl || ''),
      consent: body?.consent === true,
      userId: req.user?.sub,
    });
  }
}

@Module({
  imports: [IntegrationCenterModule],
  controllers: [ImageEnhancementController],
  providers: [ImageEnhancementService],
  exports: [ImageEnhancementService],
})
export class ImageEnhancementModule {}
