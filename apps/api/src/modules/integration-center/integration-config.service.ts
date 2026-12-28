import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  decryptJson,
  encryptJson,
  credentialsFingerprint,
  maskSecret,
  sanitizeErrorMessage,
  SECRET_MASK,
} from '../../common/secrets';
import { AuditLogDoc, IntegrationConfigDoc, IntegrationLogDoc } from '../../database/schemas';
import { IntegrationSettingsService } from '../integrations/integration-settings.service';
import { IntegrationTestersService, TesterResult } from './integration-testers.service';
import {
  fieldDefaults,
  findProvider,
  PROVIDERS,
  ProviderDefinition,
  ProviderField,
} from './providers';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface IntegrationView {
  provider: string;
  name: string;
  service: string;
  category: string;
  description: string;
  logo: { initials: string; gradient: string };
  docsUrl?: string;
  unavailable?: string;
  fields: ProviderField[];
  publicConfiguration: Record<string, unknown>;
  credentials: Record<string, { present: boolean; hint: string }>;
  isEnabled: boolean;
  isValidated: boolean;
  healthStatus: string;
  lastTestedAt?: string;
  lastSuccessfulAt?: string;
  lastError?: string;
  secretVersion: number;
  supportsTestEmail?: boolean;
  supportsTestSms?: boolean;
  supportsTestPayment?: boolean;
  updatedAt?: string;
}

@Injectable()
export class IntegrationConfigService {
  constructor(
    @InjectModel(IntegrationConfigDoc.name) private configModel: Model<IntegrationConfigDoc>,
    @InjectModel(IntegrationLogDoc.name) private logModel: Model<IntegrationLogDoc>,
    @InjectModel(AuditLogDoc.name) private auditModel: Model<AuditLogDoc>,
    private testers: IntegrationTestersService,
    private legacySettings: IntegrationSettingsService,
  ) {}

  private requireProvider(provider: string): ProviderDefinition {
    const def = findProvider(provider);
    if (!def) {
      throw new NotFoundException(`Unknown integration provider: ${provider}`);
    }
    return def;
  }

  private coerce(def: ProviderDefinition, field: ProviderField, raw: unknown): unknown {
    if (field.type === 'boolean') {
      if (typeof raw === 'boolean') return raw;
      const text = String(raw ?? '').trim().toLowerCase();
      if (text === 'true' || text === '1' || text === 'yes' || text === 'on') return true;
      if (text === 'false' || text === '0' || text === 'no' || text === 'off' || text === '') return false;
      throw new BadRequestException(`${field.label} must be true or false`);
    }
    if (field.type === 'number') {
      const n = Number(raw);
      if (!Number.isFinite(n)) throw new BadRequestException(`${field.label} must be a number`);
      if (field.key === 'port' && (n < 1 || n > 65535)) {
        throw new BadRequestException('SMTP port must be between 1 and 65535');
      }
      return n;
    }
    const text = String(raw ?? '').trim();
    if (field.type === 'select') {
      const allowed = (field.options || []).map((o) => o.value);
      if (!allowed.includes(text)) {
        throw new BadRequestException(`${field.label} must be one of: ${allowed.join(', ')}`);
      }
      return text;
    }
    if (field.type === 'email' && text && !EMAIL_RE.test(text)) {
      throw new BadRequestException(`${field.label} is not a valid email address`);
    }
    if (field.type === 'url' && text) {
      try {
        new URL(text);
      } catch {
        throw new BadRequestException(`${field.label} is not a valid URL`);
      }
    }
    return text;
  }

