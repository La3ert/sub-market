import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module.js';
import { PrismaService } from '../../prisma.service.js';
import { CompanyContextGuard } from '../guards/company-context.guard.js';
import { CustomersController } from './customers.controller.js';
import { CustomersService } from './customers.service.js';

@Module({
  imports: [AuthModule],
  controllers: [CustomersController],
  providers: [PrismaService, CustomersService, CompanyContextGuard],
  exports: [CustomersService],
})
export class CustomersModule {}
