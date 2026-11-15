import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';

@Injectable()
export class TemporaryPasswordService {
  generate(): string {
    return randomBytes(12).toString('base64url');
  }
}
