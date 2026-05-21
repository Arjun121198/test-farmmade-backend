import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TraceabilityService } from './traceability.service.js';
import { TraceabilityController } from './traceability.controller.js';
import {
  TraceabilityRecord,
  TraceabilityRecordSchema,
} from './schemas/traceability-record.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: TraceabilityRecord.name, schema: TraceabilityRecordSchema },
    ]),
  ],
  controllers: [TraceabilityController],
  providers: [TraceabilityService],
  exports: [TraceabilityService],
})
export class TraceabilityModule {}
