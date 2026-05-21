import { Model } from 'mongoose';
import { PaginationQueryDto, SortOrder } from '../dto/pagination-query.dto.js';
import {
  PaginatedResponse,
  buildPaginationMeta,
} from '../dto/paginated-response.js';

// Mongoose 9.x dropped `FilterQuery` and `PopulateOptions` from its public
// type exports, so we use loose record types here. This keeps the helper
// generic across every model without leaking internal mongoose typings.
type FilterRecord = Record<string, any>;
type PopulatePath = string | { path: string; select?: string };
type SortDirection = 1 | -1;

export interface PaginateOptions<T> {
  model: Model<T>;
  /**
   * Base filter (e.g. role-scoped: { farmId: req.user.entityId }). Search and
   * date-range conditions are merged on top.
   */
  filter: FilterRecord;
  query: PaginationQueryDto;
  /** Field used when `query.sortBy` is empty or not in the whitelist. */
  defaultSortBy: string;
  /**
   * Whitelist — only these field names are accepted as `sortBy` values.
   * Anything else falls back to `defaultSortBy`. Never sort by a raw user value.
   */
  allowedSortFields?: string[];
  /**
   * Whitelist of fields the `search` term will match against (case-insensitive
   * regex `$or`). Restrict to fields that are safe to expose for substring search.
   */
  searchFields?: string[];
  /** Schema field used for `dateFrom` / `dateTo` filtering (e.g. 'date', 'createdAt'). */
  dateField?: string;
  /** Mongoose `.select(...)` projection (space-separated, supports '-field'). */
  select?: string;
  populate?: PopulatePath[];
  /**
   * Mongo collation. Pass `{ locale: 'en', strength: 2 }` for case-insensitive
   * sort on string fields like name/code.
   */
  collation?: { locale: string; strength?: number };
}

/** Escape regex metacharacters so user input can't change the regex shape. */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

/**
 * Generic paginate helper used by every list endpoint. Runs `countDocuments`
 * and the page query in parallel, applies `.lean()` for read-path speed, and
 * returns the uniform PaginatedResponse envelope.
 */
export async function paginate<T>(
  opts: PaginateOptions<T>,
): Promise<PaginatedResponse<T>> {
  const {
    model,
    query,
    defaultSortBy,
    allowedSortFields,
    searchFields,
    dateField,
    populate,
    collation,
  } = opts;

  const filter: FilterRecord = { ...opts.filter };

  // Search → case-insensitive regex $or across whitelisted fields.
  if (query.search && searchFields?.length) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    const searchClause = {
      $or: searchFields.map((field) => ({ [field]: rx })),
    };
    if (filter.$and) {
      filter.$and.push(searchClause);
    } else {
      Object.assign(filter, searchClause);
    }
  }

  // Date range → on dateField. Inclusive on both ends; upper bound expanded
  // to end-of-day so picking 'to: 2026-04-28' covers the full day.
  if (dateField && (query.dateFrom || query.dateTo)) {
    const range: Record<string, Date> = {};
    if (query.dateFrom) range.$gte = new Date(query.dateFrom);
    if (query.dateTo) range.$lte = endOfDay(new Date(query.dateTo));
    filter[dateField] = range;
  }

  const sortBy =
    query.sortBy && allowedSortFields?.includes(query.sortBy)
      ? query.sortBy
      : defaultSortBy;
  const sortDir: SortDirection = query.sortOrder === SortOrder.ASC ? 1 : -1;
  const sort: Record<string, SortDirection> = { [sortBy]: sortDir };

  const skip = (query.page - 1) * query.limit;

  const [total, data] = await Promise.all([
    model.countDocuments(filter as any).exec(),
    (() => {
      let q = model
        .find(filter as any)
        .sort(sort as any)
        .skip(skip)
        .limit(query.limit);
      if (opts.select) {
        q = q.select(opts.select);
      }
      if (collation) {
        q = q.collation(collation);
      }
      populate?.forEach((p) => {
        q = q.populate(p as any);
      });
      return q.lean().exec() as unknown as Promise<T[]>;
    })(),
  ]);

  return {
    data,
    meta: buildPaginationMeta(total, query.page, query.limit),
  };
}

/**
 * Apply server-side pagination to an aggregation pipeline. Use this when the
 * "documents" come from $lookup / $project / $addFields stages (e.g. queue
 * endpoints that compute "remaining eggs" from child collections) and a plain
 * `find()` won't do.
 *
 * Caller supplies the pipeline up to the point where filtering / sorting are
 * already applied (anything that affects which docs land on a page). The
 * helper appends a single $facet stage that runs $count and $skip+$limit in
 * one round-trip, then unwraps the result into the standard envelope.
 */
export async function paginateAggregate<T>(opts: {
  model: Model<any>;
  pipeline: Record<string, any>[];
  page: number;
  limit: number;
}): Promise<PaginatedResponse<T>> {
  const { model, pipeline, page, limit } = opts;
  const skip = (page - 1) * limit;

  const stages: any[] = [
    ...pipeline,
    {
      $facet: {
        data: [{ $skip: skip }, { $limit: limit }],
        totalDocs: [{ $count: 'count' }],
      },
    },
  ];
  const result = await model.aggregate(stages).exec();

  const facet = (result?.[0] as any) || { data: [], totalDocs: [] };
  const total = facet.totalDocs?.[0]?.count || 0;

  return {
    data: facet.data as T[],
    meta: buildPaginationMeta(total, page, limit),
  };
}
