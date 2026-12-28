import * as crypto from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Model, Types } from 'mongoose';
import { BOOKING_TRANSITIONS } from '@wrapscrap/config';
import { createBookingSchema, submitValuationSchema } from '@wrapscrap/validation';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { validateCoupon } from '../../common/coupons';
import { RedisService } from '../../common/redis.service';
import { ZodValidationPipe } from '../../common/zod.pipe';
import {
  AssignmentDoc,
  BookingDoc,
  CollectorProfileDoc,
  CouponDoc,
  CustomerProfileDoc,
  InventoryBatchDoc,
  NotificationDoc,
  PickupEventDoc,
  PricingRuleDoc,
  ReviewDoc,
  UserDoc,
  WasteMaterialDoc,
  WeightRecordDoc,
} from '../../database/schemas';
import { PaymentsService, PaymentsWalletModule } from '../payments-wallet/payments-wallet.module';
import { EventsGateway } from '../realtime/events.gateway';
import { IntegrationCenterModule } from '../integration-center/integration-center.module';
import { NotificationEngineService } from '../integration-center/notification-engine.service';
import { env } from '../../config/env';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

@Injectable()
export class BookingsDispatchService {
  constructor(
    @InjectModel(BookingDoc.name) private bookingModel: Model<BookingDoc>,
    @InjectModel(WasteMaterialDoc.name) private materialModel: Model<WasteMaterialDoc>,
    @InjectModel(PricingRuleDoc.name) private pricingModel: Model<PricingRuleDoc>,
    @InjectModel(CollectorProfileDoc.name) private collectorModel: Model<CollectorProfileDoc>,
    @InjectModel(CustomerProfileDoc.name) private customerProfileModel: Model<CustomerProfileDoc>,
    @InjectModel(AssignmentDoc.name) private assignmentModel: Model<AssignmentDoc>,
    @InjectModel(PickupEventDoc.name) private eventModel: Model<PickupEventDoc>,
    @InjectModel(WeightRecordDoc.name) private weightModel: Model<WeightRecordDoc>,
    @InjectModel(InventoryBatchDoc.name) private inventoryModel: Model<InventoryBatchDoc>,
    @InjectModel(NotificationDoc.name) private notificationModel: Model<NotificationDoc>,
    @InjectModel(ReviewDoc.name) private reviewModel: Model<ReviewDoc>,
    @InjectModel(CouponDoc.name) private couponModel: Model<CouponDoc>,
    @InjectModel(UserDoc.name) private userModel: Model<UserDoc>,
    private redis: RedisService,
    private payments: PaymentsService,
    private gateway: EventsGateway,
    private notifications: NotificationEngineService,
  ) {}

  private async notifyCustomer(booking: any, event: any, extra: Record<string, unknown> = {}) {
    try {
      const customer = await this.userModel.findById(booking.customerId).select('name email phone');
      if (!customer) return;
      this.notifications.emit({
        event,
        email: customer.email || undefined,
        phone: customer.phone || undefined,
        userId: String(customer._id),
        dedupeKey: `${booking.bookingRef}:${event}:${extra.dedupeSuffix || ''}`,
        data: {
          name: customer.name,
          bookingRef: booking.bookingRef,
          estimatedValueInr: booking.estimatedValueInr,
          actualValueInr: booking.actualValueInr,
          trackUrl: `${env.webOrigin}/track/${booking.id}`,
          ...extra,
        },
      });
    } catch {
      // Notification failures must never break the pickup workflow.
    }
  }

  private notifyAdmin(event: string, message: string) {
    const adminEmail = env.adminEmails[0];
    if (!adminEmail) return;
    this.notifications.emit({
      event: 'admin.alert',
      email: adminEmail,
      data: { name: 'Admin', heading: event, message, subject: `WRAPSCRAP admin alert — ${event}` },
    });
  }

  assertTransition(current: string, next: string) {
    const allowed = BOOKING_TRANSITIONS[current] ?? [];
    if (!allowed.includes(next)) {
      throw new BadRequestException(`Invalid transition from ${current} to ${next}`);
    }
  }

