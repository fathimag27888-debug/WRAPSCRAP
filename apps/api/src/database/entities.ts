import { BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** Base entity that also exposes the legacy `_id` field in JSON responses. */
export class AppEntity extends BaseEntity {
  toJSON() {
    return { ...this, _id: (this as any).id };
  }
}

// ---------- User ----------
@Entity('users')
@Index(['role', 'cityCode'])
export class User extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  phone!: string;

  @Column({ unique: true, nullable: true })
  email?: string;

  @Column({ nullable: true })
  passwordHash?: string;

  @Column({ nullable: true })
  name?: string;

  @Column({ default: 'CUSTOMER' })
  role!: string;

  @Column({ default: 'MYSURU' })
  cityCode!: string;

  @Column({ default: 'ACTIVE' })
  status!: string;

  @Column({ nullable: true })
  fcmToken?: string;

  @Column({ type: 'timestamptz', nullable: true })
  emailVerifiedAt?: Date;

  @Column({ nullable: true })
  emailVerificationTokenHash?: string;

  @Column({ type: 'timestamptz', nullable: true })
  emailVerificationExpiresAt?: Date;

  @Column({ default: 0 })
  failedLoginAttempts!: number;

  @Column({ type: 'timestamptz', nullable: true })
  lockedUntil?: Date;

  @Column({ default: false })
  mfaEnabled!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- OtpChallenge ----------
@Entity('otp_challenges')
@Index(['phone', 'createdAt'])
export class OtpChallenge extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  phone!: string;

  @Column()
  role!: string;

  @Column()
  otpHash!: string;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ default: 0 })
  attempts!: number;

  @Column({ type: 'timestamptz', nullable: true })
  consumedAt?: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- RefreshToken ----------
@Entity('refresh_tokens')
export class RefreshToken extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  userId!: string;

  @Column({ unique: true })
  tokenHash!: string;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  revokedAt?: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- CustomerProfile ----------
@Entity('customer_profiles')
export class CustomerProfile extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  userId!: string;

  @Column({ type: 'float', default: 0 })
  totalWasteKg!: number;

  @Column({ type: 'float', default: 0 })
  totalCo2SavedKg!: number;

  @Column({ default: 0 })
  totalPickups!: number;

  @Column({ default: 0 })
  rewardPoints!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- CollectorProfile ----------
@Entity('collector_profiles')
@Index(['status', 'cityCode', 'isOnline'])
export class CollectorProfile extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  userId!: string;

  @Column({ default: 'PENDING' })
  status!: string;

  @Column({ default: 'MYSURU' })
  cityCode!: string;

  @Column({ default: 'CENTRAL' })
  serviceZone!: string;

  @Column()
  vehicleType!: string;

  @Column()
  vehicleNumber!: string;

  @Column()
  idDocType!: string;

  @Column()
  idDocLast4!: string;

  @Column({ nullable: true })
  bankAccountLast4?: string;

  @Column({ nullable: true })
  ifscCode?: string;

  @Column({ nullable: true })
  upiId?: string;

  @Column({ default: false })
  isOnline!: boolean;

  @Column({ type: 'float', nullable: true })
  currentLat?: number;

  @Column({ type: 'float', nullable: true })
  currentLng?: number;

  @Column({ type: 'timestamptz', nullable: true })
  lastLocationAt?: Date;

  @Column({ type: 'float', default: 5.0 })
  ratingAvg!: number;

  @Column({ default: 0 })
  ratingCount!: number;

  @Column({ default: 0 })
  totalJobsCompleted!: number;

  @Column({ type: 'float', default: 0 })
  totalEarningsInr!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- RecyclerProfile ----------
@Entity('recycler_profiles')
export class RecyclerProfile extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  userId!: string;

  @Column()
  businessName!: string;

  @Column()
  contactPerson!: string;

  @Column()
  address!: string;

  @Column({ default: 'MYSURU' })
  cityCode!: string;

  @Column({ nullable: true })
  gstNumber?: string;

  @Column()
  registrationNumber!: string;

  @Column({ type: 'jsonb', default: [] })
  preferredCategories!: string[];

  @Column({ default: 1000 })
  monthlyCapacityKg!: number;

  @Column({ default: 'PENDING' })
  status!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Address ----------
@Entity('addresses')
export class Address extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  userId!: string;

  @Column()
  label!: string;

  @Column()
  addressLine!: string;

  @Column({ nullable: true })
  landmark?: string;

  @Column()
  pincode!: string;

  @Column({ default: 'MYSURU' })
  cityCode!: string;

  @Column({ type: 'float' })
  lat!: number;

  @Column({ type: 'float' })
  lng!: number;

  @Column({ default: false })
  isDefault!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Coupon ----------
