import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { GradeOutAccount, GradeOutAccountDocument } from './schemas/grade-out-account.schema.js';
import { GradeOutLog, GradeOutLogDocument } from './schemas/grade-out-log.schema.js';
import { CreateGradeOutAccountDto } from './dto/create-grade-out-account.dto.js';
import { CreateGradeOutLogDto } from './dto/create-grade-out-log.dto.js';
import { ListGradeOutLogsQueryDto } from './dto/list-grade-out-logs-query.dto.js';
import { ListGradeOutQueueQueryDto } from './dto/list-grade-out-queue-query.dto.js';
import { ListRoleAccountsQueryDto } from '../common/dto/list-role-accounts-query.dto.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';
import { UsersService } from '../users/users.service.js';
import { FacilitiesService } from '../facilities/facilities.service.js';
import { Role } from '../common/enums/role.enum.js';
import { GradeInLog, GradeInLogDocument } from '../grade-in/schemas/grade-in-log.schema.js';
import { GradeInLogStatus } from '../common/enums/grade-in-log-status.enum.js';
import { GradeOutLogStatus } from '../common/enums/grade-out-log-status.enum.js';

type GradeOutQueueItem = {
  _id: string;
  shipmentId: unknown;
  facilityId: string;
  date: Date;
  farmId: unknown;
  flockName: string;
  manualDcNo?: string;
  eggType: string;
  handlingEgg: number;
  gradeBy: string;
  inChargeStaff: string;
  status: string;
  // Number of grade-out entries already created against this grade-in log.
  gradeOutEntryCount: number;
  // handlingEgg minus the sum of (totalPackableEggs + rejectionEggs) across
  // every prior grade-out entry. 0 means the grade-in log is fully drained.
  remainingHandlingEggs: number;
  // Aggregate totals across all prior grade-out entries (for display).
  totalPackableEggs: number;
  damagedEggs: number;
  isGradeOutCompleted: boolean;
};

type GradeOutAggregate = {
  count: number;
  totalPackableEggs: number;
  rejectionEggs: number;
};

@Injectable()
export class GradeOutService implements OnModuleInit {
  private readonly logger = new Logger(GradeOutService.name);

  constructor(
    @InjectModel(GradeOutAccount.name)
    private gradeOutAccountModel: Model<GradeOutAccountDocument>,
    @InjectModel(GradeOutLog.name)
    private gradeOutLogModel: Model<GradeOutLogDocument>,
    @InjectModel(GradeInLog.name)
    private gradeInLogModel: Model<GradeInLogDocument>,
    private readonly usersService: UsersService,
    private readonly facilitiesService: FacilitiesService,
  ) {}

  // Multi-grade-out per grade-in was originally blocked by a unique index on
  // gradeInLogId. Dropping the @Prop's `unique: true` does not retroactively
  // remove the index from the live database, so we clean it up on boot.
  // Idempotent: only acts if the legacy unique index is still present.
  async onModuleInit(): Promise<void> {
    try {
      const indexes = await this.gradeOutLogModel.collection.indexes();
      const stale = indexes.find(
        (idx) => idx.name === 'gradeInLogId_1' && idx.unique === true,
      );
      if (stale) {
        await this.gradeOutLogModel.collection.dropIndex('gradeInLogId_1');
        this.logger.log(
          'Dropped legacy unique index gradeInLogId_1 on grade_out_logs (multi-grade-out support).',
        );
      }
    } catch (err) {
      this.logger.warn(
        `Failed to reconcile grade_out_logs indexes: ${(err as Error).message}`,
      );
    }
  }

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

  private async findAccountOrFail(gradeOutAccountId: string): Promise<GradeOutAccountDocument> {
    const account = await this.gradeOutAccountModel.findById(gradeOutAccountId);
    if (!account) {
      throw new NotFoundException('Grade Out account not found');
    }

    return account;
  }

  private async getGradeOutAggregateMap(
    gradeInLogIds: Types.ObjectId[],
  ): Promise<Map<string, GradeOutAggregate>> {
    if (gradeInLogIds.length === 0) {
      return new Map();
    }

    const existingGradeOutLogs = await this.gradeOutLogModel
      .find({ gradeInLogId: { $in: gradeInLogIds } })
      .select('gradeInLogId totalPackableEggs damagedEggs rejectionEggs')
      .lean()
      .exec();

    const map = new Map<string, GradeOutAggregate>();
    for (const log of existingGradeOutLogs) {
      const id = this.getEntityId(log.gradeInLogId);
      if (!id) continue;
      const aggregate = map.get(id) ?? { count: 0, totalPackableEggs: 0, rejectionEggs: 0 };
      aggregate.count += 1;
      aggregate.totalPackableEggs += Number(log.totalPackableEggs) || 0;
      // Legacy logs only have damagedEggs (no explicit rejectionEggs); fall back
      // so the consumed-eggs math stays consistent across pre/post migration.
      aggregate.rejectionEggs +=
        Number((log as any).rejectionEggs ?? log.damagedEggs ?? 0) || 0;
      map.set(id, aggregate);
    }
    return map;
  }

