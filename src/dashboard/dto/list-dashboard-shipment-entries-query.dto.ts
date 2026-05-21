import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { OrderShipmentStatus } from '../../order-shipments/schemas/order-shipment.schema.js';

export class ListDashboardShipmentEntriesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: OrderShipmentStatus })
  @IsOptional()
  @IsEnum(OrderShipmentStatus)
  status?: OrderShipmentStatus;
}
