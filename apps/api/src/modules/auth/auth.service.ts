import * as crypto from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { normalizeIndianPhone } from '@wrapscrap/config';
import type { UserRole } from '@wrapscrap/shared-types';
import { env } from '../../config/env';
import { RedisService } from '../../common/redis.service';
import {
  AuditLogDoc,
  CustomerProfileDoc,
  OtpChallengeDoc,
  PasswordResetTokenDoc,
  RefreshTokenDoc,
  UserDoc,
  WalletDoc,
} from '../../database/schemas';
import { IntegrationConfigService } from '../integration-center/integration-config.service';
import { wrapWrapscrapEmail } from '../integration-center/notification-engine.service';
import { IntegrationSettingsService } from '../integrations/integration-settings.service';
import { MessagingService } from '../integrations/messaging.service';

const ADMIN_ROLE_SET = new Set(['ADMIN', 'SUPER_ADMIN', 'OPS_ADMIN']);
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(UserDoc.name) private userModel: Model<UserDoc>,
    @InjectModel(OtpChallengeDoc.name) private otpModel: Model<OtpChallengeDoc>,
    @InjectModel(RefreshTokenDoc.name) private refreshModel: Model<RefreshTokenDoc>,
    @InjectModel(WalletDoc.name) private walletModel: Model<WalletDoc>,
    @InjectModel(CustomerProfileDoc.name) private customerModel: Model<CustomerProfileDoc>,
    @InjectModel(PasswordResetTokenDoc.name) private resetModel: Model<PasswordResetTokenDoc>,
    @InjectModel(AuditLogDoc.name) private auditModel: Model<AuditLogDoc>,
    private redis: RedisService,
    private settings: IntegrationSettingsService,
    private messaging: MessagingService,
    private integrations: IntegrationConfigService,
  ) {}

  private hmac(value: string): string {
    return crypto.createHmac('sha256', env.otpSecret).update(value).digest('hex');
  }

  private async audit(action: string, targetId: string, metadata?: Record<string, unknown>) {
    await this.auditModel
      .create({
        actorId: targetId,
        actorRole: 'USER',
        action,
        targetType: 'User',
        targetId,
        metadata: metadata || {},
      })
      .catch(() => undefined);
  }

  signAccessToken(user: { id: string; role: string; phone: string; cityCode: string }): string {
    return jwt.sign(
      { sub: user.id, role: user.role, phone: user.phone, cityCode: user.cityCode },
      env.jwtAccessSecret,
      { expiresIn: env.jwtAccessTtl as jwt.SignOptions['expiresIn'] },
    );
  }

  private async issueTokens(user: UserDoc) {
    const accessToken = this.signAccessToken({
      id: (user as any)._id.toString(),
      role: user.role,
      phone: user.phone,
      cityCode: user.cityCode,
    });
    const rawRefresh = crypto.randomBytes(40).toString('hex');
    await this.refreshModel.create({
      userId: (user as any)._id,
      tokenHash: this.hmac(rawRefresh),
      expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
    });
    return {
      accessToken,
      refreshToken: rawRefresh,
      user: {
        id: (user as any)._id.toString(),
        phone: user.phone,
        email: user.email,
        emailVerifiedAt: user.emailVerifiedAt,
        mfaEnabled: user.mfaEnabled,
        name: user.name,
        role: user.role,
        cityCode: user.cityCode,
        status: user.status,
      },
    };
  }

  private async createEmailVerification(user: UserDoc): Promise<boolean> {
    if (!user.email) return false;
    const raw = crypto.randomBytes(32).toString('hex');
    user.emailVerificationTokenHash = this.hmac(raw);
    user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 3600 * 1000);
    await user.save();
    const config = await this.settings.getConfig(true);
    if (!this.messaging.emailReady(config)) return false;
    try {
      const verifyUrl = `${env.webOrigin}/verify-email?token=${raw}`;
      await this.messaging.sendEmail(config, {
        to: user.email,
        subject: 'Verify your WRAPSCRAP email',
        html: wrapWrapscrapEmail({
          heading: 'Verify your email address',
          bodyHtml: `<p>Hi ${user.name || 'there'}, confirm your email to secure your WRAPSCRAP account.</p><p>This link expires in 24 hours.</p>`,
          ctaLabel: 'Verify Email',
          ctaUrl: verifyUrl,
        }),
      });
      return true;
    } catch {
      return false;
    }
  }

  async register(dto: {
    phone: string;
    email?: string;
    password: string;
    name: string;
    role: 'CUSTOMER' | 'COLLECTOR' | 'RECYCLER' | 'CORPORATE';
    cityCode: string;
  }) {
    if (ADMIN_ROLE_SET.has(String(dto.role))) {
      throw new ForbiddenException('Administrative roles cannot be self-registered');
    }
    const phone = normalizeIndianPhone(dto.phone);
    const email = dto.email?.trim().toLowerCase() || undefined;
    const existing = await this.userModel.findOne({
      $or: [{ phone }, ...(email ? [{ email }] : [])],
    });
    if (existing) {
      throw new BadRequestException(
        existing.phone === phone
          ? 'An account with this mobile number already exists'
          : 'An account with this email already exists',
      );
    }
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.userModel.create({
      phone,
      email,
      passwordHash,
      name: dto.name,
      role: dto.role,
      cityCode: dto.cityCode,
    });
    await this.walletModel.create({ userId: user._id });
    if (dto.role === 'CUSTOMER' || dto.role === 'CORPORATE') {
      await this.customerModel.create({ userId: user._id });
    }

    const verificationSent = await this.createEmailVerification(user);

    const config = await this.settings.getConfig(true);
    if (email && this.messaging.emailReady(config)) {
      this.messaging
        .sendEmail(config, {
          to: email,
          subject: 'Welcome to WRAPSCRAP',
          html: wrapWrapscrapEmail({
            heading: `Welcome, ${user.name || 'friend'}!`,
            bodyHtml: '<p>Your WRAPSCRAP account is ready. Schedule doorstep pickups, track collectors live and turn scrap into value.</p>',
            ctaLabel: 'Open WRAPSCRAP',
            ctaUrl: `${env.webOrigin}/`,
          }),
        })
        .catch(() => undefined);
    }
    await this.audit('AUTH_REGISTER', (user as any)._id.toString(), { role: dto.role });

    return { ...(await this.issueTokens(user)), emailVerificationSent: verificationSent };
  }

  private async deliverOtp(
    user: UserDoc | null,
    phone: string,
    role: string,
    otp: string,
    ttlSeconds: number,
  ): Promise<{ delivery: 'sms' | 'email' | 'dev'; devOtp?: string }> {
    const config = await this.settings.getConfig(true);
    const policy = await this.integrations.getAuthPolicy();
    const minutes = Math.max(1, Math.round(ttlSeconds / 60));

    if (policy.enableSmsOtp !== false && this.messaging.smsReady(config)) {
      try {
        await this.messaging.sendSms(config, {
          to: phone,
          content: `WRAPSCRAP: ${otp} is your verification code. Valid for ${minutes} minutes.`,
        });
        return { delivery: 'sms' };
      } catch (err) {
        if (env.nodeEnv === 'production') {
          throw new ServiceUnavailableException('SMS delivery failed. Try again later or use another login method.');
        }
      }
    }
    if (policy.enableEmailOtp !== false && user?.email && this.messaging.emailReady(config)) {
      try {
        await this.messaging.sendEmail(config, {
          to: user.email,
          subject: 'Your WRAPSCRAP verification code',
          html: wrapWrapscrapEmail({
            heading: 'Your verification code',
            bodyHtml: `<p>Use this code to verify your WRAPSCRAP account:</p><p style="font-size:26px;font-weight:800;letter-spacing:6px;color:#0b6b43">${otp}</p><p>It expires in ${minutes} minutes. Never share this code.</p>`,
          }),
        });
        return { delivery: 'email' };
      } catch {
        if (env.nodeEnv === 'production') {
          throw new ServiceUnavailableException('Email delivery failed. Try again later.');
        }
      }
    }
    if (env.nodeEnv === 'production') {
      throw new ServiceUnavailableException(
        'OTP delivery is unavailable. Ask an administrator to configure Brevo SMS or Email.',
      );
    }
    return { delivery: 'dev', devOtp: otp };
  }

  private async createOtpChallenge(phone: string, role: string, user: UserDoc | null) {
    const policy = await this.integrations.getAuthPolicy();
    const cooldown = Number(policy.resendCooldownSeconds || 30);
    const cooldownKey = `otp:cooldown:${phone}`;
    if (await this.redis.get(cooldownKey)) {
      throw new HttpException(`Please wait ${cooldown} seconds before requesting another OTP`, HttpStatus.TOO_MANY_REQUESTS);
    }
    const count = await this.redis.incrWithTtl(`otp:rate:${phone}`, 600);
    if (count > 5) {
      throw new HttpException('Too many OTP requests; wait 10 minutes', HttpStatus.TOO_MANY_REQUESTS);
    }

    const ttlSeconds = Number(policy.otpTtlSeconds || 300);
    const otp = String(crypto.randomInt(100000, 999999));
    await this.otpModel.create({
      phone,
      role,
      otpHash: this.hmac(`${phone}:${role}:${otp}`),
      expiresAt: new Date(Date.now() + ttlSeconds * 1000),
    });
    await this.redis.set(cooldownKey, '1', cooldown);

    const delivery = await this.deliverOtp(user, phone, role, otp, ttlSeconds);
    return {
      phone,
      role,
      expiresInSeconds: ttlSeconds,
      resendCooldownSeconds: cooldown,
      delivery: delivery.delivery,
      ...(delivery.devOtp ? { devOtp: delivery.devOtp } : {}),
    };
  }

  async loginWithPassword(identifier: string, password: string) {
    const query = identifier.includes('@')
      ? { email: identifier.trim().toLowerCase() }
      : { phone: normalizeIndianPhone(identifier) };
    const user = await this.userModel.findOne(query);
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new HttpException(
        'Account temporarily locked after repeated failed logins. Try again in a few minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= MAX_FAILED_LOGINS) {
        user.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
        user.failedLoginAttempts = 0;
      }
      await user.save();
      await this.audit('AUTH_LOGIN_FAILED', (user as any)._id.toString());
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.status === 'SUSPENDED') {
      throw new ForbiddenException('Account suspended');
    }
    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    await user.save();

    const policy = await this.integrations.getAuthPolicy();
    if (ADMIN_ROLE_SET.has(user.role) && (policy.mfaForAdmin || user.mfaEnabled)) {
      const challenge = await this.createOtpChallenge(user.phone, user.role, user);
      return {
        mfaRequired: true,
        identifier: user.phone,
        role: user.role,
        expiresInSeconds: challenge.expiresInSeconds,
        delivery: challenge.delivery,
        ...(challenge.devOtp ? { devOtp: challenge.devOtp } : {}),
      };
    }

    await this.audit('AUTH_LOGIN', (user as any)._id.toString(), { role: user.role });
    return this.issueTokens(user);
  }

  async sendOtp(rawPhone: string, role: UserRole) {
    const phone = normalizeIndianPhone(rawPhone);
    if (ADMIN_ROLE_SET.has(role) && !env.adminPhones.includes(phone)) {
      throw new ForbiddenException('Phone is not on the Admin allowlist');
    }
    const user = await this.userModel.findOne({ phone });
    return this.createOtpChallenge(phone, role, user);
  }

  private async verifyOtpChallenge(phone: string, role: string, otp: string) {
    const policy = await this.integrations.getAuthPolicy();
    const maxAttempts = Number(policy.maxAttempts || 5);
    const challenge = await this.otpModel
      .findOne({ phone, role, consumedAt: null, expiresAt: { $gt: new Date() } })
      .sort({ createdAt: -1 });
    if (!challenge) throw new BadRequestException('OTP expired or not found');
    if (challenge.attempts >= maxAttempts) {
      throw new HttpException('Max OTP attempts exceeded', HttpStatus.TOO_MANY_REQUESTS);
    }
    const expected = this.hmac(`${phone}:${role}:${otp}`);
    const match =
      challenge.otpHash.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(challenge.otpHash, 'hex'), Buffer.from(expected, 'hex'));
    if (!match) {
      challenge.attempts += 1;
      await challenge.save();
      throw new UnauthorizedException('Invalid OTP code');
    }
    challenge.consumedAt = new Date();
    await challenge.save();
  }

  async verifyOtp(dto: {
    phone: string;
    otp: string;
    role: UserRole;
    name?: string;
    cityCode?: string;
  }) {
    const phone = normalizeIndianPhone(dto.phone);
    if (ADMIN_ROLE_SET.has(dto.role) && !env.adminPhones.includes(phone)) {
      throw new ForbiddenException('Unauthorized admin access');
    }
    await this.verifyOtpChallenge(phone, dto.role, dto.otp);

    let user = await this.userModel.findOne({ phone });
    if (!user) {
      user = await this.userModel.create({
        phone,
        role: dto.role,
        name: dto.name,
        cityCode: dto.cityCode || 'MYSURU',
      });
      await this.walletModel.create({ userId: user._id });
      if (dto.role === 'CUSTOMER' || dto.role === 'CORPORATE') {
        await this.customerModel.create({ userId: user._id });
      }
    } else if (ADMIN_ROLE_SET.has(dto.role) && !ADMIN_ROLE_SET.has(user.role)) {
      throw new ForbiddenException('This account is not an administrator account');
    }
    if (user.status === 'SUSPENDED') {
      throw new ForbiddenException('Account suspended');
    }
    await this.audit('AUTH_OTP_LOGIN', (user as any)._id.toString(), { role: user.role });
    return this.issueTokens(user);
  }

  /** Completes admin password login after the e-mailed / texted MFA code is checked. */
  async verifyMfa(identifier: string, otp: string) {
    const query = identifier.includes('@')
      ? { email: identifier.trim().toLowerCase() }
      : { phone: normalizeIndianPhone(identifier) };
    const user = await this.userModel.findOne(query);
    if (!user || !ADMIN_ROLE_SET.has(user.role)) {
      throw new UnauthorizedException('Invalid MFA request');
    }
    await this.verifyOtpChallenge(user.phone, user.role, otp);
    if (user.status === 'SUSPENDED') throw new ForbiddenException('Account suspended');
    await this.audit('AUTH_MFA_SUCCESS', (user as any)._id.toString());
    return this.issueTokens(user);
  }

  async resendVerification(userId: string) {
    const user = await this.userModel.findById(userId);
    if (!user || !user.email) throw new BadRequestException('Add an email address to your profile first');
    if (user.emailVerifiedAt) return { sent: false, message: 'Email is already verified.' };
    const sent = await this.createEmailVerification(user);
    if (!sent) {
      throw new ServiceUnavailableException('Email service is unavailable. Ask an administrator to configure Brevo email.');
    }
    return { sent: true, message: 'Verification email sent. Check your inbox.' };
  }

  async verifyEmail(token: string) {
    const tokenHash = this.hmac(token);
    const user = await this.userModel.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() },
    });
    if (!user) throw new BadRequestException('Verification link is invalid or expired');
    user.emailVerifiedAt = new Date();
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    await user.save();
    await this.audit('AUTH_EMAIL_VERIFIED', (user as any)._id.toString());
    return { verified: true, message: 'Email verified successfully.' };
  }

  async forgotPassword(identifier: string) {
    const config = await this.settings.getConfig(true);
    if (!this.messaging.emailReady(config)) {
      throw new ServiceUnavailableException(
        'Email service is unavailable. Ask an administrator to configure Brevo email in the Integration Center.',
      );
    }
    const query = identifier.includes('@')
      ? { email: identifier.trim().toLowerCase() }
      : { phone: normalizeIndianPhone(identifier) };
    const user = await this.userModel.findOne(query);
    if (user?.email) {
      const raw = crypto.randomBytes(32).toString('hex');
      await this.resetModel.create({
        userId: user._id,
        tokenHash: this.hmac(raw),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      });
      try {
        await this.messaging.sendEmail(config, {
          to: user.email,
          subject: 'Reset your WRAPSCRAP password',
          html: wrapWrapscrapEmail({
            heading: 'Reset your password',
            bodyHtml: `<p>Hi ${user.name || 'there'}, we received a request to reset your WRAPSCRAP password.</p><p>This link expires in 15 minutes. If you did not ask for it, ignore this email.</p>`,
            ctaLabel: 'Reset Password',
            ctaUrl: `${env.webOrigin}/reset-password?token=${raw}`,
          }),
        });
      } catch (err: any) {
        throw new ServiceUnavailableException('Could not send the reset email right now. Try again later.');
      }
      await this.audit('AUTH_PASSWORD_RESET_REQUESTED', (user as any)._id.toString());
    }
    return { ok: true, message: 'If an account matches, a password reset link has been sent.' };
  }

  async resetPassword(token: string, password: string) {
    const record = await this.resetModel.findOne({
      tokenHash: this.hmac(token),
      usedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!record) throw new BadRequestException('Reset link is invalid or expired');
    const user = await this.userModel.findById(record.userId);
    if (!user) throw new BadRequestException('Reset link is invalid or expired');
    user.passwordHash = await bcrypt.hash(password, 12);
    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    await user.save();
    record.usedAt = new Date();
    await record.save();
    await this.revokeAllRefreshTokens(String(user._id));
    await this.audit('AUTH_PASSWORD_RESET', (user as any)._id.toString());
    return { ok: true, message: 'Password updated. Sign in with your new password.' };
  }

  async rotateRefreshToken(rawRefresh: string) {
    if (!rawRefresh) throw new UnauthorizedException('Refresh token required');
    const stored = await this.refreshModel.findOne({ tokenHash: this.hmac(rawRefresh) });
    if (!stored) throw new UnauthorizedException('Invalid or expired refresh token');
    if (stored.revokedAt) {
      // Reuse of a rotated token: revoke the whole session family.
      await this.revokeAllRefreshTokens(String(stored.userId));
      throw new UnauthorizedException('Refresh token has been revoked');
    }
    if (stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    stored.revokedAt = new Date();
    await stored.save();
    const user = await this.userModel.findById(stored.userId);
    if (!user) throw new UnauthorizedException('User not found');
    return this.issueTokens(user);
  }

  private async revokeAllRefreshTokens(userId: string) {
    await this.refreshModel.updateMany(
      {
        userId: new Types.ObjectId(userId),
        $or: [{ revokedAt: null }, { revokedAt: { $exists: false } }],
      },
      { $set: { revokedAt: new Date() } },
    );
  }

  async logout(rawRefresh?: string) {
    if (rawRefresh) {
      await this.refreshModel.updateOne(
        { tokenHash: this.hmac(rawRefresh), $or: [{ revokedAt: null }, { revokedAt: { $exists: false } }] },
        { $set: { revokedAt: new Date() } },
      );
    }
    return { ok: true };
  }

  async logoutAll(userId: string) {
    await this.revokeAllRefreshTokens(userId);
    return { ok: true, message: 'Signed out from all devices.' };
  }

  /** Optional Google sign-in: verifies a Google ID token against the configured client ID. */
  async googleLogin(idToken: string) {
    if (!idToken) throw new BadRequestException('idToken is required');
    const policy = await this.integrations.getAuthPolicy();
    if (!policy.allowGoogleAuth || !policy.googleClientId) {
      throw new ServiceUnavailableException('Google authentication is not configured. Enable it in Authentication Settings.');
    }
    let info: any;
    try {
      const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
      if (!res.ok) throw new Error('invalid token');
      info = await res.json();
    } catch {
      throw new UnauthorizedException('Google token could not be verified');
    }
    if (info?.aud !== policy.googleClientId || !info?.email || info.email_verified !== 'true' && info.email_verified !== true) {
      throw new UnauthorizedException('Google token is not valid for this application');
    }
    const email = String(info.email).toLowerCase();
    let user = await this.userModel.findOne({ email });
    if (!user) {
      user = await this.userModel.create({
        phone: `google-${String(info.sub || crypto.randomBytes(6).toString('hex'))}`,
        email,
        name: info.name || email.split('@')[0],
        role: 'CUSTOMER',
        cityCode: 'MYSURU',
        emailVerifiedAt: new Date(),
      });
      await this.walletModel.create({ userId: user._id });
      await this.customerModel.create({ userId: user._id });
    }
    if (user.status === 'SUSPENDED') throw new ForbiddenException('Account suspended');
    return this.issueTokens(user);
  }

  async getProfile(userId: string) {
    const user = await this.userModel.findById(userId).select('-passwordHash');
    if (!user) throw new UnauthorizedException('User not found');
    return user;
  }

  async updateProfile(userId: string, dto: { name?: string; email?: string; cityCode?: string }) {
    const update: Record<string, unknown> = {};
    if (dto.name !== undefined) update.name = dto.name.trim();
    if (dto.email !== undefined) update.email = dto.email.trim().toLowerCase() || undefined;
    if (dto.cityCode !== undefined) update.cityCode = dto.cityCode.trim().toUpperCase();
    const user = await this.userModel
      .findByIdAndUpdate(userId, update, { new: true })
      .select('-passwordHash');
    if (!user) throw new UnauthorizedException('User not found');
    return user;
  }
}
