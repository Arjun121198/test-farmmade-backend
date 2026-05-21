import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Query, UpdateQuery } from 'mongoose';
import { EggType } from '../../common/enums/egg-type.enum';

export type FarmDocument = HydratedDocument<Farm>;

@Schema({ timestamps: true, collection: 'farms' })
export class Farm {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  location: string;

  @Prop()
  distanceFromStation: string;

  @Prop()
  contactPerson: string;

  @Prop({ required: true, enum: EggType, default: EggType.WHITE_EGG })
  eggType: EggType;

  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  createdBy: string;
}

export const FarmSchema = SchemaFactory.createForClass(Farm);

function getIsActive(update?: UpdateQuery<Farm>): boolean | undefined {
  return update?.isActive ?? update?.$set?.isActive;
}

async function updateUsersByEntity(
  model: Model<Farm>,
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

async function syncFarm(
  model: Model<Farm>,
  farmId: unknown,
  isActive: boolean,
): Promise<void> {
  if (!farmId || typeof isActive !== 'boolean') return;

  await updateUsersByEntity(model, farmId, isActive);
}

FarmSchema.pre('save', function () {
  this.$locals.shouldSyncIsActive = this.isModified('isActive');
});

FarmSchema.post('save', async function (doc: FarmDocument) {
  if (!doc.$locals.shouldSyncIsActive) return;
  await syncFarm(doc.constructor as Model<Farm>, doc._id, doc.isActive);
});

type FarmQuery = Query<FarmDocument | null, FarmDocument> & {
  $locals?: { isActive?: boolean };
};

FarmSchema.pre('findOneAndUpdate', function (this: FarmQuery) {
  this.$locals = {
    isActive: getIsActive(this.getUpdate() as UpdateQuery<Farm>),
  };
});

FarmSchema.post(
  'findOneAndUpdate',
  async function (this: FarmQuery, doc: FarmDocument | null) {
    const isActive = this.$locals?.isActive;
    if (!doc || typeof isActive !== 'boolean') return;

    await syncFarm(this.model, doc._id, isActive);
  },
);

// Indexes for paginated list queries.
FarmSchema.index({ createdAt: -1 });
FarmSchema.index({ name: 1 });
FarmSchema.index({ isActive: 1 });
FarmSchema.index({ eggType: 1 });


