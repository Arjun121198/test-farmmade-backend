import { Controller, Get, Param, Query, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { ListDashboardOrdersQueryDto } from './dto/list-dashboard-orders-query.dto.js';
import { ListDashboardShipmentEntriesQueryDto } from './dto/list-dashboard-shipment-entries-query.dto.js';
import {
  ListOpsFarmShipmentsQueryDto,
  ListOpsInwardLogsQueryDto,
  ListOpsGradeInLogsQueryDto,
  ListOpsGradeOutLogsQueryDto,
} from './dto/list-operations-query.dto.js';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('facility-pipeline')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get pipeline data for all facilities' })
  @ApiResponse({ status: 200, description: 'Pipeline data returned' })
  async getAllFacilityPipelines() {
    return this.dashboardService.getFacilityPipeline();
  }

  @Get('facility-pipeline/:facilityId')
  @Roles(Role.SUPER_ADMIN, Role.FACILITY)
  @ApiOperation({ summary: 'Get pipeline data for a single facility' })
  @ApiResponse({ status: 200, description: 'Facility pipeline data returned' })
  async getFacilityPipeline(
    @Param('facilityId') facilityId: string,
    @Request() req: any,
  ) {
    // For FACILITY role, always use their own entityId to prevent unauthorized access
    const effectiveFacilityId = req.user.role === Role.FACILITY ? req.user.entityId : facilityId;
    const result = await this.dashboardService.getFacilityPipeline(effectiveFacilityId);
    return result[0] || null;
  }

  @Get('orders')
  @Roles(Role.SUPER_ADMIN, Role.FACILITY)
  @ApiOperation({
    summary: 'List customer orders for dashboards (paginated)',
    description:
      'Paginated list of orders consumed by the super-admin / facility orders dashboards. Supports search (productName, locationName), sort (createdAt, orderDate, mfgDate, orderPcs, orderedEggQuantity, status), status / productId / customerId filters, and date-range filtering on the order date.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of orders' })
  async getAllOrders(@Query() query: ListDashboardOrdersQueryDto) {
    return this.dashboardService.getAllOrders(query);
  }

  // ---- Per-tab paginated operations endpoints (one per inner tab) ----
  // facilityId comes from the query param for SUPER_ADMIN, or is force-scoped
  // to req.user.entityId for FACILITY users.

  @Get('operations/farm-shipments')
  @Roles(Role.SUPER_ADMIN, Role.FACILITY)
  @ApiOperation({
    summary: 'Operations tracker — Farm Shipments tab (paginated)',
    description:
      'Paginated farm shipments scoped to a destination facility. Supports search (flockName, manualDcNo, vehicleNo, driverName), sort, status / farmId / eggType filters, and date range on the shipment date.',
  })
  async getOpsFarmShipments(
    @Query() query: ListOpsFarmShipmentsQueryDto,
    @Request() req: any,
  ) {
    const facilityId = this.resolveOpsFacility(req);
    return this.dashboardService.listOpsFarmShipments(facilityId, query);
  }

  @Get('operations/inward-logs')
  @Roles(Role.SUPER_ADMIN, Role.FACILITY)
  @ApiOperation({
    summary: 'Operations tracker — Inward Logs tab (paginated)',
    description:
      'Paginated inward logs scoped to a facility. Supports search (flockName, manualDcNo, receivedBy, vehicleNo, driverName), sort, farmId / eggType filters, and date range on the receipt date.',
  })
  async getOpsInwardLogs(
    @Query() query: ListOpsInwardLogsQueryDto,
    @Request() req: any,
  ) {
    const facilityId = this.resolveOpsFacility(req);
    return this.dashboardService.listOpsInwardLogs(facilityId, query);
  }

  @Get('operations/grade-in-logs')
  @Roles(Role.SUPER_ADMIN, Role.FACILITY)
  @ApiOperation({
    summary: 'Operations tracker — Grade In Logs tab (paginated)',
    description:
      'Paginated grade-in logs scoped to a facility. Supports search (flockName, manualDcNo, gradeBy, inChargeStaff), sort, farmId / eggType filters, and date range on the entry date.',
  })
  async getOpsGradeInLogs(
    @Query() query: ListOpsGradeInLogsQueryDto,
    @Request() req: any,
  ) {
    const facilityId = this.resolveOpsFacility(req);
    return this.dashboardService.listOpsGradeInLogs(facilityId, query);
  }

  @Get('operations/grade-out-logs')
  @Roles(Role.SUPER_ADMIN, Role.FACILITY)
  @ApiOperation({
    summary: 'Operations tracker — Grade Out Logs tab (paginated)',
    description:
      'Paginated grade-out logs scoped to a facility. Supports search (flockName, manualDcNo, gradeBy, inChargeStaff), sort, farmId / eggType / status filters, and date range on the entry date.',
  })
  async getOpsGradeOutLogs(
    @Query() query: ListOpsGradeOutLogsQueryDto,
    @Request() req: any,
  ) {
    const facilityId = this.resolveOpsFacility(req);
    return this.dashboardService.listOpsGradeOutLogs(facilityId, query);
  }

  /** Resolve which facility the ops query targets based on role + query param. */
  private resolveOpsFacility(req: any): string | undefined {
    if (req.user.role === Role.FACILITY) {
      return req.user.entityId;
    }
    return req.query?.facilityId || undefined;
  }

  @Get('shipment-entries')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({
    summary: 'List all shipment entries (paginated)',
    description:
      'Paginated list of every order shipment, enriched with parent-order details. Supports sort (createdAt, packedPcs, packedEggQuantity, status), the status filter, and date-range filtering on createdAt.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of shipment entries' })
  async getAllShipmentEntries(@Query() query: ListDashboardShipmentEntriesQueryDto) {
    return this.dashboardService.getAllShipmentEntries(query);
  }

  @Get('shipment-entries/facility/:facilityId')
  @Roles(Role.SUPER_ADMIN, Role.FACILITY)
  @ApiOperation({
    summary: 'List shipment entries scoped to a facility (paginated)',
    description:
      'Paginated. Same shape as the unscoped endpoint but only returns shipments whose grade-out source is in the requested facility. FACILITY role is force-scoped to its own facility.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of shipment entries' })
  async getShipmentEntriesByFacility(
    @Param('facilityId') facilityId: string,
    @Query() query: ListDashboardShipmentEntriesQueryDto,
    @Request() req: any,
  ) {
    const effectiveFacilityId = req.user.role === Role.FACILITY ? req.user.entityId : facilityId;
    return this.dashboardService.getShipmentEntriesByFacility(effectiveFacilityId, query);
  }
}
