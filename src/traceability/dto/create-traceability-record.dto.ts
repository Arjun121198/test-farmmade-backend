import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { TraceabilityStatus } from '../schemas/traceability-record.schema.js';

export class TraceabilityStageDto {
  @ApiProperty({ example: 'inward' })
  @IsString()
  @IsNotEmpty()
  stage: string;

  @ApiPropertyOptional({ example: '60d5f484f1a2c8b1f8e4e1a3' })
  @IsOptional()
  @IsString()
  logId?: string;

  @ApiProperty({ example: '2024-01-15T10:00:00Z' })
  @IsString()
  @IsNotEmpty()
  timestamp: string;

  @ApiPropertyOptional({ example: 'FM-INW-F001-001' })
  @IsOptional()
  @IsString()
  performedBy?: string;

  @ApiPropertyOptional({ example: 'Received 500 eggs' })
  @IsOptional()
  @IsString()
  remarks?: string;
}

export class CreateTraceabilityRecordDto {
  @ApiProperty({ example: 'BATCH-2024-001' })
  @IsString()
  @IsNotEmpty()
  batchId: string;

  @ApiPropertyOptional({ example: '60d5f484f1a2c8b1f8e4e1a2' })
  @IsOptional()
  @IsString()
  farmId?: string;

  @ApiPropertyOptional({ example: '60d5f484f1a2c8b1f8e4e1a1' })
  @IsOptional()
  @IsString()
  facilityId?: string;

  @ApiPropertyOptional({ example: '60d5f484f1a2c8b1f8e4e1a5' })
  @IsOptional()
  @IsString()
  customerId?: string;

  @ApiPropertyOptional({ type: [TraceabilityStageDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TraceabilityStageDto)
  stages?: TraceabilityStageDto[];

  @ApiPropertyOptional({ enum: TraceabilityStatus })
  @IsOptional()
  @IsEnum(TraceabilityStatus)
  status?: TraceabilityStatus;

  @ApiPropertyOptional({ example: 500 })
  @IsOptional()
  @IsNumber()
  totalQuantity?: number;
}

export class AddStageDto {
  @ApiProperty({ example: 'grade_in' })
  @IsString()
  @IsNotEmpty()
  stage: string;

  @ApiPropertyOptional({ example: '60d5f484f1a2c8b1f8e4e1a4' })
  @IsOptional()
  @IsString()
  logId?: string;

  @ApiProperty({ example: '2024-01-15T12:00:00Z' })
  @IsString()
  @IsNotEmpty()
  timestamp: string;

  @ApiPropertyOptional({ example: 'FM-GIN-F001-001' })
  @IsOptional()
  @IsString()
  performedBy?: string;

  @ApiPropertyOptional({ example: 'Graded as Grade A' })
  @IsOptional()
  @IsString()
  remarks?: string;
}
