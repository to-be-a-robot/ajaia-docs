# CLAUDE.md — Ajaia Docs (take-home)

A lightweight collaborative document editor inspired by Google Docs.
Timebox: 4–6 hours. Favor a small, working, well-tested app over a large one.
When in doubt, do less and do it properly.

## Stack (do not swap without asking)

- **Client:** React + Vite + TypeScript, React Router, TipTap (StarterKit + Underline)
- **Server:** Node + Express + TypeScript, Zod for validation
- **DB:** SQLite via Prisma
- **Import:** `mammoth` (.docx → HTML), `marked` (.md → HTML), plain text escaped into `<p>`s
- **Sanitizing:** `sanitize-html`, with an allowlist that matches the editor schema
- **Tests:** Vitest + Supertest (API). Playwright smoke test only if time allows.
- **Deploy:** one service. Express serves the built client. SQLite lives on a persistent volume.

## Repo layout

```
/client     React app
/server     Express API, Prisma schema, seed, tests
/README.md  setup, deploy URL, architecture note, AI workflow note
/AI_NOTES.md running log of AI usage (append as you go)
```

## Key decisions

- **Content is stored as sanitized HTML.** TipTap round-trips HTML cleanly for our schema,
  and HTML makes file import trivial. Sanitize on the server for every write and import.
  Allowed tags: p, h1, h2, h3, strong, b, em, i, u, ul, ol, li, br, blockquote, code, pre.
  No attributes except none. Strip everything else.
- **Mock auth.** Seeded users (alice@, bob@, carol@ajaia.test). The login screen picks a user and the server
  sets a signed httpOnly cookie with the user id. No passwords. The README states this clearly.
- **Seeding.** The seed runs on every `npm start` and must be idempotent. It upserts the 3 users by email.
  Only if alice owns no documents, it creates one demo doc, "Welcome to Ajaia Docs", owned by alice and
  shared with bob as editor. It never deletes or overwrites existing documents.
- **Optimistic concurrency (content only).** `documents.version` is an int that tracks `contentHtml` only.
  - A PATCH that includes `contentHtml` must send the `version` it edited (missing → 400). The check and bump
    are one atomic `updateMany where {id, version}`. On a mismatch, return 409 `VERSION_CONFLICT` and the client
    shows "This document changed elsewhere. Reload?"
  - A title-only PATCH needs no `version` and doesn't bump it. Renames are last-write-wins.
- **No real-time co-editing.** This is out of scope and documented as the next step (Yjs + TipTap collab).

## Data model (Prisma)

```
User           id, email (unique), name
Document       id, title, contentHtml, ownerId -> User, version Int @default(1), createdAt, updatedAt
DocumentShare  documentId, userId, role ('editor' | 'viewer'), createdAt
               @@id([documentId, userId])
```

The owner is `Document.ownerId`. Shares are for other users only.

## API (all under /api, JSON, cookie auth)

| Method | Path                                              | Who                 | Notes                                                                     |
| ------ | ------------------------------------------------- | ------------------- | ------------------------------------------------------------------------- |
| POST   | /auth/login `{email}`                             | anyone              | sets cookie                                                               |
| POST   | /auth/logout                                      | user                |                                                                           |
| GET    | /auth/me                                          | user                |                                                                           |
| GET    | /users                                            | user                | for the share picker (seeded users only)                                  |
| GET    | /documents                                        | user                | returns `{ owned: [...], shared: [...] }`, sorted by updatedAt desc       |
| POST   | /documents `{title?}`                             | user                | default title "Untitled document"                                         |
| GET    | /documents/:id                                    | owner/editor/viewer | includes the caller's `role`                                              |
| PATCH  | /documents/:id `{title?, contentHtml?, version?}` | owner/editor        | `version` required with contentHtml. 409 on mismatch. Returns the doc     |
| DELETE | /documents/:id                                    | owner               |                                                                           |
| POST   | /documents/import (multipart `file`)              | user                | .txt .md .docx only, max 2 MB, creates a new doc titled from the filename |
| GET    | /documents/:id/shares                             | owner               |                                                                           |
| POST   | /documents/:id/shares `{email, role}`             | owner               | upsert. Cannot share with self. Unknown email returns 400.                |
| DELETE | /documents/:id/shares/:userId                     | owner               | revoke                                                                    |

