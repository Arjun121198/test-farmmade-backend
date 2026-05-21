import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CreateGradeOutAccountDto {
  @ApiProperty({
    example: '60d5f484f1a2c8b1f8e4e1a1',
    description: 'Facility ID to assign this Grade Out account under',
  })
  @IsString()
  @IsNotEmpty()
  facilityId: string;
}
