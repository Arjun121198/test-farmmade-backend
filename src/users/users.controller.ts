import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  UseGuards,
  Request,
  Query,
  NotFoundException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { UsersService } from './users.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { TrackActivity } from '../common/decorators/track-activity.decorator.js';
import { ActivityAction } from '../activity-log/schemas/activity-log.schema.js';
import { FacilitiesService } from '../facilities/facilities.service.js';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    @Inject(forwardRef(() => FacilitiesService))
    private readonly facilitiesService: FacilitiesService,
  ) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'users', action: ActivityAction.CREATE, entityIdPath: 'response.userId', entityLabelPath: 'response.userId' })
  @ApiOperation({
    summary: 'Create an operational role account (Inward, GradeIn, GradeOut, Packing)',
    description: 'Only requires facilityId and role. Auto-generates userId and password.',
  })
  @ApiResponse({ status: 201, description: 'Account created with generated credentials' })
  @ApiResponse({ status: 404, description: 'Facility not found' })
  async create(@Body() createUserDto: CreateUserDto, @Request() req: any) {
    // Resolve facility code from facilityId
    const facility = await this.facilitiesService.findById(createUserDto.facilityId);
    if (!facility) {
      throw new NotFoundException('Facility not found');
    }

    const result = await this.usersService.create(
      createUserDto,
      facility.code,
      req.user.userId,
    );

    return {
      message: 'Account created successfully',
      userId: result.user.userId,
      role: result.user.role,
      facilityId: result.user.facilityId,
      facilityCode: facility.code,
      generatedPassword: result.plainPassword,
      note: 'Save this password. It cannot be retrieved again.',
    };
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({
    summary: 'List users (paginated, Super Admin only)',
    description:
      'Paginated list of users. Supports search (userId, email, facilityCode), sort (createdAt, userId, role, isActive), and isActive / role / facilityId filters.',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of users' })
  async findAll(@Query() query: ListUsersQueryDto) {
    return this.usersService.findAll(query);
  }

  @Get('by-role')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get users by role' })
  @ApiQuery({ name: 'role', enum: Role })
  async findByRole(@Query('role') role: Role) {
    return this.usersService.findByRole(role);
  }

  @Get('by-facility/:facilityId')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get users by facility' })
  async findByFacility(@Param('facilityId') facilityId: string) {
    return this.usersService.findByFacility(facilityId);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get a user by ID' })
  async findOne(@Param('id') id: string) {
    return this.usersService.findById(id);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update user details (Super Admin only)' })
  async update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
    return this.usersService.updateUser(id, updateUserDto);
  }

  @Patch(':id/deactivate')
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'users', action: ActivityAction.DEACTIVATE })
  @ApiOperation({ summary: 'Deactivate a user' })
  async deactivate(@Param('id') id: string) {
    return this.usersService.deactivate(id);
  }

  @Patch(':id/activate')
  @Roles(Role.SUPER_ADMIN)
  @TrackActivity({ module: 'users', action: ActivityAction.ACTIVATE })
  @ApiOperation({ summary: 'Activate a user' })
  async activate(@Param('id') id: string) {
    return this.usersService.activate(id);
  }
}
