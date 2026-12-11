import { Router } from 'express';
import { requireUser, toUserDto } from '../auth.js';
import { prisma } from '../db.js';
import type { UsersResponse } from '../types.js';

export const usersRouter = Router();

// For the share picker. Only seeded users exist.
usersRouter.get('/', requireUser, async (_req, res) => {
  const users = await prisma.user.findMany({ orderBy: { name: 'asc' } });
  const body: UsersResponse = { users: users.map(toUserDto) };
  res.json(body);
});
