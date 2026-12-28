import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ collection: 'users', timestamps: true })
export class UserDoc extends Document {
  @Prop({ required: true, unique: true }) phone!: string;
  @Prop({ unique: true, sparse: true }) email?: string;
  @Prop() passwordHash?: string;
  @Prop() name?: string;
  @Prop({
    required: true,
    enum: ['CUSTOMER', 'COLLECTOR', 'RECYCLER', 'CORPORATE', 'OPS_ADMIN', 'ADMIN', 'SUPER_ADMIN'],
    default: 'CUSTOMER',
  })
  role!: string;
  @Prop({ default: 'MYSURU' }) cityCode!: string;
  @Prop({ enum: ['ACTIVE', 'SUSPENDED'], default: 'ACTIVE' }) status!: string;
  @Prop() fcmToken?: string;
  @Prop() emailVerifiedAt?: Date;
  @Prop() emailVerificationTokenHash?: string;
  @Prop() emailVerificationExpiresAt?: Date;
  @Prop({ default: 0 }) failedLoginAttempts!: number;
  @Prop() lockedUntil?: Date;
  @Prop({ default: false }) mfaEnabled!: boolean;
}
export const UserSchema = SchemaFactory.createForClass(UserDoc);
UserSchema.index({ role: 1, cityCode: 1 });

@Schema({ collection: 'otp_challenges', timestamps: true })
export class OtpChallengeDoc extends Document {
  @Prop({ required: true }) phone!: string;
  @Prop({ required: true }) role!: string;
  @Prop({ required: true }) otpHash!: string;
  @Prop({ required: true }) expiresAt!: Date;
  @Prop({ default: 0 }) attempts!: number;
  @Prop() consumedAt?: Date;
}
export const OtpChallengeSchema = SchemaFactory.createForClass(OtpChallengeDoc);
OtpChallengeSchema.index({ phone: 1, role: 1, createdAt: -1 });

@Schema({ collection: 'refresh_tokens', timestamps: true })
export class RefreshTokenDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) userId!: Types.ObjectId;
  @Prop({ required: true, unique: true }) tokenHash!: string;
  @Prop({ required: true }) expiresAt!: Date;
  @Prop() revokedAt?: Date;
}
export const RefreshTokenSchema = SchemaFactory.createForClass(RefreshTokenDoc);

@Schema({ collection: 'customer_profiles', timestamps: true })
export class CustomerProfileDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true, unique: true }) userId!: Types.ObjectId;
  @Prop({ default: 0 }) totalWasteKg!: number;
  @Prop({ default: 0 }) totalCo2SavedKg!: number;
  @Prop({ default: 0 }) totalPickups!: number;
  @Prop({ default: 0 }) rewardPoints!: number;
}
export const CustomerProfileSchema = SchemaFactory.createForClass(CustomerProfileDoc);

@Schema({ collection: 'collector_profiles', timestamps: true })
export class CollectorProfileDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true, unique: true }) userId!: Types.ObjectId;
  @Prop({ enum: ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'], default: 'PENDING' }) status!: string;
  @Prop({ default: 'MYSURU' }) cityCode!: string;
  @Prop({ default: 'CENTRAL' }) serviceZone!: string;
  @Prop({ required: true }) vehicleType!: string;
  @Prop({ required: true }) vehicleNumber!: string;
  @Prop({ required: true }) idDocType!: string;
  @Prop({ required: true }) idDocLast4!: string;
  @Prop() bankAccountLast4?: string;
  @Prop() ifscCode?: string;
  @Prop() upiId?: string;
  @Prop({ default: false }) isOnline!: boolean;
  @Prop() currentLat?: number;
  @Prop() currentLng?: number;
  @Prop() lastLocationAt?: Date;
  @Prop({ default: 5.0 }) ratingAvg!: number;
  @Prop({ default: 0 }) ratingCount!: number;
  @Prop({ default: 0 }) totalJobsCompleted!: number;
  @Prop({ default: 0 }) totalEarningsInr!: number;
}
export const CollectorProfileSchema = SchemaFactory.createForClass(CollectorProfileDoc);
CollectorProfileSchema.index({ status: 1, cityCode: 1, isOnline: 1 });

@Schema({ collection: 'recycler_profiles', timestamps: true })
export class RecyclerProfileDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true, unique: true }) userId!: Types.ObjectId;
  @Prop({ required: true }) businessName!: string;
  @Prop({ required: true }) contactPerson!: string;
  @Prop({ required: true }) address!: string;
  @Prop({ default: 'MYSURU' }) cityCode!: string;
  @Prop() gstNumber?: string;
  @Prop({ required: true }) registrationNumber!: string;
  @Prop({ type: [String], default: [] }) preferredCategories!: string[];
  @Prop({ default: 1000 }) monthlyCapacityKg!: number;
  @Prop({ enum: ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'], default: 'PENDING' }) status!: string;
}
export const RecyclerProfileSchema = SchemaFactory.createForClass(RecyclerProfileDoc);

@Schema({ collection: 'addresses', timestamps: true })
export class AddressDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) userId!: Types.ObjectId;
  @Prop({ required: true }) label!: string;
  @Prop({ required: true }) addressLine!: string;
  @Prop() landmark?: string;
  @Prop({ required: true }) pincode!: string;
  @Prop({ default: 'MYSURU' }) cityCode!: string;
  @Prop({ required: true }) lat!: number;
  @Prop({ required: true }) lng!: number;
  @Prop({ default: false }) isDefault!: boolean;
}
export const AddressSchema = SchemaFactory.createForClass(AddressDoc);

