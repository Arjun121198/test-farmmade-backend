import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CreateFacilityDto {
  @ApiProperty({ example: 'Main Processing Center' })
  @IsString()
  @IsNotEmpty()
  name: string;
}
