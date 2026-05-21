import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum.js';
import { GradeOutLogStatus } from '../../common/enums/grade-out-log-status.enum.js';

/**
 * Common filters for an operations-tracker tab. Each per-resource DTO extends
 * this and adds resource-specific filters as needed.
 */
class OperationsBaseQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Scope to a facility (Super Admin only; FACILITY role is auto-scoped)' })
  @IsOptional()
  @IsMongoId()
  facilityId?: string;

  @ApiPropertyOptional({ description: 'Filter by farm ObjectId' })
  @IsOptional()
  @IsMongoId()
  farmId?: string;

  @ApiPropertyOptional({ description: 'Filter by egg type' })
  @IsOptional()
  @IsString()
  eggType?: string;
}

export class ListOpsFarmShipmentsQueryDto extends OperationsBaseQueryDto {
  @ApiPropertyOptional({ enum: ShipmentStatus })
  @IsOptional()
  @IsEnum(ShipmentStatus)
  status?: ShipmentStatus;
}

export class ListOpsInwardLogsQueryDto extends OperationsBaseQueryDto {}

export class ListOpsGradeInLogsQueryDto extends OperationsBaseQueryDto {}

export class ListOpsGradeOutLogsQueryDto extends OperationsBaseQueryDto {
  @ApiPropertyOptional({ enum: GradeOutLogStatus })
  @IsOptional()
  @IsEnum(GradeOutLogStatus)
  status?: GradeOutLogStatus;
}
