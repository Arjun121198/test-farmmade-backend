import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CreateInwardAccountDto {
  @ApiProperty({
    example: '60d5f484f1a2c8b1f8e4e1a1',
    description: 'Facility ID to assign this Inward account under',
  })
  @IsString()
  @IsNotEmpty()
  facilityId: string;
}
