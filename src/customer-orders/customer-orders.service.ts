import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Customer, CustomerDocument } from '../customers/schemas/customer.schema.js';
import { ProductMaster, ProductMasterDocument } from '../product-master/schemas/product-master.schema.js';
import { CreateCustomerOrderDto } from './dto/create-customer-order.dto.js';
import { ListCustomerOrdersQueryDto } from './dto/list-customer-orders-query.dto.js';
import { CustomerOrder, CustomerOrderDocument } from './schemas/customer-order.schema.js';
import { CustomerOrderStatus } from '../common/enums/customer-order-status.enum.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';

type CustomerOrderProductOption = {
  _id: string;
  productName: string;
  eggCount: number;
  caseCount: number;
  category: string;
  subCategory: string;
};

@Injectable()
export class CustomerOrdersService {
  constructor(
    @InjectModel(CustomerOrder.name)
    private readonly customerOrderModel: Model<CustomerOrderDocument>,
    @InjectModel(Customer.name)
    private readonly customerModel: Model<CustomerDocument>,
    @InjectModel(ProductMaster.name)
    private readonly productMasterModel: Model<ProductMasterDocument>,
  ) {}

  private async findCustomerOrFail(customerId: string): Promise<CustomerDocument> {
    const customer = await this.customerModel.findById(customerId);
    if (!customer || !customer.isActive) {
      throw new NotFoundException('Customer account not found');
    }

    return customer;
  }

  async getMetaForCustomer(customerId: string): Promise<{
    locationName: string;
    products: CustomerOrderProductOption[];
  }> {
    const customer = await this.findCustomerOrFail(customerId);
    const products = await this.productMasterModel
      .find()
      .sort({ productName: 1 })
      .lean()
      .exec();

    return {
      locationName: customer.location,
      products: products.map((product) => ({
        _id: product._id.toString(),
        productName: product.productName,
        eggCount: Number(product.eggCount) || 0,
        caseCount: Number(product.case) || 0,
        category: product.category,
        subCategory: product.subCategory,
      })),
    };
  }

  async createOrder(
    customerId: string,
    createDto: CreateCustomerOrderDto,
    createdBy: string,
  ): Promise<CustomerOrderDocument> {
    const customer = await this.findCustomerOrFail(customerId);
    const product = await this.productMasterModel.findById(createDto.productId);

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const eggCountPerPack = Number(product.eggCount) || 0;
    const packCountPerCase = Number(product.case) || 0;
    const orderPcs = Number(createDto.orderPcs) || 0;

    if (eggCountPerPack <= 0 || packCountPerCase <= 0) {
      throw new BadRequestException('Selected product has invalid packing configuration');
    }

    if (orderPcs <= 0) {
      throw new BadRequestException('Order pieces must be greater than zero');
    }

    const orderCase = Number(createDto.orderCase) || 0;
    const orderedEggQuantity = Number(createDto.orderedEggQuantity) || 0;

    const order = new this.customerOrderModel({
      customerId: customer._id,
      productId: product._id,
      locationName: customer.location,
      orderDate: createDto.orderDate,
      mfgDate: createDto.mfgDate,
      productName: product.productName,
      eggCountPerPack,
      packCountPerCase,
      orderCase,
      orderPcs,
      orderedEggQuantity,
      status: CustomerOrderStatus.ORDER_CREATED,
      createdBy,
    });

    return order.save();
  }

  async updateOrder(id: string, updateData: any, user: any): Promise<CustomerOrderDocument> {
    const order = await this.customerOrderModel.findById(id);
    if (!order) throw new NotFoundException('Order not found');

    // Only order_created status can be updated
    if (order.status !== CustomerOrderStatus.ORDER_CREATED) {
      throw new BadRequestException(`Order cannot be updated once it is in ${order.status} status`);
    }

    // Customers can only update their own orders
    if (user.role === 'customer' && order.customerId.toString() !== user.entityId) {
      throw new ForbiddenException('You can only update your own orders');
    }

    const allowed = ['orderDate', 'mfgDate', 'orderCase', 'orderPcs'];
    const filteredUpdate: any = {};
    for (const key of allowed) {
      if (updateData[key] !== undefined) filteredUpdate[key] = updateData[key];
    }

    if (filteredUpdate.orderCase !== undefined) {
      // Recalculate orderedEggQuantity based on updated or existing values
      const orderCase = filteredUpdate.orderCase;
      filteredUpdate.orderedEggQuantity = orderCase * order.packCountPerCase * order.eggCountPerPack;
      filteredUpdate.orderPcs = orderCase * order.packCountPerCase;
    }

    const updated = await this.customerOrderModel.findByIdAndUpdate(
      id,
      { $set: filteredUpdate },
      { new: true },
    );
    return updated!;
  }

  async cancelOrder(id: string, user: any): Promise<{ message: string }> {
    const order = await this.customerOrderModel.findById(id);
    if (!order) throw new NotFoundException('Order not found');

    if (
      order.status === CustomerOrderStatus.PARTIALLY_SHIPPED ||
      order.status === CustomerOrderStatus.SHIPPED
    ) {
      throw new BadRequestException('Cannot cancel an order that is already being shipped');
    }

    if (user.role === 'customer' && order.customerId.toString() !== user.entityId) {
      throw new ForbiddenException('You can only cancel your own orders');
    }

    await this.customerOrderModel.findByIdAndDelete(id);
    return { message: 'Order cancelled successfully' };
  }

  async findOrdersByCustomer(
    customerId: string,
    query: ListCustomerOrdersQueryDto,
  ): Promise<PaginatedResponse<CustomerOrderDocument>> {
    await this.findCustomerOrFail(customerId);

    const filter: Record<string, any> = {
      customerId: new Types.ObjectId(customerId),
    };
    if (query.status) filter.status = query.status;
    if (query.productId) filter.productId = new Types.ObjectId(query.productId);

    return paginate<CustomerOrderDocument>({
      model: this.customerOrderModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'orderDate', 'mfgDate', 'orderPcs', 'orderedEggQuantity', 'status'],
      searchFields: ['productName', 'locationName'],
      dateField: 'orderDate',
      populate: [
        { path: 'productId', select: 'productName eggCount case category subCategory' },
      ],
    });
  }
}
