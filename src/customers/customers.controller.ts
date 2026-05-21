import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CustomersService } from './customers.service.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { ListCustomersQueryDto } from './dto/list-customers-query.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Customers')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'customers', action: ActivityAction.CREATE, entityIdPath: 'response.customer.id', entityLabelPath: 'response.customer.name' })
  @ApiOperation({
    summary: 'Create a new customer with auto-generated login account',
    description: 'Creates a customer and automatically generates a user account with CUSTOMER role, unique code, and password.',
  })
  @ApiResponse({ status: 201, description: 'Customer and account created successfully' })
  async create(@Body() createCustomerDto: CreateCustomerDto, @Request() req: any) {
    const result = await this.customersService.create(createCustomerDto, req.user.userId);
    return {
      message: 'Customer created with login account',
      customer: {
        id: result.customer._id,
        location: result.customer.location,
        name: result.customer.name,
        code: result.customer.code,
      },
      loginCredentials: {
        userId: result.credentials.userId,
        password: result.credentials.password,
        note: 'Save these credentials. The password cannot be retrieved again.',
      },
    };
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({
    summary: 'List customers (paginated)',
    description:
      'Paginated list of customers. Supports search (name, code, location), sort (createdAt, name, code, isActive), and the isActive filter.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of customers' })
  async findAll(@Query() query: ListCustomersQueryDto) {
    return this.customersService.findAll(query);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get a customer by ID' })
  async findOne(@Param('id') id: string) {
    return this.customersService.findById(id);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'customers', action: ActivityAction.UPDATE })
  @ApiOperation({ summary: 'Update a customer' })
  async update(
    @Param('id') id: string,
    @Body() updateCustomerDto: Partial<CreateCustomerDto>,
  ) {
    return this.customersService.update(id, updateCustomerDto);
  }

  @Patch(':id/deactivate')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Deactivate a customer' })
  async deactivate(@Param('id') id: string) {
    return this.customersService.deactivate(id);
  }
}
