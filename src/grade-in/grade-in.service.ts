import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { GradeInAccount, GradeInAccountDocument } from './schemas/grade-in-account.schema.js';
import { GradeInLog, GradeInLogDocument } from './schemas/grade-in-log.schema.js';
import { CreateGradeInAccountDto } from './dto/create-grade-in-account.dto.js';
import { CreateGradeInLogDto } from './dto/create-grade-in-log.dto.js';
import { ListGradeInLogsQueryDto } from './dto/list-grade-in-logs-query.dto.js';
import { ListGradeInInwardQueueQueryDto } from './dto/list-grade-in-inward-queue-query.dto.js';
import { ListRoleAccountsQueryDto } from '../common/dto/list-role-accounts-query.dto.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';
import { UsersService } from '../users/users.service.js';
import { FacilitiesService } from '../facilities/facilities.service.js';
import { Role } from '../common/enums/role.enum.js';
import { InwardLog, InwardLogDocument } from '../inward/schemas/inward-log.schema.js';
import { InwardLogStatus } from '../common/enums/inward-log-status.enum.js';
import { GradeInLogStatus } from '../common/enums/grade-in-log-status.enum.js';

type GradeInProgress = {
  processedEggs: number;
  entryCount: number;
};

type GradeInQueueItem = {
  _id: string;
  shipmentId: unknown;
  facilityId: unknown;
  date: Date;
  farmId: unknown;
  flockName: string;
  manualDcNo?: string;
  eggType: string;
  receivedEggs: number;
  receivedBy: string;
  status: string;
  processedEggs: number;
  remainingEggs: number;
  gradeInEntryCount: number;
};

@Injectable()
export class GradeInService {
  private readonly logger = new Logger(GradeInService.name);

