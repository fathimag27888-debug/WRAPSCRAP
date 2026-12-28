import { Body, Controller, Get, Module, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Model } from 'mongoose';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import {
  AuditLogDoc,
  BookingDoc,
  CollectorProfileDoc,
  PaymentDoc,
  PurchaseOrderDoc,
  RecyclerProfileDoc,
  SettlementDoc,
  UserDoc,
} from '../../database/schemas';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('api/v1/admin')
export class AdminController {
  constructor(
    @InjectModel(UserDoc.name) private userModel: Model<UserDoc>,
    @InjectModel(CollectorProfileDoc.name) private collectorModel: Model<CollectorProfileDoc>,
    @InjectModel(RecyclerProfileDoc.name) private recyclerModel: Model<RecyclerProfileDoc>,
    @InjectModel(BookingDoc.name) private bookingModel: Model<BookingDoc>,
    @InjectModel(PaymentDoc.name) private paymentModel: Model<PaymentDoc>,
    @InjectModel(SettlementDoc.name) private settlementModel: Model<SettlementDoc>,
    @InjectModel(PurchaseOrderDoc.name) private poModel: Model<PurchaseOrderDoc>,
    @InjectModel(AuditLogDoc.name) private auditModel: Model<AuditLogDoc>,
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
      this.userModel.countDocuments({ role: 'CUSTOMER' }),
      this.collectorModel.countDocuments({ status: 'APPROVED' }),
      this.recyclerModel.countDocuments({ status: 'APPROVED' }),
      this.bookingModel.countDocuments(),
      this.bookingModel.countDocuments({ status: { $nin: ['COMPLETED', 'CANCELLED', 'FAILED'] } }),
      this.bookingModel.find({ status: 'COMPLETED' }).select('actualValueInr co2SavedKg'),
      this.settlementModel.countDocuments({ status: 'PENDING' }),
      this.poModel.find().select('totalAmountInr'),
    ]);

    const totalScrapVolumeInr = completedBookings.reduce((s: number, b: any) => s + (b.actualValueInr ?? 0), 0);
    const totalCo2SavedKg = completedBookings.reduce((s: number, b: any) => s + (b.co2SavedKg ?? 0), 0);
    const b2bVolumeInr = purchaseOrders.reduce((s: number, p: any) => s + (p.totalAmountInr ?? 0), 0);

    return {
      overview: {
        customers,
        activeCollectors,
        verifiedRecyclers,
        totalBookings,
        activePickups,
        completedCount: completedBookings.length,
        totalScrapVolumeInr: Math.round(totalScrapVolumeInr * 100) / 100,
        totalCo2SavedKg: Math.round(totalCo2SavedKg * 100) / 100,
        b2bVolumeInr: Math.round(b2bVolumeInr * 100) / 100,
        pendingSettlements,
      },
    };
  }

  @Get('users')
  async listUsers() {
    const users = await this.userModel.find().select('-passwordHash').sort({ createdAt: -1 }).limit(100);
    return { users };
  }

  @Patch('users/:id/status')
  async setUserStatus(@Param('id') id: string, @Body('status') status: 'ACTIVE' | 'SUSPENDED', @Req() req: any) {
    const user = await this.userModel.findByIdAndUpdate(id, { status }, { new: true }).select('-passwordHash');
    await this.auditModel.create({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: `USER_${status}`,
      targetType: 'User',
      targetId: id,
    });
    return { user };
  }

  @Get('collectors')
  async listCollectors() {
    const collectors = await this.collectorModel
      .find()
      .populate('userId', 'name phone email')
      .sort({ createdAt: -1 });
    return { collectors };
  }

  @Patch('collectors/:id/status')
  async setCollectorStatus(
    @Param('id') id: string,
    @Body('status') status: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
    @Req() req: any,
  ) {
    const collector = await this.collectorModel.findByIdAndUpdate(
      id,
      { status, ...(status !== 'APPROVED' ? { isOnline: false } : {}) },
      { new: true },
    );
    await this.auditModel.create({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: `COLLECTOR_${status}`,
      targetType: 'CollectorProfile',
      targetId: id,
    });
    return { collector };
  }

  @Get('recyclers')
  async listRecyclers() {
    const recyclers = await this.recyclerModel
      .find()
      .populate('userId', 'name phone email')
      .sort({ createdAt: -1 });
    return { recyclers };
  }

  @Patch('recyclers/:id/status')
  async setRecyclerStatus(
    @Param('id') id: string,
    @Body('status') status: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
    @Req() req: any,
  ) {
    const recycler = await this.recyclerModel.findByIdAndUpdate(id, { status }, { new: true });
    await this.auditModel.create({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: `RECYCLER_${status}`,
      targetType: 'RecyclerProfile',
      targetId: id,
    });
    return { recycler };
  }

  @Get('finance')
  async finance() {
    const [payments, settlements] = await Promise.all([
      this.paymentModel.find().sort({ createdAt: -1 }).limit(100),
      this.settlementModel.find().sort({ createdAt: -1 }).limit(100),
    ]);
    return { payments, settlements };
  }

  @Post('settlements/:id/process')
  async processSettlement(@Param('id') id: string, @Req() req: any) {
    const settlement = await this.settlementModel.findByIdAndUpdate(
      id,
      { status: 'PROCESSED', payoutReference: `UTR-${Date.now()}` },
      { new: true },
    );
    await this.auditModel.create({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: 'PROCESS_SETTLEMENT',
      targetType: 'Settlement',
      targetId: id,
    });
    return { settlement };
  }

  @Get('audit-logs')
  async auditLogs() {
    const logs = await this.auditModel.find().sort({ createdAt: -1 }).limit(100);
    return { logs };
  }
}

@Module({
  controllers: [AdminController],
})
export class AdminModule {}
