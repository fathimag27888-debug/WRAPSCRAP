export interface CouponLike {
  code: string;
  description?: string;
  discountType: string;
  discountValue: number;
  maxDiscountInr?: number;
  minFeeInr?: number;
  active?: boolean;
  expiresAt?: Date | string | null;
}

export function validateCoupon(
  coupon: CouponLike | null | undefined,
  feeInr: number,
): { valid: boolean; discountInr: number; message: string } {
  if (!coupon || coupon.active === false) {
    return { valid: false, discountInr: 0, message: 'Invalid coupon code' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, discountInr: 0, message: 'Coupon has expired' };
  }
  const fee = Math.max(0, Number(feeInr) || 0);
  if (fee <= 0) {
    return {
      valid: false,
      discountInr: 0,
      message: 'This coupon applies to paid pickup fees only. Scheduled pickups are already free.',
    };
  }
  if (fee < (coupon.minFeeInr ?? 0)) {
    return {
      valid: false,
      discountInr: 0,
      message: `Requires a pickup fee of at least ₹${coupon.minFeeInr}`,
    };
  }
  let discount =
    coupon.discountType === 'PERCENT'
      ? (fee * coupon.discountValue) / 100
      : coupon.discountValue;
  if (coupon.discountType === 'PERCENT' && coupon.maxDiscountInr && coupon.maxDiscountInr > 0) {
    discount = Math.min(discount, coupon.maxDiscountInr);
  }
  discount = Math.min(discount, fee);
  discount = Math.round(discount * 100) / 100;
  return { valid: true, discountInr: discount, message: `Coupon applied — ₹${discount} off` };
}