  constructor(
    @InjectModel(GradeInAccount.name)
    private gradeInAccountModel: Model<GradeInAccountDocument>,
    @InjectModel(GradeInLog.name)
    private gradeInLogModel: Model<GradeInLogDocument>,
    @InjectModel(InwardLog.name)
    private inwardLogModel: Model<InwardLogDocument>,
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

  private async findAccountOrFail(gradeInAccountId: string): Promise<GradeInAccountDocument> {
    const account = await this.gradeInAccountModel.findById(gradeInAccountId);
    if (!account) {
      throw new NotFoundException('Grade In account not found');
    }

    return account;
  }

  private async findActionableInwardLogOrFail(
    gradeInAccountId: string,
    inwardLogId: string,
  ): Promise<InwardLogDocument> {
    const account = await this.findAccountOrFail(gradeInAccountId);
    const inwardLog = await this.inwardLogModel
      .findById(inwardLogId)
      .populate('shipmentId', 'manualDcNo')
      .populate('farmId', 'name code')
      .exec();

    if (!inwardLog) {
      throw new NotFoundException('Inward log not found');
    }

    const inwardFacilityId = this.getEntityId(inwardLog.facilityId);
    const accountFacilityId = this.getEntityId(account.facilityId);

    if (!inwardFacilityId || !accountFacilityId || inwardFacilityId !== accountFacilityId) {
      throw new ForbiddenException('You can only access inward logs assigned to your facility');
    }

    if (
      inwardLog.status !== InwardLogStatus.INWARD_PROCESSED &&
      inwardLog.status !== 'delivered'
    ) {
      throw new ConflictException('This inward log is not ready for grade in');
    }

    return inwardLog;
  }

  private async getProgressMap(inwardLogIds: string[]): Promise<Map<string, GradeInProgress>> {
    if (inwardLogIds.length === 0) {
      return new Map();
    }

    const logs = await this.gradeInLogModel
      .find({ inwardLogId: { $in: inwardLogIds } })
      .select('inwardLogId ungradedEggCount handlingEgg')
      .lean()
      .exec();

    const progressMap = new Map<string, GradeInProgress>();

    for (const log of logs) {
      const inwardLogId = this.getEntityId(log.inwardLogId);
      if (!inwardLogId) {
        continue;
      }

      const current = progressMap.get(inwardLogId) ?? { processedEggs: 0, entryCount: 0 };
      current.processedEggs += this.getProcessedEggCount(Number(log.handlingEgg) || 0);
      current.entryCount += 1;
      progressMap.set(inwardLogId, current);
    }

    return progressMap;
  }

  private async getInwardLogProgress(inwardLogId: string): Promise<GradeInProgress> {
    const progressMap = await this.getProgressMap([inwardLogId]);
    return progressMap.get(inwardLogId) ?? { processedEggs: 0, entryCount: 0 };
  }

  private getProcessedEggCount(handlingEgg: number): number {
    return Math.max(handlingEgg, 0);
  }

  private buildQueueItem(
    inwardLog: InwardLogDocument,
    progress: GradeInProgress,
  ): GradeInQueueItem {
    const receivedEggs = Number(inwardLog.receivedEggs) || 0;
    const processedEggs = progress.processedEggs;
    const remainingEggs = Math.max(receivedEggs - processedEggs, 0);

    return {
      _id: inwardLog._id.toString(),
      shipmentId: inwardLog.shipmentId,
      facilityId: this.getEntityId(inwardLog.facilityId) ?? '',
      date: inwardLog.date,
      farmId: inwardLog.farmId,
      flockName: inwardLog.flockName,
      manualDcNo: inwardLog.manualDcNo,
      eggType: inwardLog.eggType,
      receivedEggs,
      receivedBy: inwardLog.receivedBy,
      status: inwardLog.status,
      processedEggs,
      remainingEggs,
      gradeInEntryCount: progress.entryCount,
    };
  }

  async create(
    createDto: CreateGradeInAccountDto,
    createdBy?: string,
  ): Promise<{
    account: GradeInAccountDocument;
    credentials: { userId: string; password: string };
  }> {
    const facility = await this.facilitiesService.findById(createDto.facilityId);
    if (!facility) {
      throw new NotFoundException('Facility not found');
    }

    const count = await this.gradeInAccountModel.countDocuments();
    const code = `GIN${String(count + 1).padStart(3, '0')}`;

    const userResult = await this.usersService.createForEntity(
      Role.GRADE_IN,
      '',
      facility.code,
      createdBy,
    );

    const account = new this.gradeInAccountModel({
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

    this.logger.log(`Grade In account created: ${code} (${userResult.user.userId})`);

    return {
      account: savedAccount,
      credentials: {
        userId: userResult.user.userId,
        password: userResult.plainPassword,
      },
    };
  }

  async findAll(query: ListRoleAccountsQueryDto): Promise<PaginatedResponse<GradeInAccountDocument>> {
    const filter: Record<string, any> = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive;
    if (query.facilityId) filter.facilityId = new Types.ObjectId(query.facilityId);

    return paginate<GradeInAccountDocument>({
      model: this.gradeInAccountModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'code', 'userId', 'isActive'],
      searchFields: ['code', 'userId'],
      populate: [{ path: 'facilityId', select: 'name code' }],
      collation: { locale: 'en', strength: 2 },
    });
  }

  async findPendingInwardLogs(
    gradeInAccountId: string,
    query: ListGradeInInwardQueueQueryDto,
  ): Promise<PaginatedResponse<GradeInQueueItem>> {
    const account = await this.findAccountOrFail(gradeInAccountId);
    const accountFacilityId = this.getEntityId(account.facilityId);

    if (!accountFacilityId) {
      throw new ForbiddenException('Grade In account is not linked to a facility');
    }

    const filter: Record<string, any> = {
      facilityId: new Types.ObjectId(accountFacilityId),
      status: { $in: [InwardLogStatus.INWARD_PROCESSED, 'delivered'] },
    };
    if (query.farmId) filter.farmId = new Types.ObjectId(query.farmId);
    if (query.eggType) filter.eggType = query.eggType;

    const page = await paginate<InwardLogDocument>({
      model: this.inwardLogModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'date', 'receivedEggs'],
      searchFields: ['flockName', 'manualDcNo', 'receivedBy'],
      dateField: 'date',
      populate: [
        { path: 'shipmentId', select: 'manualDcNo' },
        { path: 'farmId', select: 'name code' },
      ],
    });

    // Enrich the current page with grade-in progress (cheap — runs over
    // page-sized id list, not the whole collection).
    const ids = page.data.map((d: any) => d._id.toString());
    const progressMap = await this.getProgressMap(ids);
    const enriched = page.data.map((doc: any) =>
      this.buildQueueItem(
        doc as InwardLogDocument,
        progressMap.get(doc._id.toString()) ?? { processedEggs: 0, entryCount: 0 },
      ),
    );

    return { data: enriched, meta: page.meta };
  }

  async findPendingInwardLogById(
    gradeInAccountId: string,
    inwardLogId: string,
  ): Promise<GradeInQueueItem> {
    const inwardLog = await this.findActionableInwardLogOrFail(gradeInAccountId, inwardLogId);
    const progress = await this.getInwardLogProgress(inwardLog._id.toString());
    const queueItem = this.buildQueueItem(inwardLog, progress);

    if (queueItem.remainingEggs <= 0) {
      throw new ConflictException('All eggs from this inward log have already been processed');
    }

    return queueItem;
  }

  async createLog(
    gradeInAccountId: string,
    createDto: CreateGradeInLogDto,
    createdBy: string,
  ): Promise<{ log: GradeInLogDocument; remainingEggs: number }> {
    const account = await this.findAccountOrFail(gradeInAccountId);
    const inwardLog = await this.findActionableInwardLogOrFail(
      gradeInAccountId,
      createDto.inwardLogId,
    );
    const progress = await this.getInwardLogProgress(inwardLog._id.toString());
    const remainingEggs = Math.max((Number(inwardLog.receivedEggs) || 0) - progress.processedEggs, 0);

    if (remainingEggs <= 0) {
      throw new ConflictException('All eggs from this inward log have already been processed');
    }

    if (createDto.ungradedEggCount > remainingEggs) {
      throw new BadRequestException(
        'Ungraded egg count cannot exceed the remaining inward quantity',
      );
    }

    if (createDto.handlingEgg > createDto.ungradedEggCount) {
      throw new BadRequestException(
        'Handling egg count cannot exceed the ungraded egg count',
      );
    }

    const shipmentId = this.getEntityId(inwardLog.shipmentId);
    const farmId = this.getEntityId(inwardLog.farmId);

    if (!shipmentId || !farmId) {
      throw new BadRequestException('Inward log is missing required shipment references');
    }

    const gradeInLog = new this.gradeInLogModel({
      inwardLogId: inwardLog._id,
      shipmentId,
      gradeInAccountId,
      facilityId: account.facilityId,
      farmId,
      date: createDto.date,
      flockName: inwardLog.flockName,
      manualDcNo: inwardLog.manualDcNo,
      eggType: inwardLog.eggType,
      inwardReceivedEggs: inwardLog.receivedEggs,
      ungradedEggCount: createDto.ungradedEggCount,
      handlingEgg: createDto.handlingEgg,
      gradeBy: createDto.gradeBy,
      inChargeStaff: createDto.inChargeStaff,
      status: GradeInLogStatus.GRADE_IN_PROCESSED,
      createdBy,
    });

    const savedLog = await gradeInLog.save();
    this.logger.log(`Grade In log created for inward log ${inwardLog._id} by ${createdBy}`);

    const currentEntryProcessedEggs = this.getProcessedEggCount(
      Number(createDto.handlingEgg) || 0,
    );

    return {
      log: savedLog,
      remainingEggs: Math.max(remainingEggs - currentEntryProcessedEggs, 0),
    };
  }

  async findLogsByAccount(
    gradeInAccountId: string,
    query: ListGradeInLogsQueryDto,
  ): Promise<PaginatedResponse<GradeInLogDocument>> {
    await this.findAccountOrFail(gradeInAccountId);

    const filter: Record<string, any> = {
      gradeInAccountId: new Types.ObjectId(gradeInAccountId),
    };
    if (query.farmId) filter.farmId = new Types.ObjectId(query.farmId);
    if (query.eggType) filter.eggType = query.eggType;

    return paginate<GradeInLogDocument>({
      model: this.gradeInLogModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'date', 'handlingEgg', 'inwardReceivedEggs', 'ungradedEggCount'],
      searchFields: ['flockName', 'manualDcNo', 'gradeBy', 'inChargeStaff'],
      dateField: 'date',
      populate: [
        { path: 'shipmentId', select: 'manualDcNo' },
        { path: 'farmId', select: 'name code' },
        { path: 'inwardLogId', select: 'date receivedEggs status manualDcNo' },
      ],
    });
  }

