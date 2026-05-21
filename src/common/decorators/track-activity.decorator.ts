import { SetMetadata } from '@nestjs/common';
import { ActivityAction } from '../../activity-log/schemas/activity-log.schema.js';

export const TRACK_ACTIVITY_KEY = 'track_activity';

export interface TrackActivityOptions {
  module: string;
  action: ActivityAction;
  /**
   * Dot-separated path to extract the entity ID from request/response.
   * Supports three root objects:
   *   - 'params.id'          → req.params.id
   *   - 'body.facilityId'    → req.body.facilityId
   *   - 'response._id'       → response body returned by the handler
   *
   * When omitted the interceptor falls back to:
   *   req.params.id → responseData._id → responseData.id (in that order)
   */
  entityIdPath?: string;
  /**
   * Dot-separated path to extract the entity label from request/response.
   * Same root objects as entityIdPath ('params', 'body', 'response').
   */
  entityLabelPath?: string;
  /** Static human-readable label for the entity type (overrides auto-detection). */
  entityLabel?: string;
}

/**
 * Marks a controller method for automatic activity tracking.
 * The ActivityInterceptor reads this metadata after the handler succeeds
 * and writes a record to the activity_logs collection via ActivityLogService.
 *
 * Only successful (non-throwing) handler executions are tracked.
 *
 * @example
 * @TrackActivity({ module: 'facilities', action: ActivityAction.CREATE })
 * async create(@Body() dto: CreateFacilityDto) { ... }
 *
 * @example
 * @TrackActivity({ module: 'farms', action: ActivityAction.UPDATE, entityIdPath: 'params.id' })
 * async update(@Param('id') id: string, @Body() dto: UpdateFarmDto) { ... }
 */
export const TrackActivity = (options: TrackActivityOptions) =>
  SetMetadata(TRACK_ACTIVITY_KEY, options);
