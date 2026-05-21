import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  UseGuards,
  Request,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { InwardService } from './inward.service.js';
import { CreateInwardAccountDto } from './dto/create-inward-account.dto.js';
import { CreateInwardLogDto } from './dto/create-inward-log.dto.js';
import { ListInwardLogsQueryDto } from './dto/list-inward-logs-query.dto.js';
import { ListRoleAccountsQueryDto } from '../common/dto/list-role-accounts-query.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Inward Accounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('inward')
export class InwardController {
  constructor(private readonly inwardService: InwardService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'inward', action: ActivityAction.CREATE, entityIdPath: 'response.account.id', entityLabelPath: 'response.account.code' })
  @ApiOperation({
    summary: 'Create an Inward account under a facility',
    description: 'Creates an Inward role account linked to a facility with auto-generated userId and password.',
  })
  @ApiResponse({ status: 201, description: 'Inward account created with credentials' })
  @ApiResponse({ status: 404, description: 'Facility not found' })
  async create(@Body() createDto: CreateInwardAccountDto, @Request() req: any) {
    const result = await this.inwardService.create(createDto, req.user.userId);
    return {
      message: 'Inward account created successfully',
      account: {
        id: result.account._id,
        code: result.account.code,
        facilityId: result.account.facilityId,
      },
      loginCredentials: {
        userId: result.credentials.userId,
        password: result.credentials.password,
        note: 'Save these credentials. The password cannot be retrieved again.',
      },
    };
  }

  @Post('logs')
  @Roles(Role.INWARD)
  @TrackActivity({ module: 'inward-logs', action: ActivityAction.SHIPMENT_RECEIVED, entityIdPath: 'response.log._id', entityLabelPath: 'response.log.manualDcNo' })
  @ApiOperation({
    summary: 'Receive a farm shipment (Inward Only)',
    description: 'Logs a received shipment and automatically updates the FarmShipment status.',
  })
  @ApiResponse({ status: 201, description: 'Shipment received and logged' })
  async createLog(@Body() createDto: CreateInwardLogDto, @Request() req: any) {
    const log = await this.inwardService.createLog(
      req.user.entityId,
      createDto,
      req.user.userId,
    );
    return {
      message: 'Shipment successfully received',
      log,
    };
  }

  @Get('logs')
  @Roles(Role.INWARD)
  @ApiOperation({
    summary: 'List inward logs for the logged-in inward account (paginated)',
    description:
      'Paginated list of inward logs. Supports search (flockName, manualDcNo, receivedBy, vehicleNo, driverName), sort (createdAt, date, receivedEggs, transitEggs), farmId / eggType filters, and date-range filtering on the receipt date.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of inward logs' })
  async findLogs(
    @Query() query: ListInwardLogsQueryDto,
    @Request() req: any,
  ) {
    return this.inwardService.findLogsByAccount(req.user.entityId, query);
  }

  @Patch('logs/:id')
  @Roles(Role.INWARD, Role.SUPER_ADMIN)
  @TrackActivity({ module: 'inward-logs', action: ActivityAction.UPDATE, entityIdPath: 'params.id', entityLabelPath: 'response.manualDcNo' })
  @ApiOperation({ summary: 'Correct an inward log entry (received egg count correction)' })
  async updateLog(
    @Param('id') id: string,
    @Body() body: { receivedEggs: number; receivedBy?: string },
    @Request() req: any,
  ) {
    return this.inwardService.updateLog(id, body, req.user);
  }

  @Delete('logs/:id')
  @Roles(Role.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Void an inward log (Super Admin only, reverts shipment to dispatched)' })
  async deleteLog(@Param('id') id: string) {
    return this.inwardService.voidLog(id);
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({
    summary: 'List Inward accounts (paginated)',
    description: 'Paginated list. Supports search (code, userId), sort (createdAt, code, userId, isActive), and isActive / facilityId filters.',
  })
  async findAll(@Query() query: ListRoleAccountsQueryDto) {
    return this.inwardService.findAll(query);
  }

  @Get('by-facility')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get Inward accounts by facility' })
  @ApiQuery({ name: 'facilityId', type: String })
  async findByFacility(@Query('facilityId') facilityId: string) {
    return this.inwardService.findByFacility(facilityId);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get an Inward account by ID' })
  async findOne(@Param('id') id: string) {
    return this.inwardService.findById(id);
  }

  @Patch(':id/deactivate')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Deactivate an Inward account' })
  async deactivate(@Param('id') id: string) {
    return this.inwardService.deactivate(id);
  }
}
