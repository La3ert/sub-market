import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { InvoicePaidEvent } from '../events/invoice-paid.event.js';
import { InvoiceFailedEvent } from '../events/invoice-failed.event.js';

@Injectable()
export class BillingEventsListener {
  private readonly logger = new Logger(BillingEventsListener.name);

  constructor(private readonly configService: ConfigService) {}

  @OnEvent('invoice.paid')
  handleInvoicePaidEvent(event: InvoicePaidEvent) {
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';

    if (isProd) {
      // TODO: Send payment receipt email via Nodemailer (Task 20)
      this.logger.log(
        `Invoice ${event.invoiceId} paid (${event.amount} ${event.currency}) for subscription ${event.subscriptionId} (customer ${event.customerId}).`,
      );
      return;
    }

    this.logger.debug(
      `[DEV ONLY] Invoice paid: ${event.invoiceId} | Subscription: ${event.subscriptionId} (Company: ${event.companyId}) | Customer: ${event.customerId} | Amount: ${event.amount} ${event.currency} | Paid at: ${event.paidAt.toISOString()}`,
    );
  }

  @OnEvent('invoice.failed')
  handleInvoiceFailedEvent(event: InvoiceFailedEvent) {
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';

    if (isProd) {
      // TODO: Send payment failed notification email via Nodemailer (Task 20)
      this.logger.warn(
        `Invoice ${event.invoiceId} payment failed (${event.amount} ${event.currency}) for subscription ${event.subscriptionId} (customer ${event.customerId}).`,
      );
      return;
    }

    this.logger.debug(
      `[DEV ONLY] Invoice failed: ${event.invoiceId} | Subscription: ${event.subscriptionId} (Company: ${event.companyId}) | Customer: ${event.customerId} | Amount: ${event.amount} ${event.currency}`,
    );
  }
}