@Schema({ collection: 'coupons', timestamps: true })
export class CouponDoc extends Document {
  @Prop({ required: true, unique: true, uppercase: true }) code!: string;
  @Prop({ required: true }) description!: string;
  @Prop({ enum: ['FLAT', 'PERCENT'], default: 'FLAT' }) discountType!: string;
  @Prop({ required: true }) discountValue!: number;
  @Prop({ default: 0 }) maxDiscountInr!: number;
  @Prop({ default: 0 }) minFeeInr!: number;
  @Prop({ default: true }) active!: boolean;
  @Prop() expiresAt?: Date;
}
export const CouponSchema = SchemaFactory.createForClass(CouponDoc);

@Schema({ collection: 'service_zones', timestamps: true })
export class ServiceZoneDoc extends Document {
  @Prop({ required: true, unique: true }) code!: string;
  @Prop({ required: true }) name!: string;
  @Prop({ required: true }) state!: string;
  @Prop({ type: [String], default: [] }) pincodes!: string[];
  @Prop({ default: true }) active!: boolean;
}
export const ServiceZoneSchema = SchemaFactory.createForClass(ServiceZoneDoc);

@Schema({ collection: 'waste_categories', timestamps: true })
export class WasteCategoryDoc extends Document {
  @Prop({ required: true, unique: true }) code!: string;
  @Prop({ required: true }) name!: string;
  @Prop() description?: string;
  @Prop({ default: true }) isActive!: boolean;
}
export const WasteCategorySchema = SchemaFactory.createForClass(WasteCategoryDoc);

@Schema({ collection: 'waste_materials', timestamps: true })
export class WasteMaterialDoc extends Document {
  @Prop({ required: true, unique: true }) slug!: string;
  @Prop({ required: true }) name!: string;
  @Prop({ required: true, enum: ['PAPER', 'PLASTIC', 'METALS', 'ELECTRONIC_WASTE', 'GLASS', 'OTHER'] })
  categoryGroup!: string;
  @Prop({ enum: ['GRADE_A', 'GRADE_B', 'MIXED'], default: 'GRADE_A' }) grade!: string;
  @Prop({ enum: ['KG', 'PIECE'], default: 'KG' }) unit!: string;
  @Prop({ required: true, default: 0 }) ratePerUnitInr!: number;
  @Prop({ default: 0 }) disposalFeePerUnitInr!: number;
  @Prop({ default: 1 }) minQty!: number;
  @Prop({ default: 10000 }) maxQty!: number;
  @Prop({ default: 1.2 }) co2FactorKg!: number;
  @Prop({ default: '' }) description!: string;
  @Prop({ default: true }) isActive!: boolean;
}
export const WasteMaterialSchema = SchemaFactory.createForClass(WasteMaterialDoc);

@Schema({ collection: 'pricing_rules', timestamps: true })
export class PricingRuleDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'WasteMaterialDoc', required: true }) materialId!: Types.ObjectId;
  @Prop({ required: true }) cityCode!: string;
  @Prop({ default: 'GRADE_A' }) grade!: string;
  @Prop({ required: true }) ratePerUnitInr!: number;
  @Prop({ default: 0 }) disposalFeePerUnitInr!: number;
  @Prop({ default: Date.now }) effectiveFrom!: Date;
  @Prop() effectiveTo?: Date;
  @Prop({ default: true }) isActive!: boolean;
}
export const PricingRuleSchema = SchemaFactory.createForClass(PricingRuleDoc);
PricingRuleSchema.index({ materialId: 1, cityCode: 1, isActive: 1 });

