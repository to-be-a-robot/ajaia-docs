# Ajaia Docs

A lightweight collaborative document editor inspired by Google Docs. Create and edit rich-text documents with
autosave, import `.txt` / `.md` / `.docx` files, and share documents with other users as an **Editor** or a **Viewer**.

**Live app:** https://ajaia-docs-production-2b1893e3.up.railway.app

**Walkthrough video:** https://www.loom.com/share/7add5072aa8d49ddaaba8e0174719be5

More detail: [ARCHITECTURE.md](ARCHITECTURE.md) (design, trade-offs, status) · [AI_WORKFLOW.md](AI_WORKFLOW.md) (how I used AI)

## Demo logins

Authentication is **mocked**: there are no passwords. On the login screen you pick one of the seeded users, and
the server sets a signed, httpOnly session cookie with that user's id.

| User  | Email              |
| ----- | ------------------ |
| Alice | `alice@ajaia.test` |
| Bob   | `bob@ajaia.test`   |
| Carol | `carol@ajaia.test` |

The seed also creates "Welcome to Ajaia Docs", owned by Alice and shared with Bob as an editor.

## 60-second sharing walkthrough

Use two separate sessions so each one has its own cookie: **Alice in a normal window, Bob in an incognito window.**

1. **Alice (normal window):** open the live app and sign in as Alice. Click **New document** and type a first line,
   e.g. "Launch plan". The title fills itself in from that line, and the status shows **Saved**.
2. **Alice:** click **Share**, pick Bob, choose **Viewer**, then click **Share**. The header now says "Shared with 1".
3. **Bob (incognito):** sign in as Bob. The document is under **Shared with me**, with Alice's name and a
   **Viewer** badge. Open it: a "View only" banner shows, and the toolbar and title are disabled.
4. **Alice:** in the Share dialog, change Bob's role to **Editor**.
5. **Bob:** reload the page. He can now edit, and his changes autosave.
6. **Alice:** reload to see Bob's edit. There is no live co-editing; see [ARCHITECTURE.md](ARCHITECTURE.md).

Extra checks:
- **Conflict handling:** open the same doc as Alice and Bob, type in one, then type in the other without
  reloading. The stale side shows "This document was changed elsewhere", with **Copy my version** and **Reload**.
- **No access:** sign in as Carol and open the doc's URL. You get "Document not found".

## Importing files

**Import file** on the document list creates a new document, owned by you and titled from the filename.

- Supported: **`.txt`, `.md`, `.docx`**, up to **2 MB**.
- Kept: **headings, bulleted and numbered lists, bold, italic and underline**, plus paragraphs and line breaks.
  Headings deeper than H3 become H3. All other formatting (links, images, tables, colours, fonts) is dropped,
  and its text is kept.

## Local setup

Requires Node 26 and npm 11.

```bash
cp server/.env.example server/.env   # DATABASE_URL, PORT, SESSION_SECRET
npm install                          # installs both workspaces (client, server)
npm run db:reset                     # create the SQLite DB, run migrations, seed users
npm run dev                          # API on :3001 + Vite on :5173 (proxies /api)
```

Open http://localhost:5173 and pick a user.

## Tests

```bash
npm test            # 64 tests: 50 server API tests + 14 client unit tests
npm run typecheck   # tsc in both workspaces
```

Server tests use Vitest and Supertest against a throwaway SQLite database (`server/prisma/test.db`), which is
recreated on every run. Client tests cover the autosave controller (with fake timers) and the auto-title helper.

## Deployment (Railway)

One service. Express serves the built client from `client/dist`, and SQLite lives on a persistent volume.

| Setting       | Value                                                   |
| ------------- | ------------------------------------------------------- |
| Build command | `npm install --include=dev && npm run build`            |
| Start command | `npm start` (runs `prisma migrate deploy`, then starts the server, which seeds idempotently) |
| Volume        | mounted at `/data`                                      |
| Replicas      | 1 (SQLite is a single file)                             |
| Healthcheck   | `/api/health`                                           |

`--include=dev` is needed because Railway also sets `NODE_ENV=production` during the build, and npm would
otherwise skip the build tools (Vite, TypeScript).

| Variable         | Value                                                                      |
| ---------------- | -------------------------------------------------------------------------- |
| `NODE_ENV`       | `production` (serves the client, secure cookies, `trust proxy`)            |
| `DATABASE_URL`   | `file:/data/ajaia.db` (must be on the volume)                              |
| `SESSION_SECRET` | a long random string, e.g. `openssl rand -hex 32`. Required: the server won't start without it |
| `PORT`           | set by Railway; don't set it yourself                                      |
