import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../common/redis.service';
import { sanitizeErrorMessage } from '../../common/secrets';
import { IntegrationLog, Notification } from '../../database/entities';
import { IntegrationSettingsService, IntegrationConfig } from '../integrations/integration-settings.service';
import { MessagingService } from '../integrations/messaging.service';

export type NotificationEvent =
  | 'user.registered'
  | 'account.verified'
  | 'email.verification'
  | 'password.reset'
  | 'pickup.created'
  | 'pickup.accepted'
  | 'collector.assigned'
  | 'collector.arrived'
  | 'pickup.completed'
  | 'material.verified'
  | 'valuation.ready'
  | 'payment.confirmed'
  | 'refund.issued'
  | 'pickup.cancelled'
  | 'invoice.issued'
  | 'wallet.withdrawal'
  | 'admin.alert';

const BRAND = '#0b6b43';
const FOREST = '#064e3b';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function wrapWrapscrapEmail(params: { heading: string; bodyHtml: string; ctaLabel?: string; ctaUrl?: string }): string {
  // Local links look suspicious to mail spam filters and do not work for the customer.
  const ctaUrl = String(params.ctaUrl || '').trim();
  const ctaIsLocal = !ctaUrl || /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)([:/]|$)/i.test(ctaUrl);
  const cta =
    ctaUrl && !ctaIsLocal && params.ctaLabel
      ? `<p style="margin:22px 0 0"><a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:12px;font-weight:700;font-size:14px">${escapeHtml(params.ctaLabel)}</a></p>`
      : '';
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f8f6;font-family:Arial,Helvetica,sans-serif;color:#14231c">
  <table role="presentation" width="100%" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #dcebe2;border-radius:16px;overflow:hidden">
    <tr><td style="background:${FOREST};padding:20px 26px;color:#ffffff">
      <div style="font-size:20px;font-weight:800;letter-spacing:.08em">WRAPSCRAP</div>
      <div style="font-size:11px;opacity:.85;margin-top:4px">Your Waste. Our Responsibility.</div>
    </td></tr>
    <tr><td style="padding:24px 26px;font-size:14px;line-height:1.65">
      <h2 style="margin:0 0 12px;color:${BRAND};font-size:18px">${escapeHtml(params.heading)}</h2>
      ${params.bodyHtml}
      ${cta}
    </td></tr>
    <tr><td style="padding:16px 26px;background:#f1f7f3;color:#5c6f66;font-size:11px;line-height:1.6">
      This message was sent by WRAPSCRAP. If you did not expect it, you can ignore it safely.
    </td></tr>
  </table>
