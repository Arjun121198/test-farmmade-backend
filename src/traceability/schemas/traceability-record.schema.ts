import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type TraceabilityRecordDocument = HydratedDocument<TraceabilityRecord>;

export enum TraceabilityStatus {
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  DISPATCHED = 'dispatched',
}

export class TraceabilityStage {
  @Prop({ required: true })
  stage: string;

  @Prop()
  logId?: string;

  @Prop({ required: true })
  timestamp: Date;

  @Prop()
  performedBy?: string;

  @Prop()
  remarks?: string;
}

@Schema({ timestamps: true, collection: 'traceability_records' })
export class TraceabilityRecord {
  @Prop({ required: true, unique: true })
  batchId: string;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Farm' })
  farmId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Facility' })
  facilityId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Customer' })
  customerId: Types.ObjectId;

  @Prop({ type: [Object], default: [] })
  stages: TraceabilityStage[];

  @Prop({ required: true, enum: TraceabilityStatus, default: TraceabilityStatus.IN_PROGRESS })
  status: TraceabilityStatus;

  @Prop()
  totalQuantity: number;

  @Prop()
  createdBy: string;
}

export const TraceabilityRecordSchema = SchemaFactory.createForClass(TraceabilityRecord);
