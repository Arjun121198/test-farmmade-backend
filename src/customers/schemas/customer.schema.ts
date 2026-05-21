import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Query, UpdateQuery } from 'mongoose';

export type CustomerDocument = HydratedDocument<Customer>;

@Schema({ timestamps: true, collection: 'customers' })
export class Customer {
  @Prop({ required: true })
  location: string;

  @Prop()
  name: string;

  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  createdBy: string;
}

export const CustomerSchema = SchemaFactory.createForClass(Customer);

function getIsActive(update?: UpdateQuery<Customer>): boolean | undefined {
  return update?.isActive ?? update?.$set?.isActive;
}

async function updateUsersByEntity(
  model: Model<Customer>,
  entityId: unknown,
  isActive: boolean,
) {
  return model.db
    .collection('users')
    .updateMany(
      { entityId, isActive: { $ne: isActive } },
      { $set: { isActive } },
    );
}

async function syncCustomer(
  model: Model<Customer>,
  customerId: unknown,
  isActive: boolean,
): Promise<void> {
  if (!customerId || typeof isActive !== 'boolean') return;

  await updateUsersByEntity(model, customerId, isActive);
}

CustomerSchema.pre('save', function () {
  this.$locals.shouldSyncIsActive = this.isModified('isActive');
});

CustomerSchema.post('save', async function (doc: CustomerDocument) {
  if (!doc.$locals.shouldSyncIsActive) return;
  await syncCustomer(doc.constructor as Model<Customer>, doc._id, doc.isActive);
});

type CustomerQuery = Query<CustomerDocument | null, CustomerDocument> & {
  $locals?: { isActive?: boolean };
};

CustomerSchema.pre('findOneAndUpdate', function (this: CustomerQuery) {
  this.$locals = {
    isActive: getIsActive(this.getUpdate() as UpdateQuery<Customer>),
  };
});

CustomerSchema.post(
  'findOneAndUpdate',
  async function (this: CustomerQuery, doc: CustomerDocument | null) {
    const isActive = this.$locals?.isActive;
    if (!doc || typeof isActive !== 'boolean') return;

    await syncCustomer(this.model, doc._id, isActive);
  },
);

// Indexes for paginated list queries.
CustomerSchema.index({ createdAt: -1 });
CustomerSchema.index({ name: 1 });
CustomerSchema.index({ isActive: 1 });

