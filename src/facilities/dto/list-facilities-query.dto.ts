import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class ListFacilitiesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by active status (true/false)' })
  @IsOptional()
  @IsBoolean()
  @Transform(({ obj, key }) => {
    const raw = obj?.[key];
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return raw;
  })
  isActive?: boolean;
}
