import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsMongoId, IsNotEmpty, IsNumber, IsString, Min } from 'class-validator';

export class CreateGradeInLogDto {
  @ApiProperty()
  @IsMongoId()
  @IsNotEmpty()
  inwardLogId: string;

  @ApiProperty()
  @IsDateString()
  date: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  ungradedEggCount: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  handlingEgg: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  gradeBy: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  inChargeStaff: string;
}
