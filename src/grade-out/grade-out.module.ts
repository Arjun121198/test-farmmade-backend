import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { GradeOutService } from './grade-out.service.js';
import { GradeOutController } from './grade-out.controller.js';
import { GradeOutAccount, GradeOutAccountSchema } from './schemas/grade-out-account.schema.js';
import { GradeOutLog, GradeOutLogSchema } from './schemas/grade-out-log.schema.js';
import { GradeInLog, GradeInLogSchema } from '../grade-in/schemas/grade-in-log.schema.js';
import { UsersModule } from '../users/users.module.js';
import { FacilitiesModule } from '../facilities/facilities.module.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: GradeOutAccount.name, schema: GradeOutAccountSchema },
      { name: GradeOutLog.name, schema: GradeOutLogSchema },
      { name: GradeInLog.name, schema: GradeInLogSchema },
    ]),
    UsersModule,
    FacilitiesModule,
  ],
  controllers: [GradeOutController],
  providers: [GradeOutService],
  exports: [GradeOutService],
})
export class GradeOutModule {}