@Schema({ collection: 'bookings', timestamps: true })
export class BookingDoc extends Document {
  @Prop({ required: true, unique: true }) bookingRef!: string;
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) customerId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, ref: 'UserDoc' }) collectorId?: Types.ObjectId;
  @Prop({ default: 'MYSURU' }) cityCode!: string;
  @Prop({
    enum: ['INSTANT', 'SCHEDULED', 'RECURRING', 'BULK', 'APARTMENT', 'COMMERCIAL', 'SPECIAL'],
    default: 'INSTANT',
  })
  pickupType!: string;
  @Prop({
    enum: [
      'PENDING',
      'SEARCHING_COLLECTOR',
      'ASSIGNED',
      'ACCEPTED',
      'EN_ROUTE',
      'ARRIVED',
      'INSPECTING',
      'AWAITING_APPROVAL',
      'COMPLETED',
      'CANCELLED',
      'DISPUTED',
      'FAILED',
    ],
    default: 'PENDING',
  })
  status!: string;
  @Prop({ required: true }) addressLine!: string;
  @Prop({ required: true }) pincode!: string;
  @Prop({ required: true }) lat!: number;
  @Prop({ required: true }) lng!: number;
  @Prop() scheduledAt?: Date;
  @Prop({ type: [Object], default: [] }) items!: Array<Record<string, unknown>>;
  @Prop({ required: true, default: 0 }) estimatedValueInr!: number;
  @Prop() actualValueInr?: number;
  @Prop({ default: 0 }) collectionFeeInr!: number;
  @Prop() couponCode?: string;
  @Prop({ default: 0 }) couponDiscountInr?: number;
  @Prop() netSettlementInr?: number;
  @Prop({ enum: ['PAY_CUSTOMER', 'COLLECT_FEE', 'ZERO'], default: 'PAY_CUSTOMER' })
  settlementDirection!: string;
  @Prop({ default: 0 }) co2SavedKg!: number;
  @Prop({ type: [String], default: [] }) photos!: string[];
  @Prop() notes?: string;
}
export const BookingSchema = SchemaFactory.createForClass(BookingDoc);
BookingSchema.index({ customerId: 1, createdAt: -1 });
BookingSchema.index({ collectorId: 1, status: 1 });

@Schema({ collection: 'assignments', timestamps: true })
export class AssignmentDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'BookingDoc', required: true }) bookingId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) collectorId!: Types.ObjectId;
  @Prop({ enum: ['OFFERED', 'ACCEPTED', 'REJECTED', 'TIMED_OUT', 'REASSIGNED'], default: 'OFFERED' })
  status!: string;
  @Prop() distanceKm?: number;
  @Prop() etaMinutes?: number;
}
export const AssignmentSchema = SchemaFactory.createForClass(AssignmentDoc);

@Schema({ collection: 'pickup_events', timestamps: true })
export class PickupEventDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'BookingDoc', required: true }) bookingId!: Types.ObjectId;
  @Prop({ required: true }) status!: string;
  @Prop() actorId?: string;
  @Prop() actorRole?: string;
  @Prop() note?: string;
}
export const PickupEventSchema = SchemaFactory.createForClass(PickupEventDoc);
PickupEventSchema.index({ bookingId: 1, createdAt: 1 });

@Schema({ collection: 'weight_records', timestamps: true })
export class WeightRecordDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'BookingDoc', required: true }) bookingId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) collectorId!: Types.ObjectId;
  @Prop({ type: [Object], required: true }) items!: Array<Record<string, unknown>>;
  @Prop({ type: [String], default: [] }) verificationPhotos!: string[];
  @Prop({ required: true }) totalCalculatedInr!: number;
  @Prop() notes?: string;
}
export const WeightRecordSchema = SchemaFactory.createForClass(WeightRecordDoc);

@Schema({ collection: 'payments', timestamps: true })
export class PaymentDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'BookingDoc', required: true }) bookingId!: Types.ObjectId;
  @Prop({ enum: ['COLLECTION_FEE', 'SCRAP_PAYOUT', 'RECYCLER_PURCHASE', 'REFUND'], required: true })
  type!: string;
  @Prop({ enum: ['CREATED', 'CAPTURED', 'FAILED', 'REFUNDED'], default: 'CREATED' }) status!: string;
  @Prop({ required: true }) amountInr!: number;
  @Prop({ unique: true, sparse: true }) razorpayOrderId?: string;
  @Prop({ unique: true, sparse: true }) razorpayPaymentId?: string;
  @Prop() razorpaySignature?: string;
  @Prop() idempotencyKey?: string;
  @Prop({ type: Object }) metadata?: Record<string, unknown>;
}
export const PaymentSchema = SchemaFactory.createForClass(PaymentDoc);