  /**
   * Merges a request body with stored values. Secret inputs equal to the mask or blank
   * keep the stored secret; null clears it.
   */
  private mergeBody(
    def: ProviderDefinition,
    existing: IntegrationConfigDoc | null,
    body: Record<string, unknown>,
  ) {
    const existingPublic = (existing?.publicConfiguration || {}) as Record<string, unknown>;
    const existingSecrets = decryptJson<Record<string, string>>(
      existing?.encryptedCredentials as any,
    );

    const publicConfig: Record<string, unknown> = { ...fieldDefaults(def), ...existingPublic };
    const credentials: Record<string, string> = { ...existingSecrets };
    const touchedFields: string[] = [];
    const touchedSecrets: string[] = [];

    const input = body && typeof body === 'object' ? body : {};
    for (const field of def.fields) {
      if (!(field.key in input)) continue;
      const raw = input[field.key];
      if (field.secret) {
        if (raw === undefined) continue;
        if (raw === null) {
          delete credentials[field.key];
          touchedSecrets.push(field.key);
          continue;
        }
        const text = String(raw).trim();
        if (!text || text.includes(SECRET_MASK)) continue;
        credentials[field.key] = text;
        touchedSecrets.push(field.key);
      } else {
        publicConfig[field.key] = this.coerce(def, field, raw);
        touchedFields.push(field.key);
      }
    }
    return { publicConfig, credentials, touchedFields, touchedSecrets };
  }

  private assertComplete(
    def: ProviderDefinition,
    publicConfig: Record<string, unknown>,
    credentials: Record<string, string>,
  ) {
    const missing: string[] = [];
    for (const field of def.fields) {
      let required = Boolean(field.required);
      if (field.requiredWhen) {
        const current = String(publicConfig[field.requiredWhen.key] ?? '');
        required = field.requiredWhen.values.includes(current);
      }
      if (!required) continue;
      const value = field.secret ? credentials[field.key] : publicConfig[field.key];
      if (value === undefined || value === null || String(value).trim() === '') {
        missing.push(field.label);
      }
    }
    if (missing.length > 0) {
      throw new BadRequestException(`Missing required fields: ${missing.join(', ')}`);
    }
  }

  private serialize(def: ProviderDefinition, doc: IntegrationConfigDoc | null): IntegrationView {
    const credentials = decryptJson<Record<string, string>>(doc?.encryptedCredentials as any);
    const credentialInfo: Record<string, { present: boolean; hint: string }> = {};
    for (const field of def.fields) {
      if (!field.secret) continue;
      const value = credentials[field.key] || '';
      credentialInfo[field.key] = { present: Boolean(value), hint: maskSecret(value) };
    }
    const publicConfiguration = { ...fieldDefaults(def), ...((doc?.publicConfiguration || {}) as Record<string, unknown>) };
    return {
      provider: def.id,
      name: def.name,
      service: def.service,
      category: def.category,
      description: def.description,
      logo: def.logo,
      docsUrl: def.docsUrl,
      unavailable: def.unavailable,
      fields: def.fields,
      publicConfiguration,
      credentials: credentialInfo,
      isEnabled: Boolean(doc?.isEnabled),
      isValidated: Boolean(doc?.isValidated),
      healthStatus: doc?.healthStatus || (doc ? 'disconnected' : 'not_configured'),
      lastTestedAt: doc?.lastTestedAt ? new Date(doc.lastTestedAt).toISOString() : undefined,
      lastSuccessfulAt: doc?.lastSuccessfulAt ? new Date(doc.lastSuccessfulAt).toISOString() : undefined,
      lastError: doc?.lastError || undefined,
      secretVersion: doc?.secretVersion || 1,
      supportsTestEmail: def.supportsTestEmail,
      supportsTestSms: def.supportsTestSms,
      supportsTestPayment: def.supportsTestPayment,
      updatedAt: (doc as any)?.updatedAt ? new Date((doc as any).updatedAt).toISOString() : undefined,
    };
  }

  private async log(entry: {
    provider: string;
    action: string;
    outcome: 'success' | 'failure' | 'info';
    healthStatus?: string;
    message?: string;
    metadata?: Record<string, unknown>;
    actorId?: string;
  }) {
    await this.logModel.create(entry).catch(() => undefined);
  }

  async audit(actorId: string, action: string, provider: string, metadata?: Record<string, unknown>) {
    await this.auditModel
      .create({
        actorId,
        actorRole: 'SUPER_ADMIN',
        action,
        targetType: 'IntegrationConfig',
        targetId: provider,
        metadata: metadata || {},
      })
      .catch(() => undefined);
  }

