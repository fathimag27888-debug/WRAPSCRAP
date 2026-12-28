import * as crypto from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Injectable,
  Module,
  NotFoundException,
  Post,
  Req,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Model } from 'mongoose';
import { razorpayVerifySchema } from '@wrapscrap/validation';
import { env } from '../../config/env';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { BillingService } from '../integrations/billing.service';
import { IntegrationSettingsService } from '../integrations/integration-settings.service';
import { IntegrationsModule } from '../integrations/integrations.module';
import { IntegrationCenterModule } from '../integration-center/integration-center.module';
import { NotificationEngineService } from '../integration-center/notification-engine.service';
import {
  BookingDoc,
  PaymentDoc,
  PickupEventDoc,
  SettlementDoc,
  WalletDoc,
  WalletTransactionDoc,
} from '../../database/schemas';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectModel(BookingDoc.name) private bookingModel: Model<BookingDoc>,
    @InjectModel(PaymentDoc.name) private paymentModel: Model<PaymentDoc>,
    @InjectModel(WalletDoc.name) private walletModel: Model<WalletDoc>,
    @InjectModel(WalletTransactionDoc.name) private walletTxModel: Model<WalletTransactionDoc>,
    @InjectModel(SettlementDoc.name) private settlementModel: Model<SettlementDoc>,
    private integrations: IntegrationSettingsService,
    private billing: BillingService,
    private notifications: NotificationEngineService,
  ) {}

  private async notifyPayment(bookingId: string, amountInr: number, dedupeKey: string) {
    try {
      const booking = await this.bookingModel.findById(bookingId);
      if (!booking) return;
      const UserDocRef = booking.db.model('UserDoc');
      const customer = await UserDocRef.findById(booking.customerId).select('name email phone');
      if (!customer) return;
      this.notifications.emit({
        event: 'payment.confirmed',
        email: customer.email || undefined,
        phone: customer.phone || undefined,
        userId: String(customer._id),
        dedupeKey: `${dedupeKey}:payment`,
        data: {
          name: customer.name,
          bookingRef: booking.bookingRef,
          amountInr,
          ctaUrl: `${env.webOrigin}/customer`,
        },
      });
    } catch {
      // Notification failures must never break payment capture.
    }
  }

  async verifyPaymentSignature(orderId: string, paymentId: string, signature: string): Promise<boolean> {
    const config = await this.integrations.getConfig();
    const secret = config.razorpayKeySecret || 'wrapscrap-dev-razorpay-secret';
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    if (expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  }

  async verifyWebhookSignature(rawBody: string, signature: string): Promise<boolean> {
    const config = await this.integrations.getConfig();
    const expected = crypto
      .createHmac('sha256', config.razorpayWebhookSecret || env.razorpayWebhookSecret)
      .update(rawBody)
      .digest('hex');
    if (expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  }

  async createOrder(bookingId: string, userId: string, idempotencyKey?: string) {
    const config = await this.integrations.getConfig();
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (String(booking.customerId) !== userId) throw new BadRequestException('Unauthorized booking');

    if (idempotencyKey) {
      const existing = await this.paymentModel.findOne({ idempotencyKey });
      if (existing) return { payment: existing, razorpayOrder: { id: existing.razorpayOrderId, amount: Math.round(existing.amountInr * 100), currency: 'INR', mode: 'idempotent', keyId: config.razorpayKeyId } };
    }

    const amountInr =
      booking.settlementDirection === 'COLLECT_FEE' && booking.netSettlementInr != null
        ? booking.netSettlementInr
        : booking.collectionFeeInr;

    if (amountInr <= 0) throw new BadRequestException('No payable collection fee for this booking');

    let razorpayOrderId = `order_mock_${crypto.randomBytes(8).toString('hex')}`;
    let mode: 'live' | 'mock' = 'mock';

    if (config.razorpayKeyId && config.razorpayKeySecret) {
      const auth = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64');
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
        body: JSON.stringify({
          amount: Math.round(amountInr * 100),
          currency: 'INR',
          receipt: booking.bookingRef,
        }),
      });
      if (!res.ok) throw new BadRequestException('Razorpay order creation failed');
      const data = (await res.json()) as { id: string };
      razorpayOrderId = data.id;
      mode = 'live';
    }

    const payment = await this.paymentModel.create({
      bookingId: booking._id,
      type: 'COLLECTION_FEE',
      status: 'CREATED',
      amountInr,
      razorpayOrderId,
      idempotencyKey,
      metadata: { mode },
    });

    return {
      payment,
      razorpayOrder: { id: razorpayOrderId, amount: Math.round(amountInr * 100), currency: 'INR', mode, keyId: config.razorpayKeyId },
    };
  }

  async verifyAndCapture(dto: {
    bookingId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) {
    const config = await this.integrations.getConfig();
    const isDevMock =
      env.nodeEnv !== 'production' &&
      !config.razorpayKeySecret &&
      dto.razorpayOrderId.startsWith('order_mock_') &&
      dto.razorpaySignature === 'mock_checkout_signature';

    const ok =
      isDevMock ||
      (await this.verifyPaymentSignature(dto.razorpayOrderId, dto.razorpayPaymentId, dto.razorpaySignature));

    if (!ok) throw new BadRequestException('Invalid Razorpay signature');

    const payment = await this.paymentModel.findOneAndUpdate(
      { razorpayOrderId: dto.razorpayOrderId },
      {
        status: 'CAPTURED',
        razorpayPaymentId: dto.razorpayPaymentId,
        razorpaySignature: dto.razorpaySignature,
      },
      { new: true },
    );

    const booking = await this.bookingModel.findByIdAndUpdate(
      dto.bookingId,
      { status: 'COMPLETED' },
      { new: true },
    );

    // Billing automation: invoice, email and SMS go out as soon as the payment is captured.
    if (payment) {
      try {
        await this.billing.issueInvoiceForPayment(String(payment._id));
      } catch (err) {
        console.error('Invoice generation failed:', err);
      }
      await this.notifyPayment(String(payment.bookingId), payment.amountInr, String(payment._id));
    }

    return { payment, booking };
  }

  /** Razorpay webhook: capture the payment and send the invoice without a browser round trip. */
  async handleWebhookEvent(body: any) {
    const event = body?.event as string | undefined;
    const entity = body?.payload?.payment?.entity;
    if (!entity?.order_id) return { received: true, handled: false };

    const payment = await this.paymentModel.findOne({ razorpayOrderId: entity.order_id });
    if (!payment) return { received: true, handled: false };

    if (event === 'payment.failed') {
      payment.status = 'FAILED';
      await payment.save();
      return { received: true, handled: true, status: 'FAILED' };
    }

    if (event === 'payment.captured' || event === 'order.paid') {
      if (payment.status !== 'CAPTURED') {
        payment.status = 'CAPTURED';
        payment.razorpayPaymentId = entity.id;
        await payment.save();
      }
      try {
        const result = await this.billing.issueInvoiceForPayment(String(payment._id));
        await this.notifyPayment(String(payment.bookingId), payment.amountInr, String(payment._id));
        return { received: true, handled: true, invoiceNumber: (result as any)?.invoice?.invoiceNumber ?? null };
      } catch (err) {
        console.error('Invoice generation failed (webhook):', err);
        return { received: true, handled: true, invoiceNumber: null };
      }
    }

    return { received: true, handled: false };
  }

  async creditWallet(userId: string, amountInr: number, ref: string, description: string) {
    const wallet = await this.walletModel.findOneAndUpdate(
      { userId },
      { $inc: { withdrawableBalanceInr: amountInr, rewardPoints: Math.round(amountInr / 10) } },
      { upsert: true, new: true },
    );
    await this.walletTxModel.create({
      walletId: wallet._id,
      type: 'EARNING_CREDIT',
      amountInr,
      referenceId: ref,
      description,
    });
    return wallet;
  }

  async getWallet(userId: string) {
    let wallet = await this.walletModel.findOne({ userId });
    if (!wallet) wallet = await this.walletModel.create({ userId });
    const transactions = await this.walletTxModel
      .find({ walletId: wallet._id })
      .sort({ createdAt: -1 })
      .limit(50);
    return { wallet, transactions };
  }

  async requestWithdrawal(userId: string, amountInr: number) {
    if (amountInr < 50) throw new BadRequestException('Minimum withdrawal is ₹50');
    const wallet = await this.walletModel.findOneAndUpdate(
      { userId, withdrawableBalanceInr: { $gte: amountInr } },
      { $inc: { withdrawableBalanceInr: -amountInr } },
      { new: true },
    );
    if (!wallet) throw new BadRequestException('Insufficient withdrawable balance');

    const settlement = await this.settlementModel.create({
      beneficiaryId: wallet.userId,
      beneficiaryRole: 'CUSTOMER',
      grossAmountInr: amountInr,
      commissionInr: 0,
      netAmountInr: amountInr,
      status: 'PENDING',
    });

    await this.walletTxModel.create({
      walletId: wallet._id,
      type: 'WITHDRAWAL',
      amountInr: -amountInr,
      referenceId: settlement.id,
      description: 'Wallet withdrawal request queued',
    });

    return { wallet, settlement };
  }
}

