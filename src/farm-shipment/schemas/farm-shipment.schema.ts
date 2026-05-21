import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum';

export type FarmShipmentDocument = HydratedDocument<FarmShipment>;

@Schema({ timestamps: true, collection: 'farm_shipment_details' })
export class FarmShipment {
  @Prop({ required: true })
  date: Date;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true })
  farmId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Flock', required: true })
  flockId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Facility', required: true })
  toFacilityId: Types.ObjectId;

  // Egg categories (all numbers)
  @Prop({ required: true, default: 0 })
  goodEgg: number;

  @Prop({ required: true, default: 0 })
  tableEgg: number;

  @Prop({ required: true, default: 0 })
  secondTableEgg: number;

  @Prop({ required: true, default: 0 })
  jumboEgg: number;

  @Prop({ required: true, default: 0 })
  crackEgg: number;

  @Prop({ required: true, default: 0 })
  dirtyEgg: number;

  @Prop({ required: true, default: 0 })
  pulletEgg: number;

  @Prop({ required: true, default: 0 })
  totalEggs: number;

  @Prop({ required: true, enum: ShipmentStatus, default: ShipmentStatus.DISPATCHED })
  status: ShipmentStatus;

  // Shipment details
  @Prop()
  manualDcNo: string;

  @Prop()
  vehicleNo: string;

  @Prop()
  driverName: string;

  @Prop()
  supervisorName: string;

  @Prop()
  qrData: string;
}

export const FarmShipmentSchema = SchemaFactory.createForClass(FarmShipment);

// Indexes for list endpoints.
// Compound (farmId|toFacilityId) + sort field so role-scoped listings are
// served by an index scan. Status/eggType filters and substring search land on
// a smaller candidate set this way.
FarmShipmentSchema.index({ farmId: 1, createdAt: -1 });
FarmShipmentSchema.index({ farmId: 1, date: -1 });
FarmShipmentSchema.index({ toFacilityId: 1, createdAt: -1 });
FarmShipmentSchema.index({ toFacilityId: 1, status: 1, createdAt: -1 });
FarmShipmentSchema.index({ flockId: 1 });
FarmShipmentSchema.index({ status: 1 });

