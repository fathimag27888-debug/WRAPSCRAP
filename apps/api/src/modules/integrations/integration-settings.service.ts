import { BadRequestException, Injectable } from '@nestjs/common';
import { env } from '../../config/env';
import { decryptJson } from '../../common/secrets';
import { AuditLog, IntegrationConfig as IntegrationConfigEntity, IntegrationSetting } from '../../database/entities';

export interface IntegrationConfig {
  brevoSmtpHost: string;
  brevoSmtpPort: number;
  brevoSmtpUser: string;
  brevoSmtpPass: string;
  brevoEmailApiKey: string;
  brevoFromEmail: string;
  brevoFromName: string;
  brevoSmsApiKey: string;
  smsSender: string;
  razorpayKeyId: string;
  razorpayKeySecret: string;
  razorpayWebhookSecret: string;
  geminiApiKey: string;
  geminiModel: string;
  autoEmailInvoice: boolean;
  autoSmsReceipt: boolean;
  invoicePrefix: string;
  billingCompanyName: string;
  billingGstin: string;
  billingAddress: string;
  brevoReplyTo: string;
  defaultCountryCode: string;
  smsTransactionalEnabled: boolean;
  pickupCashbackPercent: number;
}

const MASK = '••••••••';
const SECRET_FIELDS = [
  'brevoSmtpPass',
  'brevoEmailApiKey',
  'brevoSmsApiKey',
  'razorpayKeySecret',
  'razorpayWebhookSecret',
  'geminiApiKey',
] as const;

type SecretField = (typeof SECRET_FIELDS)[number];

function maskTail(value: string): string {
  if (!value) return '';
  return `${MASK}${value.slice(-4)}`;
}

/** True only when Razorpay Key ID and Secret look like real keys, not placeholders. */
export function hasValidRazorpayKeys(keyId?: string, keySecret?: string): boolean {
  const id = String(keyId || '').trim();
  const secret = String(keySecret || '').trim();
  if (!id || !secret) return false;
  if (!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(id)) return false;
  if (/x{4,}/i.test(id) || /x{4,}/i.test(secret)) return false;
  if (/^your[_-]/i.test(secret)) return false;
  return secret.length >= 8;
}

@Injectable()
export class IntegrationSettingsService {
  private cache: { at: number; config: IntegrationConfig } | null = null;

  constructor() {}

  /** Clears the runtime cache after an admin changes any integration configuration. */
  invalidateCache() {
    this.cache = null;
  }

  private async stored() {
    let s = await IntegrationSetting.findOne({ where: { key: 'default' } });
    if (!s) {
      s = IntegrationSetting.create({ key: 'default' });
      await s.save();
    }
    return s;
  }

