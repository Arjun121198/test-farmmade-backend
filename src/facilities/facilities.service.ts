import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Facility, FacilityDocument } from './schemas/facility.schema.js';
import { CreateFacilityDto } from './dto/create-facility.dto.js';
import { ListFacilitiesQueryDto } from './dto/list-facilities-query.dto.js';
import { UsersService } from '../users/users.service.js';
import { Role } from '../common/enums/role.enum.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';

@Injectable()
export class FacilitiesService {
  private readonly logger = new Logger(FacilitiesService.name);

  constructor(
    @InjectModel(Facility.name) private facilityModel: Model<FacilityDocument>,
    @Inject(forwardRef(() => UsersService))
    private readonly usersService: UsersService,
  ) {}

  async create(
    createFacilityDto: CreateFacilityDto,
    createdBy?: string,
  ): Promise<{ facility: FacilityDocument; credentials: { userId: string; password: string } }> {
    const count = await this.facilityModel.countDocuments();
    const code = `F${String(count + 1).padStart(3, '0')}`;

    const facility = new this.facilityModel({
      ...createFacilityDto,
      code,
      createdBy,
    });

    const savedFacility = await facility.save();
    this.logger.log(`Facility created: ${code} - ${createFacilityDto.name}`);

    // Auto-create user account for this facility
    const userResult = await this.usersService.createForEntity(
      Role.FACILITY,
      savedFacility._id.toString(),
      code,
      createdBy,
    );

    return {
      facility: savedFacility,
      credentials: {
        userId: userResult.user.userId,
        password: userResult.plainPassword,
      },
    };
  }

  async findAll(query: ListFacilitiesQueryDto): Promise<PaginatedResponse<FacilityDocument>> {
    const filter: Record<string, any> = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive;

    return paginate<FacilityDocument>({
      model: this.facilityModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'name', 'code', 'isActive'],
      searchFields: ['name', 'code'],
      collation: { locale: 'en', strength: 2 },
    });
  }

  async findById(id: string): Promise<FacilityDocument | null> {
    return this.facilityModel.findById(id);
  }

  async findByCode(code: string): Promise<FacilityDocument | null> {
    return this.facilityModel.findOne({ code });
  }

  async update(
    id: string,
    updateDto: Partial<CreateFacilityDto>,
  ): Promise<FacilityDocument | null> {
    return this.facilityModel.findByIdAndUpdate(id, updateDto, { new: true });
  }

  async deactivate(id: string): Promise<FacilityDocument | null> {
    return this.facilityModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
  }

  async delete(id: string): Promise<FacilityDocument | null> {
    return this.facilityModel.findByIdAndDelete(id);
  }
}