### Access rules (centralize in one helper, `getDocumentRole(userId, docId)`)

- No access → **404** (don't reveal that the doc exists)
- Viewer attempting a write → **403**
- Non-owner calling share/delete endpoints → **403**

### Validation and errors

- Zod on every body and param. Title is trimmed, 1–200 chars. contentHtml is at most 1 MB.
- Errors use the shape `{ error: { code, message } }`, with one Express error middleware.
- Import rejects a bad extension or MIME type with 415 and an oversize file with 413, with clear messages.

## Client UX requirements

- **/login:** pick a seeded user.
- **/ (doc list):** two sections, "My documents" and "Shared with me". Shared items show the owner's name and a role badge.
  Includes a "New document" button and an "Import file" button. The import button's helper text says "Supports .txt, .md, .docx (max 2 MB)".
  Show an empty state for each section.
- **/doc/:id (editor):**
  - The title is editable inline and saves on blur or Enter.
  - Toolbar: Bold, Italic, Underline, H1, H2, H3, Paragraph, Bullet list, Numbered list, Undo, Redo.
    Buttons show active state and have keyboard shortcuts (TipTap defaults).
  - Autosave 800 ms after typing stops. The status shows "Saving…", "Saved", or "Error, retrying".
    Warn on `beforeunload` if there are unsaved changes.
  - A Share button (owner only) opens a dialog: pick a user and a role, then list current shares with a revoke button.
  - **Viewers:** the editor is read-only, the toolbar is hidden, and a "View only" banner shows.
  - Handle 404, 403, and 409 with friendly UI. Never show a blank screen.

## Coding rules

- TypeScript strict. No `any` unless there's a commented reason.
- Keep components under ~150 lines. Extract hooks (`useAutosave`, `useDocument`).
- API types are shared through `server/src/types.ts`. The client imports them (or mirrors them exactly).
- No new dependencies without saying why in the commit message.
- Do not add features beyond this file. If something seems missing, ask.

## Tests (must pass before every commit)

Required, all in `server/tests`:

1. Owner can create, rename, and save. A title-only rename keeps the version. A content save bumps it.
2. Stale content version → 409. contentHtml without a version → 400.
3. Sharing: Bob sees Alice's shared doc under `shared`. A viewer's PATCH → 403. Carol (no share) GET → 404.
4. Import: a .md file with a heading and a list becomes the expected sanitized HTML. A .exe → 415.
5. Sanitizer strips `<script>` and `onclick`.

## Commands

```
npm install                              # root, installs workspaces
cp server/.env.example server/.env       # first time only (DATABASE_URL, PORT)
npm run dev                              # server :3001 + Vite :5173 (proxies /api)
npm test                                 # server tests (Vitest + Supertest)
npm run typecheck                        # tsc --noEmit in both workspaces
npm run db:reset                         # drop, migrate, seed (Prisma blocks this when run by an AI agent; human runs it)
npm run build && npm start               # start = migrate deploy + idempotent seed + serve client/dist
```

Production: set `NODE_ENV=production`, `DATABASE_URL` (on the persistent volume), and `PORT` (host-provided, falls back to 3001).
npm 11 blocks dependency install scripts by default; the needed ones (prisma, @prisma/\*, esbuild) are approved in root `allowScripts`.

## Workflow for Claude

- Work one phase at a time. Propose a plan before writing code.
- After each change, run `npm test` and the typecheck, and fix failures before reporting done.
- Then stop and summarize what changed, so the human can review and commit.
- Append a line to AI_NOTES.md when the human rejects or rewrites something you produced.

## Phases

- [x] 1. Scaffold workspaces, Prisma schema, seed, health route
- [x] 2. Auth (mock) + documents CRUD + access helper + tests 1–3
- [x] 3. Client: login, doc list (owned/shared), create
- [x] 4. Editor: TipTap toolbar, title rename, autosave, 409 handling
- [x] 5. Sharing UI + viewer read-only mode
- [ ] 6. Import endpoint + UI + tests 4–5
- [ ] 7. Polish: empty/error/loading states
- [ ] 8. Deploy, README (setup, URL, seeded logins, architecture note, AI note)
