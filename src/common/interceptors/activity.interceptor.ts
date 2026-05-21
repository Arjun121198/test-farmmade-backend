import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { Request } from 'express';
import {
  TRACK_ACTIVITY_KEY,
  TrackActivityOptions,
} from '../decorators/track-activity.decorator.js';
import { ActivityLogService } from '../../activity-log/activity-log.service.js';

/**
 * Traverse a dot-separated path (e.g. 'params.id', 'response._id') against
 * a plain object and return the leaf value as a string, or undefined.
 */
function extractValueByPath(obj: any, path: string): string | undefined {
  if (!path) return undefined;
  const parts = path.split('.');
  let current = obj;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    current = current[part];
  }
  return current != null ? String(current) : undefined;
}

@Injectable()
export class ActivityInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ActivityInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly activityLogService: ActivityLogService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const options = this.reflector.getAllAndOverride<TrackActivityOptions | undefined>(
      TRACK_ACTIVITY_KEY,
      [context.getHandler(), context.getClass()],
    );

    // No @TrackActivity metadata — pass straight through
    if (!options) {
      return next.handle();
    }

    const ctx = context.switchToHttp();
    const req = ctx.getRequest<Request>();
    const user = (req as any).user;

    return next.handle().pipe(
      tap({
        next: (responseData) => {
          // Unauthenticated requests (e.g. public endpoints) are not tracked
          if (!user) return;

          const rawParamId = req.params?.['id'];
          const paramId = Array.isArray(rawParamId) ? rawParamId[0] : rawParamId;
          const entityId = options.entityIdPath
            ? extractValueByPath(
                { params: req.params, body: req.body, response: responseData },
                options.entityIdPath,
              )
            : (paramId ??
              responseData?._id?.toString() ??
              responseData?.id?.toString());

          const entityLabel =
            options.entityLabel ??
            (options.entityLabelPath
              ? extractValueByPath(
                  { params: req.params, body: req.body, response: responseData },
                  options.entityLabelPath,
                )
              : undefined) ??
            responseData?.name ??
            responseData?.userId ??
            responseData?.productName ??
            responseData?.flockName;

          this.activityLogService
            .track(user.userId, user.role, options.module, options.action, {
              entityId,
              entityLabel,
              ipAddress: req.ip,
              userAgent: req.get('user-agent'),
              requestId: Array.isArray(req.headers['x-request-id'])
                ? req.headers['x-request-id'][0]
                : req.headers['x-request-id'],
            })
            .catch((err) => this.logger.error('Activity tracking failed', err));
        },
        error: () => {
          // Do not log failed actions — only successful operations are tracked
        },
      }),
    );
  }
}
