import { z } from 'zod';

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number (+91)');

export const registerSchema = z.object({
  phone: indianPhoneSchema,
  email: z.string().trim().email().optional(),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(2).max(80),
  // Public sign-up never accepts administrative roles; the backend enforces this enum.
  role: z.enum(['CUSTOMER', 'COLLECTOR', 'RECYCLER', 'CORPORATE']).default('CUSTOMER'),
  cityCode: z.string().trim().min(2).max(20).default('MYSURU'),
});

export const loginPasswordSchema = z.object({
  identifier: z.string().trim().min(3),
  password: z.string().min(8),
});

const otpRoles = ['CUSTOMER', 'COLLECTOR', 'RECYCLER', 'CORPORATE', 'ADMIN', 'SUPER_ADMIN', 'OPS_ADMIN'] as const;

export const sendOtpSchema = z.object({
  phone: indianPhoneSchema,
  role: z.enum(otpRoles).default('CUSTOMER'),
});

export const verifyOtpSchema = z.object({
  phone: indianPhoneSchema,
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  role: z.enum(otpRoles).default('CUSTOMER'),
  name: z.string().trim().min(2).max(80).optional(),
  cityCode: z.string().trim().min(2).max(20).optional(),
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3).max(160),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16).max(200),
  password: z.string().min(8).max(128),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16).max(200),
});

export const mfaVerifySchema = z.object({
  identifier: z.string().trim().min(3).max(160),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

export const createBookingSchema = z.object({
  cityCode: z.string().trim().min(2).max(20).default('MYSURU'),
  pickupType: z.enum([
    'INSTANT',
    'SCHEDULED',
    'RECURRING',
    'BULK',
    'APARTMENT',
    'COMMERCIAL',
    'SPECIAL',
  ]),
  addressLine: z.string().trim().min(5).max(240),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit pincode'),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  scheduledAt: z.string().datetime().optional(),
  photos: z.array(z.string().min(1)).max(6).default([]),
  notes: z.string().trim().max(500).optional(),
  couponCode: z.string().trim().max(30).optional(),
  items: z
    .array(
      z.object({
        materialId: z.string().min(1),
        estimatedQty: z.number().positive().max(50000),
        condition: z.string().trim().max(60).optional(),
        note: z.string().trim().max(200).optional(),
        customName: z.string().trim().max(100).optional(),
      }),
    )
    .min(1, 'Select at least one waste or scrap item'),
});

export const submitValuationSchema = z.object({
  items: z
    .array(
      z.object({
        materialId: z.string().min(1),
        grade: z.enum(['GRADE_A', 'GRADE_B', 'MIXED']).default('GRADE_A'),
        actualQty: z.number().nonnegative().max(50000),
      }),
    )
    .min(1),
  verificationPhotos: z.array(z.string()).max(6).default([]),
  notes: z.string().trim().max(400).optional(),
});

export const collectorOnboardSchema = z.object({
  name: z.string().trim().min(2).max(80),
  cityCode: z.string().trim().min(2).max(20).default('MYSURU'),
  serviceZone: z.string().trim().min(2).max(40),
  vehicleType: z.enum(['CYCLE', 'E_RICKSHAW', 'AUTO', 'MINI_TRUCK', 'TRUCK']),
  vehicleNumber: z.string().trim().min(4).max(20),
  idDocType: z.enum(['AADHAAR', 'DL', 'PAN']),
  idDocLast4: z.string().trim().length(4),
  bankAccountLast4: z.string().trim().min(4).max(4).optional(),
  ifscCode: z.string().trim().min(8).max(15).optional(),
  upiId: z.string().trim().min(4).max(80).optional(),
});

export const recyclerOnboardSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  contactPerson: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(240),
  cityCode: z.string().trim().min(2).max(20).default('MYSURU'),
  gstNumber: z.string().trim().min(10).max(20).optional(),
  registrationNumber: z.string().trim().min(4).max(40),
  preferredCategories: z.array(z.string()).min(1),
  monthlyCapacityKg: z.number().positive(),
});

export const createPurchaseOfferSchema = z.object({
  batchId: z.string().min(1),
  requestedWeightKg: z.number().positive(),
  offeredPricePerKgInr: z.number().positive(),
  notes: z.string().trim().max(300).optional(),
});

export const razorpayVerifySchema = z.object({
  bookingId: z.string().min(1),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});
