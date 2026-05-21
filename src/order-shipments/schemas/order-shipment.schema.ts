import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type OrderShipmentDocument = HydratedDocument<OrderShipment>;

export class GradeOutSelection {
  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'GradeOutLog', required: true })
  gradeOutLogId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true })
  farmId: Types.ObjectId;

  @Prop({ required: true })
  farmName: string;

  @Prop({ required: true })
  flockName: string;

  @Prop({ required: true, min: 0 })
  availableEggs: number;

  @Prop({ required: true, min: 0 })
  usedEggs: number;

  @Prop({ required: true, min: 0, default: 0 })
  lane1: number;

  @Prop({ required: true, min: 0, default: 0 })
  lane2: number;

  @Prop({ required: true, min: 0, default: 0 })
  lane3: number;

  @Prop({ required: true, min: 0, default: 0 })
  lane4: number;

  @Prop({ required: true, min: 0, default: 0 })
  lane5: number;

  @Prop({ required: true, min: 0, default: 0 })
  lane6: number;
}

export enum OrderShipmentStatus {
  DRAFT = 'draft',
  PARTIAL_COMPLETE = 'partial_complete',
  COMPLETED = 'completed',
}

@Schema({ timestamps: true, collection: 'order_shipments' })
export class OrderShipment {
  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'CustomerOrder', required: true, index: true })
  orderId: Types.ObjectId;

  @Prop({ required: true, min: 0, default: 0 })
  packedPcs: number;

  @Prop({ required: true, min: 0, default: 0 })
  packedCase: number;

  @Prop({ required: true, min: 0, default: 0 })
  packedEggQuantity: number;

  @Prop({ required: true, min: 0, default: 0 })
  remainingPcs: number;

  @Prop({ required: true, min: 0, default: 0 })
  remainingCase: number;

  @Prop({ required: true, min: 0, default: 0 })
  remainingEggQuantity: number;

  @Prop()
  conveyorTypeNo: string;

  @Prop()
  startTime: string;

  @Prop()
  endTime: string;

  @Prop({ min: 0, default: 0 })
  manPower: number;

  @Prop()
  inChargeStaff: string;

  @Prop({ required: true, min: 0, default: 0 })
  lane1: number;

  @Prop({ required: true, min: 0, default: 0 })
  lane2: number;

  @Prop({ required: true, min: 0, default: 0 })
  lane3: number;

  @Prop({ required: true, min: 0, default: 0 })
  lane4: number;

  @Prop({ required: true, min: 0, default: 0 })
  lane5: number;

  @Prop({ required: true, min: 0, default: 0 })
  lane6: number;

  @Prop({ type: [Object], default: [] })
  gradeOutSelections: GradeOutSelection[];

  @Prop({
    required: true,
    enum: OrderShipmentStatus,
    default: OrderShipmentStatus.DRAFT,
  })
  status: OrderShipmentStatus;

  @Prop()
  createdBy: string;
}

export const OrderShipmentSchema = SchemaFactory.createForClass(OrderShipment);

// Indexes for paginated list queries.
OrderShipmentSchema.index({ status: 1, createdAt: -1 });
OrderShipmentSchema.index({ createdAt: -1 });

