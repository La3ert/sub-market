import { CustomersService } from './customers.service.js';
import { beforeEach, vi, describe, it, expect } from 'vitest';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma.service.js';
import { CreateCustomerDto } from '../dto/create-customer.dto.js';
import { ListCustomersQueryDto } from '../dto/list-customers-query.dto.js';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

describe('CustomersService', () => {
  let service: CustomersService;

  const mockPrisma = {
    customer: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        CustomersService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = moduleRef.get(CustomersService);
  });

  const createCustomerDto: CreateCustomerDto = {
    email: '  Alice@Test.COM  ',
    firstName: '  Alice  ',
    lastName: '  Smith  ',
    phone: '   ',
  };

  const listQueryWithSearch: ListCustomersQueryDto = {
    page: 2,
    limit: 10,
    search: '  alice  ',
  };

  const listQueryBlankSearch: ListCustomersQueryDto = {
    page: 1,
    limit: 20,
    search: '   ',
  };

  const p2002 = new Prisma.PrismaClientKnownRequestError(
    'Unique constraint failed',
    {
      code: 'P2002',
      clientVersion: '5.22.0',
    },
  );

  const mockCustomer = {
    id: 'cust-1',
    email: 'alice@test.com',
    firstName: 'Alice',
    lastName: 'Smith',
    phone: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  // createCustomer

  it('should create a customer bound to companyId, normalize email, trim fields, and convert blank phone to null', async () => {
    mockPrisma.customer.create.mockResolvedValueOnce(mockCustomer);

    await expect(
      service.createCustomer('comp-id', createCustomerDto),
    ).resolves.toEqual({
      status: 'success',
      message: 'Customer created successfully',
      data: mockCustomer,
    });

    expect(mockPrisma.customer.create).toHaveBeenCalledWith({
      data: {
        companyId: 'comp-id',
        email: 'alice@test.com',
        firstName: 'Alice',
        lastName: 'Smith',
        phone: null,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  });

  it('should throw ConflictException when Prisma throws P2002 on concurrent creation', async () => {
    mockPrisma.customer.create.mockRejectedValueOnce(p2002);

    await expect(
      service.createCustomer('comp-id', createCustomerDto),
    ).rejects.toThrow(ConflictException);

    expect(mockPrisma.customer.create).toHaveBeenCalledTimes(1);
  });

  // findOrCreateCustomer

  it('should return an existing customer by normalized email without calling create', async () => {
    mockPrisma.customer.findUnique.mockResolvedValueOnce(mockCustomer);

    await expect(
      service.findOrCreateCustomer('comp-id', createCustomerDto),
    ).resolves.toEqual(mockCustomer);

    expect(mockPrisma.customer.findUnique).toHaveBeenCalledWith({
      where: {
        companyId_email: { companyId: 'comp-id', email: 'alice@test.com' },
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    expect(mockPrisma.customer.create).not.toHaveBeenCalled();
  });

  it('should create and return a new customer when none exists', async () => {
    mockPrisma.customer.findUnique.mockResolvedValueOnce(null);
    mockPrisma.customer.create.mockResolvedValueOnce(mockCustomer);

    await expect(
      service.findOrCreateCustomer('comp-id', createCustomerDto),
    ).resolves.toEqual(mockCustomer);

    expect(mockPrisma.customer.create).toHaveBeenCalledWith({
      data: {
        companyId: 'comp-id',
        email: 'alice@test.com',
        firstName: 'Alice',
        lastName: 'Smith',
        phone: null,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  });

  it('should refetch and return the customer when create fails with P2002', async () => {
    mockPrisma.customer.findUnique.mockResolvedValueOnce(null);
    mockPrisma.customer.create.mockRejectedValueOnce(p2002);
    mockPrisma.customer.findUnique.mockResolvedValueOnce(mockCustomer);

    await expect(
      service.findOrCreateCustomer('comp-id', createCustomerDto),
    ).resolves.toEqual(mockCustomer);
    expect(mockPrisma.customer.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.customer.findUnique).toHaveBeenCalledTimes(2);
  });

  // getCustomersList

  it('should filter by companyId, apply case-insensitive trimmed email search, paginate, and calculate meta', async () => {
    mockPrisma.customer.findMany.mockResolvedValueOnce([mockCustomer]);
    mockPrisma.customer.count.mockResolvedValueOnce(25);

    await expect(
      service.getCustomersList('comp-id', listQueryWithSearch),
    ).resolves.toEqual({
      status: 'success',
      message: 'Customer list retrieved successfully',
      data: [mockCustomer],
      meta: { page: 2, limit: 10, total: 25, totalPages: 3 },
    });

    const expectedWhere = {
      companyId: 'comp-id',
      email: {
        contains: 'alice',
        mode: 'insensitive',
      },
    };

    expect(mockPrisma.customer.findMany).toHaveBeenCalledWith({
      where: expectedWhere,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
      },
      skip: 10,
      take: 10,
    });

    expect(mockPrisma.customer.count).toHaveBeenCalledWith({
      where: expectedWhere,
    });
  });

  it('should ignore email filter when search contains only whitespace', async () => {
    mockPrisma.customer.findMany.mockResolvedValueOnce([mockCustomer]);
    mockPrisma.customer.count.mockResolvedValueOnce(25);

    const expectedWhere = {
      companyId: 'comp-id',
    };

    await expect(
      service.getCustomersList('comp-id', listQueryBlankSearch),
    ).resolves.toEqual({
      status: 'success',
      message: 'Customer list retrieved successfully',
      data: [mockCustomer],
      meta: { page: 1, limit: 20, total: 25, totalPages: 2 },
    });

    expect(mockPrisma.customer.findMany).toHaveBeenCalledWith({
      where: expectedWhere,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
      },
      skip: 0,
      take: 20,
    });

    expect(mockPrisma.customer.count).toHaveBeenCalledWith({
      where: expectedWhere,
    });
  });

  // getCustomer

  it('should return the customer matching both companyId and id', async () => {
    mockPrisma.customer.findFirst.mockResolvedValueOnce(mockCustomer);

    await expect(service.getCustomer('comp-id', 'cust-1')).resolves.toEqual({
      status: 'success',
      message: 'Customer retrieved successfully',
      data: mockCustomer,
    });

    expect(mockPrisma.customer.findFirst).toHaveBeenCalledWith({
      where: {
        companyId: 'comp-id',
        id: 'cust-1',
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  });

  it('should throw NotFoundException when the customer does not exist or belongs to another company', async () => {
    mockPrisma.customer.findFirst.mockResolvedValueOnce(null);

    await expect(service.getCustomer('comp-id2', 'cust-2')).rejects.toThrow(
      NotFoundException,
    );

    expect(mockPrisma.customer.findFirst).toHaveBeenCalledWith({
      where: {
        companyId: 'comp-id2',
        id: 'cust-2',
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  });
});
