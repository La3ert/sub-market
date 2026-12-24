export class InvoiceFailedEvent {
  constructor(
    public readonly invoiceId: string,
    public readonly subscriptionId: string,
    public readonly companyId: string,
    public readonly customerId: string,
    public readonly amount: number,
    public readonly currency: string,
  ) {}
}
