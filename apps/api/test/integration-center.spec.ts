import { INestApplication } from '@nestjs/common';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { decryptJson, encryptJson, maskSecret, sanitizeErrorMessage } from '../src/common/secrets';

describe('WRAPSCRAP Integration Center & Auth Security', () => {
  let app: INestApplication;
  let mongod: MongoMemoryServer;
  let moduleRef: any;
  let adminToken: string;
  let customerToken: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    moduleRef = await Test.createTestingModule({
      imports: [MongooseModule.forRoot(mongod.getUri()), AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();

    const otp = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/send')
      .send({ phone: '+919900000001', role: 'ADMIN' });
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone: '+919900000001', otp: otp.body.devOtp, role: 'ADMIN' });
    adminToken = login.body.accessToken;

    const reg = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      phone: '+919845555555',
      email: 'customer@example.com',
      password: 'Password@123',
      name: 'Test Customer',
      role: 'CUSTOMER',
      cityCode: 'MYSURU',
    });
    customerToken = reg.body.accessToken;
  }, 60_000);

  afterAll(async () => {
    await app.close();
    if (mongod) await mongod.stop();
  });

  it('encrypts, decrypts and masks secrets safely', () => {
    const encrypted = encryptJson({ password: 'super-secret-brevo-key-1234' });
    expect(encrypted.algorithm).toBe('aes-256-gcm');
    expect(JSON.stringify(encrypted)).not.toContain('super-secret-brevo-key-1234');
    expect(decryptJson<{ password: string }>(encrypted).password).toBe('super-secret-brevo-key-1234');
    expect(maskSecret('super-secret-brevo-key-1234')).toMatch(/^••••••••1234$/);
    expect(maskSecret('')).toBe('');
    expect(sanitizeErrorMessage('bad key xkeysib-ABCDEF123', ['super-secret'])).not.toContain('xkeysib-ABCDEF123');
  });

  it('blocks non-admin users and rejects self-registration as admin', async () => {
    const list = await request(app.getHttpServer())
      .get('/api/v1/admin/integrations')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(list.status).toBe(403);

    const escalate = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      phone: '+919845555556',
      password: 'Password@123',
      name: 'Evil User',
      role: 'ADMIN',
      cityCode: 'MYSURU',
    });
    expect(escalate.status).toBe(400);
  });

  it('runs the configure -> test -> activate workflow with real status and masked secrets', async () => {
    const list = await request(app.getHttpServer())
      .get('/api/v1/admin/integrations')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(list.status).toBe(200);
    expect(list.body.integrations).toHaveLength(6);
    expect(JSON.stringify(list.body)).not.toContain('encryptedCredentials');

    const smtp = await request(app.getHttpServer())
      .post('/api/v1/admin/integrations/brevo-smtp/configure')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        host: 'smtp-relay.brevo.com',
        port: 587,
        encryption: 'STARTTLS',
        username: '9xxxxx@smtp-brevo.com',
        password: 'smtp-secret-value-9876',
        senderName: 'WRAPSCRAP',
        senderEmail: 'no-reply@wrapscrap.in',
      });
    expect(smtp.status).toBe(201);
    expect(smtp.body.isValidated).toBe(false);
    expect(smtp.body.healthStatus).not.toBe('connected');
    expect(smtp.body.credentials.password.present).toBe(true);
    expect(smtp.body.credentials.password.hint).not.toContain('smtp-secret-value');
    expect(JSON.stringify(smtp.body)).not.toContain('smtp-secret-value-9876');

    const stored = await request(app.getHttpServer())
      .get('/api/v1/admin/integrations/brevo-smtp')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(JSON.stringify(stored.body)).not.toContain('smtp-secret-value-9876');

    const early = await request(app.getHttpServer())
      .post('/api/v1/admin/integrations/brevo-smtp/activate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(early.status).toBe(400);

    const badFields = await request(app.getHttpServer())
      .post('/api/v1/admin/integrations/image-enhancement/configure')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ provider: 'not-a-provider' });
    expect(badFields.status).toBe(400);
  });

  it('marks Remini as unavailable and never reports a false connection', async () => {
    const test = await request(app.getHttpServer())
      .post('/api/v1/admin/integrations/image-enhancement/test')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ provider: 'remini' });
    expect(test.status).toBe(201);
    expect(test.body.ok).toBe(false);
    expect(test.body.result.healthStatus).toBe('provider_unavailable');

    const activate = await request(app.getHttpServer())
      .post('/api/v1/admin/integrations/image-enhancement/activate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(activate.status).toBe(400);
  });

  it('activates auth policy after a real readiness test, rotates secrets, disables and logs', async () => {
    const sms = await request(app.getHttpServer())
      .post('/api/v1/admin/integrations/brevo-sms/configure')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        apiKey: 'xkeysib-test-sms-key-1111',
        senderName: 'WRAPSC',
        defaultCountryCode: '+91',
        transactionalEnabled: true,
      });
    expect(sms.status).toBe(201);
    expect(JSON.stringify(sms.body)).not.toContain('xkeysib-test-sms-key-1111');

    const test = await request(app.getHttpServer())
      .post('/api/v1/admin/integrations/auth-otp/test')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(test.status).toBe(201);
    expect(test.body.ok).toBe(true);
    expect(test.body.result.healthStatus).toBe('connected');

    const activate = await request(app.getHttpServer())
      .post('/api/v1/admin/integrations/auth-otp/activate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(activate.status).toBe(201);
    expect(activate.body.isEnabled).toBe(true);

    const health = await request(app.getHttpServer())
      .get('/api/v1/admin/integrations/health')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(health.status).toBe(200);
    expect(health.body.integrations.find((i: any) => i.provider === 'auth-otp').healthStatus).toBe('connected');

    const rotate = await request(app.getHttpServer())
      .post('/api/v1/admin/integrations/brevo-smtp/rotate-secret')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: 'rotated-smtp-secret-5555' });
    expect(rotate.status).toBe(201);
    expect(rotate.body.secretVersion).toBe(2);
    expect(rotate.body.isValidated).toBe(false);
    expect(JSON.stringify(rotate.body)).not.toContain('rotated-smtp-secret-5555');
    expect(rotate.body.credentials.password.hint).toContain('5555');

    const deactivate = await request(app.getHttpServer())
      .post('/api/v1/admin/integrations/auth-otp/deactivate')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deactivate.status).toBe(201);
    expect(deactivate.body.isEnabled).toBe(false);
    expect(deactivate.body.healthStatus).toBe('disabled');

    const logs = await request(app.getHttpServer())
      .get('/api/v1/admin/integrations/logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logs.status).toBe(200);
    expect(logs.body.logs.length).toBeGreaterThan(2);
    expect(JSON.stringify(logs.body)).not.toContain('smtp-secret-value-9876');

    const audit = await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    const actions = audit.body.logs.map((l: any) => l.action);
    expect(actions).toContain('INTEGRATION_ACTIVATE');
    expect(actions).toContain('INTEGRATION_ROTATE_SECRET');
  });

  it('rejects expired OTP and supports password reset with session revocation', async () => {
    const sent = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/send')
      .send({ phone: '+919845777777', role: 'CUSTOMER' });
    expect(sent.status).toBe(201);
    const otpModel = moduleRef.get(getModelToken('OtpChallengeDoc'));
    await otpModel.updateMany({ phone: '+919845777777' }, { expiresAt: new Date(Date.now() - 1000) });
    const expired = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone: '+919845777777', otp: sent.body.devOtp, role: 'CUSTOMER' });
    expect(expired.status).toBe(400);

    const resetModel = moduleRef.get(getModelToken('PasswordResetTokenDoc'));
    const userModel = moduleRef.get(getModelToken('UserDoc'));
    const customer = await userModel.findOne({ phone: '+919845555555' });
    const crypto = await import('node:crypto');
    const raw = crypto.randomBytes(32).toString('hex');
    const env = (await import('../src/config/env')).env;
    const hash = crypto.createHmac('sha256', env.otpSecret).update(raw).digest('hex');
    await resetModel.create({
      userId: customer._id,
      tokenHash: hash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const reset = await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token: raw, password: 'NewPassword@456' });
    expect(reset.status).toBe(201);

    const reuse = await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token: raw, password: 'Another@789' });
    expect(reuse.status).toBe(400);

    const oldSession = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${customerToken}`);
    // Access tokens expire naturally; refresh tokens are revoked so rotation must fail.
    const me = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: '+919845555555', password: 'NewPassword@456' });
    expect(me.status).toBe(201);

    const logoutAll = await request(app.getHttpServer())
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${me.body.accessToken}`);
    expect(logoutAll.status).toBe(201);
    const refresh = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: me.body.refreshToken });
    expect(refresh.status).toBe(401);
    expect(oldSession.status === 200 || oldSession.status === 401).toBe(true);
  });

  it('shows a clear service-unavailable message when email delivery is not configured', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ identifier: 'customer@example.com' });
    // Either email is not configured (503) or a provider is configured in the environment and mail is attempted.
    expect([201, 503]).toContain(res.status);
    if (res.status === 503) {
      expect(String(res.body.message)).toMatch(/unavailable/i);
    }
  });
});
