import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { AuthGuard } from '../../auth/guards/auth.guard.js';
import { CompanyContextGuard } from '../guards/company-context.guard.js';
import { Role } from '@prisma/client';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { ListPlansQueryDto } from '../dto/list-plans-query.dto.js';
import { PlansService } from './plans.service.js';
import { CurrentCompanyId } from '../decorators/current-company-id.decorator.js';
import { CreatePlanDto } from '../dto/create-plan.dto.js';
import { UpdatePlanDto } from '../dto/update-plan.dto.js';

@UseGuards(AuthGuard, RolesGuard, CompanyContextGuard)
@Roles(Role.MERCHANT_ADMIN, Role.MERCHANT_MANAGER)
@Controller('merchant/plans')
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Get()
  async getPlansList(
    @CurrentCompanyId() companyId: string,
    @Query() query: ListPlansQueryDto,
  ) {
    return this.plansService.getPlansList(companyId, query.includeArchived);
  }

  @Get(':id')
  async getPlan(
    @CurrentCompanyId() companyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.plansService.getPlan(companyId, id);
  }

  @Post()
  @Roles(Role.MERCHANT_ADMIN)
  async createPlan(
    @CurrentCompanyId() companyId: string,
    @Body() dto: CreatePlanDto,
  ) {
    return this.plansService.createPlan(companyId, dto);
  }

  @Patch(':id')
  @Roles(Role.MERCHANT_ADMIN)
  async updatePlan(
    @CurrentCompanyId() companyId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePlanDto,
  ) {
    return this.plansService.updatePlan(companyId, id, dto);
  }

  @Patch(':id/archive')
  @Roles(Role.MERCHANT_ADMIN)
  async archivePlan(
    @CurrentCompanyId() companyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.plansService.archivePlan(companyId, id);
  }
}
