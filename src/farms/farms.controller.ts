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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { FarmsService } from './farms.service.js';
import { CreateFarmDto } from './dto/create-farm.dto.js';
import { ListFarmsQueryDto } from './dto/list-farms-query.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';

@ApiTags('Farms')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('farms')
export class FarmsController {
  constructor(private readonly farmsService: FarmsService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'farms', action: ActivityAction.CREATE, entityIdPath: 'response.farm.id', entityLabelPath: 'response.farm.name' })
  @ApiOperation({
    summary: 'Create a new farm with auto-generated login account',
    description: 'Creates a farm and automatically generates a user account with FARM role, unique code, and password.',
  })
  @ApiResponse({ status: 201, description: 'Farm and account created successfully' })
  async create(@Body() createFarmDto: CreateFarmDto, @Request() req: any) {
    const result = await this.farmsService.create(createFarmDto, req.user.userId);
    return {
      message: 'Farm created with login account',
      farm: {
        id: result.farm._id,
        name: result.farm.name,
        code: result.farm.code,
        location: result.farm.location,
      },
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
    summary: 'List farms (paginated)',
    description:
      'Paginated list of farms. Supports search (name, code, location, contactPerson), sort (createdAt, name, code, isActive), and isActive / eggType filters.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of farms' })
  async findAll(@Query() query: ListFarmsQueryDto) {
    return this.farmsService.findAll(query);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get a farm by ID' })
  async findOne(@Param('id') id: string) {
    return this.farmsService.findById(id);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'farms', action: ActivityAction.UPDATE })
  @ApiOperation({ summary: 'Update a farm' })
  async update(
    @Param('id') id: string,
    @Body() updateFarmDto: Partial<CreateFarmDto>,
  ) {
    return this.farmsService.update(id, updateFarmDto);
  }

  @Patch(':id/deactivate')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Deactivate a farm' })
  async deactivate(@Param('id') id: string) {
    return this.farmsService.deactivate(id);
  }
}