@Schema({ collection: 'wallets', timestamps: true })
export class WalletDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true, unique: true }) userId!: Types.ObjectId;
  @Prop({ default: 0 }) withdrawableBalanceInr!: number;
  @Prop({ default: 0 }) promoCreditsInr!: number;
  @Prop({ default: 0 }) rewardPoints!: number;
}
export const WalletSchema = SchemaFactory.createForClass(WalletDoc);

@Schema({ collection: 'wallet_transactions', timestamps: true })
export class WalletTransactionDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'WalletDoc', required: true }) walletId!: Types.ObjectId;
  @Prop({ enum: ['EARNING_CREDIT', 'PROMO_CREDIT', 'REFUND_CREDIT', 'WITHDRAWAL', 'COMMISSION'], required: true })
  type!: string;
  @Prop({ required: true }) amountInr!: number;
  @Prop({ required: true }) referenceId!: string;
  @Prop() description?: string;
}
export const WalletTransactionSchema = SchemaFactory.createForClass(WalletTransactionDoc);

@Schema({ collection: 'settlements', timestamps: true })
export class SettlementDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) beneficiaryId!: Types.ObjectId;
  @Prop({ enum: ['CUSTOMER', 'COLLECTOR', 'RECYCLER'], required: true }) beneficiaryRole!: string;
  @Prop({ required: true }) grossAmountInr!: number;
  @Prop({ default: 0 }) commissionInr!: number;
  @Prop({ required: true }) netAmountInr!: number;
  @Prop({ enum: ['PENDING', 'PROCESSED', 'FAILED'], default: 'PENDING' }) status!: string;
  @Prop() payoutReference?: string;
}
export const SettlementSchema = SchemaFactory.createForClass(SettlementDoc);

@Schema({ collection: 'inventory_batches', timestamps: true })
export class InventoryBatchDoc extends Document {
  @Prop({ required: true, unique: true }) batchNumber!: string;
  @Prop({ required: true }) materialId!: string;
  @Prop({ required: true }) materialName!: string;
  @Prop({ required: true }) categoryGroup!: string;
  @Prop({ default: 'GRADE_A' }) grade!: string;
  @Prop({ required: true }) totalWeightKg!: number;
  @Prop({ required: true }) availableWeightKg!: number;
  @Prop({ default: 'Mysuru Aggregation Hub' }) storageLocation!: string;
  @Prop({ required: true }) acquisitionPricePerKgInr!: number;
  @Prop({ required: true }) askingPricePerKgInr!: number;
  @Prop() sourceBookingRef?: string;
  @Prop({ enum: ['AVAILABLE', 'RESERVED', 'SOLD'], default: 'AVAILABLE' }) status!: string;
}
export const InventoryBatchSchema = SchemaFactory.createForClass(InventoryBatchDoc);

@Schema({ collection: 'purchase_offers', timestamps: true })
export class PurchaseOfferDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'InventoryBatchDoc', required: true }) batchId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) recyclerId!: Types.ObjectId;
  @Prop({ required: true }) requestedWeightKg!: number;
  @Prop({ required: true }) offeredPricePerKgInr!: number;
  @Prop({ enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'COUNTERED'], default: 'PENDING' }) status!: string;
  @Prop() notes?: string;
}
export const PurchaseOfferSchema = SchemaFactory.createForClass(PurchaseOfferDoc);

@Schema({ collection: 'purchase_orders', timestamps: true })
export class PurchaseOrderDoc extends Document {
  @Prop({ required: true, unique: true }) poNumber!: string;
  @Prop({ type: Types.ObjectId, ref: 'InventoryBatchDoc', required: true }) batchId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) recyclerId!: Types.ObjectId;
  @Prop({ required: true }) weightKg!: number;
  @Prop({ required: true }) unitPriceInr!: number;
  @Prop({ required: true }) totalAmountInr!: number;
  @Prop({ enum: ['CONFIRMED', 'DISPATCHED', 'DELIVERED', 'CANCELLED'], default: 'CONFIRMED' })
  status!: string;
}
export const PurchaseOrderSchema = SchemaFactory.createForClass(PurchaseOrderDoc);

