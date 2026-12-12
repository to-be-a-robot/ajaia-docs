# AI Notes

A running log of how I used AI during this build, written as I worked rather than reconstructed at the end.
This file feeds the "AI-Native Workflow" section of the README.

## Tools used

- Claude Code (terminal, inside VS Code): implementation, tests, refactors
- Claude (chat): planning, architecture tradeoffs, CLAUDE.md draft

## Log

Format: `phase | what AI did | what I kept / changed / rejected | how I verified`

| Phase    | What AI did                   | Kept / changed / rejected                                                                                        | Verified by                                      |
| -------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Planning | Proposed stack and data model | Kept TipTap + SQLite. Changed storage from TipTap JSON to sanitized HTML once I saw the file-import requirement. | Reasoned through import → edit → save round trip |
| Phase 1 | Flagged Prisma 7's extra setup for SQLite | Pinned 6.19.3, with the reason noted in package.json | Read the reasoning, confirmed migrate + seed run |
| Phase 1 | Refused to bypass Prisma's block on agents running migrate reset | Kept. I ran the reset myself. | Ran it manually |
| Phase 1 | Caught that my planning notes misquoted CLAUDE.md about seeding | Added an explicit Seeding section to CLAUDE.md | Read the updated file |
| Phase 1 | Chose dependency versions on its own (TS 7, Vite 8) | Checked TS 7 compatibility before moving on | Typecheck + test run |
| Phase 2 | Stopped twice when the phase-2 branch was cut from a main that didn't have Phase 1, instead of rebuilding on the wrong base | Kept. I fast-forwarded main myself the first time, then had it run the fast-forward + push. | git log graph showed Phase 1 on the branch |
| Phase 2 | Proposed that every PATCH (including title-only renames) bumps the version | Changed: only contentHtml is version-checked and bumps it. Renames are last-write-wins. `version` required with contentHtml (400 otherwise). Updated CLAUDE.md to match. | Tests (a)–(d) for each rule |
| Phase 2 | Wrote the API tests first and showed them before implementing (red run: login 404) | Kept, and added 5 more: viewer title-only 403, editor can save, stale mixed PATCH saves nothing, sanitizer on save, no/tampered cookie 401 | Red run before implementation, then green |
| Phase 2 | Implemented auth, documents CRUD, shares API, getDocumentRole, Zod validation, one error handler, sanitize-html on save | Kept. Sanitizing landed in Phase 2 (not 6) because of the sanitizer test. | 22 tests pass, typecheck clean |
| Phase 2 | Explained the compare-and-swap version check, and corrected an error in its own earlier summary about the 500 case | Kept the design. Added a P2025 → 404 mapping for the title-only edge case. | Traced the request path file by file. 22 tests pass. |
| Phase 6 | Found that browsers send .md files as octet-stream, which would have rejected real uploads with 415. Flagged a Prisma CLI audit finding instead of force-upgrading. | Accepted octet-stream when the extension matches. Kept Prisma 6, since the vulnerable CLI only runs at deploy time. | A test for the octet-stream case. I checked the audit finding only affects the deploy-time CLI. |

## AI Workflow Note

### Tools Used
- **Claude Code** (terminal in VS Code): Used for implementation, tests, refactoring, and deployment configuration.
- **Claude** (chat): Used for planning, scoping, and independently reviewing Claude Code's plans before approving them.

### Where AI Materially Sped Up the Work
- **Scaffolding and boilerplate:** Set up workspaces, Prisma schema, Express configuration, and React routing in minutes instead of spending an hour on initial setup.
- **Tests:** Helped draft API and import test suites, covering 64 tests in total, including the generated `.docx` fixture.
- **Library details:** Identified that TipTap v3's StarterKit includes strike, link, and horizontal rule extensions, which our sanitizer would silently strip when saving. I used this to align the editor schema with the server's allowlist.
- **Debugging environment issues:** Helped investigate the Prisma 7 setup cost, npm 11 install-script blocking, multer's non-ASCII filename bug, and missing dev dependencies in Railway's production build.

### What I Changed or Rejected
- **Versioning rule:** Claude initially proposed incrementing the version on every PATCH request. I changed this so only content saves are version-checked. Otherwise, renaming a title could cause a conflict with the user's own autosave.
- **Test coverage:** I added five tests that were missing. The most important checked that a viewer couldn't rename a document through the title-only path, which bypasses the version check.
- **UX from manual testing:** The editor body wasn't easy to discover, and the title was in the wrong place. I specified a Docs-style layout, automatic titling from the first line, and a "Copy my version" option for resolving conflicts.
- **Scope:** I removed drag-and-drop import and the AI assistant panel to stay within the deadline. I also kept the Delete action visually less prominent than Share.
- **Deployment:** The first Railway build failed because `npm ci` conflicted with the platform's cache. I reviewed the logs, identified the issue, and changed the build command.

### How I Verified the Work
- **Plan before code:** Each phase started with a written plan that I reviewed before approving implementation. I kept the specification in `CLAUDE.md` to prevent the AI from drifting beyond the requirements.
- **Tests first:** For the API phase, I committed failing tests before implementation (0de6a24). For import, I reviewed the failing test run before approving the implementation.
- **Understanding the code, not just accepting it:** I asked for file-by-file walkthroughs of critical paths, including the compare-and-swap save logic.
- **Manual end-to-end checks:** Tested conflicts and user roles using two windows (normal and incognito), offline saves and retries, and imports using real files.
- **Production check:** Before submitting, I tested the live deployment in an incognito window using each seeded user account.
