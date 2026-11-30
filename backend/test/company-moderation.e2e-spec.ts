import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { Role } from '@prisma/client';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma.service.js';
import { TemporaryPasswordService } from '../src/admin/companies/temporary-password.service.js';
import { CompanyStatus } from '@prisma/client';

describe('Company Moderation & Forced Password Change (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const fixedTempPassword = 'TempPassword123!';
  let adminToken: string;
  let customerToken: string;
  let companyApproveId: string;
  let companyRejectId: string;
  let merchantToken: string;
  const tag = `${Date.now()}-${randomUUID().slice(0, 8)}`;
  const customerEmail = `customer-${tag}@test.com`;
  const companyApproveEmail = `approve-${tag}@test.com`;
  const companyRejectEmail = `reject-${tag}@test.com`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(TemporaryPasswordService)
      .useValue({ generate: () => fixedTempPassword })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
    prisma = app.get(PrismaService);

    const hashedPassword = await bcrypt.hash('CustomerPass123!', 4);
    await prisma.user.create({
      data: {
        email: customerEmail,
        password: hashedPassword,
        name: 'Test Customer',
        role: Role.CUSTOMER,
      },
    });

    const adminLoginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      })
      .expect(201);
    adminToken = adminLoginRes.body.token;

    const customerLoginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: customerEmail,
        password: 'CustomerPass123!',
      })
      .expect(201);
    customerToken = customerLoginRes.body.token;

    const companyToApprove = await prisma.company.create({
      data: {
        name: `Approve Corp ${tag}`,
        contactFirstName: 'Alice',
        contactLastName: 'Smith',
        contactEmail: companyApproveEmail,
      },
    });
    companyApproveId = companyToApprove.id;

    const companyToReject = await prisma.company.create({
      data: {
        name: `Reject Corp ${tag}`,
        contactFirstName: 'Bob',
        contactLastName: 'Jones',
        contactEmail: companyRejectEmail,
      },
    });
    companyRejectId = companyToReject.id;
  });

  it('should return 401 when accessing admin companies without a token', () => {
    return request(app.getHttpServer()).get('/admin/companies').expect(401);
  });

  it('should return 403 when accessing admin companies as a customer', () => {
    return request(app.getHttpServer())
      .get('/admin/companies')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);
  });

  it('should allow super admin to fetch all companies', () => {
    return request(app.getHttpServer())
      .get('/admin/companies')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('should filter companies by status=PENDING', async () => {
    const res = await request(app.getHttpServer())
      .get('/admin/companies?status=PENDING')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.companies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: companyApproveId, status: 'PENDING' }),
        expect.objectContaining({ id: companyRejectId, status: 'PENDING' }),
      ]),
    );
  });

  it('should approve pending company and create merchant user without exposing passwords', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/admin/companies/${companyApproveId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.user.requiresPasswordChange).toBeTruthy();
    expect(res.body.user).not.toHaveProperty('password');
    expect(res.body).not.toHaveProperty('temporaryPassword');

    const updatedCompany = await prisma.company.findUnique({
      where: { id: companyApproveId },
    });
    expect(updatedCompany?.status).toBe(CompanyStatus.APPROVED);
  });

  it('should return 409 when trying to approve an already approved company', () => {
    return request(app.getHttpServer())
      .patch(`/admin/companies/${companyApproveId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);
  });

  it('should return 404 when approving a non-existent company', () => {
    return request(app.getHttpServer())
      .patch('/admin/companies/00000000-0000-0000-0000-000000000000/approve')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('should return 400 when approving with an invalid UUID', () => {
    return request(app.getHttpServer())
      .patch('/admin/companies/not-a-uuid/approve')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
  });

  it('should login merchant with temporary password and require password change', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: companyApproveEmail,
        password: fixedTempPassword,
      })
      .expect(201);
    merchantToken = res.body.token;

    expect(res.body.user.requiresPasswordChange).toBeTruthy();
  });

  it('should return 400 when changing password with an incorrect old password', () => {
    return request(app.getHttpServer())
      .post('/auth/change-password')
      .set('Authorization', `Bearer ${merchantToken}`)
      .send({
        oldPassword: 'NonCorrectPassword',
        newPassword: 'NewPassword',
      })
      .expect(400);
  });

  it('should change merchant password and reset requiresPasswordChange flag', async () => {
    await request(app.getHttpServer())
      .post('/auth/change-password')
      .set('Authorization', `Bearer ${merchantToken}`)
      .send({
        oldPassword: fixedTempPassword,
        newPassword: 'NewStrongPass123!',
      })
      .expect(201);

    const merchant = await prisma.user.findUnique({
      where: { email: companyApproveEmail },
    });
    expect(merchant?.requiresPasswordChange).toBeFalsy();
  });

  it('should return 401 when logging in with the old temporary password', () => {
    return request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: companyApproveEmail,
        password: fixedTempPassword,
      })
      .expect(401);
  });

  it('should login merchant with the new password and have requiresPasswordChange=false', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: companyApproveEmail,
        password: 'NewStrongPass123!',
      })
      .expect(201);

    expect(res.body.user.requiresPasswordChange).toBeFalsy();
  });

  it('should reject pending company without creating a merchant user', async () => {
    await request(app.getHttpServer())
      .patch(`/admin/companies/${companyRejectId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const rejectedCompany = await prisma.company.findUnique({
      where: { id: companyRejectId },
    });
    expect(rejectedCompany?.status).toBe(CompanyStatus.REJECTED);

    const merchant = await prisma.user.findUnique({
      where: { email: companyRejectEmail },
    });
    expect(merchant).toBeNull();
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.user.deleteMany({
          where: {
            email: {
              in: [customerEmail, companyApproveEmail, companyRejectEmail],
            },
          },
        });

        const companyIds = [companyApproveId, companyRejectId].filter(
          (id): id is string => Boolean(id),
        );

        if (companyIds.length > 0) {
          await prisma.company.deleteMany({
            where: { id: { in: companyIds } },
          });
        }
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });
});
