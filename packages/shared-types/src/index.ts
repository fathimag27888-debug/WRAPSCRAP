export type UserRole =
  | 'CUSTOMER'
  | 'COLLECTOR'
  | 'RECYCLER'
  | 'CORPORATE'
  | 'OPS_ADMIN'
  | 'ADMIN'
  | 'SUPER_ADMIN';

export const PUBLIC_ROLES: UserRole[] = ['CUSTOMER', 'COLLECTOR', 'RECYCLER', 'CORPORATE'];
export const ADMIN_ROLES: UserRole[] = ['ADMIN', 'SUPER_ADMIN', 'OPS_ADMIN'];

export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type WasteCategoryGroup =
  | 'PAPER'
  | 'PLASTIC'
  | 'METALS'
  | 'ELECTRONIC_WASTE'
  | 'GLASS'
  | 'OTHER';

export type PickupType =
  | 'INSTANT'
  | 'SCHEDULED'
  | 'RECURRING'
  | 'BULK'
  | 'APARTMENT'
  | 'COMMERCIAL'
  | 'SPECIAL';

export type BookingStatus =
  | 'PENDING'
  | 'SEARCHING_COLLECTOR'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'EN_ROUTE'
  | 'ARRIVED'
  | 'INSPECTING'
  | 'AWAITING_APPROVAL'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DISPUTED'
  | 'FAILED';

export interface AuthUserDTO {
  id: string;
  phone: string;
  email?: string;
  name?: string;
  role: UserRole;
  cityCode: string;
  status: 'ACTIVE' | 'SUSPENDED';
  emailVerifiedAt?: string;
  mfaEnabled?: boolean;
}

export interface WasteMaterialDTO {
  id: string;
  slug: string;
  name: string;
  categoryGroup: WasteCategoryGroup;
  grade: 'GRADE_A' | 'GRADE_B' | 'MIXED';
  unit: 'KG' | 'PIECE';
  ratePerUnitInr: number;
  disposalFeePerUnitInr: number;
  minQty: number;
  maxQty: number;
  co2FactorKg: number;
  description: string;
  isActive: boolean;
}

export interface BookingItemDTO {
  materialId: string;
  materialName: string;
  categoryGroup: WasteCategoryGroup;
  grade: string;
  unit: 'KG' | 'PIECE';
  estimatedQty: number;
  actualQty?: number;
  approvedRateInr: number;
  disposalFeePerUnitInr: number;
  estimatedValueInr: number;
  actualValueInr?: number;
}

export interface BookingDTO {
  id: string;
  bookingRef: string;
  customerId: string;
  collectorId?: string;
  cityCode: string;
  pickupType: PickupType;
  status: BookingStatus;
  addressLine: string;
  pincode: string;
  lat: number;
  lng: number;
  scheduledAt?: string;
  items: BookingItemDTO[];
  estimatedValueInr: number;
  actualValueInr?: number;
  collectionFeeInr: number;
  netSettlementInr?: number;
  settlementDirection: 'PAY_CUSTOMER' | 'COLLECT_FEE' | 'ZERO';
  co2SavedKg: number;
  photos: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryBatchDTO {
  id: string;
  batchNumber: string;
  materialId: string;
  materialName: string;
  categoryGroup: WasteCategoryGroup;
  grade: string;
  totalWeightKg: number;
  availableWeightKg: number;
  storageLocation: string;
  acquisitionPricePerKgInr: number;
  askingPricePerKgInr: number;
  sourceBookingRef?: string;
  status: 'AVAILABLE' | 'RESERVED' | 'SOLD';
  createdAt: string;
}