  async list(): Promise<IntegrationView[]> {
    const docs = await this.configModel.find();
    const byProvider = new Map(docs.map((d: any) => [d.provider as string, d as IntegrationConfigDoc]));
    return PROVIDERS.map((def) => this.serialize(def, byProvider.get(def.id) || null));
  }

  async get(provider: string): Promise<IntegrationView> {
    const def = this.requireProvider(provider);
    const doc = await this.configModel.findOne({ provider });
    return this.serialize(def, doc);
  }

  async getHealth() {
    const list = await this.list();
    const counts: Record<string, number> = {};
    for (const item of list) counts[item.healthStatus] = (counts[item.healthStatus] || 0) + 1;
    return {
      generatedAt: new Date().toISOString(),
      counts,
      integrations: list.map((i) => ({
        provider: i.provider,
        name: i.name,
        category: i.category,
        service: i.service,
        healthStatus: i.healthStatus,
        isEnabled: i.isEnabled,
        isValidated: i.isValidated,
        lastTestedAt: i.lastTestedAt,
        lastSuccessfulAt: i.lastSuccessfulAt,
        lastError: i.lastError,
      })),
    };
  }

  async getLogs(limit = 100, provider?: string) {
    const filter = provider ? { provider } : {};
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
    return this.logModel.find(filter).sort({ createdAt: -1 }).limit(safeLimit).lean();
  }

  private async channelReady(): Promise<boolean> {
    const docs = await this.configModel.find({ provider: { $in: ['brevo-sms', 'brevo-email', 'brevo-smtp'] } });
    return docs.some((doc: any) => {
      const creds = decryptJson<Record<string, string>>(doc.encryptedCredentials);
      return Boolean(creds.apiKey || (creds.password && doc.provider === 'brevo-smtp'));
    });
  }

  async configure(
    provider: string,
    body: Record<string, unknown>,
    adminId: string,
    options: { partial?: boolean; action?: string } = {},
  ): Promise<IntegrationView> {
    const def = this.requireProvider(provider);
    const existing = await this.configModel.findOne({ provider });
    const { publicConfig, credentials, touchedFields, touchedSecrets } = this.mergeBody(def, existing, body || {});

    if (!options.partial) this.assertComplete(def, publicConfig, credentials);

    const fingerprint = credentialsFingerprint({ ...credentials, ...publicConfig });
    // Saving the same values again must keep a successful validation. A changed
    // public field or secret changes the fingerprint and requires a new test.
    const credsChanged = !existing || fingerprint !== existing.validatedFingerprint || touchedSecrets.length > 0;
    const hasAnyCredential =
      def.fields.some((f) => f.secret && credentials[f.key]) ||
      def.fields.some((f) => !f.secret && publicConfig[f.key] !== undefined && publicConfig[f.key] !== '');

    const doc =
      existing ||
      new (this.configModel as any)({
        provider: def.id,
        service: def.service,
        environment: def.id === 'razorpay' ? String(publicConfig.mode || 'test') : 'production',
        createdBy: adminId,
      });

    doc.publicConfiguration = publicConfig;
    if (touchedSecrets.length > 0 || !existing) {
      doc.encryptedCredentials = encryptJson(credentials, doc.secretVersion || 1) as any;
    }
    doc.isValidated = credsChanged ? false : Boolean(doc.isValidated);
    if (credsChanged) doc.validatedFingerprint = undefined;
    if (credsChanged) {
      doc.healthStatus = doc.isEnabled ? 'disconnected' : hasAnyCredential ? 'disconnected' : 'not_configured';
      doc.lastError = credsChanged ? doc.lastError : undefined;
    }
    doc.environment = def.id === 'razorpay' ? String(publicConfig.mode || 'test') : doc.environment || 'production';
    doc.updatedBy = adminId;
    await doc.save();

    this.legacySettings.invalidateCache();
    await this.log({
      provider: def.id,
      action: options.action || 'configure',
      outcome: 'info',
      healthStatus: doc.healthStatus,
      message:
        touchedSecrets.length > 0
          ? `Configuration saved with ${touchedSecrets.length} secret field(s) updated.`
          : 'Configuration saved.',
      metadata: { publicFields: touchedFields, secretFieldsUpdated: touchedSecrets.length },
      actorId: adminId,
    });
    await this.audit(adminId, 'INTEGRATION_CONFIGURE', def.id, {
      publicFields: touchedFields,
      secretFieldsUpdated: touchedSecrets,
    });
    return this.serialize(def, doc);
  }

