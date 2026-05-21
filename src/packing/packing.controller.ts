import {
  Controller, Get, Post, Body, Param, Patch, UseGuards, Request, Query,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery,
} from '@nestjs/swagger';
import { PackingService } from './packing.service.js';
import { CreatePackingAccountDto } from './dto/create-packing-account.dto.js';
import { ListRoleAccountsQueryDto } from '../common/dto/list-role-accounts-query.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Packing Accounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('packing')
export class PackingController {
  constructor(private readonly packingService: PackingService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'packing', action: ActivityAction.CREATE, entityIdPath: 'response.account.id', entityLabelPath: 'response.account.code' })
  @ApiOperation({ summary: 'Create a Packing account under a facility' })
  @ApiResponse({ status: 201, description: 'Packing account created with credentials' })
  async create(@Body() createDto: CreatePackingAccountDto, @Request() req: any) {
    const result = await this.packingService.create(createDto, req.user.userId);
    return {
      message: 'Packing account created successfully',
      account: { id: result.account._id, code: result.account.code, facilityId: result.account.facilityId },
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
    summary: 'List Packing accounts (paginated)',
    description: 'Paginated list. Supports search (code, userId), sort (createdAt, code, userId, isActive), and isActive / facilityId filters.',
  })
  async findAll(@Query() query: ListRoleAccountsQueryDto) {
    return this.packingService.findAll(query);
  }

  @Get('by-facility')
  @Roles(Role.SUPER_ADMIN)
  @ApiQuery({ name: 'facilityId', type: String })
  @ApiOperation({ summary: 'Get Packing accounts by facility' })
  async findByFacility(@Query('facilityId') facilityId: string) {
    return this.packingService.findByFacility(facilityId);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get a Packing account by ID' })
  async findOne(@Param('id') id: string) { return this.packingService.findById(id); }

  @Patch(':id/deactivate')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Deactivate a Packing account' })
  async deactivate(@Param('id') id: string) { return this.packingService.deactivate(id); }
}