</body></html>`;
}

/** Reusable branded email templates with dynamic data. */
export function renderEmailTemplate(
  event: NotificationEvent,
  data: Record<string, any> = {},
): { subject: string; html: string } {
  const name = escapeHtml(data.name || 'there');
  const bookingRef = escapeHtml(data.bookingRef || 'your pickup');
  const p = (text: string) => `<p style="margin:0 0 10px">${text}</p>`;

  switch (event) {
    case 'user.registered':
      return {
        subject: 'Welcome to WRAPSCRAP',
        html: wrapWrapscrapEmail({
          heading: `Welcome, ${data.name || 'friend'}!`,
          bodyHtml: p(`Hi ${name}, your WRAPSCRAP account is ready.`) + p('Schedule doorstep pickups, track collectors live and turn scrap into value.'),
          ctaLabel: 'Open WRAPSCRAP',
          ctaUrl: data.ctaUrl || `${data.webOrigin || 'http://localhost:3000'}/`,
        }),
      };
    case 'email.verification':
      return {
        subject: 'Verify your WRAPSCRAP email',
        html: wrapWrapscrapEmail({
          heading: 'Verify your email address',
          bodyHtml: p(`Hi ${name}, confirm your email to secure your WRAPSCRAP account.`) + p('This link expires in 24 hours.'),
          ctaLabel: 'Verify Email',
          ctaUrl: data.verifyUrl,
        }),
      };
    case 'account.verified':
      return {
        subject: 'Your WRAPSCRAP email is verified',
        html: wrapWrapscrapEmail({ heading: 'Email verified', bodyHtml: p(`Hi ${name}, your email address is now verified.`) }),
      };
    case 'password.reset':
      return {
        subject: 'Reset your WRAPSCRAP password',
        html: wrapWrapscrapEmail({
          heading: 'Reset your password',
          bodyHtml: p(`Hi ${name}, we received a request to reset your password.`) + p('This link expires in 15 minutes. If you did not ask for it, ignore this email.'),
          ctaLabel: 'Reset Password',
          ctaUrl: data.resetUrl,
        }),
      };
    case 'pickup.created':
      return {
        subject: `Pickup ${data.bookingRef || ''} confirmed — WRAPSCRAP`.trim(),
        html: wrapWrapscrapEmail({
          heading: 'Your pickup request is confirmed',
          bodyHtml: p(`Hi ${name}, we received pickup ${bookingRef}.`) + p(`Estimated scrap value: ₹${escapeHtml(data.estimatedValueInr ?? 0)}. Track your pickup live from your account.`),
          ctaLabel: 'Track Pickup',
          ctaUrl: data.trackUrl,
        }),
      };
    case 'pickup.accepted':
      return {
        subject: `Collector accepted ${data.bookingRef || 'your pickup'}`,
        html: wrapWrapscrapEmail({
          heading: 'A collector accepted your pickup',
          bodyHtml: p(`Hi ${name}, a verified collector accepted pickup ${bookingRef} and will reach you soon.`),
          ctaLabel: 'Track Pickup',
          ctaUrl: data.trackUrl,
        }),
      };
    case 'collector.assigned':
      return {
        subject: `New pickup assigned — ${data.bookingRef || 'WRAPSCRAP'}`,
        html: wrapWrapscrapEmail({
          heading: 'New pickup job assigned',
          bodyHtml: p(`Hi ${name}, pickup ${bookingRef} is assigned to you.`) + p(`Address: ${escapeHtml(data.addressLine || 'See app')}`),
          ctaLabel: 'Open Collector Portal',
          ctaUrl: data.ctaUrl,
        }),
      };
    case 'collector.arrived':
      return {
        subject: `Collector arrived for ${data.bookingRef || 'your pickup'}`,
        html: wrapWrapscrapEmail({ heading: 'Your collector has arrived', bodyHtml: p(`Hi ${name}, your collector arrived for pickup ${bookingRef}.`) }),
      };
    case 'pickup.completed':
      return {
        subject: `Pickup ${data.bookingRef || ''} completed`.trim(),
        html: wrapWrapscrapEmail({
          heading: 'Pickup completed',
          bodyHtml: p(`Hi ${name}, pickup ${bookingRef} is complete.`) + p(`Verified scrap value: ₹${escapeHtml(data.actualValueInr ?? data.estimatedValueInr ?? 0)}.`),
          ctaLabel: 'View Pickup',
          ctaUrl: data.trackUrl,
        }),
      };
    case 'material.verified':
      return {
        subject: `Material verified — ${data.bookingRef || 'WRAPSCRAP'}`,
        html: wrapWrapscrapEmail({ heading: 'Material verification complete', bodyHtml: p(`Hi ${name}, the collected material for ${bookingRef} is verified and recorded.`) }),
      };
    case 'valuation.ready':
      return {
        subject: `Final valuation ready — ${data.bookingRef || 'WRAPSCRAP'}`,
        html: wrapWrapscrapEmail({
          heading: 'Your final valuation is ready',
          bodyHtml: p(`Hi ${name}, the digital weighing for ${bookingRef} is complete.`) + p(`Final verified value: ₹${escapeHtml(data.actualValueInr ?? 0)}. Approve it in your account.`),
          ctaLabel: 'Review Valuation',
          ctaUrl: data.trackUrl,
        }),
      };
    case 'payment.confirmed':
      return {
        subject: `Payment received — ${data.bookingRef || 'WRAPSCRAP'}`,
        html: wrapWrapscrapEmail({
          heading: 'Payment confirmed',
          bodyHtml: p(`Hi ${name}, we received ₹${escapeHtml(data.amountInr ?? 0)} for pickup ${bookingRef}.`) + (data.invoiceNumber ? p(`Invoice ${escapeHtml(data.invoiceNumber)} is attached or available in your account.`) : ''),
          ctaLabel: 'Open WRAPSCRAP',
          ctaUrl: data.ctaUrl,
        }),
      };
    case 'refund.issued':
      return {
        subject: `Refund processed — ${data.bookingRef || 'WRAPSCRAP'}`,
        html: wrapWrapscrapEmail({ heading: 'Refund processed', bodyHtml: p(`Hi ${name}, a refund of ₹${escapeHtml(data.amountInr ?? 0)} for ${bookingRef} has been processed.`) }),
      };
    case 'pickup.cancelled':
      return {
        subject: `Pickup ${data.bookingRef || ''} cancelled`.trim(),
        html: wrapWrapscrapEmail({ heading: 'Pickup cancelled', bodyHtml: p(`Hi ${name}, pickup ${bookingRef} was cancelled. You can book a new pickup any time.`) }),
      };
    case 'invoice.issued':
      return {
        subject: `Invoice ${data.invoiceNumber || ''} — WRAPSCRAP`.trim(),
        html: wrapWrapscrapEmail({
          heading: 'Your invoice is ready',
          bodyHtml: p(`Hi ${name}, invoice ${escapeHtml(data.invoiceNumber || '')} for ₹${escapeHtml(data.totalInr ?? 0)} is attached.`),
        }),
      };
    case 'wallet.withdrawal':
      return {
        subject: `₹${escapeHtml(data.amountInr ?? 0)} credited to your account via Razorpay — WRAPSCRAP`,
        html: wrapWrapscrapEmail({
          heading: 'Money credited to your account',
          bodyHtml:
            p(`Hi ${name}, ₹${escapeHtml(data.amountInr ?? 0)} from your WRAPSCRAP wallet is credited to your account using Razorpay.`) +
            p(`Payout reference: ${escapeHtml(data.payoutReference || '—')}.`) +
            (data.balanceInr !== undefined ? p(`Remaining withdrawable balance: ₹${escapeHtml(data.balanceInr)}.`) : '') +
            (data.testMode ? p('This payout was sent in Razorpay Test Mode. No real money moved.') : ''),
          ctaLabel: 'Open Wallet',
          ctaUrl: data.ctaUrl,
        }),
      };
    case 'admin.alert':
    default:
      return {
        subject: data.subject || 'WRAPSCRAP admin alert',
        html: wrapWrapscrapEmail({
          heading: escapeHtml(data.heading || 'Admin alert'),
          bodyHtml: p(escapeHtml(data.message || 'An event needs your attention.')),
        }),
      };
  }
}

export function renderSmsTemplate(event: NotificationEvent, data: Record<string, any> = {}): string {
  switch (event) {
    case 'pickup.created':
      return `WRAPSCRAP: Pickup ${data.bookingRef || ''} confirmed. Est. value Rs.${data.estimatedValueInr ?? 0}. Track it in your account.`;
    case 'collector.assigned':
      return `WRAPSCRAP: New pickup ${data.bookingRef || ''} assigned to you in ${data.pincode || data.cityCode || 'your zone'}.`;
    case 'collector.arrived':
      return `WRAPSCRAP: Your collector has arrived for pickup ${data.bookingRef || ''}.`;
    case 'pickup.accepted':
      return `WRAPSCRAP: A collector accepted pickup ${data.bookingRef || ''}.`;
    case 'pickup.completed':
      return `WRAPSCRAP: Pickup ${data.bookingRef || ''} completed. Verified value Rs.${data.actualValueInr ?? data.estimatedValueInr ?? 0}.`;
    case 'payment.confirmed':
      return `WRAPSCRAP: Payment of Rs.${data.amountInr ?? 0} received for ${data.bookingRef || 'your pickup'}. Thank you!`;
    case 'pickup.cancelled':
      return `WRAPSCRAP: Pickup ${data.bookingRef || ''} cancelled. You can book again any time.`;
    case 'valuation.ready':
      return `WRAPSCRAP: Final valuation for ${data.bookingRef || 'your pickup'} is Rs.${data.actualValueInr ?? 0}. Approve it in your account.`;
    case 'wallet.withdrawal':
      return `WRAPSCRAP: Rs.${data.amountInr ?? 0} credited to your account using Razorpay. Ref: ${data.payoutReference || '-'}.`;
    case 'admin.alert':
      return `WRAPSCRAP Admin: ${data.message || 'An alert needs attention.'}`.slice(0, 300);
    default:
      return `WRAPSCRAP: ${data.message || 'You have a new update.'}`.slice(0, 300);
  }
}

export interface DispatchInput {
  event: NotificationEvent;
  email?: string;
  phone?: string;
  userId?: string;
  data?: Record<string, any>;
  dedupeKey?: string;
  channels?: Array<'email' | 'sms' | 'in_app'>;
}

@Injectable()
export class NotificationEngineService {
  private readonly logger = new Logger(NotificationEngineService.name);

  constructor(
    private settings: IntegrationSettingsService,
    private messaging: MessagingService,
    private redis: RedisService,
  ) {}

  private async sendWithRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<{ ok: boolean; value?: T; error?: string; attempts: number }> {
    let lastError = '';
    for (let i = 1; i <= attempts; i += 1) {
      try {
        const value = await fn();
        return { ok: true, value, attempts: i };
      } catch (err) {
        lastError = sanitizeErrorMessage(err);
        if (i < attempts) await new Promise((r) => setTimeout(r, 250 * i));
      }
    }
    return { ok: false, error: lastError, attempts };
  }

  private async logDelivery(entry: {
    event: NotificationEvent;
    channel: string;
    outcome: 'success' | 'failure' | 'info';
    message: string;
    metadata?: Record<string, unknown>;
  }) {
    await IntegrationLog.save(
      IntegrationLog.create({
        provider: 'notification',
        action: `${entry.channel}:${entry.event}`,
        outcome: entry.outcome,
        message: entry.message,
        metadata: entry.metadata || {},
      }),
    ).catch(() => undefined);
  }

  async dispatch(input: DispatchInput): Promise<Record<string, unknown>> {
    const data = input.data || {};
    if (input.dedupeKey) {
      const key = `notif:dedupe:${input.event}:${input.dedupeKey}`;
      const seen = await this.redis.get(key);
      if (seen) return { skipped: true, reason: 'duplicate' };
      await this.redis.set(key, '1', 300);
    }
    const config: IntegrationConfig = await this.settings.getConfig();
    const channels =
      input.channels ||
      (['email', 'sms', 'in_app'] as Array<'email' | 'sms' | 'in_app'>).filter(
        (c) => (c === 'email' && input.email) || (c === 'sms' && input.phone) || (c === 'in_app' && input.userId),
      );
    const results: Record<string, unknown> = {};

    if (channels.includes('in_app') && input.userId) {
      try {
        const template = renderEmailTemplate(input.event, data);
        await Notification.save(
          Notification.create({
            userId: input.userId,
            channel: 'IN_APP',
            title: template.subject,
            body: renderSmsTemplate(input.event, data),
            deliveryStatus: 'SENT',
          }),
        );
        await this.logDelivery({ event: input.event, channel: 'in_app', outcome: 'success', message: template.subject });
        results.inApp = { sent: true };
      } catch (err) {
        results.inApp = { sent: false, error: sanitizeErrorMessage(err) };
      }
    }

    if (channels.includes('email') && input.email) {
      if (!this.messaging.emailReady(config)) {
        results.email = { sent: false, skipped: true, reason: 'Email integration is not active' };
      } else {
        const template = renderEmailTemplate(input.event, data);
        const sent = await this.sendWithRetry(() =>
          this.messaging.sendEmail(config, { to: input.email!, subject: template.subject, html: template.html }),
        );
        if (sent.ok) {
          await this.logDelivery({
            event: input.event,
            channel: 'email',
            outcome: 'success',
            message: `Email sent for ${input.event}`,
            metadata: { attempts: sent.attempts, messageId: (sent.value as any)?.messageId },
          });
          results.email = { sent: true, attempts: sent.attempts };
        } else {
          await this.logDelivery({
            event: input.event,
            channel: 'email',
            outcome: 'failure',
            message: `Email failed for ${input.event}: ${sent.error}`,
            metadata: { attempts: sent.attempts },
          });
          results.email = { sent: false, error: sent.error, attempts: sent.attempts };
        }
      }
    }

    if (channels.includes('sms') && input.phone) {
      const smsEnabled = Boolean((config as any).smsTransactionalEnabled ?? true);
      if (!this.messaging.smsReady(config) || !smsEnabled) {
        results.sms = { sent: false, skipped: true, reason: 'SMS integration is not active' };
      } else {
        const content = renderSmsTemplate(input.event, data);
        const sent = await this.sendWithRetry(() => this.messaging.sendSms(config, { to: input.phone!, content }));
        if (sent.ok) {
          await this.logDelivery({
            event: input.event,
            channel: 'sms',
            outcome: 'success',
            message: `SMS sent for ${input.event}`,
            metadata: { attempts: sent.attempts, messageId: (sent.value as any)?.messageId },
          });
          results.sms = { sent: true, attempts: sent.attempts };
        } else {
          await this.logDelivery({
            event: input.event,
            channel: 'sms',
            outcome: 'failure',
            message: `SMS failed for ${input.event}: ${sent.error}`,
            metadata: { attempts: sent.attempts },
          });
          results.sms = { sent: false, error: sent.error, attempts: sent.attempts };
        }
      }
    }

    return results;
  }

  /** Fire-and-forget helper for business flows: never throws. */
  emit(input: DispatchInput): void {
    this.dispatch(input).catch((err) => {
      this.logger.warn(`Notification dispatch failed for ${input.event}: ${sanitizeErrorMessage(err)}`);
    });
  }
}