  async findByFacility(facilityId: string): Promise<GradeInAccountDocument[]> {
    return this.gradeInAccountModel.find({ facilityId }).exec();
  }

  async findById(id: string): Promise<GradeInAccountDocument | null> {
    return this.gradeInAccountModel.findById(id).populate('facilityId');
  }

  async deactivate(id: string): Promise<GradeInAccountDocument | null> {
    return this.gradeInAccountModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
  }

  async updateLog(
    id: string,
    data: { ungradedEggCount?: number; handlingEgg?: number; gradeBy?: string; inChargeStaff?: string },
    user: any,
  ): Promise<GradeInLogDocument> {
    const log = await this.gradeInLogModel.findById(id);
    if (!log) throw new NotFoundException('Grade-in log not found');

    const update: any = {};
    if (data.ungradedEggCount !== undefined) {
      if (data.ungradedEggCount < 0) throw new BadRequestException('Ungraded egg count cannot be negative');
      update.ungradedEggCount = data.ungradedEggCount;
    }
    if (data.handlingEgg !== undefined) {
      if (data.handlingEgg < 0) throw new BadRequestException('Handling egg count cannot be negative');
      update.handlingEgg = data.handlingEgg;
    }
    if (data.gradeBy) update.gradeBy = data.gradeBy;
    if (data.inChargeStaff) update.inChargeStaff = data.inChargeStaff;

    const updated = await this.gradeInLogModel.findByIdAndUpdate(id, update, { new: true });
    return updated!;
  }

  async voidLog(id: string): Promise<{ message: string }> {
    const log = await this.gradeInLogModel.findById(id);
    if (!log) throw new NotFoundException('Grade-in log not found');

    await this.gradeInLogModel.findByIdAndDelete(id);
    return { message: 'Grade-in log voided successfully' };
  }
}
