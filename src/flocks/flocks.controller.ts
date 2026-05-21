import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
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
import { FlocksService } from './flocks.service.js';
import { CreateFlockDto } from './dto/create-flock.dto.js';
import { UpdateFlockDto } from './dto/update-flock.dto.js';
import { ListFlocksQueryDto } from './dto/list-flocks-query.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Flocks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('flocks')
export class FlocksController {
  constructor(private readonly flocksService: FlocksService) {}

  private getFarmId(req: any): string {
    if (!req.user.entityId) {
      throw new ForbiddenException('Your account is not linked to a farm');
    }
    return req.user.entityId;
  }

  @Post()
  @Roles(Role.FARM)
  @TrackActivity({ module: 'flocks', action: ActivityAction.CREATE, entityIdPath: 'response.flock._id', entityLabelPath: 'response.flock.flockName' })
  @ApiOperation({
    summary: 'Create a flock (Farm only)',
    description: 'Logged-in farm creates a flock. farmId is auto-set from the logged-in user.',
  })
  @ApiResponse({ status: 201, description: 'Flock created successfully' })
  async create(@Body() createDto: CreateFlockDto, @Request() req: any) {
    const farmId = this.getFarmId(req);
    const flock = await this.flocksService.create(createDto, farmId);
    return {
      message: 'Flock created successfully',
      flock,
    };
  }

  @Get()
  @Roles(Role.FARM)
  @ApiOperation({
    summary: 'List flocks (paginated)',
    description:
      'Paginated list of flocks belonging to the logged-in farm user. Supports search (flockName), sort (createdAt, flockName, status), and the status filter.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of flocks' })
  async findAll(
    @Query() query: ListFlocksQueryDto,
    @Request() req: any,
  ) {
    const farmId = this.getFarmId(req);
    return this.flocksService.findAllByFarm(farmId, query);
  }

  @Get(':id')
  @Roles(Role.FARM)
  @ApiOperation({ summary: 'Get a specific flock by ID' })
  async findOne(@Param('id') id: string, @Request() req: any) {
    const farmId = this.getFarmId(req);
    return this.flocksService.findById(id, farmId);
  }

  @Patch(':id')
  @Roles(Role.FARM)
  @TrackActivity({ module: 'flocks', action: ActivityAction.UPDATE, entityIdPath: 'params.id', entityLabelPath: 'response.flock.flockName' })
  @ApiOperation({ summary: 'Update a flock (Farm only, own flocks)' })
  @ApiResponse({ status: 200, description: 'Flock updated' })
  async update(
    @Param('id') id: string,
    @Body() updateDto: UpdateFlockDto,
    @Request() req: any,
  ) {
    const farmId = this.getFarmId(req);
    const flock = await this.flocksService.update(id, updateDto, farmId);
    return {
      message: 'Flock updated successfully',
      flock,
    };
  }

  @Patch(':id/activate')
  @Roles(Role.FARM, Role.SUPER_ADMIN)
  @TrackActivity({ module: 'flocks', action: ActivityAction.ACTIVATE, entityIdPath: 'params.id', entityLabelPath: 'response.flockName' })
  @ApiOperation({ summary: 'Activate a flock' })
  async activate(@Param('id') id: string, @Request() req: any) {
    return this.flocksService.setStatus(id, 'active', req.user.entityId);
  }

  @Patch(':id/complete')
  @Roles(Role.FARM, Role.SUPER_ADMIN)
  @TrackActivity({ module: 'flocks', action: ActivityAction.UPDATE, entityIdPath: 'params.id', entityLabelPath: 'response.flockName' })
  @ApiOperation({ summary: 'Mark a flock as completed' })
  async complete(@Param('id') id: string, @Request() req: any) {
    return this.flocksService.setStatus(id, 'completed', req.user.entityId);
  }

  @Patch(':id/archive')
  @Roles(Role.FARM, Role.SUPER_ADMIN)
  @TrackActivity({ module: 'flocks', action: ActivityAction.UPDATE, entityIdPath: 'params.id', entityLabelPath: 'response.flockName' })
  @ApiOperation({ summary: 'Archive a flock' })
  async archive(@Param('id') id: string, @Request() req: any) {
    return this.flocksService.setStatus(id, 'archived', req.user.entityId);
  }

  @Delete(':id')
  @Roles(Role.FARM)
  @ApiOperation({ summary: 'Delete a flock (Farm only, own flocks)' })
  @ApiResponse({ status: 200, description: 'Flock deleted' })
  async delete(@Param('id') id: string, @Request() req: any) {
    const farmId = this.getFarmId(req);
    await this.flocksService.delete(id, farmId);
    return { message: 'Flock deleted successfully' };
  }
}
