import { IsString, IsNotEmpty, IsNumber, IsPositive, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateProductMasterDto {
  @ApiProperty({ example: '6-Egg Tray (White)', description: 'Unique product name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  productName: string;

  @ApiProperty({ example: 6, description: 'Number of eggs per pack/tray' })
  @IsNumber()
  @IsPositive()
  eggCount: number;

  @ApiProperty({ example: 10, description: 'Number of packs per case' })
  @IsNumber()
  @IsPositive()
  case: number;

  @ApiProperty({ example: 'Tray', description: 'Product category (e.g. Tray, Box, Carton)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category: string;

  @ApiProperty({ example: 'White Egg', description: 'Sub-category (e.g. White Egg, Brown Egg)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  subCategory: string;
}
