import { IsOptional, IsString, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { ActivityAction } from '../schemas/activity-log.schema.js';

export class FilterActivityLogDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by userId (actor)' })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({ description: 'Filter by module (e.g. facilities, auth)' })
  @IsOptional()
  @IsString()
  module?: string;

  @ApiPropertyOptional({ enum: ActivityAction, description: 'Filter by action type' })
  @IsOptional()
  @IsEnum(ActivityAction)
  action?: ActivityAction;

  @ApiPropertyOptional({ description: 'Filter by affected entity ID' })
  @IsOptional()
  @IsString()
  entityId?: string;

  @ApiPropertyOptional({ description: 'Filter by user role' })
  @IsOptional()
  @IsString()
  userRole?: string;
}
