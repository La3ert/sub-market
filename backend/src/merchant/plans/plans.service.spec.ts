import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PlansService } from './plans.service.js';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma.service.js';
import { PlanInterval, Prisma } from '@prisma/client';
import { ConflictException, NotFoundException } from '@nestjs/common';

describe(`PlansService`, () => {
  let service: PlansService;

  const mockPrisma = {
    plan: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        PlansService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = moduleRef.get(PlansService);
  });

  const createPlanDto = {
    name: 'Plan Name',
    price: 19.99,
    interval: PlanInterval.MONTHLY,
  };

  const companyId = 'comp-id';

  const mockActivePlan = {
    id: 'plan-1',
    companyId,
    name: 'Basic Plan',
    price: new Prisma.Decimal('19.99'),
    currency: 'USD',
    interval: PlanInterval.MONTHLY,
    features: ['Feature 1', 'Feature 2'],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    archivedAt: null,
  };

  const mockUpdatedPlan = {
    id: 'plan-1',
    companyId,
    name: 'Ultra Plan',
    price: new Prisma.Decimal('99.99'),
    currency: 'USD',
    interval: PlanInterval.MONTHLY,
    features: ['Feature 1', 'Feature 2'],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    archivedAt: null,
  };

  const mockArchivedPlanUpd = {
    id: 'plan-1',
    companyId,
    name: 'Basic Plan',
    price: new Prisma.Decimal('19.99'),
    currency: 'USD',
    interval: PlanInterval.MONTHLY,
    features: ['Feature 1', 'Feature 2'],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    archivedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  const mockUpdatedPlanDto = {
    name: 'Ultra Plan',
    price: 99.99,
    currency: 'USD',
    interval: PlanInterval.MONTHLY,
    features: ['Feature 1', 'Feature 2'],
  };

  const mockArchivedPlan = {
    ...mockActivePlan,
    id: 'plan-2',
    name: 'Legacy Plan',
    price: new Prisma.Decimal('9.99'),
    archivedAt: new Date('2026-02-01T00:00:00.000Z'),
  };

  // createPlan
  it('should create a plan and return price as a number', async () => {
    mockPrisma.plan.create.mockResolvedValue({
      price: new Prisma.Decimal('19.99'),
    });

    await expect(service.createPlan('comp-id', createPlanDto)).resolves.toEqual(
      {
        status: 'success',
        message: 'Plan created successfully',
        plan: expect.objectContaining({
          price: expect.any(Number),
        }),
      },
    );

    expect(mockPrisma.plan.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ companyId: 'comp-id' }),
    });
  });

  // getPlanList

  it('should return only active plans by default with numeric price', async () => {
    mockPrisma.plan.findMany.mockResolvedValue([mockActivePlan]);

    await expect(service.getPlansList(companyId)).resolves.toEqual({
      status: 'success',
      plans: [expect.objectContaining({ price: expect.any(Number) })],
    });

    expect(mockPrisma.plan.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { companyId, archivedAt: null } }),
    );
  });

  it('should include archived plans when includeArchived is true', async () => {
    mockPrisma.plan.findMany.mockResolvedValue([
      mockActivePlan,
      mockArchivedPlan,
    ]);

    await expect(service.getPlansList(companyId, true)).resolves.toEqual({
      status: 'success',
      plans: [
        expect.objectContaining({ price: expect.any(Number) }),
        expect.objectContaining({ price: expect.any(Number) }),
      ],
    });

    expect(mockPrisma.plan.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { companyId, archivedAt: undefined },
      }),
    );
  });

  // getPlan

  it('should return a single plan with numeric price', async () => {
    mockPrisma.plan.findFirst.mockResolvedValue(mockActivePlan);

    await expect(
      service.getPlan(companyId, mockActivePlan.id),
    ).resolves.toEqual({
      status: 'success',
      plan: expect.objectContaining({ price: expect.any(Number) }),
    });
  });

  it('should throw NotFoundException when plan does not exist or belongs to another company', async () => {
    mockPrisma.plan.findFirst.mockResolvedValue(null);

    await expect(service.getPlan(companyId, mockActivePlan.id)).rejects.toThrow(
      NotFoundException,
    );
  });

  // updatePlan

  it('should update an active plan and return numeric price', async () => {
    mockPrisma.plan.findFirst.mockResolvedValue(mockActivePlan);

    mockPrisma.plan.update.mockResolvedValue(mockUpdatedPlan);

    await expect(
      service.updatePlan(companyId, mockActivePlan.id, mockUpdatedPlanDto),
    ).resolves.toEqual({
      status: 'success',
      message: 'Plan updated successfully',
      plan: expect.objectContaining({
        price: expect.any(Number),
        name: mockUpdatedPlanDto.name,
      }),
    });
  });

  it('should throw NotFoundException when plan belongs to another company', async () => {
    mockPrisma.plan.findFirst.mockResolvedValue(null);

    await expect(
      service.updatePlan(
        'another-comp-id',
        mockActivePlan.id,
        mockUpdatedPlanDto,
      ),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrisma.plan.update).not.toHaveBeenCalled();
  });

  it('should throw ConflictException when plan is already archived', async () => {
    mockPrisma.plan.findFirst.mockResolvedValue(mockArchivedPlan);

    await expect(
      service.updatePlan(companyId, mockArchivedPlan.id, mockUpdatedPlanDto),
    ).rejects.toThrow(ConflictException);

    expect(mockPrisma.plan.update).not.toHaveBeenCalled();
  });

  //archivePlan

  it('should archive an active plan and return numeric price', async () => {
    mockPrisma.plan.findFirst.mockResolvedValue(mockActivePlan);

    mockPrisma.plan.update.mockResolvedValue(mockArchivedPlanUpd);

    await expect(
      service.archivePlan(companyId, mockActivePlan.id),
    ).resolves.toEqual({
      status: 'success',
      message: 'Plan archived successfully',
      plan: expect.objectContaining({ price: expect.any(Number) }),
    });

    expect(mockPrisma.plan.update).toHaveBeenCalledWith({
      where: { id: mockArchivedPlanUpd.id },
      data: {
        archivedAt: expect.any(Date),
      },
    });
  });

  it('should throw NotFoundException when plan belongs to another company', async () => {
    mockPrisma.plan.findFirst.mockResolvedValue(null);

    await expect(
      service.archivePlan('another-comp-id', mockActivePlan.id),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrisma.plan.update).not.toHaveBeenCalled();
  });

  it('should throw ConflictException when plan is already archived', async () => {
    mockPrisma.plan.findFirst.mockResolvedValue(mockArchivedPlan);

    await expect(
      service.archivePlan('another-comp-id', mockArchivedPlan.id),
    ).rejects.toThrow(ConflictException);

    expect(mockPrisma.plan.update).not.toHaveBeenCalled();
  });
});
