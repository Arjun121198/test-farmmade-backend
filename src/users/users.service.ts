import { Injectable, ConflictException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { User, UserDocument } from './schemas/user.schema.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import { generateUserId } from '../common/utils/user-id.util.js';
import { generatePassword } from '../common/utils/password.util.js';
import { Role } from '../common/enums/role.enum.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  /**
   * Create an operational role user (Inward, GradeIn, GradeOut, Packing).
   * Only requires role + facilityId. Auto-generates userId and password.
   */
  async create(
    createUserDto: CreateUserDto,
    facilityCode: string,
    createdBy?: string,
  ): Promise<{ user: UserDocument; plainPassword: string }> {
    // Calculate next sequence number for this role
    const count = await this.userModel.countDocuments({ role: createUserDto.role });
    const sequence = count + 1;

    const userId = generateUserId(createUserDto.role, sequence, facilityCode);

    // Check if userId already exists
    const existing = await this.userModel.findOne({ userId });
    if (existing) {
      throw new ConflictException(`User ID ${userId} already exists`);
    }

    const plainPassword = generatePassword();
    const hashedPassword = await bcrypt.hash(plainPassword, 12);

    const user = new this.userModel({
      userId,
      password: hashedPassword,
      role: createUserDto.role,
      facilityId: createUserDto.facilityId || undefined,
      facilityCode,
      createdBy,
    });

    const savedUser = await user.save();
    this.logger.log(`User created: ${userId} (${createUserDto.role})`);

    return { user: savedUser, plainPassword };
  }

  /**
   * Create a user for an entity (Facility, Farm, Customer).
   * Auto-generates userId and password linked to the entity.
   */
  async createForEntity(
    role: Role,
    entityId: string,
    facilityCode?: string,
    createdBy?: string,
  ): Promise<{ user: UserDocument; plainPassword: string }> {
    const count = await this.userModel.countDocuments({ role });
    const sequence = count + 1;

    const userId = generateUserId(role, sequence, facilityCode);

    const existing = await this.userModel.findOne({ userId });
    if (existing) {
      throw new ConflictException(`User ID ${userId} already exists`);
    }

    const plainPassword = generatePassword();
    const hashedPassword = await bcrypt.hash(plainPassword, 12);

    const user = new this.userModel({
      userId,
      password: hashedPassword,
      role,
      entityId: entityId || undefined,
      facilityCode,
      createdBy,
    });

    const savedUser = await user.save();
    this.logger.log(`Entity user created: ${userId} (${role}) for entity ${entityId}`);

    return { user: savedUser, plainPassword };
  }

  /**
   * Create a user with a known password (for seeding/super admin).
   */
  async createWithPassword(
    password: string,
    role: Role,
    userId: string,
    email?: string,
  ): Promise<UserDocument> {
    const existing = await this.userModel.findOne({ userId });
    if (existing) {
      return existing;
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = new this.userModel({
      userId,
      password: hashedPassword,
      role,
      email,
    });

    return user.save();
  }

  async findByUserId(userId: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ userId });
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email });
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id);
  }

  async findAll(query: ListUsersQueryDto): Promise<PaginatedResponse<UserDocument>> {
    const filter: Record<string, any> = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive;
    if (query.role) filter.role = query.role;
    if (query.facilityId) filter.facilityId = new Types.ObjectId(query.facilityId);

    return paginate<UserDocument>({
      model: this.userModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'userId', 'role', 'isActive'],
      searchFields: ['userId', 'email', 'facilityCode'],
      // Never expose hashed password through the list endpoint.
      select: '-password',
      collation: { locale: 'en', strength: 2 },
    });
  }

  async findByRole(role: Role): Promise<UserDocument[]> {
    return this.userModel.find({ role }).select('-password').exec();
  }

  async findByFacility(facilityId: string): Promise<UserDocument[]> {
    return this.userModel.find({ facilityId }).select('-password').exec();
  }

  async findByEntityId(entityId: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ entityId }).select('-password');
  }

  async deactivate(id: string): Promise<UserDocument | null> {
    return this.userModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
  }

  async activate(id: string): Promise<UserDocument | null> {
    return this.userModel.findByIdAndUpdate(id, { isActive: true }, { new: true });
  }

  async updateUser(id: string, dto: { email?: string }): Promise<UserDocument | null> {
    return this.userModel.findByIdAndUpdate(id, { $set: dto }, { new: true }).select('-password');
  }

  async updateEntityId(
    id: string,
    entityId: string,
    facilityId?: string,
  ): Promise<UserDocument | null> {
    const update: any = { entityId };
    if (facilityId) {
      update.facilityId = facilityId;
    }
    return this.userModel.findByIdAndUpdate(id, update, { new: true });
  }
}