  async createBooking(customerId: string, dto: any) {
    const materialIds = dto.items.map((i: any) => i.materialId);
    const materials = await this.materialModel.find({ _id: { $in: materialIds }, isActive: true });
    if (materials.length !== new Set(materialIds).size) {
      throw new BadRequestException('One or more selected waste materials are unavailable');
    }

    const rules = await this.pricingModel.find({
      materialId: { $in: materialIds },
      cityCode: dto.cityCode.toUpperCase(),
      isActive: true,
    });
    const ruleMap = new Map(rules.map((r: any) => [String(r.materialId), r]));
    const matMap = new Map(materials.map((m: any) => [m.id, m]));

    let estimatedValueInr = 0;
    let disposalFeesInr = 0;
    let co2SavedKg = 0;

        const items = dto.items.map((i: { materialId: string; estimatedQty: number; condition?: string; note?: string }) => {
      const m = matMap.get(i.materialId)! as { ratePerUnitInr: number; disposalFeePerUnitInr: number; co2FactorKg: number; id: string; name: string; categoryGroup: string; grade: string; unit: string; }
      const rule = ruleMap.get(i.materialId) as { ratePerUnitInr: number; disposalFeePerUnitInr: number; }
      const rate = rule?.ratePerUnitInr ?? m.ratePerUnitInr;
      const disposalFee = rule?.disposalFeePerUnitInr ?? m.disposalFeePerUnitInr;
      const estVal = Math.round(rate * i.estimatedQty * 100) / 100;
      const estFee = Math.round(disposalFee * i.estimatedQty * 100) / 100;
      estimatedValueInr += estVal;
      disposalFeesInr += estFee;
      co2SavedKg += Math.round(m.co2FactorKg * i.estimatedQty * 100) / 100;
      return {
        materialId: m.id,
        materialName: m.name,
        categoryGroup: m.categoryGroup,
        grade: m.grade,
        unit: m.unit,
        estimatedQty: i.estimatedQty,
        condition: i.condition,
        itemNote: i.note,
        approvedRateInr: rate,
        disposalFeePerUnitInr: disposalFee,
        estimatedValueInr: estVal,
      };
    });

    const convenienceFee = dto.pickupType === 'INSTANT' ? 29 : 0;
    let couponCode: string | undefined;
    let couponDiscountInr = 0;
    if (dto.couponCode) {
      const coupon = await this.couponModel.findOne({
        code: String(dto.couponCode).trim().toUpperCase(),
      });
      const result = validateCoupon(coupon as any, convenienceFee);
      if (!result.valid) {
        throw new BadRequestException(result.message);
      }
      couponCode = String(dto.couponCode).trim().toUpperCase();
      couponDiscountInr = result.discountInr;
    }
    const collectionFeeInr =
      Math.round((Math.max(0, convenienceFee - couponDiscountInr) + disposalFeesInr) * 100) / 100;
    const bookingRef = `WS-${dto.cityCode.slice(0, 3).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    // Smart dispatch: find nearest approved online collector in city
    const collectors = await this.collectorModel.find({
      cityCode: dto.cityCode.toUpperCase(),
      status: 'APPROVED',
      isOnline: true,
    });

    let assignedCollectorId: Types.ObjectId | undefined;
    let bestDist: number | undefined;

    if (collectors.length > 0) {
      const ranked = collectors
        .map((c: any) => ({
          collector: c,
          dist:
            c.currentLat != null && c.currentLng != null
              ? haversineKm(dto.lat, dto.lng, c.currentLat, c.currentLng)
              : 999,
        }))
        .sort((a: any, b: any) => a.dist - b.dist);
      assignedCollectorId = ranked[0]?.collector.userId;
      bestDist = ranked[0]?.dist;
    }

    const status = assignedCollectorId ? 'ASSIGNED' : 'SEARCHING_COLLECTOR';

    const booking = await this.bookingModel.create({
      bookingRef,
      customerId: new Types.ObjectId(customerId),
      collectorId: assignedCollectorId,
      cityCode: dto.cityCode.toUpperCase(),
      pickupType: dto.pickupType,
      status,
      addressLine: dto.addressLine,
      pincode: dto.pincode,
      lat: dto.lat,
      lng: dto.lng,
      scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
      items,
      estimatedValueInr: Math.round(estimatedValueInr * 100) / 100,
      collectionFeeInr,
      couponCode,
      couponDiscountInr,
      co2SavedKg: Math.round(co2SavedKg * 100) / 100,
      photos: dto.photos ?? [],
      notes: dto.notes,
    });

    await this.eventModel.create({
      bookingId: booking._id,
      status,
      actorId: customerId,
      actorRole: 'CUSTOMER',
      note: assignedCollectorId
        ? 'Booking confirmed & auto-dispatched to nearest verified collector'
        : 'Booking created; searching for available collector',
    });

    if (assignedCollectorId) {
      await this.assignmentModel.create({
        bookingId: booking._id,
        collectorId: assignedCollectorId,
        status: 'OFFERED',
        distanceKm: bestDist,
        etaMinutes: bestDist != null ? Math.max(5, Math.ceil((bestDist / 22) * 60)) : 15,
      });
      await this.notificationModel.create({
        userId: assignedCollectorId,
        channel: 'IN_APP',
        title: `New Job ${bookingRef}`,
        body: `Pickup in ${dto.pincode} (Est. ₹${booking.estimatedValueInr})`,
      });
    }

    await this.notifyCustomer(booking, 'pickup.created');
    if (assignedCollectorId) {
      try {
        const collectorUser = await this.userModel.findById(assignedCollectorId).select('name email phone');
        if (collectorUser) {
          this.notifications.emit({
            event: 'collector.assigned',
            email: collectorUser.email || undefined,
            phone: collectorUser.phone || undefined,
            userId: String(collectorUser._id),
            dedupeKey: `${booking.bookingRef}:assigned`,
            data: {
              name: collectorUser.name,
              bookingRef,
              addressLine: booking.addressLine,
              pincode: booking.pincode,
              ctaUrl: `${env.webOrigin}/collector`,
            },
          });
        }
      } catch {
        // ignore
      }
    }
    this.notifyAdmin('New pickup', `Pickup ${bookingRef} created in ${booking.cityCode}.`);

    this.gateway.emitBookingEvent(booking.id, 'booking:status', { bookingId: booking.id, status });
    return { booking };
  }

  async listBookings(user: { sub: string; role: string }) {
    const filter =
      user.role === 'ADMIN'
        ? {}
        : user.role === 'COLLECTOR'
          ? { $or: [{ collectorId: new Types.ObjectId(user.sub) }, { status: 'SEARCHING_COLLECTOR' }] }
          : { customerId: new Types.ObjectId(user.sub) };

    const bookings = await this.bookingModel.find(filter).sort({ createdAt: -1 }).limit(100);
    return { bookings };
  }

  async getBookingDetail(bookingId: string, user: { sub: string; role: string }) {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    const isOwner =
      user.role === 'ADMIN' ||
      String(booking.customerId) === user.sub ||
      String(booking.collectorId) === user.sub;
    if (!isOwner) throw new ForbiddenException('Access denied to this booking');

    const events = await this.eventModel.find({ bookingId: booking._id }).sort({ createdAt: 1 });

    let collector: Record<string, unknown> | null = null;
    if (booking.collectorId) {
      const [profile, user] = await Promise.all([
        this.collectorModel.findOne({ userId: booking.collectorId }),
        this.userModel.findById(booking.collectorId).select('name phone'),
      ]);
      if (profile || user) {
        collector = {
          name: user?.name || 'WRAPSCRAP Partner',
          phone: user?.phone || null,
          vehicleType: profile?.vehicleType || null,
          vehicleNumber: profile?.vehicleNumber || null,
          ratingAvg: profile?.ratingAvg ?? 5,
          ratingCount: profile?.ratingCount ?? 0,
          totalJobsCompleted: profile?.totalJobsCompleted ?? 0,
          serviceZone: profile?.serviceZone || null,
          currentLat: profile?.currentLat ?? null,
          currentLng: profile?.currentLng ?? null,
          lastLocationAt: profile?.lastLocationAt ?? null,
        };
      }
    }

    return { booking, events, collector };
  }

  async acceptBooking(bookingId: string, collectorId: string) {
    const lockKey = `lock:booking:${bookingId}`;
    const locked = await this.redis.acquireLock(lockKey, 5000);
    if (!locked) throw new BadRequestException('Booking assignment in progress; retry');

    try {
      const profile = await this.collectorModel.findOne({ userId: new Types.ObjectId(collectorId) });
      if (!profile || profile.status !== 'APPROVED') {
        throw new ForbiddenException('Only approved collectors can accept jobs');
      }

      const booking = await this.bookingModel.findById(bookingId);
      if (!booking) throw new NotFoundException('Booking not found');
      if (booking.collectorId && String(booking.collectorId) !== collectorId) {
        throw new BadRequestException('Booking already assigned to another collector');
      }

      this.assertTransition(booking.status, 'ACCEPTED');
      booking.collectorId = new Types.ObjectId(collectorId);
      booking.status = 'ACCEPTED';
      await booking.save();

      await this.eventModel.create({
        bookingId: booking._id,
        status: 'ACCEPTED',
        actorId: collectorId,
        actorRole: 'COLLECTOR',
        note: 'Collector accepted job',
      });

      await this.notifyCustomer(booking, 'pickup.accepted', { dedupeSuffix: 'accepted' });
      this.gateway.emitBookingEvent(booking.id, 'booking:status', {
        bookingId: booking.id,
        status: 'ACCEPTED',
      });
      return { booking };
    } finally {
      await this.redis.releaseLock(lockKey);
    }
  }

  async declineBooking(bookingId: string, collectorId: string) {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (String(booking.collectorId) !== collectorId) {
      throw new ForbiddenException('Booking is not assigned to you');
    }
    if (booking.status !== 'ASSIGNED') {
      throw new BadRequestException('Only newly assigned jobs can be declined');
    }
    booking.collectorId = undefined;
    booking.status = 'SEARCHING_COLLECTOR';
    await booking.save();
    await this.eventModel.create({
      bookingId: booking._id,
      status: 'SEARCHING_COLLECTOR',
      actorId: collectorId,
      actorRole: 'COLLECTOR',
      note: 'Collector declined the job; re-dispatching',
    });
    this.gateway.emitBookingEvent(booking.id, 'booking:status', {
      bookingId: booking.id,
      status: 'SEARCHING_COLLECTOR',
    });
    return { booking };
  }

  async transitionStatus(bookingId: string, nextStatus: string, actor: { sub: string; role: string }, note?: string) {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');

    // Object-level access control: only the owning customer, assigned collector, or admin may transition.
    const isOwner = String(booking.customerId) === actor.sub;
    const isAssignedCollector = booking.collectorId != null && String(booking.collectorId) === actor.sub;
    const isAdmin = actor.role === 'ADMIN';
    if (!isAdmin && !isOwner && !isAssignedCollector) {
      throw new ForbiddenException('Access denied to this booking');
    }
    // Customers may only cancel their own booking; collectors drive operational states.
    if (actor.role === 'CUSTOMER' && nextStatus !== 'CANCELLED') {
      throw new ForbiddenException('Customers may only cancel a booking');
    }
    if (actor.role === 'COLLECTOR' && !isAssignedCollector) {
      throw new ForbiddenException('Booking is not assigned to you');
    }

    this.assertTransition(booking.status, nextStatus);
    booking.status = nextStatus;
    await booking.save();

    await this.eventModel.create({
      bookingId: booking._id,
      status: nextStatus,
      actorId: actor.sub,
      actorRole: actor.role,
      note,
    });
    if (nextStatus === 'ARRIVED') {
      await this.notifyCustomer(booking, 'collector.arrived', { dedupeSuffix: 'arrived' });
    } else if (nextStatus === 'COMPLETED') {
      await this.notifyCustomer(booking, 'pickup.completed', { dedupeSuffix: 'completed' });
    } else if (nextStatus === 'CANCELLED') {
      await this.notifyCustomer(booking, 'pickup.cancelled', { dedupeSuffix: 'cancelled' });
      this.notifyAdmin('Pickup cancelled', `Pickup ${booking.bookingRef} was cancelled.`);
    }
    this.gateway.emitBookingEvent(booking.id, 'booking:status', { bookingId: booking.id, status: nextStatus });
    return { booking };
  }

  async submitValuation(bookingId: string, collectorId: string, dto: any) {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (String(booking.collectorId) !== collectorId) {
      throw new ForbiddenException('Booking is not assigned to you');
    }
    this.assertTransition(booking.status, 'AWAITING_APPROVAL');

    const qtyMap = new Map<string, { actualQty: number; grade: string }>(
      dto.items.map((i: any) => [i.materialId, { actualQty: i.actualQty, grade: i.grade }]),
    );

    let actualValueInr = 0;
    let actualCo2 = 0;
    const updatedItems = booking.items.map((item: any) => {
      const m = qtyMap.get(String(item.materialId));
      const actualQty = m ? m.actualQty : item.estimatedQty;
      const grade = m ? m.grade : item.grade;
      const actualVal = Math.round(actualQty * Number(item.approvedRateInr) * 100) / 100;
      actualValueInr += actualVal;
      actualCo2 += actualQty * 1.5;
      return { ...item, actualQty, grade, actualValueInr: actualVal };
    });

    actualValueInr = Math.round(actualValueInr * 100) / 100;
    const netDiff = Math.round((actualValueInr - booking.collectionFeeInr) * 100) / 100;
    const settlementDirection = netDiff > 0 ? 'PAY_CUSTOMER' : netDiff < 0 ? 'COLLECT_FEE' : 'ZERO';

    booking.items = updatedItems;
    booking.actualValueInr = actualValueInr;
    booking.netSettlementInr = Math.abs(netDiff);
    booking.settlementDirection = settlementDirection;
    booking.co2SavedKg = Math.round(actualCo2 * 100) / 100;
    booking.status = 'AWAITING_APPROVAL';
    await booking.save();

    await this.weightModel.create({
      bookingId: booking._id,
      collectorId: new Types.ObjectId(collectorId),
      items: updatedItems,
      verificationPhotos: dto.verificationPhotos ?? [],
      totalCalculatedInr: actualValueInr,
      notes: dto.notes,
    });

    await this.eventModel.create({
      bookingId: booking._id,
      status: 'AWAITING_APPROVAL',
      actorId: collectorId,
      actorRole: 'COLLECTOR',
      note: `Authoritative valuation ₹${actualValueInr} submitted`,
    });

    this.gateway.emitBookingEvent(booking.id, 'valuation:submitted', {
      bookingId: booking.id,
      actualValueInr,
      netSettlementInr: booking.netSettlementInr,
      settlementDirection,
    });
    await this.notifyCustomer(booking, 'valuation.ready', {
      dedupeSuffix: String((booking as any).updatedAt?.getTime?.() ?? Date.now()),
    });

    return { booking };
  }

  async approveOrDisputeValuation(bookingId: string, customerId: string, decision: 'APPROVE' | 'DISPUTE', reason?: string) {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (String(booking.customerId) !== customerId) throw new ForbiddenException('Not your booking');

    if (decision === 'DISPUTE') {
      return this.transitionStatus(bookingId, 'DISPUTED', { sub: customerId, role: 'CUSTOMER' }, reason);
    }

    this.assertTransition(booking.status, 'COMPLETED');
    booking.status = 'COMPLETED';
    await booking.save();

    await this.eventModel.create({
      bookingId: booking._id,
      status: 'COMPLETED',
      actorId: customerId,
      actorRole: 'CUSTOMER',
      note: 'Customer approved valuation; inventory & wallet updated',
    });

    // Credit customer wallet if net scrap payout > 0
    if (booking.settlementDirection === 'PAY_CUSTOMER' && (booking.netSettlementInr ?? 0) > 0) {
      await this.payments.creditWallet(
        customerId,
        booking.netSettlementInr!,
        booking.bookingRef,
        `Scrap payout for ${booking.bookingRef}`,
      );
    }

    // Update customer sustainability & collector stats
    const totalWeight = booking.items.reduce(
      (s: number, i: any) => s + Number(i.actualQty ?? i.estimatedQty ?? 0),
      0,
    );
    await this.customerProfileModel.findOneAndUpdate(
      { userId: booking.customerId },
      { $inc: { totalWasteKg: totalWeight, totalCo2SavedKg: booking.co2SavedKg, totalPickups: 1, rewardPoints: 25 } },
      { upsert: true },
    );

    if (booking.collectorId) {
      const collectorEarning = Math.max(30, Math.round((booking.actualValueInr ?? 0) * 0.12));
      await this.collectorModel.findOneAndUpdate(
        { userId: booking.collectorId },
        { $inc: { totalJobsCompleted: 1, totalEarningsInr: collectorEarning } },
      );
    }

    // Create traceable InventoryBatch records for recyclable items (for Recycler Marketplace)
    for (const item of booking.items as any[]) {
      const weight = Number(item.actualQty ?? item.estimatedQty ?? 0);
      if (weight > 0 && Number(item.approvedRateInr) > 0) {
        const batchNumber = `BATCH-${booking.bookingRef}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        await this.inventoryModel.create({
          batchNumber,
          materialId: String(item.materialId),
          materialName: String(item.materialName),
          categoryGroup: String(item.categoryGroup),
          grade: String(item.grade || 'GRADE_A'),
          totalWeightKg: weight,
          availableWeightKg: weight,
          storageLocation: `${booking.cityCode} Aggregation Hub`,
          acquisitionPricePerKgInr: Number(item.approvedRateInr),
          askingPricePerKgInr: Math.round(Number(item.approvedRateInr) * 1.15 * 100) / 100,
          sourceBookingRef: booking.bookingRef,
          status: 'AVAILABLE',
        });
      }
    }

    await this.notifyCustomer(booking, 'pickup.completed', { dedupeSuffix: 'approved' });
    await this.notifyCustomer(booking, 'material.verified', { dedupeSuffix: 'verified' });
    this.gateway.emitBookingEvent(booking.id, 'booking:status', { bookingId: booking.id, status: 'COMPLETED' });
    return { booking };
  }

  async rateBooking(bookingId: string, customerId: string, rating: number, comment?: string) {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking || String(booking.customerId) !== customerId) throw new NotFoundException('Booking not found');
    if (booking.status !== 'COMPLETED' || !booking.collectorId) {
      throw new BadRequestException('Only completed pickups can be rated');
    }
    const review = await this.reviewModel.create({
      bookingId: booking._id,
      customerId: booking.customerId,
      collectorId: booking.collectorId,
      rating,
      comment,
    });
    return { review };
  }
}

