import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { EggType } from '../../common/enums/egg-type.enum';

export class CreateFarmDto {
  @ApiProperty({ example: 'Green Valley Farm' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Coimbatore, Tamil Nadu' })
  @IsString()
  @IsNotEmpty()
  location: string;

  @ApiProperty({ enum: EggType, example: EggType.WHITE_EGG, description: 'Type of egg produced by the farm' })
  @IsEnum(EggType)
  @IsNotEmpty()
  eggType: EggType;

  @ApiPropertyOptional({ example: '15 km' })
  @IsOptional()
  @IsString()
  distanceFromStation?: string;

  @ApiPropertyOptional({ example: 'John Doe' })
  @IsOptional()
  @IsString()
  contactPerson?: string;
}

