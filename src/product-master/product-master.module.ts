import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProductMaster, ProductMasterSchema } from './schemas/product-master.schema.js';
import { ProductMasterController } from './product-master.controller.js';
import { ProductMasterService } from './product-master.service.js';
import { ProductMasterRepository } from './product-master.repository.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ProductMaster.name, schema: ProductMasterSchema },
    ]),
  ],
  controllers: [ProductMasterController],
  providers: [ProductMasterService, ProductMasterRepository],
  exports: [ProductMasterService, ProductMasterRepository],
})
export class ProductMasterModule {}
