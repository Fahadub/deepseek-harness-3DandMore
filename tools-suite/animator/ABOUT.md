# Auto Animator inside the harness

`auto_animator/` is a copy of the Blender add-on
[Auto Animator](https://github.com/Fahadub/blender-auto-animator) (MIT). The harness runs it in
headless Blender: a still model goes in, a GLB with a skeleton and named clips comes out.

| Part | File |
| --- | --- |
| Agent tool `auto_animate` | `../src/tool-animator.ts` |
| Animation Studio page, `/tools/animate` | `../web/animate.*` |
| Queue and history | `../src/lib/animate-jobs.ts`, `../src/lib/animate-service.ts` |
| Starting Blender, reading its answers | `../src/lib/auto-animator.ts` |
| HTTP addresses under `/tools/api/animate/` | `../src/lib/animate-routes.ts` |

## Updating the copy

Never edit files in `auto_animator/` here: change them in their own repository, commit, then run

```bash
node tools-suite/animator/sync.mjs ../blender-auto-animator
```

`SOURCE.json` records the version, the commit and the SHA-256 of every file.
`node tools-suite/animator/sync.mjs --check` compares the copy with it; `animator.test.ts` does the same.

## Settings

| Variable | Meaning | Default |
| --- | --- | --- |
| `BLENDER_PATH` | Blender program to use | the installed or downloaded one |
| `DSH_ANIMATE_PARALLEL` | models animated at the same time (1 to 8) | 1, or 2 with twelve or more cores |
| `DSH_ANIMATE_TIMEOUT_MIN` | minutes after which one model is given up | 20 |

Results are written to `assets/3d/animated/` in the open project, or to `animated/` in the tools
folder when no project is open. The source file is never changed.
