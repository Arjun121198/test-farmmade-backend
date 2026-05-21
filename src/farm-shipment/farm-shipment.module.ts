import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FarmShipmentService } from './farm-shipment.service.js';
import { FarmShipmentController } from './farm-shipment.controller.js';
import { ShipmentDetailsController } from './shipment-details.controller.js';
import { FarmShipment, FarmShipmentSchema } from './schemas/farm-shipment.schema.js';
import { InwardModule } from '../inward/inward.module.js';
import { FlocksModule } from '../flocks/flocks.module.js';
import { InwardLog, InwardLogSchema } from '../inward/schemas/inward-log.schema.js';
import { GradeInLog, GradeInLogSchema } from '../grade-in/schemas/grade-in-log.schema.js';
import { GradeOutLog, GradeOutLogSchema } from '../grade-out/schemas/grade-out-log.schema.js';
import { OrderShipment, OrderShipmentSchema } from '../order-shipments/schemas/order-shipment.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: FarmShipment.name, schema: FarmShipmentSchema },
      { name: InwardLog.name, schema: InwardLogSchema },
      { name: GradeInLog.name, schema: GradeInLogSchema },
      { name: GradeOutLog.name, schema: GradeOutLogSchema },
      { name: OrderShipment.name, schema: OrderShipmentSchema },
    ]),
    InwardModule,
    FlocksModule,
  ],
  controllers: [FarmShipmentController, ShipmentDetailsController],
  providers: [FarmShipmentService],
  exports: [FarmShipmentService],
})
export class FarmShipmentModule {}
