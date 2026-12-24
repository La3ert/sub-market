import { InvoiceStatus } from '@prisma/client';
import { InvoiceStateInterface } from './invoice-state.interface.js';
import { ConflictException } from '@nestjs/common';

export class CanceledInvoiceState implements InvoiceStateInterface {
  readonly status = InvoiceStatus.CANCELED;

  assertPayable(): void {
    throw new ConflictException('Canceled invoice cannot be modified');
  }

  pay(): InvoiceStatus {
    throw new ConflictException('Canceled invoice cannot be modified');
  }

  fail(): InvoiceStatus {
    throw new ConflictException('Canceled invoice cannot be modified');
  }

  cancel(): InvoiceStatus {
    throw new ConflictException('Canceled invoice cannot be modified');
  }
}
