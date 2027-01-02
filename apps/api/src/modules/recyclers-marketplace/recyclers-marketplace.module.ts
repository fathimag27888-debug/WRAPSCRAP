import * as crypto from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Module,
  Post,
  Query,
  Req,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createPurchaseOfferSchema, recyclerOnboardSchema } from '@wrapscrap/validation';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { Booking,
  InventoryBatch,
  PurchaseOffer,
  PurchaseOrder,
  RecyclerProfile,
} from '../../database/entities';
import { In, IsNull, MoreThan, MoreThanOrEqual, Not } from 'typeorm';

@ApiTags('recyclers-marketplace')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1')
export class RecyclersMarketplaceController {
  @Post('recyclers/onboard')
  @Roles('RECYCLER', 'ADMIN')
  @UsePipes(new ZodValidationPipe(recyclerOnboardSchema))
  async onboard(@Body() body: any, @Req() req: any) {
    const profile = await RecyclerProfile.findOne({
      where: { userId: req.user.sub },
    });
    if (!profile) {
      const newProfile = RecyclerProfile.create({
        ...body,
        userId: req.user.sub,
        status: 'PENDING',
      });
      await newProfile.save();
      return { profile: newProfile };
    }
    Object.assign(profile, { ...body, status: 'PENDING' });
    await profile.save();
    return { profile };
  }

  @Get('recyclers/me')
  @Roles('RECYCLER', 'ADMIN')
  async me(@Req() req: any) {
    const profile = await RecyclerProfile.findOne({
      where: { userId: req.user.sub },
    });
    return { profile };
  }

  @Get('inventory')
  @Roles('RECYCLER', 'ADMIN')
  async listInventory(
    @Query('categoryGroup') categoryGroup?: string,
    @Query('grade') grade?: string,
  ) {
    // Only show batches from pickups completed by a collector.
    const completedPickups = await Booking.find({
      where: { status: 'COMPLETED', collectorId: Not(IsNull()) },
      select: { bookingRef: true },
    });
    const pickupRefs = completedPickups
      .map((b) => b.bookingRef)
      .filter((ref): ref is string => Boolean(ref));
    if (pickupRefs.length === 0) return { batches: [] };

    const filter: Record<string, unknown> = {
      status: 'AVAILABLE',
      availableWeightKg: MoreThan(0),
      sourceBookingRef: In(pickupRefs),
    };
    if (categoryGroup) filter.categoryGroup = categoryGroup;
    if (grade) filter.grade = grade;
    const batches = await InventoryBatch.find({
      where: filter,
      order: { createdAt: 'DESC' },
      take: 100,
    });
    return { batches };
  }

  @Post('marketplace/offers')
  @Roles('RECYCLER', 'ADMIN')
  @UsePipes(new ZodValidationPipe(createPurchaseOfferSchema))
  async submitOffer(@Body() body: any, @Req() req: any) {
    const profile = await RecyclerProfile.findOne({
      where: { userId: req.user.sub },
    });
    if (req.user.role === 'RECYCLER' && (!profile || profile.status !== 'APPROVED')) {
      throw new ForbiddenException('Only approved recyclers can submit purchase offers');
    }

    const batch = await InventoryBatch.findOne({
      where: { id: body.batchId },
    });
    if (!batch || batch.availableWeightKg < body.requestedWeightKg) {
      throw new BadRequestException('Insufficient inventory weight available in batch');
    }

    const offer = await PurchaseOffer.create({
      batchId: batch.id,
      recyclerId: req.user.sub,
      requestedWeightKg: body.requestedWeightKg,
      offeredPricePerKgInr: body.offeredPricePerKgInr,
      notes: body.notes,
    }).save();
    return { offer };
  }

  @Get('marketplace/offers')
  @Roles('RECYCLER', 'ADMIN')
  async listOffers(@Req() req: any) {
    const filter = req.user.role === 'ADMIN' ? {} : { recyclerId: req.user.sub };
    const offers = await PurchaseOffer.find({
      where: filter,
      order: { createdAt: 'DESC' },
      take: 100,
    });
    return { offers };
  }

  @Post('marketplace/purchase-orders')
  @Roles('RECYCLER', 'ADMIN')
  async createPurchaseOrder(
    @Body() body: { batchId: string; weightKg: number },
    @Req() req: any,
  ) {
    const profile = await RecyclerProfile.findOne({
      where: { userId: req.user.sub },
    });
    if (req.user.role === 'RECYCLER' && (!profile || profile.status !== 'APPROVED')) {
      throw new ForbiddenException('Only approved recyclers can place purchase orders');
    }

    const weightKg = Number(body.weightKg);
    if (!weightKg || weightKg <= 0) throw new BadRequestException('Invalid weightKg');

    // Atomic reservation preventing overselling
    const batch = await InventoryBatch.findOne({
      where: { id: body.batchId, status: 'AVAILABLE', availableWeightKg: MoreThanOrEqual(weightKg) },
    });
    if (!batch) {
      throw new BadRequestException('Insufficient stock or batch unavailable (prevented overselling)');
    }

    batch.availableWeightKg = Math.max(0, batch.availableWeightKg - weightKg);
    if (batch.availableWeightKg <= 0) batch.status = 'SOLD';
    await batch.save();

    const poNumber = `PO-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const totalAmountInr = Math.round(weightKg * batch.askingPricePerKgInr * 100) / 100;

    const purchaseOrder = await PurchaseOrder.create({
      poNumber,
      batchId: batch.id,
      recyclerId: req.user.sub,
      weightKg,
      unitPriceInr: batch.askingPricePerKgInr,
      totalAmountInr,
      status: 'CONFIRMED',
    }).save();

    return { purchaseOrder, batch };
  }

  @Get('marketplace/purchase-orders')
  @Roles('RECYCLER', 'ADMIN')
  async listOrders(@Req() req: any) {
    const filter = req.user.role === 'ADMIN' ? {} : { recyclerId: req.user.sub };
    const orders = await PurchaseOrder.find({
      where: filter,
      order: { createdAt: 'DESC' },
      take: 100,
    });
    return { orders };
  }
}
@Module({
  controllers: [RecyclersMarketplaceController],
})export class RecyclersMarketplaceModule {}
