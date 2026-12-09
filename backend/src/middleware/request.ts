import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
export const requestContext: RequestHandler = (req, res, next) => { req.requestId = req.header('x-request-id')?.slice(0, 100) || randomUUID(); res.setHeader('x-request-id', req.requestId); const start = Date.now(); res.on('finish', () => console.log(JSON.stringify({ level: 'info', requestId: req.requestId, method: req.method, path: req.path, status: res.statusCode, latencyMs: Date.now() - start }))); next(); };
