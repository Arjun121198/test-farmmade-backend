import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { CustomerOrderStatus } from '../../common/enums/customer-order-status.enum.js';

export class ListDashboardOrdersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: CustomerOrderStatus })
  @IsOptional()
  @IsEnum(CustomerOrderStatus)
  status?: CustomerOrderStatus;

  @ApiPropertyOptional({ description: 'Filter by product ObjectId' })
  @IsOptional()
  @IsMongoId()
  productId?: string;

  @ApiPropertyOptional({ description: 'Filter by customer ObjectId' })
  @IsOptional()
  @IsMongoId()
  customerId?: string;
}
