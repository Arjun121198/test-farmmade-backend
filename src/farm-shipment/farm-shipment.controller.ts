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
  Request,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { FarmShipmentService } from './farm-shipment.service.js';
import { CreateFarmShipmentDto } from './dto/create-farm-shipment.dto.js';
import { UpdateFarmShipmentDto } from './dto/update-farm-shipment.dto.js';
import { ListFarmShipmentsQueryDto } from './dto/list-farm-shipments-query.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Farm Shipments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('farm-shipments')
export class FarmShipmentController {
  constructor(private readonly farmShipmentService: FarmShipmentService) {}

  private getFarmId(req: any): string {
    if (!req.user.entityId) {
      throw new ForbiddenException('Your account is not linked to a farm');
    }
    return req.user.entityId;
  }

  @Post()
  @Roles(Role.FARM)
  @TrackActivity({ module: 'farm-shipments', action: ActivityAction.SHIPMENT_DISPATCHED, entityIdPath: 'response.shipment._id', entityLabelPath: 'response.shipment.manualDcNo' })
  @ApiOperation({
    summary: 'Create a farm shipment (Farm only)',
    description: 'Logged-in farm creates a shipment record. farmId is auto-set from the logged-in user.',
  })
  @ApiResponse({ status: 201, description: 'Shipment created successfully' })
  async create(@Body() createDto: CreateFarmShipmentDto, @Request() req: any) {
    const farmId = this.getFarmId(req);
    const shipment = await this.farmShipmentService.create(createDto, farmId);
    return {
      message: 'Shipment created successfully',
      shipment,
    };
  }

  @Get()
  @Roles(Role.FARM, Role.INWARD)
  @ApiOperation({
    summary: 'List shipments (paginated)',
    description:
      'Paginated list of shipments. FARM users get their own shipments; INWARD users get shipments assigned to their facility. Supports search (manualDcNo, vehicleNo, driverName, supervisorName), sort, status / flockId / toFacilityId filters, and date-range filtering on the shipment date.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of shipments' })
  async findAll(
    @Query() query: ListFarmShipmentsQueryDto,
    @Request() req: any,
  ) {
    if (req.user.role === Role.INWARD) {
      return this.farmShipmentService.listForInward(req.user.entityId, query);
    }
    const farmId = this.getFarmId(req);
    return this.farmShipmentService.listForFarm(farmId, query);
  }

  @Get('stats')
  @Roles(Role.FARM)
  @ApiOperation({
    summary: 'Aggregate stats for the farm dashboard',
    description:
      'Returns total shipments and total eggs by category (good / table / crack / overall) for the logged-in farm. Computed via aggregation — no documents flow back over the wire, only the totals.',
  })
  @ApiResponse({ status: 200, description: 'Farm shipment stats' })
  async stats(@Request() req: any) {
    const farmId = this.getFarmId(req);
    return this.farmShipmentService.statsForFarm(farmId);
  }

  @Get(':id')
  @Roles(Role.FARM, Role.INWARD)
  @ApiOperation({ summary: 'Get a specific shipment by ID' })
  async findOne(@Param('id') id: string, @Request() req: any) {
    if (req.user.role === Role.INWARD) {
      return this.farmShipmentService.findById(id, req.user.entityId, Role.INWARD);
    }
    const farmId = this.getFarmId(req);
    return this.farmShipmentService.findById(id, farmId, Role.FARM);
  }

  @Patch(':id')
  @Roles(Role.FARM)
  @TrackActivity({ module: 'farm-shipments', action: ActivityAction.UPDATE, entityIdPath: 'params.id', entityLabelPath: 'response.shipment.manualDcNo' })
  @ApiOperation({ summary: 'Update a shipment (Farm only, own shipments)' })
  @ApiResponse({ status: 200, description: 'Shipment updated' })
  async update(
    @Param('id') id: string,
    @Body() updateDto: UpdateFarmShipmentDto,
    @Request() req: any,
  ) {
    const farmId = this.getFarmId(req);
    const shipment = await this.farmShipmentService.update(id, updateDto, farmId);
    return {
      message: 'Shipment updated successfully',
      shipment,
    };
  }

  @Delete(':id')
  @Roles(Role.FARM)
  @ApiOperation({ summary: 'Delete a shipment (Farm only, own shipments)' })
  @ApiResponse({ status: 200, description: 'Shipment deleted' })
  async delete(@Param('id') id: string, @Request() req: any) {
    const farmId = this.getFarmId(req);
    await this.farmShipmentService.delete(id, farmId);
    return { message: 'Shipment deleted successfully' };
  }
}
