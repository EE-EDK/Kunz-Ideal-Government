# Kunz Ideal Government

A structured design of a complete government, worked out from first principles one open question at a time. The output is a single HTML file that is both the written specification and an interactive 3D map of every decision: what is settled, what is being worked on, and what has not been started.

## Open it

Open `government_master_v2.html` in a browser. There is no build step and nothing to install. The document tabs work offline. The 3D tab loads Three.js r128 from cdnjs, so it needs a network connection.

`index.html` redirects to the master file so the repo can be served from GitHub Pages.

## Inbox

The Inbox tab sends pasted text, for example the result of a voice conversation with an LLM, to a folder on kunz-ai-hub. The page is static, so this needs the hub service in `inbox-api/` to be running and reachable over the tailnet. Until it is deployed and its address is entered, the tab reports "No endpoint set" and keeps your text. Submissions change nothing in the design: Claude or a hub job reads them later and proposes edits, and the owner closes any item.

## Where the design stands

State as of 2026-10-04. Counts come from `node tools/check_master.mjs` and a headless render of the page.

| Layer | Resolved / units |
|---|---|
| Constitutional | 30 / 30 |
| 1 Foundation | 3 / 14 |
| 2 Structure | 0 / 10 |
| 3 Economic | 0 / 10 |
| 4 Social | 0 / 12 |
| 5 Legitimacy | 0 / 10 |
| 6 Defense | 0 / 10 |
| **Total** | **33 / 96** |

Active gap: 1A, arbiter qualification standards (now including body-level arbiter selection) and scope limits.

The 2026-09-13 decisions (1A-sub resolved, constitutional items c26 to c30, 1C absorbing 6B, arbiter selection moved from 5C to 1A) were applied from the project's memory log, not from a session transcript. They are tagged `[RECALLED]` in the file. Check them against the 2026-09-13 session before building on them.

## What is in the repo

| Path | What it is |
|---|---|
| `government_master_v2.html` | The living design document and 3D web. All state is in one `DATA` object. |
| `index.html` | Redirect to the master file for GitHub Pages. |
| `inbox-api/` | Small service for kunz-ai-hub that saves text submitted from the Inbox tab into a folder. Tailnet only. See `inbox-api/README.md`. |
| `tools/check_master.mjs` | Integrity check for the master file. Run `node tools/check_master.mjs`. |
| `docs/GOVERNMENT_PROJECT_BRIEF.md` | Brief v1.0. Axioms and session rules are still authoritative. The state sections are superseded. |
| `archive/government_web_v1.html` | The first 3D graph, superseded and kept for history. |
| `CLAUDE.md`, `AGENTS.md`, `GROK.md` | Working rules for agents that edit this repo. |

## Rules in one paragraph

The eight axioms are fixed and are never re-argued. Anything marked resolved stays resolved unless the owner reopens it. The constitutional layer only grows, it never shrinks. One open question is worked at a time. Details are in `docs/GOVERNMENT_PROJECT_BRIEF.md` and `CLAUDE.md`.

## Known issues

Listed with fixes in `CLAUDE.md`. The main one: the 3D canvas renders at 300 by 150 pixels the first time the tab is opened, until the window is resized.