  private getRemainingHandlingEggs(
    handlingEgg: number,
    aggregate?: GradeOutAggregate,
  ): number {
    const consumed = (aggregate?.totalPackableEggs || 0) + (aggregate?.rejectionEggs || 0);
    return Math.max(handlingEgg - consumed, 0);
  }

  private async findActionableGradeInLogOrFail(
    gradeOutAccountId: string,
    gradeInLogId: string,
  ): Promise<GradeInLogDocument> {
    const account = await this.findAccountOrFail(gradeOutAccountId);
    const gradeInLog = await this.gradeInLogModel
      .findById(gradeInLogId)
      .populate('shipmentId', 'manualDcNo')
      .populate('farmId', 'name code')
      .exec();

    if (!gradeInLog) {
      throw new NotFoundException('Grade In log not found');
    }

    const accountFacilityId = this.getEntityId(account.facilityId);
    const gradeInFacilityId = this.getEntityId(gradeInLog.facilityId);

    if (!accountFacilityId || !gradeInFacilityId || accountFacilityId !== gradeInFacilityId) {
      throw new ForbiddenException('You can only access Grade In logs assigned to your facility');
    }

    if (gradeInLog.status !== GradeInLogStatus.GRADE_IN_PROCESSED) {
      throw new ConflictException('This Grade In log is not ready for Grade Out');
    }

    if ((Number(gradeInLog.handlingEgg) || 0) <= 0) {
      throw new ConflictException('This Grade In log has no handling eggs available for Grade Out');
    }

    return gradeInLog;
  }

  private buildQueueItem(
    gradeInLog: GradeInLogDocument,
    aggregate?: GradeOutAggregate,
  ): GradeOutQueueItem {
    const handlingEgg = Number(gradeInLog.handlingEgg) || 0;
    const remaining = this.getRemainingHandlingEggs(handlingEgg, aggregate);
    const count = aggregate?.count || 0;

    return {
      _id: gradeInLog._id.toString(),
      shipmentId: gradeInLog.shipmentId,
      facilityId: this.getEntityId(gradeInLog.facilityId) ?? '',
      date: gradeInLog.date,
      farmId: gradeInLog.farmId,
      flockName: gradeInLog.flockName,
      manualDcNo: gradeInLog.manualDcNo,
      eggType: gradeInLog.eggType,
      handlingEgg,
      gradeBy: gradeInLog.gradeBy,
      inChargeStaff: gradeInLog.inChargeStaff,
      status: gradeInLog.status,
      gradeOutEntryCount: count,
      remainingHandlingEggs: remaining,
      totalPackableEggs: aggregate?.totalPackableEggs || 0,
      damagedEggs: aggregate?.rejectionEggs || 0,
      isGradeOutCompleted: count > 0 && remaining <= 0,
    };
  }

  private getTotalPackableEggs(createDto: CreateGradeOutLogDto): number {
    return [
      createDto.lane1,
      createDto.lane2,
      createDto.lane3,
      createDto.lane4,
      createDto.lane5,
      createDto.lane6,
    ].reduce((sum, value) => sum + (Number(value) || 0), 0);
  }

