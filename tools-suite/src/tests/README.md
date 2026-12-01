# V2 editor regression checks

Run from C:/Users/DELL/Desktop/DeepSeek Harness 3D v2 (Node 24 with existing dependencies).

## Unit and registration checks

    node --import tsx/esm --test tools-suite/src/tests/editor-regression.test.ts

Checks request JSON shapes, UI callback success/failure, generated classic JavaScript syntax, Arabic/English/Chinese translation state, guardian timer races/disposal, and all tools-suite tool entrypoints registering unique executable handlers into a stub host. Registration is not proof that remote providers or external executables work.

## Isolated real server

    node --import tsx/esm apps/cli/src/bin.ts web --patch ./tools-suite/src/tests/verification.yml

This fixture uses V2 plugin sources and port 13021. It does NOT replace the existing GUI. It inherits local DSH settings; do not run mutating tools during verification. Stop this process afterward. The real server log reports readiness. For automated cold boot, set WAIT_FOR_SERVER_MS=120000 before the HTTP test to allow up to two minutes for startup; endpoint assertions are not retried.

    node tools-suite/src/tests/http-smoke.mjs http://127.0.0.1:13021
    node tools-suite/src/tests/browser-smoke.mjs http://127.0.0.1:13021

HTTP checks health, tools page, engines, malformed JSON, non-object JSON, invalid engine, malformed URL escapes, and server health after rejection. No engine downloads are triggered. TOOLS_ACCESS_TOKEN is supported by the HTTP test.

Browser smoke launches an isolated headless Chrome profile (CHROME_PATH can override its executable). It checks API-tester clicks, localized headings and document direction in Arabic/English/Chinese, dynamic translation without full-page rescans, and runtime exceptions. Language-save requests are intercepted to avoid changing server preferences. Chrome is stopped and its temporary profile removed even on failure. Use a local verification instance without access-token enforcement for this browser test.

## Engine and game-tooling verification

    node --import tsx/esm --test tools-suite/src/tests/game-tooling.test.ts tools-suite/src/tests/editor-regression.test.ts
    node --import tsx/esm --test tools-suite/src/tests/engine-integration.test.ts
    node --import tsx/esm --test tools-suite/src/tests/playtest-integration.test.ts

Engine integration creates disposable files in the OS temporary directory only: multi-part GLB transforms/bounds/collision, rig and animation preservation, destructive-operation refusal, Godot import/main-scene run and a deliberate runtime error. Existing game projects are never opened. Installed Blender and Godot are required; unavailable engines are explicitly skipped, not passed.

Browser playtest integration uses an ephemeral HTTP fixture and temporary reports, tests trusted keyboard input and multi-touch at desktop/mobile/tablet profiles, and proves a failed behavior assertion prevents certification. It requires Chrome/Edge. These are device emulations, not physical-device performance tests.

The editor browser smoke also opens/closes the injected build menu on the main shell. It never selects a build mode or sends a project task.

See ../guides/game-engineering.md for the new tools, expected evidence, compatibility changes and untested native export requirements.

These are regression and smoke tests, not exhaustive coverage of all UI controls or remote tools. No existing game project is modified.