@ApiTags('payments-wallet')
@Controller('api/v1')
export class PaymentsWalletController {
  constructor(private service: PaymentsService) {}

  @Post('payments/razorpay/order')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  createOrder(@Body() body: { bookingId: string; idempotencyKey?: string }, @Req() req: any) {
    return this.service.createOrder(body.bookingId, req.user.sub, body.idempotencyKey);
  }

  @Post('payments/razorpay/verify')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UsePipes(new ZodValidationPipe(razorpayVerifySchema))
  verify(@Body() body: any) {
    return this.service.verifyAndCapture(body);
  }

  @Post('payments/razorpay/webhook')
  async webhook(@Body() body: any, @Headers('x-razorpay-signature') signature = '') {
    const raw = typeof body === 'string' ? body : JSON.stringify(body ?? {});
    if (!signature || !(await this.service.verifyWebhookSignature(raw, signature))) {
      throw new BadRequestException('Invalid webhook signature');
    }
    return this.service.handleWebhookEvent(body);
  }

  @Get('wallet')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getWallet(@Req() req: any) {
    return this.service.getWallet(req.user.sub);
  }

  @Post('wallet/withdraw')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  withdraw(@Body('amountInr') amountInr: number, @Req() req: any) {
    return this.service.requestWithdrawal(req.user.sub, Number(amountInr));
  }
}

@Module({
  imports: [IntegrationsModule, IntegrationCenterModule],
  controllers: [PaymentsWalletController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsWalletModule {}
