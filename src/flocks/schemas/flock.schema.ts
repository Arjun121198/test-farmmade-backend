import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { FlockStatus } from '../../common/enums/flock-status.enum';

export type FlockDocument = HydratedDocument<Flock>;

@Schema({ timestamps: true, collection: 'flocks' })
export class Flock {
  @Prop({ required: true })
  flockName: string;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true })
  farmId: Types.ObjectId;

  @Prop({ required: true, enum: FlockStatus, default: FlockStatus.ACTIVE })
  status: FlockStatus;
}

export const FlockSchema = SchemaFactory.createForClass(Flock);

// Indexes for paginated list queries.
FlockSchema.index({ farmId: 1, createdAt: -1 });
FlockSchema.index({ farmId: 1, flockName: 1 });
FlockSchema.index({ farmId: 1, status: 1 });

