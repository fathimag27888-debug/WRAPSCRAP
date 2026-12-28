import { Controller, Get, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { env } from './config/env';
import { DatabaseModelsModule } from './database/database.module';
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
  @Get()
  health() {
    return { status: 'ok', service: 'wrapscrap-api', timezone: 'Asia/Kolkata' };
  }
}

@Module({
  imports: [
    ...(process.env.NODE_ENV === 'test' ? [] : [MongooseModule.forRoot(env.mongodbUri)]),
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
})
export class AppModule {}
