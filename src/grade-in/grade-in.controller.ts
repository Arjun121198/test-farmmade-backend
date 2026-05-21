import {
  Controller, Get, Post, Body, Param, Patch, Delete, UseGuards, Request, Query,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery,
} from '@nestjs/swagger';
import { GradeInService } from './grade-in.service.js';
import { CreateGradeInAccountDto } from './dto/create-grade-in-account.dto.js';
import { CreateGradeInLogDto } from './dto/create-grade-in-log.dto.js';
import { ListGradeInLogsQueryDto } from './dto/list-grade-in-logs-query.dto.js';
import { ListGradeInInwardQueueQueryDto } from './dto/list-grade-in-inward-queue-query.dto.js';
import { ListRoleAccountsQueryDto } from '../common/dto/list-role-accounts-query.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Grade In Accounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('grade-in')
export class GradeInController {
  constructor(private readonly gradeInService: GradeInService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'grade-in', action: ActivityAction.CREATE, entityIdPath: 'response.account.id', entityLabelPath: 'response.account.code' })
  @ApiOperation({ summary: 'Create a Grade In account under a facility' })
  @ApiResponse({ status: 201, description: 'Grade In account created with credentials' })
  async create(@Body() createDto: CreateGradeInAccountDto, @Request() req: any) {
    const result = await this.gradeInService.create(createDto, req.user.userId);
    return {
      message: 'Grade In account created successfully',
      account: { id: result.account._id, code: result.account.code, facilityId: result.account.facilityId },
      loginCredentials: {
        userId: result.credentials.userId,
        password: result.credentials.password,
        note: 'Save these credentials. The password cannot be retrieved again.',
      },
    };
  }

  @Get('inward-logs')
  @Roles(Role.GRADE_IN)
  @ApiOperation({
    summary: 'List inward logs available for grade in review (paginated)',
    description:
      'Paginated queue. Supports search (flockName, manualDcNo, receivedBy), sort (createdAt, date, receivedEggs), farmId / eggType filters, and date-range filtering on the receipt date. Each row is enriched with `processedEggs`, `remainingEggs`, and `gradeInEntryCount` derived from existing grade-in entries on that inward log.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of inward logs in the grade-in queue' })
  async findPendingInwardLogs(
    @Query() query: ListGradeInInwardQueueQueryDto,
    @Request() req: any,
  ) {
    return this.gradeInService.findPendingInwardLogs(req.user.entityId, query);
  }

  @Get('inward-logs/:id')
  @Roles(Role.GRADE_IN)
  @ApiOperation({ summary: 'Get one inward log for grade in review' })
  @ApiResponse({ status: 200, description: 'Inward log returned successfully' })
  async findPendingInwardLog(@Param('id') id: string, @Request() req: any) {
    return this.gradeInService.findPendingInwardLogById(req.user.entityId, id);
  }

  @Get('logs')
  @Roles(Role.GRADE_IN)
  @ApiOperation({
    summary: 'List grade in logs created by the logged-in Grade In account (paginated)',
    description:
      'Paginated list of grade-in logs. Supports search (flockName, manualDcNo, gradeBy, inChargeStaff), sort (createdAt, date, handlingEgg, inwardReceivedEggs, ungradedEggCount), farmId / eggType filters, and date-range filtering on the entry date.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of grade in logs' })
  async findLogs(
    @Query() query: ListGradeInLogsQueryDto,
    @Request() req: any,
  ) {
    return this.gradeInService.findLogsByAccount(req.user.entityId, query);
  }

  @Post('logs')
  @Roles(Role.GRADE_IN)
  @TrackActivity({ module: 'grade-in-logs', action: ActivityAction.GRADE_IN_PROCESSED, entityIdPath: 'response.log._id', entityLabelPath: 'response.log.manualDcNo' })
  @ApiOperation({ summary: 'Create a grade in processing log from an inward entry' })
  @ApiResponse({ status: 201, description: 'Grade in log created successfully' })
  async createLog(@Body() createDto: CreateGradeInLogDto, @Request() req: any) {
    const result = await this.gradeInService.createLog(
      req.user.entityId,
      createDto,
      req.user.userId,
    );

    return {
      message: 'Grade In entry created successfully',
      log: result.log,
      remainingEggs: result.remainingEggs,
    };
  }

  @Patch('logs/:id')
  @Roles(Role.GRADE_IN, Role.SUPER_ADMIN)
  @TrackActivity({ module: 'grade-in-logs', action: ActivityAction.UPDATE, entityIdPath: 'params.id', entityLabelPath: 'response.manualDcNo' })
  @ApiOperation({ summary: 'Correct a grade-in log entry' })
  async updateLog(
    @Param('id') id: string,
    @Body() body: { ungradedEggCount?: number; handlingEgg?: number; gradeBy?: string; inChargeStaff?: string },
    @Request() req: any,
  ) {
    return this.gradeInService.updateLog(id, body, req.user);
  }

  @Delete('logs/:id')
  @Roles(Role.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Void a grade-in log (Super Admin only)' })
  async deleteLog(@Param('id') id: string) {
    return this.gradeInService.voidLog(id);
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({
    summary: 'List Grade In accounts (paginated)',
    description: 'Paginated list. Supports search (code, userId), sort (createdAt, code, userId, isActive), and isActive / facilityId filters.',
  })
  async findAll(@Query() query: ListRoleAccountsQueryDto) {
    return this.gradeInService.findAll(query);
  }

  @Get('by-facility')
  @Roles(Role.SUPER_ADMIN)
  @ApiQuery({ name: 'facilityId', type: String })
  @ApiOperation({ summary: 'Get Grade In accounts by facility' })
  async findByFacility(@Query('facilityId') facilityId: string) {
    return this.gradeInService.findByFacility(facilityId);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get a Grade In account by ID' })
  async findOne(@Param('id') id: string) { return this.gradeInService.findById(id); }

  @Patch(':id/deactivate')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Deactivate a Grade In account' })
  async deactivate(@Param('id') id: string) { return this.gradeInService.deactivate(id); }
}
