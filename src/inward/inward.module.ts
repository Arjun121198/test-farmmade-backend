import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { InwardService } from './inward.service.js';
import { InwardController } from './inward.controller.js';
import { InwardAccount, InwardAccountSchema } from './schemas/inward-account.schema.js';
import { InwardLog, InwardLogSchema } from './schemas/inward-log.schema.js';
import { FarmShipment, FarmShipmentSchema } from '../farm-shipment/schemas/farm-shipment.schema.js';
import { UsersModule } from '../users/users.module.js';
import { FacilitiesModule } from '../facilities/facilities.module.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: InwardAccount.name, schema: InwardAccountSchema },
      { name: InwardLog.name, schema: InwardLogSchema },
      { name: FarmShipment.name, schema: FarmShipmentSchema },
    ]),
    UsersModule,
    FacilitiesModule,
  ],
  controllers: [InwardController],
  providers: [InwardService],
  exports: [InwardService],
})
export class InwardModule {}
