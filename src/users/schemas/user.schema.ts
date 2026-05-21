import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import * as mongoose from 'mongoose';
import { HydratedDocument, Model, Query, Types, UpdateQuery } from 'mongoose';
import { Role } from '../../common/enums/role.enum.js';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, unique: true })
  userId: string;

  @Prop({ sparse: true })
  email?: string;

  @Prop({ required: true })
  password: string;

  @Prop({ required: true, enum: Role })
  role: Role;

  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Facility' })
  facilityId?: Types.ObjectId;

  @Prop()
  facilityCode?: string;

  @Prop({ type: mongoose.Schema.Types.ObjectId })
  entityId?: Types.ObjectId;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  createdBy?: string;

  @Prop({ type: String, default: null })
  refreshTokenHash?: string | null;
}

export const UserSchema = SchemaFactory.createForClass(User);

const ACCOUNT_COLLECTIONS = [
  'inward_accounts',
  'grade_in_accounts',
  'grade_out_accounts',
  'packing_accounts',
] as const;

function getIsActive(update?: UpdateQuery<User>): boolean | undefined {
  return update?.isActive ?? update?.$set?.isActive;
}

async function updateAccountsByUser(
  model: Model<User>,
  userId: string,
  isActive: boolean,
) {
  return Promise.all(
    ACCOUNT_COLLECTIONS.map((c) =>
      model.db
        .collection(c)
        .updateMany(
          { userId, isActive: { $ne: isActive } },
          { $set: { isActive } },
        ),
    ),
  );
}

async function updateUsersByEntity(
  model: Model<User>,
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

async function updateAccountsByFacility(
  model: Model<User>,
  facilityId: Types.ObjectId,
  isActive: boolean,
) {
  return Promise.all(
    ACCOUNT_COLLECTIONS.map((c) =>
      model.db
        .collection(c)
        .updateMany(
          { facilityId, isActive: { $ne: isActive } },
          { $set: { isActive } },
        ),
    ),
  );
}

async function getAccountIds(
  model: Model<User>,
  facilityId: Types.ObjectId,
): Promise<unknown[]> {
  const ids = await Promise.all(
    ACCOUNT_COLLECTIONS.map((c) =>
      model.db.collection(c).distinct('_id', { facilityId }),
    ),
  );
  return ids.flat();
}

async function syncFacilityDependentsFromUser(
  model: Model<User>,
  facilityId: Types.ObjectId,
  isActive: boolean,
): Promise<void> {
  await Promise.all([
    updateUsersByEntity(model, facilityId, isActive),
    updateAccountsByFacility(model, facilityId, isActive),
  ]);

  const accountIds = await getAccountIds(model, facilityId);
  if (!accountIds.length) return;

  await updateUsersByEntity(model, { $in: accountIds }, isActive);
}

async function syncUser(
  model: Model<User>,
  doc: UserDocument,
  isActive: boolean,
): Promise<void> {
  if (!doc.userId || typeof isActive !== 'boolean') return;

  await updateAccountsByUser(model, doc.userId, isActive);

  if (!doc.entityId) return;

  const activeUsers = await model.db.collection('users').countDocuments({
    entityId: doc.entityId,
    isActive: true,
  });

  const nextState = activeUsers > 0;
  const entityCollectionByRole: Partial<Record<Role, string>> = {
    [Role.FACILITY]: 'facilities',
    [Role.FARM]: 'farms',
    [Role.CUSTOMER]: 'customers',
  };
  const entityCollection = entityCollectionByRole[doc.role];

  if (!entityCollection) return;

  await model.db
    .collection(entityCollection)
    .updateMany(
      { _id: doc.entityId, isActive: { $ne: nextState } },
      { $set: { isActive: nextState } },
    );

  if (doc.role === Role.FACILITY) {
    await syncFacilityDependentsFromUser(model, doc.entityId, nextState);
  }
}

/**
 * SAVE HOOKS
 */
UserSchema.pre('save', function () {
  this.$locals.shouldSyncIsActive = this.isModified('isActive');
});

UserSchema.post('save', async function (doc: UserDocument) {
  if (!doc.$locals.shouldSyncIsActive) return;
  await syncUser(doc.constructor as Model<User>, doc, doc.isActive);
});

/**
 * UPDATE HOOKS
 */
type UserQuery = Query<UserDocument | null, UserDocument> & {
  $locals?: { isActive?: boolean };
};

UserSchema.pre('findOneAndUpdate', function (this: UserQuery) {
  this.$locals = {
    isActive: getIsActive(this.getUpdate() as UpdateQuery<User>),
  };
});

UserSchema.post(
  'findOneAndUpdate',
  async function (this: UserQuery, doc: UserDocument | null) {
    const isActive = this.$locals?.isActive;
    if (!doc || typeof isActive !== 'boolean') return;

    await syncUser(this.model, doc, isActive);
  },
);

UserSchema.index({ createdAt: -1 });
UserSchema.index({ role: 1 });
UserSchema.index({ isActive: 1 });
UserSchema.index({ facilityId: 1 });

