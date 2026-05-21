import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { TraceabilityService } from './traceability.service.js';
import {
  CreateTraceabilityRecordDto,
  AddStageDto,
} from './dto/create-traceability-record.dto.js';
import { TraceabilityStatus } from './schemas/traceability-record.schema.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';

@ApiTags('Traceability')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('traceability')
export class TraceabilityController {
  constructor(private readonly traceabilityService: TraceabilityService) {}

  @Post()
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a traceability record' })
  @ApiResponse({ status: 201, description: 'Traceability record created' })
  async create(
    @Body() createDto: CreateTraceabilityRecordDto,
    @Request() req: any,
  ) {
    return this.traceabilityService.create(createDto, req.user.userId);
  }

  @Patch(':batchId/stage')
  @Roles(Role.SUPER_ADMIN, Role.INWARD, Role.GRADE_IN, Role.GRADE_OUT, Role.PACKING)
  @ApiOperation({ summary: 'Add a stage to a traceability record' })
  @ApiResponse({ status: 200, description: 'Stage added successfully' })
  async addStage(
    @Param('batchId') batchId: string,
    @Body() addStageDto: AddStageDto,
  ) {
    return this.traceabilityService.addStage(batchId, addStageDto);
  }

  @Patch(':batchId/status')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update traceability record status' })
  @ApiQuery({ name: 'status', enum: TraceabilityStatus })
  async updateStatus(
    @Param('batchId') batchId: string,
    @Query('status') status: TraceabilityStatus,
  ) {
    return this.traceabilityService.updateStatus(batchId, status);
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'List all traceability records' })
  @ApiResponse({ status: 200, description: 'List of traceability records' })
  async findAll() {
    return this.traceabilityService.findAll();
  }

  @Get('by-status')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get traceability records by status' })
  @ApiQuery({ name: 'status', enum: TraceabilityStatus })
  async findByStatus(@Query('status') status: TraceabilityStatus) {
    return this.traceabilityService.findByStatus(status);
  }

  @Get('batch/:batchId')
  @Roles(Role.SUPER_ADMIN, Role.INWARD, Role.GRADE_IN, Role.GRADE_OUT, Role.PACKING)
  @ApiOperation({ summary: 'Get a traceability record by batch ID' })
  async findByBatch(@Param('batchId') batchId: string) {
    return this.traceabilityService.findByBatchId(batchId);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get a traceability record by ID' })
  async findOne(@Param('id') id: string) {
    return this.traceabilityService.findById(id);
  }
}
