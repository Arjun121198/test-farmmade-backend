import {
  Controller,
  Get,
  Param,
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
import { ActivityLogService } from './activity-log.service.js';
import { FilterActivityLogDto } from './dto/filter-activity-log.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';

@ApiTags('Activity Log')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('activity-log')
export class ActivityLogController {
  constructor(private readonly activityLogService: ActivityLogService) {}

  @Get()
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({
    summary: 'List all activity logs (Super Admin only)',
    description: 'Paginated audit trail with filters for userId, module, action, entityId, and date range.',
  })
  @ApiResponse({ status: 200, description: 'Paginated activity logs' })
  async findAll(@Query() query: FilterActivityLogDto) {
    return this.activityLogService.findAll(query);
  }

  @Get('stats')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Activity log statistics (Super Admin only)' })
  async getStats() {
    return this.activityLogService.getStats();
  }

  @Get('filter-options')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get distinct modules and users for filter dropdowns' })
  async getFilterOptions() {
    return this.activityLogService.getFilterOptions();
  }

  @Get('my-activity')
  @Roles(
    Role.SUPER_ADMIN,
    Role.FACILITY,
    Role.FARM,
    Role.CUSTOMER,
    Role.INWARD,
    Role.GRADE_IN,
    Role.GRADE_OUT,
    Role.PACKING,
  )
  @ApiOperation({ summary: 'Get current user own recent activity (last 50 actions)' })
  async getMyActivity(@Request() req: any) {
    return this.activityLogService.findByUser(req.user.userId);
  }

  @Get('entity/:entityId')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get activity logs for a specific entity (Super Admin only)' })
  async findByEntity(@Param('entityId') entityId: string) {
    return this.activityLogService.findByEntity(entityId);
  }
}
