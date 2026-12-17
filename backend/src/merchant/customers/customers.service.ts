import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma.service.js';
import { CreateCustomerDto } from '../dto/create-customer.dto.js';
import { Prisma } from '@prisma/client';
import { ListCustomersQueryDto } from '../dto/list-customers-query.dto.js';
import { CustomerProfileInput } from './customer.types.js';

@Injectable()
export class CustomersService {
  private readonly customerSelect = {
    id: true,
    email: true,
    firstName: true,
    lastName: true,
    phone: true,
    createdAt: true,
    updatedAt: true,
  } satisfies Prisma.CustomerSelect;

  constructor(private prisma: PrismaService) {}

  private async createCustomerRecord(
    companyId: string,
    data: CustomerProfileInput,
  ) {
    return this.prisma.customer.create({
      data: {
        companyId,
        email: this.normalizeEmail(data.email),
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        phone: data.phone?.trim() || null,
      },
      select: this.customerSelect,
    });
  }

  async findOrCreateCustomer(companyId: string, data: CustomerProfileInput) {
    const email = this.normalizeEmail(data.email);

    const existing = await this.prisma.customer.findUnique({
      where: { companyId_email: { companyId, email } },
      select: this.customerSelect,
    });
    if (existing) return existing;

    try {
      return await this.createCustomerRecord(companyId, { ...data, email });
    } catch (error) {
      if (!this.isDuplicateEmail(error)) throw error;

      const customer = await this.prisma.customer.findUnique({
        where: { companyId_email: { companyId, email } },
        select: this.customerSelect,
      });
      if (!customer) throw error;
      return customer;
    }
  }

  async createCustomer(companyId: string, dto: CreateCustomerDto) {
    try {
      const customer = await this.createCustomerRecord(companyId, dto);

      return {
        status: 'success',
        message: 'Customer created successfully',
        data: customer,
      };
    } catch (error) {
      if (this.isDuplicateEmail(error)) {
        throw new ConflictException('Customer with this email already exists');
      }
      throw error;
    }
  }

  async getCustomersList(companyId: string, query: ListCustomersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.CustomerWhereInput = { companyId };

    const search = query.search?.trim();

    if (search) {
      where.email = {
        contains: search,
        mode: 'insensitive',
      };
    }

    const [customerList, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        orderBy: {
          createdAt: 'desc',
        },
        select: this.customerSelect,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.customer.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      status: 'success',
      message: 'Customer list retrieved successfully',
      data: customerList,
      meta: { page, limit, total, totalPages },
    };
  }

  async getCustomer(companyId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({
      where: {
        companyId,
        id,
      },
      select: this.customerSelect,
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    return {
      status: 'success',
      message: 'Customer retrieved successfully',
      data: customer,
    };
  }

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }

  private isDuplicateEmail(error: unknown) {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }
}
