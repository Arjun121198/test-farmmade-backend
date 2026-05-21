import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OrderShipmentsController } from './order-shipments.controller.js';
import { OrderShipmentsService } from './order-shipments.service.js';
import { OrderShipment, OrderShipmentSchema } from './schemas/order-shipment.schema.js';
import { CustomerOrder, CustomerOrderSchema } from '../customer-orders/schemas/customer-order.schema.js';
import { GradeOutLog, GradeOutLogSchema } from '../grade-out/schemas/grade-out-log.schema.js';
import { Farm, FarmSchema } from '../farms/schemas/farm.schema.js';
import { ProductMaster, ProductMasterSchema } from '../product-master/schemas/product-master.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: OrderShipment.name, schema: OrderShipmentSchema },
      { name: CustomerOrder.name, schema: CustomerOrderSchema },
      { name: GradeOutLog.name, schema: GradeOutLogSchema },
      { name: Farm.name, schema: FarmSchema },
      { name: ProductMaster.name, schema: ProductMasterSchema },
    ]),
  ],
  controllers: [OrderShipmentsController],
  providers: [OrderShipmentsService],
  exports: [OrderShipmentsService],
})
export class OrderShipmentsModule {}
