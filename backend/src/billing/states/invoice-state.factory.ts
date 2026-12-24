import { Injectable } from '@nestjs/common';
import { InvoiceStatus } from '@prisma/client';
import { InvoiceStateInterface } from './invoice-state.interface.js';
import { PendingInvoiceState } from './pending-invoice.state.js';
import { PaidInvoiceState } from './paid-invoice.state.js';
import { CanceledInvoiceState } from './canceled-invoice.state.js';
import { FailedInvoiceState } from './failed-invoice.state.js';

@Injectable()
export class InvoiceStateFactory {
  getState(status: InvoiceStatus): InvoiceStateInterface {
    switch (status) {
      case InvoiceStatus.PENDING:
        return new PendingInvoiceState();
      case InvoiceStatus.PAID:
        return new PaidInvoiceState();
      case InvoiceStatus.CANCELED:
        return new CanceledInvoiceState();
      case InvoiceStatus.FAILED:
        return new FailedInvoiceState();
      default:
        throw new Error(`Unsupported invoice status: ${String(status)}`);
    }
  }
}