@Schema({ collection: 'subscriptions', timestamps: true })
export class SubscriptionDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) customerId!: Types.ObjectId;
  @Prop({ enum: ['WEEKLY', 'BIWEEKLY', 'MONTHLY'], required: true }) cadence!: string;
  @Prop({ default: true }) active!: boolean;
}
export const SubscriptionSchema = SchemaFactory.createForClass(SubscriptionDoc);

@Schema({ collection: 'rewards', timestamps: true })
export class RewardDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) userId!: Types.ObjectId;
  @Prop({ required: true }) title!: string;
  @Prop({ required: true }) points!: number;
}
export const RewardSchema = SchemaFactory.createForClass(RewardDoc);

@Schema({ collection: 'notifications', timestamps: true })
export class NotificationDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) userId!: Types.ObjectId;
  @Prop({ enum: ['IN_APP', 'PUSH', 'EMAIL', 'SMS', 'WHATSAPP'], default: 'IN_APP' }) channel!: string;
  @Prop({ required: true }) title!: string;
  @Prop({ required: true }) body!: string;
  @Prop({ default: false }) read!: boolean;
  @Prop({ default: 'SENT' }) deliveryStatus!: string;
}
export const NotificationSchema = SchemaFactory.createForClass(NotificationDoc);

@Schema({ collection: 'reviews', timestamps: true })
export class ReviewDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'BookingDoc', required: true, unique: true }) bookingId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) customerId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) collectorId!: Types.ObjectId;
  @Prop({ required: true, min: 1, max: 5 }) rating!: number;
  @Prop() comment?: string;
}
export const ReviewSchema = SchemaFactory.createForClass(ReviewDoc);

@Schema({ collection: 'complaints', timestamps: true })
export class ComplaintDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) userId!: Types.ObjectId;
  @Prop() bookingRef?: string;
  @Prop({ required: true }) subject!: string;
  @Prop({ required: true }) description!: string;
  @Prop({ enum: ['OPEN', 'IN_REVIEW', 'RESOLVED'], default: 'OPEN' }) status!: string;
}
export const ComplaintSchema = SchemaFactory.createForClass(ComplaintDoc);

@Schema({ collection: 'audit_logs', timestamps: true })
export class AuditLogDoc extends Document {
  @Prop({ required: true }) actorId!: string;
  @Prop({ required: true }) actorRole!: string;
  @Prop({ required: true }) action!: string;
  @Prop({ required: true }) targetType!: string;
  @Prop({ required: true }) targetId!: string;
  @Prop({ type: Object }) metadata?: Record<string, unknown>;
}
export const AuditLogSchema = SchemaFactory.createForClass(AuditLogDoc);
AuditLogSchema.index({ createdAt: -1 });

@Schema({ collection: 'integration_settings', timestamps: true })
export class IntegrationSettingDoc extends Document {
  @Prop({ required: true, unique: true, default: 'default' }) key!: string;
  // Brevo transactional email (SMTP relay or HTTP API)
  @Prop({ default: '' }) brevoSmtpHost!: string;
  @Prop({ default: 587 }) brevoSmtpPort!: number;
  @Prop({ default: '' }) brevoSmtpUser!: string;
  @Prop({ default: '' }) brevoSmtpPass!: string;
  @Prop({ default: '' }) brevoEmailApiKey!: string;
  @Prop({ default: '' }) brevoFromEmail!: string;
  @Prop({ default: 'WRAPSCRAP' }) brevoFromName!: string;
  // Brevo transactional SMS
  @Prop({ default: '' }) brevoSmsApiKey!: string;
  @Prop({ default: 'WRAPSC' }) smsSender!: string;
  // Razorpay
  @Prop({ default: '' }) razorpayKeyId!: string;
  @Prop({ default: '' }) razorpayKeySecret!: string;
  @Prop({ default: '' }) razorpayWebhookSecret!: string;
  // Gemini
  @Prop({ default: '' }) geminiApiKey!: string;
  @Prop({ default: 'gemini-3.8-flash' }) geminiModel!: string;
  // Billing automation
  @Prop({ default: true }) autoEmailInvoice!: boolean;
  @Prop({ default: true }) autoSmsReceipt!: boolean;
  @Prop({ default: 'INV' }) invoicePrefix!: string;
  @Prop({ default: 'WRAPSCRAP Recycling Pvt Ltd' }) billingCompanyName!: string;
  @Prop({ default: '' }) billingGstin!: string;
  @Prop({ default: '' }) billingAddress!: string;
  @Prop({ type: Types.ObjectId, ref: 'UserDoc' }) updatedBy?: Types.ObjectId;
}
export const IntegrationSettingSchema = SchemaFactory.createForClass(IntegrationSettingDoc);

