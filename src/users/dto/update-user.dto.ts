import { IsOptional, IsEmail } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'user@facility.com', description: 'User email address' })
  @IsOptional()
  @IsEmail()
  email?: string;
}
