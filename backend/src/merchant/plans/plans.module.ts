import { Module } from '@nestjs/common';
import { PrismaService } from '../../prisma.service.js';
import { PlansController } from './plans.controller.js';
import { PlansService } from './plans.service.js';
import { AuthModule } from '../../auth/auth.module.js';
import { CompanyContextGuard } from '../guards/company-context.guard.js';

@Module({
  imports: [AuthModule],
  controllers: [PlansController],
  providers: [PrismaService, PlansService, CompanyContextGuard],
})
export class PlansModule {}
