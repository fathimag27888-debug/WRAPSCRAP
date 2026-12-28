import { Body, Controller, Get, Module, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Model } from 'mongoose';
import { DEFAULT_SERVICE_ZONES } from '@wrapscrap/config';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { validateCoupon } from '../../common/coupons';
import {
  AuditLogDoc,
  BookingDoc,
  CollectorProfileDoc,
  CouponDoc,
  CustomerProfileDoc,
  PricingRuleDoc,
  RecyclerProfileDoc,
  ServiceZoneDoc,
  WasteMaterialDoc,
} from '../../database/schemas';

@ApiTags('waste-pricing')
@Controller('api/v1')
export class WastePricingController {
  constructor(
    @InjectModel(WasteMaterialDoc.name) private materialModel: Model<WasteMaterialDoc>,
    @InjectModel(PricingRuleDoc.name) private pricingModel: Model<PricingRuleDoc>,
    @InjectModel(ServiceZoneDoc.name) private zoneModel: Model<ServiceZoneDoc>,
    @InjectModel(AuditLogDoc.name) private auditModel: Model<AuditLogDoc>,
    @InjectModel(CouponDoc.name) private couponModel: Model<CouponDoc>,
    @InjectModel(BookingDoc.name) private bookingModel: Model<BookingDoc>,
    @InjectModel(CollectorProfileDoc.name) private collectorModel: Model<CollectorProfileDoc>,
    @InjectModel(RecyclerProfileDoc.name) private recyclerModel: Model<RecyclerProfileDoc>,
    @InjectModel(CustomerProfileDoc.name) private customerModel: Model<CustomerProfileDoc>,
  ) {}

  @Get('stats/public')
  async publicStats() {
    const [completedBookings, activeHouseholds, verifiedCollectors, verifiedRecyclers] =
      await Promise.all([
        this.bookingModel.find({ status: 'COMPLETED' }).select('items actualValueInr co2SavedKg'),
        this.customerModel.countDocuments({ totalPickups: { $gt: 0 } }),
        this.collectorModel.countDocuments({ status: 'APPROVED' }),
        this.recyclerModel.countDocuments({ status: 'APPROVED' }),
      ]);

    const totalWasteKg = completedBookings.reduce(
      (sum: number, b: any) =>
        sum +
        (b.items ?? []).reduce(
          (s: number, i: any) => s + Number(i.actualQty ?? i.estimatedQty ?? 0),
          0,
        ),
      0,
    );
    const totalCo2SavedKg = completedBookings.reduce(
      (sum: number, b: any) => sum + Number(b.co2SavedKg ?? 0),
      0,
    );
    const totalSettlementValueInr = completedBookings.reduce(
      (sum: number, b: any) => sum + Number(b.actualValueInr ?? 0),
      0,
    );

    return {
      stats: {
        completedPickups: completedBookings.length,
        totalWasteKg: Math.round(totalWasteKg * 100) / 100,
        totalCo2SavedKg: Math.round(totalCo2SavedKg * 100) / 100,
        totalSettlementValueInr: Math.round(totalSettlementValueInr * 100) / 100,
        activeHouseholds,
        verifiedCollectors,
        verifiedRecyclers,
      },
    };
  }

  @Get('coupons')
  async listCoupons() {
    const now = new Date();
    const coupons = await this.couponModel
      .find({ active: true, $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }] })
      .sort({ createdAt: 1 });
    return {
      coupons: coupons.map((c: any) => ({
        code: c.code,
        description: c.description,
        discountType: c.discountType,
        discountValue: c.discountValue,
        maxDiscountInr: c.maxDiscountInr,
        minFeeInr: c.minFeeInr,
        expiresAt: c.expiresAt,
      })),
    };
  }

  @Post('coupons/validate')
  async validate(@Body() body: { code: string; feeInr?: number }) {
    const code = String(body.code || '').trim().toUpperCase();
    const coupon = await this.couponModel.findOne({ code });
    return validateCoupon(coupon as any, Number(body.feeInr ?? 0));
  }

  @Get('waste/materials')
  async listMaterials(@Query('cityCode') cityCode = 'MYSURU') {
    const code = cityCode.toUpperCase();
    const materials = await this.materialModel.find({ isActive: true }).sort({ categoryGroup: 1, name: 1 });
    const rules = await this.pricingModel.find({ cityCode: code, isActive: true });
    const ruleMap = new Map(rules.map((r: any) => [String(r.materialId), r]));

    return {
      cityCode: code,
      materials: materials.map((m: any) => {
        const rule = ruleMap.get(String(m._id));
        return {
          id: m.id,
          slug: m.slug,
          name: m.name,
          categoryGroup: m.categoryGroup,
          grade: m.grade,
          unit: m.unit,
          ratePerUnitInr: (rule as any)?.ratePerUnitInr ?? m.ratePerUnitInr,
          disposalFeePerUnitInr: (rule as any)?.disposalFeePerUnitInr ?? m.disposalFeePerUnitInr,
          minQty: m.minQty,
          maxQty: m.maxQty,
          co2FactorKg: m.co2FactorKg,
          description: m.description,
          isActive: m.isActive,
        };
      }),
    };
  }

  @Get('waste/serviceability')
  async checkServiceability(@Query('pincode') pincode?: string, @Query('cityCode') cityCode?: string) {
    const zones = await this.zoneModel.find({ active: true });
    const list = zones.length > 0 ? zones : (DEFAULT_SERVICE_ZONES as any[]).filter((z: any) => z.active);
    if (pincode) {
      const match = list.find((z: any) => z.pincodes.includes(pincode.trim()));
      return { serviceable: Boolean(match), zone: match ?? null, pincode };
    }
    if (cityCode) {
      const match = list.find((z: any) => z.code === cityCode.toUpperCase());
      return { serviceable: Boolean(match), zone: match ?? null };
    }
    return { zones: list };
  }

  @Patch('pricing/materials/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  async updatePricing(
    @Param('id') id: string,
    @Body() body: { cityCode?: string; ratePerUnitInr?: number; disposalFeePerUnitInr?: number },
    @Req() req: any,
  ) {
    const cityCode = (body.cityCode || 'MYSURU').toUpperCase();
    const material = await this.materialModel.findById(id);
    if (!material) return { error: 'Material not found' };

    const rule = await this.pricingModel.findOneAndUpdate(
      { materialId: material._id, cityCode },
      {
        materialId: material._id,
        cityCode,
        ratePerUnitInr: body.ratePerUnitInr ?? material.ratePerUnitInr,
        disposalFeePerUnitInr: body.disposalFeePerUnitInr ?? material.disposalFeePerUnitInr,
        isActive: true,
      },
      { upsert: true, new: true },
    );

    await this.auditModel.create({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: 'UPDATE_PRICING_RULE',
      targetType: 'WasteMaterial',
      targetId: id,
      metadata: { cityCode, ratePerUnitInr: rule.ratePerUnitInr },
    });

    return { rule };
  }
}

@Module({
  controllers: [WastePricingController],
})
export class WastePricingModule {}
