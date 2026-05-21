import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { GradeOutLogStatus } from '../../common/enums/grade-out-log-status.enum.js';

export class ListGradeOutLogsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by farm ObjectId' })
  @IsOptional()
  @IsMongoId()
  farmId?: string;

  @ApiPropertyOptional({ description: 'Filter by egg type' })
  @IsOptional()
  @IsString()
  eggType?: string;

  @ApiPropertyOptional({ enum: GradeOutLogStatus })
  @IsOptional()
  @IsEnum(GradeOutLogStatus)
  status?: GradeOutLogStatus;
}
