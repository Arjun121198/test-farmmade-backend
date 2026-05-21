import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CustomerOrder, CustomerOrderDocument } from '../customer-orders/schemas/customer-order.schema.js';
import { GradeOutLog, GradeOutLogDocument } from '../grade-out/schemas/grade-out-log.schema.js';
import { Farm, FarmDocument } from '../farms/schemas/farm.schema.js';
import { ProductMaster, ProductMasterDocument } from '../product-master/schemas/product-master.schema.js';
import { OrderShipment, OrderShipmentDocument } from './schemas/order-shipment.schema.js';
import { OrderShipmentStatus } from './schemas/order-shipment.schema.js';
import { CreateOrderShipmentDto } from './dto/create-order-shipment.dto.js';
import { ListPackingOrdersQueryDto } from './dto/list-packing-orders-query.dto.js';
import { ListOrderShipmentsQueryDto } from './dto/list-order-shipments-query.dto.js';
import { CustomerOrderStatus } from '../common/enums/customer-order-status.enum.js';
import { GradeOutLogStatus } from '../common/enums/grade-out-log-status.enum.js';
import { paginate } from '../common/utils/paginate.js';

@Injectable()
export class OrderShipmentsService {
  constructor(
    @InjectModel(OrderShipment.name)
    private readonly shipmentModel: Model<OrderShipmentDocument>,
    @InjectModel(CustomerOrder.name)
    private readonly customerOrderModel: Model<CustomerOrderDocument>,
    @InjectModel(GradeOutLog.name)
    private readonly gradeOutLogModel: Model<GradeOutLogDocument>,
    @InjectModel(Farm.name)
    private readonly farmModel: Model<FarmDocument>,
    @InjectModel(ProductMaster.name)
    private readonly productMasterModel: Model<ProductMasterDocument>,
  ) {}

