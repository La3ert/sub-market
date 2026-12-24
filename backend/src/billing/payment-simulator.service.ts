import { Injectable } from '@nestjs/common';

@Injectable()
export class PaymentSimulatorService {
  processPayment(): boolean {
    return Math.random() < 0.8;
  }
}
