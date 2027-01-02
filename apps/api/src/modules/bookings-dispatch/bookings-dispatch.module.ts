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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { BOOKING_TRANSITIONS } from '@wrapscrap/config';
import { createBookingSchema, submitValuationSchema } from '@wrapscrap/validation';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { validateCoupon } from '../../common/coupons';
import { RedisService } from '../../common/redis.service';
import { ZodValidationPipe } from '../../common/zod.pipe';
import {
  Assignment,
  Booking,
  CollectorProfile,
  Coupon,
  CustomerProfile,
  InventoryBatch,
  Notification,
  PickupEvent,
  PricingRule,
  Review,
  User,
  WasteMaterial,
  WeightRecord,
} from '../../database/entities';
import { In } from 'typeorm';
import { PaymentsService, PaymentsWalletModule } from '../payments-wallet/payments-wallet.module';
import { EventsGateway } from '../realtime/events.gateway';
import { IntegrationCenterModule } from '../integration-center/integration-center.module';
import { NotificationEngineService } from '../integration-center/notification-engine.service';
import { IntegrationSettingsService } from '../integrations/integration-settings.service';
import { IntegrationsModule } from '../integrations/integrations.module';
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
    private redis: RedisService,
    private payments: PaymentsService,
    private gateway: EventsGateway,
    private notifications: NotificationEngineService,
    private integrations: IntegrationSettingsService,
  ) {}

  private async notifyCustomer(booking: any, event: any, extra: Record<string, unknown> = {}) {
    try {
      const customer = await User.findOneBy({ id: booking.customerId });
      if (!customer) return;
      this.notifications.emit({
        event,
        email: customer.email || undefined,
        phone: customer.phone || undefined,
        userId: customer.id,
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
    // Custom items use "<materialId>::custom:<suffix>" so each item is unique
    // while pricing and validation still use the base catalog material.
    const baseMaterialId = (materialId: string) => String(materialId).split('::custom:')[0];
    const baseIds = [...new Set(dto.items.map((i: any) => baseMaterialId(i.materialId)))];
    const materialIds = baseIds;
    const materials = await WasteMaterial.find({ where: { id: In(baseIds), isActive: true } });
    if (materials.length !== baseIds.length) {
      throw new BadRequestException('One or more selected waste materials are unavailable');
    }

    const rules = await PricingRule.find({
      where: { materialId: In(materialIds), cityCode: dto.cityCode.toUpperCase(), isActive: true },
    });
    const ruleMap = new Map(rules.map((r: any) => [String(r.materialId), r]));
    const matMap = new Map(materials.map((m: any) => [m.id, m]));

    let estimatedValueInr = 0;
    let disposalFeesInr = 0;
    let co2SavedKg = 0;

    const items = dto.items.map(
      (i: { materialId: string; estimatedQty: number; condition?: string; note?: string; customName?: string }) => {
        const baseId = baseMaterialId(i.materialId);
        const m = matMap.get(baseId)! as any;
        const rule = ruleMap.get(baseId) as any;
        const rate = rule?.ratePerUnitInr ?? m.ratePerUnitInr;
        const disposalFee = rule?.disposalFeePerUnitInr ?? m.disposalFeePerUnitInr;
        const estVal = Math.round(rate * i.estimatedQty * 100) / 100;
        const estFee = Math.round(disposalFee * i.estimatedQty * 100) / 100;
        estimatedValueInr += estVal;
        disposalFeesInr += estFee;
        co2SavedKg += Math.round(m.co2FactorKg * i.estimatedQty * 100) / 100;
        const customName = i.customName && String(i.customName).trim();
        return {
          materialId: i.materialId,
          materialName: customName || m.name,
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
      },
    );

    const convenienceFee = 29;
    let couponCode: string | undefined;
    let couponDiscountInr = 0;
    if (dto.couponCode) {
      const coupon = await Coupon.findOne({
        where: { code: String(dto.couponCode).trim().toUpperCase() },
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

    const collectors = await CollectorProfile.find({
      where: { cityCode: dto.cityCode.toUpperCase(), status: 'APPROVED', isOnline: true },
    });

    let assignedCollectorId: string | undefined;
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

    const booking = Booking.create({
      bookingRef,
      customerId,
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
    await booking.save();

    await PickupEvent.save(
      PickupEvent.create({
        bookingId: booking.id,
        status,
        actorId: customerId,
        actorRole: 'CUSTOMER',
        note: assignedCollectorId
          ? 'Booking confirmed & auto-dispatched to nearest verified collector'
          : 'Booking created; searching for available collector',
      }),
    );

    if (assignedCollectorId) {
      await Assignment.save(
        Assignment.create({
          bookingId: booking.id,
          collectorId: assignedCollectorId,
          status: 'OFFERED',
          distanceKm: bestDist,
          etaMinutes: bestDist != null ? Math.max(5, Math.ceil((bestDist / 22) * 60)) : 15,
        }),
      );
      await Notification.save(
        Notification.create({
          userId: assignedCollectorId,
          channel: 'IN_APP',
          title: `New Job ${bookingRef}`,
          body: `Pickup in ${dto.pincode} (Est. ₹${booking.estimatedValueInr})`,
        }),
      );
    }

    await this.notifyCustomer(booking, 'pickup.created');
    if (assignedCollectorId) {
      try {
        const collectorUser = await User.findOneBy({ id: assignedCollectorId });
        if (collectorUser) {
          this.notifications.emit({
            event: 'collector.assigned',
            email: collectorUser.email || undefined,
            phone: collectorUser.phone || undefined,
            userId: collectorUser.id,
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
    let bookings: any[] = [];
    if (user.role === 'ADMIN') {
      bookings = await Booking.find({ order: { createdAt: 'DESC' }, take: 100 });
    } else if (user.role === 'COLLECTOR') {
      bookings = await Booking.find({
        where: [{ collectorId: user.sub }, { status: 'SEARCHING_COLLECTOR' }],
        order: { createdAt: 'DESC' },
        take: 100,
      });
    } else {
      bookings = await Booking.find({
        where: { customerId: user.sub },
        order: { createdAt: 'DESC' },
        take: 100,
      });
    }
    return { bookings };
  }

  async getBookingDetail(bookingId: string, user: { sub: string; role: string }) {
    const booking = await Booking.findOneBy({ id: bookingId });
    if (!booking) throw new NotFoundException('Booking not found');
    const isOwner =
      user.role === 'ADMIN' ||
      String(booking.customerId) === user.sub ||
      String(booking.collectorId) === user.sub;
    if (!isOwner) throw new ForbiddenException('Access denied to this booking');

    const events = await PickupEvent.find({
      where: { bookingId: booking.id },
      order: { createdAt: 'ASC' },
    });

    let collector: Record<string, unknown> | null = null;
    if (booking.collectorId) {
      const [profile, userDoc] = await Promise.all([
        CollectorProfile.findOne({ where: { userId: booking.collectorId } }),
        User.findOneBy({ id: booking.collectorId }),
      ]);
      if (profile || userDoc) {
        collector = {
          name: userDoc?.name || 'WRAPSCRAP Partner',
          phone: userDoc?.phone || null,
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

  async acceptBooking(bookingId: string, collectorId: string, isAdmin = false) {
    const lockKey = `lock:booking:${bookingId}`;
    const locked = await this.redis.acquireLock(lockKey, 5000);
    if (!locked) throw new BadRequestException('Booking assignment in progress; retry');

    try {
      if (!isAdmin) {
        const profile = await CollectorProfile.findOne({ where: { userId: collectorId } });
        if (!profile || profile.status !== 'APPROVED') {
          throw new ForbiddenException('Only approved collectors can accept jobs');
        }
      }

      const booking = await Booking.findOneBy({ id: bookingId });
      if (!booking) throw new NotFoundException('Booking not found');
      if (!isAdmin && booking.collectorId && String(booking.collectorId) !== collectorId) {
        throw new BadRequestException('Booking already assigned to another collector');
      }

      this.assertTransition(booking.status, 'ACCEPTED');
      booking.collectorId = booking.collectorId || collectorId;
      booking.status = 'ACCEPTED';
      await booking.save();

      await PickupEvent.save(
        PickupEvent.create({
          bookingId: booking.id,
          status: 'ACCEPTED',
          actorId: collectorId,
          actorRole: 'COLLECTOR',
          note: 'Collector accepted job',
        }),
      );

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

  async declineBooking(bookingId: string, collectorId: string, isAdmin = false) {
    const booking = await Booking.findOneBy({ id: bookingId });
    if (!booking) throw new NotFoundException('Booking not found');
    if (!isAdmin && String(booking.collectorId) !== collectorId) {
      throw new ForbiddenException('Booking is not assigned to you');
    }
    if (booking.status !== 'ASSIGNED') {
      throw new BadRequestException('Only newly assigned jobs can be declined');
    }
    booking.collectorId = undefined;
    booking.status = 'SEARCHING_COLLECTOR';
    await booking.save();
    await PickupEvent.save(
      PickupEvent.create({
        bookingId: booking.id,
        status: 'SEARCHING_COLLECTOR',
        actorId: collectorId,
        actorRole: 'COLLECTOR',
        note: 'Collector declined the job; re-dispatching',
      }),
    );
    this.gateway.emitBookingEvent(booking.id, 'booking:status', {
      bookingId: booking.id,
      status: 'SEARCHING_COLLECTOR',
    });
    return { booking };
  }

  async transitionStatus(bookingId: string, nextStatus: string, actor: { sub: string; role: string }, note?: string) {
    const booking = await Booking.findOneBy({ id: bookingId });
    if (!booking) throw new NotFoundException('Booking not found');

    const isOwner = String(booking.customerId) === actor.sub;
    const isAssignedCollector = booking.collectorId != null && String(booking.collectorId) === actor.sub;
    const isAdmin = actor.role === 'ADMIN';
    if (!isAdmin && !isOwner && !isAssignedCollector) {
      throw new ForbiddenException('Access denied to this booking');
    }
    if (actor.role === 'CUSTOMER' && nextStatus !== 'CANCELLED') {
      throw new ForbiddenException('Customers may only cancel a booking');
    }
    if (actor.role === 'COLLECTOR' && !isAssignedCollector) {
      throw new ForbiddenException('Booking is not assigned to you');
    }

    this.assertTransition(booking.status, nextStatus);
    booking.status = nextStatus;
    await booking.save();

    await PickupEvent.save(
      PickupEvent.create({
        bookingId: booking.id,
        status: nextStatus,
        actorId: actor.sub,
        actorRole: actor.role,
        note,
      }),
    );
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

  async submitValuation(bookingId: string, actor: { sub: string; role: string }, dto: any) {
    const booking = await Booking.findOneBy({ id: bookingId });
    if (!booking) throw new NotFoundException('Booking not found');
    if (actor.role !== 'ADMIN' && String(booking.collectorId) !== actor.sub) {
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

    await WeightRecord.save(
      WeightRecord.create({
        bookingId: booking.id,
        collectorId: String(booking.collectorId || actor.sub),
        items: updatedItems,
        verificationPhotos: dto.verificationPhotos ?? [],
        totalCalculatedInr: actualValueInr,
        notes: dto.notes,
      }),
    );

    await PickupEvent.save(
      PickupEvent.create({
        bookingId: booking.id,
        status: 'AWAITING_APPROVAL',
        actorId: actor.sub,
        actorRole: actor.role,
        note: `Authoritative valuation ₹${actualValueInr} submitted`,
      }),
    );

    this.gateway.emitBookingEvent(booking.id, 'valuation:submitted', {
      bookingId: booking.id,
      actualValueInr,
      netSettlementInr: booking.netSettlementInr,
      settlementDirection,
    });
    await this.notifyCustomer(booking, 'valuation.ready', {
      dedupeSuffix: String((booking as any).updatedAt?.getTime?.() ?? Date.now()),
    });

    // Pickups are auto-approved: complete the booking and credit the customer wallet now.
    const completed = await this.completeBooking(
      booking,
      actor.sub,
      actor.role,
      'Pickup auto-approved after valuation; payout and cashback credited',
    );
    return { booking: completed };
  }

  /** Admin runs the full collector flow from the admin portal and auto-approves the pickup. */
  async adminComplete(bookingId: string, actor: { sub: string; role: string }) {
    const booking = await Booking.findOneBy({ id: bookingId });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status === 'COMPLETED') return { booking };
    if (booking.status === 'CANCELLED' || booking.status === 'FAILED') {
      throw new BadRequestException('Cancelled or failed pickups cannot be completed');
    }

    if (booking.actualValueInr == null || booking.actualValueInr <= 0) {
      let actualValueInr = 0;
      let actualCo2 = 0;
      const updatedItems = booking.items.map((item: any) => {
        const actualQty = Number(item.actualQty ?? item.estimatedQty ?? 0);
        const actualVal = Math.round(actualQty * Number(item.approvedRateInr) * 100) / 100;
        actualValueInr += actualVal;
        actualCo2 += actualQty * 1.5;
        return { ...item, actualQty, actualValueInr: actualVal };
      });
      actualValueInr = Math.round(actualValueInr * 100) / 100;
      const netDiff = Math.round((actualValueInr - booking.collectionFeeInr) * 100) / 100;
      booking.items = updatedItems;
      booking.actualValueInr = actualValueInr;
      booking.netSettlementInr = Math.abs(netDiff);
      booking.settlementDirection = netDiff > 0 ? 'PAY_CUSTOMER' : netDiff < 0 ? 'COLLECT_FEE' : 'ZERO';
      booking.co2SavedKg = Math.round(actualCo2 * 100) / 100;
      await WeightRecord.save(
        WeightRecord.create({
          bookingId: booking.id,
          collectorId: String(booking.collectorId || actor.sub),
          items: updatedItems,
          verificationPhotos: [],
          totalCalculatedInr: actualValueInr,
          notes: 'Admin completed pickup inspection',
        }),
      );
    }

    if (booking.status !== 'AWAITING_APPROVAL') {
      booking.status = 'AWAITING_APPROVAL';
      await booking.save();
      await PickupEvent.save(
        PickupEvent.create({
          bookingId: booking.id,
          status: 'AWAITING_APPROVAL',
          actorId: actor.sub,
          actorRole: actor.role,
          note: 'Admin completed pickup inspection',
        }),
      );
    }

    const completed = await this.completeBooking(
      booking,
      actor.sub,
      actor.role,
      'Admin auto-approved pickup; payout and cashback credited',
    );
    return { booking: completed };
  }

  private async completeBooking(booking: Booking, actorId: string, actorRole: string, note: string) {
    if (booking.status === 'COMPLETED') return booking;
    this.assertTransition(booking.status, 'COMPLETED');

    const config = await this.integrations.getConfig();
    const configuredPercent = Number(config.pickupCashbackPercent ?? 25);
    const cashbackPercent = Math.min(30, Math.max(2, Number.isFinite(configuredPercent) ? configuredPercent : 25));
    const cashbackBase = Number(booking.actualValueInr ?? booking.estimatedValueInr ?? 0);
    const cashbackInr = Math.round((cashbackBase * cashbackPercent / 100) * 100) / 100;

    booking.status = 'COMPLETED';
    booking.cashbackPercent = cashbackPercent;
    booking.cashbackInr = cashbackInr;
    await booking.save();

    await PickupEvent.save(
      PickupEvent.create({
        bookingId: booking.id,
        status: 'COMPLETED',
        actorId,
        actorRole,
        note,
      }),
    );

    if (booking.settlementDirection === 'PAY_CUSTOMER' && (booking.netSettlementInr ?? 0) > 0) {
      await this.payments.creditWallet(
        booking.customerId,
        booking.netSettlementInr!,
        booking.bookingRef,
        `Scrap payout for ${booking.bookingRef}`,
      );
    }

    if (cashbackInr > 0) {
      await this.payments.creditWallet(
        booking.customerId,
        cashbackInr,
        `${booking.bookingRef}:cashback`,
        `Pickup cashback (${cashbackPercent}%) for ${booking.bookingRef}`,
      );
    }

    const totalWeight = booking.items.reduce(
      (s: number, i: any) => s + Number(i.actualQty ?? i.estimatedQty ?? 0),
      0,
    );

    let custProfile = await CustomerProfile.findOne({ where: { userId: booking.customerId } });
    if (!custProfile) {
      custProfile = CustomerProfile.create({ userId: booking.customerId });
    }
    custProfile.totalWasteKg = (custProfile.totalWasteKg || 0) + totalWeight;
    custProfile.totalCo2SavedKg = (custProfile.totalCo2SavedKg || 0) + (booking.co2SavedKg || 0);
    custProfile.totalPickups = (custProfile.totalPickups || 0) + 1;
    custProfile.rewardPoints = (custProfile.rewardPoints || 0) + 25;
    await custProfile.save();

    if (booking.collectorId) {
      const collectorEarning = Math.max(30, Math.round((booking.actualValueInr ?? 0) * 0.12));
      let collProfile = await CollectorProfile.findOne({ where: { userId: booking.collectorId } });
      if (collProfile) {
        collProfile.totalJobsCompleted = (collProfile.totalJobsCompleted || 0) + 1;
        collProfile.totalEarningsInr = (collProfile.totalEarningsInr || 0) + collectorEarning;
        await collProfile.save();
      }
    }

    // Only collected pickups enter recycler inventory.
    for (const item of booking.collectorId ? (booking.items as any[]) : []) {
      const weight = Number(item.actualQty ?? item.estimatedQty ?? 0);
      if (weight > 0 && Number(item.approvedRateInr) > 0) {
        const batchNumber = `BATCH-${booking.bookingRef}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        await InventoryBatch.save(
          InventoryBatch.create({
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
          }),
        );
      }
    }

    await this.notifyCustomer(booking, 'pickup.completed', { dedupeSuffix: 'approved', cashbackInr, cashbackPercent });
    await this.notifyCustomer(booking, 'material.verified', { dedupeSuffix: 'verified' });
    this.gateway.emitBookingEvent(booking.id, 'booking:status', { bookingId: booking.id, status: 'COMPLETED' });
    return booking;
  }

  async approveOrDisputeValuation(bookingId: string, customerId: string, decision: 'APPROVE' | 'DISPUTE', reason?: string) {
    const booking = await Booking.findOneBy({ id: bookingId });
    if (!booking) throw new NotFoundException('Booking not found');
    if (String(booking.customerId) !== customerId) throw new ForbiddenException('Not your booking');

    if (booking.status === 'COMPLETED' && decision === 'APPROVE') {
      return { booking };
    }

    if (decision === 'DISPUTE') {
      return this.transitionStatus(bookingId, 'DISPUTED', { sub: customerId, role: 'CUSTOMER' }, reason);
    }

    const completed = await this.completeBooking(
      booking,
      customerId,
      'CUSTOMER',
      'Customer approved valuation; inventory & wallet updated',
    );
    return { booking: completed };
  }

  async rateBooking(bookingId: string, customerId: string, rating: number, comment?: string) {
    const booking = await Booking.findOneBy({ id: bookingId });
    if (!booking || String(booking.customerId) !== customerId) throw new NotFoundException('Booking not found');
    if (booking.status !== 'COMPLETED' || !booking.collectorId) {
      throw new BadRequestException('Only completed pickups can be rated');
    }
    const review = Review.create({
      bookingId: booking.id,
      customerId: booking.customerId,
      collectorId: booking.collectorId,
      rating,
      comment,
    });
    await review.save();

    // update collector rating
    const collProfile = await CollectorProfile.findOne({ where: { userId: booking.collectorId } });
    if (collProfile) {
      const newCount = (collProfile.ratingCount || 0) + 1;
      const newAvg = ((collProfile.ratingAvg || 5) * (collProfile.ratingCount || 0) + rating) / newCount;
      collProfile.ratingCount = newCount;
      collProfile.ratingAvg = newAvg;
      await collProfile.save();
    }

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
    return this.service.acceptBooking(id, req.user.sub, req.user.role === 'ADMIN');
  }

  @Post(':id/decline')
  @Roles('COLLECTOR', 'ADMIN')
  decline(@Param('id') id: string, @Req() req: any) {
    return this.service.declineBooking(id, req.user.sub, req.user.role === 'ADMIN');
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
    return this.service.submitValuation(id, req.user, body);
  }

  @Post(':id/admin-complete')
  @Roles('ADMIN')
  adminComplete(@Param('id') id: string, @Req() req: any) {
    return this.service.adminComplete(id, req.user);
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
  imports: [PaymentsWalletModule, IntegrationCenterModule, IntegrationsModule],
  controllers: [BookingsController],
  providers: [BookingsDispatchService, EventsGateway],
  exports: [BookingsDispatchService, EventsGateway],
})export class BookingsDispatchModule {}
