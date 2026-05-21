import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { GradeInLogStatus } from '../../common/enums/grade-in-log-status.enum';

export type GradeInLogDocument = HydratedDocument<GradeInLog>;

@Schema({ timestamps: true, collection: 'grade_in_logs' })
export class GradeInLog {
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'InwardLog',
    required: true,
    index: true,
  })
  inwardLogId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'FarmShipment', required: true })
  shipmentId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'GradeInAccount', required: true })
  gradeInAccountId: Types.ObjectId;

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
  inwardReceivedEggs: number;

  @Prop({ required: true, min: 0 })
  ungradedEggCount: number;

  @Prop({ required: true, min: 0 })
  handlingEgg: number;

  @Prop({ required: true })
  gradeBy: string;

  @Prop({ required: true })
  inChargeStaff: string;

  @Prop({
    required: true,
    enum: GradeInLogStatus,
    default: GradeInLogStatus.GRADE_IN_PROCESSED,
  })
  status: GradeInLogStatus;

  @Prop()
  createdBy: string;
}

export const GradeInLogSchema = SchemaFactory.createForClass(GradeInLog);

// Indexes for paginated list queries.
GradeInLogSchema.index({ gradeInAccountId: 1, createdAt: -1 });
GradeInLogSchema.index({ gradeInAccountId: 1, date: -1 });
GradeInLogSchema.index({ facilityId: 1, createdAt: -1 });
GradeInLogSchema.index({ farmId: 1 });
GradeInLogSchema.index({ eggType: 1 });

