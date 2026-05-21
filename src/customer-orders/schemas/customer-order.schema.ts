import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { CustomerOrderStatus } from '../../common/enums/customer-order-status.enum.js';

export type CustomerOrderDocument = HydratedDocument<CustomerOrder>;

@Schema({ timestamps: true, collection: 'customer_orders' })
export class CustomerOrder {
  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true })
  customerId: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'ProductMaster', required: true })
  productId: Types.ObjectId;

  @Prop({ required: true })
  locationName: string;

  @Prop({ required: true })
  orderDate: Date;

  @Prop({ required: true })
  mfgDate: Date;

  @Prop({ required: true })
  productName: string;

  @Prop({ required: true, min: 0 })
  eggCountPerPack: number;

  @Prop({ required: true, min: 0 })
  packCountPerCase: number;

  @Prop({ required: true, min: 0 })
  orderCase: number;

  @Prop({ required: true, min: 1 })
  orderPcs: number;

  @Prop({ required: true, min: 1 })
  orderedEggQuantity: number;

  @Prop({
    required: true,
    enum: CustomerOrderStatus,
    default: CustomerOrderStatus.ORDER_CREATED,
  })
  status: CustomerOrderStatus;

  @Prop()
  createdBy: string;
}

export const CustomerOrderSchema = SchemaFactory.createForClass(CustomerOrder);

// Indexes for paginated list queries.
CustomerOrderSchema.index({ customerId: 1, createdAt: -1 });
CustomerOrderSchema.index({ customerId: 1, orderDate: -1 });
CustomerOrderSchema.index({ status: 1 });
CustomerOrderSchema.index({ productId: 1 });

