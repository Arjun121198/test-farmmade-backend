import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CustomerOrdersService } from './customer-orders.service.js';
import { CreateCustomerOrderDto } from './dto/create-customer-order.dto.js';
import { ListCustomerOrdersQueryDto } from './dto/list-customer-orders-query.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Customer Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('customer-orders')
export class CustomerOrdersController {
  constructor(private readonly customerOrdersService: CustomerOrdersService) {}

  @Get('meta')
  @Roles(Role.CUSTOMER)
  @ApiOperation({ summary: 'Get order form metadata for logged-in customer' })
  @ApiResponse({ status: 200, description: 'Metadata returned successfully' })
  async getMeta(@Request() req: any) {
    return this.customerOrdersService.getMetaForCustomer(req.user.entityId);
  }

  @Get()
  @Roles(Role.CUSTOMER)
  @ApiOperation({
    summary: 'List orders created by logged-in customer (paginated)',
    description:
      'Paginated list of customer orders. Supports search (productName, locationName), sort (createdAt, orderDate, mfgDate, orderPcs, orderedEggQuantity, status), status / productId filters, and date-range filtering on the order date.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of customer orders' })
  async findMyOrders(
    @Query() query: ListCustomerOrdersQueryDto,
    @Request() req: any,
  ) {
    return this.customerOrdersService.findOrdersByCustomer(req.user.entityId, query);
  }

  @Post()
  @Roles(Role.CUSTOMER)
  @TrackActivity({ module: 'customer-orders', action: ActivityAction.ORDER_CREATED, entityIdPath: 'response.order._id', entityLabelPath: 'response.order.productName' })
  @ApiOperation({ summary: 'Create a new customer order' })
  @ApiResponse({ status: 201, description: 'Order created successfully' })
  async create(@Body() createDto: CreateCustomerOrderDto, @Request() req: any) {
    const order = await this.customerOrdersService.createOrder(
      req.user.entityId,
      createDto,
      req.user.userId,
    );

    return {
      message: 'Order created successfully',
      order,
    };
  }

  @Patch(':id')
  @Roles(Role.CUSTOMER, Role.SUPER_ADMIN)
  @TrackActivity({ module: 'customer-orders', action: ActivityAction.UPDATE, entityIdPath: 'params.id', entityLabelPath: 'response.productName' })
  @ApiOperation({ summary: 'Update a customer order (only before packing starts)' })
  async updateOrder(@Param('id') id: string, @Body() body: any, @Request() req: any) {
    return this.customerOrdersService.updateOrder(id, body, req.user);
  }

  @Delete(':id')
  @Roles(Role.CUSTOMER, Role.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a customer order (only if not yet in packing)' })
  async cancelOrder(@Param('id') id: string, @Request() req: any) {
    return this.customerOrdersService.cancelOrder(id, req.user);
  }
}
