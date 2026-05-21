import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ProductMasterDocument = HydratedDocument<ProductMaster>;

@Schema({ timestamps: true, collection: 'product_master' })
export class ProductMaster {
  @Prop({ required: true, unique: true, trim: true })
  productName: string;

  @Prop({ required: true, min: 0 })
  eggCount: number;

  @Prop({ required: true, trim: true })
  category: string;

  @Prop({ required: true, min: 0 })
  case: number;

  @Prop({ required: true, trim: true })
  subCategory: string;
}

export const ProductMasterSchema = SchemaFactory.createForClass(ProductMaster);

// Indexes
ProductMasterSchema.index({ productName: 1 }, { unique: true });
ProductMasterSchema.index({ category: 1 });
ProductMasterSchema.index({ subCategory: 1 });
ProductMasterSchema.index({ createdAt: -1 });
