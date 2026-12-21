import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Role, CompanyStatus } from '@prisma/client';
import { TemporaryPasswordService } from '../src/admin/companies/temporary-password.service.js';
import {
  closeE2eContext,
  createE2eContext,
  createTestTag,
  E2eContext,
  hashTestPassword,
  loginAs,
} from './helpers/e2e-app.helper.js';

describe('Company Moderation & Forced Password Change (e2e)', () => {
  let ctx: E2eContext;
  const fixedTempPassword = 'TempPassword123!';
  let adminToken: string;
  let customerToken: string;
  let companyApproveId: string;
  let companyRejectId: string;
  let merchantToken: string;
  const tag = createTestTag();
  const customerEmail = `customer-${tag}@test.com`;
  const companyApproveEmail = `approve-${tag}@test.com`;
  const companyRejectEmail = `reject-${tag}@test.com`;

  beforeAll(async () => {
    ctx = await createE2eContext({
      configureBuilder: (b) =>
        b
          .overrideProvider(TemporaryPasswordService)
          .useValue({ generate: () => fixedTempPassword }),
    });

    const hashedPassword = await hashTestPassword('CustomerPass123!');

    await ctx.prisma.user.create({
      data: {
        email: customerEmail,
        password: hashedPassword,
        name: 'Test Customer',
        role: Role.CUSTOMER,
      },
    });

    if (process.env.ADMIN_PASSWORD && process.env.ADMIN_EMAIL) {
      adminToken = await loginAs(
        ctx.api,
        process.env.ADMIN_EMAIL,
        process.env.ADMIN_PASSWORD,
      );
    } else {
      throw new Error(`Admin email or password not found!`);
    }

    customerToken = await loginAs(ctx.api, customerEmail, 'CustomerPass123!');

    const companyToApprove = await ctx.prisma.company.create({
      data: {
        name: `Approve Corp ${tag}`,
        contactFirstName: 'Alice',
        contactLastName: 'Smith',
        contactEmail: companyApproveEmail,
      },
    });
    companyApproveId = companyToApprove.id;

    const companyToReject = await ctx.prisma.company.create({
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
    return ctx.api.get('/admin/companies').expect(401);
  });

  it('should return 403 when accessing admin companies as a customer', () => {
    return ctx.api
      .get('/admin/companies')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);
  });

  it('should allow super admin to fetch all companies', () => {
    return ctx.api
      .get('/admin/companies')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('should filter companies by status=PENDING', async () => {
    const res = await ctx.api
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
    const res = await ctx.api
      .patch(`/admin/companies/${companyApproveId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.user.requiresPasswordChange).toBeTruthy();
    expect(res.body.user).not.toHaveProperty('password');
    expect(res.body).not.toHaveProperty('temporaryPassword');

    const updatedCompany = await ctx.prisma.company.findUnique({
      where: { id: companyApproveId },
    });
    expect(updatedCompany?.status).toBe(CompanyStatus.APPROVED);
  });

  it('should return 409 when trying to approve an already approved company', () => {
    return ctx.api
      .patch(`/admin/companies/${companyApproveId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);
  });

  it('should return 404 when approving a non-existent company', () => {
    return ctx.api
      .patch('/admin/companies/00000000-0000-0000-0000-000000000000/approve')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('should return 400 when approving with an invalid UUID', () => {
    return ctx.api
      .patch('/admin/companies/not-a-uuid/approve')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
  });

  it('should login merchant with temporary password and require password change', async () => {
    const res = await ctx.api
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
    return ctx.api
      .post('/auth/change-password')
      .set('Authorization', `Bearer ${merchantToken}`)
      .send({
        oldPassword: 'NonCorrectPassword',
        newPassword: 'NewPassword',
      })
      .expect(400);
  });

  it('should change merchant password and reset requiresPasswordChange flag', async () => {
    await ctx.api
      .post('/auth/change-password')
      .set('Authorization', `Bearer ${merchantToken}`)
      .send({
        oldPassword: fixedTempPassword,
        newPassword: 'NewStrongPass123!',
      })
      .expect(201);

    const merchant = await ctx.prisma.user.findUnique({
      where: { email: companyApproveEmail },
    });
    expect(merchant?.requiresPasswordChange).toBeFalsy();
  });

  it('should return 401 when logging in with the old temporary password', () => {
    return ctx.api
      .post('/auth/login')
      .send({
        email: companyApproveEmail,
        password: fixedTempPassword,
      })
      .expect(401);
  });

  it('should login merchant with the new password and have requiresPasswordChange=false', async () => {
    const res = await ctx.api
      .post('/auth/login')
      .send({
        email: companyApproveEmail,
        password: 'NewStrongPass123!',
      })
      .expect(201);

    expect(res.body.user.requiresPasswordChange).toBeFalsy();
  });

  it('should reject pending company without creating a merchant user', async () => {
    await ctx.api
      .patch(`/admin/companies/${companyRejectId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const rejectedCompany = await ctx.prisma.company.findUnique({
      where: { id: companyRejectId },
    });
    expect(rejectedCompany?.status).toBe(CompanyStatus.REJECTED);

    const merchant = await ctx.prisma.user.findUnique({
      where: { email: companyRejectEmail },
    });
    expect(merchant).toBeNull();
  });

  afterAll(async () => {
    await closeE2eContext(ctx, {
      userEmails: [customerEmail, companyApproveEmail, companyRejectEmail],
      companyIds: [companyApproveId, companyRejectId],
    });
  });
});
