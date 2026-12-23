import { Module } from '@nestjs/common';
import { PlansModule } from './plans/plans.module.js';
import { CustomersModule } from './customers/customers.module.js';

@Module({
  imports: [PlansModule, CustomersModule],
})
export class MerchantModule {}
