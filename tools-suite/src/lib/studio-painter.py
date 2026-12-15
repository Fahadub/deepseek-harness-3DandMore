#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
studio-painter.py — Offline High-Precision 2D Art, Natural Landscape, Architecture,
Cartoon Illustration & 3-Channel PBR Texture Studio (Pillow + NumPy).

Inspired by Verdant Haven (harv-main) visual craftsmanship:
  - Harmonious multi-tone natural palettes (stone, water, mountains, timber, clay, grass, sand, asphalt)
  - Seamless tileable FBM noise & real Sobel tangent-space Normal + Roughness PBR triplets
  - Architecturally accurate Rural & Modern facades with strictly masked night emissive windows
    (NEVER glowing walls!)
  - 2x supersampled anti-aliased cel-shaded Cartoon sprites & layered custom canvas specs
  - Automatic objective color-harmony & contrast QA metrics returned as pure JSON (model-safe).
"""
from __future__ import annotations

import json
import math
import os
import sys
from typing import Any, Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass


# ---------------------------------------------------------------------------
# Color & Noise Utilities
# ---------------------------------------------------------------------------
def hex_to_rgb(h: str, default: Tuple[int, int, int] = (128, 128, 128)) -> Tuple[int, int, int]:
    if not isinstance(h, str):
        return default
    s = h.strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) != 6:
        return default
    try:
        return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))
    except ValueError:
        return default


def hex_to_rgba(h: str, alpha: int = 255) -> Tuple[int, int, int, int]:
    r, g, b = hex_to_rgb(h)
    return (r, g, b, max(0, min(255, int(alpha))))


def lerp_rgb(c1: Tuple[int, int, int], c2: Tuple[int, int, int], t: float) -> Tuple[int, int, int]:
    t = max(0.0, min(1.0, float(t)))
    return (
        int(round(c1[0] + (c2[0] - c1[0]) * t)),
        int(round(c1[1] + (c2[1] - c1[1]) * t)),
        int(round(c1[2] + (c2[2] - c1[2]) * t)),
    )


def tileable_value_noise(h: int, w: int, freq_y: int, freq_x: int, rng: np.random.Generator) -> np.ndarray:
    """Seamless periodic 2D value noise via bilinear Hermite interpolation."""
    fy = max(2, int(freq_y))
    fx = max(2, int(freq_x))
    grid = rng.random((fy, fx), dtype=np.float32)
    ys = np.linspace(0, fy, h, endpoint=False, dtype=np.float32)
    xs = np.linspace(0, fx, w, endpoint=False, dtype=np.float32)
    y0 = np.floor(ys).astype(np.int32) % fy
    x0 = np.floor(xs).astype(np.int32) % fx
    y1 = (y0 + 1) % fy
    x1 = (x0 + 1) % fx
    ty = ys - np.floor(ys)
    tx = xs - np.floor(xs)
    sy = ty * ty * (3.0 - 2.0 * ty)
    sx = tx * tx * (3.0 - 2.0 * tx)
    v00 = grid[y0[:, None], x0[None, :]]
    v10 = grid[y0[:, None], x1[None, :]]
    v01 = grid[y1[:, None], x0[None, :]]
    v11 = grid[y1[:, None], x1[None, :]]
    top = v00 + (v10 - v00) * sx[None, :]
    bot = v01 + (v11 - v01) * sx[None, :]
    return top + (bot - top) * sy[:, None]


def tileable_fbm(h: int, w: int, base_freq: int = 4, octaves: int = 4, seed: int = 1337) -> np.ndarray:
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), dtype=np.float32)
    amp = 1.0
    norm = 0.0
    freq = max(2, int(base_freq))
    for _ in range(max(1, octaves)):
        acc += tileable_value_noise(h, w, freq, freq, rng) * amp
        norm += amp
        amp *= 0.5
        freq *= 2
    return np.clip(acc / max(norm, 1e-6), 0.0, 1.0)


def height_to_normal_img(height_f: np.ndarray, strength: float = 2.8) -> Image.Image:
    """Fast wrapped Sobel heightfield -> OpenGL tangent-space RGB normal map."""
    h = np.asarray(height_f, dtype=np.float32)
    tl = np.roll(np.roll(h, 1, axis=0), 1, axis=1)
    t = np.roll(h, 1, axis=0)
    tr = np.roll(np.roll(h, 1, axis=0), -1, axis=1)
    l = np.roll(h, 1, axis=1)
    r = np.roll(h, -1, axis=1)
    bl = np.roll(np.roll(h, -1, axis=0), 1, axis=1)
    b = np.roll(h, -1, axis=0)
    br = np.roll(np.roll(h, -1, axis=0), -1, axis=1)

    dx = (tr + 2.0 * r + br - tl - 2.0 * l - bl) * strength
    dy = (bl + 2.0 * b + br - tl - 2.0 * t - tr) * strength
    inv_len = 1.0 / np.sqrt(dx * dx + dy * dy + 1.0)

    nx = (-dx * inv_len) * 0.5 + 0.5
    ny = (-dy * inv_len) * 0.5 + 0.5
    nz = inv_len * 0.5 + 0.5
    rgb = np.stack([nx, ny, nz], axis=-1)
    return Image.fromarray(np.clip(rgb * 255.0, 0, 255).astype(np.uint8), mode="RGB")


def compute_image_qa(img: Image.Image) -> Dict[str, Any]:
    """Objective visual & color-harmony QA metrics (pure JSON, model-safe)."""
    rgba = img.convert("RGBA")
    arr = np.asarray(rgba, dtype=np.float32)
    rgb = arr[..., :3]
    alpha = arr[..., 3] / 255.0
    mask = alpha > 0.1
    if not np.any(mask):
        return {
            "width": img.width,
            "height": img.height,
            "alpha_coverage_pct": 0.0,
            "mean_luma": 0.0,
            "contrast_std": 0.0,
            "mean_saturation_pct": 0.0,
            "neon_pixel_pct": 0.0,
            "harmony_score_100": 0,
        }
    vis = rgb[mask]
    luma = 0.2126 * vis[:, 0] + 0.7152 * vis[:, 1] + 0.0722 * vis[:, 2]
    cmax = np.max(vis, axis=1)
    cmin = np.min(vis, axis=1)
    sat = np.where(cmax > 1.0, (cmax - cmin) / np.maximum(cmax, 1.0), 0.0)
    val = cmax / 255.0
    neon_pct = float(np.mean((sat > 0.90) & (val > 0.88)) * 100.0)
    clip_dark = float(np.mean(luma < 3.0) * 100.0)
    clip_bright = float(np.mean(luma > 252.0) * 100.0)
    mean_luma = float(np.mean(luma))
    contrast_std = float(np.std(luma))
    mean_sat = float(np.mean(sat) * 100.0)

    score = 100.0
    if neon_pct > 2.0:
        score -= min(28.0, neon_pct * 3.0)
    if contrast_std < 8.0:
        score -= 12.0
    if clip_bright > 18.0:
        score -= 14.0
    if clip_dark > 35.0:
        score -= 10.0

    return {
        "width": img.width,
        "height": img.height,
        "alpha_coverage_pct": round(float(np.mean(mask) * 100.0), 2),
        "mean_luma": round(mean_luma, 2),
        "contrast_std": round(contrast_std, 2),
        "mean_saturation_pct": round(mean_sat, 2),
        "clip_dark_pct": round(clip_dark, 2),
        "clip_bright_pct": round(clip_bright, 2),
        "neon_pixel_pct": round(neon_pct, 2),
        "harmony_score_100": int(round(max(0.0, min(100.0, score)))),
    }


def save_png(img: Image.Image, out_path: str) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    img.save(out_path, format="PNG", optimize=True)


def stem_suffix(out_path: str, suffix: str) -> str:
    root, ext = os.path.splitext(out_path)
    return f"{root}_{suffix}{ext or '.png'}"


# ---------------------------------------------------------------------------
# MODE 1: PBR Nature & Architecture Surfaces (Color + Normal + Roughness)
# ---------------------------------------------------------------------------
def paint_pbr_surface(preset: str, size: int, seed: int, tint_hex: str | None) -> Tuple[Image.Image, Image.Image, Image.Image]:
    S = max(128, min(2048, int(size)))
    rng = np.random.default_rng(seed)
    n_coarse = tileable_fbm(S, S, 4, 4, seed)
    n_fine = tileable_fbm(S, S, 16, 4, seed + 97)

    col = Image.new("RGB", (S, S), (120, 120, 120))
    h_img = Image.new("L", (S, S), 128)
    r_img = Image.new("L", (S, S), 210)
    dc, dh, dr = ImageDraw.Draw(col), ImageDraw.Draw(h_img), ImageDraw.Draw(r_img)
    normal_strength = 3.0

    if preset in ("cobblestone", "stone_masonry", "clay_brick"):
        if preset == "cobblestone":
            dc.rectangle([0, 0, S, S], fill=(108, 93, 76))
            dh.rectangle([0, 0, S, S], fill=24)
            dr.rectangle([0, 0, S, S], fill=236)
            pal = ["#d8c9b4", "#cbb89f", "#bfa88d", "#dfd1be", "#b59f87", "#d1bfa6", "#c5b199", "#e3d8c6"]
            rows = 10
            cols_base = 7
            rad = max(4, S // 42)
            normal_strength = 3.4
        elif preset == "stone_masonry":
            dc.rectangle([0, 0, S, S], fill=(115, 104, 92))
            dh.rectangle([0, 0, S, S], fill=28)
            dr.rectangle([0, 0, S, S], fill=238)
            pal = ["#d5cab8", "#c9bdaa", "#bfb29d", "#ddd3c3", "#b8ab96", "#cfc4b2"]
            rows = 8
            cols_base = 4
            rad = max(2, S // 96)
            normal_strength = 3.0
        else:  # clay_brick
            dc.rectangle([0, 0, S, S], fill=(198, 187, 167))
            dh.rectangle([0, 0, S, S], fill=34)
            dr.rectangle([0, 0, S, S], fill=234)
            pal = ["#b55d42", "#a85139", "#c26d4e", "#994933", "#ba6346", "#c77958"]
            rows = 14
            cols_base = 6
            rad = max(1, S // 128)
            normal_strength = 2.8

        row_h = S / rows
        gap = max(2, int(S * 0.012))
        for r in range(rows):
            cols = cols_base + (r % 2 if preset == "cobblestone" else 0)
            col_w = S / cols
            off = (r % 2) * (col_w * 0.5)
            for c in range(-1, cols + 1):
                jx = float((rng.random() - 0.5) * gap * 0.7) if preset == "cobblestone" else 0.0
                jy = float((rng.random() - 0.5) * gap * 0.5) if preset == "cobblestone" else 0.0
                x0 = c * col_w + off + gap * 0.5 + jx
                y0 = r * row_h + gap * 0.5 + jy
                x1 = x0 + col_w - gap
                y1 = y0 + row_h - gap
                base = hex_to_rgb(pal[int(rng.integers(0, len(pal)))])
                dc.rounded_rectangle([x0, y0, x1, y1], radius=rad, fill=base)
                # subtle bottom weathering / moss on stone_masonry
                if preset == "stone_masonry" and r >= rows - 2 and rng.random() > 0.45:
                    moss = lerp_rgb(base, (78, 108, 52), 0.25)
                    dc.rounded_rectangle([x0, y0 + (y1 - y0) * 0.55, x1, y1], radius=rad, fill=moss)
                hv = int(195 + rng.integers(0, 52))
                dh.rounded_rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], radius=rad, fill=hv)
                rv = int((165 if preset == "cobblestone" else 190) + rng.integers(0, 40))
                dr.rounded_rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], radius=rad, fill=rv)

        # Blend fine mineral micro-grain & height blur for rounded bevels
        c_arr = np.asarray(col, dtype=np.float32)
        grain = (n_fine[..., None] - 0.5) * 24.0 + (n_coarse[..., None] - 0.5) * 14.0
        col = Image.fromarray(np.clip(c_arr + grain, 0, 255).astype(np.uint8), mode="RGB")
        h_img = h_img.filter(ImageFilter.GaussianBlur(radius=max(1.0, S / 220.0)))
        h_arr = np.asarray(h_img, dtype=np.float32) / 255.0 + (n_fine - 0.5) * 0.08

    elif preset in ("oak_planks", "bark"):
        wood_pal = ["#b97d49", "#ae723f", "#c28752", "#a36838", "#b57945", "#966134"] if preset == "oak_planks" else ["#5c4330", "#4d3726", "#6b503a", "#3f2c1f"]
        dc.rectangle([0, 0, S, S], fill=(55, 34, 18))
        dh.rectangle([0, 0, S, S], fill=20)
        dr.rectangle([0, 0, S, S], fill=235)
        planks = 8 if preset == "oak_planks" else 12
        ph = S / planks
        gap = max(2, S // 128)
        for i in range(planks):
            y0 = i * ph + gap * 0.5
            y1 = (i + 1) * ph - gap * 0.5
            base = hex_to_rgb(wood_pal[i % len(wood_pal)])
            dc.rectangle([0, y0, S, y1], fill=base)
            dh.rectangle([0, y0 + 1, S, y1 - 1], fill=195 + (i % 3) * 14)
            dr.rectangle([0, y0 + 1, S, y1 - 1], fill=180 + (i % 3) * 14)
            if preset == "oak_planks":
                jx = ((i * 173 + 90) % max(32, S - 64)) + 32
                dc.rectangle([jx, y0, jx + max(2, S // 160), y1], fill=(52, 32, 16))
                dh.rectangle([jx, y0, jx + max(2, S // 160), y1], fill=24)
        # Elongated anisotropic wood fiber noise
        aniso = tileable_fbm(S, S, 4, 4, seed + 19)
        fibers = tileable_value_noise(S, S, max(24, S // 8), 4, rng)
        c_arr = np.asarray(col, dtype=np.float32)
        c_arr += (fibers[..., None] - 0.5) * 38.0 + (aniso[..., None] - 0.5) * 18.0
        col = Image.fromarray(np.clip(c_arr, 0, 255).astype(np.uint8), mode="RGB")
        h_arr = np.asarray(h_img.filter(ImageFilter.GaussianBlur(radius=1.0)), dtype=np.float32) / 255.0 + (fibers - 0.5) * 0.14
        normal_strength = 3.2 if preset == "bark" else 2.4

    elif preset in ("roof_terracotta", "roof_slate"):
        is_terra = preset == "roof_terracotta"
        pal = ["#b85939", "#a94e31", "#c46845", "#994228", "#b25636"] if is_terra else ["#4b5868", "#3e4a59", "#556476", "#37424f"]
        dc.rectangle([0, 0, S, S], fill=(64, 34, 24) if is_terra else (34, 40, 48))
        dh.rectangle([0, 0, S, S], fill=28)
        dr.rectangle([0, 0, S, S], fill=220)
        rows = 10
        cols = 8
        rh = S / rows
        cw = S / cols
        for r in range(rows):
            off = (r % 2) * (cw * 0.5)
            for c in range(-1, cols + 1):
                x0 = c * cw + off + 2
                y0 = r * rh + 2
                x1 = x0 + cw - 4
                y1 = y0 + rh - 2
                base = hex_to_rgb(pal[int(rng.integers(0, len(pal)))])
                dc.rounded_rectangle([x0, y0, x1, y1], radius=max(3, int(cw * 0.25)), fill=base)
                dh.rounded_rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], radius=max(3, int(cw * 0.25)), fill=int(180 + (r % 2) * 20))
                dr.rounded_rectangle([x0, y0, x1, y1], radius=max(3, int(cw * 0.25)), fill=int(185 + rng.integers(0, 35)))
        c_arr = np.asarray(col, dtype=np.float32) + (n_fine[..., None] - 0.5) * 22.0
        col = Image.fromarray(np.clip(c_arr, 0, 255).astype(np.uint8), mode="RGB")
        h_arr = np.asarray(h_img.filter(ImageFilter.GaussianBlur(radius=1.5)), dtype=np.float32) / 255.0
        normal_strength = 3.2

    elif preset == "plaster_timber":
        # Classic Harv-style warm cream stucco + exposed oak timber cross-beams
        base_arr = np.zeros((S, S, 3), dtype=np.float32)
        base_arr[..., 0] = 236.0 + (n_coarse - 0.5) * 18.0 + (n_fine - 0.5) * 10.0
        base_arr[..., 1] = 223.0 + (n_coarse - 0.5) * 18.0 + (n_fine - 0.5) * 10.0
        base_arr[..., 2] = 198.0 + (n_coarse - 0.5) * 16.0 + (n_fine - 0.5) * 8.0
        col = Image.fromarray(np.clip(base_arr, 0, 255).astype(np.uint8), mode="RGB")
        h_img = Image.fromarray(np.clip((0.55 + (n_fine - 0.5) * 0.14) * 255.0, 0, 255).astype(np.uint8), mode="L")
        r_img = Image.fromarray(np.clip((0.86 + (n_coarse - 0.5) * 0.08) * 255.0, 0, 255).astype(np.uint8), mode="L")
        dc, dh, dr = ImageDraw.Draw(col), ImageDraw.Draw(h_img), ImageDraw.Draw(r_img)
        bw = max(8, int(S * 0.065))
        timber = (92, 61, 36)
        for rect in [[0, 0, S, bw], [0, S - bw, S, S], [0, 0, bw, S], [S - bw, 0, S, S], [0, S // 2 - bw // 2, S, S // 2 + bw // 2], [S // 2 - bw // 2, 0, S // 2 + bw // 2, S]]:
            dc.rectangle(rect, fill=timber)
            dh.rectangle(rect, fill=232)
            dr.rectangle(rect, fill=198)
        h_arr = np.asarray(h_img.filter(ImageFilter.GaussianBlur(radius=1.0)), dtype=np.float32) / 255.0
        normal_strength = 2.6

    elif preset == "asphalt_natural":
        # Smooth, realistic aggregate asphalt — ZERO zebra banding, HIGH calibrated roughness (0.78-0.92)!
        speckle = rng.random((S, S), dtype=np.float32)
        base = 54.0 + (n_coarse - 0.5) * 14.0 + (n_fine - 0.5) * 12.0 + (speckle - 0.5) * 10.0
        agg = np.where(speckle > 0.985, 28.0, 0.0)
        rgb = np.stack([base + agg * 0.92, base + agg * 0.96, base + agg * 1.04], axis=-1)
        col = Image.fromarray(np.clip(rgb, 24, 145).astype(np.uint8), mode="RGB")
        h_arr = np.clip(0.45 + n_fine * 0.35 + speckle * 0.12, 0.0, 1.0)
        r_arr = np.clip(0.84 + (n_coarse - 0.5) * 0.12 + (n_fine - 0.5) * 0.06, 0.74, 0.95)
        r_img = Image.fromarray((r_arr * 255.0).astype(np.uint8), mode="L")
        normal_strength = 1.6

    elif preset == "lush_grass":
        # Multi-tone natural meadow grass (Verdant Haven palette)
        rgb = np.zeros((S, S, 3), dtype=np.float32)
        rgb[..., 0] = 82.0 + n_coarse * 42.0 + (n_fine - 0.5) * 24.0
        rgb[..., 1] = 128.0 + n_coarse * 48.0 + (n_fine - 0.5) * 28.0
        rgb[..., 2] = 54.0 + n_coarse * 22.0 + (n_fine - 0.5) * 16.0
        col = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")
        h_arr = np.clip(n_fine * 0.65 + n_coarse * 0.35, 0.0, 1.0)
        r_img = Image.fromarray(np.clip((0.88 + (n_fine - 0.5) * 0.10) * 255.0, 195, 250).astype(np.uint8), mode="L")
        normal_strength = 2.2

    elif preset == "desert_sand":
        # Wind-rippled Arabian golden-ochre sand dunes
        yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
        ripples = 0.5 + 0.5 * np.sin((yy / S) * math.tau * 10.0 + n_coarse * 5.0)
        rgb = np.zeros((S, S, 3), dtype=np.float32)
        rgb[..., 0] = 204.0 + (ripples - 0.5) * 26.0 + (n_fine - 0.5) * 16.0
        rgb[..., 1] = 172.0 + (ripples - 0.5) * 22.0 + (n_fine - 0.5) * 14.0
        rgb[..., 2] = 126.0 + (ripples - 0.5) * 16.0 + (n_fine - 0.5) * 10.0
        col = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")
        h_arr = np.clip(ripples * 0.65 + n_fine * 0.25 + n_coarse * 0.10, 0.0, 1.0)
        r_img = Image.fromarray(np.clip((0.89 + (n_fine - 0.5) * 0.08) * 255.0, 200, 248).astype(np.uint8), mode="L")
        normal_strength = 2.0

    else:  # alpine_rock default
        ridge = 1.0 - np.abs(n_coarse * 2.0 - 1.0)
        rgb = np.zeros((S, S, 3), dtype=np.float32)
        rgb[..., 0] = 104.0 + ridge * 38.0 + (n_fine - 0.5) * 24.0
        rgb[..., 1] = 109.0 + ridge * 36.0 + (n_fine - 0.5) * 22.0
        rgb[..., 2] = 106.0 + ridge * 34.0 + (n_fine - 0.5) * 22.0
        col = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")
        h_arr = np.clip(ridge * 0.72 + n_fine * 0.28, 0.0, 1.0)
        r_img = Image.fromarray(np.clip((0.92 + (n_fine - 0.5) * 0.08) * 255.0, 210, 252).astype(np.uint8), mode="L")
        normal_strength = 3.6

    if tint_hex:
        tr, tg, tb = hex_to_rgb(tint_hex)
        arr = np.asarray(col, dtype=np.float32)
        arr[..., 0] = arr[..., 0] * 0.72 + tr * 0.28
        arr[..., 1] = arr[..., 1] * 0.72 + tg * 0.28
        arr[..., 2] = arr[..., 2] * 0.72 + tb * 0.28
        col = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")

    normal_img = height_to_normal_img(h_arr, strength=normal_strength)
    return col, normal_img, r_img


# ---------------------------------------------------------------------------
# MODE 2: Natural Water Pack (Albedo + Wave Normal + Shoreline Foam Mask)
# ---------------------------------------------------------------------------
def paint_water_pack(style: str, size: int, seed: int) -> Tuple[Image.Image, Image.Image, Image.Image]:
    S = max(128, min(2048, int(size)))
    palettes = {
        "alpine_lake": ((38, 148, 166), (82, 198, 206), (226, 248, 250)),
        "ocean_deep": ((18, 62, 102), (38, 106, 148), (218, 236, 246)),
        "tropical_lagoon": ((26, 166, 174), (96, 218, 214), (236, 252, 252)),
        "crystal_river": ((44, 134, 152), (104, 188, 198), (235, 250, 252)),
        "night_harbor": ((14, 28, 46), (26, 48, 74), (112, 138, 168)),
    }
    deep, shallow, foam_col = palettes.get(style, palettes["alpine_lake"])
    w1 = tileable_fbm(S, S, 4, 4, seed)
    w2 = tileable_fbm(S, S, 10, 4, seed + 313)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    wave = 0.5 + 0.25 * np.sin((xx / S) * math.tau * 6.0 + w1 * 4.5) + 0.25 * np.cos((yy / S) * math.tau * 5.0 + w2 * 4.0)
    caustic = np.clip(1.0 - np.abs(w2 * 2.0 - 1.0), 0.0, 1.0) ** 3
    t = np.clip(w1 * 0.65 + wave * 0.35, 0.0, 1.0)

    rgb = np.zeros((S, S, 3), dtype=np.float32)
    for ch in range(3):
        rgb[..., ch] = deep[ch] * (1.0 - t) + shallow[ch] * t + caustic * (foam_col[ch] - shallow[ch]) * 0.32
    albedo = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")
    normal = height_to_normal_img(wave * 0.6 + w2 * 0.4, strength=2.6)
    foam_f = np.clip((caustic * 0.75 + np.clip(wave - 0.68, 0.0, 1.0) * 2.2), 0.0, 1.0)
    foam = Image.fromarray((foam_f * 255.0).astype(np.uint8), mode="L")
    return albedo, normal, foam


# ---------------------------------------------------------------------------
# MODE 3: Full Layered Natural Landscape / Skydome / Backdrop Illustration
# ---------------------------------------------------------------------------
def paint_landscape_scene(style: str, width: int, height: int, seed: int) -> Image.Image:
    W = max(256, min(2048, int(width)))
    H = max(160, min(1440, int(height)))
    # 2x supersample for crisp anti-aliased silhouettes
    SW, SH = W * 2, H * 2
    rng = np.random.default_rng(seed)

    themes = {
        "alpine_valley": {
            "zenith": "#2a7fc4", "horizon": "#bce6f2", "sun": "#fff3cf", "sun_pos": (0.72, 0.24),
            "mtn_far": "#7fa5c4", "mtn_mid": "#5c7d96", "mtn_near": "#4b6458", "snow": "#edf4f8",
            "water": "#369bb0", "ground": "#5a8c44", "ground_hi": "#78ad52", "night": False,
        },
        "coastal_bay": {
            "zenith": "#2674b8", "horizon": "#cbeaf2", "sun": "#fff6dc", "sun_pos": (0.28, 0.22),
            "mtn_far": "#86abc4", "mtn_mid": "#68899e", "mtn_near": "#7b8a72", "snow": None,
            "water": "#268aa6", "ground": "#c9b38c", "ground_hi": "#dfd0b0", "night": False,
        },
        "desert_dusk": {
            "zenith": "#3c4b7a", "horizon": "#e89b66", "sun": "#ffca78", "sun_pos": (0.52, 0.42),
            "mtn_far": "#9c6d63", "mtn_mid": "#855748", "mtn_near": "#a66c49", "snow": None,
            "water": None, "ground": "#c98b56", "ground_hi": "#dfa66f", "night": False,
        },
        "rural_countryside": {
            "zenith": "#3d86c6", "horizon": "#d6ecf2", "sun": "#fff1c9", "sun_pos": (0.78, 0.20),
            "mtn_far": "#8aaac2", "mtn_mid": "#6c8f78", "mtn_near": "#59824f", "snow": None,
            "water": "#439cb2", "ground": "#689a4a", "ground_hi": "#87b55c", "night": False,
        },
        "modern_skyline": {
            "zenith": "#2c5f99", "horizon": "#d7e2ec", "sun": "#fff0cc", "sun_pos": (0.68, 0.26),
            "mtn_far": "#7d90a8", "mtn_mid": "#596a80", "mtn_near": "#3e4c5e", "snow": None,
            "water": "#35658c", "ground": "#4b5563", "ground_hi": "#647080", "night": False,
        },
        "moonlit_harbor": {
            "zenith": "#0c182e", "horizon": "#23395b", "sun": "#dce8ff", "sun_pos": (0.74, 0.22),
            "mtn_far": "#1d2d47", "mtn_mid": "#16243b", "mtn_near": "#121d30", "snow": None,
            "water": "#152b47", "ground": "#1c2430", "ground_hi": "#2a3545", "night": True,
        },
    }
    th = themes.get(style, themes["alpine_valley"])

    # 1. Sky vertical gradient (nonlinear atmospheric falloff)
    horizon_y = int(SH * 0.62)
    z_col = hex_to_rgb(th["zenith"])
    h_col = hex_to_rgb(th["horizon"])
    ys = np.linspace(0.0, 1.0, SH, dtype=np.float32)
    t_sky = np.clip(ys / 0.64, 0.0, 1.0) ** 0.72
    sky_arr = np.zeros((SH, SW, 3), dtype=np.float32)
    for c in range(3):
        sky_arr[..., c] = (z_col[c] * (1.0 - t_sky) + h_col[c] * t_sky)[:, None]

    # Atmospheric sun/moon halo + disc
    sx, sy = th["sun_pos"][0] * SW, th["sun_pos"][1] * SH
    gy, gx = np.mgrid[0:SH, 0:SW].astype(np.float32)
    dist = np.hypot((gx - sx) / SW, (gy - sy) / SH)
    sun_rgb = hex_to_rgb(th["sun"])
    halo = np.exp(-((dist / 0.22) ** 2)) * 0.42
    disc = np.clip(1.0 - (dist / 0.036) ** 8, 0.0, 1.0) * 0.95
    for c in range(3):
        sky_arr[..., c] = np.clip(sky_arr[..., c] + sun_rgb[c] * (halo + disc), 0, 255)

    # Soft FBM clouds in upper sky
    cloud_n = tileable_fbm(SH // 2, SW // 2, 5, 4, seed + 55)
    cloud_full = np.asarray(Image.fromarray((cloud_n * 255).astype(np.uint8)).resize((SW, SH), Image.Resampling.BILINEAR), dtype=np.float32) / 255.0
    sky_band = np.clip((0.55 - ys) / 0.45, 0.0, 1.0)[:, None] * np.clip(ys / 0.08, 0.0, 1.0)[:, None]
    cloud_mask = np.clip((cloud_full - 0.52) / 0.28, 0.0, 1.0) * sky_band * (0.28 if th["night"] else 0.56)
    c_tint = (80, 108, 145) if th["night"] else (252, 248, 240)
    for c in range(3):
        sky_arr[..., c] = sky_arr[..., c] * (1.0 - cloud_mask) + c_tint[c] * cloud_mask

    img = Image.fromarray(np.clip(sky_arr, 0, 255).astype(np.uint8), mode="RGB")
    draw = ImageDraw.Draw(img, "RGBA")

    # Stars for night themes
    if th["night"]:
        for _ in range(220):
            px = int(rng.integers(0, SW))
            py = int(rng.integers(0, int(SH * 0.48)))
            br = int(rng.integers(140, 255))
            r_px = 1 if rng.random() > 0.15 else 2
            draw.ellipse([px - r_px, py - r_px, px + r_px, py + r_px], fill=(br, br, min(255, br + 15), 210))

    # 2. Multi-layer atmospheric perspective mountain ranges
    def draw_mountain_layer(base_y_frac: float, amp_frac: float, freq: float, color_hex: str, snow_hex: str | None, layer_seed: int):
        lrng = np.random.default_rng(layer_seed)
        phase1, phase2, phase3 = lrng.random() * 10, lrng.random() * 10, lrng.random() * 10
        pts = [(0, SH)]
        xs = np.linspace(0, SW, 160)
        ridge_ys = []
        for x in xs:
            u = x / SW
            h_v = (
                abs(math.sin(u * math.tau * freq + phase1)) * 0.55
                + abs(math.sin(u * math.tau * freq * 2.13 + phase2)) * 0.30
                + abs(math.sin(u * math.tau * freq * 4.7 + phase3)) * 0.15
            )
            y = int(SH * base_y_frac - h_v * SH * amp_frac)
            pts.append((float(x), float(y)))
            ridge_ys.append((float(x), float(y)))
        pts.append((SW, SH))
        draw.polygon(pts, fill=hex_to_rgba(color_hex, 255))
        # Sunlit ridge highlight & optional snow caps
        if snow_hex:
            snow_thresh = SH * (base_y_frac - amp_frac * 0.58)
            for i in range(len(ridge_ys) - 1):
                x0, y0 = ridge_ys[i]
                x1, y1 = ridge_ys[i + 1]
                if min(y0, y1) < snow_thresh:
                    cap_y = min(snow_thresh + SH * 0.035, max(y0, y1) + SH * 0.045)
                    draw.polygon([(x0, y0), (x1, y1), (x1, cap_y), (x0, cap_y)], fill=hex_to_rgba(snow_hex, 225))

    draw_mountain_layer(0.61, 0.25, 1.4, th["mtn_far"], th["snow"], seed + 11)
    draw_mountain_layer(0.64, 0.19, 2.0, th["mtn_mid"], th["snow"] if style == "alpine_valley" else None, seed + 22)

    if style == "modern_skyline":
        # Crisp modern skyline buildings with lit windows (dark facades, zero white wash!)
        bx = int(SW * 0.04)
        while bx < SW * 0.96:
            bw = int(rng.integers(int(SW * 0.035), int(SW * 0.075)))
            bh = int(rng.integers(int(SH * 0.10), int(SH * 0.34)))
            by = horizon_y - bh + int(SH * 0.03)
            bcol = hex_to_rgb(th["mtn_near"])
            shade = lerp_rgb(bcol, (90, 108, 128), float(rng.random() * 0.35))
            draw.rectangle([bx, by, bx + bw, horizon_y + int(SH * 0.04)], fill=shade + (255,))
            # Windows grid
            for wy in range(by + 12, horizon_y, 14):
                for wx in range(bx + 8, bx + bw - 8, 12):
                    if rng.random() > 0.35:
                        wcol = (240, 218, 175, 195) if rng.random() > 0.4 else (188, 214, 240, 165)
                        draw.rectangle([wx, wy, wx + 6, wy + 7], fill=wcol)
            bx += bw + int(rng.integers(4, 18))
    else:
        draw_mountain_layer(0.67, 0.12, 2.7, th["mtn_near"], None, seed + 33)

    # 3. Water body with sun reflection shimmer
    if th["water"]:
        wy0 = int(SH * 0.63)
        wy1 = int(SH * 0.84)
        w_top = lerp_rgb(hex_to_rgb(th["water"]), h_col, 0.35)
        w_bot = hex_to_rgb(th["water"])
        for row in range(wy0, wy1):
            t = (row - wy0) / max(1, wy1 - wy0)
            draw.line([(0, row), (SW, row)], fill=lerp_rgb(w_top, w_bot, t) + (255,))
        # Gentle horizontal sun/moon specular ripples on water
        for i in range(42):
            ry = wy0 + int((i / 42.0) ** 1.3 * (wy1 - wy0))
            spread = int(SW * (0.04 + (i / 42.0) * 0.14))
            rx0 = int(sx - spread * (0.4 + rng.random() * 0.6))
            rx1 = int(sx + spread * (0.4 + rng.random() * 0.6))
            draw.line([(rx0, ry), (rx1, ry)], fill=sun_rgb + (125,), width=max(2, int(SH * 0.004)))

    # 4. Foreground rolling terrain + rural cottages / pine silhouettes
    fg_pts = [(0, SH)]
    for x in np.linspace(0, SW, 120):
        u = x / SW
        y = int(SH * (0.81 if th["water"] else 0.66) + math.sin(u * math.tau * 1.5 + 0.8) * SH * 0.035)
        fg_pts.append((float(x), float(y)))
    fg_pts.append((SW, SH))
    draw.polygon(fg_pts, fill=hex_to_rgba(th["ground"], 255))

    if style in ("alpine_valley", "rural_countryside"):
        # Pine / oak tree line silhouette with balanced proportions
        for i in range(18):
            tx = int((i + 0.3 + rng.random() * 0.4) * (SW / 18.0))
            ty = int(SH * 0.82 + math.sin((tx / SW) * math.tau * 1.5 + 0.8) * SH * 0.03)
            th_px = int(SH * (0.08 + rng.random() * 0.05))
            tw_px = int(th_px * 0.45)
            draw.rectangle([tx - 3, ty - th_px // 4, tx + 3, ty + 8], fill=(82, 54, 34, 255))
            tree_col = (44, 96, 46, 255) if i % 2 == 0 else (58, 118, 54, 255)
            draw.polygon([(tx, ty - th_px), (tx - tw_px, ty - th_px // 5), (tx + tw_px, ty - th_px // 5)], fill=tree_col)
            draw.polygon([(tx, ty - int(th_px * 0.72)), (tx - int(tw_px * 1.15), ty), (tx + int(tw_px * 1.15), ty)], fill=tree_col)

    return img.resize((W, H), Image.Resampling.LANCZOS)


# ---------------------------------------------------------------------------
# MODE 4: Architectural Facades (Rural & Modern + Strictly-Masked Emissive!)
# ---------------------------------------------------------------------------
def paint_building_facade(style: str, size: int, seed: int) -> Tuple[Image.Image, Image.Image, Image.Image]:
    """Generates Albedo + Normal + Strictly-Masked Night Emissive (ONLY window panes glow!)."""
    S = max(256, min(2048, int(size)))
    rng = np.random.default_rng(seed)
    n_fine = tileable_fbm(S, S, 12, 3, seed + 17)

    albedo = Image.new("RGB", (S, S), (220, 210, 192))
    emissive = Image.new("RGB", (S, S), (0, 0, 0))  # STRICT BLACK outside lit windows!
    height_img = Image.new("L", (S, S), 160)
    da, de, dh = ImageDraw.Draw(albedo), ImageDraw.Draw(emissive), ImageDraw.Draw(height_img)

    if style in ("modern_glass_tower", "modern_apartment"):
        is_tower = style == "modern_glass_tower"
        # Deep tinted architectural glass base + aluminum spandrels
        for y in range(S):
            t = y / max(1, S - 1)
            bg = lerp_rgb((40, 56, 76) if is_tower else (128, 134, 140), (26, 38, 54) if is_tower else (96, 102, 110), t)
            da.line([(0, y), (S, y)], fill=bg)
        cols = 8 if is_tower else 6
        rows = 12 if is_tower else 8
        cw, ch = S / cols, S / rows
        spandrel_col = (28, 34, 42) if is_tower else (168, 164, 156)
        mullion_col = (22, 27, 34) if is_tower else (78, 82, 88)
        for r in range(rows):
            y0 = int(r * ch)
            # Floor spandrel band
            sp_h = max(3, int(ch * (0.24 if is_tower else 0.30)))
            da.rectangle([0, y0, S, y0 + sp_h], fill=spandrel_col)
            dh.rectangle([0, y0, S, y0 + sp_h], fill=225)
            lit_floor = rng.random() < 0.25
            for c in range(cols):
                x0 = int(c * cw)
                pad_x = max(2, int(cw * 0.10))
                wx0, wy0 = x0 + pad_x, y0 + sp_h + 2
                wx1, wy1 = int((c + 1) * cw) - pad_x, int((r + 1) * ch) - 2
                lit = (rng.random() < 0.72) if lit_floor else (rng.random() < 0.32)
                if lit:
                    warm = rng.random() < 0.65
                    wcol = (242, 206, 146) if warm else (196, 222, 248)
                    da.rectangle([wx0, wy0, wx1, wy1], fill=wcol)
                    # Emissive strictly inside window pane (interior blinds gradient!)
                    de.rectangle([wx0 + 1, wy0 + 1, wx1 - 1, wy1 - 1], fill=lerp_rgb(wcol, (255, 232, 185), 0.3))
                    if rng.random() < 0.45:
                        de.rectangle([wx0 + 1, wy0 + 1, wx1 - 1, wy0 + (wy1 - wy0) // 3], fill=(40, 35, 30))
                else:
                    dark_pane = lerp_rgb((34, 48, 66), (56, 76, 98), float(rng.random()))
                    da.rectangle([wx0, wy0, wx1, wy1], fill=dark_pane)
                dh.rectangle([wx0, wy0, wx1, wy1], fill=95)
                # Vertical mullion
                da.rectangle([x0, y0, x0 + max(2, int(cw * 0.07)), int((r + 1) * ch)], fill=mullion_col)
                dh.rectangle([x0, y0, x0 + max(2, int(cw * 0.07)), int((r + 1) * ch)], fill=235)
    else:
        # Rural cottage / Mediterranean villa / Stone citadel / Market shopfront
        wall_base = {
            "rural_cottage": (235, 222, 196),
            "mediterranean_villa": (238, 225, 202),
            "stone_citadel": (182, 172, 155),
            "market_shopfront": (224, 206, 178),
        }.get(style, (235, 222, 196))
        timber_col = (94, 62, 36) if style != "mediterranean_villa" else (74, 108, 128)
        da.rectangle([0, 0, S, S], fill=wall_base)
        # Grounded stone foundation plinth at bottom 20%
        plinth_y = int(S * 0.80)
        da.rectangle([0, plinth_y, S, S], fill=(142, 134, 122))
        dh.rectangle([0, plinth_y, S, S], fill=215)
        for bx in range(0, S, S // 8):
            da.rectangle([bx, plinth_y, bx + S // 8 - 3, S], outline=(98, 90, 80), width=2)
        # Timber beams for rural cottage
        if style in ("rural_cottage", "market_shopfront"):
            bw = max(6, S // 24)
            for rect in [[0, 0, S, bw], [0, S // 2 - bw // 2, S, S // 2 + bw // 2], [0, plinth_y - bw, S, plinth_y], [0, 0, bw, plinth_y], [S - bw, 0, S, plinth_y]]:
                da.rectangle(rect, fill=timber_col)
                dh.rectangle(rect, fill=235)
        # Proportioned arched/framed windows with shutters + warm interior emissive
        win_rows = [int(S * 0.14), int(S * 0.54)]
        win_cols = [int(S * 0.18), int(S * 0.45), int(S * 0.72)]
        ww, wh = int(S * 0.15), int(S * 0.22)
        for r_i, wy in enumerate(win_rows):
            for c_i, wx in enumerate(win_cols):
                if r_i == 1 and c_i == 1:
                    # Centered wooden door on ground floor
                    dx0, dy0, dx1, dy1 = wx - 6, wy, wx + ww + 6, S - 2
                    da.rectangle([dx0 - 6, dy0 - 6, dx1 + 6, dy1], fill=(120, 110, 96))
                    da.rectangle([dx0, dy0, dx1, dy1], fill=(112, 70, 38))
                    dh.rectangle([dx0, dy0, dx1, dy1], fill=115)
                    da.ellipse([dx1 - 16, (dy0 + dy1) // 2 - 4, dx1 - 8, (dy0 + dy1) // 2 + 4], fill=(212, 174, 86))
                    continue
                # Shutters
                sh_w = int(ww * 0.32)
                da.rectangle([wx - sh_w - 3, wy, wx - 3, wy + wh], fill=timber_col)
                da.rectangle([wx + ww + 3, wy, wx + ww + sh_w + 3, wy + wh], fill=timber_col)
                dh.rectangle([wx - sh_w - 3, wy, wx - 3, wy + wh], fill=225)
                dh.rectangle([wx + ww + 3, wy, wx + ww + sh_w + 3, wy + wh], fill=225)
                # Window frame + warm lit glass
                da.rectangle([wx - 3, wy - 3, wx + ww + 3, wy + wh + 3], fill=(92, 68, 46))
                lit = rng.random() < 0.78
                pane_col = (246, 204, 134) if lit else (56, 74, 92)
                da.rectangle([wx, wy, wx + ww, wy + wh], fill=pane_col)
                if lit:
                    de.rectangle([wx + 2, wy + 2, wx + ww - 2, wy + wh - 2], fill=(242, 190, 112))
                dh.rectangle([wx, wy, wx + ww, wy + wh], fill=85)
                # Window cross muntins
                da.line([(wx + ww // 2, wy), (wx + ww // 2, wy + wh)], fill=(86, 62, 40), width=max(2, S // 180))
                da.line([(wx, wy + wh // 2), (wx + ww, wy + wh // 2)], fill=(86, 62, 40), width=max(2, S // 180))
                de.line([(wx + ww // 2, wy), (wx + ww // 2, wy + wh)], fill=(0, 0, 0), width=max(2, S // 180))
                de.line([(wx, wy + wh // 2), (wx + ww, wy + wh // 2)], fill=(0, 0, 0), width=max(2, S // 180))
                # Stone window sill
                da.rectangle([wx - 6, wy + wh + 2, wx + ww + 6, wy + wh + 10], fill=(178, 168, 152))
                dh.rectangle([wx - 6, wy + wh + 2, wx + ww + 6, wy + wh + 10], fill=242)

    a_arr = np.asarray(albedo, dtype=np.float32) + (n_fine[..., None] - 0.5) * 14.0
    albedo = Image.fromarray(np.clip(a_arr, 0, 255).astype(np.uint8), mode="RGB")
    h_arr = np.asarray(height_img.filter(ImageFilter.GaussianBlur(radius=1.0)), dtype=np.float32) / 255.0
    normal = height_to_normal_img(h_arr, strength=2.6)
    return albedo, normal, emissive


# ---------------------------------------------------------------------------
# MODE 5: Clean Cel-Shaded 2D / Cartoon Game Sprites (Transparent RGBA)
# ---------------------------------------------------------------------------
def paint_cartoon_sprite(subject: str, size: int, primary_hex: str | None, accent_hex: str | None) -> Image.Image:
    S = max(128, min(1024, int(size)))
    SS = S * 2  # 2x supersampled anti-aliasing
    img = Image.new("RGBA", (SS, SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(img, "RGBA")
    ink = (36, 30, 28, 255)
    lw = max(4, SS // 95)

    p_col = hex_to_rgb(primary_hex or "#3b7fa8")
    p_dark = lerp_rgb(p_col, (20, 24, 32), 0.36)
    p_hi = lerp_rgb(p_col, (255, 250, 238), 0.32)
    a_col = hex_to_rgb(accent_hex or "#d99848")

    # Grounded contact shadow ellipse
    d.ellipse([SS * 0.24, SS * 0.85, SS * 0.76, SS * 0.94], fill=(20, 24, 30, 72))

    if subject in ("character_hero", "character_npc"):
        skin = (242, 206, 174, 255)
        skin_sh = (218, 176, 142, 255)
        hair = (74, 50, 34, 255) if subject == "character_hero" else (112, 76, 48, 255)
        # Boots
        for bx in (0.37, 0.55):
            d.rounded_rectangle([SS * bx, SS * 0.74, SS * (bx + 0.11), SS * 0.89], radius=SS * 0.03, fill=(84, 54, 34, 255), outline=ink, width=lw)
        # Tunic / Torso (proper 1:2.2 stylized hero proportion)
        d.rounded_rectangle([SS * 0.31, SS * 0.44, SS * 0.69, SS * 0.77], radius=SS * 0.08, fill=p_col + (255,), outline=ink, width=lw)
        # Cel-shade right torso shadow
        d.pieslice([SS * 0.31, SS * 0.44, SS * 0.69, SS * 0.77], start=-40, end=110, fill=p_dark + (90,))
        # Belt & buckle
        d.rectangle([SS * 0.32, SS * 0.64, SS * 0.68, SS * 0.70], fill=(82, 52, 30, 255), outline=ink, width=max(2, lw // 2))
        d.rounded_rectangle([SS * 0.46, SS * 0.63, SS * 0.54, SS * 0.71], radius=4, fill=a_col + (255,), outline=ink, width=max(2, lw // 2))
        # Scarf / collar accent
        d.rounded_rectangle([SS * 0.35, SS * 0.42, SS * 0.65, SS * 0.50], radius=SS * 0.03, fill=a_col + (255,), outline=ink, width=lw)
        # Arms
        for ax in (0.22, 0.68):
            d.rounded_rectangle([SS * ax, SS * 0.48, SS * (ax + 0.10), SS * 0.68], radius=SS * 0.04, fill=p_hi + (255,), outline=ink, width=lw)
            d.ellipse([SS * ax, SS * 0.64, SS * (ax + 0.09), SS * 0.73], fill=skin, outline=ink, width=lw)
        # Head
        d.ellipse([SS * 0.32, SS * 0.14, SS * 0.68, SS * 0.46], fill=skin, outline=ink, width=lw)
        d.arc([SS * 0.34, SS * 0.16, SS * 0.66, SS * 0.44], start=20, end=130, fill=skin_sh, width=lw * 2)
        # Hair crown
        d.pieslice([SS * 0.30, SS * 0.10, SS * 0.70, SS * 0.38], start=185, end=355, fill=hair, outline=ink, width=lw)
        # Expressive eyes + catchlights + smile
        for ex in (0.41, 0.55):
            d.ellipse([SS * ex, SS * 0.28, SS * (ex + 0.045), SS * 0.34], fill=ink)
            d.ellipse([SS * (ex + 0.008), SS * 0.288, SS * (ex + 0.024), SS * 0.305], fill=(255, 255, 255, 255))
        d.arc([SS * 0.44, SS * 0.35, SS * 0.56, SS * 0.41], start=15, end=165, fill=ink, width=max(3, lw - 1))

    elif subject == "tree_stylized":
        # Natural tapered trunk + layered 3-tone leafy canopy
        d.polygon([(SS * 0.45, SS * 0.88), (SS * 0.55, SS * 0.88), (SS * 0.53, SS * 0.52), (SS * 0.47, SS * 0.52)], fill=(122, 82, 48, 255), outline=ink, width=lw)
        leaf_dark = (46, 102, 44, 255)
        leaf_mid = (72, 144, 58, 255)
        leaf_hi = (116, 182, 78, 255)
        for cx, cy, r, col in [
            (0.36, 0.50, 0.17, leaf_dark), (0.64, 0.50, 0.17, leaf_dark), (0.50, 0.46, 0.22, leaf_mid),
            (0.42, 0.32, 0.17, leaf_mid), (0.58, 0.34, 0.16, leaf_mid), (0.48, 0.26, 0.15, leaf_hi),
        ]:
            d.ellipse([SS * (cx - r), SS * (cy - r), SS * (cx + r), SS * (cy + r)], fill=col, outline=ink, width=lw)

    elif subject == "house_cartoon":
        # Charming Verdant-Haven rural cottage
        d.rectangle([SS * 0.22, SS * 0.46, SS * 0.78, SS * 0.87], fill=(238, 224, 198, 255), outline=ink, width=lw)
        d.rectangle([SS * 0.22, SS * 0.78, SS * 0.78, SS * 0.87], fill=(154, 146, 134, 255), outline=ink, width=lw)
        # Chimney
        d.rectangle([SS * 0.64, SS * 0.18, SS * 0.73, SS * 0.44], fill=(168, 92, 66, 255), outline=ink, width=lw)
        # Pitched terracotta roof
        d.polygon([(SS * 0.14, SS * 0.48), (SS * 0.50, SS * 0.18), (SS * 0.86, SS * 0.48)], fill=(184, 88, 56, 255), outline=ink, width=lw)
        # Door & warm glowing windows
        d.rounded_rectangle([SS * 0.43, SS * 0.61, SS * 0.57, SS * 0.87], radius=SS * 0.03, fill=(122, 76, 42, 255), outline=ink, width=lw)
        for wx in (0.27, 0.62):
            d.rectangle([SS * wx, SS * 0.55, SS * (wx + 0.11), SS * 0.68], fill=(246, 214, 142, 255), outline=ink, width=lw)
            d.line([(SS * (wx + 0.055), SS * 0.55), (SS * (wx + 0.055), SS * 0.68)], fill=ink, width=max(2, lw // 2))
            d.line([(SS * wx, SS * 0.615), (SS * (wx + 0.11), SS * 0.615)], fill=ink, width=max(2, lw // 2))

    elif subject in ("vehicle_side", "vehicle_topdown"):
        if subject == "vehicle_side":
            d.rounded_rectangle([SS * 0.14, SS * 0.52, SS * 0.86, SS * 0.76], radius=SS * 0.06, fill=p_col + (255,), outline=ink, width=lw)
            d.polygon([(SS * 0.28, SS * 0.52), (SS * 0.39, SS * 0.34), (SS * 0.67, SS * 0.34), (SS * 0.76, SS * 0.52)], fill=p_hi + (255,), outline=ink, width=lw)
            d.polygon([(SS * 0.32, SS * 0.50), (SS * 0.41, SS * 0.37), (SS * 0.64, SS * 0.37), (SS * 0.72, SS * 0.50)], fill=(156, 206, 224, 255), outline=ink, width=max(3, lw - 1))
            for wx in (0.28, 0.72):
                d.ellipse([SS * (wx - 0.10), SS * 0.65, SS * (wx + 0.10), SS * 0.85], fill=(42, 46, 52, 255), outline=ink, width=lw)
                d.ellipse([SS * (wx - 0.05), SS * 0.70, SS * (wx + 0.05), SS * 0.80], fill=(198, 204, 212, 255), outline=ink, width=max(2, lw // 2))
        else:
            d.rounded_rectangle([SS * 0.30, SS * 0.12, SS * 0.70, SS * 0.88], radius=SS * 0.10, fill=p_col + (255,), outline=ink, width=lw)
            d.rounded_rectangle([SS * 0.35, SS * 0.30, SS * 0.65, SS * 0.68], radius=SS * 0.06, fill=(142, 192, 214, 255), outline=ink, width=lw)
            d.rounded_rectangle([SS * 0.38, SS * 0.40, SS * 0.62, SS * 0.60], radius=SS * 0.04, fill=p_hi + (255,), outline=ink, width=max(2, lw // 2))
            for hx in (0.34, 0.58):
                d.ellipse([SS * hx, SS * 0.14, SS * (hx + 0.08), SS * 0.20], fill=(255, 240, 186, 255), outline=ink, width=max(2, lw // 2))
    else:  # ui_badge
        d.polygon([
            (SS * 0.50, SS * 0.10), (SS * 0.84, SS * 0.26), (SS * 0.80, SS * 0.68),
            (SS * 0.50, SS * 0.88), (SS * 0.20, SS * 0.68), (SS * 0.16, SS * 0.26),
        ], fill=p_col + (255,), outline=a_col + (255,), width=lw * 3)
        d.ellipse([SS * 0.34, SS * 0.32, SS * 0.66, SS * 0.64], fill=a_col + (255,), outline=ink, width=lw)

    return img.resize((S, S), Image.Resampling.LANCZOS)


# ---------------------------------------------------------------------------
# MODE 6: Custom Layered Declarative Canvas Spec (2x Supersampled)
# ---------------------------------------------------------------------------
def paint_custom_canvas(spec: Dict[str, Any], width: int, height: int) -> Image.Image:
    W = max(64, min(2048, int(spec.get("width", width))))
    H = max(64, min(2048, int(spec.get("height", height))))
    SW, SH = W * 2, H * 2
    bg = spec.get("bg_color", "transparent")
    if bg == "transparent":
        img = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    else:
        img = Image.new("RGBA", (SW, SH), hex_to_rgba(str(bg), 255))
    d = ImageDraw.Draw(img, "RGBA")

    def sx(v: float) -> float:
        return v * SW if 0.0 <= abs(v) <= 1.0 else v * 2.0

    def sy(v: float) -> float:
        return v * SH if 0.0 <= abs(v) <= 1.0 else v * 2.0

    for layer in spec.get("layers", []):
        if not isinstance(layer, dict):
            continue
        kind = str(layer.get("type", "")).lower()
        alpha = int(layer.get("alpha", 255))
        fill = hex_to_rgba(str(layer.get("fill", "#6688aa")), alpha) if layer.get("fill") else None
        stroke = hex_to_rgba(str(layer.get("stroke", "#222222")), alpha) if layer.get("stroke") else None
        sw = max(1, int(float(layer.get("stroke_width", 2)) * 2))

        if kind == "sky_gradient":
            c_top = hex_to_rgb(str(layer.get("top", "#2a7fc4")))
            c_bot = hex_to_rgb(str(layer.get("bottom", "#bce6f2")))
            y0 = int(sy(float(layer.get("y0", 0.0))))
            y1 = int(sy(float(layer.get("y1", 1.0))))
            for y in range(max(0, y0), min(SH, y1)):
                t = (y - y0) / max(1, y1 - y0)
                d.line([(0, y), (SW, y)], fill=lerp_rgb(c_top, c_bot, t) + (alpha,))
        elif kind == "rounded_rect":
            box = [sx(float(layer.get("x", 0.1))), sy(float(layer.get("y", 0.1))),
                   sx(float(layer.get("x", 0.1)) + float(layer.get("w", 0.3))),
                   sy(float(layer.get("y", 0.1)) + float(layer.get("h", 0.3)))]
            rad = int(float(layer.get("radius", 8)) * 2)
            d.rounded_rectangle(box, radius=rad, fill=fill, outline=stroke, width=sw)
        elif kind == "ellipse":
            box = [sx(float(layer.get("x", 0.2))), sy(float(layer.get("y", 0.2))),
                   sx(float(layer.get("x", 0.2)) + float(layer.get("w", 0.2))),
                   sy(float(layer.get("y", 0.2)) + float(layer.get("h", 0.2)))]
            d.ellipse(box, fill=fill, outline=stroke, width=sw)
        elif kind == "polygon":
            pts = [(sx(float(p[0])), sy(float(p[1]))) for p in layer.get("points", []) if len(p) >= 2]
            if len(pts) >= 3:
                d.polygon(pts, fill=fill, outline=stroke, width=sw)
        elif kind == "line":
            pts = [(sx(float(p[0])), sy(float(p[1]))) for p in layer.get("points", []) if len(p) >= 2]
            if len(pts) >= 2:
                d.line(pts, fill=stroke or fill, width=sw)
        elif kind == "mountain_range":
            base_y = float(layer.get("base_y", 0.68))
            amp = float(layer.get("amp", 0.22))
            freq = float(layer.get("freq", 1.8))
            ph = float(layer.get("seed", 7))
            pts = [(0.0, float(SH))]
            for x in np.linspace(0, SW, 120):
                u = x / SW
                h_v = abs(math.sin(u * math.tau * freq + ph)) * 0.65 + abs(math.sin(u * math.tau * freq * 2.3 + ph * 1.7)) * 0.35
                pts.append((float(x), float(SH * base_y - h_v * SH * amp)))
            pts.append((float(SW), float(SH)))
            d.polygon(pts, fill=fill or (92, 118, 138, 255))

    return img.resize((W, H), Image.Resampling.LANCZOS)


# ---------------------------------------------------------------------------
# CLI Entrypoint
# ---------------------------------------------------------------------------
def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"ok": False, "error": "missing payload path"}))
        return 2
    with open(sys.argv[1], "r", encoding="utf-8") as fh:
        req = json.load(fh)

    mode = str(req.get("mode", "")).strip().lower()
    out_path = str(req.get("out", "")).strip()
    if not out_path:
        print(json.dumps({"ok": False, "error": "missing out path"}))
        return 2

    size = int(req.get("size", 512))
    width = int(req.get("width", size))
    height = int(req.get("height", size))
    seed = int(req.get("seed", 1337))
    style = str(req.get("style", req.get("preset", ""))).strip().lower()
    files: Dict[str, str] = {}

    if mode == "pbr_nature_surface":
        col, nrm, rgh = paint_pbr_surface(style or "cobblestone", size, seed, req.get("tint_hex"))
        n_path = stem_suffix(out_path, "normal")
        r_path = stem_suffix(out_path, "roughness")
        save_png(col, out_path)
        save_png(nrm, n_path)
        save_png(rgh, r_path)
        files = {"albedo": out_path, "normal": n_path, "roughness": r_path}
        qa = compute_image_qa(col)
    elif mode == "water_pack":
        alb, nrm, foam = paint_water_pack(style or "alpine_lake", size, seed)
        n_path = stem_suffix(out_path, "normal")
        f_path = stem_suffix(out_path, "foam")
        save_png(alb, out_path)
        save_png(nrm, n_path)
        save_png(foam, f_path)
        files = {"albedo": out_path, "normal": n_path, "foam": f_path}
        qa = compute_image_qa(alb)
    elif mode == "landscape_scene":
        img = paint_landscape_scene(style or "alpine_valley", width, height, seed)
        save_png(img, out_path)
        files = {"image": out_path}
        qa = compute_image_qa(img)
    elif mode == "building_facade":
        alb, nrm, emi = paint_building_facade(style or "rural_cottage", size, seed)
        n_path = stem_suffix(out_path, "normal")
        e_path = stem_suffix(out_path, "emissive")
        save_png(alb, out_path)
        save_png(nrm, n_path)
        save_png(emi, e_path)
        files = {"albedo": out_path, "normal": n_path, "emissive": e_path}
        qa = compute_image_qa(alb)
    elif mode == "cartoon_sprite":
        img = paint_cartoon_sprite(style or "character_hero", size, req.get("primary_hex"), req.get("accent_hex"))
        save_png(img, out_path)
        files = {"sprite": out_path}
        qa = compute_image_qa(img)
    elif mode == "custom_canvas":
        spec = req.get("canvas_spec") or {}
        img = paint_custom_canvas(spec, width, height)
        save_png(img, out_path)
        files = {"image": out_path}
        qa = compute_image_qa(img)
    else:
        print(json.dumps({"ok": False, "error": f"unknown mode: {mode}"}))
        return 2

    print(json.dumps({
        "ok": True,
        "mode": mode,
        "style": style,
        "files": files,
        "qa": qa,
        "recommended_material_settings": (
            {"roughness": 1.0, "roughnessMap": "roughness", "envMapIntensity": 0.30, "metalness": 0.0}
            if mode == "pbr_nature_surface" else
            {"roughness": 0.14, "clearcoat": 0.85, "envMapIntensity": 0.65}
            if mode == "water_pack" else
            {"emissive": "#ffffff", "emissiveMap": "emissive", "emissiveIntensity": 0.85, "roughness": 0.82, "envMapIntensity": 0.32}
            if mode == "building_facade" else
            {"transparent": True, "alphaTest": 0.05}
        ),
    }))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
