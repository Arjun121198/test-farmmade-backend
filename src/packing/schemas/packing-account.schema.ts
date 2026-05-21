import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Model, Query, Types, UpdateQuery } from 'mongoose';

export type PackingAccountDocument = HydratedDocument<PackingAccount>;

@Schema({ timestamps: true, collection: 'packing_accounts' })
export class PackingAccount {
  @Prop({
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Facility',
    required: true,
  })
  facilityId: Types.ObjectId;

  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ required: true })
  userId: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  createdBy: string;
}

export const PackingAccountSchema =
  SchemaFactory.createForClass(PackingAccount);

function getIsActive(
  update?: UpdateQuery<PackingAccount>,
): boolean | undefined {
  return update?.isActive ?? update?.$set?.isActive;
}

async function syncUserByAccount(
  model: Model<PackingAccount>,
  accountId: unknown,
  isActive: boolean,
): Promise<void> {
  if (!accountId || typeof isActive !== 'boolean') return;

  await model.db
    .collection('users')
    .updateMany(
      { entityId: accountId, isActive: { $ne: isActive } },
      { $set: { isActive } },
    );
}

PackingAccountSchema.pre('save', function () {
  this.$locals.shouldSyncIsActive = this.isModified('isActive');
});

PackingAccountSchema.post('save', async function (doc: PackingAccountDocument) {
  if (!doc.$locals.shouldSyncIsActive) return;
  await syncUserByAccount(
    doc.constructor as Model<PackingAccount>,
    doc._id,
    doc.isActive,
  );
});

type PackingAccountQuery = Query<
  PackingAccountDocument | null,
  PackingAccountDocument
> & {
  $locals?: { isActive?: boolean };
};

PackingAccountSchema.pre(
  'findOneAndUpdate',
  function (this: PackingAccountQuery) {
    this.$locals = {
      isActive: getIsActive(this.getUpdate() as UpdateQuery<PackingAccount>),
    };
  },
);

PackingAccountSchema.post(
  'findOneAndUpdate',
  async function (
    this: PackingAccountQuery,
    doc: PackingAccountDocument | null,
  ) {
    const isActive = this.$locals?.isActive;
    if (!doc || typeof isActive !== 'boolean') return;

    await syncUserByAccount(this.model, doc._id, isActive);
  },
);

PackingAccountSchema.index({ createdAt: -1 });
PackingAccountSchema.index({ isActive: 1 });
PackingAccountSchema.index({ userId: 1 });
