import { prisma } from './db.js';
import { forbidden, notFound } from './errors.js';
import type { Role } from './types.js';

/** The single source of truth for who can do what with a document. null = no access. */
export async function getDocumentRole(userId: string, docId: string): Promise<Role | null> {
  const doc = await prisma.document.findUnique({
    where: { id: docId },
    select: { ownerId: true, shares: { where: { userId }, select: { role: true } } },
  });
  if (!doc) return null;
  if (doc.ownerId === userId) return 'owner';
  const role = doc.shares[0]?.role;
  return role === 'editor' || role === 'viewer' ? role : null;
}

const RANK: Record<Role, number> = { viewer: 0, editor: 1, owner: 2 };

/** No access → 404 (don't reveal the doc exists). Too low a role → 403. Returns the caller's role. */
export async function requireDocumentRole(userId: string, docId: string, min: Role): Promise<Role> {
  const role = await getDocumentRole(userId, docId);
  if (!role) throw notFound('Document not found');
  if (RANK[role] < RANK[min]) {
    throw forbidden(min === 'owner' ? 'Only the owner can do that' : 'You have view-only access');
  }
  return role;
}
