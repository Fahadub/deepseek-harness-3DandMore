# Checks of the tools suite

Run everything from the root of the repository, with Node 22 or newer and installed dependencies. No check touches an existing project; files are made in the temporary folder of the system and removed.

## Fast checks

```bash
node --import tsx/esm --test tools-suite/src/tests/pages.test.ts tools-suite/src/tests/editor-regression.test.ts tools-suite/src/tests/game-tooling.test.ts tools-suite/src/tests/animator.test.ts
```

| File | What it checks |
| --- | --- |
| `pages.test.ts` | Every page script parses; every Arabic text has English and Chinese; no emoji; ids the scripts look for exist; project files are served without leaving the project; JS Studio import, export and copy; models of the arsenal face outwards |
| `animator.test.ts` | The copy of Auto Animator is unchanged; options, queue, history, cancelling; model groups and pictures; one real run when Blender is installed (skipped otherwise) |
| `editor-regression.test.ts` | Request bodies, the hub's request helper and translation, guardian timers, every tool registers once with a handler |
| `game-tooling.test.ts` | Additions to the chat page, game guides, sound, audits, scaffolds, memory, teams, asset policy |

## All 250 tools

```bash
node --import tsx/esm --test tools-suite/src/tests/arsenal-250.test.ts
```

Runs each of the 195 workspace tools with its default values and checks the files it writes.

## With real engines

```bash
node --import tsx/esm --test tools-suite/src/tests/engine-integration.test.ts
node --import tsx/esm --test tools-suite/src/tests/playtest-integration.test.ts
```

The first needs Blender and Godot, the second Chrome or Edge. An engine that is missing is reported as skipped, not as passed.

## With a running server

Start a second server beside your own; it uses the settings of this computer, so do not change anything in it.

```bash
node tools-suite/start.mjs --port 13021 --no-open
```

Then, in another terminal:

```bash
node tools-suite/src/tests/http-smoke.mjs http://127.0.0.1:13021
```

```bash
node tools-suite/src/tests/browser-smoke.mjs "http://127.0.0.1:13021/?token=..."
```

`http-smoke` sends good and broken requests; `WAIT_FOR_SERVER_MS=120000` lets it wait for a cold start, `TOOLS_ACCESS_TOKEN` is supported. `browser-smoke` takes the address that the server prints, with its token; it opens every page of the hub in a browser profile of its own, changes the language, uses the quick search and loads the chat page; `CHROME_PATH` names another browser.

These are regression and smoke checks, not a proof that every remote service works.
