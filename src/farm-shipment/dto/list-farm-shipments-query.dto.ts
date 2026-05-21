import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum.js';

export class ListFarmShipmentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ShipmentStatus })
  @IsOptional()
  @IsEnum(ShipmentStatus)
  status?: ShipmentStatus;

  @ApiPropertyOptional({ description: 'Filter by flock ObjectId' })
  @IsOptional()
  @IsMongoId()
  flockId?: string;

  @ApiPropertyOptional({ description: 'Filter by destination facility ObjectId' })
  @IsOptional()
  @IsMongoId()
  toFacilityId?: string;
}
