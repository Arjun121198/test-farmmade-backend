import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  TraceabilityRecord,
  TraceabilityRecordDocument,
  TraceabilityStatus,
} from './schemas/traceability-record.schema.js';
import { CreateTraceabilityRecordDto, AddStageDto } from './dto/create-traceability-record.dto.js';

@Injectable()
export class TraceabilityService {
  private readonly logger = new Logger(TraceabilityService.name);

  constructor(
    @InjectModel(TraceabilityRecord.name)
    private traceModel: Model<TraceabilityRecordDocument>,
  ) {}

  async create(
    createDto: CreateTraceabilityRecordDto,
    createdBy?: string,
  ): Promise<TraceabilityRecordDocument> {
    const record = new this.traceModel({
      ...createDto,
      createdBy,
    });

    const saved = await record.save();
    this.logger.log(`Traceability record created: ${createDto.batchId}`);
    return saved;
  }

  async addStage(
    batchId: string,
    addStageDto: AddStageDto,
  ): Promise<TraceabilityRecordDocument> {
    const record = await this.traceModel.findOne({ batchId });
    if (!record) {
      throw new NotFoundException(`Traceability record not found for batch: ${batchId}`);
    }

    record.stages.push({
      stage: addStageDto.stage,
      logId: addStageDto.logId,
      timestamp: new Date(addStageDto.timestamp),
      performedBy: addStageDto.performedBy,
      remarks: addStageDto.remarks,
    });

    const saved = await record.save();
    this.logger.log(`Stage added to batch ${batchId}: ${addStageDto.stage}`);
    return saved;
  }

  async updateStatus(
    batchId: string,
    status: TraceabilityStatus,
  ): Promise<TraceabilityRecordDocument> {
    const record = await this.traceModel.findOneAndUpdate(
      { batchId },
      { status },
      { new: true },
    );

    if (!record) {
      throw new NotFoundException(`Traceability record not found for batch: ${batchId}`);
    }

    return record;
  }

  async findAll(): Promise<TraceabilityRecordDocument[]> {
    return this.traceModel
      .find()
      .populate('farmId')
      .populate('facilityId')
      .populate('customerId')
      .exec();
  }

  async findByBatchId(batchId: string): Promise<TraceabilityRecordDocument | null> {
    return this.traceModel
      .findOne({ batchId })
      .populate('farmId')
      .populate('facilityId')
      .populate('customerId');
  }

  async findByStatus(status: TraceabilityStatus): Promise<TraceabilityRecordDocument[]> {
    return this.traceModel
      .find({ status })
      .populate('farmId')
      .populate('facilityId')
      .populate('customerId')
      .exec();
  }

  async findById(id: string): Promise<TraceabilityRecordDocument | null> {
    return this.traceModel
      .findById(id)
      .populate('farmId')
      .populate('facilityId')
      .populate('customerId');
  }
}
