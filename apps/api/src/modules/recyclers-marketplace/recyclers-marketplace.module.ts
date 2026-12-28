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
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Model, Types } from 'mongoose';
import { createPurchaseOfferSchema, recyclerOnboardSchema } from '@wrapscrap/validation';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { ZodValidationPipe } from '../../common/zod.pipe';
import {
  InventoryBatchDoc,
  PurchaseOfferDoc,
  PurchaseOrderDoc,
  RecyclerProfileDoc,
} from '../../database/schemas';

@ApiTags('recyclers-marketplace')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1')
export class RecyclersMarketplaceController {
  constructor(
    @InjectModel(RecyclerProfileDoc.name) private recyclerModel: Model<RecyclerProfileDoc>,
    @InjectModel(InventoryBatchDoc.name) private inventoryModel: Model<InventoryBatchDoc>,
    @InjectModel(PurchaseOfferDoc.name) private offerModel: Model<PurchaseOfferDoc>,
    @InjectModel(PurchaseOrderDoc.name) private poModel: Model<PurchaseOrderDoc>,
  ) {}

  @Post('recyclers/onboard')
  @Roles('RECYCLER', 'ADMIN')
  @UsePipes(new ZodValidationPipe(recyclerOnboardSchema))
  async onboard(@Body() body: any, @Req() req: any) {
    const profile = await this.recyclerModel.findOneAndUpdate(
      { userId: new Types.ObjectId(req.user.sub) },
      { ...body, userId: new Types.ObjectId(req.user.sub), status: 'PENDING' },
      { upsert: true, new: true },
    );
    return { profile };
  }

  @Get('recyclers/me')
  @Roles('RECYCLER', 'ADMIN')
  async me(@Req() req: any) {
    const profile = await this.recyclerModel.findOne({ userId: new Types.ObjectId(req.user.sub) });
    return { profile };
  }

  @Get('inventory')
  @Roles('RECYCLER', 'ADMIN')
  async listInventory(@Query('categoryGroup') categoryGroup?: string, @Query('grade') grade?: string) {
    const filter: Record<string, unknown> = { status: 'AVAILABLE', availableWeightKg: { $gt: 0 } };
    if (categoryGroup) filter.categoryGroup = categoryGroup;
    if (grade) filter.grade = grade;
    const batches = await this.inventoryModel.find(filter).sort({ createdAt: -1 }).limit(100);
    return { batches };
  }

  @Post('marketplace/offers')
  @Roles('RECYCLER', 'ADMIN')
  @UsePipes(new ZodValidationPipe(createPurchaseOfferSchema))
  async submitOffer(@Body() body: any, @Req() req: any) {
    const profile = await this.recyclerModel.findOne({ userId: new Types.ObjectId(req.user.sub) });
    if (req.user.role === 'RECYCLER' && (!profile || profile.status !== 'APPROVED')) {
      throw new ForbiddenException('Only approved recyclers can submit purchase offers');
    }

    const batch = await this.inventoryModel.findById(body.batchId);
    if (!batch || batch.availableWeightKg < body.requestedWeightKg) {
      throw new BadRequestException('Insufficient inventory weight available in batch');
    }

    const offer = await this.offerModel.create({
      batchId: batch._id,
      recyclerId: new Types.ObjectId(req.user.sub),
      requestedWeightKg: body.requestedWeightKg,
      offeredPricePerKgInr: body.offeredPricePerKgInr,
      notes: body.notes,
    });
    return { offer };
  }

  @Get('marketplace/offers')
  @Roles('RECYCLER', 'ADMIN')
  async listOffers(@Req() req: any) {
    const filter = req.user.role === 'ADMIN' ? {} : { recyclerId: new Types.ObjectId(req.user.sub) };
    const offers = await this.offerModel.find(filter).sort({ createdAt: -1 }).limit(100);
    return { offers };
  }

  @Post('marketplace/purchase-orders')
  @Roles('RECYCLER', 'ADMIN')
  async createPurchaseOrder(
    @Body() body: { batchId: string; weightKg: number },
    @Req() req: any,
  ) {
    const profile = await this.recyclerModel.findOne({ userId: new Types.ObjectId(req.user.sub) });
    if (req.user.role === 'RECYCLER' && (!profile || profile.status !== 'APPROVED')) {
      throw new ForbiddenException('Only approved recyclers can place purchase orders');
    }

    const weightKg = Number(body.weightKg);
    if (!weightKg || weightKg <= 0) throw new BadRequestException('Invalid weightKg');

    // Atomic reservation preventing overselling
    const batch = await this.inventoryModel.findOneAndUpdate(
      { _id: body.batchId, status: 'AVAILABLE', availableWeightKg: { $gte: weightKg } },
      { $inc: { availableWeightKg: -weightKg } },
      { new: true },
    );

    if (!batch) {
      throw new BadRequestException('Insufficient stock or batch unavailable (prevented overselling)');
    }

    if (batch.availableWeightKg <= 0) {
      batch.status = 'SOLD';
      await batch.save();
    }

    const poNumber = `PO-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const totalAmountInr = Math.round(weightKg * batch.askingPricePerKgInr * 100) / 100;

    const purchaseOrder = await this.poModel.create({
      poNumber,
      batchId: batch._id,
      recyclerId: new Types.ObjectId(req.user.sub),
      weightKg,
      unitPriceInr: batch.askingPricePerKgInr,
      totalAmountInr,
      status: 'CONFIRMED',
    });

    return { purchaseOrder, batch };
  }

  @Get('marketplace/purchase-orders')
  @Roles('RECYCLER', 'ADMIN')
  async listOrders(@Req() req: any) {
    const filter = req.user.role === 'ADMIN' ? {} : { recyclerId: new Types.ObjectId(req.user.sub) };
    const orders = await this.poModel.find(filter).sort({ createdAt: -1 }).limit(100);
    return { orders };
  }
}

@Module({
  controllers: [RecyclersMarketplaceController],
})
export class RecyclersMarketplaceModule {}
