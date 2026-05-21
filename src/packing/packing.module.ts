import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PackingService } from './packing.service.js';
import { PackingController } from './packing.controller.js';
import { PackingAccount, PackingAccountSchema } from './schemas/packing-account.schema.js';
import { UsersModule } from '../users/users.module.js';
import { FacilitiesModule } from '../facilities/facilities.module.js';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: PackingAccount.name, schema: PackingAccountSchema }]),
    UsersModule,
    FacilitiesModule,
  ],
  controllers: [PackingController],
  providers: [PackingService],
  exports: [PackingService],
})
export class PackingModule {}
