import { Controller, Get, Module, Post } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { env } from './config/env';
import { DatabaseModelsModule } from './database/database.module';
import { DatabaseMonitorService } from './database/database-monitor.service';
import { ErrorMonitorService } from './common/error-monitor.service';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { AuthModule } from './modules/auth/auth.module';
import { WastePricingModule } from './modules/waste-pricing/waste-pricing.module';
import { BookingsDispatchModule } from './modules/bookings-dispatch/bookings-dispatch.module';
import { PaymentsWalletModule } from './modules/payments-wallet/payments-wallet.module';
import { CollectorsModule } from './modules/collectors/collectors.module';
import { RecyclersMarketplaceModule } from './modules/recyclers-marketplace/recyclers-marketplace.module';
import { NotificationsSupportModule } from './modules/notifications-support/notifications-support.module';
import { AdminModule } from './modules/admin/admin.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { IntegrationCenterModule } from './modules/integration-center/integration-center.module';
import { ImageEnhancementModule } from './modules/integration-center/image-enhancement.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly databaseMonitor: DatabaseMonitorService,
    private readonly errorMonitor: ErrorMonitorService,
  ) {}

  @Get()
  health() {
    const db = this.databaseMonitor.getState();
    const errors = this.errorMonitor.getState();
    return {
      status: db.connected ? 'ok' : 'degraded',
      service: 'wrapscrap-api',
      timezone: 'Asia/Kolkata',
      database: { connected: db.connected },
      monitor: {
        active: errors.monitoring,
        totalErrors: errors.totalErrors,
        autoRecoveries: errors.autoRecoveries,
      },
    };
  }

  @Get('database')
  databaseHealth() {
    const db = this.databaseMonitor.getState();
    return { status: db.connected ? 'connected' : 'disconnected', ...db };
  }

  @Get('database/recover')
  async recoverDatabase() {
    const connected = await this.databaseMonitor.runCheck();
    return { ...this.databaseMonitor.getState(), connected };
  }

  @Get('errors')
  errors() {
    return this.errorMonitor.getState();
  }

  @Get('errors/recover')
  async recoverErrors() {
    const fixed = await this.errorMonitor.runRecoveryNow();
    return { fixed, ...this.errorMonitor.getState() };
  }

  @Post('errors/clear')
  clearErrors() {
    this.errorMonitor.clear();
    return this.errorMonitor.getState();
  }
}

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DATABASE_URL || env.databaseUrl,
      autoLoadEntities: true,
      synchronize: true,
      ssl: false,
      retryAttempts: 10,
      retryDelay: 3000,
    }),
    DatabaseModelsModule,
    AuthModule,
    WastePricingModule,
    BookingsDispatchModule,
    PaymentsWalletModule,
    CollectorsModule,
    RecyclersMarketplaceModule,
    NotificationsSupportModule,
    AdminModule,
    IntegrationsModule,
    IntegrationCenterModule,
    ImageEnhancementModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
})
export class AppModule {}
