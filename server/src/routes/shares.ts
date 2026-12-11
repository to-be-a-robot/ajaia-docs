import type { DocumentShare, User } from '@prisma/client';
import { Router } from 'express';
import { requireDocumentRole } from '../access.js';
import { currentUser, toUserDto } from '../auth.js';
import { prisma } from '../db.js';
import { badRequest } from '../errors.js';
import type { ShareDto, ShareResponse, ShareRole, SharesResponse } from '../types.js';
import { docParams, shareParams, upsertShareBody } from '../validation.js';

const toShareDto = (s: DocumentShare & { user: User }): ShareDto => ({
  user: toUserDto(s.user),
  // role is validated by Zod on every write.
  role: s.role as ShareRole,
  createdAt: s.createdAt.toISOString(),
});

// Mounted at /documents/:id/shares behind requireUser. Every route is owner-only.
export const sharesRouter = Router({ mergeParams: true });

sharesRouter.get('/', async (req, res) => {
  const { id } = docParams.parse(req.params);
  await requireDocumentRole(currentUser(req).id, id, 'owner');
  const shares = await prisma.documentShare.findMany({
    where: { documentId: id },
    include: { user: true },
    orderBy: { createdAt: 'asc' },
  });
  const body: SharesResponse = { shares: shares.map(toShareDto) };
  res.json(body);
});

// Upsert: sharing again with a different role updates it.
sharesRouter.post('/', async (req, res) => {
  const { id } = docParams.parse(req.params);
  const me = currentUser(req);
  await requireDocumentRole(me.id, id, 'owner');
  const { email, role } = upsertShareBody.parse(req.body);

  const target = await prisma.user.findUnique({ where: { email } });
  if (!target) throw badRequest(`No user with email ${email}`);
  if (target.id === me.id) throw badRequest("You can't share a document with yourself");

  const share = await prisma.documentShare.upsert({
    where: { documentId_userId: { documentId: id, userId: target.id } },
    update: { role },
    create: { documentId: id, userId: target.id, role },
    include: { user: true },
  });
  const body: ShareResponse = { share: toShareDto(share) };
  res.json(body);
});

sharesRouter.delete('/:userId', async (req, res) => {
  const { id, userId } = shareParams.parse(req.params);
  await requireDocumentRole(currentUser(req).id, id, 'owner');
  await prisma.documentShare.deleteMany({ where: { documentId: id, userId } });
  res.status(204).end();
});
