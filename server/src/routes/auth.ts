import { Router } from 'express';
import { currentUser, requireUser, SESSION_COOKIE, sessionCookieOptions, toUserDto } from '../auth.js';
import { prisma } from '../db.js';
import { unauthorized } from '../errors.js';
import type { UserResponse } from '../types.js';
import { loginBody } from '../validation.js';

export const authRouter = Router();

authRouter.post('/login', async (req, res) => {
  const { email } = loginBody.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw unauthorized('No account with that email');
  res.cookie(SESSION_COOKIE, user.id, sessionCookieOptions);
  const body: UserResponse = { user: toUserDto(user) };
  res.json(body);
});

authRouter.post('/logout', (_req, res) => {
  const { maxAge: _maxAge, ...clearOptions } = sessionCookieOptions;
  res.clearCookie(SESSION_COOKIE, clearOptions);
  res.status(204).end();
});

authRouter.get('/me', requireUser, (req, res) => {
  const body: UserResponse = { user: toUserDto(currentUser(req)) };
  res.json(body);
});