@ApiTags('bookings-dispatch')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/bookings')
export class BookingsController {
  constructor(private service: BookingsDispatchService) {}

  @Post()
  @Roles('CUSTOMER', 'ADMIN')
  @UsePipes(new ZodValidationPipe(createBookingSchema))
  create(@Body() body: any, @Req() req: any) {
    return this.service.createBooking(req.user.sub, body);
  }

  @Get()
  list(@Req() req: any) {
    return this.service.listBookings(req.user);
  }

  @Get(':id')
  detail(@Param('id') id: string, @Req() req: any) {
    return this.service.getBookingDetail(id, req.user);
  }

  @Post(':id/accept')
  @Roles('COLLECTOR', 'ADMIN')
  accept(@Param('id') id: string, @Req() req: any) {
    return this.service.acceptBooking(id, req.user.sub);
  }

  @Post(':id/decline')
  @Roles('COLLECTOR', 'ADMIN')
  decline(@Param('id') id: string, @Req() req: any) {
    return this.service.declineBooking(id, req.user.sub);
  }

  @Post(':id/status')
  transition(
    @Param('id') id: string,
    @Body() body: { status: string; note?: string },
    @Req() req: any,
  ) {
    return this.service.transitionStatus(id, body.status, req.user, body.note);
  }

  @Post(':id/valuation')
  @Roles('COLLECTOR', 'ADMIN')
  submitValuation(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(submitValuationSchema)) body: any,
    @Req() req: any,
  ) {
    return this.service.submitValuation(id, req.user.sub, body);
  }

  @Post(':id/approve')
  @Roles('CUSTOMER')
  approve(
    @Param('id') id: string,
    @Body() body: { decision: 'APPROVE' | 'DISPUTE'; reason?: string },
    @Req() req: any,
  ) {
    return this.service.approveOrDisputeValuation(id, req.user.sub, body.decision, body.reason);
  }

  @Post(':id/rate')
  @Roles('CUSTOMER')
  rate(@Param('id') id: string, @Body() body: { rating: number; comment?: string }, @Req() req: any) {
    return this.service.rateBooking(id, req.user.sub, Number(body.rating), body.comment);
  }
}

@Module({
  imports: [PaymentsWalletModule, IntegrationCenterModule],
  controllers: [BookingsController],
  providers: [BookingsDispatchService, EventsGateway],
  exports: [BookingsDispatchService, EventsGateway],
})
export class BookingsDispatchModule {}
