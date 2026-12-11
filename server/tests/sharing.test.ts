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

  it("bob (viewer) can't rename either: title-only PATCH returns 403 and the title is unchanged", async () => {
    const bob = await loginAs('bob');

    const res = await bob.patch(`/api/documents/${docId}`).send({ title: 'hacked' });
    expect(res.status).toBe(403);
    expect(res.body).toEqual(errorShape('FORBIDDEN'));

    const reread = await alice.get(`/api/documents/${docId}`);
    expect(reread.body.document.title).toBe("Alice's plan");
  });

  it('bob as editor can save content with the current version', async () => {
    const upgrade = await alice
      .post(`/api/documents/${docId}/shares`)
      .send({ email: 'bob@ajaia.test', role: 'editor' });
    expect(upgrade.status).toBe(200);
    const bob = await loginAs('bob');

    const current = await bob.get(`/api/documents/${docId}`);
    expect(current.body.document).toMatchObject({ role: 'editor', version: 1 });

    const res = await bob
      .patch(`/api/documents/${docId}`)
      .send({ contentHtml: '<p>edited by bob</p>', version: current.body.document.version });
    expect(res.status).toBe(200);
    expect(res.body.document).toMatchObject({ contentHtml: '<p>edited by bob</p>', version: 2 });
  });

  it('carol (no share) gets 404, not 403, so the doc stays hidden', async () => {
    const carol = await loginAs('carol');

    const res = await carol.get(`/api/documents/${docId}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual(errorShape('NOT_FOUND'));
  });
});
