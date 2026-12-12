# AI Workflow

_Draft built from [AI_NOTES.md](AI_NOTES.md), the raw log I kept while building._

## Tools used

- **Claude Code**, in the terminal inside VS Code: implementation, tests, refactors and git.
- **Claude (chat):** planning, architecture trade-offs, and the first draft of `CLAUDE.md`.

`CLAUDE.md` was the contract: the stack, data model, API table, access rules, coding rules and eight phases.
I had Claude plan one phase at a time, wait for my approval, then implement, run the tests and the typecheck, and stop for my review.

## Where AI materially sped up the work

- **Scaffolding:** npm workspaces, the Prisma schema, an idempotent seed and the dev/build scripts in one pass.
- **Tests first:** for the API phases it wrote the tests, showed me the failing run, and only then implemented.
  Auth, document CRUD, the sharing API, the access helper, validation and one error handler all landed in a
  single phase.
- **Explaining its own code:** it walked me through `PATCH /documents/:id` file by file and explained why the
  version check is one atomic statement (compare-and-swap) rather than a read followed by an update.
- **Catching edge cases I hadn't listed:** browsers often send `.md` files as `application/octet-stream`, which
  would have made real uploads fail with 415.

## What I changed or rejected

- **Storage format:** the first plan stored TipTap JSON. I changed it to sanitized HTML once I saw the file-import requirement.
- **Versioning rule:** it proposed that every PATCH, renames included, bumps the version. I changed this so only
  content is version-checked; renames are last-write-wins, and `version` is required with content. I updated `CLAUDE.md` to match.
- **More tests:** I accepted its tests and added five more: a viewer's rename gets 403, an editor can save, a
  stale mixed PATCH saves nothing, the sanitizer runs on save, and missing or tampered cookies get 401.
- **Prisma version:** it flagged Prisma 7's extra SQLite setup. I pinned 6.19.3 and noted why. Later it flagged
  an audit finding in the Prisma 6 CLI. I kept Prisma 6 rather than force-upgrade, because the CLI only runs at deploy time.
- **An error in its own summary:** it corrected its earlier claim about when a 500 happens. I kept the design and
  added a P2025 → 404 mapping for the edge case it found.
- **Dependency versions:** it picked TypeScript 7 and Vite 8 on its own. I checked TS 7 compatibility before moving on.

## How I verified correctness, UX and reliability

- **Automated:** tests and the typecheck had to pass before every commit, 64 tests by the end. For API work I
  saw the tests fail before the implementation and pass after it.
- **Manual:** I walked through each flow as Alice, Bob and Carol in separate browsers: sharing, viewer mode,
  conflicts and import.
- **Code review:** I read every generated file before committing, and traced the request path file by file for
  the version check.
- **Process:** it refused to bypass Prisma's block on AI agents running `migrate reset`, so I ran it myself. It
  also stopped, twice, when a branch was cut from a `main` that didn't have the previous phase, instead of building
  on the wrong base. I checked the `git log` graph each time.
