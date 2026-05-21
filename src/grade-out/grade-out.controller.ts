import {
  Controller, Get, Post, Body, Param, Patch, Delete, UseGuards, Request, Query,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery,
} from '@nestjs/swagger';
import { GradeOutService } from './grade-out.service.js';
import { CreateGradeOutAccountDto } from './dto/create-grade-out-account.dto.js';
import { CreateGradeOutLogDto } from './dto/create-grade-out-log.dto.js';
import { ListGradeOutLogsQueryDto } from './dto/list-grade-out-logs-query.dto.js';
import { ListGradeOutQueueQueryDto } from './dto/list-grade-out-queue-query.dto.js';
import { ListRoleAccountsQueryDto } from '../common/dto/list-role-accounts-query.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Grade Out Accounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('grade-out')
export class GradeOutController {
  constructor(private readonly gradeOutService: GradeOutService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'grade-out', action: ActivityAction.CREATE, entityIdPath: 'response.account.id', entityLabelPath: 'response.account.code' })
  @ApiOperation({ summary: 'Create a Grade Out account under a facility' })
  @ApiResponse({ status: 201, description: 'Grade Out account created with credentials' })
  async create(@Body() createDto: CreateGradeOutAccountDto, @Request() req: any) {
    const result = await this.gradeOutService.create(createDto, req.user.userId);
    return {
      message: 'Grade Out account created successfully',
      account: { id: result.account._id, code: result.account.code, facilityId: result.account.facilityId },
      loginCredentials: {
        userId: result.credentials.userId,
        password: result.credentials.password,
        note: 'Save these credentials. The password cannot be retrieved again.',
      },
    };
  }

  @Get('grade-in-logs')
  @Roles(Role.GRADE_OUT)
  @ApiOperation({
    summary: 'List Grade In logs available for Grade Out review (paginated)',
    description:
      'Paginated queue. Supports search (flockName, manualDcNo, gradeBy), sort (createdAt, date, handlingEgg), farmId / eggType filters, and date-range filtering on the entry date. Each row is enriched with `gradeOutEntryCount`, `remainingHandlingEggs`, and aggregate prior totals.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of grade-in logs in the grade-out queue' })
  async findPendingGradeInLogs(
    @Query() query: ListGradeOutQueueQueryDto,
    @Request() req: any,
  ) {
    return this.gradeOutService.findPendingGradeInLogs(req.user.entityId, query);
  }

  @Get('grade-in-logs/:id')
  @Roles(Role.GRADE_OUT)
  @ApiOperation({ summary: 'Get one Grade In log for Grade Out review' })
  @ApiResponse({ status: 200, description: 'Grade In log returned successfully' })
  async findPendingGradeInLog(@Param('id') id: string, @Request() req: any) {
    return this.gradeOutService.findPendingGradeInLogById(req.user.entityId, id);
  }

  @Get('logs')
  @Roles(Role.GRADE_OUT)
  @ApiOperation({
    summary: 'List Grade Out logs created by the logged-in Grade Out account (paginated)',
    description:
      'Paginated list of grade-out logs. Supports search (flockName, manualDcNo, gradeBy, inChargeStaff), sort (createdAt, date, totalPackableEggs, damagedEggs, rejectionEggs, handlingEgg, status), farmId / eggType / status filters, and date-range filtering on the entry date.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of Grade Out logs' })
  async findLogs(
    @Query() query: ListGradeOutLogsQueryDto,
    @Request() req: any,
  ) {
    return this.gradeOutService.findLogsByAccount(req.user.entityId, query);
  }

  @Post('logs')
  @Roles(Role.GRADE_OUT)
  @TrackActivity({ module: 'grade-out-logs', action: ActivityAction.GRADE_OUT_PROCESSED, entityIdPath: 'response.log._id', entityLabelPath: 'response.log.manualDcNo' })
  @ApiOperation({ summary: 'Create a Grade Out log from a Grade In entry' })
  @ApiResponse({ status: 201, description: 'Grade Out log created successfully' })
  async createLog(@Body() createDto: CreateGradeOutLogDto, @Request() req: any) {
    const result = await this.gradeOutService.createLog(
      req.user.entityId,
      createDto,
      req.user.userId,
    );

    return {
      message: 'Grade Out entry created successfully',
      log: result.log,
      totalPackableEggs: result.totalPackableEggs,
      damagedEggs: result.damagedEggs,
      rejectionEggs: result.rejectionEggs,
      remainingHandlingEggs: result.remainingHandlingEggs,
    };
  }

  @Patch('logs/:id')
  @Roles(Role.GRADE_OUT, Role.SUPER_ADMIN)
  @TrackActivity({ module: 'grade-out-logs', action: ActivityAction.UPDATE, entityIdPath: 'params.id', entityLabelPath: 'response.manualDcNo' })
  @ApiOperation({ summary: 'Correct a grade-out log entry' })
  async updateLog(
    @Param('id') id: string,
    @Body() body: { inChargeStaff?: string; gradeBy?: string },
    @Request() req: any,
  ) {
    return this.gradeOutService.updateLog(id, body, req.user);
  }

  @Delete('logs/:id')
  @Roles(Role.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Void a grade-out log (Super Admin only, only if no packing has started)' })
  async deleteLog(@Param('id') id: string) {
    return this.gradeOutService.voidGradeOutLog(id);
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({
    summary: 'List Grade Out accounts (paginated)',
    description: 'Paginated list. Supports search (code, userId), sort (createdAt, code, userId, isActive), and isActive / facilityId filters.',
  })
  async findAll(@Query() query: ListRoleAccountsQueryDto) {
    return this.gradeOutService.findAll(query);
  }

  @Get('by-facility')
  @Roles(Role.SUPER_ADMIN)
  @ApiQuery({ name: 'facilityId', type: String })
  @ApiOperation({ summary: 'Get Grade Out accounts by facility' })
  async findByFacility(@Query('facilityId') facilityId: string) {
    return this.gradeOutService.findByFacility(facilityId);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get a Grade Out account by ID' })
  async findOne(@Param('id') id: string) { return this.gradeOutService.findById(id); }

  @Patch(':id/deactivate')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Deactivate a Grade Out account' })
  async deactivate(@Param('id') id: string) { return this.gradeOutService.deactivate(id); }
}
