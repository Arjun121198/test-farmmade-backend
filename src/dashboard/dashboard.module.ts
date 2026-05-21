import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Facility, FacilitySchema } from '../facilities/schemas/facility.schema.js';
import { FarmShipment, FarmShipmentSchema } from '../farm-shipment/schemas/farm-shipment.schema.js';
import { InwardLog, InwardLogSchema } from '../inward/schemas/inward-log.schema.js';
import { GradeInLog, GradeInLogSchema } from '../grade-in/schemas/grade-in-log.schema.js';
import { GradeOutLog, GradeOutLogSchema } from '../grade-out/schemas/grade-out-log.schema.js';
import { OrderShipment, OrderShipmentSchema } from '../order-shipments/schemas/order-shipment.schema.js';
import { CustomerOrder, CustomerOrderSchema } from '../customer-orders/schemas/customer-order.schema.js';
import { DashboardService } from './dashboard.service.js';
import { DashboardController } from './dashboard.controller.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Facility.name, schema: FacilitySchema },
      { name: FarmShipment.name, schema: FarmShipmentSchema },
      { name: InwardLog.name, schema: InwardLogSchema },
      { name: GradeInLog.name, schema: GradeInLogSchema },
      { name: GradeOutLog.name, schema: GradeOutLogSchema },
      { name: OrderShipment.name, schema: OrderShipmentSchema },
      { name: CustomerOrder.name, schema: CustomerOrderSchema },
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
