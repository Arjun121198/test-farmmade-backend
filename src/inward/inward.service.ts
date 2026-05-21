import { Injectable, Logger, NotFoundException, ForbiddenException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { InwardAccount, InwardAccountDocument } from './schemas/inward-account.schema.js';
import { InwardLog, InwardLogDocument } from './schemas/inward-log.schema.js';
import { FarmShipment, FarmShipmentDocument } from '../farm-shipment/schemas/farm-shipment.schema.js';
import { CreateInwardAccountDto } from './dto/create-inward-account.dto.js';
import { CreateInwardLogDto } from './dto/create-inward-log.dto.js';
import { ListInwardLogsQueryDto } from './dto/list-inward-logs-query.dto.js';
import { ListRoleAccountsQueryDto } from '../common/dto/list-role-accounts-query.dto.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';
import { UsersService } from '../users/users.service.js';
import { FacilitiesService } from '../facilities/facilities.service.js';
import { Role } from '../common/enums/role.enum.js';
import { ShipmentStatus } from '../common/enums/shipment-status.enum.js';
import { InwardLogStatus } from '../common/enums/inward-log-status.enum.js';

@Injectable()
export class InwardService {
  private readonly logger = new Logger(InwardService.name);

  constructor(
    @InjectModel(InwardAccount.name)
    private inwardAccountModel: Model<InwardAccountDocument>,
    @InjectModel(InwardLog.name)
    private inwardLogModel: Model<InwardLogDocument>,
    @InjectModel(FarmShipment.name)
    private farmShipmentModel: Model<FarmShipmentDocument>,
    private readonly usersService: UsersService,
    private readonly facilitiesService: FacilitiesService,
  ) {}

  private getEntityId(value: unknown): string | null {
    if (!value) {
      return null;
    }

    if (typeof value === 'string') {
      return value;
    }

    if (value instanceof Types.ObjectId) {
      return value.toString();
    }

    if (typeof value === 'object' && '_id' in value) {
      return this.getEntityId((value as { _id?: unknown })._id);
    }

    return null;
  }

  async create(
    createDto: CreateInwardAccountDto,
    createdBy?: string,
  ): Promise<{
    account: InwardAccountDocument;
    credentials: { userId: string; password: string };
  }> {
    // Resolve facility
    const facility = await this.facilitiesService.findById(createDto.facilityId);
    if (!facility) {
      throw new NotFoundException('Facility not found');
    }

    // Auto-generate code
    const count = await this.inwardAccountModel.countDocuments();
    const code = `INW${String(count + 1).padStart(3, '0')}`;

    // Create user account
    const userResult = await this.usersService.createForEntity(
      Role.INWARD,
      '', // entityId will be set after saving
      facility.code,
      createdBy,
    );

    // Save inward account record
    const account = new this.inwardAccountModel({
      facilityId: createDto.facilityId,
      code,
      userId: userResult.user.userId,
      createdBy,
    });

    const savedAccount = await account.save();

    // Update user's entityId
    await this.usersService.updateEntityId(
      userResult.user._id.toString(),
      savedAccount._id.toString(),
      createDto.facilityId,
    );

    this.logger.log(`Inward account created: ${code} (${userResult.user.userId})`);

    return {
      account: savedAccount,
      credentials: {
        userId: userResult.user.userId,
        password: userResult.plainPassword,
      },
    };
  }

  async createLog(
    inwardAccountId: string,
    createDto: CreateInwardLogDto,
    createdBy: string,
  ): Promise<InwardLogDocument> {
    const account = await this.inwardAccountModel.findById(inwardAccountId);
    if (!account) {
      throw new NotFoundException('Inward account not found');
    }

    const shipment = await this.farmShipmentModel.findById(createDto.shipmentId);
    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    if (shipment.status === ShipmentStatus.DELIVERED) {
      throw new ConflictException('Shipment has already been received');
    }

    if (createDto.receivedEggs > shipment.totalEggs) {
      throw new BadRequestException('Received quantity cannot exceed transit quantity');
    }

    const shipmentFacilityId = this.getEntityId(shipment.toFacilityId);
    const accountFacilityId = this.getEntityId(account.facilityId);

    if (!shipmentFacilityId || !accountFacilityId || shipmentFacilityId !== accountFacilityId) {
      throw new ForbiddenException('Cannot receive a shipment not assigned to your facility');
    }

    const log = new this.inwardLogModel({
      ...createDto,
      inwardAccountId,
      facilityId: account.facilityId,
      status: InwardLogStatus.INWARD_PROCESSED,
      createdBy,
    });

    const savedLog = await log.save();

    shipment.status = ShipmentStatus.DELIVERED;
    await shipment.save();

    this.logger.log(`Inward log created for shipment ${shipment._id} by ${createdBy}`);
    return savedLog;
  }

  async findAll(query: ListRoleAccountsQueryDto): Promise<PaginatedResponse<InwardAccountDocument>> {
    const filter: Record<string, any> = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive;
    if (query.facilityId) filter.facilityId = new Types.ObjectId(query.facilityId);

    return paginate<InwardAccountDocument>({
      model: this.inwardAccountModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'code', 'userId', 'isActive'],
      searchFields: ['code', 'userId'],
      populate: [{ path: 'facilityId', select: 'name code' }],
      collation: { locale: 'en', strength: 2 },
    });
  }

  async findLogsByAccount(
    inwardAccountId: string,
    query: ListInwardLogsQueryDto,
  ): Promise<PaginatedResponse<InwardLogDocument>> {
    const account = await this.inwardAccountModel.findById(inwardAccountId);
    if (!account) {
      throw new NotFoundException('Inward account not found');
    }

    const filter: Record<string, any> = {
      inwardAccountId: new Types.ObjectId(inwardAccountId),
    };
    if (query.farmId) filter.farmId = new Types.ObjectId(query.farmId);
    if (query.eggType) filter.eggType = query.eggType;

    return paginate<InwardLogDocument>({
      model: this.inwardLogModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'date', 'receivedEggs', 'transitEggs'],
      searchFields: ['flockName', 'manualDcNo', 'receivedBy', 'vehicleNo', 'driverName'],
      dateField: 'date',
      populate: [
        { path: 'shipmentId', select: 'manualDcNo' },
        { path: 'farmId', select: 'name code' },
      ],
    });
  }

  async findByFacility(facilityId: string): Promise<InwardAccountDocument[]> {
    return this.inwardAccountModel.find({ facilityId }).exec();
  }

  async findById(id: string): Promise<InwardAccountDocument | null> {
    return this.inwardAccountModel.findById(id).populate('facilityId');
  }

  async deactivate(id: string): Promise<InwardAccountDocument | null> {
    return this.inwardAccountModel.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true },
    );
  }

  async updateLog(
    id: string,
    data: { receivedEggs?: number; receivedBy?: string },
    user: any,
  ): Promise<InwardLogDocument> {
    const log = await this.inwardLogModel.findById(id);
    if (!log) throw new NotFoundException('Inward log not found');

    const update: any = {};
    if (data.receivedEggs !== undefined) {
      if (data.receivedEggs < 0) throw new BadRequestException('Received eggs cannot be negative');
      update.receivedEggs = data.receivedEggs;
    }
    if (data.receivedBy) update.receivedBy = data.receivedBy;

    const updated = await this.inwardLogModel.findByIdAndUpdate(id, update, { new: true });
    return updated!;
  }

  async voidLog(id: string): Promise<{ message: string }> {
    const log = await this.inwardLogModel.findById(id);
    if (!log) throw new NotFoundException('Inward log not found');

    // Revert the shipment status back to dispatched
    if (log.shipmentId) {
      await this.farmShipmentModel.findByIdAndUpdate(
        log.shipmentId,
        { $set: { status: ShipmentStatus.DISPATCHED } },
      );
    }

    await this.inwardLogModel.findByIdAndDelete(id);
    return { message: 'Inward log voided and shipment status reverted to dispatched' };
  }
}
