import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { EggType } from '../../common/enums/egg-type.enum.js';

export class ListFarmsQueryDto extends PaginationQueryDto {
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

  @ApiPropertyOptional({ enum: EggType })
  @IsOptional()
  @IsEnum(EggType)
  eggType?: EggType;
}
