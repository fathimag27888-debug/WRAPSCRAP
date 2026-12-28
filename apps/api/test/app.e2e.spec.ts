import * as crypto from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PaymentsService } from '../src/modules/payments-wallet/payments-wallet.module';

describe('WRAPSCRAP Enterprise Ecosystem E2E Lifecycle', () => {
  let app: INestApplication;
  let mongod: MongoMemoryServer;
  let moduleRef: any;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();

    moduleRef = await Test.createTestingModule({
      imports: [MongooseModule.forRoot(uri), AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  }, 60_000);

  afterAll(async () => {
    await app.close();
    if (mongod) await mongod.stop();
  });

  it('executes full Customer -> Collector -> Wallet -> Inventory -> Recycler -> Admin workflow', async () => {
    // 1. Health & Serviceability
    const health = await request(app.getHttpServer()).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const svc = await request(app.getHttpServer()).get('/api/v1/waste/serviceability?pincode=570017');
    expect(svc.status).toBe(200);
    expect(svc.body.serviceable).toBe(true);

    // 2. Seed a material via Admin + verify RBAC blocks Customer from Admin
    const adminOtp = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/send')
      .send({ phone: '+919900000001', role: 'ADMIN' });
    expect(adminOtp.status).toBe(201);
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone: '+919900000001', otp: adminOtp.body.devOtp, role: 'ADMIN' });
    const adminToken = adminLogin.body.accessToken;

    // Seed material directly through the NestJS Mongoose model
    const { getModelToken } = await import('@nestjs/mongoose');
    const wasteMaterialModel = moduleRef.get(getModelToken('WasteMaterialDoc'));
    const mat = await wasteMaterialModel.create({
      slug: 'copper-test',
      name: 'Copper Wire',
      categoryGroup: 'METALS',
      grade: 'GRADE_A',
      unit: 'KG',
      ratePerUnitInr: 430,
      disposalFeePerUnitInr: 0,
      minQty: 1,
      co2FactorKg: 6.5,
      description: 'Copper scrap',
      isActive: true,
    });

    // 3. Customer registers & logs in
    const custReg = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      phone: '+919845111111',
      password: 'Password@123',
      name: 'Test Household',
      role: 'CUSTOMER',
      cityCode: 'MYSURU',
    });
    expect(custReg.status).toBe(201);
    const customerToken = custReg.body.accessToken;

    // Security check: Customer cannot access Admin overview
    const forbiddenAdmin = await request(app.getHttpServer())
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbiddenAdmin.status).toBe(403);

    // 4. Collector registers, onboards, Admin approves, Collector goes online
    const collReg = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      phone: '+919845222222',
      password: 'Password@123',
      name: 'Test Collector',
      role: 'COLLECTOR',
      cityCode: 'MYSURU',
    });
    const collectorToken = collReg.body.accessToken;

    const onboardColl = await request(app.getHttpServer())
      .post('/api/v1/collectors/onboard')
      .set('Authorization', `Bearer ${collectorToken}`)
      .send({
        name: 'Test Collector',
        cityCode: 'MYSURU',
        serviceZone: 'VIJAYANAGAR',
        vehicleType: 'E_RICKSHAW',
        vehicleNumber: 'KA-09-EV-9999',
        idDocType: 'AADHAAR',
        idDocLast4: '1234',
      });
    expect(onboardColl.status).toBe(201);
    const collectorProfileId = onboardColl.body.profile._id;

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/collectors/${collectorProfileId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED' });

    await request(app.getHttpServer())
      .post('/api/v1/collectors/location')
      .set('Authorization', `Bearer ${collectorToken}`)
      .send({ lat: 12.32, lng: 76.62, isOnline: true });

    // 5. Customer creates booking -> auto-dispatched to approved online collector
    const bookingRes = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        cityCode: 'MYSURU',
        pickupType: 'SCHEDULED',
        addressLine: '12, Vijayanagar, Mysuru',
        pincode: '570017',
        lat: 12.3228,
        lng: 76.6184,
        items: [{ materialId: mat.id, estimatedQty: 5 }],
      });
    expect(bookingRes.status).toBe(201);
    expect(bookingRes.body.booking.status).toBe('ASSIGNED');
    const bookingId = bookingRes.body.booking._id;

    // 6. Collector accepts -> EN_ROUTE -> ARRIVED -> INSPECTING -> submits authoritative valuation
    await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/accept`)
      .set('Authorization', `Bearer ${collectorToken}`);
    await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${collectorToken}`)
      .send({ status: 'EN_ROUTE' });
    await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${collectorToken}`)
      .send({ status: 'ARRIVED' });
    await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/status`)
      .set('Authorization', `Bearer ${collectorToken}`)
      .send({ status: 'INSPECTING' });

    const valRes = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/valuation`)
      .set('Authorization', `Bearer ${collectorToken}`)
      .send({
        items: [{ materialId: mat.id, grade: 'GRADE_A', actualQty: 6 }],
        verificationPhotos: [],
      });
    expect(valRes.status).toBe(201);
    expect(valRes.body.booking.actualValueInr).toBe(2580); // 6 * 430

    // 7. Customer approves valuation -> Wallet credited & InventoryBatch created
    const approveRes = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/approve`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ decision: 'APPROVE' });
    expect(approveRes.status).toBe(201);
    expect(approveRes.body.booking.status).toBe('COMPLETED');

    const walletRes = await request(app.getHttpServer())
      .get('/api/v1/wallet')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(walletRes.body.wallet.withdrawableBalanceInr).toBe(2580);

    // 8. Recycler registers, gets approved, browses inventory, places atomic Purchase Order
    const recReg = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      phone: '+919845333333',
      password: 'Password@123',
      name: 'Test Recycler',
      role: 'RECYCLER',
      cityCode: 'MYSURU',
    });
    const recyclerToken = recReg.body.accessToken;

    const recOnboard = await request(app.getHttpServer())
      .post('/api/v1/recyclers/onboard')
      .set('Authorization', `Bearer ${recyclerToken}`)
      .send({
        businessName: 'Mysuru Green Metals',
        contactPerson: 'Suresh',
        address: 'Hebbal, Mysuru',
        cityCode: 'MYSURU',
        registrationNumber: 'REG-101',
        preferredCategories: ['METALS'],
        monthlyCapacityKg: 10000,
      });
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/recyclers/${recOnboard.body.profile._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED' });

    const invRes = await request(app.getHttpServer())
      .get('/api/v1/inventory')
      .set('Authorization', `Bearer ${recyclerToken}`);
    expect(invRes.body.batches.length).toBe(1);
    const batchId = invRes.body.batches[0]._id;

    const poRes = await request(app.getHttpServer())
      .post('/api/v1/marketplace/purchase-orders')
      .set('Authorization', `Bearer ${recyclerToken}`)
      .send({ batchId, weightKg: 6 });
    expect(poRes.status).toBe(201);
    expect(poRes.body.batch.status).toBe('SOLD');

    // Prevent overselling on second request
    const oversell = await request(app.getHttpServer())
      .post('/api/v1/marketplace/purchase-orders')
      .set('Authorization', `Bearer ${recyclerToken}`)
      .send({ batchId, weightKg: 1 });
    expect(oversell.status).toBe(400);

    // 9. Razorpay HMAC verification & Admin audit logs
    const paymentsService = app.get(PaymentsService);
    const secret = process.env.RAZORPAY_KEY_SECRET || 'wrapscrap-dev-razorpay-secret';
    const sig = crypto
      .createHmac('sha256', secret)
      .update('order_1|pay_1')
      .digest('hex');
    expect(await paymentsService.verifyPaymentSignature('order_1', 'pay_1', sig)).toBe(true);

    const audit = await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(audit.status).toBe(200);
    expect(audit.body.logs.length).toBeGreaterThanOrEqual(2);
  });
});
