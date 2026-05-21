import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { FlockStatus } from '../../common/enums/flock-status.enum';

export class CreateFlockDto {
  @ApiProperty({ example: 'Flock A' })
  @IsString()
  @IsNotEmpty()
  flockName: string;

  @ApiPropertyOptional({ enum: FlockStatus, example: FlockStatus.ACTIVE })
  @IsOptional()
  @IsEnum(FlockStatus)
  status?: FlockStatus;
}
