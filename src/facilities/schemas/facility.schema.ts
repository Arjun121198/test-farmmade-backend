import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Query, UpdateQuery } from 'mongoose';

export type FacilityDocument = HydratedDocument<Facility>;

@Schema({ timestamps: true, collection: 'facilities' })
export class Facility {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  createdBy: string;
}

export const FacilitySchema = SchemaFactory.createForClass(Facility);

const ACCOUNT_COLLECTIONS = [
  'inward_accounts',
  'grade_in_accounts',
  'grade_out_accounts',
  'packing_accounts',
] as const;

function getIsActive(update?: UpdateQuery<Facility>): boolean | undefined {
  return update?.isActive ?? update?.$set?.isActive;
}

async function updateUsersByEntity(
  model: Model<Facility>,
  entityId: unknown,
  isActive: boolean,
) {
  return model.db.collection('users').updateMany(
    { entityId, isActive: { $ne: isActive } },
    { $set: { isActive } },
  );
}

async function updateAccountsByFacility(
  model: Model<Facility>,
  facilityId: unknown,
  isActive: boolean,
) {
  return Promise.all(
    ACCOUNT_COLLECTIONS.map((c) =>
      model.db.collection(c).updateMany(
        { facilityId, isActive: { $ne: isActive } },
        { $set: { isActive } },
      ),
    ),
  );
}

async function getAccountIds(
  model: Model<Facility>,
  facilityId: unknown,
): Promise<unknown[]> {
  const ids = await Promise.all(
    ACCOUNT_COLLECTIONS.map((c) =>
      model.db.collection(c).distinct('_id', { facilityId }),
    ),
  );
  return ids.flat();
}

async function syncFacility(
  model: Model<Facility>,
  facilityId: unknown,
  isActive: boolean,
): Promise<void> {
  if (!facilityId || typeof isActive !== 'boolean') return;

  await Promise.all([
    updateUsersByEntity(model, facilityId, isActive),
    updateAccountsByFacility(model, facilityId, isActive),
  ]);

  const accountIds = await getAccountIds(model, facilityId);
  if (!accountIds.length) return;

  await updateUsersByEntity(model, { $in: accountIds }, isActive);
}

/**
 * SAVE HOOKS
 */
FacilitySchema.pre('save', function () {
  this.$locals.shouldSyncIsActive = this.isModified('isActive');
});

FacilitySchema.post('save', async function (doc: FacilityDocument) {
  if (!doc.$locals.shouldSyncIsActive) return;
  await syncFacility(doc.constructor as Model<Facility>, doc._id, doc.isActive);
});

/**
 * UPDATE HOOKS
 */
type FacilityQuery = Query<FacilityDocument | null, FacilityDocument> & {
  $locals?: { isActive?: boolean };
};

FacilitySchema.pre('findOneAndUpdate', function (this: FacilityQuery) {
  this.$locals = {
    isActive: getIsActive(this.getUpdate() as UpdateQuery<Facility>),
  };
});

FacilitySchema.post(
  'findOneAndUpdate',
  async function (this: FacilityQuery, doc: FacilityDocument | null) {
    const isActive = this.$locals?.isActive;
    if (!doc || typeof isActive !== 'boolean') return;

    await syncFacility(this.model, doc._id, isActive);
  },
);

FacilitySchema.index({ createdAt: -1 });
FacilitySchema.index({ name: 1 });
FacilitySchema.index({ isActive: 1 });

