import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../../auth/guards/auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { CompanyContextGuard } from '../guards/company-context.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { Role } from '@prisma/client';
import { CurrentCompanyId } from '../decorators/current-company-id.decorator.js';
import { CreateCustomerDto } from '../dto/create-customer.dto.js';
import { CustomersService } from './customers.service.js';
import { ListCustomersQueryDto } from '../dto/list-customers-query.dto.js';

@UseGuards(AuthGuard, RolesGuard, CompanyContextGuard)
@Roles(Role.MERCHANT_ADMIN, Role.MERCHANT_MANAGER)
@Controller('merchant/customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post()
  async createCustomer(
    @CurrentCompanyId() companyId: string,
    @Body() dto: CreateCustomerDto,
  ) {
    return this.customersService.createCustomer(companyId, dto);
  }

  @Get()
  async getCustomersList(
    @CurrentCompanyId() companyId: string,
    @Query() query: ListCustomersQueryDto,
  ) {
    return this.customersService.getCustomersList(companyId, query);
  }

  @Get(':id')
  async getCustomer(
    @CurrentCompanyId() companyId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.customersService.getCustomer(companyId, id);
  }
}