  // GET /orders — paginated list of customer orders for packing view
  async getAllOrders(query: ListPackingOrdersQueryDto) {
    const filter: Record<string, any> = {};
    if (query.status) filter.status = query.status;
    if (query.productId) filter.productId = new Types.ObjectId(query.productId);
    if (query.customerId) filter.customerId = new Types.ObjectId(query.customerId);

    return paginate({
      model: this.customerOrderModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'orderDate', 'mfgDate', 'orderPcs', 'orderedEggQuantity', 'status'],
      searchFields: ['productName', 'locationName'],
      dateField: 'orderDate',
    });
  }

  // GET /orders/:orderId — order detail + all shipments (completed + draft)
  async getOrderDetail(orderId: string) {
    const order = await this.customerOrderModel.findById(orderId).lean().exec();
    if (!order) throw new NotFoundException('Order not found');

    const allShipments = await this.shipmentModel
      .find({ orderId: new Types.ObjectId(orderId) })
      .sort({ createdAt: 1 })
      .lean()
      .exec();

    // Separate completed shipments from draft
    const completedShipments = allShipments.filter(
      (s) => s.status === OrderShipmentStatus.COMPLETED || s.status === OrderShipmentStatus.PARTIAL_COMPLETE,
    );
    const draftShipment = allShipments.find((s) => s.status === OrderShipmentStatus.DRAFT) || null;

    // Calculate already-fulfilled totals from completed shipments
    const fulfilledSummary = {
      totalPackedEggs: 0,
      totalPackedPcs: 0,
      totalPackedCase: 0,
      shipmentCount: completedShipments.length,
    };
    for (const s of completedShipments) {
      fulfilledSummary.totalPackedEggs += s.packedEggQuantity || 0;
      fulfilledSummary.totalPackedPcs += s.packedPcs || 0;
      fulfilledSummary.totalPackedCase += s.packedCase || 0;
    }

    return {
      order,
      completedShipments,
      draftShipment,
      fulfilledSummary,
    };
  }

  // GET /farms — list all active farms
  async getAllFarms() {
    return this.farmModel
      .find({ isActive: true })
      .sort({ name: 1 })
      .lean()
      .exec();
  }

  // GET /grade-out-logs?farmIds=id1,id2 — grade out logs with available eggs > 0
  async getGradeOutLogsByFarms(farmIds: string[]) {
    const objectIds = farmIds.map((id) => new Types.ObjectId(id));
    const logs = await this.gradeOutLogModel
      .find({
        farmId: { $in: objectIds },
        $or: [
          { availableEggs: { $gt: 0 } },
          { availableEggs: { $exists: false } },
        ],
      })
      .populate('farmId', 'name location')
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    // For records missing availableEggs, set it from totalPackableEggs
    for (const log of logs) {
      if (log.availableEggs === undefined || log.availableEggs === null) {
        (log as any).availableEggs = log.totalPackableEggs;
        (log as any).usedEggs = 0;
      }
    }

    // Group by farm
    const grouped: Record<string, { farm: any; logs: any[] }> = {};
    for (const log of logs) {
      const farmId = (log.farmId as any)?._id?.toString() || log.farmId?.toString();
      if (!grouped[farmId]) {
        grouped[farmId] = {
          farm: log.farmId,
          logs: [],
        };
      }
      grouped[farmId].logs.push({
        ...log,
        farmId: farmId,
      });
    }

    return Object.values(grouped);
  }

  // POST / — create or update shipment (draft or complete)
  async createOrUpdateShipment(dto: CreateOrderShipmentDto, userId: string) {
    const order = await this.customerOrderModel.findById(dto.orderId);
    if (!order) throw new NotFoundException('Order not found');

    const allowedStatuses = [
      CustomerOrderStatus.ORDER_CREATED,
      CustomerOrderStatus.PACKING_DRAFT,
      CustomerOrderStatus.PARTIALLY_SHIPPED,
    ];
    if (!allowedStatuses.includes(order.status)) {
      throw new BadRequestException(
        'Order is not in a valid state for packing. Current status: ' + order.status,
      );
    }

    const product = await this.productMasterModel.findById(order.productId).lean().exec();
    if (!product) throw new NotFoundException('Product not found for this order');

    const eggCountPerPack = Number(product.eggCount) || 1;
    const caseCount = Number(product.case) || 1;

    // Get already-fulfilled totals from completed shipments
    const completedShipments = await this.shipmentModel
      .find({
        orderId: new Types.ObjectId(dto.orderId),
        status: { $in: [OrderShipmentStatus.COMPLETED, OrderShipmentStatus.PARTIAL_COMPLETE] },
      })
      .lean()
      .exec();

    let alreadyFulfilledPcs = 0;
    for (const cs of completedShipments) {
      alreadyFulfilledPcs += cs.packedPcs || 0;
    }

    // If there's an existing DRAFT, revert its grade-out deductions first
    const existingShipment = await this.shipmentModel.findOne({
      orderId: new Types.ObjectId(dto.orderId),
      status: OrderShipmentStatus.DRAFT,
    });

    if (existingShipment && existingShipment.gradeOutSelections?.length > 0) {
      for (const prev of existingShipment.gradeOutSelections) {
        const log = await this.gradeOutLogModel.findById(prev.gradeOutLogId);
        if (log) {
          // Safely initialize fields before arithmetic to prevent NaN
          log.usedEggs = Math.max(0, (Number(log.usedEggs) || 0) - (Number(prev.usedEggs) || 0));
          log.availableEggs = (Number(log.availableEggs) || 0) + (Number(prev.usedEggs) || 0);

          if (log.availableEggs > 0 && log.usedEggs > 0) {
            log.status = GradeOutLogStatus.PARTIALLY_USED;
          } else if (log.usedEggs === 0) {
            log.status = GradeOutLogStatus.GRADE_OUT_PROCESSED;
          }
          await log.save();
        }
      }
    }

    // Validate and apply new grade-out selections
    let totalUsedEggs = 0;
    let totalLane1 = 0, totalLane2 = 0, totalLane3 = 0;
    let totalLane4 = 0, totalLane5 = 0, totalLane6 = 0;
    const processedSelections: any[] = [];

    for (const sel of dto.gradeOutSelections) {
      const gradeOutLog = await this.gradeOutLogModel.findById(sel.gradeOutLogId);
      if (!gradeOutLog) {
        throw new NotFoundException(`Grade out log ${sel.gradeOutLogId} not found`);
      }

      // Safely initialize fields to prevent NaN from undefined values
      const currentAvailable = Number(gradeOutLog.availableEggs) || gradeOutLog.totalPackableEggs || 0;
      const currentUsed = Number(gradeOutLog.usedEggs) || 0;
      const selUsedEggs = Number(sel.usedEggs) || 0;

      if (selUsedEggs > currentAvailable) {
        throw new BadRequestException(
          `Cannot use ${selUsedEggs} eggs from grade-out log ${sel.gradeOutLogId}. Available: ${currentAvailable}`,
        );
      }

      // Deduct from grade-out log inventory
      gradeOutLog.usedEggs = currentUsed + selUsedEggs;
      gradeOutLog.availableEggs = currentAvailable - selUsedEggs;

      if (gradeOutLog.availableEggs === 0) {
        gradeOutLog.status = GradeOutLogStatus.FULLY_USED;
      } else if (gradeOutLog.usedEggs > 0) {
        gradeOutLog.status = GradeOutLogStatus.PARTIALLY_USED;
      }
      await gradeOutLog.save();

      // Get farm info
      const farm = await this.farmModel.findById(gradeOutLog.farmId).lean().exec();

      totalUsedEggs += sel.usedEggs;
      totalLane1 += sel.lane1 || 0;
      totalLane2 += sel.lane2 || 0;
      totalLane3 += sel.lane3 || 0;
      totalLane4 += sel.lane4 || 0;
      totalLane5 += sel.lane5 || 0;
      totalLane6 += sel.lane6 || 0;

      processedSelections.push({
        gradeOutLogId: gradeOutLog._id,
        farmId: gradeOutLog.farmId,
        farmName: farm?.name || 'Unknown',
        flockName: gradeOutLog.flockName,
        availableEggs: currentAvailable, // store what was available before deduction
        usedEggs: selUsedEggs,
        lane1: sel.lane1 || 0,
        lane2: sel.lane2 || 0,
        lane3: sel.lane3 || 0,
        lane4: sel.lane4 || 0,
        lane5: sel.lane5 || 0,
        lane6: sel.lane6 || 0,
      });
    }

    // Calculate packed quantities
    const packedEggQuantity = totalUsedEggs;
    const packedPcs = Math.floor(packedEggQuantity / eggCountPerPack);
    const packedCase = packedPcs / caseCount;

    // Calculate remaining quantities — pcs is the canonical fulfillment unit;
    // eggs/case are derived so packing waste (extra eggs that don't yield a full
    // pack) doesn't falsely shrink the order's outstanding quota.
    const totalFulfilledPcs = alreadyFulfilledPcs + packedPcs;
    const remainingPcs = Math.max(0, order.orderPcs - totalFulfilledPcs);
    const remainingEggQuantity = remainingPcs * eggCountPerPack;
    const remainingCase = caseCount > 0 ? remainingPcs / caseCount : 0;

    // Determine shipment and order status
    let shipmentStatus: OrderShipmentStatus;
    let orderStatus: CustomerOrderStatus;

    if (dto.action === 'draft') {
      shipmentStatus = OrderShipmentStatus.DRAFT;
      // Keep partially_shipped if already partially shipped, otherwise packing_draft
      orderStatus = completedShipments.length > 0
        ? CustomerOrderStatus.PARTIALLY_SHIPPED
        : CustomerOrderStatus.PACKING_DRAFT;
    } else {
      // complete — order is fulfilled when packed pcs reaches the ordered pcs
      if (totalFulfilledPcs >= order.orderPcs) {
        shipmentStatus = OrderShipmentStatus.COMPLETED;
        orderStatus = CustomerOrderStatus.SHIPPED;
      } else {
        shipmentStatus = OrderShipmentStatus.PARTIAL_COMPLETE;
        orderStatus = CustomerOrderStatus.PARTIALLY_SHIPPED;
      }
    }

    // Upsert the shipment
    const shipmentData = {
      orderId: new Types.ObjectId(dto.orderId),
      packedPcs,
      packedCase,
      packedEggQuantity,
      remainingPcs,
      remainingCase,
      remainingEggQuantity,
      conveyorTypeNo: dto.conveyorTypeNo || '',
      startTime: dto.startTime || '',
      endTime: dto.endTime || '',
      manPower: dto.manPower || 0,
      inChargeStaff: dto.inChargeStaff || '',
      lane1: totalLane1,
      lane2: totalLane2,
      lane3: totalLane3,
      lane4: totalLane4,
      lane5: totalLane5,
      lane6: totalLane6,
      gradeOutSelections: processedSelections,
      status: shipmentStatus,
      createdBy: userId,
    };

    let savedShipment;
    if (existingShipment) {
      Object.assign(existingShipment, shipmentData);
      savedShipment = await existingShipment.save();
    } else {
      savedShipment = await new this.shipmentModel(shipmentData).save();
    }

    // Update order status
    order.status = orderStatus;
    await order.save();

    return {
      message: dto.action === 'draft'
        ? 'Shipment saved as draft successfully'
        : 'Shipment completed successfully',
      shipment: savedShipment,
      orderStatus,
    };
  }

  // DELETE /:id — delete a shipment and revert all grade-out deductions + order status
  async deleteShipment(shipmentId: string) {
    const shipment = await this.shipmentModel.findById(shipmentId);
    if (!shipment) throw new NotFoundException('Shipment not found');

    // 1. Revert grade-out deductions for each selection
    if (shipment.gradeOutSelections?.length > 0) {
      for (const sel of shipment.gradeOutSelections) {
        const log = await this.gradeOutLogModel.findById(sel.gradeOutLogId);
        if (log) {
          log.usedEggs = Math.max(0, (Number(log.usedEggs) || 0) - (Number(sel.usedEggs) || 0));
          log.availableEggs = (Number(log.availableEggs) || 0) + (Number(sel.usedEggs) || 0);

          if (log.availableEggs > 0 && log.usedEggs > 0) {
            log.status = GradeOutLogStatus.PARTIALLY_USED;
          } else if (log.usedEggs === 0) {
            log.status = GradeOutLogStatus.GRADE_OUT_PROCESSED;
          }
          await log.save();
        }
      }
    }

    const orderId = shipment.orderId;

    // 2. Delete the shipment
    await this.shipmentModel.findByIdAndDelete(shipmentId);

    // 3. Recalculate customer order status from remaining shipments
    const order = await this.customerOrderModel.findById(orderId);
    if (order) {
      const remainingShipments = await this.shipmentModel
        .find({ orderId: new Types.ObjectId(orderId.toString()) })
        .lean()
        .exec();

      const hasCompleted = remainingShipments.some(
        (s) => s.status === OrderShipmentStatus.COMPLETED || s.status === OrderShipmentStatus.PARTIAL_COMPLETE,
      );
      const hasDraft = remainingShipments.some(
        (s) => s.status === OrderShipmentStatus.DRAFT,
      );

      if (remainingShipments.length === 0) {
        order.status = CustomerOrderStatus.ORDER_CREATED;
      } else if (hasCompleted) {
        // Check if fully fulfilled
        let fulfilledEggs = 0;
        for (const s of remainingShipments) {
          if (s.status === OrderShipmentStatus.COMPLETED || s.status === OrderShipmentStatus.PARTIAL_COMPLETE) {
            fulfilledEggs += s.packedEggQuantity || 0;
          }
        }
        order.status = fulfilledEggs >= order.orderedEggQuantity
          ? CustomerOrderStatus.SHIPPED
          : CustomerOrderStatus.PARTIALLY_SHIPPED;
      } else if (hasDraft) {
        order.status = CustomerOrderStatus.PACKING_DRAFT;
      } else {
        order.status = CustomerOrderStatus.ORDER_CREATED;
      }

      await order.save();
    }

    return { message: 'Shipment deleted successfully' };
  }

  // GET /shipments — paginated list of order shipments for the Shipment Entries page
  async getAllShipments(query: ListOrderShipmentsQueryDto) {
    const filter: Record<string, any> = {};
    if (query.status) filter.status = query.status;

    const page = await paginate<OrderShipmentDocument>({
      model: this.shipmentModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'packedPcs', 'packedEggQuantity', 'status'],
      // No string fields on the shipment itself worth substring-searching;
      // surface filters via productId/customerId on the orders endpoint instead.
      dateField: 'createdAt',
    });

    if (page.data.length === 0) return page;

    // Batch-fetch the parent orders for the current page only — keeps this O(limit)
    // rather than the previous O(total) sequential awaits.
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
}
