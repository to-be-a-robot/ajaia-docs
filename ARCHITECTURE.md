# Architecture

## Stack, and why

| Layer   | Choice                                       | Why                                                                                         |
| ------- | -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Client  | React 19, Vite, TypeScript, React Router     | Fast to build with, strict types end to end                                                 |
| Editor  | TipTap v3 (ProseMirror)                      | Schema-based rich text; its HTML round-trips cleanly for the formatting we support          |
| Server  | Node, Express 5, TypeScript, Zod             | Small and explicit. Zod validates every body and param                                      |
| Data    | SQLite via Prisma 6                          | Zero-ops single file on a volume; fits a one-service deploy. Prisma 7 needs extra SQLite setup |
| Deploy  | One Railway service                          | Express serves the built client: same origin, so no CORS and simple cookies                 |

The client imports the server's API types (`server/src/types.ts`) directly, so request and response shapes can't drift.

## Data model

```
User           id, email (unique), name
Document       id, title, contentHtml, ownerId → User, version (int), createdAt, updatedAt
DocumentShare  (documentId, userId) primary key, role 'editor' | 'viewer', createdAt
```

The owner is `Document.ownerId`; shares only cover other users. Deleting a document also deletes its shares.

## Content is stored as sanitized HTML

TipTap produces HTML, and all three import formats convert to HTML (mammoth for .docx, marked for .md, escaped
paragraphs for .txt), so HTML is the one format everything meets in. **Every write and every import goes through
`sanitize-html`**, using an allowlist that matches the editor's schema: p, h1–h3, strong/em/u, ul/ol/li, br,
blockquote, code/pre, and no attributes at all. h4–h6 are mapped to h3. The editor's extensions are configured
to match (TipTap v3's built-in Strike, HorizontalRule and Link are turned off), so formatting never silently
disappears on reload.

## Versioning: compare-and-swap on content

`Document.version` tracks the **content only**. A content save sends the version it edited, and the server
checks and increments it in one atomic statement:

```sql
UPDATE Document SET contentHtml = ?, version = version + 1 WHERE id = ? AND version = ?
```

If no row matches, the server returns **409 `VERSION_CONFLICT`** and nothing is written, including a title
sent in the same request. The editor then goes read-only and offers **Copy my version** and **Reload**.
**Title-only renames are last-write-wins**: they don't need a version and don't bump it.

## Access control is server-side

One helper, `getDocumentRole(userId, docId)`, returns `owner`, `editor`, `viewer` or nothing, and every
document route goes through it:

- **No access → 404**, so the response doesn't reveal that the document exists.
- **Wrong role → 403**, e.g. a viewer saving, or a non-owner sharing or deleting.

The UI hides controls by role, but the server is the source of truth. Sessions are a signed, httpOnly cookie
(`Secure` and `SameSite=Lax` in production).

## Autosave is a framework-free controller

`AutosaveController` is a plain TypeScript class with no React and no fetch; the save function is passed in.

- It saves **800 ms** after typing stops.
- **Only one request is in flight** at a time. Typing during a save queues exactly one follow-up save, with the latest content.
- Network errors and 5xx are **retried with backoff** (1, 2, 4, 8 and 16 s, then every 30 s), keeping the version.
- It stops for good on a **conflict** (409) or when **blocked** (400/403/404/413). A 404 means "no longer has access".
- It can **pause and resume** around deleting a document.

`useAutosave` is a thin hook that connects it to TipTap's events and to the `beforeunload` warning.

## Test strategy (64 tests)

- **50 server tests** (Vitest + Supertest) run against a real SQLite test database that's recreated on every run.
  They cover auth and tampered cookies, CRUD, version conflicts, access rules (404 vs 403), sharing, delete,
  sanitizing, and import (including a `.docx` built in memory, corrupt files, size and type errors).
  The API tests were written and run (failing) before the implementation.
- **14 client unit tests** cover the autosave controller with fake timers, and the auto-title helper. I checked
  that the autosave tests catch bugs by deliberately breaking the controller.
- There are no browser end-to-end tests. Instead, I walked through each flow manually as Alice, Bob and Carol.

## Status

**What works**
- All 5 required tasks.
- Stretch: Editor/Viewer role permissions, enforced on the server and reflected in the UI.

**What I cut, and why**
- **Real-time collaboration:** needs a CRDT plus a WebSocket service, which doesn't fit the timebox.
  Optimistic concurrency (409 + Reload) keeps edits safe instead.
- **Comments, version history, an AI assistant panel:** each is a feature in its own right, and the time went
  into making the core reliable and tested.

**Known limits**
- **Mock auth:** pick a user, no passwords.
- **SQLite on one replica:** the database is a single file on one volume, so the app can't scale horizontally.
- **Prisma 6 CLI audit findings:** a high-severity ReDoS in a dependency of the Prisma CLI. The CLI only runs
  migrations at deploy time and isn't reachable from requests. The fix requires Prisma 7.
- Changes made by other people appear when you reload, not live.

**Next 2–4 hours**
1. **Real-time collaboration and presence** with Yjs and TipTap's collaboration extensions, over a WebSocket server.
2. **Version history** built on the existing `version` column: snapshot each content version, then list and restore.
3. **Export** to Markdown and PDF.
