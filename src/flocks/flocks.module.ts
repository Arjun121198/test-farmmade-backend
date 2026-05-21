import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FlocksService } from './flocks.service.js';
import { FlocksController } from './flocks.controller.js';
import { Flock, FlockSchema } from './schemas/flock.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Flock.name, schema: FlockSchema },
    ]),
  ],
  controllers: [FlocksController],
  providers: [FlocksService],
  exports: [FlocksService],
})
export class FlocksModule {}
