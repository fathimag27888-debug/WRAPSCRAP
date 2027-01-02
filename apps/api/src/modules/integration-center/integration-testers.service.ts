import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { sanitizeErrorMessage } from '../../common/secrets';

export interface TesterContext {
  provider: string;
  credentials: Record<string, string>;
  publicConfiguration: Record<string, unknown>;
  /** Optional recipient for email/SMS tests. */
  sendTo?: string;
  /** Whether at least one Brevo delivery channel has stored credentials. */
  channelReady?: boolean;
}

export interface TesterResult {
  ok: boolean;
  healthStatus:
    | 'connected'
    | 'disconnected'
    | 'not_configured'
    | 'authentication_failed'
    | 'rate_limited'
    | 'provider_unavailable'
    | 'disabled';
  message: string;
  details?: Record<string, unknown>;
}

function classifyStatus(status: number, bodyMessage: string): TesterResult {
  if (status === 401 || status === 403) {
    return { ok: false, healthStatus: 'authentication_failed', message: bodyMessage || 'Authentication failed. Check the API key.' };
  }
  if (status === 429) {
    return { ok: false, healthStatus: 'rate_limited', message: bodyMessage || 'Provider rate limit reached. Try again later.' };
  }
  if (status >= 500) {
    return { ok: false, healthStatus: 'provider_unavailable', message: bodyMessage || `Provider is unavailable (HTTP ${status}).` };
  }
  return { ok: false, healthStatus: 'disconnected', message: bodyMessage || `Provider rejected the request (HTTP ${status}).` };
}

function networkFailure(err: unknown, secrets: string[]): TesterResult {
  return {
    ok: false,
    healthStatus: 'provider_unavailable',
    message: `Could not reach the provider: ${sanitizeErrorMessage(err, secrets)}`,
  };
}

