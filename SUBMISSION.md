# Submission: Ajaia Docs

## What's included

| Item                | Where                                                                      |
| ------------------- | -------------------------------------------------------------------------- |
| Source code         | `ajaia-docs.zip` (the repository, without `node_modules`)                  |
| README              | [README.md](README.md): overview, setup, tests, deployment                 |
| Architecture note   | [ARCHITECTURE.md](ARCHITECTURE.md): design, trade-offs, status, next steps |
| AI workflow note    | [AI_WORKFLOW.md](AI_WORKFLOW.md)                                           |
| Raw AI log          | [AI_NOTES.md](AI_NOTES.md), kept while building                            |
| Walkthrough video   | https://www.loom.com/share/7add5072aa8d49ddaaba8e0174719be5 (also in [VIDEO_URL.txt](VIDEO_URL.txt)) |
| Live app            | https://ajaia-docs-production-2b1893e3.up.railway.app                      |
| Demo accounts       | `alice@ajaia.test`, `bob@ajaia.test`, `carol@ajaia.test` (mock auth, no passwords) |

## How to review in 5 minutes

1. **Minute 1:** open the live app in a normal window and sign in as **Alice**. Open "Welcome to Ajaia Docs",
   try the toolbar, and watch the status go "Saving…" → "Saved".
2. **Minute 2:** click **New document**, type a first line (it becomes the title), then **Share** it with Bob as a **Viewer**.
3. **Minute 3:** in an **incognito** window, sign in as **Bob**. The doc is under "Shared with me" with a Viewer
   badge, and opens read-only. As Alice, change Bob to **Editor**. Bob reloads and can now edit.
4. **Minute 4:** as Alice, use **Import file** with a `.md` or `.docx` file. It opens as a new document.
5. **Minute 5:** read the "Status" section of [ARCHITECTURE.md](ARCHITECTURE.md): what works, what I cut, known limits, next steps.

Optional, locally: `npm install && npm test` runs all 64 tests (see [README.md](README.md#local-setup) for setup).
