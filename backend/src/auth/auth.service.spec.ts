import { Test } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthService } from './auth.service.js';
import { PrismaService } from '../prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';

describe('AuthService', async () => {
  let service: AuthService;

  const mockPrismaService = {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: JwtService,
          useValue: {},
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  const hashedOldPassword = await bcrypt.hash('oldPassword123', 10);

  const dto = {
    oldPassword: 'oldPassword123',
    newPassword: 'newPassword123',
  };

  const badRequestDto = {
    oldPassword: 'badPassword',
    newPassword: 'newPassword123',
  };

  const conflictDto = {
    oldPassword: 'hashedPassword',
    newPassword: 'hashedPassword',
  };

  it('should throw UnauthorizedException', async () => {
    mockPrismaService.user.findUnique.mockResolvedValue(null);

    await expect(service.changePassword('test-id', dto)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should throw ConflictException', async () => {
    mockPrismaService.user.findUnique.mockResolvedValue({
      id: 'test-id',
      password: 'hashedPassword',
    });

    await expect(
      service.changePassword('test-id', conflictDto),
    ).rejects.toThrow(ConflictException);
  });

  it('should throw BadRequestException', async () => {
    mockPrismaService.user.findUnique.mockResolvedValue({
      id: 'test-id',
      password: hashedOldPassword,
    });

    await expect(
      service.changePassword('test-id', badRequestDto),
    ).rejects.toThrow(BadRequestException);
  });

  it('should return success message', async () => {
    mockPrismaService.user.findUnique.mockResolvedValue({
      id: 'test-id',
      password: hashedOldPassword,
    });

    await expect(service.changePassword('test-id', dto)).resolves.toEqual({
      message: 'Password changed successfully',
      status: 'success',
    });

    expect(mockPrismaService.user.update).toHaveBeenCalledWith({
      where: { id: 'test-id' },
      data: {
        password: expect.any(String),
        requiresPasswordChange: false,
      },
    });
  });
});
