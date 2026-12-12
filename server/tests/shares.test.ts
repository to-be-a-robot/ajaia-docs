import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/db.js';
import { type Agent, createDoc, errorShape, loginAs, resetDb } from './helpers.js';

const share = (agent: Agent, docId: string, email: string, role: 'editor' | 'viewer') =>
  agent.post(`/api/documents/${docId}/shares`).send({ email, role });

describe('share management and delete', () => {
  let alice: Agent;
  let bob: Agent;
  let docId: string;

  beforeEach(async () => {
    await resetDb();
    alice = await loginAs('alice');
    bob = await loginAs('bob');
    docId = await createDoc(alice, 'Team plan');
  });

  it('a non-owner (editor) sharing gets 403', async () => {
    await share(alice, docId, 'bob@ajaia.test', 'editor');

    const res = await share(bob, docId, 'carol@ajaia.test', 'viewer');
    expect(res.status).toBe(403);
    expect(res.body).toEqual(errorShape('FORBIDDEN'));
  });

  it('sharing with yourself gets 400', async () => {
    const res = await share(alice, docId, 'alice@ajaia.test', 'editor');
    expect(res.status).toBe(400);
    expect(res.body).toEqual(errorShape('VALIDATION_ERROR'));
  });

  it('sharing with an unknown email gets 400', async () => {
    const res = await share(alice, docId, 'nobody@ajaia.test', 'viewer');
    expect(res.status).toBe(400);
    expect(res.body).toEqual(errorShape('VALIDATION_ERROR'));
  });

  it('re-sharing updates the role instead of adding a second share (upsert)', async () => {
    expect((await share(alice, docId, 'bob@ajaia.test', 'viewer')).status).toBe(200);
    const again = await share(alice, docId, 'bob@ajaia.test', 'editor');
    expect(again.status).toBe(200);
    expect(again.body.share).toMatchObject({ role: 'editor', user: { email: 'bob@ajaia.test' } });

    const list = await alice.get(`/api/documents/${docId}/shares`);
    expect(list.status).toBe(200);
    expect(list.body.shares).toHaveLength(1);
    expect(list.body.shares[0]).toMatchObject({ role: 'editor', user: { email: 'bob@ajaia.test' } });
  });

  it('after a revoke, the user gets 404 and the doc leaves their shared list', async () => {
    await share(alice, docId, 'bob@ajaia.test', 'editor');
    const bobUser = await prisma.user.findUniqueOrThrow({ where: { email: 'bob@ajaia.test' } });
    expect((await bob.get(`/api/documents/${docId}`)).status).toBe(200);

    const revoke = await alice.delete(`/api/documents/${docId}/shares/${bobUser.id}`);
    expect(revoke.status).toBe(204);

    const read = await bob.get(`/api/documents/${docId}`);
    expect(read.status).toBe(404);
    expect(read.body).toEqual(errorShape('NOT_FOUND'));
    const list = await bob.get('/api/documents');
    expect(list.body.shared.some((d: { id: string }) => d.id === docId)).toBe(false);
  });

  it('a non-owner (editor) delete gets 403 and the doc survives', async () => {
    await share(alice, docId, 'bob@ajaia.test', 'editor');

    const res = await bob.delete(`/api/documents/${docId}`);
    expect(res.status).toBe(403);
    expect(res.body).toEqual(errorShape('FORBIDDEN'));
    expect(await prisma.document.count({ where: { id: docId } })).toBe(1);
  });

  it('an owner delete removes the doc and its shares', async () => {
    await share(alice, docId, 'bob@ajaia.test', 'editor');
    await share(alice, docId, 'carol@ajaia.test', 'viewer');
    expect(await prisma.documentShare.count({ where: { documentId: docId } })).toBe(2);

    const res = await alice.delete(`/api/documents/${docId}`);
    expect(res.status).toBe(204);

    expect((await alice.get(`/api/documents/${docId}`)).status).toBe(404);
    expect((await bob.get(`/api/documents/${docId}`)).status).toBe(404);
    expect(await prisma.document.count({ where: { id: docId } })).toBe(0);
    expect(await prisma.documentShare.count({ where: { documentId: docId } })).toBe(0);
  });
});
