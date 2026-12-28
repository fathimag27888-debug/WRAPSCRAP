import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { formatINR } from '@wrapscrap/config';
import { env } from '../../config/env';
import { BookingDoc, InvoiceDoc, PaymentDoc, UserDoc } from '../../database/schemas';
import { IntegrationSettingsService } from './integration-settings.service';
import { MessagingService } from './messaging.service';

interface InvoiceLine {
  description: string;
  quantity: number;
  unit: string;
  rateInr: number;
  amountInr: number;
}

const GST_RATE = 0.18;

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/** Builds the customer-facing GST invoice as printable HTML. */
export function renderInvoiceHtml(params: {
  invoiceNumber: string;
  issuedOn: Date;
  companyName: string;
  companyGstin: string;
  companyAddress: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  bookingRef: string;
  paymentRef: string;
  addressLine: string;
  cityCode: string;
  pincode: string;
  lines: InvoiceLine[];
  subtotalInr: number;
  taxInr: number;
  totalInr: number;
}): string {
  const rows = params.lines
    .map(
      (line) => `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e5efe9;">${line.description}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e5efe9;text-align:right;">${line.quantity} ${line.unit}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e5efe9;text-align:right;">${formatINR(line.rateInr)}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e5efe9;text-align:right;font-weight:700;">${formatINR(line.amountInr)}</td>
        </tr>`,
    )
    .join('');

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Invoice ${params.invoiceNumber}</title></head>
<body style="margin:0;padding:24px;background:#f4f8f6;font-family:Arial,Helvetica,sans-serif;color:#14231c;">
  <table role="presentation" width="100%" style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #dcebe2;">
    <tr>
      <td style="background:#0f5132;padding:22px 26px;color:#ffffff;">
        <div style="font-size:20px;font-weight:800;letter-spacing:.08em;">WRAPSCRAP</div>
        <div style="font-size:11px;opacity:.85;margin-top:4px;">Your Waste. Our Responsibility.</div>
      </td>
      <td style="background:#0f5132;padding:22px 26px;color:#ffffff;text-align:right;">
        <div style="font-size:13px;font-weight:700;">TAX INVOICE</div>
        <div style="font-size:12px;margin-top:4px;">${params.invoiceNumber}</div>
        <div style="font-size:11px;opacity:.85;margin-top:2px;">${params.issuedOn.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</div>
      </td>
    </tr>
    <tr>
      <td colspan="2" style="padding:22px 26px;">
        <table role="presentation" width="100%"><tr>
          <td style="vertical-align:top;font-size:12px;line-height:1.6;">
            <div style="font-size:10px;text-transform:uppercase;letter-spacing:.09em;color:#5c6f66;">Billed to</div>
            <div style="font-weight:700;margin-top:4px;">${params.customerName || 'WRAPSCRAP Customer'}</div>
            <div>${params.customerPhone}</div>
            <div>${params.customerEmail || '—'}</div>
            <div style="margin-top:6px;color:#5c6f66;">${params.addressLine}, ${params.cityCode} - ${params.pincode}</div>
          </td>
          <td style="vertical-align:top;font-size:12px;line-height:1.6;text-align:right;">
            <div style="font-size:10px;text-transform:uppercase;letter-spacing:.09em;color:#5c6f66;">Issued by</div>
            <div style="font-weight:700;margin-top:4px;">${params.companyName}</div>
            <div style="color:#5c6f66;">${params.companyAddress || '—'}</div>
            <div>GSTIN: ${params.companyGstin || '—'}</div>
            <div style="margin-top:6px;">Booking: <b>${params.bookingRef}</b></div>
            <div>Payment: ${params.paymentRef || '—'}</div>
          </td>
        </tr></table>
      </td>
    </tr>
    <tr><td colspan="2" style="padding:0 26px 22px;">
      <table role="presentation" width="100%" style="border-collapse:collapse;font-size:12px;">
        <thead>
          <tr style="background:#f1f7f3;color:#3d5148;text-align:left;">
            <th style="padding:10px 12px;text-align:left;">Description</th>
            <th style="padding:10px 12px;text-align:right;">Qty</th>
            <th style="padding:10px 12px;text-align:right;">Rate</th>
            <th style="padding:10px 12px;text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <table role="presentation" width="100%" style="margin-top:14px;font-size:12px;">
        <tr><td style="padding:4px 12px;color:#5c6f66;">Subtotal</td><td style="padding:4px 12px;text-align:right;">${formatINR(params.subtotalInr)}</td></tr>
        <tr><td style="padding:4px 12px;color:#5c6f66;">GST (18%, included)</td><td style="padding:4px 12px;text-align:right;">${formatINR(params.taxInr)}</td></tr>
        <tr><td style="padding:10px 12px;font-weight:800;border-top:2px solid #0f5132;">Total paid</td><td style="padding:10px 12px;text-align:right;font-weight:800;border-top:2px solid #0f5132;">${formatINR(params.totalInr)}</td></tr>
      </table>
      <p style="margin:16px 0 0;font-size:11px;color:#5c6f66;line-height:1.6;">
        Payment received through Razorpay. Scrap value is settled separately to your WRAPSCRAP wallet after
        verified weighing. This is a computer-generated invoice and does not need a signature.
      </p>
      <p style="margin:10px 0 0;font-size:11px;color:#5c6f66;">Questions? Write to ${env.adminEmails[0] || 'ops@wrapscrap.in'}.</p>
    </td></tr>
  </table>
</body></html>`;
}

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    @InjectModel(InvoiceDoc.name) private invoiceModel: Model<InvoiceDoc>,
    @InjectModel(PaymentDoc.name) private paymentModel: Model<PaymentDoc>,
    @InjectModel(BookingDoc.name) private bookingModel: Model<BookingDoc>,
    @InjectModel(UserDoc.name) private userModel: Model<UserDoc>,
    private settings: IntegrationSettingsService,
    private messaging: MessagingService,
  ) {}

  private async nextInvoiceNumber(prefix: string): Promise<string> {
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const start = new Date(`${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}T00:00:00.000Z`);
    const count = await this.invoiceModel.countDocuments({ createdAt: { $gte: start } });
    return `${prefix}-${day}-${String(count + 1).padStart(4, '0')}`;
  }

  /**
   * Creates the invoice for a captured payment, emails it through Brevo SMTP and
   * sends an SMS receipt. Never throws: a delivery problem must not break checkout.
   */
  async issueInvoiceForPayment(paymentId: string) {
    const payment = await this.paymentModel.findById(paymentId);
    if (!payment) throw new NotFoundException('Payment not found');

    const existing = await this.invoiceModel.findOne({ paymentId: payment._id });
    if (existing) return { invoice: existing, created: false };

    const booking = await this.bookingModel.findById(payment.bookingId);
    const customer = booking ? await this.userModel.findById(booking.customerId) : null;
    const config = await this.settings.getConfig(true);

    const items = (booking?.items ?? []) as Array<Record<string, any>>;
    const lines: InvoiceLine[] = items.map((item) => ({
      description: `Disposal & handling — ${item.materialName ?? 'Waste material'}`,
      quantity: num(item.estimatedQty),
      unit: String(item.unit ?? 'KG'),
      rateInr: num(item.disposalFeePerUnitInr),
      amountInr: num(num(item.disposalFeePerUnitInr) * num(item.estimatedQty)),
    }));
    const disposalTotal = lines.reduce((sum, line) => sum + line.amountInr, 0);
    const totalInr = num(payment.amountInr);
    const platformFee = num(Math.max(0, totalInr - disposalTotal));
    if (platformFee > 0) {
      lines.push({
        description: 'Pickup, handling & platform fee',
        quantity: 1,
        unit: 'JOB',
        rateInr: platformFee,
        amountInr: platformFee,
      });
    }
    if (lines.length === 0) {
      lines.push({
        description: `Pickup collection fee — ${booking?.bookingRef ?? 'booking'}`,
        quantity: 1,
        unit: 'JOB',
        rateInr: totalInr,
        amountInr: totalInr,
      });
    }

    const taxInr = num((totalInr * GST_RATE) / (1 + GST_RATE));
    const issuedOn = new Date();
    const htmlOwner = {
      companyName: config.billingCompanyName,
      companyGstin: config.billingGstin,
      companyAddress: config.billingAddress,
    };
    const viewer = {
      customerName: customer?.name ?? '',
      customerPhone: customer?.phone ?? '',
      customerEmail: customer?.email ?? '',
      bookingRef: booking?.bookingRef ?? '',
      paymentRef: payment.razorpayPaymentId || payment.razorpayOrderId || '',
      addressLine: booking?.addressLine ?? '',
      cityCode: booking?.cityCode ?? '',
      pincode: booking?.pincode ?? '',
    };

    let invoice: InvoiceDoc | null = null;
    for (let attempt = 0; attempt < 4 && !invoice; attempt += 1) {
      const invoiceNumber = await this.nextInvoiceNumber(config.invoicePrefix || 'INV');
      try {
        invoice = await this.invoiceModel.create({
          invoiceNumber,
          paymentId: payment._id,
          bookingId: payment.bookingId,
          customerId: booking?.customerId ?? new Types.ObjectId(),
          customerName: viewer.customerName,
          customerEmail: viewer.customerEmail,
          customerPhone: viewer.customerPhone,
          amountInr: totalInr,
          taxInr,
          totalInr,
          lineItems: lines,
          html: renderInvoiceHtml({ invoiceNumber, issuedOn, ...htmlOwner, ...viewer, lines, subtotalInr: totalInr, taxInr, totalInr }),
        });
      } catch (err: any) {
        if (err?.code !== 11000) throw err;
        const raced = await this.invoiceModel.findOne({ paymentId: payment._id });
        if (raced) return { invoice: raced, created: false };
      }
    }
    if (!invoice) return { invoice: null, created: false, error: 'Could not allocate invoice number' };

    const errors: string[] = [];

    let emailStatus = 'SKIPPED';
    let emailMessageId: string | undefined;
    if (config.autoEmailInvoice && viewer.customerEmail && this.messaging.emailReady(config)) {
      try {
        const sent = await this.messaging.sendEmail(config, {
          to: viewer.customerEmail,
          subject: `Invoice ${invoice.invoiceNumber} — WRAPSCRAP pickup ${viewer.bookingRef}`,
          html: invoice.html,
          attachments: [
            {
              filename: `${invoice.invoiceNumber}.html`,
              content: invoice.html,
              contentType: 'text/html',
            },
          ],
        });
        emailStatus = 'SENT';
        emailMessageId = sent.messageId;
      } catch (err: any) {
        emailStatus = 'FAILED';
        errors.push(`Email: ${err?.message ?? 'failed'}`);
        this.logger.warn(`Invoice email failed for ${invoice.invoiceNumber}: ${err?.message}`);
      }
    }

    let smsStatus = 'SKIPPED';
    let smsMessageId: string | undefined;
    if (config.autoSmsReceipt && viewer.customerPhone && this.messaging.smsReady(config)) {
      try {
        const sent = await this.messaging.sendSms(config, {
          to: viewer.customerPhone,
          content: `WRAPSCRAP: Payment of Rs.${totalInr.toFixed(2)} received for ${viewer.bookingRef}. Invoice ${invoice.invoiceNumber} sent to your email. Thank you!`,
        });
        smsStatus = 'SENT';
        smsMessageId = sent.messageId;
      } catch (err: any) {
        smsStatus = 'FAILED';
        errors.push(`SMS: ${err?.message ?? 'failed'}`);
        this.logger.warn(`Invoice SMS failed for ${invoice.invoiceNumber}: ${err?.message}`);
      }
    }

    invoice.emailStatus = emailStatus;
    invoice.smsStatus = smsStatus;
    invoice.emailMessageId = emailMessageId;
    invoice.smsMessageId = smsMessageId;
    invoice.error = errors.join(' | ') || undefined;
    await invoice.save();

    return { invoice, created: true };
  }

  async listInvoices(limit = 50) {
    return this.invoiceModel
      .find()
      .populate('bookingId', 'bookingRef')
      .sort({ createdAt: -1 })
      .limit(limit);
  }

  /** Lists only the invoices that belong to the signed-in customer. */
  async listInvoicesForCustomer(customerId: string, limit = 50) {
    return this.invoiceModel
      .find({ customerId: new Types.ObjectId(customerId) })
      .populate('bookingId', 'bookingRef')
      .sort({ createdAt: -1 })
      .limit(limit);
  }

  /** Returns one invoice only when it belongs to the signed-in customer. */
  async getInvoiceForCustomer(customerId: string, invoiceId: string) {
    if (!Types.ObjectId.isValid(invoiceId)) throw new NotFoundException('Invoice not found');
    const invoice = await this.invoiceModel.findOne({
      _id: new Types.ObjectId(invoiceId),
      customerId: new Types.ObjectId(customerId),
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  /**
   * Generates the invoice for a paid booking on demand, from the admin or customer portal.
   * Returns the existing invoice when one was already created for this booking.
   */
  async generateInvoiceForBooking(bookingId: string, ownerId?: string) {
    if (!Types.ObjectId.isValid(bookingId)) throw new NotFoundException('Booking not found');
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (ownerId && String(booking.customerId) !== String(ownerId)) {
      throw new NotFoundException('Booking not found');
    }

    const existing = await this.invoiceModel.findOne({ bookingId: booking._id });
    if (existing) return { invoice: existing, created: false };

    const payment = await this.paymentModel
      .findOne({ bookingId: booking._id, status: 'CAPTURED' })
      .sort({ createdAt: -1 });
    if (!payment) {
      throw new BadRequestException('Invoice can be generated only after the pickup payment is captured');
    }
    return this.issueInvoiceForPayment(String(payment._id));
  }

  /** Sends an invoice email through Brevo (SMTP when configured, otherwise the email API). */
  async sendInvoiceEmail(invoiceId: string, to?: string) {
    const invoice = await this.invoiceModel.findById(invoiceId);
    if (!invoice) throw new NotFoundException('Invoice not found');
    const config = await this.settings.getConfig(true);
    const recipient = (to || invoice.customerEmail || '').trim();
    if (!recipient) throw new BadRequestException('Add a recipient email address');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      throw new BadRequestException('Enter a valid email address');
    }
    if (!this.messaging.emailReady(config)) {
      throw new BadRequestException('Brevo email is not configured. Save the Brevo SMTP login and sender email first.');
    }

    try {
      const sent = await this.messaging.sendEmail(config, {
        to: recipient,
        subject: `Invoice ${invoice.invoiceNumber} — WRAPSCRAP`,
        html: invoice.html,
        attachments: [
          { filename: `${invoice.invoiceNumber}.html`, content: invoice.html, contentType: 'text/html' },
        ],
      });
      invoice.emailStatus = 'SENT';
      invoice.emailMessageId = sent.messageId;
      invoice.error = undefined;
      await invoice.save();
      return {
        invoice,
        emailStatus: 'SENT',
        sentTo: recipient,
        messageId: sent.messageId,
        via: sent.via,
      };
    } catch (err: any) {
      invoice.emailStatus = 'FAILED';
      invoice.error = `Email: ${err?.message ?? 'failed'}`;
      await invoice.save();
      throw new BadRequestException(err?.message || 'Could not send invoice email');
    }
  }

  async getInvoiceHtml(invoiceId: string) {
    const invoice = await this.invoiceModel.findById(invoiceId);
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  /** Re-sends an existing invoice to the customer, or to the email address given by an admin. */
  async resendInvoice(invoiceId: string, to?: string) {
    const invoice = await this.invoiceModel.findById(invoiceId);
    if (!invoice) throw new NotFoundException('Invoice not found');
    const config = await this.settings.getConfig(true);
    const recipient = (to || invoice.customerEmail || '').trim();
    const result = {
      emailStatus: 'SKIPPED',
      smsStatus: 'SKIPPED',
      emailMessageId: undefined as string | undefined,
      smsMessageId: undefined as string | undefined,
      errors: [] as string[],
    };

    if (recipient && this.messaging.emailReady(config)) {
      try {
        const sent = await this.messaging.sendEmail(config, {
          to: recipient,
          subject: `Invoice ${invoice.invoiceNumber} — WRAPSCRAP`,
          html: invoice.html,
          attachments: [
            { filename: `${invoice.invoiceNumber}.html`, content: invoice.html, contentType: 'text/html' },
          ],
        });
        result.emailStatus = 'SENT';
        result.emailMessageId = sent.messageId;
      } catch (err: any) {
        result.emailStatus = 'FAILED';
        result.errors.push(`Email: ${err?.message ?? 'failed'}`);
      }
    }

    if (invoice.customerPhone && this.messaging.smsReady(config)) {
      try {
        const sent = await this.messaging.sendSms(config, {
          to: invoice.customerPhone,
          content: `WRAPSCRAP: Invoice ${invoice.invoiceNumber} for Rs.${invoice.totalInr.toFixed(2)} has been sent again. Thank you!`,
        });
        result.smsStatus = 'SENT';
        result.smsMessageId = sent.messageId;
      } catch (err: any) {
        result.smsStatus = 'FAILED';
        result.errors.push(`SMS: ${err?.message ?? 'failed'}`);
      }
    }

    invoice.emailStatus = result.emailStatus;
    invoice.smsStatus = result.smsStatus;
    invoice.emailMessageId = result.emailMessageId;
    invoice.smsMessageId = result.smsMessageId;
    invoice.error = result.errors.join(' | ') || undefined;
    await invoice.save();

    return { invoice, ...result };
  }
}
