import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsISO4217CurrencyCode,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Min,
} from 'class-validator';
import { PlanInterval } from '@prisma/client';
import { Type } from 'class-transformer';

export class CreatePlanDto {
  @IsString()
  @Length(2, 80)
  name: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price: number;

  @IsOptional()
  @IsISO4217CurrencyCode()
  currency?: string;

  @IsEnum(PlanInterval)
  interval: PlanInterval;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  features?: string[];
}
