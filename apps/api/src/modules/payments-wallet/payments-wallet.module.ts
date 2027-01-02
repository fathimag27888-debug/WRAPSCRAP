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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { razorpayVerifySchema } from '@wrapscrap/validation';
import { env } from '../../config/env';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/guards';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { BillingService } from '../integrations/billing.service';
import { hasValidRazorpayKeys, IntegrationSettingsService } from '../integrations/integration-settings.service';
import { IntegrationsModule } from '../integrations/integrations.module';
import { IntegrationCenterModule } from '../integration-center/integration-center.module';
import { NotificationEngineService } from '../integration-center/notification-engine.service';
import {
  Booking,
  Payment,
  PickupEvent,
  Settlement,
  User,
  Wallet,
  WalletTransaction,
} from '../../database/entities';

@Injectable()
export class PaymentsService {
  constructor(
    private integrations: IntegrationSettingsService,
    private billing: BillingService,
    private notifications: NotificationEngineService,
  ) {}

  private async notifyPayment(bookingId: string, amountInr: number, dedupeKey: string) {
    try {
      const booking = await Booking.findOneBy({ id: bookingId });
      if (!booking) return;
      const customer = await User.findOneBy({ id: booking.customerId });
      if (!customer) return;
      this.notifications.emit({
        event: 'payment.confirmed',
        email: customer.email || undefined,
        phone: customer.phone || undefined,
        userId: customer.id,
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

  /** Reports whether real Razorpay keys (test or live) are configured. */
  async getRazorpayStatus() {
    const config = await this.integrations.getConfig();
    const configured = hasValidRazorpayKeys(config.razorpayKeyId, config.razorpayKeySecret);
    return {
      configured,
      testMode: configured && config.razorpayKeyId.startsWith('rzp_test_'),
      keyId: configured ? config.razorpayKeyId : '',
    };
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

  private payableAmount(booking: Booking): number {
    return booking.settlementDirection === 'COLLECT_FEE' && booking.netSettlementInr != null
      ? booking.netSettlementInr
      : booking.collectionFeeInr;
  }

  async createOrder(bookingId: string, userId: string, idempotencyKey?: string) {
    if (!bookingId || typeof bookingId !== 'string') {
      throw new BadRequestException('Booking id is required to start payment');
    }
    const config = await this.integrations.getConfig();
    const booking = await Booking.findOneBy({ id: bookingId });
    if (!booking) throw new NotFoundException('Booking not found');
    if (String(booking.customerId) !== userId) throw new BadRequestException('Unauthorized booking');

    const alreadyPaid = await Payment.findOne({ where: { bookingId: booking.id, status: 'CAPTURED' } });
    if (alreadyPaid) throw new BadRequestException('This pickup is already paid');

    const razorpayReady = hasValidRazorpayKeys(config.razorpayKeyId, config.razorpayKeySecret);

    let keyToUse = idempotencyKey;
    if (idempotencyKey) {
      const existing = await Payment.findOne({ where: { idempotencyKey } });
      // Reuse only an open order. A failed or already captured payment must never block a new attempt.
      if (existing && existing.status === 'CREATED') {
        return { payment: existing, razorpayOrder: { id: existing.razorpayOrderId, amount: Math.round(existing.amountInr * 100), currency: 'INR', mode: String(existing.razorpayOrderId || '').startsWith('order_mock_') ? 'mock' : 'live', keyId: razorpayReady ? config.razorpayKeyId : '', testMode: razorpayReady && config.razorpayKeyId.startsWith('rzp_test_') } };
      }
      if (existing) keyToUse = `${idempotencyKey}_${crypto.randomBytes(3).toString('hex')}`;
    }

    const amountInr = this.payableAmount(booking);

    if (amountInr <= 0) throw new BadRequestException('No payable collection fee for this booking');

    let razorpayOrderId = `order_mock_${crypto.randomBytes(8).toString('hex')}`;
    let mode: 'live' | 'mock' = 'mock';

    if (razorpayReady) {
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
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: { description?: string } };
        const detail = errBody?.error?.description ? `: ${errBody.error.description}` : '';
        throw new BadRequestException(
          `Razorpay order creation failed${detail}. Check the Razorpay Test Key ID and Test Key Secret in Admin → Integration Center → Razorpay.`,
        );
      }
      const data = (await res.json()) as { id: string };
      razorpayOrderId = data.id;
      mode = 'live';
    }

    const payment = Payment.create({
      bookingId: booking.id,
      type: 'COLLECTION_FEE',
      status: 'CREATED',
      amountInr,
      razorpayOrderId,
      idempotencyKey: keyToUse,
      metadata: { mode, testMode: razorpayReady && config.razorpayKeyId.startsWith('rzp_test_') },
    });
    await payment.save();

    return {
      payment,
      razorpayOrder: {
        id: razorpayOrderId,
        amount: Math.round(amountInr * 100),
        currency: 'INR',
        mode,
        keyId: razorpayReady ? config.razorpayKeyId : '',
        testMode: razorpayReady && config.razorpayKeyId.startsWith('rzp_test_'),
      },
    };
  }

  /** Pays the pickup fee from the customer's WRAPSCRAP wallet (promo credits first, then withdrawable balance). */
  async payWithWallet(bookingId: string, userId: string) {
    if (!bookingId || typeof bookingId !== 'string') {
      throw new BadRequestException('Booking id is required to start payment');
    }
    const booking = await Booking.findOneBy({ id: bookingId });
    if (!booking) throw new NotFoundException('Booking not found');
    if (String(booking.customerId) !== userId) throw new BadRequestException('Unauthorized booking');

    const existing = await Payment.findOne({ where: { bookingId: booking.id, status: 'CAPTURED' } });
    if (existing) {
      return { payment: existing, booking, paidWith: 'wallet', alreadyPaid: true };
    }

    const amountInr = Math.round(this.payableAmount(booking) * 100) / 100;
    if (amountInr <= 0) throw new BadRequestException('No payable collection fee for this booking');

    let wallet = await Wallet.findOne({ where: { userId } });
    if (!wallet) {
      wallet = Wallet.create({ userId });
      await wallet.save();
    }
    const promo = Math.max(0, wallet.promoCreditsInr || 0);
    const withdrawable = Math.max(0, wallet.withdrawableBalanceInr || 0);
    const available = Math.round((promo + withdrawable) * 100) / 100;
    if (available < amountInr) {
      throw new BadRequestException(
        `Insufficient wallet balance. Available ${available.toFixed(2)}, needed ${amountInr.toFixed(2)}.`,
      );
    }

    const fromPromo = Math.min(promo, amountInr);
    const fromWithdrawable = Math.round((amountInr - fromPromo) * 100) / 100;
    wallet.promoCreditsInr = Math.round((promo - fromPromo) * 100) / 100;
    wallet.withdrawableBalanceInr = Math.round((withdrawable - fromWithdrawable) * 100) / 100;
    await wallet.save();

    const payment = Payment.create({
      bookingId: booking.id,
      type: 'COLLECTION_FEE',
      status: 'CAPTURED',
      amountInr,
      razorpayPaymentId: `wallet_${crypto.randomBytes(8).toString('hex')}`,
      idempotencyKey: `${booking.id}:wallet`,
      metadata: { mode: 'wallet', fromPromo, fromWithdrawable },
    });
    await payment.save();

    await WalletTransaction.save(
      WalletTransaction.create({
        walletId: wallet.id,
        type: 'PAYMENT_DEBIT',
        amountInr: -amountInr,
        referenceId: payment.id,
        description: `Pickup ${booking.bookingRef} fee paid from wallet`,
      }),
    );

    // Payment confirms the order; the pickup itself keeps its current workflow status.
    await PickupEvent.save(
      PickupEvent.create({
        bookingId: booking.id,
        status: booking.status,
        actorId: userId,
        actorRole: 'CUSTOMER',
        note: `Order confirmed: pickup fee of ₹${amountInr.toFixed(2)} paid from WRAPSCRAP wallet`,
      }),
    );

    try {
      await this.billing.issueInvoiceForPayment(payment.id);
    } catch (err) {
      console.error('Invoice generation failed:', err);
    }
    await this.notifyPayment(payment.bookingId, payment.amountInr, payment.id);

    return { payment, booking, wallet, paidWith: 'wallet', alreadyPaid: false };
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
      !hasValidRazorpayKeys(config.razorpayKeyId, config.razorpayKeySecret) &&
      dto.razorpayOrderId.startsWith('order_mock_') &&
      dto.razorpaySignature === 'mock_checkout_signature';

    const storedPayment = await Payment.findOne({ where: { razorpayOrderId: dto.razorpayOrderId } });
    // Authentic test-mode payments are signed with the configured Razorpay test key secret.
    // Verify the signature against the stored booking as well, not only the posted bookingId.
    const ok =
      isDevMock ||
      (await this.verifyPaymentSignature(dto.razorpayOrderId, dto.razorpayPaymentId, dto.razorpaySignature));

    if (!ok) throw new BadRequestException('Invalid Razorpay signature');
    if (storedPayment && String(storedPayment.bookingId) !== String(dto.bookingId)) {
      throw new BadRequestException('Payment does not match this booking');
    }

    const payment = storedPayment;
    if (payment) {
      payment.status = 'CAPTURED';
      payment.razorpayPaymentId = dto.razorpayPaymentId;
      payment.razorpaySignature = dto.razorpaySignature;
      await payment.save();
    }

    // Payment confirms the order. It must not force the booking to COMPLETED, because the
    // pickup workflow (collector acceptance, weighing, valuation) still has to run.
    const booking = storedPayment
      ? await Booking.findOneBy({ id: storedPayment.bookingId })
      : await Booking.findOneBy({ id: dto.bookingId });
    if (booking) {
      const testMode = config.razorpayKeyId.startsWith('rzp_test_');
      await PickupEvent.save(
        PickupEvent.create({
          bookingId: booking.id,
          status: booking.status,
          actorId: booking.customerId,
          actorRole: 'CUSTOMER',
          note: `Order confirmed: pickup fee of ₹${payment ? payment.amountInr.toFixed(2) : ''} paid via Razorpay${testMode ? ' (Test Mode)' : ''}`,
        }),
      );
    }

    if (payment) {
      try {
        await this.billing.issueInvoiceForPayment(payment.id);
      } catch (err) {
        console.error('Invoice generation failed:', err);
      }
      await this.notifyPayment(payment.bookingId, payment.amountInr, payment.id);
    }

    return { payment, booking, confirmed: Boolean(payment) };
  }

  async handleWebhookEvent(body: any) {
    const event = body?.event as string | undefined;
    const entity = body?.payload?.payment?.entity;
    if (!entity?.order_id) return { received: true, handled: false };

    const payment = await Payment.findOne({ where: { razorpayOrderId: entity.order_id } });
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
        const result = await this.billing.issueInvoiceForPayment(payment.id);
        await this.notifyPayment(payment.bookingId, payment.amountInr, payment.id);
        return { received: true, handled: true, invoiceNumber: (result as any)?.invoice?.invoiceNumber ?? null };
      } catch (err) {
        console.error('Invoice generation failed (webhook):', err);
        return { received: true, handled: true, invoiceNumber: null };
      }
    }

    return { received: true, handled: false };
  }

  async creditWallet(userId: string, amountInr: number, ref: string, description: string) {
    let wallet = await Wallet.findOne({ where: { userId } });
    if (!wallet) {
      wallet = Wallet.create({ userId });
      await wallet.save();
    }
    wallet.withdrawableBalanceInr = (wallet.withdrawableBalanceInr || 0) + amountInr;
    wallet.rewardPoints = (wallet.rewardPoints || 0) + Math.round(amountInr / 10);
    await wallet.save();

    await WalletTransaction.save(
      WalletTransaction.create({
        walletId: wallet.id,
        type: 'EARNING_CREDIT',
        amountInr,
        referenceId: ref,
        description,
      }),
    );
    return wallet;
  }

  async getWallet(userId: string) {
    let wallet = await Wallet.findOne({ where: { userId } });
    if (!wallet) {
      wallet = Wallet.create({ userId });
      await wallet.save();
    }
    const transactions = await WalletTransaction.find({
      where: { walletId: wallet.id },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return { wallet, transactions };
  }

  /** Instant customer withdrawal in Razorpay Test Mode. No admin approval step. */
  async requestWithdrawal(userId: string, amountInr: number) {
    if (!Number.isFinite(amountInr) || amountInr < 50) {
      throw new BadRequestException('Minimum withdrawal is ₹50');
    }
    const [wallet, config, customer] = await Promise.all([
      Wallet.findOne({ where: { userId } }),
      this.integrations.getConfig(),
      User.findOneBy({ id: userId }),
    ]);
    if (!wallet || (wallet.withdrawableBalanceInr || 0) < amountInr) {
      throw new BadRequestException('Insufficient withdrawable balance');
    }
    const testMode = hasValidRazorpayKeys(config.razorpayKeyId, config.razorpayKeySecret)
      ? config.razorpayKeyId.startsWith('rzp_test_')
      : true;
    const payoutReference = `rzp_${testMode ? 'test' : 'live'}_payout_${crypto.randomBytes(6).toString('hex')}`;

    wallet.withdrawableBalanceInr = Math.round(((wallet.withdrawableBalanceInr || 0) - amountInr) * 100) / 100;
    await wallet.save();

    const settlement = await Settlement.create({
      beneficiaryId: wallet.userId,
      beneficiaryRole: 'CUSTOMER',
      grossAmountInr: amountInr,
      commissionInr: 0,
      netAmountInr: amountInr,
      status: 'PROCESSED',
      payoutReference,
    }).save();

    await WalletTransaction.save(
      WalletTransaction.create({
        walletId: wallet.id,
        type: 'WITHDRAWAL',
        amountInr: -amountInr,
        referenceId: settlement.id,
        description: `Wallet withdrawal paid instantly${testMode ? ' (Razorpay Test Mode)' : ''} · ${payoutReference}`,
      }),
    );

    if (customer) {
      this.notifications.emit({
        event: 'wallet.withdrawal',
        userId: customer.id,
        channels: ['in_app'],
        dedupeKey: settlement.id,
        data: {
          name: customer.name,
          amountInr,
          payoutReference,
          balanceInr: wallet.withdrawableBalanceInr,
          testMode,
          ctaUrl: `${env.webOrigin}/customer`,
        },
      });
    }

    return { wallet, settlement, payoutReference, testMode };
  }
}
@ApiTags('payments-wallet')
@Controller('api/v1')
export class PaymentsWalletController {
  constructor(private service: PaymentsService) {}

  @Get('payments/razorpay/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  razorpayStatus() {
    return this.service.getRazorpayStatus();
  }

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

  @Post('payments/wallet/pay')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  payWithWallet(@Body() body: { bookingId: string }, @Req() req: any) {
    return this.service.payWithWallet(body.bookingId, req.user.sub);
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
})export class PaymentsWalletModule {}
