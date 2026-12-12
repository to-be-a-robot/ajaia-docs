import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app, type Agent, errorShape, loginAs, resetDb } from './helpers.js';

const MIME = {
  txt: 'text/plain',
  md: 'text/markdown',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
  exe: 'application/x-msdownload',
};

const upload = (agent: Agent, contents: string | Buffer, filename: string, contentType: string) =>
  agent
    .post('/api/documents/import')
    .attach('file', Buffer.isBuffer(contents) ? contents : Buffer.from(contents, 'utf8'), { filename, contentType });

/** A real .docx built in memory: a Heading 1 and a two-item bullet list. */
async function buildDocx(): Promise<Buffer> {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ text: 'Quarterly report', heading: HeadingLevel.HEADING_1 }),
          new Paragraph({ children: [new TextRun('Intro paragraph.')] }),
          new Paragraph({ text: 'Alpha', bullet: { level: 0 } }),
          new Paragraph({ text: 'Beta', bullet: { level: 0 } }),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}

describe('POST /api/documents/import', () => {
  let alice: Agent;
  let docxFixture: Buffer;

  beforeAll(async () => {
    docxFixture = await buildDocx();
  });

  beforeEach(async () => {
    await resetDb();
    alice = await loginAs('alice');
  });

  describe('conversion', () => {
    it('.md: heading, bullet list and bold become the expected sanitized HTML', async () => {
      const md = '# Title\n\n- one\n- two\n\nSome **bold** text.\n';

      const res = await upload(alice, md, 'notes.md', MIME.md);
      expect(res.status).toBe(201);
      expect(res.body.document.contentHtml).toBe(
        '<h1>Title</h1><ul><li>one</li><li>two</li></ul><p>Some <strong>bold</strong> text.</p>',
      );
    });

    it('.md: headings deeper than h3 become h3 (the editor only has h1–h3)', async () => {
      const res = await upload(alice, '#### Deep\n\n###### Deeper\n', 'deep.md', MIME.md);
      expect(res.status).toBe(201);
      expect(res.body.document.contentHtml).toBe('<h3>Deep</h3><h3>Deeper</h3>');
    });

    it('.md: raw HTML inside markdown is sanitized (no <script>, no attributes)', async () => {
      const md = 'Hi <script>alert(1)</script><a href="x" onclick="y()">link</a>\n';
      const res = await upload(alice, md, 'raw.md', MIME.md);
      expect(res.status).toBe(201);
      const html: string = res.body.document.contentHtml;
      expect(html).not.toMatch(/<script|onclick|href|<a\b/i);
      expect(html).toContain('link');
    });

    it('.txt: <script> shows up as escaped text; blank lines split paragraphs, single newlines become <br>', async () => {
      const txt = 'Hello <script>alert(1)</script>\r\nsecond line\r\n\r\n\r\nNew paragraph\n';

      const res = await upload(alice, txt, 'plain.txt', MIME.txt);
      expect(res.status).toBe(201);
      expect(res.body.document.contentHtml).toMatch(
        /^<p>Hello &lt;script&gt;alert\(1\)&lt;\/script&gt;<br ?\/?>second line<\/p><p>New paragraph<\/p>$/,
      );
    });

    it('.docx: keeps the heading and the list', async () => {
      const res = await upload(alice, docxFixture, 'report.docx', MIME.docx);
      expect(res.status).toBe(201);
      const html: string = res.body.document.contentHtml;
      expect(html).toContain('<h1>Quarterly report</h1>');
      expect(html).toContain('<p>Intro paragraph.</p>');
      expect(html).toMatch(/<ul><li>Alpha<\/li><li>Beta<\/li><\/ul>/);
    });

    it('accepts the common MIME variants (.md sent as text/plain)', async () => {
      const res = await upload(alice, '# Hi\n', 'notes.md', 'text/plain');
      expect(res.status).toBe(201);
    });

    it('accepts application/octet-stream when the extension is allowed (browsers send it for .md)', async () => {
      const res = await upload(alice, '# Hi\n', 'notes.md', 'application/octet-stream');
      expect(res.status).toBe(201);
      expect(res.body.document.contentHtml).toBe('<h1>Hi</h1>');
    });
  });

  describe('the new document', () => {
    it('is titled from the filename, owned by the uploader, editable, and in their owned list', async () => {
      const res = await upload(alice, 'hello', 'Quarterly Plan.txt', MIME.txt);
      expect(res.status).toBe(201);
      expect(res.body.document).toMatchObject({
        title: 'Quarterly Plan',
        role: 'owner',
        version: 1,
        owner: { email: 'alice@ajaia.test' },
      });

      const list = await alice.get('/api/documents');
      expect(list.body.owned.some((d: { id: string }) => d.id === res.body.document.id)).toBe(true);
    });

    it('keeps non-ASCII characters in the filename ("Café notes.md" → "Café notes")', async () => {
      const res = await upload(alice, '# Hi\n', 'Café notes.md', MIME.md);
      expect(res.status).toBe(201);
      expect(res.body.document.title).toBe('Café notes');
    });

    it('trims a long filename to 200 characters', async () => {
      const res = await upload(alice, 'x', `${'a'.repeat(250)}.txt`, MIME.txt);
      expect(res.status).toBe(201);
      expect(res.body.document.title).toBe('a'.repeat(200));
    });

    it('falls back to "Untitled document" for a blank name', async () => {
      const res = await upload(alice, 'x', '   .md', MIME.md);
      expect(res.status).toBe(201);
      expect(res.body.document.title).toBe('Untitled document');
    });
  });

  describe('errors', () => {
    it('.pdf → 415 UNSUPPORTED_FILE_TYPE', async () => {
      const res = await upload(alice, Buffer.from('%PDF-1.7'), 'file.pdf', MIME.pdf);
      expect(res.status).toBe(415);
      expect(res.body).toEqual(errorShape('UNSUPPORTED_FILE_TYPE'));
    });

    it('.exe → 415 UNSUPPORTED_FILE_TYPE', async () => {
      const res = await upload(alice, Buffer.from('MZ'), 'setup.exe', MIME.exe);
      expect(res.status).toBe(415);
      expect(res.body).toEqual(errorShape('UNSUPPORTED_FILE_TYPE'));
    });

    it('an allowed extension with a wrong MIME type → 415', async () => {
      const res = await upload(alice, 'MZ', 'notes.txt', MIME.exe);
      expect(res.status).toBe(415);
      expect(res.body).toEqual(errorShape('UNSUPPORTED_FILE_TYPE'));
    });

    it('over 2 MB → 413 FILE_TOO_LARGE', async () => {
      const big = Buffer.alloc(2 * 1024 * 1024 + 1, 'a');
      const res = await upload(alice, big, 'big.txt', MIME.txt);
      expect(res.status).toBe(413);
      expect(res.body).toEqual(errorShape('FILE_TOO_LARGE'));
    });

    it('no file → 400 VALIDATION_ERROR', async () => {
      const res = await alice.post('/api/documents/import').field('note', 'no file here');
      expect(res.status).toBe(400);
      expect(res.body).toEqual(errorShape('VALIDATION_ERROR'));
    });

    it('a corrupt .docx (random bytes) → 422 IMPORT_FAILED', async () => {
      const junk = Buffer.from(Array.from({ length: 512 }, (_, i) => (i * 37) % 256));
      const res = await upload(alice, junk, 'broken.docx', MIME.docx);
      expect(res.status).toBe(422);
      expect(res.body).toEqual(errorShape('IMPORT_FAILED'));
    });

    it('no document is created when an import fails', async () => {
      await upload(alice, Buffer.from('%PDF'), 'file.pdf', MIME.pdf);
      const list = await alice.get('/api/documents');
      expect(list.body.owned.map((d: { title: string }) => d.title)).toEqual(['Welcome to Ajaia Docs']);
    });

    it('requires login → 401', async () => {
      const res = await request(app)
        .post('/api/documents/import')
        .attach('file', Buffer.from('hi'), { filename: 'a.txt', contentType: MIME.txt });
      expect(res.status).toBe(401);
      expect(res.body).toEqual(errorShape('UNAUTHORIZED'));
    });
  });
});
