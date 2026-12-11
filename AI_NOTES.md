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

## Where AI materially sped things up

-

## What I changed or rejected (and why)

-

## How I verified correctness, UX and reliability

- Automated: API tests (access rules, 409 conflicts, import, sanitizer) run before every commit
- Manual: walked through each flow as Alice, Bob and Carol in separate browsers
- Code review: read every generated file before committing
