import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Model, Query, Types, UpdateQuery } from 'mongoose';

export type GradeOutAccountDocument = HydratedDocument<GradeOutAccount>;

@Schema({ timestamps: true, collection: 'grade_out_accounts' })
export class GradeOutAccount {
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

export const GradeOutAccountSchema =
  SchemaFactory.createForClass(GradeOutAccount);

function getIsActive(
  update?: UpdateQuery<GradeOutAccount>,
): boolean | undefined {
  return update?.isActive ?? update?.$set?.isActive;
}

async function syncUserByAccount(
  model: Model<GradeOutAccount>,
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

GradeOutAccountSchema.pre('save', function () {
  this.$locals.shouldSyncIsActive = this.isModified('isActive');
});

GradeOutAccountSchema.post(
  'save',
  async function (doc: GradeOutAccountDocument) {
    if (!doc.$locals.shouldSyncIsActive) return;
    await syncUserByAccount(
      doc.constructor as Model<GradeOutAccount>,
      doc._id,
      doc.isActive,
    );
  },
);

type GradeOutAccountQuery = Query<
  GradeOutAccountDocument | null,
  GradeOutAccountDocument
> & {
  $locals?: { isActive?: boolean };
};

GradeOutAccountSchema.pre(
  'findOneAndUpdate',
  function (this: GradeOutAccountQuery) {
    this.$locals = {
      isActive: getIsActive(this.getUpdate() as UpdateQuery<GradeOutAccount>),
    };
  },
);

GradeOutAccountSchema.post(
  'findOneAndUpdate',
  async function (
    this: GradeOutAccountQuery,
    doc: GradeOutAccountDocument | null,
  ) {
    const isActive = this.$locals?.isActive;
    if (!doc || typeof isActive !== 'boolean') return;

    await syncUserByAccount(this.model, doc._id, isActive);
  },
);

GradeOutAccountSchema.index({ createdAt: -1 });
GradeOutAccountSchema.index({ isActive: 1 });
GradeOutAccountSchema.index({ userId: 1 });
