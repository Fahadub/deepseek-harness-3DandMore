# tools-suite/vision — offline render QA

Objective quality analysis for rendered images (Blender / three.js / Godot outputs).
Pure local computation: **Python 3 + Pillow + numpy**, no network, no models, no GPU.
The agent-facing wrapper is the `render_audit` tool in
[`tools-suite/src/tool-vision-lab.ts`](../src/tool-vision-lab.ts).

It is **QA only**. It reads a finished image and reports numbers — it never creates,
edits, or re-exports a 3D asset.

## Requirements

- Python 3.10+ (validated on 3.11.9), with `Pillow` and `numpy`:
  `python -m pip install --upgrade pillow numpy`
- Interpreter resolution in the plugin: `DSH_PYTHON` env var → `PYTHON_PATH` (exported by
  the edition launcher) → `python` → `python3` → `py -3`. Set `DSH_PYTHON` to a full
  `python.exe` path if the default lookup fails.
- If Pillow/numpy are missing, both the CLI and the plugin return actionable
  Arabic+English error JSON (`MISSING_DEPS` / `MISSING_PYTHON`) instead of crashing.

## CLI

```text
python analyze.py analyze <image> [<image> ...] [--k 6] [--max-side 1280] [--compact]
python analyze.py compare <image_a> <image_b>   [--k 6] [--max-side 1280] [--compact]
python analyze.py palette <image>               [--k 6] [--max-side 1280] [--compact]
python analyze.py selftest                      [--compact]
python analyze.py --help | --version
```

Examples:

```powershell
# full audit of one render
python tools-suite/vision/analyze.py analyze render.png

# did iteration B improve on A? per-metric deltas + better/worse/similar
python tools-suite/vision/analyze.py compare render_a.png render_b.png

# colours only
python tools-suite/vision/analyze.py palette render.png --k 8

# validate the analyzer itself on synthetic images (no files written)
python tools-suite/vision/analyze.py selftest
```

- stdout carries exactly one UTF-8 JSON document (`--compact` = single line).
- exit code `0` = success, `2` = any failure; failures are JSON too:
  `{"ok": false, "error": {"code": ..., "ar": ..., "en": ..., "detail": ...}}`.
- working on a downscaled copy (`--max-side`, default 1280) keeps 4K renders fast;
  `size` always reports the true source resolution.
- `--k` = palette colours (2..16, default 6). k-means uses a fixed seed, so the
  same image always yields the same palette.

## What `analyze` returns

Per image (inside `images[]`):

| block | contents | notes |
| --- | --- | --- |
| `file` / `size` / `analysis_scale` | path, bytes, format, mode, sha256, alpha coverage, width/height/MP, downscale factor | `sha256` lets you prove a comparison target |
| `brightness` | `mean`, `p05`, `p50`, `p95`, `std` | 0-255 sRGB luma (Rec.709) |
| `contrast` | `p95_minus_p05`, `rms_std` | flat-light detector |
| `clipping` | `dark_pct`, `bright_pct`, `total_pct`, `near_dark_pct`, `near_bright_pct` | % of pixels; thresholds echoed in `thresholds` |
| `saturation` | `mean`, `p95`, `gray_pct` | HSV-style, 0-1 |
| `color_balance` | `warm_pct`, `green_pct`, `blue_pct`, `neutral_pct`, `mean_rgb`, `channel_share_pct`, `warmth_index`, `greenness_index`, `cast`, `cast_strength` | cast ∈ warm/green/blue/neutral |
| `edges` | `dx_mean_abs`, `dy_mean_abs`, `grad_mean`, `grad_p95`, `edge_density_pct` | directional edge energy |
| `sharpness` | `laplacian_var`, `normalized` | Laplacian variance at analysis scale |
| `detail` | `detail_density_pct`, `local_std_mean`, `hf_energy_pct` | local-std share + high-frequency FFT energy |
| `content` | `method` (alpha/border_color), `reliable`, `bbox_px`, `margins_pct`, `content_area_pct`, `balanced`, `background` | subject framing; `reliable=false` when the border is not uniform (photo-like background) |
| `tiling` | `risk` 0-1, `level`, `peak_to_median_db`, `p999_to_median_db`, `suspected_period_px`, `peak_angle_deg`, `min_period_px`, `hf_energy_pct` | Hann-windowed 2-D FFT peak-to-median ratio (texture repetition) |
| `banding` | `risk` 0-1, `level`, `plateau_run_px`, `plateau_run_px_p95`, `plateau_row_px`, `plateau_column_px`, `smooth_pct`, `unique_levels`, `gradient_ok`, `note` | mean plateau length between two small (≤8 level) steps inside smooth regions |
| `saliency` | `center_pct`, `peak_pct`, `center_offset_pct`, `rule_of_thirds` {`peak_cell`, `peak_cell_name`, `grid_pct` 3×3, `nearest_intersection_pct`, `distance_pct`, `on_thirds`, `score`} | local contrast + colour rarity + saturation, Gaussian-smoothed |
| `palette` | `k`, `method`, `seed`, `colors[]` = `{hex, rgb, share_pct}` | sorted by share, shares sum to ~100% |
| `findings` | list of `{code, severity, ar, en, ...metrics}` | severity `info` / `warn` / `high`, bilingual text |
| `quality` | `score` 0-100, `grade` excellent/good/fair/poor, `counts` | **heuristic** penalty score (high −20, warn −10, info −2), not a ground truth |

