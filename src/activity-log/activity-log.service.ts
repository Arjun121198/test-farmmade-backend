import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ActivityLog, ActivityLogDocument, ActivityAction } from './schemas/activity-log.schema.js';
import { CreateActivityLogDto } from './dto/create-activity-log.dto.js';
import { FilterActivityLogDto } from './dto/filter-activity-log.dto.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';

@Injectable()
export class ActivityLogService {
  private readonly logger = new Logger(ActivityLogService.name);

  constructor(
    @InjectModel(ActivityLog.name)
    private readonly activityLogModel: Model<ActivityLogDocument>,
  ) {}

  /**
   * Log an activity. Fire-and-forget — never throws to avoid disrupting the main request.
   */
  async log(dto: CreateActivityLogDto): Promise<void> {
    try {
      await this.activityLogModel.create(dto);
    } catch (error) {
      // Activity logging must never break the main flow
      this.logger.error('Failed to write activity log', error);
    }
  }

  /**
   * Convenience method for logging from services/controllers.
   */
  async track(
    userId: string,
    userRole: string,
    module: string,
    action: ActivityAction,
    options?: {
      entityId?: string;
      entityLabel?: string;
      metadata?: Record<string, any>;
      ipAddress?: string;
      userAgent?: string;
      requestId?: string;
    },
  ): Promise<void> {
    return this.log({
      userId,
      userRole,
      module,
      action,
      ...options,
    });
  }

  async findAll(query: FilterActivityLogDto): Promise<PaginatedResponse<ActivityLogDocument>> {
    const filter: Record<string, any> = {};
    if (query.userId) filter.userId = query.userId;
    if (query.module) filter.module = query.module;
    if (query.action) filter.action = query.action;
    if (query.entityId) filter.entityId = query.entityId;
    if (query.userRole) filter.userRole = query.userRole;

    return paginate<ActivityLogDocument>({
      model: this.activityLogModel,
      filter,
      query,
      defaultSortBy: 'createdAt',
      allowedSortFields: ['createdAt', 'userId', 'module', 'action', 'userRole'],
      searchFields: ['userId', 'module', 'entityLabel'],
      dateField: 'createdAt',
      collation: { locale: 'en', strength: 2 },
    });
  }

  async getFilterOptions(): Promise<{
    modules: string[];
    users: { userId: string; userRole: string }[];
    roles: string[];
    actions: string[];
  }> {
    const [modules, users, roles, actions] = await Promise.all([
      this.activityLogModel.distinct('module'),
      this.activityLogModel.aggregate([
        { $group: { _id: '$userId', userRole: { $first: '$userRole' } } },
        { $project: { userId: '$_id', userRole: 1, _id: 0 } },
        { $sort: { userId: 1 } },
      ]),
      this.activityLogModel.distinct('userRole'),
      this.activityLogModel.distinct('action'),
    ]);
    return {
      modules: (modules as string[]).sort(),
      users,
      roles: (roles as string[]).sort(),
      actions: (actions as string[]).sort(),
    };
  }

  async findByEntity(entityId: string, limit = 20): Promise<ActivityLogDocument[]> {
    return this.activityLogModel
      .find({ entityId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec() as Promise<ActivityLogDocument[]>;
  }

  async findByUser(userId: string, limit = 50): Promise<ActivityLogDocument[]> {
    return this.activityLogModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec() as Promise<ActivityLogDocument[]>;
  }

  async getStats(): Promise<{
    totalLogs: number;
    todayLogs: number;
    actionBreakdown: { action: string; count: number }[];
    moduleBreakdown: { module: string; count: number }[];
  }> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalLogs, todayLogs, actionBreakdown, moduleBreakdown] = await Promise.all([
      this.activityLogModel.countDocuments(),
      this.activityLogModel.countDocuments({ createdAt: { $gte: today } }),
      this.activityLogModel.aggregate([
        { $group: { _id: '$action', count: { $sum: 1 } } },
        { $project: { action: '$_id', count: 1, _id: 0 } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      this.activityLogModel.aggregate([
        { $group: { _id: '$module', count: { $sum: 1 } } },
        { $project: { module: '$_id', count: 1, _id: 0 } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
    ]);

    return { totalLogs, todayLogs, actionBreakdown, moduleBreakdown };
  }
}
