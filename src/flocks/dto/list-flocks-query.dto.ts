import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { FlockStatus } from '../../common/enums/flock-status.enum.js';

export class ListFlocksQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: FlockStatus })
  @IsOptional()
  @IsEnum(FlockStatus)
  status?: FlockStatus;
}
