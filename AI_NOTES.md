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
|          |                               |                                                                                                                  |                                                  |

## Where AI materially sped things up

-

## What I changed or rejected (and why)

-

## How I verified correctness, UX and reliability

- Automated: API tests (access rules, 409 conflicts, import, sanitizer) run before every commit
- Manual: walked through each flow as Alice, Bob and Carol in separate browsers
- Code review: read every generated file before committing
