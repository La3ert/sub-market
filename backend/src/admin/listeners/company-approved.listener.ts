import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { CompanyApprovedEvent } from '../events/company-approved.event.js';

@Injectable()
export class CompanyApprovedListener {
  private readonly logger = new Logger(CompanyApprovedListener.name);

  constructor(private readonly configService: ConfigService) {}

  @OnEvent('company.approved')
  handleCompanyApprovedEvent(event: CompanyApprovedEvent) {
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';

    if (isProd) {
      // TODO: Send email with temporary password via Nodemailer
      this.logger.log(
        `Company ${event.companyId} approved. Merchant account created for ${event.contactEmail}.`,
      );
      return;
    }

    this.logger.debug(
      `[DEV ONLY] Company: ${event.companyName} (${event.companyId}) | Email: ${event.contactEmail} | Temp password: ${event.temporaryPassword}`,
    );
  }
}
