import type { ErrorRequestHandler, Request, Response, NextFunction } from 'express';
export class AppError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) { super(message); }
}
export function ok(res: Response, data: unknown, status = 200, meta: unknown = null) { return res.status(status).json({ success: true, data, error: null, meta }); }
export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  const e = err instanceof AppError ? err : (err as any)?.type === 'entity.parse.failed' ? new AppError(400, 'VALIDATION_ERROR', 'Request body is not valid JSON.') : new AppError(500, 'INTERNAL', 'An unexpected error occurred.');
  console.error(JSON.stringify({ level: 'error', requestId: req.requestId, code: e.code, status: e.status }));
  res.status(e.status).json({ success: false, data: null, error: { code: e.code, message: e.message, ...(e.fields ? { fields: e.fields } : {}) }, meta: null });
};
export function validate(schema: { parse: (v: unknown) => unknown }, pick: (req: Request) => unknown) { return (req: Request, _res: Response, next: NextFunction) => { try { (req as any).validated = schema.parse(pick(req)); next(); } catch (e: any) { next(new AppError(400, 'VALIDATION_ERROR', 'Request validation failed.', Object.fromEntries((e.issues ?? []).map((i: any) => [i.path.join('.'), i.message])))); } }; }
