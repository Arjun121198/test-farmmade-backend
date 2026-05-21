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
  Delete,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { FacilitiesService } from './facilities.service.js';
import { CreateFacilityDto } from './dto/create-facility.dto.js';
import { ListFacilitiesQueryDto } from './dto/list-facilities-query.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Facilities')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('facilities')
export class FacilitiesController {
  constructor(private readonly facilitiesService: FacilitiesService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'facilities', action: ActivityAction.CREATE, entityIdPath: 'response.facility.id', entityLabelPath: 'response.facility.name' })
  @ApiOperation({
    summary: 'Create a new facility with auto-generated login account',
    description: 'Creates a facility and automatically generates a user account with FACILITY role, unique code, and password.',
  })
  @ApiResponse({ status: 201, description: 'Facility and account created successfully' })
  async create(@Body() createFacilityDto: CreateFacilityDto, @Request() req: any) {
    const result = await this.facilitiesService.create(createFacilityDto, req.user.userId);
    return {
      message: 'Facility created with login account',
      facility: {
        id: result.facility._id,
        name: result.facility.name,
        code: result.facility.code,
      },
      loginCredentials: {
        userId: result.credentials.userId,
        password: result.credentials.password,
        note: 'Save these credentials. The password cannot be retrieved again.',
      },
    };
  }

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.FARM)
  @ApiOperation({
    summary: 'List facilities (paginated)',
    description:
      'Paginated list of facilities. Supports search (name, code), sort (createdAt, name, code, isActive), and the isActive filter.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of facilities' })
  async findAll(@Query() query: ListFacilitiesQueryDto) {
    return this.facilitiesService.findAll(query);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get a facility by ID' })
  async findOne(@Param('id') id: string) {
    return this.facilitiesService.findById(id);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'facilities', action: ActivityAction.UPDATE })
  @ApiOperation({ summary: 'Update a facility' })
  async update(
    @Param('id') id: string,
    @Body() updateFacilityDto: Partial<CreateFacilityDto>,
  ) {
    return this.facilitiesService.update(id, updateFacilityDto);
  }

  @Patch(':id/deactivate')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Deactivate a facility' })
  async deactivate(@Param('id') id: string) {
    return this.facilitiesService.deactivate(id);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete a facility' })
  async remove(@Param('id') id: string) {
    // Implement soft delete if needed, or permanently delete
    return this.facilitiesService.delete(id); // For now, just deactivate
  } 
}
