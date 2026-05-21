import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { OrderShipmentsService } from './order-shipments.service.js';
import { CreateOrderShipmentDto } from './dto/create-order-shipment.dto.js';
import { ListPackingOrdersQueryDto } from './dto/list-packing-orders-query.dto.js';
import { ListOrderShipmentsQueryDto } from './dto/list-order-shipments-query.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Order Shipments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('order-shipments')
export class OrderShipmentsController {
  constructor(private readonly orderShipmentsService: OrderShipmentsService) {}

  @Get('orders')
  @Roles(Role.PACKING)
  @ApiOperation({
    summary: 'List customer orders for the packing portal (paginated)',
    description:
      'Paginated list of orders. Supports search (productName, locationName), sort (createdAt, orderDate, mfgDate, orderPcs, orderedEggQuantity, status), status / productId / customerId filters, and date-range filtering on the order date.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of customer orders' })
  async getAllOrders(@Query() query: ListPackingOrdersQueryDto) {
    return this.orderShipmentsService.getAllOrders(query);
  }

  @Get('orders/:orderId')
  @Roles(Role.PACKING)
  @ApiOperation({ summary: 'Get order detail with existing shipment data' })
  @ApiResponse({ status: 200, description: 'Order detail returned' })
  async getOrderDetail(@Param('orderId') orderId: string) {
    return this.orderShipmentsService.getOrderDetail(orderId);
  }

  @Get('farms')
  @Roles(Role.PACKING)
  @ApiOperation({ summary: 'List all active farms for selection' })
  @ApiResponse({ status: 200, description: 'Farms returned successfully' })
  async getAllFarms() {
    return this.orderShipmentsService.getAllFarms();
  }

  @Get('grade-out-logs')
  @Roles(Role.PACKING)
  @ApiOperation({ summary: 'Get grade out logs by selected farms with available eggs' })
  @ApiQuery({ name: 'farmIds', required: true, description: 'Comma-separated farm IDs' })
  @ApiResponse({ status: 200, description: 'Grade out logs returned grouped by farm' })
  async getGradeOutLogs(@Query('farmIds') farmIds: string) {
    const ids = farmIds.split(',').filter((id) => id.trim());
    return this.orderShipmentsService.getGradeOutLogsByFarms(ids);
  }

  @Post()
  @Roles(Role.PACKING)
  @TrackActivity({ module: 'order-shipments', action: ActivityAction.ORDER_PACKED, entityIdPath: 'response.shipment._id', entityLabelPath: 'response.shipment.status' })
  @ApiOperation({ summary: 'Create or update order shipment (draft or complete)' })
  @ApiResponse({ status: 201, description: 'Shipment created/updated successfully' })
  async createOrUpdate(
    @Body() createDto: CreateOrderShipmentDto,
    @Request() req: any,
  ) {
    return this.orderShipmentsService.createOrUpdateShipment(
      createDto,
      req.user.userId,
    );
  }

  @Get('shipments')
  @Roles(Role.PACKING)
  @ApiOperation({
    summary: 'List order shipments for the shipment-entries view (paginated)',
    description:
      'Paginated list of order shipments. Supports sort (createdAt, packedPcs, packedEggQuantity, status), status filter (DRAFT / PARTIAL_COMPLETE / COMPLETED), and date-range filtering on createdAt. Each row is enriched with parent-order details.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of order shipments' })
  async getAllShipments(@Query() query: ListOrderShipmentsQueryDto) {
    return this.orderShipmentsService.getAllShipments(query);
  }

  @Delete(':id')
  @Roles(Role.PACKING)
  @ApiOperation({ summary: 'Delete a shipment and revert grade-out availability' })
  @ApiResponse({ status: 200, description: 'Shipment deleted successfully' })
  async deleteShipment(@Param('id') id: string) {
    return this.orderShipmentsService.deleteShipment(id);
  }
}
