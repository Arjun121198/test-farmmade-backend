import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { InwardLogStatus } from '../../common/enums/inward-log-status.enum';

export type InwardLogDocument = HydratedDocument<InwardLog>;

@Schema({ timestamps: true, collection: 'inward_logs' })
export class InwardLog {
  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'FarmShipment', required: true })
  shipmentId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'InwardAccount', required: true })
  inwardAccountId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Facility', required: true })
  facilityId: Types.ObjectId;

  @Prop({ required: true })
  date: Date;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true })
  farmId: Types.ObjectId;

  @Prop({ required: true })
  flockName: string;

  @Prop()
  manualDcNo?: string;

  @Prop()
  vehicleNo?: string;

  @Prop()
  driverName?: string;

  @Prop({ required: true })
  eggType: string;

  @Prop({ required: true, min: 0 })
  transitEggs: number;

  @Prop({ required: true, min: 0 })
  receivedEggs: number;

  @Prop({ required: true })
  receivedBy: string;

  @Prop({
    required: true,
    enum: InwardLogStatus,
    default: InwardLogStatus.INWARD_PROCESSED,
  })
  status: InwardLogStatus;

  @Prop()
  createdBy: string;
}

export const InwardLogSchema = SchemaFactory.createForClass(InwardLog);

// Indexes — list endpoints sort by createdAt/date and filter by account, farm, eggType.
InwardLogSchema.index({ inwardAccountId: 1, createdAt: -1 });
InwardLogSchema.index({ inwardAccountId: 1, date: -1 });
InwardLogSchema.index({ facilityId: 1, createdAt: -1 });
InwardLogSchema.index({ farmId: 1 });
InwardLogSchema.index({ eggType: 1 });

