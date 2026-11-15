import { IsEnum, IsOptional } from 'class-validator';
import { CompanyStatus } from '@prisma/client';

export class ListCompaniesDto {
  @IsOptional()
  @IsEnum(CompanyStatus)
  status?: CompanyStatus;
}
