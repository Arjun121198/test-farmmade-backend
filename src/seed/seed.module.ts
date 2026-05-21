import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SeedService } from './seed.service.js';
import { UsersModule } from '../users/users.module.js';
import { ProductMaster, ProductMasterSchema } from '../product-master/schemas/product-master.schema.js';

@Module({
  imports: [
    UsersModule,
    MongooseModule.forFeature([{ name: ProductMaster.name, schema: ProductMasterSchema }]),
  ],
  providers: [SeedService],
})
export class SeedModule {}
