import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class FilterProductMasterDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by category (e.g. Tray, Box)' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ description: 'Filter by subCategory (e.g. White Egg, Brown Egg)' })
  @IsOptional()
  @IsString()
  subCategory?: string;
}
