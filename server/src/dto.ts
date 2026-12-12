import type { Document, User } from '@prisma/client';
import { toUserDto } from './auth.js';
import type { DocumentDto, DocumentSummary, Role } from './types.js';

export type DocWithOwner = Document & { owner: User };

export const toSummary = (doc: DocWithOwner, role: Role): DocumentSummary => ({
  id: doc.id,
  title: doc.title,
  updatedAt: doc.updatedAt.toISOString(),
  owner: toUserDto(doc.owner),
  role,
});

export const toDto = (doc: DocWithOwner, role: Role): DocumentDto => ({
  ...toSummary(doc, role),
  contentHtml: doc.contentHtml,
  version: doc.version,
  createdAt: doc.createdAt.toISOString(),
});
