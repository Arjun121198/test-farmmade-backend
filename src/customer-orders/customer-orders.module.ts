import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CustomerOrdersController } from './customer-orders.controller.js';
import { CustomerOrdersService } from './customer-orders.service.js';
import { CustomerOrder, CustomerOrderSchema } from './schemas/customer-order.schema.js';
import { Customer, CustomerSchema } from '../customers/schemas/customer.schema.js';
import { ProductMaster, ProductMasterSchema } from '../product-master/schemas/product-master.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CustomerOrder.name, schema: CustomerOrderSchema },
      { name: Customer.name, schema: CustomerSchema },
      { name: ProductMaster.name, schema: ProductMasterSchema },
    ]),
  ],
  controllers: [CustomerOrdersController],
  providers: [CustomerOrdersService],
  exports: [CustomerOrdersService],
})
export class CustomerOrdersModule {}
