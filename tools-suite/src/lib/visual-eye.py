#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
visual-eye.py — 5-Layer Local Programmatic Vision Engine for Text-Only Models.
100% offline, zero external APIs, CPU-fast (<200ms on Intel UHD laptops) using Pillow + NumPy.

Layers:
  1. 6x4 Spatial Semantic Grid (named dominant colors, luminance, saturation, edge density)
  2. Compact 44x18 ASCII Luminance & Color-Letter Mini-Map (gives text models true spatial sight)
  3. Forensic Visual Defect Detectors:
       - BLOWN_OUT_WHITE_GLARE (white night buildings, nuked headlights)
       - DARK_COCKPIT_OR_VOID_OCCLUSION (camera buried behind seatback/roof/opaque glass)
       - ZEBRA_STRIPE_OR_TILING_ARTIFACT (periodic horizontal/vertical road stripes)
       - BLACK_STICK_SPAM_ON_TERRAIN (vertexColor*instanceColor pitch-black grass sticks)
       - FLAT_UNTEXTURED_SLAB_CLIPPING (rigid flat beige/brown plane slicing textured terrain)
       - WASHED_OUT_OR_PITCH_BLACK_FRAME
  4. Motion / Before-After Frame Diff (compare_path)
  5. 3D Scene Probe Fusion (optional JSON: player_feet_y vs ground_y, yaw_rates jitter,
     light_forward_dot inverted headlight check, mobile_overlaps, glb_count)
