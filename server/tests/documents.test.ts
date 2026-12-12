import { beforeEach, describe, expect, it } from 'vitest';
import { type Agent, createDoc, errorShape, loginAs, resetDb } from './helpers.js';

describe('documents: create, rename, save', () => {
  let alice: Agent;
  beforeEach(async () => {
    await resetDb();
    alice = await loginAs('alice');
  });

  it('creates a doc with the default title "Untitled document" at version 1', async () => {
    const res = await alice.post('/api/documents').send({});
    expect(res.status).toBe(201);
    expect(res.body.document).toMatchObject({
      title: 'Untitled document',
      contentHtml: '',
      version: 1,
      role: 'owner',
    });
  });

  it('(a) a title-only rename is trimmed and keeps the version unchanged', async () => {
    const id = await createDoc(alice);

    const res = await alice.patch(`/api/documents/${id}`).send({ title: '  Q3 plan  ' });
    expect(res.status).toBe(200);
    expect(res.body.document).toMatchObject({ title: 'Q3 plan', version: 1 });
  });

  it('(b) saving content with version 1 returns version 2 and persists', async () => {
    const id = await createDoc(alice);
    const html = '<h1>Plan</h1><p>Hello <strong>world</strong></p>';

    const res = await alice.patch(`/api/documents/${id}`).send({ contentHtml: html, version: 1 });
    expect(res.status).toBe(200);
    expect(res.body.document).toMatchObject({ contentHtml: html, version: 2 });

    const reread = await alice.get(`/api/documents/${id}`);
    expect(reread.body.document).toMatchObject({ contentHtml: html, version: 2 });
  });

  it('(c) a stale content save returns 409 VERSION_CONFLICT and does not overwrite', async () => {
    const id = await createDoc(alice);
    await alice.patch(`/api/documents/${id}`).send({ contentHtml: '<p>first</p>', version: 1 });

    const stale = await alice.patch(`/api/documents/${id}`).send({ contentHtml: '<p>stale</p>', version: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body).toEqual(errorShape('VERSION_CONFLICT'));

    const reread = await alice.get(`/api/documents/${id}`);
    expect(reread.body.document).toMatchObject({ contentHtml: '<p>first</p>', version: 2 });
  });

  it('a content PATCH that also carries a title (auto-title) saves both and bumps the version', async () => {
    const id = await createDoc(alice);

    const res = await alice
      .patch(`/api/documents/${id}`)
      .send({ title: 'Meeting notes', contentHtml: '<p>Meeting notes</p>', version: 1 });
    expect(res.status).toBe(200);
    expect(res.body.document).toMatchObject({ title: 'Meeting notes', contentHtml: '<p>Meeting notes</p>', version: 2 });
  });

  it('a mixed PATCH with a stale version returns 409 and saves neither title nor content', async () => {
    const id = await createDoc(alice, 'Original');
    await alice.patch(`/api/documents/${id}`).send({ contentHtml: '<p>v2</p>', version: 1 });

    const res = await alice
      .patch(`/api/documents/${id}`)
      .send({ title: 'Renamed', contentHtml: '<p>stale</p>', version: 1 });
    expect(res.status).toBe(409);
    expect(res.body).toEqual(errorShape('VERSION_CONFLICT'));

    const reread = await alice.get(`/api/documents/${id}`);
    expect(reread.body.document).toMatchObject({ title: 'Original', contentHtml: '<p>v2</p>', version: 2 });
  });

  it('sanitizes contentHtml on save (strips <script> and onclick)', async () => {
    const id = await createDoc(alice);
    const dirty = '<p onclick="x()">hi</p><script>alert(1)</script>';

    const res = await alice.patch(`/api/documents/${id}`).send({ contentHtml: dirty, version: 1 });
    expect(res.status).toBe(200);
    expect(res.body.document.contentHtml).toBe('<p>hi</p>');

    const reread = await alice.get(`/api/documents/${id}`);
    expect(reread.body.document.contentHtml).toBe('<p>hi</p>');
  });

  it('(d) contentHtml without a version returns 400', async () => {
    const id = await createDoc(alice);

    const res = await alice.patch(`/api/documents/${id}`).send({ contentHtml: '<p>no version</p>' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual(errorShape('VALIDATION_ERROR'));
  });
});

describe('documents: title validation', () => {
  let alice: Agent;
  beforeEach(async () => {
    await resetDb();
    alice = await loginAs('alice');
  });

  it.each([
    ['empty', ''],
    ['whitespace only', '   '],
    ['201 characters', 'a'.repeat(201)],
  ])('rejects a title that is %s with 400 on PATCH', async (_label, title) => {
    const id = await createDoc(alice);

    const res = await alice.patch(`/api/documents/${id}`).send({ title });
    expect(res.status).toBe(400);
    expect(res.body).toEqual(errorShape('VALIDATION_ERROR'));
  });

  it('rejects a 201-character title with 400 on create', async () => {
    const res = await alice.post('/api/documents').send({ title: 'a'.repeat(201) });
    expect(res.status).toBe(400);
    expect(res.body).toEqual(errorShape('VALIDATION_ERROR'));
  });

  it('accepts a 200-character title', async () => {
    const res = await alice.post('/api/documents').send({ title: 'a'.repeat(200) });
    expect(res.status).toBe(201);
  });
});
