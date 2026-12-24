import { InvoiceStateInterface } from './invoice-state.interface.js';
import { InvoiceStatus } from '@prisma/client';

export class PendingInvoiceState implements InvoiceStateInterface {
  readonly status = InvoiceStatus.PENDING;

  assertPayable() {}

  pay(): InvoiceStatus {
    return InvoiceStatus.PAID;
  }

  fail(): InvoiceStatus {
    return InvoiceStatus.FAILED;
  }

  cancel(): InvoiceStatus {
    return InvoiceStatus.CANCELED;
  }
}