  async create(
    createDto: CreateGradeOutAccountDto,
    createdBy?: string,
  ): Promise<{
    account: GradeOutAccountDocument;
    credentials: { userId: string; password: string };
  }> {
    const facility = await this.facilitiesService.findById(createDto.facilityId);
    if (!facility) {
      throw new NotFoundException('Facility not found');
    }

    const count = await this.gradeOutAccountModel.countDocuments();
    const code = `GOUT${String(count + 1).padStart(3, '0')}`;

    const userResult = await this.usersService.createForEntity(
      Role.GRADE_OUT,
      '',
      facility.code,
      createdBy,
    );

    const account = new this.gradeOutAccountModel({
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

    this.logger.log(`Grade Out account created: ${code} (${userResult.user.userId})`);

    return {
      account: savedAccount,
      credentials: {
        userId: userResult.user.userId,
        password: userResult.plainPassword,
      },
    };
  }

  async findAll(query: ListRoleAccountsQueryDto): Promise<PaginatedResponse<GradeOutAccountDocument>> {
    const filter: Record<string, any> = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive;
    if (query.facilityId) filter.facilityId = new Types.ObjectId(query.facilityId);

    return paginate<GradeOutAccountDocument>({
      model: this.gradeOutAccountModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'code', 'userId', 'isActive'],
      searchFields: ['code', 'userId'],
      populate: [{ path: 'facilityId', select: 'name code' }],
      collation: { locale: 'en', strength: 2 },
    });
  }

  async findPendingGradeInLogs(
    gradeOutAccountId: string,
    query: ListGradeOutQueueQueryDto,
  ): Promise<PaginatedResponse<GradeOutQueueItem>> {
    const account = await this.findAccountOrFail(gradeOutAccountId);
    const accountFacilityId = this.getEntityId(account.facilityId);

    if (!accountFacilityId) {
      throw new ForbiddenException('Grade Out account is not linked to a facility');
    }

    const filter: Record<string, any> = {
      facilityId: new Types.ObjectId(accountFacilityId),
      status: GradeInLogStatus.GRADE_IN_PROCESSED,
      handlingEgg: { $gt: 0 },
    };
    if (query.farmId) filter.farmId = new Types.ObjectId(query.farmId);
    if (query.eggType) filter.eggType = query.eggType;

    const page = await paginate<GradeInLogDocument>({
      model: this.gradeInLogModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'date', 'handlingEgg'],
      searchFields: ['flockName', 'manualDcNo', 'gradeBy'],
      dateField: 'date',
      populate: [
        { path: 'shipmentId', select: 'manualDcNo' },
        { path: 'farmId', select: 'name code' },
      ],
    });

    // Enrich the page with aggregate progress (counts + sum of consumed eggs).
    const ids = page.data.map((d: any) => d._id);
    const aggregateMap = await this.getGradeOutAggregateMap(ids);
    const enriched = page.data.map((doc: any) =>
      this.buildQueueItem(doc as GradeInLogDocument, aggregateMap.get(doc._id.toString())),
    );

    return { data: enriched, meta: page.meta };
  }

  async findPendingGradeInLogById(
    gradeOutAccountId: string,
    gradeInLogId: string,
  ): Promise<GradeOutQueueItem> {
    const gradeInLog = await this.findActionableGradeInLogOrFail(gradeOutAccountId, gradeInLogId);
    const aggregateMap = await this.getGradeOutAggregateMap([gradeInLog._id]);
    const aggregate = aggregateMap.get(gradeInLog._id.toString());
    const remaining = this.getRemainingHandlingEggs(
      Number(gradeInLog.handlingEgg) || 0,
      aggregate,
    );

    if (remaining <= 0) {
      throw new ConflictException(
        'All handling eggs from this Grade In log have already been grade-out processed',
      );
    }

    return this.buildQueueItem(gradeInLog, aggregate);
  }

  async createLog(
    gradeOutAccountId: string,
    createDto: CreateGradeOutLogDto,
    createdBy: string,
  ): Promise<{
    log: GradeOutLogDocument;
    totalPackableEggs: number;
    damagedEggs: number;
    rejectionEggs: number;
    remainingHandlingEggs: number;
  }> {
    const account = await this.findAccountOrFail(gradeOutAccountId);
    const gradeInLog = await this.findActionableGradeInLogOrFail(
      gradeOutAccountId,
      createDto.gradeInLogId,
    );

    const shipmentId = this.getEntityId(gradeInLog.shipmentId);
    const farmId = this.getEntityId(gradeInLog.farmId);

    if (!shipmentId || !farmId) {
      throw new BadRequestException('Grade In log is missing required shipment references');
    }

    const handlingEgg = Number(gradeInLog.handlingEgg) || 0;
    const totalPackableEggs = this.getTotalPackableEggs(createDto);
    const rejectionEggs = Math.max(Number(createDto.rejectionEggs) || 0, 0);
    const eggsConsumedThisEntry = totalPackableEggs + rejectionEggs;

    if (eggsConsumedThisEntry <= 0) {
      throw new BadRequestException(
        'At least one of the lane totals or rejection eggs must be greater than zero',
      );
    }

    // Aggregate prior grade-out entries to validate against the remaining
    // capacity rather than the original handlingEgg total.
    const aggregateMap = await this.getGradeOutAggregateMap([gradeInLog._id]);
    const aggregate = aggregateMap.get(gradeInLog._id.toString());
    const remainingBefore = this.getRemainingHandlingEggs(handlingEgg, aggregate);

    if (remainingBefore <= 0) {
      throw new ConflictException(
        'All handling eggs from this Grade In log have already been grade-out processed',
      );
    }

    if (eggsConsumedThisEntry > remainingBefore) {
      throw new BadRequestException(
        `Lane total (${totalPackableEggs}) plus rejection eggs (${rejectionEggs}) exceeds remaining handling eggs (${remainingBefore})`,
      );
    }

    const gradeOutLog = new this.gradeOutLogModel({
      gradeInLogId: gradeInLog._id,
      shipmentId,
      gradeOutAccountId,
      facilityId: account.facilityId,
      farmId,
      date: createDto.date,
      flockName: gradeInLog.flockName,
      manualDcNo: gradeInLog.manualDcNo,
      eggType: gradeInLog.eggType,
      handlingEgg,
      gradeBy: gradeInLog.gradeBy,
      inChargeStaff: createDto.inChargeStaff,
      lane1: createDto.lane1,
      lane2: createDto.lane2,
      lane3: createDto.lane3,
      lane4: createDto.lane4,
      lane5: createDto.lane5,
      lane6: createDto.lane6,
      totalPackableEggs,
      rejectionEggs,
      // Mirror rejectionEggs onto damagedEggs so legacy consumers (operations
      // tracker columns, log lists, dashboard aggregates) keep working.
      damagedEggs: rejectionEggs,
      usedEggs: 0,
      availableEggs: totalPackableEggs,
      status: GradeOutLogStatus.GRADE_OUT_PROCESSED,
      createdBy,
    });

    const savedLog = await gradeOutLog.save();
    const remainingAfter = remainingBefore - eggsConsumedThisEntry;
    this.logger.log(
      `Grade Out log created for Grade In log ${gradeInLog._id} by ${createdBy}; ` +
        `consumed ${eggsConsumedThisEntry} (${totalPackableEggs} packable + ${rejectionEggs} rejection), ` +
        `remaining ${remainingAfter}`,
    );

    return {
      log: savedLog,
      totalPackableEggs,
      damagedEggs: rejectionEggs,
      rejectionEggs,
      remainingHandlingEggs: remainingAfter,
    };
  }

