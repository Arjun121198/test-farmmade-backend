import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GradeInService } from './grade-in.service.js';
import { GradeInController } from './grade-in.controller.js';
import { GradeInAccount, GradeInAccountSchema } from './schemas/grade-in-account.schema.js';
import { GradeInLog, GradeInLogSchema } from './schemas/grade-in-log.schema.js';
import { InwardLog, InwardLogSchema } from '../inward/schemas/inward-log.schema.js';
import { UsersModule } from '../users/users.module.js';
import { FacilitiesModule } from '../facilities/facilities.module.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: GradeInAccount.name, schema: GradeInAccountSchema },
      { name: GradeInLog.name, schema: GradeInLogSchema },
      { name: InwardLog.name, schema: InwardLogSchema },
    ]),
    UsersModule,
    FacilitiesModule,
  ],
  controllers: [GradeInController],
  providers: [GradeInService],
  exports: [GradeInService],
})
export class GradeInModule {}
