export class InvoicePaidEvent {
  constructor(
    public readonly invoiceId: string,
    public readonly subscriptionId: string,
    public readonly companyId: string,
    public readonly customerId: string,
    public readonly amount: number,
    public readonly currency: string,
    public readonly paidAt: Date,
  ) {}
}
