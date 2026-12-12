import type { Document, User } from '@prisma/client';
import { Router } from 'express';
import { requireDocumentRole } from '../access.js';
import { currentUser, requireUser, toUserDto } from '../auth.js';
import { DEFAULT_DOCUMENT_TITLE } from '../constants.js';
import { prisma } from '../db.js';
import { versionConflict } from '../errors.js';
import { sanitizeContent } from '../sanitize.js';
import type {
  DocumentDto,
  DocumentListResponse,
  DocumentResponse,
  DocumentSummary,
  Role,
} from '../types.js';
import { createDocBody, docParams, updateDocBody } from '../validation.js';
import { sharesRouter } from './shares.js';

type DocWithOwner = Document & { owner: User };

const toSummary = (doc: DocWithOwner, role: Role): DocumentSummary => ({
  id: doc.id,
  title: doc.title,
  updatedAt: doc.updatedAt.toISOString(),
  owner: toUserDto(doc.owner),
  role,
});

const toDto = (doc: DocWithOwner, role: Role): DocumentDto => ({
  ...toSummary(doc, role),
  contentHtml: doc.contentHtml,
  version: doc.version,
  createdAt: doc.createdAt.toISOString(),
});

async function loadDocument(id: string, role: Role): Promise<DocumentResponse> {
  const doc = await prisma.document.findUniqueOrThrow({ where: { id }, include: { owner: true } });
  return { document: toDto(doc, role) };
}

export const documentsRouter = Router();
documentsRouter.use(requireUser);

documentsRouter.get('/', async (req, res) => {
  const user = currentUser(req);
  const [owned, shares] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: user.id },
      include: { owner: true },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.documentShare.findMany({
      where: { userId: user.id },
      include: { document: { include: { owner: true } } },
      orderBy: { document: { updatedAt: 'desc' } },
    }),
  ]);
  const body: DocumentListResponse = {
    owned: owned.map((d) => toSummary(d, 'owner')),
    // role is validated on write; the cast mirrors the DB constraint enforced by Zod.
    shared: shares.map((s) => toSummary(s.document, s.role as Role)),
  };
  res.json(body);
});

documentsRouter.post('/', async (req, res) => {
  const { title } = createDocBody.parse(req.body ?? {});
  const doc = await prisma.document.create({
    data: { title: title ?? DEFAULT_DOCUMENT_TITLE, ownerId: currentUser(req).id },
    include: { owner: true },
  });
  const body: DocumentResponse = { document: toDto(doc, 'owner') };
  res.status(201).json(body);
});

documentsRouter.get('/:id', async (req, res) => {
  const { id } = docParams.parse(req.params);
  const role = await requireDocumentRole(currentUser(req).id, id, 'viewer');
  res.json(await loadDocument(id, role));
});

documentsRouter.patch('/:id', async (req, res) => {
  const { id } = docParams.parse(req.params);
  // Access first, so a doc you can't see is a 404 even if the body is invalid.
  const role = await requireDocumentRole(currentUser(req).id, id, 'editor');
  const { title, contentHtml, version } = updateDocBody.parse(req.body);

  if (contentHtml !== undefined) {
    // Check-and-bump in one statement. A stale version matches no row and nothing is written,
    // including the title, so a mixed PATCH is all-or-nothing.
    const { count } = await prisma.document.updateMany({
      where: { id, version },
      data: {
        contentHtml: sanitizeContent(contentHtml),
        version: { increment: 1 },
        ...(title !== undefined && { title }),
      },
    });
    if (count === 0) throw versionConflict();
  } else {
    // Title-only: last write wins, version unchanged.
    await prisma.document.update({ where: { id }, data: { title } });
  }
  res.json(await loadDocument(id, role));
});

documentsRouter.delete('/:id', async (req, res) => {
  const { id } = docParams.parse(req.params);
  await requireDocumentRole(currentUser(req).id, id, 'owner');
  await prisma.document.delete({ where: { id } });
  res.status(204).end();
});

documentsRouter.use('/:id/shares', sharesRouter);