  /** Saved admin values win. Environment values are the fallback. */
  async getConfig(force = false): Promise<IntegrationConfig> {
    if (!force && this.cache && Date.now() - this.cache.at < 15_000) return this.cache.config;

    const saved = (await this.stored()) as IntegrationSetting | null;
    const pick = (value: string | undefined, fallback: string) =>
      value && value.trim() ? value.trim() : fallback;

    const config: IntegrationConfig = {
      brevoSmtpHost: pick(saved?.brevoSmtpHost, env.brevoSmtpHost),
      brevoSmtpPort: Number(saved?.brevoSmtpPort || env.brevoSmtpPort) || 587,
      brevoSmtpUser: pick(saved?.brevoSmtpUser, env.brevoSmtpUser),
      brevoSmtpPass: pick(saved?.brevoSmtpPass, env.brevoSmtpPass),
      brevoEmailApiKey: pick(saved?.brevoEmailApiKey, env.brevoEmailApiKey),
      brevoFromEmail: pick(saved?.brevoFromEmail, env.brevoSmtpFrom),
      brevoFromName: pick(saved?.brevoFromName, 'WRAPSCRAP'),
      brevoSmsApiKey: pick(saved?.brevoSmsApiKey, env.brevoSmsApiKey),
      smsSender: pick(saved?.smsSender, env.smsSender),
      razorpayKeyId: pick(saved?.razorpayKeyId, env.razorpayKeyId),
      razorpayKeySecret: pick(saved?.razorpayKeySecret, env.razorpayKeySecret),
      razorpayWebhookSecret: pick(saved?.razorpayWebhookSecret, env.razorpayWebhookSecret),
      geminiApiKey: pick(saved?.geminiApiKey, env.geminiApiKey),
      geminiModel: pick(saved?.geminiModel, env.geminiModel),
      autoEmailInvoice: saved?.autoEmailInvoice ?? true,
      autoSmsReceipt: saved?.autoSmsReceipt ?? true,
      invoicePrefix: pick(saved?.invoicePrefix, 'INV'),
      billingCompanyName: pick(saved?.billingCompanyName, 'WRAPSCRAP Recycling Pvt Ltd'),
      billingGstin: saved?.billingGstin || '',
      billingAddress: saved?.billingAddress || '',
      brevoReplyTo: (saved as any)?.brevoReplyTo || '',
      defaultCountryCode: env.defaultCountryCode || '+91',
      smsTransactionalEnabled: true,
      pickupCashbackPercent: Number(saved?.pickupCashbackPercent ?? 25) || 25,
    };

    // Runtime overlay from the Centralized Integration Center: only integrations that
    // passed a real connection test AND were activated override the values above.
    try {
      const runtimeDocs = await IntegrationConfigEntity.find({ where: { isEnabled: true, isValidated: true } });
      for (const doc of runtimeDocs as any[]) {
        const creds = decryptJson<Record<string, string>>(doc.encryptedCredentials);
        const pub = (doc.publicConfiguration || {}) as Record<string, any>;
        if (doc.provider === 'brevo-smtp' && creds.password && pub.username && pub.senderEmail) {
          config.brevoSmtpHost = String(pub.host || config.brevoSmtpHost);
          config.brevoSmtpPort = Number(pub.port || config.brevoSmtpPort) || 587;
          config.brevoSmtpUser = String(pub.username);
          config.brevoSmtpPass = String(creds.password);
          config.brevoFromEmail = String(pub.senderEmail);
          config.brevoFromName = String(pub.senderName || 'WRAPSCRAP');
          if (pub.replyTo) config.brevoReplyTo = String(pub.replyTo);
        }
        if (doc.provider === 'brevo-email' && creds.apiKey && pub.senderEmail) {
          config.brevoEmailApiKey = String(creds.apiKey);
          config.brevoFromEmail = String(pub.senderEmail);
          config.brevoFromName = String(pub.senderName || 'WRAPSCRAP');
          if (pub.replyTo) config.brevoReplyTo = String(pub.replyTo);
        }
        if (doc.provider === 'brevo-sms' && creds.apiKey && pub.senderName) {
          config.brevoSmsApiKey = String(creds.apiKey);
          config.smsSender = String(pub.senderName);
          config.defaultCountryCode = String(pub.defaultCountryCode || '+91');
          config.smsTransactionalEnabled = pub.transactionalEnabled !== false;
        }
        if (doc.provider === 'razorpay') {
          // Razorpay is configured with test keys only: test key ID + test key secret.
          const keyId = pub.testKeyId;
          const keySecret = creds.testKeySecret;
          if (hasValidRazorpayKeys(keyId, keySecret)) {
            config.razorpayKeyId = String(keyId);
            config.razorpayKeySecret = String(keySecret);
          }
        }
        if (doc.provider === 'gemini' && creds.apiKey) {
          config.geminiApiKey = String(creds.apiKey);
          if (pub.model) config.geminiModel = String(pub.model);
        }
      }
    } catch {
      // A decryption problem must not break the runtime fallback configuration.
    }

    this.cache = { at: Date.now(), config };
    return config;
  }

