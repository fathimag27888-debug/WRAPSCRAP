import { Module } from '@nestjs/common';
import { IntegrationCenterModule } from '../integration-center/integration-center.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [IntegrationsModule, IntegrationCenterModule],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
