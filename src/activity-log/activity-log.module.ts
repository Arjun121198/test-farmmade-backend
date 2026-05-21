import { Module, Global } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ActivityLog, ActivityLogSchema } from './schemas/activity-log.schema.js';
import { ActivityLogService } from './activity-log.service.js';
import { ActivityLogController } from './activity-log.controller.js';

/**
 * @Global() — ActivityLogService is exported globally so any module in the
 * application can inject it without needing to import ActivityLogModule.
 *
 * ActivityLogModule itself must be imported once in AppModule.
 *
 * ActivityInterceptor (src/common/interceptors/activity.interceptor.ts) can
 * be registered globally in AppModule via:
 *
 *   { provide: APP_INTERCEPTOR, useClass: ActivityInterceptor }
 *
 * Because ActivityLogModule is global, ActivityLogService will be resolvable
 * inside the interceptor without any extra imports.
 */
@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ActivityLog.name, schema: ActivityLogSchema },
    ]),
  ],
  controllers: [ActivityLogController],
  providers: [ActivityLogService],
  exports: [ActivityLogService],
})
export class ActivityLogModule {}
