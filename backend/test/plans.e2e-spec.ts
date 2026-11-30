import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { CompanyStatus, PlanInterval, Prisma, Role } from '@prisma/client';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma.service.js';

describe('Merchant Plans (e2e)', () => {
  let app: INestApplication;
  let api: ReturnType<typeof request>;
  let prisma: PrismaService;
  const tag = `${Date.now()}-${randomUUID().slice(0, 8)}`;
  const password = 'MerchantPass123!';

  const adminAEmail = `admin-a-${tag}@test.com`;
  const managerAEmail = `manager-a-${tag}@test.com`;
  const adminBEmail = `admin-b-${tag}@test.com`;
  const customerEmail = `customer-${tag}@test.com`;
  const orphanMerchantEmail = `orphan-merchant-${tag}@test.com`;

  let companyAId: string;
  let companyBId: string;
  let adminAToken: string;
  let managerAToken: string;
  let adminBToken: string;
  let activePlanAId: string;
  let archivedPlanAId: string;
  let planBId: string;
  let customerToken: string;
  let orphanMerchantToken: string;

  const newPlanDto = {
    name: 'Pro Plan',
    price: 29.99,
    currency: 'USD',
    interval: PlanInterval.MONTHLY,
    features: ['Unlimited access', 'Priority support'],
  };

  const updatePlanDto = {
    name: 'Ultimate Plan',
    price: 99.99,
  };

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    api = request(app.getHttpServer());

    prisma = app.get(PrismaService);

    const companyA = await prisma.company.create({
      data: {
        name: `Company A ${tag}`,
        contactFirstName: 'Alice',
        contactLastName: 'Admin',
        contactEmail: `company-a-${tag}@test.com`,
        status: CompanyStatus.APPROVED,
      },
    });
    companyAId = companyA.id;

    const companyB = await prisma.company.create({
      data: {
        name: `Company B ${tag}`,
        contactFirstName: 'Bob',
        contactLastName: 'Admin',
        contactEmail: `company-b-${tag}@test.com`,
        status: CompanyStatus.APPROVED,
      },
    });
    companyBId = companyB.id;

    const passwordHash = await bcrypt.hash(password, 4);

    await prisma.user.createMany({
      data: [
        {
          email: adminAEmail,
          password: passwordHash,
          name: 'Alice Admin',
          role: Role.MERCHANT_ADMIN,
          companyId: companyAId,
        },
        {
          email: managerAEmail,
          password: passwordHash,
          name: 'Mark Manager',
          role: Role.MERCHANT_MANAGER,
          companyId: companyAId,
        },
        {
          email: adminBEmail,
          password: passwordHash,
          name: 'Bob Admin',
          role: Role.MERCHANT_ADMIN,
          companyId: companyBId,
        },
        {
          email: customerEmail,
          password: passwordHash,
          name: 'Charlie Customer',
          role: Role.CUSTOMER,
          companyId: null,
        },
        {
          email: orphanMerchantEmail,
          password: passwordHash,
          name: 'Orphan Merchant',
          role: Role.MERCHANT_ADMIN,
          companyId: null,
        },
      ],
    });

    const login = (email: string) =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(201);

    const [resAdminA, resManagerA, resAdminB, resCustomer, resOrphan] =
      await Promise.all([
        login(adminAEmail),
        login(managerAEmail),
        login(adminBEmail),
        login(customerEmail),
        login(orphanMerchantEmail),
      ]);

    adminAToken = resAdminA.body.token;
    managerAToken = resManagerA.body.token;
    adminBToken = resAdminB.body.token;
    customerToken = resCustomer.body.token;
    orphanMerchantToken = resOrphan.body.token;

    const activePlanA = await prisma.plan.create({
      data: {
        companyId: companyAId,
        name: 'Active Plan A',
        price: new Prisma.Decimal('19.99'),
        interval: PlanInterval.MONTHLY,
        features: ['Feature 1'],
      },
    });
    activePlanAId = activePlanA.id;

    const archivedPlanA = await prisma.plan.create({
      data: {
        companyId: companyAId,
        name: 'Archived Plan A',
        price: new Prisma.Decimal('9.99'),
        interval: PlanInterval.YEARLY,
        archivedAt: new Date(),
      },
    });
    archivedPlanAId = archivedPlanA.id;

    const planB = await prisma.plan.create({
      data: {
        companyId: companyBId,
        name: 'Plan B',
        price: new Prisma.Decimal('49.99'),
        interval: PlanInterval.MONTHLY,
      },
    });
    planBId = planB.id;
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.user.deleteMany({
          where: {
            email: {
              in: [
                adminAEmail,
                managerAEmail,
                adminBEmail,
                customerEmail,
                orphanMerchantEmail,
              ],
            },
          },
        });

        const companyIds = [companyAId, companyBId].filter((id): id is string =>
          Boolean(id),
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

  // Authorizations and guards

  it('should return 401 when no token is provided', () => {
    return api.get('/merchant/plans').expect(401);
  });

  it('should return 403 for a user with CUSTOMER role', () => {
    return api
      .get('/merchant/plans')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);
  });

  it('should return 403 for a merchant without a company', () => {
    return api
      .get('/merchant/plans')
      .set('Authorization', `Bearer ${orphanMerchantToken}`)
      .expect(403);
  });

  // Create plan

  it('should create a plan as company A admin, bind it to company A in DB, and return numeric price (201)', async () => {
    const res = await api
      .post('/merchant/plans')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send(newPlanDto)
      .expect(201);

    const created = await prisma.plan.findUnique({
      where: { id: res.body.plan.id },
    });

    expect(created?.companyId).toBe(companyAId);

    expect(res.body).toEqual({
      status: 'success',
      message: 'Plan created successfully',
      plan: expect.objectContaining({
        price: expect.any(Number),
      }),
    });
  });

  it('should return 403 when MERCHANT_MANAGER tries to create a plan', () => {
    return api
      .post('/merchant/plans')
      .set('Authorization', `Bearer ${managerAToken}`)
      .send(newPlanDto)
      .expect(403);
  });

  it('should return 400 on invalid name, price, interval, currency, or features', async () => {
    const res1 = await api
      .post('/merchant/plans')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        ...newPlanDto,
        name: '',
      })
      .expect(400);

    const res2 = await api
      .post('/merchant/plans')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        ...newPlanDto,
        price: -50,
      })
      .expect(400);

    const res3 = await api
      .post('/merchant/plans')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        ...newPlanDto,
        currency: 'US',
      })
      .expect(400);

    const res4 = await api
      .post('/merchant/plans')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        ...newPlanDto,
        interval: 'WEEKLY',
      })
      .expect(400);

    const res5 = await api
      .post('/merchant/plans')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        ...newPlanDto,
        features: 'not-an-array',
      })
      .expect(400);
  });

  it('return 400 when companyId is passed in request body', () => {
    return api
      .post('/merchant/plans')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        ...newPlanDto,
        companyId: companyBId,
      })
      .expect(400);
  });

  // Get plans list

  it('return only active company A plans for MERCHANT_MANAGER by default (200)', async () => {
    const res = await api
      .get('/merchant/plans')
      .set('Authorization', `Bearer ${managerAToken}`)
      .expect(200);

    const planIds = res.body.plans.map((plan: { id: string }) => plan.id);

    expect(planIds).toContain(activePlanAId);
    expect(planIds).not.toContain(planBId);
    expect(planIds).not.toContain(archivedPlanAId);
  });

  it('should include archived plans when includeArchived=true query is passed', async () => {
    const res = await api
      .get('/merchant/plans')
      .set('Authorization', `Bearer ${managerAToken}`)
      .query({ includeArchived: true })
      .expect(200);

    const planIds = res.body.plans.map((plan: { id: string }) => plan.id);

    expect(planIds).toContain(activePlanAId);
    expect(planIds).toContain(archivedPlanAId);
  });

  // Get plan by ID

  it('should return own company plan by id (200)', () => {
    return api
      .get(`/merchant/plans/${activePlanAId}`)
      .set('Authorization', `Bearer ${managerAToken}`)
      .expect(200);
  });

  it('should return 404 when requesting a plan from company B', () => {
    return api
      .get(`/merchant/plans/${planBId}`)
      .set('Authorization', `Bearer ${managerAToken}`)
      .expect(404);
  });

  it('should return 400 when plan id is not a valid UUID', () => {
    return api
      .get(`/merchant/plans/not-a-uuid`)
      .set('Authorization', `Bearer ${managerAToken}`)
      .expect(400);
  });

  // Update Plan

  it('should update own plan as MERCHANT_ADMIN (200)', async () => {
    const res = await api
      .patch(`/merchant/plans/${activePlanAId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send(updatePlanDto)
      .expect(200);

    expect(res.body.plan.name).toEqual(updatePlanDto.name);
  });

  it('should return 403 when MERCHANT_MANAGER tries to update a plan', () => {
    return api
      .patch(`/merchant/plans/${activePlanAId}`)
      .set('Authorization', `Bearer ${managerAToken}`)
      .expect(403);
  });

  it('should return 404 when trying to update a plan from another company', () => {
    return api
      .patch(`/merchant/plans/${planBId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(404);
  });

  it('should return 409 when trying to update an archived plan', () => {
    return api
      .patch(`/merchant/plans/${archivedPlanAId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(409);
  });

  // Archive plan

  it('should archive own plan as MERCHANT_ADMIN and set archivedAt in DB (200)', async () => {
    await api
      .patch(`/merchant/plans/${activePlanAId}/archive`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);

    const archivedPlan = await prisma.plan.findFirst({
      where: {
        id: activePlanAId,
      },
      select: {
        archivedAt: true,
      },
    });

    expect(archivedPlan).toEqual({
      archivedAt: expect.any(Date),
    });
  });

  it('should return 409 when trying to archive an already archived plan', () => {
    return api
      .patch(`/merchant/plans/${activePlanAId}/archive`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(409);
  });

  it('should return 404 when trying to archive a plan from another company', () => {
    return api
      .patch(`/merchant/plans/${planBId}/archive`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(404);
  });

  it('should return 400 when plan id is not a valid UUID on archive', () => {
    return api
      .patch(`/merchant/plans/not-a-uuid/archive`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(400);
  });
});
