import type { PrismaClient } from '@prisma/client';

export const SEED_USERS = [
  { email: 'alice@ajaia.test', name: 'Alice' },
  { email: 'bob@ajaia.test', name: 'Bob' },
  { email: 'carol@ajaia.test', name: 'Carol' },
] as const;

const WELCOME_HTML =
  '<h1>Welcome to Ajaia Docs</h1>' +
  '<p>This is a demo document owned by <strong>Alice</strong> and shared with <em>Bob</em> as an editor.</p>' +
  '<ul><li>Log in as Bob to see it under "Shared with me".</li><li>Log in as Carol to confirm she cannot see it.</li></ul>';

/**
 * Idempotent: safe to run on every start. Upserts the seed users by email (without
 * overwriting their names), and creates the demo doc only if Alice owns no documents.
 * Never deletes or modifies existing documents.
 */
export async function seed(prisma: PrismaClient): Promise<void> {
  const users = await Promise.all(
    SEED_USERS.map((u) =>
      prisma.user.upsert({ where: { email: u.email }, update: {}, create: u }),
    ),
  );
  const [alice, bob] = users;

  const aliceDocs = await prisma.document.count({ where: { ownerId: alice.id } });
  if (aliceDocs === 0) {
    await prisma.document.create({
      data: {
        title: 'Welcome to Ajaia Docs',
        contentHtml: WELCOME_HTML,
        ownerId: alice.id,
        shares: { create: { userId: bob.id, role: 'editor' } },
      },
    });
  }
}
