import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Flock, FlockDocument } from './schemas/flock.schema.js';
import { CreateFlockDto } from './dto/create-flock.dto.js';
import { UpdateFlockDto } from './dto/update-flock.dto.js';
import { ListFlocksQueryDto } from './dto/list-flocks-query.dto.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';

@Injectable()
export class FlocksService {
  private readonly logger = new Logger(FlocksService.name);

  constructor(
    @InjectModel(Flock.name)
    private flockModel: Model<FlockDocument>,
  ) {}

  async create(createDto: CreateFlockDto, farmId: string): Promise<FlockDocument> {
    const flock = new this.flockModel({
      ...createDto,
      farmId,
    });
    const saved = await flock.save();
    this.logger.log(`Flock created: ${saved._id} by farm ${farmId}`);
    return saved;
  }

  async findAllByFarm(
    farmId: string,
    query: ListFlocksQueryDto,
  ): Promise<PaginatedResponse<FlockDocument>> {
    const filter: Record<string, any> = {
      farmId: new Types.ObjectId(farmId),
    };
    if (query.status) filter.status = query.status;

    return paginate<FlockDocument>({
      model: this.flockModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'flockName', 'status'],
      searchFields: ['flockName'],
      collation: { locale: 'en', strength: 2 },
    });
  }

  async findById(id: string, farmId: string): Promise<FlockDocument> {
    const flock = await this.flockModel.findById(id).populate('farmId');

    if (!flock) {
      throw new NotFoundException('Flock not found');
    }

    if (flock.farmId._id?.toString() !== farmId && flock.farmId.toString() !== farmId) {
      throw new ForbiddenException('You can only access your own flocks');
    }

    return flock;
  }

  async update(id: string, updateDto: UpdateFlockDto, farmId: string): Promise<FlockDocument> {
    const flock = await this.flockModel.findById(id);

    if (!flock) {
      throw new NotFoundException('Flock not found');
    }

    if (flock.farmId.toString() !== farmId) {
      throw new ForbiddenException('You can only update your own flocks');
    }

    Object.assign(flock, updateDto);
    const updated = await flock.save();

    this.logger.log(`Flock updated: ${id}`);
    return updated;
  }

  async setStatus(id: string, status: string, farmEntityId?: string): Promise<FlockDocument> {
    const filter: any = { _id: id };
    // Farm role can only modify their own flocks
    if (farmEntityId) {
      filter.farmId = farmEntityId;
    }
    const updated = await this.flockModel.findOneAndUpdate(
      filter,
      { status },
      { new: true },
    );
    if (!updated) {
      throw new NotFoundException('Flock not found or access denied');
    }
    return updated;
  }

  async delete(id: string, farmId: string): Promise<void> {
    const flock = await this.flockModel.findById(id);

    if (!flock) {
      throw new NotFoundException('Flock not found');
    }

    if (flock.farmId.toString() !== farmId) {
      throw new ForbiddenException('You can only delete your own flocks');
    }

    await this.flockModel.findByIdAndDelete(id);
    this.logger.log(`Flock deleted: ${id}`);
  }
}
