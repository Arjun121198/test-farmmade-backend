import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ActivityLogDocument = HydratedDocument<ActivityLog>;

export enum ActivityAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  ACTIVATE = 'ACTIVATE',
  DEACTIVATE = 'DEACTIVATE',
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  FORGOT_PASSWORD = 'FORGOT_PASSWORD',
  RESET_PASSWORD = 'RESET_PASSWORD',
  CHANGE_PASSWORD = 'CHANGE_PASSWORD',
  SHIPMENT_DISPATCHED = 'SHIPMENT_DISPATCHED',
  SHIPMENT_RECEIVED = 'SHIPMENT_RECEIVED',
  GRADE_IN_PROCESSED = 'GRADE_IN_PROCESSED',
  GRADE_OUT_PROCESSED = 'GRADE_OUT_PROCESSED',
  ORDER_CREATED = 'ORDER_CREATED',
  ORDER_PACKED = 'ORDER_PACKED',
  ORDER_CANCELLED = 'ORDER_CANCELLED',
}

@Schema({
  timestamps: true,
  collection: 'activity_logs',
})
export class ActivityLog {
  @Prop({ required: true })
  userId: string; // The actor's userId (e.g. FM-SA-001)

  @Prop({ required: true })
  userRole: string; // Role at time of action

  @Prop({ required: true })
  module: string; // e.g. 'facilities', 'farms', 'inward', 'auth'

  @Prop({ required: true, enum: ActivityAction })
  action: ActivityAction;

  @Prop()
  entityId?: string; // The affected document ID

  @Prop()
  entityLabel?: string; // Human-readable label (e.g. facility name, farm name)

  @Prop({ type: Object })
  metadata?: Record<string, any>; // Additional context (diff, old values, etc.)

  @Prop()
  ipAddress?: string;

  @Prop()
  userAgent?: string;

  @Prop()
  requestId?: string;
}

export const ActivityLogSchema = SchemaFactory.createForClass(ActivityLog);

ActivityLogSchema.index({ userId: 1, createdAt: -1 });
ActivityLogSchema.index({ module: 1, action: 1, createdAt: -1 });
ActivityLogSchema.index({ entityId: 1, createdAt: -1 });
ActivityLogSchema.index({ createdAt: -1 });
ActivityLogSchema.index({ userRole: 1, createdAt: -1 });
