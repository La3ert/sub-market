import { InvoiceStatus } from '@prisma/client';
import { InvoiceStateInterface } from './invoice-state.interface.js';
import { ConflictException } from '@nestjs/common';

export class FailedInvoiceState implements InvoiceStateInterface {
  readonly status = InvoiceStatus.FAILED;

  assertPayable(): void {
    throw new ConflictException(
      'Failed invoice cannot transition to another status',
    );
  }

  pay(): InvoiceStatus {
    throw new ConflictException(
      'Failed invoice cannot transition to another status',
    );
  }

  fail(): InvoiceStatus {
    throw new ConflictException(
      'Failed invoice cannot transition to another status',
    );
  }

  cancel(): InvoiceStatus {
    throw new ConflictException(
      'Failed invoice cannot transition to another status',
    );
  }
}
