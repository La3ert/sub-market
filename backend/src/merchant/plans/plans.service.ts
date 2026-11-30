import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma.service.js';
import { UpdatePlanDto } from '../dto/update-plan.dto.js';
import { CreatePlanDto } from '../dto/create-plan.dto.js';
import { Prisma } from '@prisma/client';

@Injectable()
export class PlansService {
  constructor(private prisma: PrismaService) {}

  async getPlansList(companyId: string, includeArchived?: boolean) {
    const plans = await this.prisma.plan.findMany({
      where: {
        companyId,
        archivedAt: includeArchived ? undefined : null,
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        name: true,
        price: true,
        currency: true,
        interval: true,
        features: true,
        createdAt: true,
        archivedAt: true,
      },
    });

    const formattedPlans = plans.map((plan) => this.formatPlan(plan));

    return {
      status: 'success',
      plans: formattedPlans,
    };
  }

  async getPlan(companyId: string, id: string) {
    const plan = await this.prisma.plan.findFirst({
      where: {
        id,
        companyId,
      },
    });

    if (!plan) {
      throw new NotFoundException('No plan found');
    }

    const formattedPlan = this.formatPlan(plan);

    return {
      status: 'success',
      plan: formattedPlan,
    };
  }

  async createPlan(companyId: string, dto: CreatePlanDto) {
    const createdPlan = await this.prisma.plan.create({
      data: {
        companyId,
        name: dto.name,
        price: dto.price,
        currency: dto.currency,
        interval: dto.interval,
        features: dto.features,
      },
    });

    const formattedPlan = this.formatPlan(createdPlan);

    return {
      status: 'success',
      message: 'Plan created successfully',
      plan: formattedPlan,
    };
  }

  async updatePlan(companyId: string, id: string, dto: UpdatePlanDto) {
    const plan = await this.prisma.plan.findFirst({
      where: {
        companyId,
        id,
      },
      select: {
        id: true,
        archivedAt: true,
      },
    });

    if (!plan) {
      throw new NotFoundException('No plan found');
    }

    if (plan.archivedAt) {
      throw new ConflictException('Plan archived');
    }

    const updatedPlan = await this.prisma.plan.update({
      where: {
        id,
      },
      data: {
        name: dto.name,
        price: dto.price,
        currency: dto.currency,
        interval: dto.interval,
        features: dto.features,
      },
    });

    const formattedPlan = this.formatPlan(updatedPlan);

    return {
      status: 'success',
      message: 'Plan updated successfully',
      plan: formattedPlan,
    };
  }

  async archivePlan(companyId: string, id: string) {
    const plan = await this.prisma.plan.findFirst({
      where: {
        companyId,
        id,
      },
      select: {
        archivedAt: true,
      },
    });

    if (!plan) {
      throw new NotFoundException('No plan found');
    }

    if (plan.archivedAt) {
      throw new ConflictException('Plan archived');
    }

    const archivedPlan = await this.prisma.plan.update({
      where: {
        id,
      },
      data: {
        archivedAt: new Date(),
      },
    });

    const formattedPlan = this.formatPlan(archivedPlan);

    return {
      status: 'success',
      message: 'Plan archived successfully',
      plan: formattedPlan,
    };
  }

  private formatPlan<T extends { price: Prisma.Decimal }>(plan: T) {
    return {
      ...plan,
      price: plan.price.toNumber(),
    };
  }
}
