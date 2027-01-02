import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { IntegrationConfig } from './integration-settings.service';

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{ filename: string; content: string; contentType?: string }>;
}

/** Plain-text version of an HTML email. Mail providers trust emails that include both parts. */
function htmlToText(html: string): string {
  return String(html || '')
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>|<\/div>|<\/tr>|<\/h[1-6]>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
}

export interface SendSmsInput {
  to: string;
  content: string;
}

const BREVO_EMAIL_API = 'https://api.brevo.com/v3/smtp/email';
const BREVO_SMS_API = 'https://api.brevo.com/v3/transactionalSMS/sms';

/** Normalises Indian phone numbers to E.164 for Brevo SMS. */
export function toE164(phone: string, defaultCountryCode = '+91'): string {
  const raw = String(phone || '').trim();
  if (raw.startsWith('+')) return `+${raw.slice(1).replace(/\D/g, '')}`;
  const digits = raw.replace(/\D/g, '');
  const cc = (defaultCountryCode || '+91').replace(/\D/g, '') || '91';
  if (digits.length === 10) return `+${cc}${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return `+${digits}`;
}

@Injectable()
export class MessagingService {
  private readonly logger = new Logger(MessagingService.name);

  emailReady(config: IntegrationConfig): boolean {
    const hasFrom = Boolean(config.brevoFromEmail);
    const hasSmtp = Boolean(config.brevoSmtpUser && config.brevoSmtpPass);
    return hasFrom && (hasSmtp || Boolean(config.brevoEmailApiKey));
  }

  smsReady(config: IntegrationConfig): boolean {
    return Boolean(config.brevoSmsApiKey && config.smsSender && config.smsTransactionalEnabled !== false);
  }

  /** Sends email through the Brevo SMTP relay, or the Brevo email API when SMTP is not set. */
  async sendEmail(config: IntegrationConfig, input: SendEmailInput): Promise<{ messageId: string; via: 'smtp' | 'api' }> {
    if (!input.to) throw new BadRequestException('Email address is missing');
    if (!this.emailReady(config)) {
      throw new BadRequestException('Brevo email is not configured. Save the SMTP login or API key and sender email first.');
    }

    const from = `${config.brevoFromName} <${config.brevoFromEmail}>`;

    if (config.brevoSmtpUser && config.brevoSmtpPass) {
      const transport = nodemailer.createTransport({
        host: config.brevoSmtpHost || 'smtp-relay.brevo.com',
        port: Number(config.brevoSmtpPort) || 587,
        secure: Number(config.brevoSmtpPort) === 465,
        requireTLS: Number(config.brevoSmtpPort) !== 465,
        auth: { user: config.brevoSmtpUser, pass: config.brevoSmtpPass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      });
      try {
        const info = await transport.sendMail({
          from,
          to: input.to,
          replyTo: config.brevoReplyTo || undefined,
          subject: input.subject,
          html: input.html,
          text: input.text || htmlToText(input.html),
          attachments: input.attachments?.map((a) => ({
            filename: a.filename,
            content: a.content,
            contentType: a.contentType,
          })),
        });
        return { messageId: info.messageId || '', via: 'smtp' };
      } catch (err: any) {
        // Brevo can reject the SMTP relay (for example an unauthorised IP). Fall back to the
        // Brevo email API when an API key is configured, so invoices still get delivered.
        if (!config.brevoEmailApiKey) throw err;
        this.logger.warn(`Brevo SMTP send failed (${err?.message || 'unknown error'}). Retrying with Brevo email API.`);
      } finally {
        transport.close();
      }
    }

    const res = await fetch(BREVO_EMAIL_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-key': config.brevoEmailApiKey,
      },
      body: JSON.stringify({
        sender: { email: config.brevoFromEmail, name: config.brevoFromName || 'WRAPSCRAP' },
        to: [{ email: input.to }],
        replyTo: config.brevoReplyTo ? { email: config.brevoReplyTo } : undefined,
        subject: input.subject,
        htmlContent: input.html,
        textContent: input.text || htmlToText(input.html),
        attachment: input.attachments?.map((a) => ({
          name: a.filename,
          content: Buffer.from(a.content).toString('base64'),
        })),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string; code?: string };
    if (!res.ok) {
      throw new BadRequestException(data.message || `Brevo email API failed (${res.status})`);
    }
    return { messageId: data.messageId || '', via: 'api' };
  }

  /** Sends a transactional SMS through the Brevo SMS API. */
  async sendSms(config: IntegrationConfig, input: SendSmsInput): Promise<{ messageId: string }> {
    if (!input.to) throw new BadRequestException('Phone number is missing');
    if (!this.smsReady(config)) {
      throw new BadRequestException('Brevo SMS is not configured. Save the SMS API key and sender ID first.');
    }

    const res = await fetch(BREVO_SMS_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-key': config.brevoSmsApiKey,
      },
      body: JSON.stringify({
        sender: config.smsSender,
        recipient: toE164(input.to, config.defaultCountryCode),
        content: input.content,
        type: 'transactional',
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { messageId?: number | string; message?: string };
    if (!res.ok) {
      this.logger.warn(`Brevo SMS failed: ${res.status} ${data.message ?? ''}`);
      throw new BadRequestException(data.message || `Brevo SMS API failed (${res.status})`);
    }
    return { messageId: String(data.messageId ?? '') };
  }

  /** Checks the Gemini key with one small request. */
  async testGemini(config: IntegrationConfig): Promise<{ reply: string; model: string }> {
    if (!config.geminiApiKey) throw new BadRequestException('Gemini API key is not configured');
    const model = config.geminiModel || 'gemini-2.5-flash';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Reply with the single word: connected' }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 512 },
        }),
      },
    );
    const data = (await res.json().catch(() => ({}))) as any;
    if (!res.ok) {
      throw new BadRequestException(data?.error?.message || `Gemini check failed (${res.status})`);
    }
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'connected';
    return { reply, model };
  }

  /** Checks Razorpay credentials against the orders API. */
  async testRazorpay(config: IntegrationConfig): Promise<{ mode: 'live' | 'test'; keyId: string }> {
    if (!config.razorpayKeyId || !config.razorpayKeySecret) {
      throw new BadRequestException('Razorpay key ID and secret are not configured');
    }
    const auth = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders?count=1', {
      headers: { Authorization: `Basic ${auth}` },
    });
    if (!res.ok) {
      throw new BadRequestException(`Razorpay rejected the keys (${res.status})`);
    }
    return {
      mode: config.razorpayKeyId.startsWith('rzp_live') ? 'live' : 'test',
      keyId: config.razorpayKeyId,
    };
  }
}
