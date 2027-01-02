import { Body, Controller, Get, Module, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { AuditLog, User, CollectorProfile, RecyclerProfile, Booking, Payment, Settlement, PurchaseOrder } from '../../database/entities';
import { In, Not } from 'typeorm';
import { IntegrationConfigService } from '../integration-center/integration-config.service';
import { IntegrationCenterModule } from '../integration-center/integration-center.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { IntegrationSettingsService } from '../integrations/integration-settings.service';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('api/v1/admin')
export class AdminController {
  constructor(
    private integrationConfig: IntegrationConfigService,
    private integrationSettings: IntegrationSettingsService,
  ) {}

  @Get('overview')
  async overview() {
    const [
      customers,
      activeCollectors,
      verifiedRecyclers,
      totalBookings,
      activePickups,
      completedBookings,
      pendingSettlements,
      purchaseOrders,
    ] = await Promise.all([
      User.count({ where: { role: 'CUSTOMER' } }),
      CollectorProfile.count({ where: { status: 'APPROVED' } }),
      RecyclerProfile.count({ where: { status: 'APPROVED' } }),
      Booking.count(),
      Booking.count({ where: { status: Not(In(['COMPLETED', 'CANCELLED', 'FAILED'])) } }),
      Booking.find({ where: { status: 'COMPLETED' } }),
      Settlement.count({ where: { status: 'PENDING' } }),
      PurchaseOrder.find(),
    ]);

    const totalScrapVolumeInr = (completedBookings as any[]).reduce((s: number, b: any) => s + (b.actualValueInr ?? 0), 0);
    const totalCo2SavedKg = (completedBookings as any[]).reduce((s: number, b: any) => s + (b.co2SavedKg ?? 0), 0);
    const b2bVolumeInr = (purchaseOrders as any[]).reduce((s: number, p: any) => s + (p.totalAmountInr ?? 0), 0);

    return {
      overview: {
        customers,
        activeCollectors,
        verifiedRecyclers,
        totalBookings,
        activePickups,
        completedCount: (completedBookings as any[]).length,
        totalScrapVolumeInr: Math.round(totalScrapVolumeInr * 100) / 100,
        totalCo2SavedKg: Math.round(totalCo2SavedKg * 100) / 100,
        b2bVolumeInr: Math.round(b2bVolumeInr * 100) / 100,
        pendingSettlements,
      },
    };
  }

  @Get('users')
  async listUsers() {
    const users = await User.find({ order: { createdAt: 'DESC' }, take: 100 });
    users.forEach((u: any) => (u.passwordHash = undefined));
    return { users };
  }

  @Patch('users/:id/status')
  async setUserStatus(@Param('id') id: string, @Body('status') status: 'ACTIVE' | 'SUSPENDED', @Req() req: any) {
    const user = await User.findOneBy({ id });
    if (!user) throw new Error('User not found');
    user.status = status;
    await user.save();
    await AuditLog.save(AuditLog.create({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: `USER_${status}`,
      targetType: 'User',
      targetId: id,
    }));
    return { user };
  }

  @Get('collectors')
  async listCollectors() {
    const collectors = await CollectorProfile.find({ order: { createdAt: 'DESC' } });
    return { collectors };
  }

  @Patch('collectors/:id/status')
  async setCollectorStatus(
    @Param('id') id: string,
    @Body('status') status: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
    @Req() req: any,
  ) {
    const collector = await CollectorProfile.findOneBy({ id });
    if (!collector) throw new Error('Collector not found');
    collector.status = status;
    if (status !== 'APPROVED') collector.isOnline = false;
    await collector.save();
    await AuditLog.save(AuditLog.create({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: `COLLECTOR_${status}`,
      targetType: 'CollectorProfile',
      targetId: id,
    }));
    return { collector };
  }

  @Get('recyclers')
  async listRecyclers() {
    const recyclers = await RecyclerProfile.find({ order: { createdAt: 'DESC' } });
    return { recyclers };
  }

  @Patch('recyclers/:id/status')
  async setRecyclerStatus(
    @Param('id') id: string,
    @Body('status') status: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
    @Req() req: any,
  ) {
    const recycler = await RecyclerProfile.findOneBy({ id });
    if (!recycler) throw new Error('Recycler not found');
    recycler.status = status;
    await recycler.save();
    await AuditLog.save(AuditLog.create({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: `RECYCLER_${status}`,
      targetType: 'RecyclerProfile',
      targetId: id,
    }));
    return { recycler };
  }

  @Get('finance')
  async finance() {
    const [payments, settlements] = await Promise.all([
      Payment.find({ order: { createdAt: 'DESC' }, take: 100 }),
      Settlement.find({ order: { createdAt: 'DESC' }, take: 100 }),
    ]);
    return { payments, settlements };
  }

  @Post('settlements/:id/process')
  async processSettlement(@Param('id') id: string, @Req() req: any) {
    const settlement = await Settlement.findOneBy({ id });
    if (!settlement) throw new Error('Settlement not found');
    settlement.status = 'PROCESSED';
    settlement.payoutReference = `UTR-${Date.now()}`;
    await settlement.save();
    await AuditLog.save(AuditLog.create({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: 'PROCESS_SETTLEMENT',
      targetType: 'Settlement',
      targetId: id,
    }));
    return { settlement };
  }

  @Get('audit-logs')
  async auditLogs() {
    const logs = await AuditLog.find({ order: { createdAt: 'DESC' }, take: 100 });
    return { logs };
  }
}
@Module({
  imports: [IntegrationCenterModule, IntegrationsModule],
  controllers: [AdminController],
})export class AdminModule {}
