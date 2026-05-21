import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsMongoId, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateInwardLogDto {
  @ApiProperty()
  @IsMongoId()
  @IsNotEmpty()
  shipmentId: string;

  @ApiProperty()
  @IsDateString()
  date: string;

  @ApiProperty()
  @IsMongoId()
  @IsNotEmpty()
  farmId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  flockName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  manualDcNo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  vehicleNo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  driverName?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  eggType: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  transitEggs: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  receivedEggs: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  receivedBy: string;
}