  async findLogsByAccount(
    gradeOutAccountId: string,
    query: ListGradeOutLogsQueryDto,
  ): Promise<PaginatedResponse<GradeOutLogDocument>> {
    await this.findAccountOrFail(gradeOutAccountId);

    const filter: Record<string, any> = {
      gradeOutAccountId: new Types.ObjectId(gradeOutAccountId),
    };
    if (query.farmId) filter.farmId = new Types.ObjectId(query.farmId);
    if (query.eggType) filter.eggType = query.eggType;
    if (query.status) filter.status = query.status;

    return paginate<GradeOutLogDocument>({
      model: this.gradeOutLogModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: [
        'createdAt',
        'date',
        'totalPackableEggs',
        'damagedEggs',
        'rejectionEggs',
        'handlingEgg',
        'status',
      ],
      searchFields: ['flockName', 'manualDcNo', 'gradeBy', 'inChargeStaff'],
      dateField: 'date',
      populate: [
        { path: 'shipmentId', select: 'manualDcNo' },
        { path: 'farmId', select: 'name code' },
        { path: 'gradeInLogId', select: 'date handlingEgg gradeBy status manualDcNo' },
      ],
    });
  }

  async findByFacility(facilityId: string): Promise<GradeOutAccountDocument[]> {
    return this.gradeOutAccountModel.find({ facilityId }).exec();
  }

  async findById(id: string): Promise<GradeOutAccountDocument | null> {
    return this.gradeOutAccountModel.findById(id).populate('facilityId');
  }

  async deactivate(id: string): Promise<GradeOutAccountDocument | null> {
    return this.gradeOutAccountModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
  }

  async updateLog(
    id: string,
    data: { inChargeStaff?: string; gradeBy?: string },
    user: any,
  ): Promise<GradeOutLogDocument> {
    const log = await this.gradeOutLogModel.findById(id);
    if (!log) throw new NotFoundException('Grade-out log not found');

    const update: any = {};
    if (data.inChargeStaff) update.inChargeStaff = data.inChargeStaff;
    if (data.gradeBy) update.gradeBy = data.gradeBy;

    const updated = await this.gradeOutLogModel.findByIdAndUpdate(id, update, { new: true });
    return updated!;
  }

  async voidGradeOutLog(id: string): Promise<{ message: string }> {
    const log = await this.gradeOutLogModel.findById(id);
    if (!log) throw new NotFoundException('Grade-out log not found');

    if (log.usedEggs > 0) {
      throw new BadRequestException(
        `Cannot void this grade-out log: ${log.usedEggs} eggs have already been used in packing. Void the packing entries first.`,
      );
    }

    await this.gradeOutLogModel.findByIdAndDelete(id);
    return { message: 'Grade-out log voided successfully' };
  }
}