  /** Runs a real provider connection test. Submitted fields are saved as a draft first. */
  async test(
    provider: string,
    body: Record<string, unknown>,
    adminId: string,
    options: { sendTo?: string } = {},
  ) {
    const def = this.requireProvider(provider);
    const existing = await this.configModel.findOne({ provider });
    const merged = this.mergeBody(def, existing, body || {});
    this.assertComplete(def, merged.publicConfig, merged.credentials);

    const doc =
      existing ||
      new (this.configModel as any)({
        provider: def.id,
        service: def.service,
        environment: def.id === 'razorpay' ? String(merged.publicConfig.mode || 'test') : 'production',
        createdBy: adminId,
        secretVersion: 1,
      });

    doc.publicConfiguration = merged.publicConfig;
    doc.encryptedCredentials = encryptJson(merged.credentials, doc.secretVersion || 1) as any;
    doc.environment = def.id === 'razorpay' ? String(merged.publicConfig.mode || 'test') : doc.environment || 'production';
    doc.healthStatus = 'testing';
    doc.lastTestedAt = new Date();
    doc.updatedBy = adminId;
    await doc.save();

    const fingerprint = credentialsFingerprint({ ...merged.credentials, ...merged.publicConfig });
    let result: TesterResult;
    try {
      result = await this.testers.test({
        provider: def.id,
        credentials: merged.credentials,
        publicConfiguration: merged.publicConfig,
        sendTo: options.sendTo,
        channelReady: def.id === 'auth-otp' ? await this.channelReady() : undefined,
      });
    } catch (err) {
      result = {
        ok: false,
        healthStatus: 'disconnected',
        message: sanitizeErrorMessage(err, Object.values(merged.credentials)),
      };
    }

    doc.lastTestedAt = new Date();
    if (result.ok) {
      doc.isValidated = true;
      doc.validatedFingerprint = fingerprint;
      doc.healthStatus = 'connected';
      doc.lastSuccessfulAt = new Date();
      doc.lastError = undefined;
    } else {
      doc.isValidated = false;
      doc.validatedFingerprint = undefined;
      doc.healthStatus = result.healthStatus;
      doc.lastError = sanitizeErrorMessage(result.message, Object.values(merged.credentials));
    }
    await doc.save();
    this.legacySettings.invalidateCache();

    await this.log({
      provider: def.id,
      action: options.sendTo ? 'test_send' : 'test_connection',
      outcome: result.ok ? 'success' : 'failure',
      healthStatus: result.healthStatus,
      message: sanitizeErrorMessage(result.message, Object.values(merged.credentials)),
      metadata: { ...(result.details || {}), sentTo: options.sendTo || undefined },
      actorId: adminId,
    });
    await this.audit(adminId, 'INTEGRATION_TEST', def.id, {
      ok: result.ok,
      healthStatus: result.healthStatus,
    });

    return {
      ok: result.ok,
      result: {
        ok: result.ok,
        healthStatus: result.healthStatus,
        message: sanitizeErrorMessage(result.message, Object.values(merged.credentials)),
        details: result.details || {},
      },
      provider: this.serialize(def, doc),
    };
  }

