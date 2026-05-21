import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class ListInwardLogsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by farm ObjectId' })
  @IsOptional()
  @IsMongoId()
  farmId?: string;

  @ApiPropertyOptional({ description: 'Filter by egg type (e.g. white_egg, brown_egg)' })
  @IsOptional()
  @IsString()
  eggType?: string;
}
