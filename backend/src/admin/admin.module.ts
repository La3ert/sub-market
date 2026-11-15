import { Module } from '@nestjs/common';
import { AdminCompaniesController } from './companies/admin-companies.controller.js';
import { AdminCompaniesService } from './companies/admin-companies.service.js';
import { PrismaService } from '../prisma.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { TemporaryPasswordService } from './companies/temporary-password.service.js';
import { CompanyApprovedListener } from './listeners/company-approved.listener.js';

@Module({
  imports: [AuthModule],
  controllers: [AdminCompaniesController],
  providers: [
    AdminCompaniesService,
    PrismaService,
    TemporaryPasswordService,
    CompanyApprovedListener,
  ],
})
export class AdminModule {}
