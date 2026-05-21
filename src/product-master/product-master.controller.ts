import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ProductMasterService } from './product-master.service.js';
import { CreateProductMasterDto } from './dto/create-product-master.dto.js';
import { UpdateProductMasterDto } from './dto/update-product-master.dto.js';
import { FilterProductMasterDto } from './dto/filter-product-master.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Product Master')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('product-master')
export class ProductMasterController {
  constructor(private readonly productMasterService: ProductMasterService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'product-master', action: ActivityAction.CREATE })
  @ApiOperation({ summary: 'Create a new product (Super Admin only)' })
  @ApiResponse({ status: 201, description: 'Product created successfully' })
  @ApiResponse({ status: 409, description: 'Product name already exists' })
  async create(@Body() dto: CreateProductMasterDto) {
    return this.productMasterService.create(dto);
  }

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.FACILITY, Role.CUSTOMER, Role.PACKING)
  @ApiOperation({
    summary: 'List all products (paginated)',
    description: 'Supports search (productName, category, subCategory), sort, and category/subCategory filters.',
  })
  @ApiResponse({ status: 200, description: 'Paginated product list' })
  async findAll(@Query() query: FilterProductMasterDto) {
    return this.productMasterService.findAll(query);
  }

  @Get('categories')
  @Roles(Role.SUPER_ADMIN, Role.FACILITY, Role.CUSTOMER, Role.PACKING)
  @ApiOperation({ summary: 'Get distinct product categories (for filter dropdowns)' })
  async getCategories() {
    const categories = await this.productMasterService.getDistinctCategories();
    const subCategories = await this.productMasterService.getDistinctSubCategories();
    return { categories, subCategories };
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get a product by ID' })
  @ApiResponse({ status: 200, description: 'Product details' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async findOne(@Param('id') id: string) {
    return this.productMasterService.findById(id);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'product-master', action: ActivityAction.UPDATE })
  @ApiOperation({ summary: 'Update a product (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Product updated' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  @ApiResponse({ status: 409, description: 'Product name conflict' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateProductMasterDto,
  ) {
    return this.productMasterService.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'product-master', action: ActivityAction.DELETE })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a product (Super Admin only)' })
  @ApiResponse({ status: 200, description: 'Product deleted' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async delete(@Param('id') id: string) {
    return this.productMasterService.delete(id);
  }
}
