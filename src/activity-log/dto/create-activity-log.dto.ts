import { ActivityAction } from '../schemas/activity-log.schema.js';

export class CreateActivityLogDto {
  userId: string;
  userRole: string;
  module: string;
  action: ActivityAction;
  entityId?: string;
  entityLabel?: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}
