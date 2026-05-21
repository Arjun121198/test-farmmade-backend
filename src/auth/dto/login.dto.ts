import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'FM-SA-001', description: 'Unique User ID (e.g., FM-FAC-001, FM-INW-F001-001)' })
  @IsString()
  userId: string;

  @ApiProperty({ example: 'Admin@12345678' })
  @IsString()
  @MinLength(6)
  password: string;
}