  /** Masked view for the admin portal. Secret values never leave the server. */
  async getPublicSettings() {
    const config = await this.getConfig(true);
    const saved = (await this.stored()) as IntegrationSetting | null;
    const source: Record<SecretField, 'saved' | 'env' | 'unset'> = {} as any;
    for (const field of SECRET_FIELDS) {
      const savedValue = String((saved as any)?.[field] ?? '').trim();
      source[field] = savedValue ? 'saved' : config[field] ? 'env' : 'unset';
    }

    return {
      brevoSmtpHost: config.brevoSmtpHost,
      brevoSmtpPort: config.brevoSmtpPort,
      brevoSmtpUser: config.brevoSmtpUser,
      brevoSmtpPassHint: maskTail(config.brevoSmtpPass),
      brevoEmailApiKeyHint: maskTail(config.brevoEmailApiKey),
      brevoFromEmail: config.brevoFromEmail,
      brevoFromName: config.brevoFromName,
      brevoSmsApiKeyHint: maskTail(config.brevoSmsApiKey),
      smsSender: config.smsSender,
      razorpayKeyId: config.razorpayKeyId,
      razorpayKeySecretHint: maskTail(config.razorpayKeySecret),
      razorpayWebhookSecretHint: maskTail(config.razorpayWebhookSecret),
      geminiApiKeyHint: maskTail(config.geminiApiKey),
      geminiModel: config.geminiModel,
      autoEmailInvoice: config.autoEmailInvoice,
      autoSmsReceipt: config.autoSmsReceipt,
      brevoReplyTo: config.brevoReplyTo,
      invoicePrefix: config.invoicePrefix,
      billingCompanyName: config.billingCompanyName,
      billingGstin: config.billingGstin,
      billingAddress: config.billingAddress,
      pickupCashbackPercent: config.pickupCashbackPercent,
      secretSource: source,
      readiness: {
        email: Boolean(config.brevoFromEmail && ((config.brevoSmtpUser && config.brevoSmtpPass) || config.brevoEmailApiKey)),
        sms: Boolean(config.brevoSmsApiKey && config.smsSender),
        razorpay: hasValidRazorpayKeys(config.razorpayKeyId, config.razorpayKeySecret),
        gemini: Boolean(config.geminiApiKey),
      },
      updatedAt: (saved as any)?.updatedAt,
    };
  }

  async updateSettings(patch: Record<string, unknown>, adminId: string) {
    const text = (key: string, fallback: string) => {
      const value = patch[key];
      if (value === undefined) return fallback;
      return String(value).trim();
    };

    const saved = (await this.stored()) as IntegrationSetting;
    const update: Record<string, unknown> = {
      brevoSmtpHost: text('brevoSmtpHost', saved.brevoSmtpHost ?? ''),
      brevoSmtpUser: text('brevoSmtpUser', saved.brevoSmtpUser ?? ''),
      brevoFromEmail: text('brevoFromEmail', saved.brevoFromEmail ?? ''),
      brevoFromName: text('brevoFromName', saved.brevoFromName ?? 'WRAPSCRAP'),
      smsSender: text('smsSender', saved.smsSender ?? 'WRAPSC'),
      razorpayKeyId: text('razorpayKeyId', saved.razorpayKeyId ?? ''),
      geminiModel: text('geminiModel', saved.geminiModel ?? 'gemini-2.5-flash'),
      invoicePrefix: text('invoicePrefix', saved.invoicePrefix ?? 'INV') || 'INV',
      billingCompanyName: text('billingCompanyName', saved.billingCompanyName ?? ''),
      billingGstin: text('billingGstin', saved.billingGstin ?? ''),
      billingAddress: text('billingAddress', saved.billingAddress ?? ''),
      updatedBy: adminId,
    };

    if (patch.brevoSmtpPort !== undefined) {
      const port = Number(patch.brevoSmtpPort);
      if (!Number.isFinite(port) || port <= 0 || port > 65535) {
        throw new BadRequestException('SMTP port must be between 1 and 65535');
      }
      update.brevoSmtpPort = port;
    }

    for (const key of ['autoEmailInvoice', 'autoSmsReceipt'] as const) {
      if (patch[key] !== undefined) update[key] = Boolean(patch[key]);
    }

    if (patch.pickupCashbackPercent !== undefined) {
      const percent = Number(patch.pickupCashbackPercent);
      if (!Number.isFinite(percent) || percent < 2 || percent > 30) {
        throw new BadRequestException('Pickup cashback must be between 2 and 30 percent');
      }
      update.pickupCashbackPercent = percent;
    }

    // Secret fields: keep the stored value unless a new value is typed.
    // Sending null clears the saved value so the environment value applies again.
    for (const field of SECRET_FIELDS) {
      const value = patch[field];
      if (value === undefined) continue;
      if (value === null) {
        update[field] = '';
      } else {
        const trimmed = String(value).trim();
        if (trimmed) update[field] = trimmed;
      }
    }

    const saved2 = await this.stored();
    Object.assign(saved2, update);
    const updated = await saved2.save();

    this.cache = null;

    const changedKeys = Object.keys(update).filter((key) => key !== 'updatedBy');
    await AuditLog.save(AuditLog.create({
      actorId: adminId,
      actorRole: 'ADMIN',
      action: 'UPDATE_INTEGRATIONS',
      targetType: 'IntegrationSetting',
      targetId: String((updated as any)?.id ?? 'default'),
      metadata: { fields: changedKeys },
    }));

    return this.getPublicSettings();
  }
}
