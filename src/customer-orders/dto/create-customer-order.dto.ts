import {
  IsDateString,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCustomerOrderDto {
  @ApiProperty()
  @IsDateString()
  orderDate: string;

  @ApiProperty()
  @IsDateString()
  mfgDate: string;

  @ApiProperty()
  @IsMongoId()
  @IsNotEmpty()
  productId: string;

  @ApiProperty()
  @IsInt()
  @Min(1)
  orderPcs: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  orderCase: number;

  @ApiProperty()
  @IsInt()
  @Min(1)
  orderedEggQuantity: number;
}
