import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Role } from '../../common/enums/role.enum.js';

export class CreateUserDto {
  @ApiProperty({
    enum: [Role.INWARD, Role.GRADE_IN, Role.GRADE_OUT, Role.PACKING],
    example: Role.INWARD,
    description: 'Operational role to assign',
  })
  @IsEnum(Role)
  role: Role;

  @ApiProperty({
    example: '60d5f484f1a2c8b1f8e4e1a1',
    description: 'Facility ID to assign this role under',
  })
  @IsString()
  @IsNotEmpty()
  facilityId: string;
}
