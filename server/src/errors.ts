import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import type { ApiError, ErrorCode } from './types.js';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (message: string) => new HttpError(400, 'VALIDATION_ERROR', message);
export const unauthorized = (message = 'Please log in') => new HttpError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = "You don't have permission to do that") =>
  new HttpError(403, 'FORBIDDEN', message);
export const notFound = (message = 'Not found') => new HttpError(404, 'NOT_FOUND', message);
export const versionConflict = () =>
  new HttpError(409, 'VERSION_CONFLICT', 'This document changed elsewhere. Reload to get the latest version.');

/** Unknown /api routes get a JSON 404, never the SPA's index.html. */
export const apiNotFound: RequestHandler = () => {
  throw notFound();
};

function zodMessage(err: ZodError): string {
  const issue = err.issues[0];
  if (!issue) return 'Invalid request';
  return issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message;
}

/** The one error middleware. Every error leaves as { error: { code, message } }. */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  let httpErr: HttpError;
  if (err instanceof HttpError) {
    httpErr = err;
  } else if (err instanceof ZodError) {
    httpErr = badRequest(zodMessage(err));
  } else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
    // Record vanished between the access check and the write/read (e.g. deleted mid-request).
    httpErr = notFound('Document not found');
  } else if (isBodyParserError(err, 'entity.too.large')) {
    httpErr = new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  } else if (isBodyParserError(err, 'entity.parse.failed')) {
    httpErr = badRequest('Request body is not valid JSON');
  } else {
    console.error(err);
    httpErr = new HttpError(500, 'INTERNAL', 'Something went wrong');
  }
  const body: ApiError = { error: { code: httpErr.code, message: httpErr.message } };
  res.status(httpErr.status).json(body);
};

function isBodyParserError(err: unknown, type: string): boolean {
  return typeof err === 'object' && err !== null && 'type' in err && err.type === type;
}