@Schema({ collection: 'password_reset_tokens', timestamps: true })
export class PasswordResetTokenDoc extends Document {
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) userId!: Types.ObjectId;
  @Prop({ required: true, unique: true }) tokenHash!: string;
  @Prop({ required: true }) expiresAt!: Date;
  @Prop() usedAt?: Date;
  @Prop({ default: 0 }) attempts!: number;
}
export const PasswordResetTokenSchema = SchemaFactory.createForClass(PasswordResetTokenDoc);
PasswordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Centralized admin integration configuration. Provider secrets live only inside
// encryptedCredentials (AES-256-GCM); readable public settings live in publicConfiguration.
@Schema({ collection: 'integration_configs', timestamps: true })
export class IntegrationConfigDoc extends Document {
  @Prop({ required: true, unique: true }) provider!: string;
  @Prop({ required: true }) service!: string;
  @Prop({ enum: ['test', 'live', 'production', 'development'], default: 'production' })
  environment!: string;
  @Prop({ type: Object, default: {} }) encryptedCredentials!: Record<string, any>;
  @Prop({ type: Object, default: {} }) publicConfiguration!: Record<string, any>;
  @Prop({ default: false }) isEnabled!: boolean;
  @Prop({ default: false }) isValidated!: boolean;
  @Prop({
    enum: [
      'connected',
      'disconnected',
      'not_configured',
      'testing',
      'authentication_failed',
      'rate_limited',
      'provider_unavailable',
      'disabled',
    ],
    default: 'not_configured',
  })
  healthStatus!: string;
  @Prop() lastTestedAt?: Date;
  @Prop() lastSuccessfulAt?: Date;
  @Prop() lastError?: string;
  @Prop({ default: 1 }) secretVersion!: number;
  @Prop() validatedFingerprint?: string;
  @Prop() createdBy?: string;
  @Prop() updatedBy?: string;
}
export const IntegrationConfigSchema = SchemaFactory.createForClass(IntegrationConfigDoc);

@Schema({ collection: 'integration_logs', timestamps: true })
export class IntegrationLogDoc extends Document {
  @Prop({ required: true }) provider!: string;
  @Prop({ required: true }) action!: string;
  @Prop({ enum: ['success', 'failure', 'info'], default: 'info' }) outcome!: string;
  @Prop() healthStatus?: string;
  @Prop() message?: string;
  @Prop({ type: Object }) metadata?: Record<string, unknown>;
  @Prop() actorId?: string;
}
export const IntegrationLogSchema = SchemaFactory.createForClass(IntegrationLogDoc);
IntegrationLogSchema.index({ createdAt: -1 });
IntegrationLogSchema.index({ provider: 1, createdAt: -1 });

@Schema({ collection: 'invoices', timestamps: true })
export class InvoiceDoc extends Document {
  @Prop({ required: true, unique: true }) invoiceNumber!: string;
  @Prop({ type: Types.ObjectId, ref: 'PaymentDoc', required: true, unique: true }) paymentId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, ref: 'BookingDoc', required: true }) bookingId!: Types.ObjectId;
  @Prop({ type: Types.ObjectId, ref: 'UserDoc', required: true }) customerId!: Types.ObjectId;
  @Prop({ default: '' }) customerName!: string;
  @Prop({ default: '' }) customerEmail!: string;
  @Prop({ default: '' }) customerPhone!: string;
  @Prop({ required: true }) amountInr!: number;
  @Prop({ default: 0 }) taxInr!: number;
  @Prop({ default: 0 }) totalInr!: number;
  @Prop({ type: [Object], default: [] }) lineItems!: Array<Record<string, unknown>>;
  @Prop({ enum: ['ISSUED', 'VOID'], default: 'ISSUED' }) status!: string;
  @Prop({ default: 'PENDING' }) emailStatus!: string;
  @Prop({ default: 'PENDING' }) smsStatus!: string;
  @Prop() emailMessageId?: string;
  @Prop() smsMessageId?: string;
  @Prop() error?: string;
  @Prop({ required: true }) html!: string;
}
export const InvoiceSchema = SchemaFactory.createForClass(InvoiceDoc);
InvoiceSchema.index({ createdAt: -1 });
