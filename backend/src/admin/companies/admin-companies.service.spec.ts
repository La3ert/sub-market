import { AdminCompaniesService } from './admin-companies.service.js';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma.service.js';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { TemporaryPasswordService } from './temporary-password.service.js';
import { CompanyStatus } from '@prisma/client';
import { ConflictException, NotFoundException } from '@nestjs/common';

describe('AdminCompaniesService', () => {
  let service: AdminCompaniesService;

  const mockPrisma = {
    company: { findMany: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
    user: { findUnique: vi.fn(), create: vi.fn() },
    $transaction: vi.fn((callback) => callback(mockPrisma)),
  };

  const mockTemporaryPasswordService = {
    generate: vi.fn(),
  };

  const mockEventEmitter2 = {
    emit: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminCompaniesService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: TemporaryPasswordService,
          useValue: mockTemporaryPasswordService,
        },
        { provide: EventEmitter2, useValue: mockEventEmitter2 },
      ],
    }).compile();

    service = moduleRef.get(AdminCompaniesService);
  });

  // getCompaniesList tests

  it('getCompaniesList: should return all companies when status filter is omitted', async () => {
    mockPrisma.company.findMany.mockResolvedValue([]);

    await expect(service.getCompaniesList()).resolves.toEqual({
      companies: [],
      status: 'success',
    });

    expect(mockPrisma.company.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: undefined,
      }),
    );
  });

  it('getCompaniesList: should filter companies by status when status is provided', async () => {
    mockPrisma.company.findMany.mockResolvedValue([]);

    await expect(
      service.getCompaniesList(CompanyStatus.PENDING),
    ).resolves.toEqual({
      companies: [],
      status: 'success',
    });

    expect(mockPrisma.company.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: CompanyStatus.PENDING },
      }),
    );
  });

  // approveCompany tests

  it('approveCompany: should throw NotFoundException when company does not exist', async () => {
    mockPrisma.company.findUnique.mockResolvedValue(null);

    await expect(service.approveCompany('nonexistentId')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('approveCompany: should throw ConflictException when company status is not PENDING', async () => {
    mockPrisma.company.findUnique.mockResolvedValue({
      id: 'existingId',
      status: CompanyStatus.APPROVED,
    });

    await expect(service.approveCompany('existingId')).rejects.toThrow(
      ConflictException,
    );
  });

  it('approveCompany: should throw ConflictException when user with contactEmail already exists', async () => {
    mockPrisma.company.findUnique.mockResolvedValue({
      id: 'existingId',
      status: CompanyStatus.PENDING,
      contactEmail: 'existing@mail.com',
    });

    mockPrisma.user.findUnique.mockResolvedValue({
      email: 'existing@mail.com',
    });

    await expect(service.approveCompany('existingId')).rejects.toThrow(
      ConflictException,
    );
  });

  it('approveCompany: should throw ConflictException when updateResult.count !== 1', async () => {
    mockPrisma.company.findUnique.mockResolvedValue({
      id: 'existingId',
      name: 'CompanyName',
      contactFirstName: 'John',
      contactLastName: 'Doe',
      contactEmail: 'compile@mail.com',
      status: CompanyStatus.PENDING,
    });

    mockPrisma.user.findUnique.mockResolvedValue(null);

    mockTemporaryPasswordService.generate.mockReturnValue('temporaryPassword');

    mockPrisma.user.create.mockResolvedValue({
      id: 'userId',
      email: 'comp@mail.com',
      password: 'TempPass123',
      firstName: 'John',
      lastName: 'Doe',
    });

    mockPrisma.company.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.approveCompany('existingId')).rejects.toThrow(
      ConflictException,
    );
  });

  it('approveCompany: should approve company, create merchant admin without exposing password, and emit event', async () => {
    mockPrisma.company.findUnique.mockResolvedValue({
      id: 'existingId',
      name: 'CompanyName',
      contactFirstName: 'John',
      contactLastName: 'Doe',
      contactEmail: 'compile@mail.com',
      status: CompanyStatus.PENDING,
    });

    mockPrisma.user.findUnique.mockResolvedValue(null);

    mockTemporaryPasswordService.generate.mockReturnValue('temporaryPassword');

    mockPrisma.user.create.mockResolvedValue({
      id: 'userId',
      email: 'comp@mail.com',
      password: 'TempPass123',
      firstName: 'John',
      lastName: 'Doe',
    });

    mockPrisma.company.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.approveCompany('existingId');

    expect(result.status).toBe('success');

    expect(result.user).not.toHaveProperty('password');

    expect(mockEventEmitter2.emit).toHaveBeenCalledWith(
      'company.approved',
      expect.objectContaining({
        temporaryPassword: 'temporaryPassword',
      }),
    );
  });

  // rejectCompany tests

  it('rejectCompany: should throw NotFoundException when company does not exist', async () => {
    mockPrisma.company.findUnique.mockResolvedValue(null);

    await expect(service.rejectCompany('nonexistentId')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejectCompany: should throw ConflictException when company status is not PENDING', async () => {
    mockPrisma.company.findUnique.mockResolvedValue({
      id: 'existingId',
      status: CompanyStatus.APPROVED,
    });

    await expect(service.rejectCompany('existingId')).rejects.toThrow(
      ConflictException,
    );
  });

  it('rejectCompany: should throw ConflictException when updateResult.count !== 1', async () => {
    mockPrisma.company.findUnique.mockResolvedValue({
      id: 'existingId',
      status: CompanyStatus.PENDING,
    });

    mockPrisma.company.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.rejectCompany('existingId')).rejects.toThrow(
      ConflictException,
    );
  });

  it('rejectCompany: should reject company', async () => {
    mockPrisma.company.findUnique.mockResolvedValue({
      id: 'existingId',
      status: CompanyStatus.PENDING,
    });

    mockPrisma.company.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.rejectCompany('existingId');

    expect(result.status).toBe('success');

    expect(mockPrisma.user.create).not.toHaveBeenCalled();

    expect(mockPrisma.company.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'existingId',
          status: CompanyStatus.PENDING,
        },
        data: {
          status: CompanyStatus.REJECTED,
        },
      }),
    );

    expect(mockEventEmitter2.emit).not.toHaveBeenCalled();
  });
});
