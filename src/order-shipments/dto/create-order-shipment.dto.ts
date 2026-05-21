import {
  IsArray,
  IsEnum,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class GradeOutSelectionDto {
  @ApiProperty()
  @IsMongoId()
  gradeOutLogId: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  usedEggs: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  lane1: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  lane2: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  lane3: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  lane4: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  lane5: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  lane6: number;
}

export class CreateOrderShipmentDto {
  @ApiProperty()
  @IsMongoId()
  orderId: string;

  @ApiProperty({ enum: ['draft', 'complete'] })
  @IsEnum(['draft', 'complete'])
  action: 'draft' | 'complete';

  @ApiProperty()
  @IsOptional()
  @IsString()
  conveyorTypeNo?: string;

  @ApiProperty()
  @IsOptional()
  @IsString()
  startTime?: string;

  @ApiProperty()
  @IsOptional()
  @IsString()
  endTime?: string;

  @ApiProperty()
  @IsOptional()
  @IsInt()
  @Min(0)
  manPower?: number;

  @ApiProperty()
  @IsOptional()
  @IsString()
  inChargeStaff?: string;

  @ApiProperty({ type: [GradeOutSelectionDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GradeOutSelectionDto)
  gradeOutSelections: GradeOutSelectionDto[];
}
