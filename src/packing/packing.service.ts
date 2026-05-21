import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PackingAccount, PackingAccountDocument } from './schemas/packing-account.schema.js';
import { CreatePackingAccountDto } from './dto/create-packing-account.dto.js';
import { UsersService } from '../users/users.service.js';
import { FacilitiesService } from '../facilities/facilities.service.js';
import { Role } from '../common/enums/role.enum.js';
import { ListRoleAccountsQueryDto } from '../common/dto/list-role-accounts-query.dto.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';

@Injectable()
export class PackingService {
  private readonly logger = new Logger(PackingService.name);

  constructor(
    @InjectModel(PackingAccount.name)
    private packingAccountModel: Model<PackingAccountDocument>,
    private readonly usersService: UsersService,
    private readonly facilitiesService: FacilitiesService,
  ) {}

  async create(
    createDto: CreatePackingAccountDto,
    createdBy?: string,
  ): Promise<{
    account: PackingAccountDocument;
    credentials: { userId: string; password: string };
  }> {
    const facility = await this.facilitiesService.findById(createDto.facilityId);
    if (!facility) {
      throw new NotFoundException('Facility not found');
    }

    const count = await this.packingAccountModel.countDocuments();
    const code = `PACK${String(count + 1).padStart(3, '0')}`;

    const userResult = await this.usersService.createForEntity(
      Role.PACKING,
      '',
      facility.code,
      createdBy,
    );

    const account = new this.packingAccountModel({
      facilityId: createDto.facilityId,
      code,
      userId: userResult.user.userId,
      createdBy,
    });

    const savedAccount = await account.save();

    await this.usersService.updateEntityId(
      userResult.user._id.toString(),
      savedAccount._id.toString(),
      createDto.facilityId,
    );

    this.logger.log(`Packing account created: ${code} (${userResult.user.userId})`);

    return {
      account: savedAccount,
      credentials: {
        userId: userResult.user.userId,
        password: userResult.plainPassword,
      },
    };
  }

  async findAll(query: ListRoleAccountsQueryDto): Promise<PaginatedResponse<PackingAccountDocument>> {
    const filter: Record<string, any> = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive;
    if (query.facilityId) filter.facilityId = new Types.ObjectId(query.facilityId);

    return paginate<PackingAccountDocument>({
      model: this.packingAccountModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'code', 'userId', 'isActive'],
      searchFields: ['code', 'userId'],
      populate: [{ path: 'facilityId', select: 'name code' }],
      collation: { locale: 'en', strength: 2 },
    });
  }

  async findByFacility(facilityId: string): Promise<PackingAccountDocument[]> {
    return this.packingAccountModel.find({ facilityId }).exec();
  }

  async findById(id: string): Promise<PackingAccountDocument | null> {
    return this.packingAccountModel.findById(id).populate('facilityId');
  }

  async deactivate(id: string): Promise<PackingAccountDocument | null> {
    return this.packingAccountModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
  }
}
