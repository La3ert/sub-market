import {
  closeE2eContext,
  createE2eContext,
  createTestTag,
  E2eContext,
  hashTestPassword,
  loginAs,
} from './helpers/e2e-app.helper.js';
import { expect, it } from 'vitest';
import { CompanyStatus, Role } from '@prisma/client';

function choosePrefix(i: number): string {
  if (i === 3 || i === 16 || i === 5) {
    return 'vip-search';
  } else {
    return 'page-search';
  }
}

describe('Merchant Customers (e2e)', () => {
  let ctx: E2eContext;

  const tag = createTestTag();

  const password = 'SuperDuperPassword123';

  const adminAEmail = `admin-a-${tag}@test.com`;
  const managerAEmail = `manager-a-${tag}@test.com`;
  const adminBEmail = `admin-b-${tag}@test.com`;
  const customerEmail = `customer-${tag}@test.com`;
  const orphanMerchantEmail = `orphan-merchant-${tag}@test.com`;

  let companyAId: string;
  let companyBId: string;

  let customerAId: string;
  let customerBId: string;

  let adminAToken: string;
  let managerAToken: string;
  let adminBToken: string;
  let customerToken: string;
  let orphanMerchantToken: string;

  const createCustomerByAdminDto = {
    email: `  Alice.Customer-${tag}@Test.COM  `,
    firstName: '  Alice  ',
    lastName: '  Customer  ',
    phone: '  +1 555 0101  ',
  };

  const createCustomerByManagerDto = {
    email: `manager-created-${tag}@test.com`,
    firstName: 'Bob',
    lastName: 'Client',
  };

  const duplicateCustomerDifferentCaseDto = {
    email: `ALICE.CUSTOMER-${tag}@TEST.COM`,
    firstName: 'Alice',
    lastName: 'Duplicate',
  };

  const invalidEmailCustomerDto = {
    email: 'not-an-email',
    firstName: 'Invalid',
    lastName: 'Email',
  };

  const blankNameCustomerDto = {
    email: `blank-name-${tag}@test.com`,
    firstName: '   ',
    lastName: '   ',
  };

  const nonStringFieldCustomerDto = {
    email: 12345,
    firstName: 67890,
    lastName: 'Client',
  };

  const customerWithCompanyIdDto = {
    email: `with-company-${tag}@test.com`,
    firstName: 'Blocked',
    lastName: 'Field',
    companyId: '00000000-0000-0000-0000-000000000000',
  };

  const listCustomersPage2Query = {
    page: 2,
    limit: 10,
  };

  const invalidPageListCustomersQuery = {
    page: 0,
    limit: 10,
  };

  const invalidLimitListCustomersQuery = {
    page: 1,
    limit: 101,
  };

  beforeAll(async () => {
    ctx = await createE2eContext();

    const companyA = await ctx.prisma.company.create({
      data: {
        name: `Company A ${tag}`,
        contactFirstName: 'Alice',
        contactLastName: 'Admin',
        contactEmail: `company-a-${tag}@test.com`,
        status: CompanyStatus.APPROVED,
      },
    });
    companyAId = companyA.id;

    const customersA = Array.from({ length: 25 }, (_, i) => ({
      email: `${choosePrefix(i + 1)}-${String(i + 1).padStart(2, '0')}-${tag}@test.com`,
      firstName: `Page${String(i + 1)}`,
      lastName: `Name${String(i + 1)}`,
      companyId: companyAId,
    }));

    const companyB = await ctx.prisma.company.create({
      data: {
        name: `Company B ${tag}`,
        contactFirstName: 'Bob',
        contactLastName: 'Admin',
        contactEmail: `company-b-${tag}@test.com`,
        status: CompanyStatus.APPROVED,
      },
    });
    companyBId = companyB.id;

    const customersB = [
      {
        email: `vip-search-b-${tag}@test.com`,
        firstName: `Vip`,
        lastName: `CompanyB`,
        companyId: companyBId,
      },
      {
        email: `page-search-b-${tag}@test.com`,
        firstName: `Page`,
        lastName: `CompanyB`,
        companyId: companyBId,
      },
    ];

    const passwordHash = await hashTestPassword(password);

    await ctx.prisma.user.createMany({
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

    await ctx.prisma.customer.createMany({
      data: customersA,
    });

    const customerA = await ctx.prisma.customer.findFirst({
      where: {
        companyId: companyAId,
      },
      select: {
        id: true,
      },
    });

    if (!customerA?.id) {
      throw new Error('Customer A Id not found!');
    }

    customerAId = customerA.id;

    await ctx.prisma.customer.createMany({
      data: customersB,
    });

    const customerB = await ctx.prisma.customer.findFirst({
      where: {
        companyId: companyBId,
      },
      select: {
        id: true,
      },
    });

    if (!customerB?.id) {
      throw new Error('Customer B Id not found!');
    }

    customerBId = customerB.id;

    [
      adminAToken,
      managerAToken,
      adminBToken,
      customerToken,
      orphanMerchantToken,
    ] = await Promise.all([
      loginAs(ctx.api, adminAEmail, password),
      loginAs(ctx.api, managerAEmail, password),
      loginAs(ctx.api, adminBEmail, password),
      loginAs(ctx.api, customerEmail, password),
      loginAs(ctx.api, orphanMerchantEmail, password),
    ]);
  });

  // Authorizations and guards

  it('should return 401 when no token is provided', () => {
    return ctx.api.get('/merchant/customers').expect(401);
  });

  it('should return 403 for a user with CUSTOMER role', () => {
    return ctx.api
      .get('/merchant/customers')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);
  });

  it('should return 403 for a merchant without a company', () => {
    return ctx.api
      .get('/merchant/customers')
      .set('Authorization', `Bearer ${orphanMerchantToken}`)
      .expect(403);
  });

  // Create customer

  it('should create a customer as company A admin, normalize fields, bind to company A in DB, and hide companyId (201)', async () => {
    const res = await ctx.api
      .post('/merchant/customers')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send(createCustomerByAdminDto)
      .expect(201);

    const created = await ctx.prisma.customer.findUnique({
      where: { id: res.body.data.id },
    });

    expect(created?.companyId).toBe(companyAId);

    expect(res.body).toEqual({
      data: expect.objectContaining({
        email: `alice.customer-${tag}@test.com`,
        firstName: 'Alice',
        lastName: 'Customer',
        phone: '+1 555 0101',
      }),
      message: 'Customer created successfully',
      status: 'success',
    });

    expect(res.body.data).not.toHaveProperty('companyId');
  });

  it('should create a customer as company A manager without optional phone (201)', async () => {
    const res = await ctx.api
      .post('/merchant/customers')
      .set('Authorization', `Bearer ${managerAToken}`)
      .send(createCustomerByManagerDto)
      .expect(201);

    expect(res.body.data.phone).toBeNull();
  });

  it('should return 409 when creating a duplicate email in the same company regardless of case', async () => {
    await ctx.api
      .post('/merchant/customers')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send(duplicateCustomerDifferentCaseDto)
      .expect(409);
  });

  it('should allow creating a customer with the same email in company B (201)', async () => {
    await ctx.api
      .post('/merchant/customers')
      .set('Authorization', `Bearer ${adminBToken}`)
      .send(createCustomerByAdminDto)
      .expect(201);
  });

  it('should return 400 on invalid email, blank names, or non-string fields', async () => {
    await ctx.api
      .post('/merchant/customers')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send(invalidEmailCustomerDto)
      .expect(400);

    await ctx.api
      .post('/merchant/customers')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send(blankNameCustomerDto)
      .expect(400);

    await ctx.api
      .post('/merchant/customers')
      .set('Authorization', `Bearer ${adminAToken}`)
      .send(nonStringFieldCustomerDto)
      .expect(400);
  });

  it('should return 400 when companyId is passed in request body', async () => {
    return ctx.api
      .post('/merchant/customers')
      .set('Authorization', `Bearer ${adminBToken}`)
      .send({
        ...customerWithCompanyIdDto,
        companyId: companyAId,
      })
      .expect(400);
  });

  // Get customers list

  it('should return paginated list of only company A customers by default for MERCHANT_MANAGER (200)', async () => {
    const res = await ctx.api
      .get('/merchant/customers')
      .set('Authorization', `Bearer ${managerAToken}`)
      .expect(200);

    expect(res.body.data).toHaveLength(20);

    expect(res.body.meta).toEqual({
      page: 1,
      limit: 20,
      total: 27,
      totalPages: 2,
    });

    const customersEmail = res.body.data.map(
      (customer: { email: string }) => customer.email,
    );

    expect(customersEmail).not.toContain(`vip-search-b-${tag}@test.com`);
  });

  it('should return the requested page and limit with accurate meta (200)', async () => {
    const res = await ctx.api
      .get('/merchant/customers')
      .set('Authorization', `Bearer ${adminAToken}`)
      .query(listCustomersPage2Query)
      .expect(200);

    expect(res.body.data).toHaveLength(10);

    expect(res.body.meta).toEqual({
      page: 2,
      limit: 10,
      total: 27,
      totalPages: 3,
    });
  });

  it('should filter company A customers by case-insensitive email search without leaking company B (200)', async () => {
    const res = await ctx.api
      .get('/merchant/customers?search=VIP-SEARCH')
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);

    const customersEmail = res.body.data.map(
      (customer: { email: string }) => customer.email,
    );

    expect(res.body.meta.total).toEqual(3);

    expect(customersEmail).not.toContain(`vip-search-b-${tag}@test.com`);

    expect(customersEmail).toContain(`vip-search-03-${tag}@test.com`);
  });

  it('should return 400 on invalid page or limit query parameters', async () => {
    await ctx.api
      .get('/merchant/customers')
      .set('Authorization', `Bearer ${adminAToken}`)
      .query(invalidPageListCustomersQuery)
      .expect(400);

    await ctx.api
      .get('/merchant/customers')
      .set('Authorization', `Bearer ${adminAToken}`)
      .query(invalidLimitListCustomersQuery)
      .expect(400);
  });

  // Get customer by ID

  it('should return own company customer by id without companyId (200)', async () => {
    const res = await ctx.api
      .get(`/merchant/customers/${customerAId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);

    expect(res.body.data).not.toHaveProperty('companyId');

    expect(res.body.data.id).toBe(customerAId);
  });

  it('should return 404 when requesting a customer from another company', async () => {
    await ctx.api
      .get(`/merchant/customers/${customerBId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(404);
  });

  it('should return 400 when customer id is not a valid UUID', async () => {
    await ctx.api
      .get(`/merchant/customers/not-a-uuid`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(400);
  });

  afterAll(async () => {
    await closeE2eContext(ctx, {
      userEmails: [
        adminAEmail,
        managerAEmail,
        adminBEmail,
        customerEmail,
        orphanMerchantEmail,
      ],
      companyIds: [companyAId, companyBId],
    });
  });
});
