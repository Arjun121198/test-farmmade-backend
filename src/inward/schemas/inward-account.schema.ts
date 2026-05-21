import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Model, Query, Types, UpdateQuery } from 'mongoose';

export type InwardAccountDocument = HydratedDocument<InwardAccount>;

@Schema({ timestamps: true, collection: 'inward_accounts' })
export class InwardAccount {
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

export const InwardAccountSchema = SchemaFactory.createForClass(InwardAccount);

function getIsActive(update?: UpdateQuery<InwardAccount>): boolean | undefined {
  return update?.isActive ?? update?.$set?.isActive;
}

async function syncUserByAccount(
  model: Model<InwardAccount>,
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

InwardAccountSchema.pre('save', function () {
  this.$locals.shouldSyncIsActive = this.isModified('isActive');
});

InwardAccountSchema.post('save', async function (doc: InwardAccountDocument) {
  if (!doc.$locals.shouldSyncIsActive) return;
  await syncUserByAccount(
    doc.constructor as Model<InwardAccount>,
    doc._id,
    doc.isActive,
  );
});

type InwardAccountQuery = Query<
  InwardAccountDocument | null,
  InwardAccountDocument
> & {
  $locals?: { isActive?: boolean };
};

InwardAccountSchema.pre(
  'findOneAndUpdate',
  function (this: InwardAccountQuery) {
    this.$locals = {
      isActive: getIsActive(this.getUpdate() as UpdateQuery<InwardAccount>),
    };
  },
);

InwardAccountSchema.post(
  'findOneAndUpdate',
  async function (this: InwardAccountQuery, doc: InwardAccountDocument | null) {
    const isActive = this.$locals?.isActive;
    if (!doc || typeof isActive !== 'boolean') return;

    await syncUserByAccount(this.model, doc._id, isActive);
  },
);

// Indexes for paginated list queries.
InwardAccountSchema.index({ createdAt: -1 });
InwardAccountSchema.index({ isActive: 1 });
InwardAccountSchema.index({ userId: 1 });
