import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { GradeOutLogStatus } from '../../common/enums/grade-out-log-status.enum.js';

export type GradeOutLogDocument = HydratedDocument<GradeOutLog>;

@Schema({ timestamps: true, collection: 'grade_out_logs' })
export class GradeOutLog {
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'GradeInLog',
    required: true,
    index: true,
  })
  gradeInLogId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'FarmShipment', required: true })
  shipmentId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'GradeOutAccount', required: true })
  gradeOutAccountId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Facility', required: true })
  facilityId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true })
  farmId: Types.ObjectId;

  @Prop({ required: true })
  date: Date;

  @Prop({ required: true })
  flockName: string;

  @Prop()
  manualDcNo?: string;

  @Prop({ required: true })
  eggType: string;

  @Prop({ required: true, min: 0 })
  handlingEgg: number;

  @Prop({ required: true })
  gradeBy: string;

  @Prop({ required: true })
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

  @Prop({ required: true, min: 0 })
  totalPackableEggs: number;

  // Rejection / damaged eggs explicitly entered by the operator for this entry.
  // Subtracts from the parent Grade In log's remaining handling eggs alongside
  // the lane totals.
  @Prop({ required: true, min: 0, default: 0 })
  rejectionEggs: number;

  // Mirror of rejectionEggs kept for backward compatibility with downstream
  // displays that read damagedEggs (operations tracker, log lists, dashboard).
  @Prop({ required: true, min: 0 })
  damagedEggs: number;

  @Prop({ required: true, min: 0, default: 0 })
  usedEggs: number;

  @Prop({ required: true, min: 0 })
  availableEggs: number;

  @Prop({
    required: true,
    enum: GradeOutLogStatus,
    default: GradeOutLogStatus.GRADE_OUT_PROCESSED,
  })
  status: GradeOutLogStatus;

  @Prop()
  createdBy: string;
}

export const GradeOutLogSchema = SchemaFactory.createForClass(GradeOutLog);

// Indexes for paginated list queries.
GradeOutLogSchema.index({ gradeOutAccountId: 1, createdAt: -1 });
GradeOutLogSchema.index({ gradeOutAccountId: 1, date: -1 });
GradeOutLogSchema.index({ facilityId: 1, createdAt: -1 });
GradeOutLogSchema.index({ farmId: 1 });
GradeOutLogSchema.index({ eggType: 1 });
GradeOutLogSchema.index({ status: 1 });

