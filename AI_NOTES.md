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

## Where AI materially sped things up

-

## What I changed or rejected (and why)

-

## How I verified correctness, UX and reliability

- Automated: API tests (access rules, 409 conflicts, import, sanitizer) run before every commit
- Manual: walked through each flow as Alice, Bob and Carol in separate browsers
- Code review: read every generated file before committing
