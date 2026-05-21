import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsMongoId, IsOptional } from 'class-validator';
import { PaginationQueryDto } from './pagination-query.dto.js';

/**
 * Shared list query for the four role-account collections (inward, grade-in,
 * grade-out, packing) — they all have an identical shape: facilityId / code /
 * userId / isActive.
 */
export class ListRoleAccountsQueryDto extends PaginationQueryDto {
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

  @ApiPropertyOptional({ description: 'Filter by facility ObjectId' })
  @IsOptional()
  @IsMongoId()
  facilityId?: string;
}
