import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  ValidateNested,
} from 'class-validator';

export class PaymentSessionItemDto {
  @IsString()
  name!: string;

  @IsNumber()
  @IsPositive()
  price!: number;

  @IsNumber()
  @IsPositive()
  quantity!: number;
}

export class PaymentSesionDto {
  @IsString()
  orderId!: string;

  @IsString()
  currency!: string;

  // Nuevo: Stripe precarga el correo del cliente en el checkout
  @IsOptional()
  @IsEmail()
  customerEmail?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PaymentSessionItemDto)
  items!: PaymentSessionItemDto[];
}
