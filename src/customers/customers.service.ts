import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Customer, CustomerDocument } from './schemas/customer.schema.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { ListCustomersQueryDto } from './dto/list-customers-query.dto.js';
import { UsersService } from '../users/users.service.js';
import { Role } from '../common/enums/role.enum.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';

@Injectable()
export class CustomersService {
  private readonly logger = new Logger(CustomersService.name);

  constructor(
    @InjectModel(Customer.name) private customerModel: Model<CustomerDocument>,
    private readonly usersService: UsersService,
  ) {}

  async create(
    createCustomerDto: CreateCustomerDto,
    createdBy?: string,
  ): Promise<{ customer: CustomerDocument; credentials: { userId: string; password: string } }> {
    const count = await this.customerModel.countDocuments();
    const code = `CUST${String(count + 1).padStart(3, '0')}`;

    const customer = new this.customerModel({
      ...createCustomerDto,
      code,
      createdBy,
    });

    const savedCustomer = await customer.save();
    this.logger.log(`Customer created: ${code} - ${createCustomerDto.location}`);

    // Auto-create user account for this customer
    const userResult = await this.usersService.createForEntity(
      Role.CUSTOMER,
      savedCustomer._id.toString(),
      undefined,
      createdBy,
    );

    return {
      customer: savedCustomer,
      credentials: {
        userId: userResult.user.userId,
        password: userResult.plainPassword,
      },
    };
  }

  async findAll(query: ListCustomersQueryDto): Promise<PaginatedResponse<CustomerDocument>> {
    const filter: Record<string, any> = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive;

    return paginate<CustomerDocument>({
      model: this.customerModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'name', 'code', 'isActive'],
      searchFields: ['name', 'code', 'location'],
      collation: { locale: 'en', strength: 2 },
    });
  }

  async findById(id: string): Promise<CustomerDocument | null> {
    return this.customerModel.findById(id);
  }

  async update(
    id: string,
    updateDto: Partial<CreateCustomerDto>,
  ): Promise<CustomerDocument | null> {
    return this.customerModel.findByIdAndUpdate(id, updateDto, { new: true });
  }

  async deactivate(id: string): Promise<CustomerDocument | null> {
    return this.customerModel.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true },
    );
  }
}