@Entity('coupons')
export class Coupon extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  code!: string;

  @Column()
  description!: string;

  @Column({ default: 'FLAT' })
  discountType!: string;

  @Column({ type: 'float' })
  discountValue!: number;

  @Column({ type: 'float', default: 0 })
  maxDiscountInr!: number;

  @Column({ type: 'float', default: 0 })
  minFeeInr!: number;

  @Column({ default: true })
  active!: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  expiresAt?: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- ServiceZone ----------
@Entity('service_zones')
export class ServiceZone extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  code!: string;

  @Column()
  name!: string;

  @Column()
  state!: string;

  @Column({ type: 'jsonb', default: [] })
  pincodes!: string[];

  @Column({ default: true })
  active!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- WasteCategory ----------
@Entity('waste_categories')
export class WasteCategory extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  code!: string;

  @Column()
  name!: string;

  @Column({ nullable: true })
  description?: string;

  @Column({ default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- WasteMaterial ----------
@Entity('waste_materials')
export class WasteMaterial extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  slug!: string;

  @Column()
  name!: string;

  @Column()
  categoryGroup!: string;

  @Column({ default: 'GRADE_A' })
  grade!: string;

  @Column({ default: 'KG' })
  unit!: string;

  @Column({ type: 'float', default: 0 })
  ratePerUnitInr!: number;

  @Column({ type: 'float', default: 0 })
  disposalFeePerUnitInr!: number;

  @Column({ type: 'float', default: 1 })
  minQty!: number;

  @Column({ type: 'float', default: 10000 })
  maxQty!: number;

  @Column({ type: 'float', default: 1.2 })
  co2FactorKg!: number;

  @Column({ default: '' })
  description!: string;

  @Column({ default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- PricingRule ----------
@Entity('pricing_rules')
@Index(['materialId', 'cityCode', 'isActive'])
export class PricingRule extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  materialId!: string;

  @Column()
  cityCode!: string;

  @Column({ default: 'GRADE_A' })
  grade!: string;

  @Column({ type: 'float' })
  ratePerUnitInr!: number;

  @Column({ type: 'float', default: 0 })
  disposalFeePerUnitInr!: number;

  @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  effectiveFrom!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  effectiveTo?: Date;

  @Column({ default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Booking ----------
@Entity('bookings')
@Index(['customerId', 'createdAt'])
@Index(['collectorId', 'status'])
export class Booking extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  bookingRef!: string;

  @Column()
  customerId!: string;

  @Column({ nullable: true })
  collectorId?: string;

  @Column({ default: 'MYSURU' })
  cityCode!: string;

  @Column({ default: 'INSTANT' })
  pickupType!: string;

  @Column({ default: 'PENDING' })
  status!: string;

  @Column()
  addressLine!: string;

  @Column()
  pincode!: string;

  @Column({ type: 'float' })
  lat!: number;

  @Column({ type: 'float' })
  lng!: number;

  @Column({ type: 'timestamptz', nullable: true })
  scheduledAt?: Date;

  @Column({ type: 'jsonb', default: [] })
  items!: any[];

  @Column({ type: 'float', default: 0 })
  estimatedValueInr!: number;

  @Column({ type: 'float', nullable: true })
  actualValueInr?: number;

  @Column({ type: 'float', default: 0 })
  collectionFeeInr!: number;

  @Column({ nullable: true })
  couponCode?: string;

  @Column({ type: 'float', default: 0 })
  couponDiscountInr?: number;

  @Column({ type: 'float', nullable: true })
  netSettlementInr?: number;

  @Column({ default: 'PAY_CUSTOMER' })
  settlementDirection!: string;

  @Column({ type: 'float', default: 0 })
  co2SavedKg!: number;

  @Column({ type: 'float', default: 0 })
  cashbackInr!: number;

  @Column({ type: 'float', default: 0 })
  cashbackPercent!: number;

  @Column({ type: 'jsonb', default: [] })
  photos!: string[];

  @Column({ nullable: true })
  notes?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Assignment ----------
@Entity('assignments')
export class Assignment extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  bookingId!: string;

  @Column()
  collectorId!: string;

  @Column({ default: 'OFFERED' })
  status!: string;

  @Column({ type: 'float', nullable: true })
  distanceKm?: number;

  @Column({ nullable: true })
  etaMinutes?: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- PickupEvent ----------
@Entity('pickup_events')
@Index(['bookingId', 'createdAt'])
export class PickupEvent extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  bookingId!: string;

  @Column()
  status!: string;

  @Column({ nullable: true })
  actorId?: string;

  @Column({ nullable: true })
  actorRole?: string;

  @Column({ nullable: true })
  note?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- WeightRecord ----------
@Entity('weight_records')
export class WeightRecord extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  bookingId!: string;

  @Column()
  collectorId!: string;

  @Column({ type: 'jsonb' })
  items!: any[];

  @Column({ type: 'jsonb', default: [] })
  verificationPhotos!: string[];

  @Column({ type: 'float' })
  totalCalculatedInr!: number;

  @Column({ nullable: true })
  notes?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Payment ----------
@Entity('payments')
export class Payment extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  bookingId!: string;

  @Column()
  type!: string;

  @Column({ default: 'CREATED' })
  status!: string;

  @Column({ type: 'float' })
  amountInr!: number;

  @Column({ unique: true, nullable: true })
  razorpayOrderId?: string;

  @Column({ unique: true, nullable: true })
  razorpayPaymentId?: string;

  @Column({ nullable: true })
  razorpaySignature?: string;

  @Column({ nullable: true })
  idempotencyKey?: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: any;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Wallet ----------
@Entity('wallets')
export class Wallet extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  userId!: string;

  @Column({ type: 'float', default: 0 })
  withdrawableBalanceInr!: number;

  @Column({ type: 'float', default: 0 })
  promoCreditsInr!: number;

  @Column({ default: 0 })
  rewardPoints!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- WalletTransaction ----------
@Entity('wallet_transactions')
export class WalletTransaction extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  walletId!: string;

  @Column()
  type!: string;

  @Column({ type: 'float' })
  amountInr!: number;

  @Column()
  referenceId!: string;

  @Column({ nullable: true })
  description?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Settlement ----------
@Entity('settlements')
export class Settlement extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  beneficiaryId!: string;

  @Column()
  beneficiaryRole!: string;

  @Column({ type: 'float' })
  grossAmountInr!: number;

  @Column({ type: 'float', default: 0 })
  commissionInr!: number;

  @Column({ type: 'float' })
  netAmountInr!: number;

  @Column({ default: 'PENDING' })
  status!: string;

  @Column({ nullable: true })
  payoutReference?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- InventoryBatch ----------
@Entity('inventory_batches')
export class InventoryBatch extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  batchNumber!: string;

  @Column()
  materialId!: string;

  @Column()
  materialName!: string;

  @Column()
  categoryGroup!: string;

  @Column({ default: 'GRADE_A' })
  grade!: string;

  @Column({ type: 'float' })
  totalWeightKg!: number;

  @Column({ type: 'float' })
  availableWeightKg!: number;

  @Column({ default: 'Mysuru Aggregation Hub' })
  storageLocation!: string;

  @Column({ type: 'float' })
  acquisitionPricePerKgInr!: number;

  @Column({ type: 'float' })
  askingPricePerKgInr!: number;

  @Column({ nullable: true })
  sourceBookingRef?: string;

  @Column({ default: 'AVAILABLE' })
  status!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- PurchaseOffer ----------
@Entity('purchase_offers')
export class PurchaseOffer extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  batchId!: string;

  @Column()
  recyclerId!: string;

  @Column({ type: 'float' })
  requestedWeightKg!: number;

  @Column({ type: 'float' })
  offeredPricePerKgInr!: number;

  @Column({ default: 'PENDING' })
  status!: string;

  @Column({ nullable: true })
  notes?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- PurchaseOrder ----------
@Entity('purchase_orders')
export class PurchaseOrder extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  poNumber!: string;

  @Column()
  batchId!: string;

  @Column()
  recyclerId!: string;

  @Column({ type: 'float' })
  weightKg!: number;

  @Column({ type: 'float' })
  unitPriceInr!: number;

  @Column({ type: 'float' })
  totalAmountInr!: number;

  @Column({ default: 'CONFIRMED' })
  status!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Subscription ----------
@Entity('subscriptions')
export class Subscription extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  customerId!: string;

  @Column()
  cadence!: string;

  @Column({ default: true })
  active!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Reward ----------
@Entity('rewards')
export class Reward extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  userId!: string;

  @Column()
  title!: string;

  @Column()
  points!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Notification ----------
@Entity('notifications')
export class Notification extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  userId!: string;

  @Column({ default: 'IN_APP' })
  channel!: string;

  @Column()
  title!: string;

  @Column()
  body!: string;

  @Column({ default: false })
  read!: boolean;

  @Column({ default: 'SENT' })
  deliveryStatus!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Review ----------
@Entity('reviews')
export class Review extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  bookingId!: string;

  @Column()
  customerId!: string;

  @Column()
  collectorId!: string;

  @Column()
  rating!: number;

  @Column({ nullable: true })
  comment?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Complaint ----------
@Entity('complaints')
export class Complaint extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  userId!: string;

  @Column({ nullable: true })
  bookingRef?: string;

  @Column()
  subject!: string;

  @Column()
  description!: string;

  @Column({ default: 'OPEN' })
  status!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- AuditLog ----------
@Entity('audit_logs')
@Index(['createdAt'])
export class AuditLog extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  actorId!: string;

  @Column()
  actorRole!: string;

  @Column()
  action!: string;

  @Column()
  targetType!: string;

  @Column()
  targetId!: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: any;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- IntegrationSetting ----------
@Entity('integration_settings')
export class IntegrationSetting extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true, default: 'default' })
  key!: string;

  @Column({ default: '' })
  brevoSmtpHost!: string;

  @Column({ default: 587 })
  brevoSmtpPort!: number;

  @Column({ default: '' })
  brevoSmtpUser!: string;

  @Column({ default: '' })
  brevoSmtpPass!: string;

  @Column({ default: '' })
  brevoEmailApiKey!: string;

  @Column({ default: '' })
  brevoFromEmail!: string;

  @Column({ default: 'WRAPSCRAP' })
  brevoFromName!: string;

  @Column({ default: '' })
  brevoSmsApiKey!: string;

  @Column({ default: 'WRAPSC' })
  smsSender!: string;

  @Column({ default: '' })
  razorpayKeyId!: string;

  @Column({ default: '' })
  razorpayKeySecret!: string;

  @Column({ default: '' })
  razorpayWebhookSecret!: string;

  @Column({ default: '' })
  geminiApiKey!: string;

  @Column({ default: 'gemini-2.5-flash' })
  geminiModel!: string;

  @Column({ default: true })
  autoEmailInvoice!: boolean;

  @Column({ default: true })
  autoSmsReceipt!: boolean;

  @Column({ default: 'INV' })
  invoicePrefix!: string;

  @Column({ default: 'WRAPSCRAP Recycling Pvt Ltd' })
  billingCompanyName!: string;

  @Column({ default: '' })
  billingGstin!: string;

  @Column({ default: '' })
  billingAddress!: string;

  @Column({ type: 'float', default: 25 })
  pickupCashbackPercent!: number;

  @Column({ nullable: true })
  updatedBy?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- PasswordResetToken ----------
@Entity('password_reset_tokens')
@Index(['expiresAt'])
export class PasswordResetToken extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  userId!: string;

  @Column({ unique: true })
  tokenHash!: string;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  usedAt?: Date;

  @Column({ default: 0 })
  attempts!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- IntegrationConfig ----------
@Entity('integration_configs')
export class IntegrationConfig extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  provider!: string;

  @Column()
  service!: string;

  @Column({ default: 'production' })
  environment!: string;

  @Column({ type: 'jsonb', default: {} })
  encryptedCredentials!: any;

  @Column({ type: 'jsonb', default: {} })
  publicConfiguration!: any;

  @Column({ default: false })
  isEnabled!: boolean;

  @Column({ default: false })
  isValidated!: boolean;

  @Column({ default: 'not_configured' })
  healthStatus!: string;

  @Column({ type: 'timestamptz', nullable: true })
  lastTestedAt?: Date;

  @Column({ type: 'timestamptz', nullable: true })
  lastSuccessfulAt?: Date;

  @Column({ nullable: true })
  lastError?: string;

  @Column({ default: 1 })
  secretVersion!: number;

  @Column({ nullable: true })
  validatedFingerprint?: string;

  @Column({ nullable: true })
  createdBy?: string;

  @Column({ nullable: true })
  updatedBy?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- IntegrationLog ----------
@Entity('integration_logs')
@Index(['createdAt'])
@Index(['provider', 'createdAt'])
export class IntegrationLog extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column()
  provider!: string;

  @Column()
  action!: string;

  @Column({ default: 'info' })
  outcome!: string;

  @Column({ nullable: true })
  healthStatus?: string;

  @Column({ nullable: true })
  message?: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: any;

  @Column({ nullable: true })
  actorId?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

// ---------- Invoice ----------
@Entity('invoices')
@Index(['createdAt'])
export class Invoice extends AppEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  get _id() { return this.id; }

  @Column({ unique: true })
  invoiceNumber!: string;

  @Column({ unique: true })
  paymentId!: string;

  @Column()
  bookingId!: string;

  @Column()
  customerId!: string;

  @Column({ default: '' })
  customerName!: string;

  @Column({ default: '' })
  customerEmail!: string;

  @Column({ default: '' })
  customerPhone!: string;

  @Column({ type: 'float' })
  amountInr!: number;

  @Column({ type: 'float', default: 0 })
  taxInr!: number;

  @Column({ type: 'float', default: 0 })
  totalInr!: number;

  @Column({ type: 'jsonb', default: [] })
  lineItems!: any[];

  @Column({ default: 'ISSUED' })
  status!: string;

  @Column({ default: 'PENDING' })
  emailStatus!: string;

  @Column({ default: 'PENDING' })
  smsStatus!: string;

  @Column({ nullable: true })
  emailMessageId?: string;

  @Column({ nullable: true })
  smsMessageId?: string;

  @Column({ nullable: true })
  error?: string;

  @Column({ type: 'text' })
  html!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
