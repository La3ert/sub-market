import { InvoiceStatus } from '@prisma/client';

export interface InvoiceStateInterface {
  readonly status: InvoiceStatus;

  assertPayable(): void;

  pay(): InvoiceStatus;

  fail(): InvoiceStatus;

  cancel(): InvoiceStatus;
}
