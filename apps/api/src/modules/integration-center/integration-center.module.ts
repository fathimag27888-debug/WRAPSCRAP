import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Model } from 'mongoose';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { UserDoc } from '../../database/schemas';
import { IntegrationsModule } from '../integrations/integrations.module';
import { IntegrationConfigService } from './integration-config.service';
import { IntegrationTestersService } from './integration-testers.service';
import { NotificationEngineService } from './notification-engine.service';
import { PROVIDER_IDS } from './providers';

function asObject(body: unknown): Record<string, unknown> {
  if (body === undefined || body === null) return {};
  if (typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Request body must be a JSON object');
  }
  return body as Record<string, unknown>;
}

@ApiTags('admin-integration-center')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN')
@Controller('api/v1/admin/integrations')
export class IntegrationCenterController {
  constructor(
    private service: IntegrationConfigService,
    @InjectModel(UserDoc.name) private userModel: Model<UserDoc>,
  ) {}

  @Get()
  async list() {
    const integrations = await this.service.list();
    return {
      integrations,
      providers: PROVIDER_IDS,
      encryption: 'AES-256-GCM',
    };
  }

  @Get('health')
  health() {
    return this.service.getHealth();
  }

  @Get('logs')
  logs(@Query('provider') provider?: string, @Query('limit') limit?: string) {
    if (provider && !PROVIDER_IDS.includes(provider) && provider !== 'notification') {
      throw new BadRequestException('Unknown provider filter');
    }
    return this.service
      .getLogs(Number(limit || 100), provider)
      .then((logs) => ({ logs }));
  }

  @Post('test-email')
  async testEmailEndpoint(@Body() rawBody: unknown, @Req() req: any) {
    const body = asObject(rawBody);
    if (body.to !== undefined && (typeof body.to !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.to))) {
      throw new BadRequestException('A valid "to" email address is required');
    }
    const provider = String(body.provider || 'brevo-email');
    if (!['brevo-email', 'brevo-smtp'].includes(provider)) {
      throw new BadRequestException('provider must be brevo-email or brevo-smtp');
    }
    let to = typeof body.to === 'string' ? body.to.trim() : '';
    if (!to) {
      const admin = await this.userModel.findById(req.user.sub).select('email');
      to = admin?.email || '';
    }
    if (!to) throw new BadRequestException('Add an email address to your admin account or pass "to"');
    return this.service.test(provider, {}, req.user.sub, { sendTo: to });
  }

  @Post('test-sms')
  async testSmsEndpoint(@Body() rawBody: unknown, @Req() req: any) {
    const body = asObject(rawBody);
    let to = typeof body.to === 'string' ? body.to.trim() : '';
    if (!to) {
      const admin = await this.userModel.findById(req.user.sub).select('phone');
      to = admin?.phone || '';
    }
    if (!to) throw new BadRequestException('Add a phone number to your admin account or pass "to"');
    return this.service.test('brevo-sms', {}, req.user.sub, { sendTo: to });
  }

  @Post('razorpay/test')
  testRazorpayEndpoint(@Body() rawBody: unknown, @Req() req: any) {
    const body = asObject(rawBody);
    return this.service.test('razorpay', body, req.user.sub);
  }

  @Get(':provider')
  get(@Param('provider') provider: string) {
    return this.service.get(provider);
  }

  @Post(':provider/test')
  test(@Param('provider') provider: string, @Body() rawBody: unknown, @Req() req: any) {
    const body = asObject(rawBody);
    const sendTo = typeof body.sendTo === 'string' && body.sendTo.trim() ? body.sendTo.trim() : undefined;
    const fields = { ...body };
    delete fields.sendTo;
    return this.service.test(provider, fields, req.user.sub, { sendTo });
  }

  @Post(':provider/configure')
  configure(@Param('provider') provider: string, @Body() rawBody: unknown, @Req() req: any) {
    return this.service.configure(provider, asObject(rawBody), req.user.sub, { action: 'configure' });
  }

  @Patch(':provider')
  patch(@Param('provider') provider: string, @Body() rawBody: unknown, @Req() req: any) {
    return this.service.configure(provider, asObject(rawBody), req.user.sub, {
      partial: true,
      action: 'update',
    });
  }

  @Post(':provider/activate')
  activate(@Param('provider') provider: string, @Body() rawBody: unknown, @Req() req: any) {
    return this.service.activate(provider, asObject(rawBody), req.user.sub);
  }

  @Post(':provider/deactivate')
  deactivate(@Param('provider') provider: string, @Req() req: any) {
    return this.service.deactivate(provider, req.user.sub);
  }

  @Post(':provider/rotate-secret')
  rotateSecret(@Param('provider') provider: string, @Body() rawBody: unknown, @Req() req: any) {
    return this.service.rotateSecret(provider, asObject(rawBody), req.user.sub);
  }
}

@Module({
  imports: [IntegrationsModule],
  controllers: [IntegrationCenterController],
  providers: [IntegrationConfigService, IntegrationTestersService, NotificationEngineService],
  exports: [IntegrationConfigService, IntegrationTestersService, NotificationEngineService],
})
export class IntegrationCenterModule {}
