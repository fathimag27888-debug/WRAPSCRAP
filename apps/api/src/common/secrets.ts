import * as crypto from 'node:crypto';

/**
 * Authenticated encryption for provider credentials at rest (AES-256-GCM).
 * The master key comes from INTEGRATION_ENCRYPTION_KEY (any length, derived with SHA-256).
 * A development fallback keeps local runs working; production must set the key.
 */
export const SECRET_MASK = '••••••••';

export function getMasterKey(): Buffer {
  const raw =
    process.env.INTEGRATION_ENCRYPTION_KEY ||
    process.env.OTP_SECRET ||
    'wrapscrap-local-integration-encryption-key';
  return crypto.createHash('sha256').update(raw).digest();
}

export interface EncryptedCredentials {
  version: number;
  algorithm: 'aes-256-gcm';
  iv: string;
  authTag: string;
  ciphertext: string;
}

export function encryptJson(value: Record<string, unknown>, version = 1): EncryptedCredentials {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getMasterKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(value ?? {}), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    version,
    algorithm: 'aes-256-gcm',
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
}

export function decryptJson<T extends Record<string, unknown>>(
  encrypted: EncryptedCredentials | null | undefined,
): T {
  if (!encrypted?.ciphertext || !encrypted.iv || !encrypted.authTag) return {} as T;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getMasterKey(),
    Buffer.from(encrypted.iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(encrypted.authTag, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
  return JSON.parse(plaintext || '{}') as T;
}

/** Secret masking: returns an empty string when unset, else bullets plus last 4 chars. */
export function maskSecret(value: string | undefined | null): string {
  const text = String(value ?? '').trim();
  if (!text) return '';
  const tail = text.length > 4 ? text.slice(-4) : '';
  return `${SECRET_MASK}${tail}`;
}

/** Removes secret values from provider error text before it is logged or returned. */
export function sanitizeErrorMessage(message: unknown, secrets: Array<string | undefined> = []): string {
  let text = String((message as any)?.message ?? message ?? '').trim();
  for (const secret of secrets) {
    const s = String(secret ?? '').trim();
    if (s && s.length >= 4) {
      text = text.split(s).join('***');
    }
  }
  text = text.replace(/(xkeysib-[A-Za-z0-9-]+|rzp_(?:test|live)_[A-Za-z0-9]+)/g, '***');
  return text.slice(0, 400) || 'Provider request failed';
}

/** Deterministic fingerprint used to know whether credentials changed since the last test. */
export function credentialsFingerprint(credentials: Record<string, unknown>): string {
  const sorted = Object.keys(credentials || {})
    .sort()
    .map((k) => `${k}=${String((credentials as any)[k] ?? '')}`)
    .join('|');
  return crypto.createHash('sha256').update(sorted).digest('hex');
}
