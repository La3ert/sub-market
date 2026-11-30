import {
  Controller,
  Get,
  Patch,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { AdminCompaniesService } from './admin-companies.service.js';
import { AuthGuard } from '../../auth/guards/auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { Role } from '@prisma/client';
import { ListCompaniesDto } from './dto/list-companies.dto.js';

@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.SUPER_ADMIN)
@Controller('admin/companies')
export class AdminCompaniesController {
  constructor(private readonly adminCompaniesService: AdminCompaniesService) {}

  @Get()
  async getCompanies(@Query() query: ListCompaniesDto) {
    return this.adminCompaniesService.getCompaniesList(query.status);
  }

  @Patch(':id/approve')
  async approveCompany(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminCompaniesService.approveCompany(id);
  }

  @Patch(':id/reject')
  async rejectCompany(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminCompaniesService.rejectCompany(id);
  }
}
