import { beforeEach, describe, expect, it } from 'vitest';
import { type Agent, createDoc, errorShape, loginAs, resetDb } from './helpers.js';

describe('sharing and access rules', () => {
  let alice: Agent;
  let docId: string;

  beforeEach(async () => {
    await resetDb();
    alice = await loginAs('alice');
    docId = await createDoc(alice, "Alice's plan");
    const share = await alice
      .post(`/api/documents/${docId}/shares`)
      .send({ email: 'bob@ajaia.test', role: 'viewer' });
    expect(share.status).toBe(200);
  });

  it("bob sees alice's doc under `shared` with the owner's name and his role", async () => {
    const bob = await loginAs('bob');

    const res = await bob.get('/api/documents');
    expect(res.status).toBe(200);
    const shared = res.body.shared.find((d: { id: string }) => d.id === docId);
    expect(shared).toMatchObject({ title: "Alice's plan", role: 'viewer', owner: { name: 'Alice' } });
    expect(res.body.owned.some((d: { id: string }) => d.id === docId)).toBe(false);
  });

  it('bob (viewer) can read the doc but his PATCH returns 403', async () => {
    const bob = await loginAs('bob');

    const read = await bob.get(`/api/documents/${docId}`);
    expect(read.status).toBe(200);
    expect(read.body.document.role).toBe('viewer');

    const write = await bob.patch(`/api/documents/${docId}`).send({ contentHtml: '<p>hi</p>', version: 1 });
    expect(write.status).toBe(403);
    expect(write.body).toEqual(errorShape('FORBIDDEN'));
  });

  it('carol (no share) gets 404, not 403, so the doc stays hidden', async () => {
    const carol = await loginAs('carol');

    const res = await carol.get(`/api/documents/${docId}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual(errorShape('NOT_FOUND'));
  });
});
