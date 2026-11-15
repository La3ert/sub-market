export class CompanyApprovedEvent {
  constructor(
    public readonly companyId: string,
    public readonly companyName: string,
    public readonly contactEmail: string,
    public readonly userId: string,
    public readonly temporaryPassword: string,
  ) {}
}
