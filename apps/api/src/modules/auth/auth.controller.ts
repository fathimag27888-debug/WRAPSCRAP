import { Body, Controller, Get, Patch, Post, Req, Res, UseGuards, UsePipes } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  forgotPasswordSchema,
  loginPasswordSchema,
  mfaVerifySchema,
  registerSchema,
  resetPasswordSchema,
  sendOtpSchema,
  verifyEmailSchema,
  verifyOtpSchema,
} from '@wrapscrap/validation';
import { env } from '../../config/env';
import { JwtAuthGuard } from '../../common/guards';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { AuthService } from './auth.service';

const REFRESH_COOKIE = 'wrapscrap_refresh';

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

@ApiTags('auth')
@Controller('api/v1/auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  private setRefreshCookie(res: any, refreshToken?: string) {
    if (!res?.cookie || !refreshToken) return;
    res.cookie(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 30 * 24 * 3600 * 1000,
    });
  }

  private clearRefreshCookie(res: any) {
    if (!res?.clearCookie) return;
    res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
  }

  private withCookie<T>(res: any, result: T): T {
    const refreshToken = (result as any)?.refreshToken;
    if (typeof refreshToken === 'string' && refreshToken) this.setRefreshCookie(res, refreshToken);
    return result;
  }

  @Post('register')
  @UsePipes(new ZodValidationPipe(registerSchema))
  async register(@Body() body: any, @Res({ passthrough: true }) res: any) {
    return this.withCookie(res, await this.auth.register(body));
  }

  @Post('login')
  @UsePipes(new ZodValidationPipe(loginPasswordSchema))
  async login(@Body() body: { identifier: string; password: string }, @Res({ passthrough: true }) res: any) {
    return this.withCookie(res, await this.auth.loginWithPassword(body.identifier, body.password));
  }

  @Post('otp/send')
  @UsePipes(new ZodValidationPipe(sendOtpSchema))
  sendOtp(@Body() body: { phone: string; role: any }) {
    return this.auth.sendOtp(body.phone, body.role);
  }

  @Post('otp/verify')
  @UsePipes(new ZodValidationPipe(verifyOtpSchema))
  async verifyOtp(@Body() body: any, @Res({ passthrough: true }) res: any) {
    return this.withCookie(res, await this.auth.verifyOtp(body));
  }

  @Post('mfa/verify')
  @UsePipes(new ZodValidationPipe(mfaVerifySchema))
  async verifyMfa(@Body() body: { identifier: string; otp: string }, @Res({ passthrough: true }) res: any) {
    return this.withCookie(res, await this.auth.verifyMfa(body.identifier, body.otp));
  }

  @Post('refresh')
  async refresh(
    @Body('refreshToken') refreshToken: string | undefined,
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const token = refreshToken || readCookie(req.headers?.cookie, REFRESH_COOKIE) || '';
    return this.withCookie(res, await this.auth.rotateRefreshToken(token));
  }

  @Post('logout')
  async logout(
    @Body('refreshToken') refreshToken: string | undefined,
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const token = refreshToken || readCookie(req.headers?.cookie, REFRESH_COOKIE);
    this.clearRefreshCookie(res);
    return this.auth.logout(token);
  }

  @Post('logout-all')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async logoutAll(@Req() req: any, @Res({ passthrough: true }) res: any) {
    this.clearRefreshCookie(res);
    return this.auth.logoutAll(req.user.sub);
  }

  @Post('forgot-password')
  @UsePipes(new ZodValidationPipe(forgotPasswordSchema))
  forgotPassword(@Body() body: { identifier: string }) {
    return this.auth.forgotPassword(body.identifier);
  }

  @Post('reset-password')
  @UsePipes(new ZodValidationPipe(resetPasswordSchema))
  resetPassword(@Body() body: { token: string; password: string }) {
    return this.auth.resetPassword(body.token, body.password);
  }

  @Post('verify-email')
  @UsePipes(new ZodValidationPipe(verifyEmailSchema))
  verifyEmail(@Body() body: { token: string }) {
    return this.auth.verifyEmail(body.token);
  }

  @Post('resend-verification')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  resendVerification(@Req() req: any) {
    return this.auth.resendVerification(req.user.sub);
  }

  @Post('google')
  async google(@Body('idToken') idToken: string, @Res({ passthrough: true }) res: any) {
    return this.withCookie(res, await this.auth.googleLogin(idToken || ''));
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  me(@Req() req: any) {
    return this.auth.getProfile(req.user.sub);
  }

  @Patch('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  updateMe(
    @Body() body: { name?: string; email?: string; cityCode?: string },
    @Req() req: any,
  ) {
    return this.auth.updateProfile(req.user.sub, body);
  }
}
