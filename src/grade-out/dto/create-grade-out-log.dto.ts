import {
  IsDateString,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsString,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateGradeOutLogDto {
  @ApiProperty()
  @IsMongoId()
  @IsNotEmpty()
  gradeInLogId: string;

  @ApiProperty()
  @IsDateString()
  date: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  inChargeStaff: string;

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

  @ApiProperty({ description: 'Eggs explicitly rejected/damaged in this entry' })
  @IsNumber()
  @Min(0)
  rejectionEggs: number;
}
