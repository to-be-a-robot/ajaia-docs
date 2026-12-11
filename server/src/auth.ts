import type { User } from '@prisma/client';
import type { CookieOptions, Request, RequestHandler } from 'express';
import { prisma } from './db.js';
import { unauthorized } from './errors.js';
import type { UserDto } from './types.js';

declare global {
  // Express's documented augmentation point for adding fields to req.
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export const SESSION_COOKIE = 'uid';

export const sessionCookieOptions: CookieOptions = {
  httpOnly: true,
  signed: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET must be set in production');
  }
  return 'dev-only-insecure-session-secret';
}

/** Mock auth: the signed cookie holds the user id. Bad, missing, or stale cookie → 401. */
export const requireUser: RequestHandler = async (req, _res, next) => {
  // cookie-parser puts verified values here; a bad signature becomes `false`, unsigned cookies are absent.
  const userId: unknown = req.signedCookies[SESSION_COOKIE];
  if (typeof userId !== 'string') throw unauthorized();
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw unauthorized();
  req.user = user;
  next();
};

/** For handlers behind requireUser. */
export function currentUser(req: Request): User {
  if (!req.user) throw unauthorized();
  return req.user;
}

export const toUserDto = ({ id, email, name }: User): UserDto => ({ id, email, name });