  async activate(provider: string, body: Record<string, unknown>, adminId: string) {
    const def = this.requireProvider(provider);
    const doc = await this.configModel.findOne({ provider });
    if (!doc) throw new BadRequestException('Configure this integration and run a successful test first.');
    if (!doc.isValidated || doc.healthStatus !== 'connected') {
      throw new BadRequestException('Run a successful connection test before activating this integration.');
    }
    if (def.id === 'razorpay' && String(doc.publicConfiguration?.mode || 'test') === 'live') {
      if (body?.confirmLive !== true) {
        throw new BadRequestException(
          'Live Razorpay mode needs explicit Super Admin confirmation. Send confirmLive: true to activate.',
        );
      }
      await this.audit(adminId, 'INTEGRATION_LIVE_MODE_CONFIRMED', def.id, { mode: 'live' });
    }
    doc.isEnabled = true;
    doc.updatedBy = adminId;
    await doc.save();
    this.legacySettings.invalidateCache();
    await this.log({
      provider: def.id,
      action: 'activate',
      outcome: 'success',
      healthStatus: doc.healthStatus,
      message: 'Integration activated. Runtime configuration now uses these credentials.',
      actorId: adminId,
    });
    await this.audit(adminId, 'INTEGRATION_ACTIVATE', def.id, {
      mode: String(doc.publicConfiguration?.mode || ''),
    });
    return this.serialize(def, doc);
  }

  async deactivate(provider: string, adminId: string) {
    const def = this.requireProvider(provider);
    const doc = await this.configModel.findOne({ provider });
    if (!doc) throw new NotFoundException('Integration is not configured');
    doc.isEnabled = false;
    doc.healthStatus = 'disabled';
    doc.updatedBy = adminId;
    await doc.save();
    this.legacySettings.invalidateCache();
    await this.log({
      provider: def.id,
      action: 'deactivate',
      outcome: 'info',
      healthStatus: 'disabled',
      message: 'Integration disabled.',
      actorId: adminId,
    });
    await this.audit(adminId, 'INTEGRATION_DEACTIVATE', def.id);
    return this.serialize(def, doc);
  }

  async rotateSecret(provider: string, body: Record<string, unknown>, adminId: string) {
    const def = this.requireProvider(provider);
    const doc = await this.configModel.findOne({ provider });
    if (!doc) throw new BadRequestException('Configure this integration first.');
    const existingSecrets = decryptJson<Record<string, string>>(doc.encryptedCredentials as any);
    let rotated: string[] = [];
    for (const field of def.fields) {
      if (!field.secret) continue;
      const raw = body?.[field.key];
      if (raw === undefined || raw === null) continue;
      const text = String(raw).trim();
      if (!text || text.includes(SECRET_MASK)) continue;
      existingSecrets[field.key] = text;
      rotated.push(field.key);
    }
    if (rotated.length === 0) {
      throw new BadRequestException('Provide at least one new secret value to rotate.');
    }
    doc.secretVersion = (doc.secretVersion || 1) + 1;
    doc.encryptedCredentials = encryptJson(existingSecrets, doc.secretVersion) as any;
    doc.isValidated = false;
    doc.validatedFingerprint = undefined;
    doc.healthStatus = doc.healthStatus === 'disabled' ? 'disabled' : 'disconnected';
    doc.lastError = 'Secret rotated. Run a connection test to validate the new credentials.';
    doc.updatedBy = adminId;
    await doc.save();
    this.legacySettings.invalidateCache();
    await this.log({
      provider: def.id,
      action: 'rotate_secret',
      outcome: 'info',
      healthStatus: doc.healthStatus,
      message: `Secret rotated to version ${doc.secretVersion}.`,
      metadata: { fields: rotated, version: doc.secretVersion },
      actorId: adminId,
    });
    await this.audit(adminId, 'INTEGRATION_ROTATE_SECRET', def.id, {
      fields: rotated,
      version: doc.secretVersion,
    });
    return this.serialize(def, doc);
  }

  /** Auth policy accessor: returns stored public settings merged with defaults. */
  async getAuthPolicy() {
    const def = this.requireProvider('auth-otp');
    const doc = await this.configModel.findOne({ provider: 'auth-otp' });
    return {
      ...fieldDefaults(def),
      ...((doc?.publicConfiguration || {}) as Record<string, unknown>),
    } as {
      otpLength: number;
      otpTtlSeconds: number;
      maxAttempts: number;
      resendCooldownSeconds: number;
      enableEmailOtp: boolean;
      enableSmsOtp: boolean;
      mfaForAdmin: boolean;
      allowGoogleAuth: boolean;
      googleClientId: string;
    };
  }
}