"""
from __future__ import annotations

import json
import math
import os
import sys
from typing import Any

import numpy as np
from PIL import Image

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass


def name_color(r: float, g: float, b: float) -> tuple[str, str]:
    """Return (semantic_name, 1-char map code) for an sRGB 0..255 triplet."""
    mx = max(r, g, b)
    mn = min(r, g, b)
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    sat = 0.0 if mx < 1e-3 else (mx - mn) / mx

    if lum < 18:
        return ("pitch-black", "K")
    if lum > 240 and sat < 0.14:
        return ("blown-white", "W")
    if sat < 0.14:
        if lum < 65:
            return ("charcoal-dark", "d")
        if lum < 145:
            return ("mid-grey", "S")
        return ("light-grey", "L")

    # Hue classification (degrees 0..360)
    delta = max(mx - mn, 1e-5)
    if mx == r:
        hue = (60.0 * (((g - b) / delta) % 6.0))
    elif mx == g:
        hue = 60.0 * (((b - r) / delta) + 2.0)
    else:
        hue = 60.0 * (((r - g) / delta) + 4.0)

    if hue < 18 or hue >= 342:
        return ("crimson-red" if lum < 130 else "warm-red", "R")
    if hue < 42:
        if lum < 95:
            return ("earth-brown", "D")
        if sat < 0.42:
            return ("sand-beige", "N")
        return ("warm-amber", "Y")
    if hue < 68:
        return ("olive-tan" if lum < 120 else "golden-yellow", "Y")
    if hue < 160:
        return ("deep-forest" if lum < 80 else "lush-grass", "G")
    if hue < 205:
        return ("teal-water", "C")
    if hue < 258:
        return ("night-blue" if lum < 75 else "sky-blue", "B")
    return ("violet-magenta", "M")


def compute_sobel_mag(luma: np.ndarray) -> np.ndarray:
    gx = (
        -luma[:-2, :-2] + luma[:-2, 2:]
        - 2.0 * luma[1:-1, :-2] + 2.0 * luma[1:-1, 2:]
        - luma[2:, :-2] + luma[2:, 2:]
    ) / 8.0
    gy = (
        -luma[:-2, :-2] - 2.0 * luma[:-2, 1:-1] - luma[:-2, 2:]
        + luma[2:, :-2] + 2.0 * luma[2:, 1:-1] + luma[2:, 2:]
    ) / 8.0
    return np.hypot(gx, gy)


def build_ascii_map(arr: np.ndarray, cols: int = 44, rows: int = 18) -> dict[str, Any]:
    """Generate compact spatial luminance + color-letter grid."""
    h, w, _ = arr.shape
    small = np.asarray(
        Image.fromarray(arr.astype(np.uint8)).resize((cols, rows), Image.Resampling.BILINEAR),
        dtype=np.float32,
    )
    ramp = " .:-=+*#%@"
    luma_lines = []
    color_lines = []
    for y in range(rows):
        l_row = []
        c_row = []
        for x in range(cols):
            r, g, b = float(small[y, x, 0]), float(small[y, x, 1]), float(small[y, x, 2])
            lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
            idx = min(len(ramp) - 1, max(0, int(lum / 256.0 * len(ramp))))
            l_row.append(ramp[idx])
            _, code = name_color(r, g, b)
            c_row.append(code)
        luma_lines.append("".join(l_row))
        color_lines.append("".join(c_row))
    return {
        "legend": "K=black d=dark S=grey L=lightgrey W=white R=red D=brown N=beige Y=amber/gold G=green C=teal B=blue M=magenta",
        "size": f"{cols}x{rows}",
        "color_map": color_lines,
        "luma_map": luma_lines,
    }


def build_semantic_grid(arr: np.ndarray, luma: np.ndarray, edges: np.ndarray, gx: int = 6, gy: int = 4) -> list[dict[str, Any]]:
    h, w, _ = arr.shape
    row_names = ["top", "upper-mid", "lower-mid", "bottom"]
    col_names = ["far-left", "left", "center-left", "center-right", "right", "far-right"]
    cells = []
    for ry in range(gy):
        y0 = int(ry * h / gy)
        y1 = int((ry + 1) * h / gy)
        ey0 = max(0, min(edges.shape[0] - 1, y0))
        ey1 = max(ey0 + 1, min(edges.shape[0], y1))
        for rx in range(gx):
            x0 = int(rx * w / gx)
            x1 = int((rx + 1) * w / gx)
            ex0 = max(0, min(edges.shape[1] - 1, x0))
            ex1 = max(ex0 + 1, min(edges.shape[1], x1))
            patch = arr[y0:y1, x0:x1]
            lp = luma[y0:y1, x0:x1]
            ep = edges[ey0:ey1, ex0:ex1]
            mr, mg, mb = float(patch[:, :, 0].mean()), float(patch[:, :, 1].mean()), float(patch[:, :, 2].mean())
            cname, _ = name_color(mr, mg, mb)
            white_pct = float(((patch[:, :, 0] > 244) & (patch[:, :, 1] > 244) & (patch[:, :, 2] > 244)).mean() * 100.0)
            black_pct = float((lp < 16.0).mean() * 100.0)
            cells.append({
                "zone": f"{row_names[ry]}-{col_names[rx]}",
                "color": cname,
                "hex": f"#{int(mr):02x}{int(mg):02x}{int(mb):02x}",
                "luma": round(float(lp.mean()), 1),
                "edge": round(float(ep.mean()), 1),
                "white_pct": round(white_pct, 1),
                "black_pct": round(black_pct, 1),
            })
    return cells


def detect_defects(
    arr: np.ndarray,
    luma: np.ndarray,
    edges: np.ndarray,
    context: str = "general",
) -> list[dict[str, Any]]:
    h, w, _ = arr.shape
    issues: list[dict[str, Any]] = []
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # 1. Pitch-black / washed-out frame check
    mean_luma = float(luma.mean())
    std_luma = float(luma.std())
    if mean_luma < 14.0 and std_luma < 12.0:
        issues.append({
            "severity": "error",
            "code": "PITCH_BLACK_FRAME",
            "message": f"Frame is almost completely black (mean luma={mean_luma:.1f}, std={std_luma:.1f}) — renderer failed, camera inside solid geometry, or scene unlit.",
            "fix": "Check WebGL errors, camera position/near plane, and ensure hemisphere/directional lights + sky exist.",
        })
    elif mean_luma > 235.0 and std_luma < 18.0:
        issues.append({
            "severity": "error",
            "code": "WASHED_OUT_WHITE_FRAME",
            "message": f"Frame is washed-out solid white (mean luma={mean_luma:.1f}) — extreme exposure, white emissive bug, or broken shader.",
            "fix": "Set ACESFilmicToneMapping (exposure 0.95..1.1), verify light intensities, and remove pure white emissive patches.",
        })

    # 2. Blown-out ACES-tonemapped white glare / glowing white night buildings
    # Under ACESFilmicToneMapping, blown HDR white rolls off to luma ~205..255 with low saturation (<0.16)
    skyline = arr[int(h * 0.05):int(h * 0.58), :]
    sky_max = skyline.max(axis=2)
    sky_sat = (sky_max - skyline.min(axis=2)) / (sky_max + 1e-3)
    sky_luma = luma[int(h * 0.05):int(h * 0.58), :]
    aces_white_pct = float(((sky_luma > 205.0) & (sky_sat < 0.16)).mean() * 100.0)
    raw_white_pct = float(((r > 245) & (g > 245) & (b > 245)).mean() * 100.0)
    if (context in ("night", "gameplay", "general", "cockpit") and aces_white_pct > 4.2) or raw_white_pct > 7.5:
        issues.append({
            "severity": "error" if (aces_white_pct > 6.0 or raw_white_pct > 10.0) else "warning",
            "code": "BLOWN_OUT_WHITE_GLARE",
            "message": f"Blown-out pure white highlight region detected (ACES-white skyline={aces_white_pct:.1f}%, clipped white={raw_white_pct:.1f}%) — likely glowing white night buildings (emissive:0xffffff shader bug), nuked headlight SpotLight (>400), or excessive UnrealBloom.",
            "fix": "Replace white emissive shaders with masked window emissive maps (totalEmissiveRadiance = maskedLit), calibrate headlight SpotLight to 100..220, and raise bloom threshold to >=0.92.",
        })

    # 3. Cockpit / Windshield Band Black Occlusion (camera stuck behind seatback/roof/dark glass)
    # Inspect windshield viewing window (y: 0.28..0.64, x: 0.28..0.88) so realistic dark roof headliners don't false-positive
    windshield = luma[int(h * 0.28):int(h * 0.64), int(w * 0.28):int(w * 0.88)]
    ws_black_pct = float((windshield < 14.0).mean() * 100.0)
    thresh = 48.0 if context == "cockpit" else 68.0
    if ws_black_pct > thresh:
        issues.append({
            "severity": "error",
            "code": "DARK_COCKPIT_OR_VOID_OCCLUSION",
            "message": f"{ws_black_pct:.1f}% of the central windshield viewing zone is pitch black — camera is likely occluded by car seatback/roof/opaque windshield or inside an unlit mesh.",
            "fix": "Place cockpit camera at true eye anchor ahead of seatback, set camera.near=0.05, hide opaque interior seatback/roof occlusion, and make windshield glass FrontSide transparent.",
        })

    # 4. Zebra stripes / periodic horizontal banding on lower road/ground lanes
    for lane_slice in (
        luma[int(h * 0.56):int(h * 0.92), int(w * 0.12):int(w * 0.42)],
        luma[int(h * 0.56):int(h * 0.92), int(w * 0.58):int(w * 0.88)],
    ):
        row_means = lane_slice.mean(axis=1)
        if row_means.size >= 32:
            centered = row_means - np.convolve(row_means, np.ones(11) / 11.0, mode="same")
            fft_mag = np.abs(np.fft.rfft(centered))
            if fft_mag.size > 6:
                freqs = fft_mag[3: min(35, fft_mag.size)]
                peak = float(freqs.max())
                median = float(np.median(freqs)) + 1e-4
                ratio = peak / median
                row_swing = float(centered.std())
                if ratio > 6.0 and row_swing > 5.8:
                    issues.append({
                        "severity": "error",
                        "code": "ZEBRA_STRIPE_OR_TILING_ARTIFACT",
                        "message": f"Periodic horizontal stripe/zebra banding detected on ground/road (FFT peak/median={ratio:.1f}x, swing={row_swing:.1f}) — likely out-of-bounds procedural noise UV/size mismatch or road clearcoat streetlight banding.",
                        "fix": "Verify noise field dimension matches sampler size (no NaN black bands), keep road clearcoat <= 0.15, roughness >= 0.78, and soft overlapping lights.",
                    })
                    break

    # 5. Dense pitch-black vertical stick spam on outdoor terrain (vertexColors * instanceColor blackout)
    mid_rgb = arr[int(h * 0.25):int(h * 0.72), :]
    mid_luma = luma[int(h * 0.25):int(h * 0.72), :]
    green_terrain_pct = float(((mid_rgb[:, :, 1] > mid_rgb[:, :, 0] * 1.04) & (mid_rgb[:, :, 1] > mid_rgb[:, :, 2] * 1.08) & (mid_luma > 25)).mean() * 100.0)
    if green_terrain_pct > 14.0:
        if mid_luma.shape[1] > 8:
            left_light = (mid_luma[:, :-6] > 48.0)
            right_light = (mid_luma[:, 6:] > 48.0)
            mid_dark = (mid_luma[:, 3:-3] < 24.0)
            stick_hits = (mid_dark & left_light & right_light)
            stick_pct = float(stick_hits.mean() * 100.0)
            if stick_pct > 0.55:
                issues.append({
                    "severity": "warning" if stick_pct < 1.3 else "error",
                    "code": "BLACK_STICK_SPAM_ON_TERRAIN",
                    "message": f"Detected dense dark vertical stick/spike clutter scattered over green terrain ({stick_pct:.2f}% stick transitions across {green_terrain_pct:.1f}% green zone) — commonly caused by InstancedMesh grass using BOTH vertexColors and setColorAt (double-multiply blackout) or untapered dark rectangle strips.",
                    "fix": "Never multiply dark vertexColors by dark instanceColor on InstancedMesh grass/foliage (keep vertexColors white-to-light or tint only once), and taper grass blades smoothly with natural green shades.",
                })

    # 6. Flat untextured monochrome slab cutting across textured terrain (1x1 PlaneGeometry clipping hills)
    lower_rgb = arr[int(h * 0.50):int(h * 0.98), :]
    lower_edges = edges[int(edges.shape[0] * 0.50):int(edges.shape[0] * 0.98), :]
    if lower_rgb.size > 0 and lower_edges.size > 0 and context not in ("ui", "menu", "2d", "cockpit"):
        flat_mask = lower_edges < 0.35
        flat_pct = float(flat_mask.mean() * 100.0)
        textured_pct = float((lower_edges > 2.6).mean() * 100.0)
        if flat_pct > 14.0 and textured_pct > 16.0:
            lh, lw = lower_edges.shape
            sub_rgb = lower_rgb[:lh, :lw]
            flat_rgb = sub_rgb[flat_mask]
            if flat_rgb.shape[0] > 50:
                fr, fg, fb = float(flat_rgb[:, 0].mean()), float(flat_rgb[:, 1].mean()), float(flat_rgb[:, 2].mean())
                flum = 0.2126 * fr + 0.7152 * fg + 0.0722 * fb
                if 105.0 < flum < 220.0:
                    issues.append({
                        "severity": "warning",
                        "code": "FLAT_UNTEXTURED_SLAB_CLIPPING",
                        "message": f"Large ultra-flat untextured polygon slab ({flat_pct:.1f}% flat surface next to {textured_pct:.1f}% detailed terrain, avg #{int(fr):02x}{int(fg):02x}{int(fb):02x}) — check for rigid 1x1 PlaneGeometry farmland/roads clipping through uneven heightfield hills!",
                        "fix": "Subdivide roads, plazas, and farm fields (<= 2m grid) and conform every vertex to terrain.heightAt(x,z) + 0.03, or flatten the underlying terrain zone 100%.",
                    })

    return issues


def fuse_scene_probe(probe: dict[str, Any]) -> list[dict[str, Any]]:
    issues: list[dict[str, Any]] = []
    if not isinstance(probe, dict):
        return issues

    # Grounding check (player sinking beneath floor / floating!)
    feet_y = probe.get("player_feet_y")
    ground_y = probe.get("ground_y")
    if isinstance(feet_y, (int, float)) and isinstance(ground_y, (int, float)):
        diff = float(feet_y) - float(ground_y)
        if diff < -0.10:
            issues.append({
                "severity": "error",
                "code": "PLAYER_SUNK_BELOW_GROUND",
                "message": f"Player feet (y={feet_y:.3f}m) are sunk {abs(diff):.3f}m BELOW ground (y={ground_y:.3f}m)!",
                "fix": "Fix rigged SkinnedMesh root/Hips bone offset after first AnimationMixer frame (never trust bind-pose Box3.min.y alone) and enforce feetY >= terrain.heightAt(x,z).",
            })
        elif diff > 0.35 and not probe.get("jumping", False):
            issues.append({
                "severity": "warning",
                "code": "PLAYER_FLOATING_ABOVE_GROUND",
                "message": f"Grounded player feet (y={feet_y:.3f}m) are floating {diff:.3f}m above ground (y={ground_y:.3f}m).",
                "fix": "Recheck model origin pivot offset and snap grounded feet to groundY.",
            })

    # Light direction dot product check (catches backwards headlight cones!)
    light_dot = probe.get("light_forward_dot")
    if isinstance(light_dot, (int, float)) and float(light_dot) < 0.25:
        issues.append({
            "severity": "error",
            "code": "INVERTED_LIGHT_DIRECTION",
            "message": f"Headlight/beam forward dot product is {float(light_dot):.2f} (<0.25) — light cone or spotlight is pointing BACKWARDS or sideways!",
            "fix": "Verify ConeGeometry rotation sign (on -Z forward cars: translate(0,-L/2,0) + rotateX(+PI/2) points -Z; rotateX(-PI/2) points +Z backwards!) and check SpotLight.target.z sign.",
        })

    # Vehicle yaw-rate sign-flip jitter check
    yaw_rates = probe.get("yaw_rates")
    if isinstance(yaw_rates, list) and len(yaw_rates) >= 6:
        flips = 0
        prev_s = 0
        for yr in yaw_rates:
            if not isinstance(yr, (int, float)):
                continue
            s = 1 if yr > 0.15 else (-1 if yr < -0.15 else 0)
            if s != 0 and prev_s != 0 and s != prev_s:
                flips += 1
            if s != 0:
                prev_s = s
        if flips >= 3:
            issues.append({
                "severity": "error",
                "code": "VEHICLE_MOVEMENT_JITTER",
                "message": f"Vehicle yaw rate sign-flipped {flips} times in {len(yaw_rates)} frames — visible steering oscillation/jitter!",
                "fix": "Interpolate fixed-step physics pose to render frame, smooth AI offsetBias continuously (no instant ±2.6m sign flips), and damp low-speed slip denominators (uSafe >= 2.0).",
            })

    # Mobile HUD overlaps
    overlaps = probe.get("mobile_overlaps")
    if isinstance(overlaps, list) and len(overlaps) > 0:
        issues.append({
            "severity": "error",
            "code": "MOBILE_HUD_OVERLAP",
            "message": f"Mobile HUD/touch controls have {len(overlaps)} overlapping element pairs: {', '.join(str(x) for x in overlaps[:5])}.",
            "fix": "Reposition minimap to top-below-actions, lift speedometer cleanly above touch arrows, and remove duplicate bottom camera/pause buttons.",
        })

    # Uncurated GLB spam count
    glb_count = probe.get("glb_count")
    if isinstance(glb_count, (int, float)) and int(glb_count) > 25:
        issues.append({
            "severity": "warning",
            "code": "ASSET_LIBRARY_OVER_DUMP",
            "message": f"Project dumped {int(glb_count)} GLB models (>25) — high risk of clashing art styles, broken pivots, and bloated load time.",
            "fix": "Curate only 6..18 stylistically cohesive assets that fit the game theme and inspect every model's pivot/scale.",
        })

    return issues


def compare_frames(arr_a: np.ndarray, arr_b_path: str) -> dict[str, Any]:
    im_b = Image.open(arr_b_path).convert("RGB")
    h, w, _ = arr_a.shape
    if im_b.size != (w, h):
        im_b = im_b.resize((w, h), Image.Resampling.BILINEAR)
    arr_b = np.asarray(im_b, dtype=np.float32)
    diff = np.abs(arr_a - arr_b).mean(axis=2)
    changed_mask = diff > 10.0
    changed_pct = float(changed_mask.mean() * 100.0)
    mean_diff = float(diff.mean())
    ys, xs = np.where(changed_mask)
    cx = round(float(xs.mean() / max(w, 1)), 2) if xs.size > 0 else 0.5
    cy = round(float(ys.mean() / max(h, 1)), 2) if ys.size > 0 else 0.5
    verdict = "STATIC_OR_FROZEN" if changed_pct < 0.8 else ("SUBTLE_MOTION" if changed_pct < 6.0 else "CLEAR_MOTION_OR_SCENE_CHANGE")
    return {
        "changed_pixels_pct": round(changed_pct, 2),
        "mean_rgb_delta": round(mean_diff, 2),
        "change_center_norm": {"x": cx, "y": cy},
        "motion_verdict": verdict,
    }


def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"ok": False, "error": "Missing payload JSON path"}))
        return 2
    payload_path = sys.argv[1]
    with open(payload_path, "r", encoding="utf-8") as f:
        req = json.load(f)

    image_path = str(req.get("image") or "")
    if not image_path or not os.path.isfile(image_path):
        print(json.dumps({"ok": False, "error": f"Image not found: {image_path}"}))
        return 2

    context = str(req.get("context") or "general").lower()
    include_ascii = bool(req.get("include_ascii", True))
    compare_path = req.get("compare_with")
    scene_probe = req.get("scene_probe")

    im = Image.open(image_path).convert("RGB")
    orig_w, orig_h = im.size
    # Cap analysis resolution to 640px wide for ultra-fast <150ms CPU execution on weak laptops
    max_w = 640
    if orig_w > max_w:
        scale = max_w / float(orig_w)
        im_small = im.resize((max_w, max(64, int(round(orig_h * scale)))), Image.Resampling.BILINEAR)
    else:
        im_small = im

    arr = np.asarray(im_small, dtype=np.float32)
    luma = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]
    edges = compute_sobel_mag(luma)

    grid = build_semantic_grid(arr, luma, edges, gx=6, gy=4)
    issues = detect_defects(arr, luma, edges, context=context)
    if isinstance(scene_probe, dict):
        issues.extend(fuse_scene_probe(scene_probe))

    err_count = sum(1 for i in issues if i["severity"] == "error")
    warn_count = sum(1 for i in issues if i["severity"] == "warning")
    score = max(0, 100 - err_count * 24 - warn_count * 10)

    # Compact summary of sky vs mid vs ground bands
    h_s = arr.shape[0]
    def band_desc(y0_f: float, y1_f: float) -> dict[str, Any]:
        sl = arr[int(h_s * y0_f):int(h_s * y1_f), :]
        lu = luma[int(h_s * y0_f):int(h_s * y1_f), :]
        mr, mg, mb = float(sl[:, :, 0].mean()), float(sl[:, :, 1].mean()), float(sl[:, :, 2].mean())
        cname, _ = name_color(mr, mg, mb)
        return {"dominant_color": cname, "hex": f"#{int(mr):02x}{int(mg):02x}{int(mb):02x}", "mean_luma": round(float(lu.mean()), 1)}

    out: dict[str, Any] = {
        "ok": err_count == 0,
        "visual_score_100": score,
        "image_size": f"{orig_w}x{orig_h}",
        "context": context,
        "global_stats": {
            "mean_luma": round(float(luma.mean()), 1),
            "contrast_std": round(float(luma.std()), 1),
            "edge_detail": round(float(edges.mean()), 2),
            "sky_band": band_desc(0.0, 0.30),
            "mid_band": band_desc(0.30, 0.65),
            "ground_band": band_desc(0.65, 1.0),
        },
        "summary": {
            "errors": err_count,
            "warnings": warn_count,
            "verdict": "PASS" if err_count == 0 and warn_count == 0 else ("PASS_WITH_WARNINGS" if err_count == 0 else "FAIL_VISUAL_DEFECTS"),
        },
        "issues": issues,
        "semantic_grid_6x4": grid,
    }
    if include_ascii:
        out["ascii_vision"] = build_ascii_map(arr, cols=44, rows=18)
    if compare_path and isinstance(compare_path, str) and os.path.isfile(compare_path):
        out["motion_diff"] = compare_frames(arr, compare_path)

    print(json.dumps(out, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
