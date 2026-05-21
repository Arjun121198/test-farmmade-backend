import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Facility, FacilityDocument } from '../facilities/schemas/facility.schema.js';
import { FarmShipment, FarmShipmentDocument } from '../farm-shipment/schemas/farm-shipment.schema.js';
import { InwardLog, InwardLogDocument } from '../inward/schemas/inward-log.schema.js';
import { GradeInLog, GradeInLogDocument } from '../grade-in/schemas/grade-in-log.schema.js';
import { GradeOutLog, GradeOutLogDocument } from '../grade-out/schemas/grade-out-log.schema.js';
import { OrderShipment, OrderShipmentDocument } from '../order-shipments/schemas/order-shipment.schema.js';
import { CustomerOrder, CustomerOrderDocument } from '../customer-orders/schemas/customer-order.schema.js';
import { ListDashboardOrdersQueryDto } from './dto/list-dashboard-orders-query.dto.js';
import { ListDashboardShipmentEntriesQueryDto } from './dto/list-dashboard-shipment-entries-query.dto.js';
import {
  ListOpsFarmShipmentsQueryDto,
  ListOpsInwardLogsQueryDto,
  ListOpsGradeInLogsQueryDto,
  ListOpsGradeOutLogsQueryDto,
} from './dto/list-operations-query.dto.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Facility.name) private readonly facilityModel: Model<FacilityDocument>,
    @InjectModel(FarmShipment.name) private readonly farmShipmentModel: Model<FarmShipmentDocument>,
    @InjectModel(InwardLog.name) private readonly inwardLogModel: Model<InwardLogDocument>,
    @InjectModel(GradeInLog.name) private readonly gradeInLogModel: Model<GradeInLogDocument>,
    @InjectModel(GradeOutLog.name) private readonly gradeOutLogModel: Model<GradeOutLogDocument>,
    @InjectModel(OrderShipment.name) private readonly orderShipmentModel: Model<OrderShipmentDocument>,
    @InjectModel(CustomerOrder.name) private readonly customerOrderModel: Model<CustomerOrderDocument>,
  ) {}

  // GET /facility-pipeline — all facilities or one
  async getFacilityPipeline(facilityId?: string) {
    const facilityFilter = facilityId ? { _id: new Types.ObjectId(facilityId), isActive: true } : { isActive: true };
    const facilities = await this.facilityModel.find(facilityFilter).sort({ name: 1 }).lean().exec();

    const facilityIds = facilities.map((f) => f._id);
    const facilityMatch = facilityId
      ? { $match: { $expr: { $eq: ['$_fid', new Types.ObjectId(facilityId)] } } }
      : null;

    // Run all aggregations in parallel
    const [shipmentAgg, inwardAgg, gradeInAgg, gradeOutAgg] = await Promise.all([
      this.farmShipmentModel.aggregate([
        ...(facilityId ? [{ $match: { toFacilityId: new Types.ObjectId(facilityId) } }] : [{ $match: { toFacilityId: { $in: facilityIds } } }]),
        {
          $group: {
            _id: '$toFacilityId',
            total: { $sum: 1 },
            totalEggs: { $sum: { $ifNull: ['$totalEggs', 0] } },
            dispatched: { $sum: { $cond: [{ $eq: ['$status', 'dispatched'] }, 1, 0] } },
            delivered: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] } },
          },
        },
      ]),
      this.inwardLogModel.aggregate([
        ...(facilityId ? [{ $match: { facilityId: new Types.ObjectId(facilityId) } }] : [{ $match: { facilityId: { $in: facilityIds } } }]),
        {
          $group: {
            _id: '$facilityId',
            total: { $sum: 1 },
            totalReceivedEggs: { $sum: { $ifNull: ['$receivedEggs', 0] } },
          },
        },
      ]),
      this.gradeInLogModel.aggregate([
        ...(facilityId ? [{ $match: { facilityId: new Types.ObjectId(facilityId) } }] : [{ $match: { facilityId: { $in: facilityIds } } }]),
        {
          $group: {
            _id: '$facilityId',
            total: { $sum: 1 },
            totalHandlingEggs: { $sum: { $ifNull: ['$handlingEgg', 0] } },
          },
        },
      ]),
      this.gradeOutLogModel.aggregate([
        ...(facilityId ? [{ $match: { facilityId: new Types.ObjectId(facilityId) } }] : [{ $match: { facilityId: { $in: facilityIds } } }]),
        {
          $group: {
            _id: '$facilityId',
            total: { $sum: 1 },
            totalPackableEggs: { $sum: { $ifNull: ['$totalPackableEggs', 0] } },
            availableEggs: { $sum: { $ifNull: ['$availableEggs', 0] } },
            processed: { $sum: { $cond: [{ $eq: ['$status', 'grade_out_processed'] }, 1, 0] } },
            partiallyUsed: { $sum: { $cond: [{ $eq: ['$status', 'partially_used'] }, 1, 0] } },
            fullyUsed: { $sum: { $cond: [{ $eq: ['$status', 'fully_used'] }, 1, 0] } },
          },
        },
      ]),
    ]);

    // Order shipments — two-step: get gradeOutLog IDs per facility, then match shipments
    const orderShipmentMap: Record<string, any> = {};
    for (const fac of facilities) {
      const facId = fac._id.toString();
      const gradeOutLogIds = await this.gradeOutLogModel
        .find({ facilityId: fac._id })
        .select('_id')
        .lean()
        .exec();
      const logIds = gradeOutLogIds.map((l) => l._id);

      if (logIds.length === 0) {
        orderShipmentMap[facId] = { total: 0, draft: 0, partialComplete: 0, completed: 0, totalPackedEggs: 0 };
        continue;
      }

      const shipmentAggResult = await this.orderShipmentModel.aggregate([
        { $match: { 'gradeOutSelections.gradeOutLogId': { $in: logIds } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            totalPackedEggs: { $sum: { $ifNull: ['$packedEggQuantity', 0] } },
            draft: { $sum: { $cond: [{ $eq: ['$status', 'draft'] }, 1, 0] } },
            partialComplete: { $sum: { $cond: [{ $eq: ['$status', 'partial_complete'] }, 1, 0] } },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          },
        },
      ]);

      orderShipmentMap[facId] = shipmentAggResult[0] || { total: 0, draft: 0, partialComplete: 0, completed: 0, totalPackedEggs: 0 };
    }

    // Build lookup maps
    const toMap = (agg: any[]) => {
      const map: Record<string, any> = {};
      for (const item of agg) {
        map[item._id?.toString()] = item;
      }
      return map;
    };

    const shipmentMap = toMap(shipmentAgg);
    const inwardMap = toMap(inwardAgg);
    const gradeInMap = toMap(gradeInAgg);
    const gradeOutMap = toMap(gradeOutAgg);

    const emptyStage = (keys: string[]) => {
      const obj: Record<string, number> = {};
      for (const k of keys) obj[k] = 0;
      return obj;
    };

    return facilities.map((fac) => {
      const fid = fac._id.toString();
      const s = shipmentMap[fid] || emptyStage(['total', 'totalEggs', 'dispatched', 'delivered']);
      const i = inwardMap[fid] || emptyStage(['total', 'totalReceivedEggs']);
      const gi = gradeInMap[fid] || emptyStage(['total', 'totalHandlingEggs']);
      const go = gradeOutMap[fid] || emptyStage(['total', 'totalPackableEggs', 'availableEggs', 'processed', 'partiallyUsed', 'fullyUsed']);
      const os = orderShipmentMap[fid] || emptyStage(['total', 'totalPackedEggs', 'draft', 'partialComplete', 'completed']);

      return {
        facility: { _id: fac._id, name: fac.name, code: fac.code },
        pipeline: {
          farmShipments: { total: s.total, dispatched: s.dispatched, delivered: s.delivered, totalEggs: s.totalEggs },
          inwardLogs: { total: i.total, totalReceivedEggs: i.totalReceivedEggs },
          gradeInLogs: { total: gi.total, totalHandlingEggs: gi.totalHandlingEggs },
          gradeOutLogs: {
            total: go.total, processed: go.processed, partiallyUsed: go.partiallyUsed,
            fullyUsed: go.fullyUsed, totalPackableEggs: go.totalPackableEggs, availableEggs: go.availableEggs,
          },
          orderShipments: {
            total: os.total, draft: os.draft, partialComplete: os.partialComplete,
            completed: os.completed, totalPackedEggs: os.totalPackedEggs,
          },
        },
      };
    });
  }

  // GET /orders — paginated customer orders for dashboards
  async getAllOrders(query: ListDashboardOrdersQueryDto): Promise<PaginatedResponse<CustomerOrderDocument>> {
    const filter: Record<string, any> = {};
    if (query.status) filter.status = query.status;
    if (query.productId) filter.productId = new Types.ObjectId(query.productId);
    if (query.customerId) filter.customerId = new Types.ObjectId(query.customerId);

    return paginate<CustomerOrderDocument>({
      model: this.customerOrderModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'orderDate', 'mfgDate', 'orderPcs', 'orderedEggQuantity', 'status'],
      searchFields: ['productName', 'locationName'],
      dateField: 'orderDate',
    });
  }

  // GET /shipment-entries — paginated all order shipments (enriched with order details)
  async getAllShipmentEntries(query: ListDashboardShipmentEntriesQueryDto) {
    const filter: Record<string, any> = {};
    if (query.status) filter.status = query.status;

    return this.paginatedShipmentEntries(filter, query);
  }

  // GET /shipment-entries/facility/:facilityId — paginated, filtered by facility
  async getShipmentEntriesByFacility(
    facilityId: string,
    query: ListDashboardShipmentEntriesQueryDto,
  ) {
    const gradeOutLogIds = await this.gradeOutLogModel
      .find({ facilityId: new Types.ObjectId(facilityId) })
      .select('_id')
      .lean()
      .exec();
    const logIds = gradeOutLogIds.map((l) => l._id);

    if (logIds.length === 0) {
      return {
        data: [],
        meta: { total: 0, page: query.page, limit: query.limit, totalPages: 0, hasNext: false, hasPrev: false },
      };
    }

    const filter: Record<string, any> = {
      'gradeOutSelections.gradeOutLogId': { $in: logIds },
    };
    if (query.status) filter.status = query.status;

    return this.paginatedShipmentEntries(filter, query);
  }

  // Shared paginated path for both shipment-entry endpoints. Enrichment runs
  // only over the page (O(limit) parent-order lookups) instead of the whole
  // collection.
  private async paginatedShipmentEntries(
    filter: Record<string, any>,
    query: ListDashboardShipmentEntriesQueryDto,
  ) {
    const page = await paginate<OrderShipmentDocument>({
      model: this.orderShipmentModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'packedPcs', 'packedEggQuantity', 'status'],
      dateField: 'createdAt',
    });

    if (page.data.length === 0) return page;

    const orderIds = page.data.map((s: any) => s.orderId).filter(Boolean);
    const orders = await this.customerOrderModel
      .find({ _id: { $in: orderIds } })
      .lean()
      .exec();
    const ordersById = new Map(orders.map((o: any) => [o._id.toString(), o]));

    const enriched = page.data.map((s: any) => {
      const order = ordersById.get(s.orderId?.toString());
      return {
        ...s,
        orderDetails: order
          ? {
              locationName: order.locationName,
              productName: order.productName,
              orderPcs: order.orderPcs,
              orderCase: order.orderCase,
              orderedEggQuantity: order.orderedEggQuantity,
              orderDate: order.orderDate,
              orderStatus: order.status,
            }
          : null,
      };
    });

    return { ...page, data: enriched };
  }

  // ---- Operations tracker — per-tab paginated endpoints ----
  // Each tab is a separate paginated query so the UI can search/sort/filter
  // each independently rather than receiving 5 unfiltered arrays in one shot.

  async listOpsFarmShipments(
    facilityId: string | undefined,
    query: ListOpsFarmShipmentsQueryDto,
  ): Promise<PaginatedResponse<FarmShipmentDocument>> {
    const filter: Record<string, any> = {};
    if (facilityId) filter.toFacilityId = new Types.ObjectId(facilityId);
    if (query.farmId) filter.farmId = new Types.ObjectId(query.farmId);
    if (query.eggType) filter.eggType = query.eggType;
    if (query.status) filter.status = query.status;

    return paginate<FarmShipmentDocument>({
      model: this.farmShipmentModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'date', 'totalEggs', 'goodEgg', 'tableEgg', 'status'],
      searchFields: ['flockName', 'manualDcNo', 'vehicleNo', 'driverName'],
      dateField: 'date',
      populate: [
        { path: 'farmId', select: 'name code' },
        { path: 'toFacilityId', select: 'name code' },
        { path: 'flockId', select: 'flockName' },
      ],
    });
  }

  async listOpsInwardLogs(
    facilityId: string | undefined,
    query: ListOpsInwardLogsQueryDto,
  ): Promise<PaginatedResponse<InwardLogDocument>> {
    const filter: Record<string, any> = {};
    if (facilityId) filter.facilityId = new Types.ObjectId(facilityId);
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
        { path: 'farmId', select: 'name code' },
        { path: 'facilityId', select: 'name code' },
      ],
    });
  }

  async listOpsGradeInLogs(
    facilityId: string | undefined,
    query: ListOpsGradeInLogsQueryDto,
  ): Promise<PaginatedResponse<GradeInLogDocument>> {
    const filter: Record<string, any> = {};
    if (facilityId) filter.facilityId = new Types.ObjectId(facilityId);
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
        { path: 'farmId', select: 'name code' },
        { path: 'facilityId', select: 'name code' },
      ],
    });
  }

  async listOpsGradeOutLogs(
    facilityId: string | undefined,
    query: ListOpsGradeOutLogsQueryDto,
  ): Promise<PaginatedResponse<GradeOutLogDocument>> {
    const filter: Record<string, any> = {};
    if (facilityId) filter.facilityId = new Types.ObjectId(facilityId);
    if (query.farmId) filter.farmId = new Types.ObjectId(query.farmId);
    if (query.eggType) filter.eggType = query.eggType;
    if (query.status) filter.status = query.status;

    return paginate<GradeOutLogDocument>({
      model: this.gradeOutLogModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'date', 'totalPackableEggs', 'damagedEggs', 'rejectionEggs', 'handlingEgg', 'status'],
      searchFields: ['flockName', 'manualDcNo', 'gradeBy', 'inChargeStaff'],
      dateField: 'date',
      populate: [
        { path: 'farmId', select: 'name code' },
        { path: 'facilityId', select: 'name code' },
      ],
    });
  }

}
