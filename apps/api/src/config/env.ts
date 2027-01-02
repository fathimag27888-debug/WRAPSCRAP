import * as dotenv from 'dotenv';
dotenv.config({ path: '../../.env' });
dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL || 'postgresql://wrapscrap_user:wrapscrap_pw@localhost:5432/wrapscrap',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/wrapscrap',
  redisUrl: process.env.REDIS_URL || '',
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || 'wrapscrap-enterprise-access-secret-32chars',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'wrapscrap-enterprise-refresh-secret-32chars',
  jwtAccessTtl: process.env.JWT_ACCESS_TTL || '15m',
  otpSecret: process.env.OTP_SECRET || 'wrapscrap-enterprise-otp-secret-key',
  adminPhones: (process.env.ADMIN_ALLOWLIST_PHONES || '+919900000001')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  adminEmails: (process.env.ADMIN_ALLOWLIST_EMAILS || 'ops@wrapscrap.in')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret:
    process.env.RAZORPAY_WEBHOOK_SECRET || 'wrapscrap-dev-webhook-secret',
  webOrigin: process.env.WEB_ORIGIN || 'http://localhost:3000',
  brevoSmtpHost: process.env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com',
  brevoSmtpPort: Number(process.env.BREVO_SMTP_PORT || 587),
  brevoSmtpUser: process.env.BREVO_SMTP_USER || '',
  brevoSmtpPass: process.env.BREVO_SMTP_PASS || '',
  brevoSmtpFrom: process.env.BREVO_SMTP_FROM || '',
  brevoEmailApiKey: process.env.BREVO_EMAIL_API_KEY || process.env.BREVO_API_KEY || '',
  brevoSmsApiKey: process.env.BREVO_SMS_API_KEY || '',
  smsSender: process.env.SMS_SENDER || 'WRAPSC',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  integrationEncryptionKey: process.env.INTEGRATION_ENCRYPTION_KEY || '',
  defaultCountryCode: process.env.DEFAULT_COUNTRY_CODE || '+91',
};