function toE164(phone: string, defaultCountryCode: string): string {
  const raw = String(phone || '').trim();
  const cc = (defaultCountryCode || '+91').replace(/\D/g, '') || '91';
  if (raw.startsWith('+')) return `+${raw.slice(1).replace(/\D/g, '')}`;
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+${cc}${digits}`;
  return `+${digits}`;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class IntegrationTestersService {
  private readonly logger = new Logger(IntegrationTestersService.name);

  async test(ctx: TesterContext): Promise<TesterResult> {
    switch (ctx.provider) {
      case 'brevo-smtp':
        return this.testSmtp(ctx);
      case 'brevo-email':
        return this.testBrevoEmail(ctx);
      case 'brevo-sms':
        return this.testBrevoSms(ctx);
      case 'razorpay':
        return this.testRazorpay(ctx);
      case 'gemini':
        return this.testGemini(ctx);
      case 'image-enhancement':
        return this.testImageEnhancement(ctx);
      case 'auth-otp':
        return this.testAuthPolicy(ctx);
      default:
        return { ok: false, healthStatus: 'not_configured', message: 'Unknown provider' };
    }
  }

  private async testSmtp(ctx: TesterContext): Promise<TesterResult> {
    const host = String(ctx.publicConfiguration.host || '').trim();
    const port = Number(ctx.publicConfiguration.port || 587);
    const username = String(ctx.publicConfiguration.username || '').trim();
    const password = String(ctx.credentials.password || '');
    const senderEmail = String(ctx.publicConfiguration.senderEmail || '').trim();
    const senderName = String(ctx.publicConfiguration.senderName || 'WRAPSCRAP').trim();
    const replyTo = String(ctx.publicConfiguration.replyTo || '').trim();
    const encryption = String(ctx.publicConfiguration.encryption || 'STARTTLS');

    if (!host || !username || !password || !senderEmail) {
      return { ok: false, healthStatus: 'not_configured', message: 'Fill the SMTP host, username, SMTP key and sender email.' };
    }
    if (!EMAIL_RE.test(senderEmail)) {
      return { ok: false, healthStatus: 'disconnected', message: 'Sender email is not a valid email address.' };
    }
    if (replyTo && !EMAIL_RE.test(replyTo)) {
      return { ok: false, healthStatus: 'disconnected', message: 'Reply-To email is not a valid email address.' };
    }

    const secure = encryption === 'SSL' || port === 465;
    const transport = nodemailer.createTransport({
      host,
      port,
      secure,
      requireTLS: !secure && encryption === 'STARTTLS',
      auth: { user: username, pass: password },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });

    try {
      await transport.verify();
      let message = 'SMTP connection and authentication succeeded.';
      const details: Record<string, unknown> = { host, port, secure, senderEmail };
      if (ctx.sendTo) {
        const info = await transport.sendMail({
          from: `${senderName || 'WRAPSCRAP'} <${senderEmail}>`,
          to: ctx.sendTo,
          replyTo: replyTo || undefined,
          subject: 'WRAPSCRAP email test',
          html: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6"><h2 style="color:#0b6b43;margin:0 0 8px">Brevo SMTP is connected</h2><p>This test email was sent from the WRAPSCRAP admin portal.</p></div>`,
        });
        details.messageId = info.messageId;
        details.sentTo = ctx.sendTo;
        message = `SMTP connection succeeded and a test email was sent to ${ctx.sendTo}.`;
      }
      return { ok: true, healthStatus: 'connected', message, details };
    } catch (err: any) {
      const code = String(err?.code || '').toUpperCase();
      const text = sanitizeErrorMessage(err, [password]);
      if (code.includes('EAUTH') || text.toLowerCase().includes('auth')) {
        return { ok: false, healthStatus: 'authentication_failed', message: `SMTP authentication failed: ${text}` };
      }
      if (code.includes('ETIMEDOUT') || code.includes('ECONNREFUSED') || code.includes('ENOTFOUND')) {
        return { ok: false, healthStatus: 'provider_unavailable', message: `SMTP server is unreachable: ${text}` };
      }
      return { ok: false, healthStatus: 'disconnected', message: `SMTP check failed: ${text}` };
    } finally {
      transport.close();
    }
  }

  private async testBrevoEmail(ctx: TesterContext): Promise<TesterResult> {
    const apiKey = String(ctx.credentials.apiKey || '').trim();
    const senderEmail = String(ctx.publicConfiguration.senderEmail || '').trim();
    const senderName = String(ctx.publicConfiguration.senderName || 'WRAPSCRAP').trim();
    const replyTo = String(ctx.publicConfiguration.replyTo || '').trim();
    if (!apiKey || !senderEmail) {
      return { ok: false, healthStatus: 'not_configured', message: 'Enter the Brevo API key and a verified sender email.' };
    }
    if (!EMAIL_RE.test(senderEmail)) {
      return { ok: false, healthStatus: 'disconnected', message: 'Sender email is not a valid email address.' };
    }
    const headers = { accept: 'application/json', 'content-type': 'application/json', 'api-key': apiKey };
    try {
      const account = await fetch('https://api.brevo.com/v3/account', { headers });
      if (!account.ok) {
        const data = (await account.json().catch(() => ({}))) as { message?: string };
        return classifyStatus(account.status, data.message || '');
      }
      let message = 'Brevo API key is valid and the account is reachable.';
      const details: Record<string, unknown> = { senderEmail };
      if (ctx.sendTo) {
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            sender: { email: senderEmail, name: senderName || 'WRAPSCRAP' },
            to: [{ email: ctx.sendTo }],
            replyTo: replyTo ? { email: replyTo } : undefined,
            subject: 'WRAPSCRAP email API test',
            htmlContent: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6"><h2 style="color:#0b6b43;margin:0 0 8px">Brevo Email API is connected</h2><p>This test email was sent from the WRAPSCRAP admin portal.</p></div>`,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string };
        if (!res.ok) return classifyStatus(res.status, data.message || '');
        details.messageId = data.messageId;
        details.sentTo = ctx.sendTo;
        message = `Email API key is valid and a test email was sent to ${ctx.sendTo}.`;
      }
      return { ok: true, healthStatus: 'connected', message, details };
    } catch (err) {
      this.logger.warn(`Brevo email test failed: ${sanitizeErrorMessage(err, [apiKey])}`);
      return networkFailure(err, [apiKey]);
    }
  }

  private async testBrevoSms(ctx: TesterContext): Promise<TesterResult> {
    const apiKey = String(ctx.credentials.apiKey || '').trim();
    const sender = String(ctx.publicConfiguration.senderName || '').trim();
    const defaultCountryCode = String(ctx.publicConfiguration.defaultCountryCode || '+91');
    if (!apiKey || !sender) {
      return { ok: false, healthStatus: 'not_configured', message: 'Enter the Brevo API key and SMS sender name.' };
    }
    if (sender.length > 11) {
      return { ok: false, healthStatus: 'disconnected', message: 'SMS sender name must be 11 characters or less.' };
    }
    const headers = { accept: 'application/json', 'content-type': 'application/json', 'api-key': apiKey };
    try {
      const account = await fetch('https://api.brevo.com/v3/account', { headers });
      if (!account.ok) {
        const data = (await account.json().catch(() => ({}))) as { message?: string };
        return classifyStatus(account.status, data.message || '');
      }
      let message = 'Brevo SMS API key is valid.';
      const details: Record<string, unknown> = { sender };
      if (ctx.sendTo) {
        const res = await fetch('https://api.brevo.com/v3/transactionalSMS/sms', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            sender,
            recipient: toE164(ctx.sendTo, defaultCountryCode),
            content: 'WRAPSCRAP: Your Brevo SMS connection is working. This is a test message.',
            type: 'transactional',
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { messageId?: number | string; message?: string };
        if (!res.ok) return classifyStatus(res.status, data.message || '');
        details.messageId = String(data.messageId ?? '');
        details.sentTo = ctx.sendTo;
        message = `Brevo SMS API is valid and a test SMS was sent to ${ctx.sendTo}.`;
      }
      return { ok: true, healthStatus: 'connected', message, details };
    } catch (err) {
      this.logger.warn(`Brevo SMS test failed: ${sanitizeErrorMessage(err, [apiKey])}`);
      return networkFailure(err, [apiKey]);
    }
  }

  private async testRazorpay(ctx: TesterContext): Promise<TesterResult> {
    const keyId = String(ctx.publicConfiguration.testKeyId || '').trim();
    const keySecret = String(ctx.credentials.testKeySecret || '').trim();
    if (!keyId || !keySecret) {
      return { ok: false, healthStatus: 'not_configured', message: 'Enter the Razorpay Test Key ID and Test Key Secret.' };
    }
    if (!keyId.startsWith('rzp_test_')) {
      return {
        ok: false,
        healthStatus: 'authentication_failed',
        message: 'Use the Razorpay Test Key ID only. It starts with rzp_test_.',
      };
    }
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    try {
      // Read-only request: a connection test never creates a charge.
      const res = await fetch('https://api.razorpay.com/v1/orders?count=1', {
        headers: { Authorization: `Basic ${auth}` },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: { description?: string } };
        return classifyStatus(res.status, data?.error?.description || '');
      }
      return {
        ok: true,
        healthStatus: 'connected',
        message: 'Razorpay test keys are valid.',
        details: { mode: 'test', keyId },
      };
    } catch (err) {
      return networkFailure(err, [keySecret]);
    }
  }

  private async testGemini(ctx: TesterContext): Promise<TesterResult> {
    const apiKey = String(ctx.credentials.apiKey || '').trim();
    const model = String(ctx.publicConfiguration.model || 'gemini-2.5-flash').trim() || 'gemini-2.5-flash';
    if (!apiKey) {
      return { ok: false, healthStatus: 'not_configured', message: 'Enter the Gemini API key.' };
    }
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'Reply with the single word: connected' }] }],
            generationConfig: { temperature: 0, maxOutputTokens: 128 },
          }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as any;
      if (!res.ok) {
        const message = data?.error?.message || `Gemini rejected the request (HTTP ${res.status}).`;
        if (res.status === 400 && /model/i.test(message)) {
          return { ok: false, healthStatus: 'disconnected', message: `${message} Check the model name.` };
        }
        return classifyStatus(res.status, message);
      }
      const reply = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
      return {
        ok: true,
        healthStatus: 'connected',
        message: `Gemini replied${reply ? `: ${reply}` : ' successfully'}.`,
        details: { model },
      };
    } catch (err) {
      return networkFailure(err, [apiKey]);
    }
  }

  private async testImageEnhancement(ctx: TesterContext): Promise<TesterResult> {
    const provider = String(ctx.publicConfiguration.provider || 'remini');
    if (provider === 'remini') {
      return {
        ok: false,
        healthStatus: 'provider_unavailable',
        message: "Remini's public API is discontinued. Choose a supported adapter (Clipdrop or a custom provider) to enable image enhancement.",
      };
    }
    if (provider === 'custom' && ctx.publicConfiguration.endpoint === undefined) {
      const providerField = ctx.publicConfiguration as Record<string, unknown>;
      if (!providerField.endpoint) {
        return { ok: false, healthStatus: 'not_configured', message: 'Enter the provider API endpoint and API key.' };
      }
    }
    const endpoint = String(ctx.publicConfiguration.endpoint || '').trim();
    const apiKey = String(ctx.credentials.apiKey || '').trim();
    if (!endpoint || !apiKey) {
      return { ok: false, healthStatus: 'not_configured', message: 'Enter the provider API endpoint and API key.' };
    }
    try {
      new URL(endpoint);
    } catch {
      return { ok: false, healthStatus: 'disconnected', message: 'API endpoint is not a valid URL.' };
    }
    const authMethod = String(ctx.publicConfiguration.authMethod || 'api-key-header');
    const headers: Record<string, string> = {};
    if (authMethod === 'bearer') headers.Authorization = `Bearer ${apiKey}`;
    else if (authMethod === 'api-key-header') headers['x-api-key'] = apiKey;
    const url = authMethod === 'query' ? `${endpoint}${endpoint.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(apiKey)}` : endpoint;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, { method: 'GET', headers, signal: controller.signal });
      if (res.status === 401 || res.status === 403) {
        return { ok: false, healthStatus: 'authentication_failed', message: 'Provider rejected the API key.' };
      }
      if (res.status === 429) {
        return { ok: false, healthStatus: 'rate_limited', message: 'Provider rate limit reached. Try again later.' };
      }
      if (res.status >= 500) {
        return { ok: false, healthStatus: 'provider_unavailable', message: `Provider is unavailable (HTTP ${res.status}).` };
      }
      return {
        ok: true,
        healthStatus: 'connected',
        message: `Image enhancement provider is reachable (HTTP ${res.status}).`,
        details: { provider, endpoint, configuredAuth: authMethod },
      };
    } catch (err) {
      return networkFailure(err, [apiKey]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async testAuthPolicy(ctx: TesterContext): Promise<TesterResult> {
    const length = Number(ctx.publicConfiguration.otpLength || 6);
    const ttl = Number(ctx.publicConfiguration.otpTtlSeconds || 300);
    const attempts = Number(ctx.publicConfiguration.maxAttempts || 5);
    const cooldown = Number(ctx.publicConfiguration.resendCooldownSeconds || 30);
    if (length !== 6) {
      return { ok: false, healthStatus: 'disconnected', message: 'OTP length must be 6.' };
    }
    if (ttl < 60 || ttl > 900) {
      return { ok: false, healthStatus: 'disconnected', message: 'OTP expiry must be between 60 and 900 seconds.' };
    }
    if (attempts < 1 || attempts > 10) {
      return { ok: false, healthStatus: 'disconnected', message: 'Max attempts must be between 1 and 10.' };
    }
    if (cooldown < 15 || cooldown > 300) {
      return { ok: false, healthStatus: 'disconnected', message: 'Resend cooldown must be between 15 and 300 seconds.' };
    }
    if (!ctx.channelReady) {
      return {
        ok: false,
        healthStatus: 'disconnected',
        message: 'No OTP delivery channel is configured. Save Brevo SMS or Brevo Email credentials first.',
      };
    }
    return {
      ok: true,
      healthStatus: 'connected',
      message: 'Authentication policy is valid and an OTP delivery channel is configured.',
      details: { otpLength: length, otpTtlSeconds: ttl, maxAttempts: attempts, resendCooldownSeconds: cooldown },
    };
  }
}
