import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum';

export class CreateFarmShipmentDto {
  @ApiProperty({ example: '2026-03-23' })
  @IsDateString()
  date: string;

  @ApiProperty({ example: '60d5f484f1a2c8b1f8e4e1a1', description: 'Flock ID (must belong to the logged-in farm)' })
  @IsString()
  @IsNotEmpty()
  flockId: string;

  @ApiProperty({ example: '60d5f484f1a2c8b1f8e4e1a1', description: 'Destination Facility ID' })
  @IsString()
  @IsNotEmpty()
  toFacilityId: string;

  @ApiProperty({ example: 500, description: 'Number of good eggs' })
  @IsNumber()
  @Min(0)
  goodEgg: number;

  @ApiProperty({ example: 100, description: 'Number of table eggs' })
  @IsNumber()
  @Min(0)
  tableEgg: number;

  @ApiProperty({ example: 50, description: 'Number of 2nd table eggs' })
  @IsNumber()
  @Min(0)
  secondTableEgg: number;

  @ApiProperty({ example: 30, description: 'Number of jumbo eggs' })
  @IsNumber()
  @Min(0)
  jumboEgg: number;

  @ApiProperty({ example: 10, description: 'Number of crack eggs' })
  @IsNumber()
  @Min(0)
  crackEgg: number;

  @ApiProperty({ example: 5, description: 'Number of dirty eggs' })
  @IsNumber()
  @Min(0)
  dirtyEgg: number;

  @ApiProperty({ example: 20, description: 'Number of pullet eggs' })
  @IsNumber()
  @Min(0)
  pulletEgg: number;

  @ApiPropertyOptional({ example: 'DC-2026-001' })
  @IsOptional()
  @IsString()
  manualDcNo?: string;

  @ApiPropertyOptional({ example: 'TN-01-AB-1234' })
  @IsOptional()
  @IsString()
  vehicleNo?: string;

  @ApiPropertyOptional({ example: 'Rajesh Kumar' })
  @IsOptional()
  @IsString()
  driverName?: string;

  @ApiPropertyOptional({ example: 'Suresh M' })
  @IsOptional()
  @IsString()
  supervisorName?: string;

  @ApiPropertyOptional({ enum: ShipmentStatus, example: ShipmentStatus.DISPATCHED })
  @IsOptional()
  @IsEnum(ShipmentStatus)
  status?: ShipmentStatus;
}
