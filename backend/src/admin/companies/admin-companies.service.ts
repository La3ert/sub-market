import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma.service.js';
import { CompanyStatus, Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { TemporaryPasswordService } from './temporary-password.service.js';
import { CompanyApprovedEvent } from '../events/company-approved.event.js';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class AdminCompaniesService {
  constructor(
    private prisma: PrismaService,
    private tempPasswordService: TemporaryPasswordService,
    private eventEmitter: EventEmitter2,
  ) {}

  async getCompaniesList(status?: CompanyStatus) {
    const companies = await this.prisma.company.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        websiteUrl: true,
        contactFirstName: true,
        contactLastName: true,
        contactEmail: true,
        status: true,
        createdAt: true,
      },
    });

    return {
      status: 'success',
      companies,
    };
  }

  async approveCompany(id: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (company.status !== CompanyStatus.PENDING) {
      throw new ConflictException('Company is not pending approval');
    }

    const contactEmail = company.contactEmail.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email: contactEmail },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const rawPassword = this.tempPasswordService.generate();
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const updateResult = await tx.company.updateMany({
          where: {
            id: id,
            status: CompanyStatus.PENDING,
          },
          data: {
            status: CompanyStatus.APPROVED,
          },
        });

        if (updateResult.count !== 1) {
          throw new ConflictException('Company is no longer pending approval');
        }

        const newUser = await tx.user.create({
          data: {
            email: contactEmail,
            name: `${company.contactFirstName} ${company.contactLastName}`.trim(),
            password: hashedPassword,
            role: Role.MERCHANT_ADMIN,
            requiresPasswordChange: true,
            companyId: id,
          },
        });

        return newUser;
      });

      this.eventEmitter.emit(
        'company.approved',
        new CompanyApprovedEvent(
          company.id,
          company.name,
          contactEmail,
          result.id,
          rawPassword,
        ),
      );

      return {
        status: 'success',
        message: 'Company approved and merchant account created',
        company: { id: company.id },
        user: {
          id: result.id,
          email: result.email,
          role: result.role,
          requiresPasswordChange: result.requiresPasswordChange,
        },
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'User with this email was created concurrently',
        );
      }
      throw error;
    }
  }

  async rejectCompany(id: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (company.status !== CompanyStatus.PENDING) {
      throw new ConflictException('Company is not pending approval');
    }

    const updateResult = await this.prisma.company.updateMany({
      where: { id, status: CompanyStatus.PENDING },
      data: { status: CompanyStatus.REJECTED },
    });

    if (updateResult.count !== 1) {
      throw new ConflictException('Company is no longer pending approval');
    }

    return {
      status: 'success',
      message: 'Company application rejected',
      company: { id: company.id },
    };
  }
}
