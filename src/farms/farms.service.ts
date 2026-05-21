import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Farm, FarmDocument } from './schemas/farm.schema.js';
import { CreateFarmDto } from './dto/create-farm.dto.js';
import { ListFarmsQueryDto } from './dto/list-farms-query.dto.js';
import { UsersService } from '../users/users.service.js';
import { Role } from '../common/enums/role.enum.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';

@Injectable()
export class FarmsService {
  private readonly logger = new Logger(FarmsService.name);

  constructor(
    @InjectModel(Farm.name) private farmModel: Model<FarmDocument>,
    private readonly usersService: UsersService,
  ) {}

  async create(
    createFarmDto: CreateFarmDto,
    createdBy?: string,
  ): Promise<{ farm: FarmDocument; credentials: { userId: string; password: string } }> {
    const count = await this.farmModel.countDocuments();
    const code = `FARM${String(count + 1).padStart(3, '0')}`;

    const farm = new this.farmModel({
      ...createFarmDto,
      code,
      createdBy,
    });

    const savedFarm = await farm.save();
    this.logger.log(`Farm created: ${code} - ${createFarmDto.name}`);

    // Auto-create user account for this farm
    const userResult = await this.usersService.createForEntity(
      Role.FARM,
      savedFarm._id.toString(),
      undefined,
      createdBy,
    );

    return {
      farm: savedFarm,
      credentials: {
        userId: userResult.user.userId,
        password: userResult.plainPassword,
      },
    };
  }

  async findAll(query: ListFarmsQueryDto): Promise<PaginatedResponse<FarmDocument>> {
    const filter: Record<string, any> = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive;
    if (query.eggType) filter.eggType = query.eggType;

    return paginate<FarmDocument>({
      model: this.farmModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'name', 'code', 'isActive'],
      searchFields: ['name', 'code', 'location', 'contactPerson'],
      collation: { locale: 'en', strength: 2 },
    });
  }

  async findById(id: string): Promise<FarmDocument | null> {
    return this.farmModel.findById(id);
  }

  async update(
    id: string,
    updateDto: Partial<CreateFarmDto>,
  ): Promise<FarmDocument | null> {
    return this.farmModel.findByIdAndUpdate(id, updateDto, { new: true });
  }

  async deactivate(id: string): Promise<FarmDocument | null> {
    return this.farmModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
  }
}
