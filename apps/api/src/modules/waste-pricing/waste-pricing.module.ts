import { Body, Controller, Get, Module, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DEFAULT_SERVICE_ZONES } from '@wrapscrap/config';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { validateCoupon } from '../../common/coupons';
import {
  AuditLog,
  Booking,
  CollectorProfile,
  Coupon,
  CustomerProfile,
  PricingRule,
  RecyclerProfile,
  ServiceZone,
  WasteMaterial,
} from '../../database/entities';
import { IsNull, MoreThan } from 'typeorm';

@ApiTags('waste-pricing')
@Controller('api/v1')
export class WastePricingController {
  @Get('stats/public')
  async publicStats() {
    const [completedBookings, activeHouseholds, verifiedCollectors, verifiedRecyclers] =
      await Promise.all([
        Booking.find({ where: { status: 'COMPLETED' } }),
        CustomerProfile.count({ where: { totalPickups: MoreThan(0) } }),
        CollectorProfile.count({ where: { status: 'APPROVED' } }),
        RecyclerProfile.count({ where: { status: 'APPROVED' } }),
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
    const coupons = await Coupon.find({
      where: [{ active: true, expiresAt: IsNull() }, { active: true, expiresAt: MoreThan(now) }],
      order: { createdAt: 'ASC' },
    });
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
    const coupon = await Coupon.findOne({ where: { code } });
    return validateCoupon(coupon as any, Number(body.feeInr ?? 0));
  }

  @Get('waste/materials')
  async listMaterials(@Query('cityCode') cityCode = 'MYSURU') {
    const code = cityCode.toUpperCase();
    const materials = await WasteMaterial.find({ where: { isActive: true }, order: { categoryGroup: 'ASC', name: 'ASC' } });
    const rules = await PricingRule.find({ where: { cityCode: code, isActive: true } });
    const ruleMap = new Map(rules.map((r: any) => [String(r.materialId), r]));

    return {
      cityCode: code,
      materials: materials.map((m: any) => {
        const rule = ruleMap.get(String(m.id));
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
    const dbZones = await ServiceZone.find();
    const byCode = new Map<string, any>();
    for (const zone of DEFAULT_SERVICE_ZONES) byCode.set(zone.code, zone);
    for (const zone of dbZones as any[]) byCode.set(zone.code, zone);
    const list = [...byCode.values()].filter((z: any) => z.active);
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
    const material = await WasteMaterial.findOneBy({ id });
    if (!material) return { error: 'Material not found' };

    let rule = await PricingRule.findOne({ where: { materialId: material.id, cityCode } });
    if (!rule) {
      rule = PricingRule.create({
        materialId: material.id,
        cityCode,
        ratePerUnitInr: body.ratePerUnitInr ?? material.ratePerUnitInr,
        disposalFeePerUnitInr: body.disposalFeePerUnitInr ?? material.disposalFeePerUnitInr,
        isActive: true,
      });
    } else {
      rule.ratePerUnitInr = body.ratePerUnitInr ?? material.ratePerUnitInr;
      rule.disposalFeePerUnitInr = body.disposalFeePerUnitInr ?? material.disposalFeePerUnitInr;
      rule.isActive = true;
    }
    await rule.save();

    await AuditLog.save(AuditLog.create({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: 'UPDATE_PRICING_RULE',
      targetType: 'WasteMaterial',
      targetId: id,
      metadata: { cityCode, ratePerUnitInr: rule.ratePerUnitInr },
    }));

    return { rule };
  }
}
@Module({
  controllers: [WastePricingController],
})export class WastePricingModule {}
