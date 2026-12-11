import request from 'supertest';
import { expect } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';
import { seed } from '../src/seed.js';

export const app = createApp();
export type Agent = ReturnType<typeof request.agent>;
export type SeedUser = 'alice' | 'bob' | 'carol';

/** Wipes all rows and re-runs the seed. Refuses to touch anything but the test DB. */
export async function resetDb(): Promise<void> {
  if (!process.env.DATABASE_URL?.includes('test.db')) {
    throw new Error(`resetDb refused: DATABASE_URL is not the test DB (${process.env.DATABASE_URL})`);
  }
  await prisma.documentShare.deleteMany();
  await prisma.document.deleteMany();
  await prisma.user.deleteMany();
  await seed(prisma);
}

/** Returns a Supertest agent that carries the session cookie. */
export async function loginAs(user: SeedUser): Promise<Agent> {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: `${user}@ajaia.test` });
  if (res.status !== 200) throw new Error(`login as ${user} failed: ${res.status}`);
  return agent;
}

/** Creates a doc as `agent` and returns its id. */
export async function createDoc(agent: Agent, title?: string): Promise<string> {
  const res = await agent.post('/api/documents').send(title === undefined ? {} : { title });
  if (res.status !== 201) throw new Error(`create failed: ${res.status}`);
  return res.body.document.id as string;
}

export const errorShape = (code: string) => ({
  error: { code, message: expect.any(String) },
});
