import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Model, Query, Types, UpdateQuery } from 'mongoose';

export type GradeInAccountDocument = HydratedDocument<GradeInAccount>;

@Schema({ timestamps: true, collection: 'grade_in_accounts' })
export class GradeInAccount {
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

export const GradeInAccountSchema =
  SchemaFactory.createForClass(GradeInAccount);

function getIsActive(
  update?: UpdateQuery<GradeInAccount>,
): boolean | undefined {
  return update?.isActive ?? update?.$set?.isActive;
}

async function syncUserByAccount(
  model: Model<GradeInAccount>,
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

GradeInAccountSchema.pre('save', function () {
  this.$locals.shouldSyncIsActive = this.isModified('isActive');
});

GradeInAccountSchema.post('save', async function (doc: GradeInAccountDocument) {
  if (!doc.$locals.shouldSyncIsActive) return;
  await syncUserByAccount(
    doc.constructor as Model<GradeInAccount>,
    doc._id,
    doc.isActive,
  );
});

type GradeInAccountQuery = Query<
  GradeInAccountDocument | null,
  GradeInAccountDocument
> & {
  $locals?: { isActive?: boolean };
};

GradeInAccountSchema.pre(
  'findOneAndUpdate',
  function (this: GradeInAccountQuery) {
    this.$locals = {
      isActive: getIsActive(this.getUpdate() as UpdateQuery<GradeInAccount>),
    };
  },
);

GradeInAccountSchema.post(
  'findOneAndUpdate',
  async function (
    this: GradeInAccountQuery,
    doc: GradeInAccountDocument | null,
  ) {
    const isActive = this.$locals?.isActive;
    if (!doc || typeof isActive !== 'boolean') return;

    await syncUserByAccount(this.model, doc._id, isActive);
  },
);

GradeInAccountSchema.index({ createdAt: -1 });
GradeInAccountSchema.index({ isActive: 1 });
GradeInAccountSchema.index({ userId: 1 });
