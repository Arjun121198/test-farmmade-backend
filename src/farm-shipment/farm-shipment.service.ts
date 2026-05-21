import { BadRequestException, Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { FarmShipment, FarmShipmentDocument } from './schemas/farm-shipment.schema.js';
import { CreateFarmShipmentDto } from './dto/create-farm-shipment.dto.js';
import { UpdateFarmShipmentDto } from './dto/update-farm-shipment.dto.js';
import { ListFarmShipmentsQueryDto } from './dto/list-farm-shipments-query.dto.js';
import { InwardService } from '../inward/inward.service.js';
import { FlocksService } from '../flocks/flocks.service.js';
import { Role } from '../common/enums/role.enum.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';
import { buildShipmentQrData, buildShipmentQrBuffer } from './utils/qr-code.util.js';
import { InwardLog, InwardLogDocument } from '../inward/schemas/inward-log.schema.js';
import { GradeInLog, GradeInLogDocument } from '../grade-in/schemas/grade-in-log.schema.js';
import { GradeOutLog, GradeOutLogDocument } from '../grade-out/schemas/grade-out-log.schema.js';
import { OrderShipment, OrderShipmentDocument } from '../order-shipments/schemas/order-shipment.schema.js';

@Injectable()
export class FarmShipmentService {
  private readonly logger = new Logger(FarmShipmentService.name);

  constructor(
    @InjectModel(FarmShipment.name)
    private farmShipmentModel: Model<FarmShipmentDocument>,
    @InjectModel(InwardLog.name)
    private inwardLogModel: Model<InwardLogDocument>,
    @InjectModel(GradeInLog.name)
    private gradeInLogModel: Model<GradeInLogDocument>,
    @InjectModel(GradeOutLog.name)
    private gradeOutLogModel: Model<GradeOutLogDocument>,
    @InjectModel(OrderShipment.name)
    private orderShipmentModel: Model<OrderShipmentDocument>,
    private readonly inwardService: InwardService,
    private readonly flocksService: FlocksService,
  ) {}

  private async assertFlockBelongsToFarm(flockId: string, farmId: string): Promise<void> {
    if (!flockId) {
      throw new BadRequestException('flockId is required');
    }
    try {
      await this.flocksService.findById(flockId, farmId);
    } catch {
      throw new BadRequestException('Selected flock does not belong to your farm');
    }
  }

  private calculateTotalEggs(doc: any): number {
    return (doc.goodEgg || 0) +
      (doc.tableEgg || 0) +
      (doc.secondTableEgg || 0) +
      (doc.jumboEgg || 0) +
      (doc.crackEgg || 0) +
      (doc.dirtyEgg || 0) +
      (doc.pulletEgg || 0);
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

  async create(
    createDto: CreateFarmShipmentDto,
    farmId: string,
  ): Promise<FarmShipmentDocument> {
    await this.assertFlockBelongsToFarm(createDto.flockId, farmId);

    const shipment = new this.farmShipmentModel({
      ...createDto,
      farmId,
    });
    shipment.totalEggs = this.calculateTotalEggs(shipment);

    const saved = await shipment.save();    
    const shipmentUrl = buildShipmentQrData(saved._id.toString());
    const qrBuffer = await buildShipmentQrBuffer(shipmentUrl);
    saved.qrData = qrBuffer.toString('base64');
    await saved.save();
    this.logger.log(`Farm shipment created: ${saved._id} by farm ${farmId}`);
    return saved;
  }

  // Whitelisted sort fields and search fields shared by both role variants.
  // Keep this list narrow — anything user-controlled going into Mongoose's
  // `.sort()` or `$regex` should be explicitly opted-in here.
  private readonly LIST_ALLOWED_SORT_FIELDS = [
    'createdAt',
    'date',
    'totalEggs',
    'goodEgg',
    'tableEgg',
    'status',
  ];
  private readonly LIST_SEARCH_FIELDS = [
    'manualDcNo',
    'vehicleNo',
    'driverName',
    'supervisorName',
  ];
  private readonly LIST_POPULATE = [
    { path: 'farmId', select: 'name code' },
    { path: 'toFacilityId', select: 'name code' },
    { path: 'flockId', select: 'flockName status' },
  ];

  async listForFarm(
    farmId: string,
    query: ListFarmShipmentsQueryDto,
  ): Promise<PaginatedResponse<FarmShipmentDocument>> {
    return paginate<FarmShipmentDocument>({
      model: this.farmShipmentModel,
      filter: this.buildListFilter({ farmId: new Types.ObjectId(farmId) }, query),
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: this.LIST_ALLOWED_SORT_FIELDS,
      searchFields: this.LIST_SEARCH_FIELDS,
      dateField: 'date',
      populate: this.LIST_POPULATE,
    });
  }

  async listForInward(
    inwardId: string,
    query: ListFarmShipmentsQueryDto,
  ): Promise<PaginatedResponse<FarmShipmentDocument>> {
    const account = await this.inwardService.findById(inwardId);
    if (!account) {
      throw new ForbiddenException('Inward account not found');
    }

    const facilityId = this.getEntityId(account.facilityId);
    if (!facilityId) {
      throw new ForbiddenException('Inward account is not linked to a facility');
    }

    return paginate<FarmShipmentDocument>({
      model: this.farmShipmentModel,
      filter: this.buildListFilter(
        { toFacilityId: new Types.ObjectId(facilityId) },
        query,
      ),
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: this.LIST_ALLOWED_SORT_FIELDS,
      searchFields: this.LIST_SEARCH_FIELDS,
      dateField: 'date',
      populate: this.LIST_POPULATE,
    });
  }

  private buildListFilter(
    base: Record<string, any>,
    query: ListFarmShipmentsQueryDto,
  ): Record<string, any> {
    const filter: Record<string, any> = { ...base };
    if (query.status) filter.status = query.status;
    if (query.flockId) filter.flockId = new Types.ObjectId(query.flockId);
    if (query.toFacilityId) {
      filter.toFacilityId = new Types.ObjectId(query.toFacilityId);
    }
    return filter;
  }

  /**
   * Aggregate stats for the farm dashboard. One round-trip to MongoDB; no
   * documents flow back over the wire — only the totals.
   */
  async statsForFarm(farmId: string): Promise<{
    total: number;
    goodEggs: number;
    tableEggs: number;
    crackEggs: number;
    totalEggs: number;
  }> {
    const result = await this.farmShipmentModel
      .aggregate([
        { $match: { farmId: new Types.ObjectId(farmId) } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            goodEggs: { $sum: { $ifNull: ['$goodEgg', 0] } },
            tableEggs: { $sum: { $ifNull: ['$tableEgg', 0] } },
            crackEggs: { $sum: { $ifNull: ['$crackEgg', 0] } },
            totalEggs: { $sum: { $ifNull: ['$totalEggs', 0] } },
          },
        },
      ])
      .exec();

    const row = result[0] || {};
    return {
      total: row.total || 0,
      goodEggs: row.goodEggs || 0,
      tableEggs: row.tableEggs || 0,
      crackEggs: row.crackEggs || 0,
      totalEggs: row.totalEggs || 0,
    };
  }

  async findById(
    id: string,
    queryId: string,
    role: string = Role.FARM,
  ): Promise<FarmShipmentDocument> {
    const shipment = await this.farmShipmentModel
      .findById(id)
      .populate('farmId')
      .populate('toFacilityId')
      .populate('flockId');

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    if (role === Role.FARM) {
      const shipmentFarmId = this.getEntityId(shipment.farmId);
      if (shipmentFarmId !== queryId) {
        throw new ForbiddenException('You can only access your own shipments');
      }
    } else if (role === Role.INWARD) {
      const account = await this.inwardService.findById(queryId);
      const shipmentFacilityId = this.getEntityId(shipment.toFacilityId);
      const accountFacilityId = account ? this.getEntityId(account.facilityId) : null;

      if (!account || !shipmentFacilityId || !accountFacilityId || shipmentFacilityId !== accountFacilityId) {
        throw new ForbiddenException('You can only access shipments assigned to your facility');
      }
    }

    return shipment;
  }

  async update(
    id: string,
    updateDto: UpdateFarmShipmentDto,
    farmId: string,
  ): Promise<FarmShipmentDocument> {
    const shipment = await this.farmShipmentModel.findById(id);

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    if (shipment.farmId.toString() !== farmId) {
      throw new ForbiddenException('You can only update your own shipments');
    }

    if (updateDto.flockId && updateDto.flockId !== shipment.flockId?.toString()) {
      await this.assertFlockBelongsToFarm(updateDto.flockId, farmId);
    }

    Object.assign(shipment, updateDto);
    shipment.totalEggs = this.calculateTotalEggs(shipment);

    const updated = await shipment.save();

    this.logger.log(`Farm shipment updated: ${id}`);
    return updated;
  }

  async delete(id: string, farmId: string): Promise<void> {
    const shipment = await this.farmShipmentModel.findById(id);

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    if (shipment.farmId.toString() !== farmId) {
      throw new ForbiddenException('You can only delete your own shipments');
    }

    await this.farmShipmentModel.findByIdAndDelete(id);
    this.logger.log(`Farm shipment deleted: ${id}`);
  }

  async generateQRCode(id: string): Promise<Buffer> {
    const shipment = await this.farmShipmentModel.findById(id);
    if (!shipment) {
      throw new NotFoundException('Farm shipment not found');
    }
    const qrData = buildShipmentQrData(shipment._id.toString());
    try {
        const buffer = await buildShipmentQrBuffer(qrData);

        shipment.qrData = buffer.toString('base64');
        await shipment.save();

        return buffer;
    } catch (error) {
        this.logger.error(`QR generation failed for shipment ${id}`, error);
        throw new Error('Failed to generate QR');
    }
  }

  /**
   * Get full shipment details with all populated data and related logs (public, no auth required).
   * @deprecated Prefer getShipmentDetailsForRole for authenticated access with role-based filtering.
   */
  async getShipmentDetailsPublic(id: string): Promise<any> {
    return this.getShipmentDetailsForRole(id, Role.FACILITY);
  }

  /**
   * Returns shipment traceability data filtered by the caller's role,
   * with strict ownership enforcement.
   *
   * Field used per role:
   *   farm        → entityId  = farm._id          → must match shipment.farmId
   *   facility    → entityId  = facility._id       → must match shipment.toFacilityId
   *   inward /
   *   grade_in /
   *   grade_out /
   *   packing     → facilityId = facility._id      → must match shipment.toFacilityId
   *   super_admin → unrestricted
   *
   * For facility users, entityId IS the facility (no facilityId is stored on the user).
   * For operational users, facilityId IS the facility (entityId is the account record).
   */
  async getShipmentDetailsForRole(
    id: string,
    role: string,
    facilityId?: string,
    entityId?: string,
  ): Promise<any> {
    const shipment = await this.farmShipmentModel
      .findById(id)
      .select('-qrData')
      .populate('farmId', 'name code')
      .populate('toFacilityId', 'name code')
      .populate('flockId', 'flockName');

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    // ── Ownership enforcement ──────────────────────────────────────────────
    if (role === Role.FARM) {
      // farm user: entityId = farm._id
      const shipmentFarmId = this.getEntityId(shipment.farmId);
      if (!entityId || shipmentFarmId !== entityId) {
        throw new ForbiddenException('You are not authorised to view this shipment');
      }
    } else if (role === Role.FACILITY) {
      // facility user: entityId = facility._id (facilityId is not stored on the user)
      const shipmentFacilityId = this.getEntityId(shipment.toFacilityId);
      if (!entityId || shipmentFacilityId !== entityId) {
        throw new ForbiddenException('You are not authorised to view this shipment');
      }
    } else if (role !== Role.SUPER_ADMIN) {
      // inward / grade_in / grade_out / packing: facilityId = facility._id
      // (entityId on these users is the operational account _id, not the facility)
      const shipmentFacilityId = this.getEntityId(shipment.toFacilityId);
      if (!facilityId || shipmentFacilityId !== facilityId) {
        throw new ForbiddenException('You are not authorised to view this shipment');
      }
    }
    // ── End ownership enforcement ──────────────────────────────────────────

    const inwardLogs = await this.inwardLogModel
      .find({ shipmentId: id })
      .select('-__v')
      .lean();

    if (role === Role.FARM) {
      return {
        shipment,
        inward: inwardLogs,
        gradeIn: [],
        gradeOut: [],
        packing: [],
      };
    }

    const [gradeInLogs, gradeOutLogs] = await Promise.all([
      this.gradeInLogModel
        .find({ shipmentId: id })
        .select('-__v -inwardLogId')
        .lean(),

      this.gradeOutLogModel
        .find({ shipmentId: id })
        .select('-__v -gradeInLogId')
        .lean(),
    ]);

    const gradeOutIds = gradeOutLogs.map((g) => g._id);
    const packingEntries = gradeOutIds.length
      ? await this.orderShipmentModel
          .find({ 'gradeOutSelections.gradeOutLogId': { $in: gradeOutIds } })
          .populate('orderId', 'orderDate status productName locationName orderedEggQuantity orderPcs orderCase')
          .select('-__v')
          .lean()
      : [];

    return {
      shipment,
      inward: inwardLogs,
      gradeIn: gradeInLogs,
      gradeOut: gradeOutLogs,
      packing: packingEntries,
    };
  }
}
