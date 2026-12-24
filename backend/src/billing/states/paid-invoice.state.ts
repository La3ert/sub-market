import { InvoiceStateInterface } from './invoice-state.interface.js';
import { ConflictException } from '@nestjs/common';
import { InvoiceStatus } from '@prisma/client';

export class PaidInvoiceState implements InvoiceStateInterface {
  readonly status = InvoiceStatus.PAID;

  assertPayable() {
    throw new ConflictException('Paid invoice cannot be modified');
  }

  pay(): InvoiceStatus {
    throw new ConflictException('Paid invoice cannot be modified');
  }

  fail(): InvoiceStatus {
    throw new ConflictException('Paid invoice cannot be modified');
  }

  cancel(): InvoiceStatus {
    throw new ConflictException('Paid invoice cannot be modified');
  }
}
