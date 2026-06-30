import { Request } from 'express';

export interface PageParams {
  page: number;
  limit: number; // 0 = no limit (return everything)
  skip: number;
}

// Reads ?page & ?limit. When `limit` is absent the endpoint returns all rows
// (keeps public list pages working); when present it paginates server-side.
export function pageParams(req: Request): PageParams {
  const page = Math.max(1, Number(req.query.page) || 1);
  const hasLimit = req.query.limit !== undefined && req.query.limit !== '';
  const limit = hasLimit
    ? Math.min(100, Math.max(1, Number(req.query.limit) || 10))
    : 0;
  return { page, limit, skip: (page - 1) * limit };
}

export function pageResult<T>(
  items: T[],
  total: number,
  page: number,
  limit: number
) {
  return {
    items,
    total,
    page,
    limit: limit || total,
    totalPages: limit ? Math.ceil(total / limit) : 1,
  };
}