Top level adds `engine` (python/Pillow/numpy versions), `params`, `params.k`,
`generated_at`, and `summary` (mean score, grade, `finding_counts`,
bilingual `headline_ar`/`headline_en`).

Findings codes: `FLAT_LIGHT`, `CRUSHED_SHADOWS`, `CLIPPED_HIGHLIGHTS`,
`LOW_DETAIL`, `EMPTY_OR_TINY_CONTENT`, `SOFT_OR_BLURRY`, `OVER_SHARPENED`,
`BANDING`, `TEXTURE_REPEAT`, `OVER_SATURATED`, `UNDER_SATURATED`, `COLOR_CAST`,
`DOMINANT_BACKGROUND`, `CONTENT_TOUCHES_EDGE`, `SUBJECT_TOO_SMALL`,
`UNBALANCED_FRAMING`.

## `compare` (B against A)

`compare <a> <b>` compares the image given as `b` against `a` (reference) and returns:

- `metrics` — one row per QA metric with `a`, `b`, `delta`, `delta_pct`,
  `polarity`, `score_a`, `score_b`, `verdict`.
  `verdict` = **better** when B scores better than A, **worse** when lower,
  **similar** when the score delta is within 0.02. Scored metrics:
  `exposure`, `contrast`, `shadow_clipping`, `highlight_clipping`, `saturation`,
  `sharpness`, `detail_density`, `banding`, `texture_repeat`,
  `composition_thirds`, `palette_drift`.
- `palette_drift` — each dominant colour of B matched to A's palette:
  `mean_rgb_distance`, `distance_0_100`, `within_tolerance` (≤5), `matches[]`.
- `verdict_counts`, `overall` (mean score A/B/delta), `better_image` (`a`/`b`/`similar`),
  `same_file` (sha256 equality), and `info` rows with extra raw deltas.
- `verdict_meaning` restates the B-vs-A convention in the payload.

## `palette`

`{"image": {...}, "palette": {"k": 6, "method": "kmeans-rgb", "seed": 12345, "colors": [...]}}`
— hex + share only, no other metrics.

## `selftest`

Runs 10 assertions on synthetic in-memory images (nothing written to disk) and
returns `{"ok": true, "passed": 10, "failed": 0, "checks": [...]}`:

flat image flagged; known brightness recovered; banded gradient flagged while a
smooth gradient is not; repeating 40 px texture flagged (period reported ±8 px)
while random noise is not; 3-colour palette recovered with shares summing to
100%; compare says the smooth render beats the banded one; content bbox finds a
centred square within 2.5%.

Use it after upgrading Pillow/numpy to confirm the analyzer still behaves.

## Plugin integration (`render_audit`)

Registered by `tools-suite/src/tool-vision-lab.ts`; it spawns
`python -X utf8 ../vision/analyze.py` (path resolved from `import.meta.url`),
60 s timeout, process-tree kill on Windows, JSON parsed from stdout.

| parameter | required | type | meaning |
| --- | --- | --- | --- |
| `image` | yes | string | render to audit; absolute or relative to the session workspace |
| `compare_with` | no | string | reference render A; when set (and mode ≠ palette) the tool runs `compare` with `image` as B |
| `mode` | no | `analyze` \| `compare` \| `palette` (default `analyze`) | full report / B-vs-A diff / colours only |

Relative paths are tried against the session workspace first, then the server
process cwd. All failures come back as bilingual JSON with codes
`FILE_NOT_FOUND`, `REFERENCE_NOT_FOUND`, `SCRIPT_MISSING`, `MISSING_PYTHON`,
`MISSING_DEPS`, `TIMEOUT`, `INTERNAL_ERROR`, `PYTHON_LAUNCH_FAILED`,
`MISSING_ARGUMENT`, `INVALID_MODE`. Python-side errors (`IMAGE_OPEN_FAILED`,
`FILE_NOT_FOUND`, ...) are passed through verbatim.

Wire it up in a Cordis config by adding the plugin source, e.g.:

```yaml
    - id: tool-vision-lab
      name: 'file:///C:/Users/DELL/Desktop/deepseek%203d%20v2.2/tools-suite/src/tool-vision-lab.ts'
```

## Limitations (deliberate, documented)

- All `risk` and `quality` values are heuristics on hand-computed image statistics,
  not perceptual judgements: use them to spot regressions and outliers, not as
  an absolute grade.
- Sharpness/edge metrics are measured on the downscaled analysis copy, so compare
  images of the same size (or keep `--max-side` constant).
- `tiling` is a periodicity detector: UI grids, contact sheets and text columns
  legitimately produce periodic peaks and can read as high risk. Check
  `suspected_period_px` / `peak_angle_deg` before acting.
- `content.margins` is approximate for non-uniform backgrounds
  (`content.reliable = false`); alpha-based framing needs an alpha channel.
- Banding detection needs a smooth, tonally varying area; `banding.note` explains
  when there was not enough gradient to judge.
