#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""analyze.py — offline render-QA metrics for Blender / three.js / Godot renders.

Pure local computation (Pillow + numpy only, no network, no ML). It answers
objective questions about a rendered image: is the lighting flat? are shadows
crushed or highlights blown? is the palette drifting between two iterations?
does a texture visibly repeat? is there banding in smooth gradients?

Usage (JSON on stdout only; failures are JSON too, exit code 2):

    python analyze.py analyze <image> [<image> ...] [--k 6] [--max-side 1280] [--compact]
    python analyze.py compare <a> <b>             [--k 6] [--max-side 1280] [--compact]
    python analyze.py palette <image>             [--k 6] [--max-side 1280] [--compact]
    python analyze.py selftest                    [--compact]
    python analyze.py --help | --version

Metric conventions (all documented in tools-suite/vision/README.md):
  * brightness / contrast / gradients are 0-255 sRGB luma (Rec.709 weights).
  * *_pct values are percentages of analysed pixels.
  * risk values are heuristic 0-1 scores with level none|low|medium|high.
  * analysis runs on a downscaled copy (<= --max-side); sharpness is therefore
    comparable between images of the same size, not across different sizes.
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import sys
import traceback
import warnings
from datetime import datetime, timezone

VERSION = "1.0.0"
SCRIPT_REL = "tools-suite/vision/analyze.py"

DEFAULT_K = 6
MIN_K = 2
MAX_K = 16
DEFAULT_MAX_SIDE = 1280
MIN_MAX_SIDE = 64
MAX_MAX_SIDE = 4096
MAX_IMAGE_PIXELS = 256_000_000
MAX_PALETTE_SAMPLES = 60_000
FFT_MAX_SIDE = 512
SALIENCY_MAX_SIDE = 256
PALETTE_SEED = 12345

# Thresholds are exposed in the JSON so a downstream agent can reason about them.
CLIP_DARK = 2.0
CLIP_BRIGHT = 253.0
NEAR_DARK = 16.0
NEAR_BRIGHT = 240.0

# Tiling (texture repetition) thresholds — calibrated by `selftest`.
TILING_MIN_PERIOD_PX = 24.0
TILING_PEAK_DB_LOW = 14.0
TILING_PEAK_DB_RANGE = 14.0

# Banding thresholds.
SMOOTH_STD = 2.0
BANDING_PLATEAU_MIN = 2.0
BANDING_PLATEAU_RANGE = 10.0
BANDING_MAX_STEP = 8.0

SEVERITY_PENALTY = {"high": 20, "warn": 10, "info": 2}
GRADE_AR = {"excellent": "ممتاز", "good": "جيد", "fair": "مقبول", "poor": "ضعيف"}
GRID_CELLS = [
    "top-left", "top-center", "top-right",
    "middle-left", "center", "middle-right",
    "bottom-left", "bottom-center", "bottom-right",
]

# Pillow / numpy are loaded lazily so a missing dependency is reported as JSON.
np = None  # type: ignore[assignment]
_pil = None  # type: ignore[assignment]
ImageOps = None  # type: ignore[assignment]
_PILLOW_VERSION = None  # type: ignore[assignment]

try:
    sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[attr-defined]
except Exception:  # pragma: no cover - very old python or redirected stream
    pass


# --------------------------------------------------------------------------- #
# Output helpers
# --------------------------------------------------------------------------- #
class Fatal(Exception):
    """An expected failure that must be reported as JSON, not a traceback."""

    def __init__(self, code: str, ar: str, en: str, detail=None):
        super().__init__(en)
        self.code = code
        self.ar = ar
        self.en = en
        self.detail = detail


def _now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _san(value):
    """Convert numpy scalars/arrays to plain JSON-safe Python values."""
    if value is None or isinstance(value, (bool, str)):
        return value
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    if isinstance(value, dict):
        return {str(k): _san(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_san(v) for v in value]
    if np is not None and isinstance(value, np.generic):
        return _san(value.item())
    if np is not None and isinstance(value, np.ndarray):
        return _san(value.tolist())
    return value


def _write(payload, compact: bool) -> None:
    data = _san(payload)
    if compact:
        text = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    else:
        text = json.dumps(data, ensure_ascii=False, allow_nan=False, indent=2)
    sys.stdout.write(text + "\n")
    sys.stdout.flush()


def _error_payload(err: Fatal) -> dict:
    error = {"code": err.code, "ar": err.ar, "en": err.en}
    if err.detail:
        error["detail"] = str(err.detail)[:2000]
    return {
        "ok": False,
        "script": SCRIPT_REL,
        "version": VERSION,
        "generated_at": _now(),
        "error": error,
    }


# --------------------------------------------------------------------------- #
# Small numeric helpers
# --------------------------------------------------------------------------- #
def _f(x, digits: int = 2):
    """Round a number for stable JSON, keeping None for non-finite values."""
    if x is None:
        return None
    value = float(x)
    if not math.isfinite(value):
        return None
    return round(value, digits)


def _pct(count, total) -> float:
    total = float(total)
    return round(100.0 * float(count) / total, 2) if total else 0.0


def _clip(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, float(x)))


def _level(risk: float) -> str:
    if risk >= 0.75:
        return "high"
    if risk >= 0.50:
        return "medium"
    if risk >= 0.25:
        return "low"
    return "none"


def _box_mean(a, radius: int):
    """Mean over a (2r+1)x(2r+1) window using an integral image (edge padding)."""
    radius = int(radius)
    if radius <= 0:
        return np.asarray(a, dtype=np.float32)
    k = 2 * radius + 1
    padded = np.pad(np.asarray(a, dtype=np.float32), radius, mode="edge")
    integral = padded.cumsum(axis=0).cumsum(axis=1)
    integral = np.pad(integral, ((1, 0), (1, 0)), mode="constant")
    total = (
        integral[k:, k:]
        - integral[:-k, k:]
        - integral[k:, :-k]
        + integral[:-k, :-k]
    )
    return total / float(k * k)


def _local_std(a, radius: int):
    mean = _box_mean(a, radius)
    mean_sq = _box_mean(np.asarray(a, dtype=np.float32) ** 2, radius)
    return np.sqrt(np.clip(mean_sq - mean * mean, 0.0, None))


def _gauss_blur(a, sigma: float):
    """Cheap Gaussian approximation: three box passes (separable, edge padded)."""
    radius = max(1, int(round(float(sigma) * 1.5)))
    out = np.asarray(a, dtype=np.float32)
    for _ in range(3):
        out = _box_mean(out, radius)
    return out


def _sha256_file(path: str) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _percentile(values, q: float) -> float:
    return float(np.percentile(values, q))


# --------------------------------------------------------------------------- #
# Dependency loading
# --------------------------------------------------------------------------- #
def _load_deps() -> None:
    global np, _pil, ImageOps, _PILLOW_VERSION
    try:
        import numpy as numpy_module
        from PIL import Image as image_module
        from PIL import ImageOps as image_ops_module
        from PIL import __version__ as pillow_version
    except Exception as exc:  # ImportError, but a broken install raises more
        message = (
            "تعذّر تحميل Pillow أو numpy في مفسّر بايثون المستخدم، لذا لا يمكن "
            "تحليل الصور. ثبّتهما بالأمر: python -m pip install --upgrade pillow numpy "
            "ثم أعد المحاولة. المفسّر الحالي: " + sys.executable
        )
        message_en = (
            "Pillow or numpy is missing for this Python interpreter, so image QA cannot run. "
            "Install them with: python -m pip install --upgrade pillow numpy, then retry. "
            "Current interpreter: " + sys.executable
        )
        raise Fatal("MISSING_DEPS", message, message_en, detail=f"{type(exc).__name__}: {exc}")
    np = numpy_module
    _pil = image_module
    ImageOps = image_ops_module
    _PILLOW_VERSION = str(pillow_version)
    _pil.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS
    warnings.simplefilter("ignore")


def _engine() -> dict:
    return {
        "python": sys.version.split()[0],
        "pillow": _PILLOW_VERSION,
        "numpy": getattr(np, "__version__", None),
    }


# --------------------------------------------------------------------------- #
# Image loading
# --------------------------------------------------------------------------- #
def _load_image(raw_path: str):
    path = os.path.abspath(os.path.expanduser(str(raw_path).strip().strip('"')))
    if not os.path.isfile(path):
        raise Fatal(
            "FILE_NOT_FOUND",
            f"الصورة غير موجودة: {path} — تحقّق من المسار (مطلق أو نسبي لمجلد العمل).",
            f"Image not found: {path} — check the path (absolute or relative to the working directory).",
            detail=path,
        )
    byte_size = os.path.getsize(path)
    try:
        image = _pil.open(path)
        image.load()
    except Exception as exc:
        raise Fatal(
            "IMAGE_OPEN_FAILED",
            f"تعذّر فتح الصورة (ملف تالف أو صيغة غير مدعومة): {path}",
            f"Could not open the image (corrupt file or unsupported format): {path}",
            detail=f"{type(exc).__name__}: {exc}",
        )
    source_mode = image.mode
    image_format = image.format or ""
    try:
        frame_count = int(getattr(image, "n_frames", 1))
    except Exception:
        frame_count = 1
    try:
        image = ImageOps.exif_transpose(image)
    except Exception:
        pass
    meta = {
        "path": path,
        "name": os.path.basename(path),
        "bytes": byte_size,
        "format": image_format,
        "source_mode": source_mode,
        "frames": frame_count,
        "sha256": _sha256_file(path),
    }
    return image, meta


def _image_to_rgb(image):
    """Flatten any input mode to RGB over mid-gray (keeps transparent renders visible)."""
    rgba = image.convert("RGBA")
    width, height = rgba.size
    background = _pil.new("RGB", (width, height), (128, 128, 128))
    background.paste(rgba, mask=rgba.getchannel("A"))
    alpha = np.asarray(rgba.getchannel("A"), dtype=np.uint8)
    return background, alpha, rgba


def _resize_max(image, max_side: int):
    width, height = image.size
    scale = min(1.0, float(max_side) / float(max(width, height)))
    target = (max(1, int(round(width * scale))), max(1, int(round(height * scale))))
    if target == (width, height):
        return image, 1.0
    return image.resize(target, _pil.LANCZOS), scale


# --------------------------------------------------------------------------- #
# HSV / hue helpers
# --------------------------------------------------------------------------- #
def _hsv_arrays(rgb):
    r = rgb[..., 0]
    g = rgb[..., 1]
    b = rgb[..., 2]
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    delta = mx - mn
    denominator = np.where(mx > 1e-6, mx, 1.0)
    saturation = (delta / denominator).astype(np.float32)
    colored = delta > 1e-6
    safe_delta = np.where(colored, delta, 1.0)
    hue_r = np.mod((g - b) / safe_delta, 6.0)
    hue_g = (b - r) / safe_delta + 2.0
    hue_b = (r - g) / safe_delta + 4.0
    hue = np.where(mx == r, hue_r, np.where(mx == g, hue_g, hue_b)) * 60.0
    hue = np.where(colored, hue, 0.0).astype(np.float32)
    return hue, saturation, mx, delta


# --------------------------------------------------------------------------- #
# Per-metric blocks
# --------------------------------------------------------------------------- #
def _brightness_stats(luma):
    p05, p50, p95 = (float(v) for v in np.percentile(luma, [5, 50, 95]))
    return {
        "mean": _f(float(luma.mean())),
        "p05": _f(p05),
        "p50": _f(p50),
        "p95": _f(p95),
        "std": _f(float(luma.std())),
        "scale": "0-255 sRGB luma (Rec.709: 0.2126R+0.7152G+0.0722B)",
    }


def _clipping_stats(luma):
    total = float(luma.size)
    dark = _pct(float((luma <= CLIP_DARK).sum()), total)
    bright = _pct(float((luma >= CLIP_BRIGHT).sum()), total)
    return {
        "dark_pct": dark,
        "bright_pct": bright,
        "total_pct": round(dark + bright, 2),
        "near_dark_pct": _pct(float((luma <= NEAR_DARK).sum()), total),
        "near_bright_pct": _pct(float((luma >= NEAR_BRIGHT).sum()), total),
        "thresholds": {
            "dark_le": CLIP_DARK,
            "bright_ge": CLIP_BRIGHT,
            "near_dark_le": NEAR_DARK,
            "near_bright_ge": NEAR_BRIGHT,
        },
    }


def _saturation_stats(saturation):
    total = float(saturation.size)
    return {
        "mean": _f(float(saturation.mean())),
        "p95": _f(_percentile(saturation, 95)),
        "gray_pct": _pct(float((saturation < 0.05).sum()), total),
    }


def _color_balance(rgb, hue, saturation):
    total = float(rgb.shape[0] * rgb.shape[1])
    colored = saturation >= 0.08
    warm = colored & ((hue < 75.0) | (hue >= 330.0))
    green = colored & (hue >= 75.0) & (hue < 170.0)
    blue = colored & (hue >= 170.0) & (hue < 330.0)
    warm_pct = _pct(float(warm.sum()), total)
    green_pct = _pct(float(green.sum()), total)
    blue_pct = _pct(float(blue.sum()), total)
    neutral_pct = round(max(0.0, 100.0 - warm_pct - green_pct - blue_pct), 2)
    mean_rgb = [float(rgb[..., channel].mean()) for channel in range(3)]
    channel_total = sum(mean_rgb) or 1.0
    share = [100.0 * value / channel_total for value in mean_rgb]
    deviation = [value - 100.0 / 3.0 for value in share]
    dominant = int(np.argmax(deviation))
    strength = _clip(max(deviation) / 10.0)
    cast = ["warm", "green", "blue"][dominant] if strength >= 0.15 else "neutral"
    return {
        "warm_pct": warm_pct,
        "green_pct": green_pct,
        "blue_pct": blue_pct,
        "neutral_pct": neutral_pct,
        "colored_pct": _pct(float(colored.sum()), total),
        "mean_rgb": [_f(value) for value in mean_rgb],
        "channel_share_pct": {
            "r": _f(share[0]),
            "g": _f(share[1]),
            "b": _f(share[2]),
        },
        "warmth_index": _f((mean_rgb[0] - mean_rgb[2]) / 255.0, 3),
        "greenness_index": _f((mean_rgb[1] - (mean_rgb[0] + mean_rgb[2]) / 2.0) / 255.0, 3),
        "cast": cast,
        "cast_strength": _f(strength, 3),
    }


def _edge_stats(luma):
    height, width = luma.shape
    dx = np.abs(np.diff(luma, axis=1))
    dy = np.abs(np.diff(luma, axis=0))
    dx_mean = float(dx.mean()) if dx.size else 0.0
    dy_mean = float(dy.mean()) if dy.size else 0.0
    if height >= 3 and width >= 3:
        grad_y, grad_x = np.gradient(luma.astype(np.float32))
        gradient = np.hypot(grad_x, grad_y)
        interior = luma[1:-1, 1:-1]
        laplacian = (
            4.0 * interior
            - luma[:-2, 1:-1]
            - luma[2:, 1:-1]
            - luma[1:-1, :-2]
            - luma[1:-1, 2:]
        )
        laplacian_var = float(laplacian.var())
        grad_mean = float(gradient.mean())
        grad_p95 = _percentile(gradient, 95)
        edge_density = _pct(float((gradient > 16.0).sum()), float(gradient.size))
    else:  # degenerate 1-2 px images: no interior gradient is defined
        laplacian_var = 0.0
        grad_mean = 0.0
        grad_p95 = 0.0
        edge_density = 0.0
    edges = {
        "dx_mean_abs": _f(dx_mean),
        "dy_mean_abs": _f(dy_mean),
        "grad_mean": _f(grad_mean),
        "grad_p95": _f(grad_p95),
        "edge_density_pct": edge_density,
    }
    sharpness = {
        "laplacian_var": _f(laplacian_var),
        "normalized": _f(_clip(math.log10(1.0 + laplacian_var) / 3.0), 4),
        "method": "variance of 4-neighbour Laplacian on analysis-scale luma",
    }
    return edges, sharpness


def _detail_stats(luma):
    local_std = _local_std(luma, 3)
    return {
        "detail_density_pct": _pct(float((local_std > 6.0).sum()), float(local_std.size)),
        "local_std_mean": _f(float(local_std.mean())),
        "threshold": 6.0,
    }


def _content_stats(rgb, alpha_small, analysis_size, source_size, alpha_pct):
    width, height = source_size
    a_width, a_height = analysis_size
    border = max(2, int(round(0.012 * min(a_width, a_height))))
    ring = np.concatenate(
        [
            rgb[:border, :, :].reshape(-1, 3),
            rgb[-border:, :, :].reshape(-1, 3),
            rgb[:, :border, :].reshape(-1, 3),
            rgb[:, -border:, :].reshape(-1, 3),
        ],
        axis=0,
    )
    background_color = np.median(ring, axis=0).astype(np.float32)
    ring_distance = np.abs(ring - background_color).max(axis=1)
    uniform = bool(_percentile(ring_distance, 95) < 12.0)
    if alpha_small is not None and alpha_pct < 99.5:
        method = "alpha"
        mask = alpha_small > 8
        reliable = True
    else:
        method = "border_color"
        mask = np.abs(rgb - background_color).max(axis=2) > 18.0
        reliable = uniform
    columns = np.flatnonzero(mask.any(axis=0))
    rows = np.flatnonzero(mask.any(axis=1))
    bbox = None
    margins = {"left": 100.0, "top": 100.0, "right": 100.0, "bottom": 100.0}
    content_area_pct = 0.0
    balanced = False
    if columns.size and rows.size:
        x0, x1 = int(columns[0]), int(columns[-1])
        y0, y1 = int(rows[0]), int(rows[-1])
        scale_x = width / float(a_width)
        scale_y = height / float(a_height)
        left_px = x0 * scale_x
        right_px = (a_width - 1 - x1) * scale_x
        top_px = y0 * scale_y
        bottom_px = (a_height - 1 - y1) * scale_y
        box_width = (x1 - x0 + 1) * scale_x
        box_height = (y1 - y0 + 1) * scale_y
        margins = {
            "left": _f(left_px / width * 100.0),
            "top": _f(top_px / height * 100.0),
            "right": _f(right_px / width * 100.0),
            "bottom": _f(bottom_px / height * 100.0),
        }
        bbox = {
            "x": _f(x0 * scale_x),
            "y": _f(y0 * scale_y),
            "w": _f(box_width),
            "h": _f(box_height),
        }
        content_area_pct = _f(box_width * box_height / (width * height) * 100.0)
        balanced = (
            abs(margins["left"] - margins["right"]) <= 2.0
            and abs(margins["top"] - margins["bottom"]) <= 2.0
        )
    return {
        "method": method,
        "reliable": bool(reliable),
        "bbox_px": bbox,
        "margins_pct": margins,
        "content_area_pct": content_area_pct,
        "balanced": bool(balanced),
        "background": {
            "uniform": uniform,
            "color_rgb": [int(round(float(v))) for v in background_color],
            "border_color_std": _f(float(np.std(ring, axis=0).mean())),
            "coverage_pct": _f(100.0 - content_area_pct) if bbox else 100.0,
        },
        "alpha_pct": alpha_pct,
    }


def _tiling_stats(luma, source_size, analysis_size):
    """FFT peak-to-median ratio: strong off-centre periodic peaks = repeating texture."""
    width, height = source_size
    a_width, a_height = analysis_size
    scale = min(1.0, FFT_MAX_SIDE / float(max(a_width, a_height)))
    f_width = max(16, int(round(a_width * scale)))
    f_height = max(16, int(round(a_height * scale)))
    gray_image = _pil.fromarray(np.clip(luma, 0, 255).astype(np.uint8), mode="L")
    if (f_width, f_height) != (a_width, a_height):
        gray_image = gray_image.resize((f_width, f_height), _pil.LANCZOS)
    gray = np.asarray(gray_image, dtype=np.float32)
    f_height, f_width = gray.shape
    centered = gray - float(gray.mean())
    window = np.outer(np.hanning(f_height), np.hanning(f_width)).astype(np.float32)
    spectrum = np.fft.fftshift(np.fft.fft2(centered * window))
    power = (spectrum.real ** 2 + spectrum.imag ** 2).astype(np.float64)
    total_power = float(power.sum()) or 1.0
    center_y, center_x = f_height // 2, f_width // 2
    yy = np.arange(f_height)[:, None] - center_y
    xx = np.arange(f_width)[None, :] - center_x
    radius = np.sqrt((yy.astype(np.float64) ** 2) + (xx.astype(np.float64) ** 2))
    radius0 = max(2, int(round(0.012 * min(f_height, f_width))))
    freq_x = np.broadcast_to(xx / float(f_width), (f_height, f_width))
    freq_y = np.broadcast_to(yy / float(f_height), (f_height, f_width))
    freq_mag = np.sqrt(freq_x ** 2 + freq_y ** 2)
    # A spatial period of T pixels in the source image is T * f_width / width
    # pixels in the FFT grid; ignore periods shorter than TILING_MIN_PERIOD_PX.
    ratio_x = width / float(f_width)
    ratio_y = height / float(f_height)
    period_x = np.where(np.abs(freq_x) > 1e-12, ratio_x / np.maximum(np.abs(freq_x), 1e-12), 1e9)
    period_y = np.where(np.abs(freq_y) > 1e-12, ratio_y / np.maximum(np.abs(freq_y), 1e-12), 1e9)
    period_min = np.minimum(period_x, period_y)
    mask = (radius >= radius0) & (freq_mag > 1e-6) & (period_min >= TILING_MIN_PERIOD_PX)
    high_frequency_pct = _f(100.0 * float(power[freq_mag >= 0.05].sum()) / total_power)
    result = {
        "risk": 0.0,
        "level": "none",
        "peak_to_median": None,
        "peak_to_median_db": None,
        "p999_to_median_db": None,
        "suspected_period_px": {"x": None, "y": None},
        "peak_angle_deg": None,
        "min_period_px": TILING_MIN_PERIOD_PX,
        "fft_size": [f_width, f_height],
        "hf_energy_pct": high_frequency_pct,
        "enough_data": False,
        "method": "Hann-windowed 2-D FFT peak-to-median ratio (off-centre peaks)",
    }
    if int(mask.sum()) < 100:
        return result
    values = power[mask]
    median = float(np.median(values))
    peak = float(values.max())
    p999 = float(np.percentile(values, 99.9))
    if median <= 1e-12:
        return result
    peak_db = 10.0 * math.log10(max(peak, 1e-12) / median)
    p999_db = 10.0 * math.log10(max(p999, 1e-12) / median)
    risk = _clip((peak_db - TILING_PEAK_DB_LOW) / TILING_PEAK_DB_RANGE)
    masked_index = int(np.argmax(np.where(mask, power, -1.0)))
    peak_row, peak_col = divmod(masked_index, f_width)
    peak_freq_x = float(freq_x[peak_row, peak_col])
    peak_freq_y = float(freq_y[peak_row, peak_col])
    suspected_x = abs(ratio_x / peak_freq_x) if abs(peak_freq_x) > 1e-6 else None
    suspected_y = abs(ratio_y / peak_freq_y) if abs(peak_freq_y) > 1e-6 else None
    if suspected_x is not None and suspected_x > 4.0 * max(width, height):
        suspected_x = None
    if suspected_y is not None and suspected_y > 4.0 * max(width, height):
        suspected_y = None
    angle = math.degrees(math.atan2(peak_freq_y * height, peak_freq_x * width))
    result.update(
        {
            "risk": _f(risk, 3),
            "level": _level(risk),
            "peak_to_median": _f(peak / median),
            "peak_to_median_db": _f(peak_db),
            "p999_to_median_db": _f(p999_db),
            "suspected_period_px": {
                "x": _f(suspected_x, 1) if suspected_x else None,
                "y": _f(suspected_y, 1) if suspected_y else None,
            },
            "peak_angle_deg": _f(angle, 1),
            "enough_data": True,
        }
    )
    return result


def _plateau_runs(diff, valid, max_step=BANDING_MAX_STEP):
    """Lengths of equal-value plateaus bounded on BOTH sides by small steps.

    A plateau is only banding evidence when it sits between two small
    quantisation steps (1..max_step levels) — a large silhouette edge next to a
    flat wall is not banding, and a region with no steps at all is not a ramp.
    """
    n = int(diff.size)
    if n == 0:
        return np.zeros(0, dtype=np.int32)
    flat_diff = diff.ravel()
    flat_valid = valid.ravel()
    bad = (flat_diff > 0) | (~flat_valid)
    bad_index = np.flatnonzero(bad)
    if bad_index.size < 2:
        return np.zeros(0, dtype=np.int32)
    step_values = flat_diff[bad_index]
    small_step = (step_values > 0) & (step_values <= max_step)
    lengths = np.diff(bad_index) - 1
    bounded = small_step[:-1] & small_step[1:]
    return lengths[bounded].astype(np.int32)


def _banding_stats(luma):
    """Detect posterised plateaus in smooth regions (gradient banding)."""
    quantised = np.clip(np.rint(luma), 0, 255).astype(np.int16)
    local_std = _local_std(luma, 2)
    smooth = local_std < SMOOTH_STD
    smooth_pct = _pct(float(smooth.sum()), float(smooth.size))
    unique_levels = int(np.unique(quantised).size)
    row_diff = np.abs(np.diff(quantised, axis=1)).astype(np.int32)
    row_valid = smooth[:, :-1] & smooth[:, 1:]
    if row_valid.size:
        row_valid[:, -1] = False
    column_diff = np.abs(np.diff(quantised, axis=0)).astype(np.int32)
    column_valid = smooth[:-1, :] & smooth[1:, :]
    if column_valid.size:
        column_valid[-1, :] = False
    row_runs = _plateau_runs(row_diff, row_valid) if row_diff.size else np.zeros(0, np.int32)
    column_runs = _plateau_runs(column_diff, column_valid) if column_diff.size else np.zeros(0, np.int32)
    lengths = np.concatenate([row_runs, column_runs]) if row_runs.size or column_runs.size else np.zeros(0, np.int32)
    mean_run = float(lengths.mean()) if lengths.size else 0.0
    p95_run = float(np.percentile(lengths, 95)) if lengths.size else 0.0
    mean_row = float(row_runs.mean()) if row_runs.size else 0.0
    mean_column = float(column_runs.mean()) if column_runs.size else 0.0
    contrast = float(np.percentile(luma, 95) - np.percentile(luma, 5))
    gradient_ok = contrast >= 6.0 and unique_levels >= 4
    flat_area_enough = smooth_pct >= 1.0
    plateau = max(mean_row, mean_column)
    plateau_norm = _clip((plateau - BANDING_PLATEAU_MIN) / BANDING_PLATEAU_RANGE)
    smooth_norm = _clip(smooth_pct / 6.0)
    quant_norm = _clip((64.0 - unique_levels) / 48.0)
    risk = 0.0
    note = "ok"
    if not flat_area_enough:
        note = "insufficient_smooth_area"
    elif not gradient_ok:
        note = "insufficient_tonal_range"
    else:
        risk = _clip(0.75 * plateau_norm * smooth_norm + 0.25 * quant_norm)
    return {
        "risk": _f(risk, 3),
        "level": _level(risk),
        "plateau_run_px": _f(mean_run, 2),
        "plateau_run_px_p95": _f(p95_run, 2),
        "plateau_row_px": _f(mean_row, 2),
        "plateau_column_px": _f(mean_column, 2),
        "smooth_pct": smooth_pct,
        "unique_levels": unique_levels,
        "gradient_ok": bool(gradient_ok),
        "note": note,
        "max_step_levels": BANDING_MAX_STEP,
        "method": "plateau length between two small (<=8 level) steps inside smooth regions",
    }


def _saliency_stats(luma, rgb):
    height, width = luma.shape
    scale = min(1.0, SALIENCY_MAX_SIDE / float(max(width, height)))
    s_width = max(16, int(round(width * scale)))
    s_height = max(16, int(round(height * scale)))
    luma_image = _pil.fromarray(np.clip(luma, 0, 255).astype(np.uint8), mode="L")
    rgb_image = _pil.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")
    if (s_width, s_height) != (width, height):
        luma_image = luma_image.resize((s_width, s_height), _pil.LANCZOS)
        rgb_image = rgb_image.resize((s_width, s_height), _pil.LANCZOS)
    gray = np.asarray(luma_image, dtype=np.float32)
    small_rgb = np.asarray(rgb_image, dtype=np.float32)
    mean_color = small_rgb.reshape(-1, 3).mean(axis=0)
    color_distance = np.sqrt(((small_rgb - mean_color) ** 2).sum(axis=2))
    _, saturation, _, _ = _hsv_arrays(small_rgb)
    contrast_map = _local_std(gray, 3)

    def normalise(values):
        reference = _percentile(values, 95)
        if reference <= 1e-9:
            return np.zeros_like(values)
        return np.clip(values / reference, 0.0, 1.0).astype(np.float32)

    saliency = (
        0.5 * normalise(contrast_map)
        + 0.3 * normalise(color_distance)
        + 0.2 * normalise(saturation)
    )
    saliency = _gauss_blur(saliency, 2.5)
    total = float(saliency.sum())
    ys, xs = np.mgrid[0:s_height, 0:s_width]
    x_pct = (xs + 0.5) / float(s_width) * 100.0
    y_pct = (ys + 0.5) / float(s_height) * 100.0
    if total <= 1e-9:
        center_x, center_y = 50.0, 50.0
        peak_x, peak_y = 50.0, 50.0
    else:
        center_x = float((saliency * x_pct).sum() / total)
        center_y = float((saliency * y_pct).sum() / total)
        peak_row, peak_col = divmod(int(np.argmax(saliency)), s_width)
        peak_x = float(x_pct[peak_row, peak_col])
        peak_y = float(y_pct[peak_row, peak_col])
    row_edges = [0, s_height // 3, 2 * s_height // 3, s_height]
    column_edges = [0, s_width // 3, 2 * s_width // 3, s_width]
    cells = []
    for row in range(3):
        for column in range(3):
            cells.append(
                float(
                    saliency[
                        row_edges[row]: row_edges[row + 1],
                        column_edges[column]: column_edges[column + 1],
                    ].sum()
                )
            )
    cell_total = sum(cells) or 1.0
    grid_pct = [
        [_f(100.0 * cells[row * 3 + column] / cell_total) for column in range(3)]
        for row in range(3)
    ]
    peak_cell = int(np.argmax(cells))
    third = 100.0 / 3.0
    deviation_x = min(abs(center_x - third), abs(center_x - 2.0 * third))
    deviation_y = min(abs(center_y - third), abs(center_y - 2.0 * third))
    thirds_distance = math.hypot(deviation_x, deviation_y)
    nearest_x = third if abs(center_x - third) <= abs(center_x - 2.0 * third) else 2.0 * third
    nearest_y = third if abs(center_y - third) <= abs(center_y - 2.0 * third) else 2.0 * third
    return {
        "center_pct": {"x": _f(center_x), "y": _f(center_y)},
        "peak_pct": {"x": _f(peak_x), "y": _f(peak_y)},
        "center_offset_pct": _f(math.hypot(center_x - 50.0, center_y - 50.0)),
        "rule_of_thirds": {
            "peak_cell": peak_cell,
            "peak_cell_name": GRID_CELLS[peak_cell],
            "grid_pct": grid_pct,
            "nearest_intersection_pct": {"x": _f(nearest_x), "y": _f(nearest_y)},
            "distance_pct": _f(thirds_distance),
            "on_thirds": bool(thirds_distance <= 8.0),
            "score": _f(_clip(1.0 - thirds_distance / 24.0), 3),
        },
        "method": "local-contrast + colour-rarity + saturation, Gaussian-smoothed",
    }


# --------------------------------------------------------------------------- #
# Palette (k-means in RGB)
# --------------------------------------------------------------------------- #
def _hex_color(rgb_values) -> str:
    return "#%02x%02x%02x" % tuple(int(round(float(v))) for v in rgb_values)


def _palette_kmeans(rgb, k: int):
    """Deterministic k-means palette (k-means++ init, fixed seed)."""
    flat = np.clip(rgb, 0, 255).reshape(-1, 3).astype(np.float32)
    count = int(flat.shape[0])
    if count == 0:
        return {"k": k, "method": "kmeans-rgb", "seed": PALETTE_SEED, "colors": []}
    step = max(1, int(math.ceil(math.sqrt(count / float(MAX_PALETTE_SAMPLES)))))
    sample = flat[::step]
    sample_count = int(sample.shape[0])
    k = max(1, min(int(k), sample_count))
    rng = np.random.default_rng(PALETTE_SEED)
    centers = [sample[int(rng.integers(sample_count))].copy()]
    for _ in range(1, k):
        distances = np.full(sample_count, np.inf, dtype=np.float32)
        for center in centers:
            current = ((sample - center) ** 2).sum(axis=1)
            distances = np.minimum(distances, current)
        total = float(distances.sum())
        if total <= 1e-9:
            index = int(rng.integers(sample_count))
        else:
            index = int(rng.choice(sample_count, p=distances / total))
        centers.append(sample[index].copy())
    center_array = np.stack(centers).astype(np.float32)
    labels = np.zeros(sample_count, dtype=np.int32)
    for _ in range(40):
        distances = ((sample[:, None, :] - center_array[None, :, :]) ** 2).sum(axis=2)
        labels = np.argmin(distances, axis=1).astype(np.int32)
        updated = center_array.copy()
        for cluster in range(k):
            members = labels == cluster
            if bool(members.any()):
                updated[cluster] = sample[members].mean(axis=0)
        shift = float(np.abs(updated - center_array).max())
        center_array = updated
        if shift < 0.5:
            break
    distances = ((sample[:, None, :] - center_array[None, :, :]) ** 2).sum(axis=2)
    labels = np.argmin(distances, axis=1).astype(np.int32)
    counts = np.bincount(labels, minlength=k).astype(np.float64)
    total = float(counts.sum()) or 1.0
    order = np.argsort(-counts)
    colors = []
    for cluster in order:
        if counts[cluster] <= 0:
            continue
        value = center_array[cluster]
        colors.append(
            {
                "hex": _hex_color(value),
                "rgb": [int(round(float(v))) for v in value],
                "share_pct": _f(100.0 * counts[cluster] / total),
            }
        )
    return {"k": int(k), "method": "kmeans-rgb", "seed": PALETTE_SEED, "colors": colors}


# --------------------------------------------------------------------------- #
# Findings + quality score
# --------------------------------------------------------------------------- #
def _findings(metrics):
    findings = []

    def add(code, severity, ar, en, **extra):
        findings.append({"code": code, "severity": severity, "ar": ar, "en": en, **extra})

    contrast = metrics["contrast"]["p95_minus_p05"]
    if contrast < 15.0:
        add(
            "FLAT_LIGHT", "high",
            "إضاءة مسطّحة جداً: المدى اللوني (p95-p05) أقل من 15 — الريندر يبدو بلا عمق.",
            "Very flat lighting: tonal range (p95-p05) below 15 — the render has almost no depth.",
            contrast=contrast, threshold=15,
        )
    elif contrast < 30.0:
        add(
            "FLAT_LIGHT", "warn",
            "إضاءة مسطّحة: المدى اللوني أقل من 30 — أضف إضاءة رئيسية/خلفية أو ظلالاً.",
            "Flat lighting: tonal range below 30 — add key/rim light or contact shadows.",
            contrast=contrast, threshold=30,
        )

    clipping = metrics["clipping"]
    if clipping["near_dark_pct"] > 25.0 or clipping["dark_pct"] > 10.0:
        add(
            "CRUSHED_SHADOWS", "high",
            "ظلال محروقة: نسبة كبيرة من البكسلات عند الأسود — تفاصيل الظل مفقودة.",
            "Crushed shadows: a large share of pixels sit at black — shadow detail is lost.",
            near_dark_pct=clipping["near_dark_pct"], dark_pct=clipping["dark_pct"],
        )
    elif clipping["near_dark_pct"] > 10.0 or clipping["dark_pct"] > 3.0:
        add(
            "CRUSHED_SHADOWS", "warn",
            "ظلال داكنة زيادة: قد تفقد تفاصيل المناطق المعتمة.",
            "Deep shadows: dark-area detail may be lost.",
            near_dark_pct=clipping["near_dark_pct"], dark_pct=clipping["dark_pct"],
        )
    if clipping["near_bright_pct"] > 18.0 or clipping["bright_pct"] > 8.0:
        add(
            "CLIPPED_HIGHLIGHTS", "high",
            "إضاءة محروقة: نسبة كبيرة من البكسلات عند الأبيض — خفّض شدة الإضاءة أو التعريض.",
            "Blown highlights: a large share of pixels sit at white — lower light intensity or exposure.",
            near_bright_pct=clipping["near_bright_pct"], bright_pct=clipping["bright_pct"],
        )
    elif clipping["near_bright_pct"] > 6.0 or clipping["bright_pct"] > 2.0:
        add(
            "CLIPPED_HIGHLIGHTS", "warn",
            "إضاءة ساطعة زيادة: بعض المناطق اقتربت من الأبيض الكامل.",
            "Bright highlights: some areas are close to full white.",
            near_bright_pct=clipping["near_bright_pct"], bright_pct=clipping["bright_pct"],
        )

    detail_density = metrics["detail"]["detail_density_pct"]
    if metrics["content"]["content_area_pct"] > 5.0 and detail_density < 1.0:
        add(
            "LOW_DETAIL", "warn",
            "تفاصيل منخفضة جداً: المساحة شبه خالية من التغيّر — قد يكون المشهد فارغاً أو ضبابياً.",
            "Very low detail: the frame has almost no variation — the scene may be empty or foggy.",
            detail_density_pct=detail_density,
        )
    if metrics["content"]["content_area_pct"] < 1.0:
        add(
            "EMPTY_OR_TINY_CONTENT", "high",
            "المحتوى شبه معدوم: لم يُعثر على موضوع يشغل الصورة.",
            "Content is almost absent: no meaningful subject found in the frame.",
            content_area_pct=metrics["content"]["content_area_pct"],
        )

    laplacian_var = metrics["sharpness"]["laplacian_var"]
    if laplacian_var < 10.0:
        add(
            "SOFT_OR_BLURRY", "warn",
            "الصورة ناعمة/غير حادّة: تباين الحواف منخفض — تحقّق من التركيز أو من زيادة التمويه.",
            "Soft/blurry image: edge contrast is low — check focus or excessive blur.",
            laplacian_var=laplacian_var,
        )
    elif laplacian_var > 3000.0:
        add(
            "OVER_SHARPENED", "info",
            "حواف حادة زيادة: قد يوجد تصلّب (halo) من الفلترة — راجع إعدادات الحدة.",
            "Over-sharpened edges: possible haloing — review sharpening settings.",
            laplacian_var=laplacian_var,
        )

    banding = metrics["banding"]
    if banding["risk"] >= 0.75:
        add(
            "BANDING", "high",
            "تدرّج مُدرّج (banding) واضح في المناطق الناعمة — زد عمق اللون أو أضف dither خفيفاً.",
            "Strong banding across smooth gradients — increase colour depth or add light dithering.",
            risk=banding["risk"], plateau_run_px=banding["plateau_run_px"],
        )
    elif banding["risk"] >= 0.5:
        add(
            "BANDING", "warn",
            "احتمال banding في التدرّجات الناعمة.",
            "Possible banding across smooth gradients.",
            risk=banding["risk"], plateau_run_px=banding["plateau_run_px"],
        )

    tiling = metrics["tiling"]
    if tiling["risk"] >= 0.75:
        add(
            "TEXTURE_REPEAT", "high",
            "تكرار نسيج واضح (tiling): الخريطة تتكرر على شبكة مرئية — غيّر مقياس UV أو اخلط خريطتين.",
            "Obvious texture repetition (tiling): the map repeats on a visible grid — change UV scale or blend two maps.",
            risk=tiling["risk"], suspected_period_px=tiling["suspected_period_px"],
        )
    elif tiling["risk"] >= 0.5:
        add(
            "TEXTURE_REPEAT", "warn",
            "احتمال تكرار النسيج (tiling) على مساحة كبيرة.",
            "Possible texture repetition (tiling) over a large area.",
            risk=tiling["risk"], suspected_period_px=tiling["suspected_period_px"],
        )

    saturation = metrics["saturation"]["mean"]
    if saturation > 0.75:
        add(
            "OVER_SATURATED", "warn",
            "تشبّع لوني مفرط: الألوان قد تبدو غير طبيعية — خفّض التشبّع.",
            "Over-saturated colours may look unnatural — reduce saturation.",
            saturation=saturation,
        )
    elif saturation < 0.04:
        add(
            "UNDER_SATURATED", "info",
            "الصورة شبه رمادية: تأكّد أن هذا مقصود (لا تلوين مطلوب).",
            "The image is almost grayscale: confirm this is intentional.",
            saturation=saturation,
        )

    color_balance = metrics["color_balance"]
    if color_balance["cast"] != "neutral" and color_balance["cast_strength"] >= 0.3:
        add(
            "COLOR_CAST", "info",
            f"ميل لوني عام نحو {color_balance['cast']} — قد يكون مقصوداً، أو يحتاج موازنة بيضاء.",
            f"Overall {color_balance['cast']} colour cast — may be intentional, or needs white balance.",
            cast=color_balance["cast"], strength=color_balance["cast_strength"],
        )

    palette = metrics["palette"]["colors"]
    if palette and palette[0]["share_pct"] > 65.0:
        add(
            "DOMINANT_BACKGROUND", "info",
            "لون واحد يسيطر على أكثر من 65% من الصورة (غالباً الخلفية) — لا مشكلة إن كان مقصوداً.",
            "One colour covers more than 65% of the frame (usually the background) — fine if intentional.",
            dominant_hex=palette[0]["hex"], share_pct=palette[0]["share_pct"],
        )

    content = metrics["content"]
    if content["reliable"] and content["bbox_px"] is not None:
        margins = content["margins_pct"]
        if min(margins.values()) <= 0.5 and content["content_area_pct"] > 1.0:
            add(
                "CONTENT_TOUCHES_EDGE", "info",
                "المحتوى يلمس حدود الصورة — تأكّد أن الإطار كامل وغير مقصوص.",
                "Content touches the frame edge — confirm the framing is not cropped.",
                margins_pct=margins,
            )
        if 1.0 < content["content_area_pct"] < 8.0:
            add(
                "SUBJECT_TOO_SMALL", "warn",
                "الموضوع صغير جداً داخل الإطار (أقل من 8% من المساحة) — قرّب الكاميرا أو كبّر الموضوع.",
                "The subject is very small in frame (under 8% of the area) — move the camera closer or scale the subject.",
                content_area_pct=content["content_area_pct"],
            )
        if not content["balanced"] and content["content_area_pct"] > 1.0:
            add(
                "UNBALANCED_FRAMING", "info",
                "الإطار غير متوازن: هوامش الموضوع غير متساوية.",
                "Unbalanced framing: subject margins are uneven.",
                margins_pct=margins,
            )
    return findings


def _quality(findings):
    penalty = sum(SEVERITY_PENALTY[item["severity"]] for item in findings)
    score = int(max(0, min(100, 100 - penalty)))
    if score >= 88:
        grade = "excellent"
    elif score >= 72:
        grade = "good"
    elif score >= 55:
        grade = "fair"
    else:
        grade = "poor"
    counts = {"high": 0, "warn": 0, "info": 0}
    for item in findings:
        counts[item["severity"]] += 1
    return {"score": score, "grade": grade, "penalty": penalty, "counts": counts}


# --------------------------------------------------------------------------- #
# Core analysis
# --------------------------------------------------------------------------- #
def analyze_pil(image, meta=None, k: int = DEFAULT_K, max_side: int = DEFAULT_MAX_SIDE) -> dict:
    """Analyse one in-memory PIL image (used by the CLI and by selftest)."""
    meta = dict(meta or {})
    if image is None:
        raise Fatal(
            "IMAGE_OPEN_FAILED",
            "لم تُمرَّر صورة للتحليل.",
            "No image was supplied for analysis.",
        )
    source_mode = meta.get("source_mode") or getattr(image, "mode", "")
    width, height = image.size
    if width <= 0 or height <= 0:
        raise Fatal(
            "IMAGE_OPEN_FAILED",
            "أبعاد الصورة غير صالحة (عرض أو ارتفاع صفر).",
            "Invalid image dimensions (zero width or height).",
        )
    if width * height > MAX_IMAGE_PIXELS:
        raise Fatal(
            "IMAGE_TOO_LARGE",
            f"الصورة كبيرة جداً ({width}x{height}) — الحد الأقصى {MAX_IMAGE_PIXELS} بكسل.",
            f"Image is too large ({width}x{height}) — limit is {MAX_IMAGE_PIXELS} pixels.",
        )
    has_alpha = source_mode in ("RGBA", "LA", "PA") or "A" in getattr(image, "getbands", lambda: ())()
    rgb_image, alpha_full, _rgba = _image_to_rgb(image)
    analysis_image, scale = _resize_max(rgb_image, max_side)
    a_width, a_height = analysis_image.size
    rgb = np.asarray(analysis_image, dtype=np.float32)
    luma = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    alpha_pct = _pct(float((alpha_full > 8).sum()), float(alpha_full.size))
    alpha_small = None
    if has_alpha and alpha_pct < 99.5:
        alpha_small = np.asarray(
            _pil.fromarray(alpha_full, mode="L").resize(
                (a_width, a_height), _pil.BILINEAR
            ),
            dtype=np.uint8,
        )

    brightness = _brightness_stats(luma)
    contrast = {
        "p95_minus_p05": _f(brightness["p95"] - brightness["p05"]),
        "rms_std": brightness["std"],
    }
    clipping = _clipping_stats(luma)
    hue, saturation, _mx, _delta = _hsv_arrays(rgb)
    saturation_stats = _saturation_stats(saturation)
    color_balance = _color_balance(rgb, hue, saturation)
    edges, sharpness = _edge_stats(luma)
    detail = _detail_stats(luma)
    content = _content_stats(rgb, alpha_small, (a_width, a_height), (width, height), alpha_pct)
    tiling = _tiling_stats(luma, (width, height), (a_width, a_height))
    banding = _banding_stats(luma)
    saliency = _saliency_stats(luma, rgb)
    palette = _palette_kmeans(rgb, k)
    detail["hf_energy_pct"] = tiling.get("hf_energy_pct")

    metrics = {
        "brightness": brightness,
        "contrast": contrast,
        "clipping": clipping,
        "saturation": saturation_stats,
        "color_balance": color_balance,
        "edges": edges,
        "sharpness": sharpness,
        "detail": detail,
        "content": content,
        "tiling": tiling,
        "banding": banding,
        "saliency": saliency,
        "palette": palette,
    }
    findings = _findings(metrics)
    quality = _quality(findings)
    return {
        "ok": True,
        "file": {
            "path": meta.get("path"),
            "name": meta.get("name"),
            "bytes": meta.get("bytes"),
            "format": meta.get("format"),
            "source_mode": source_mode,
            "sha256": meta.get("sha256"),
            "frames": meta.get("frames", 1),
            "has_alpha": bool(has_alpha),
            "alpha_pct": alpha_pct,
        },
        "size": {
            "width": int(width),
            "height": int(height),
            "megapixels": _f(width * height / 1e6),
            "aspect_ratio": _f(width / float(height), 3),
        },
        "analysis_scale": {
            "width": int(a_width),
            "height": int(a_height),
            "scale": _f(scale, 4),
            "max_side": int(max_side),
        },
        **metrics,
        "findings": findings,
        "quality": quality,
    }


def _summary(analyses):
    scores = [int(item["quality"]["score"]) for item in analyses if item.get("ok")]
    mean_score = int(round(sum(scores) / len(scores))) if scores else 0
    if mean_score >= 88:
        grade = "excellent"
    elif mean_score >= 72:
        grade = "good"
    elif mean_score >= 55:
        grade = "fair"
    else:
        grade = "poor"
    counts = {}
    for item in analyses:
        for finding in item.get("findings", []):
            counts[finding["code"]] = counts.get(finding["code"], 0) + 1
    top = sorted(counts.items(), key=lambda pair: (-pair[1], pair[0]))[:5]
    if top:
        ar_top = "، ".join(f"{code}×{count}" for code, count in top)
        en_top = ", ".join(f"{code}×{count}" for code, count in top)
        headline_ar = (
            f"الجودة العامة {GRADE_AR[grade]} (متوسط {mean_score}/100). "
            f"أبرز الملاحظات: {ar_top}."
        )
        headline_en = (
            f"Overall quality is {grade} (average {mean_score}/100). "
            f"Top findings: {en_top}."
        )
    else:
        headline_ar = f"الجودة العامة {GRADE_AR[grade]} (متوسط {mean_score}/100) بلا ملاحظات جوهرية."
        headline_en = f"Overall quality is {grade} (average {mean_score}/100) with no material findings."
    return {
        "count": len(analyses),
        "quality_score_mean": mean_score,
        "grade": grade,
        "finding_counts": counts,
        "headline_ar": headline_ar,
        "headline_en": headline_en,
    }


# --------------------------------------------------------------------------- #
# compare
# --------------------------------------------------------------------------- #
def _score_exposure(mean):
    return _clip(1.0 - abs(mean - 128.0) / 128.0)


def _score_contrast(contrast):
    return _clip(contrast / 160.0)


def _score_shadow(clipping):
    return _clip(1.0 - clipping["near_dark_pct"] / 15.0)


def _score_highlight(clipping):
    return _clip(1.0 - clipping["near_bright_pct"] / 12.0)


def _score_saturation(mean):
    return _clip(1.0 - abs(mean - 0.35) / 0.35)


def _score_sharpness(laplacian_var):
    return _clip(math.log10(1.0 + max(0.0, laplacian_var)) / 3.0)


def _score_detail(detail_density):
    return _clip(detail_density / 25.0)


def _score_risk(risk):
    return _clip(1.0 - risk)


def _palette_distance(reference_palette, candidate_palette):
    """Weighted mean RGB distance from each candidate colour to the reference palette."""
    reference = np.array([color["rgb"] for color in reference_palette.get("colors", [])], dtype=np.float64)
    candidate = np.array([color["rgb"] for color in candidate_palette.get("colors", [])], dtype=np.float64)
    if reference.size == 0 or candidate.size == 0:
        return None, []
    shares = np.array([color["share_pct"] for color in candidate_palette["colors"]], dtype=np.float64)
    distances = np.sqrt(((candidate[:, None, :] - reference[None, :, :]) ** 2).sum(axis=2))
    nearest = distances.min(axis=1)
    numerator = float((nearest * shares).sum())
    denominator = float(shares.sum()) or 1.0
    mean_distance = numerator / denominator
    matches = []
    for index, color in enumerate(candidate_palette["colors"]):
        best = int(np.argmin(distances[index]))
        matches.append(
            {
                "b_hex": color["hex"],
                "nearest_a_hex": reference_palette["colors"][best]["hex"],
                "distance_rgb": _f(float(distances[index][best])),
                "b_share_pct": color["share_pct"],
            }
        )
    return mean_distance, matches


def compare_analyses(analysis_a: dict, analysis_b: dict) -> dict:
    """Compare B against A. Per-metric verdict: better = B scores better than A."""
    same_file = bool(
        analysis_a.get("file", {}).get("sha256")
        and analysis_a["file"]["sha256"] == analysis_b.get("file", {}).get("sha256")
    )
    metrics = {}

    def add(name, value_a, value_b, polarity, score_a, score_b, note=None):
        delta = float(value_b) - float(value_a)
        delta_pct = None
        if value_a not in (0, 0.0, None):
            delta_pct = _f(delta / abs(float(value_a)) * 100.0)
        score_delta = float(score_b) - float(score_a)
        if abs(score_delta) <= 0.02:
            verdict = "similar"
        elif score_delta > 0:
            verdict = "better"
        else:
            verdict = "worse"
        row = {
            "a": _f(value_a),
            "b": _f(value_b),
            "delta": _f(delta),
            "delta_pct": delta_pct,
            "polarity": polarity,
            "score_a": _f(score_a, 4),
            "score_b": _f(score_b, 4),
            "verdict": verdict,
        }
        if note:
            row["note"] = note
        metrics[name] = row

    add(
        "exposure",
        analysis_a["brightness"]["mean"],
        analysis_b["brightness"]["mean"],
        "target_mid_gray_128",
        _score_exposure(analysis_a["brightness"]["mean"]),
        _score_exposure(analysis_b["brightness"]["mean"]),
    )
    add(
        "contrast",
        analysis_a["contrast"]["p95_minus_p05"],
        analysis_b["contrast"]["p95_minus_p05"],
        "higher_better_saturates_at_160",
        _score_contrast(analysis_a["contrast"]["p95_minus_p05"]),
        _score_contrast(analysis_b["contrast"]["p95_minus_p05"]),
    )
    add(
        "shadow_clipping",
        analysis_a["clipping"]["near_dark_pct"],
        analysis_b["clipping"]["near_dark_pct"],
        "lower_better",
        _score_shadow(analysis_a["clipping"]),
        _score_shadow(analysis_b["clipping"]),
    )
    add(
        "highlight_clipping",
        analysis_a["clipping"]["near_bright_pct"],
        analysis_b["clipping"]["near_bright_pct"],
        "lower_better",
        _score_highlight(analysis_a["clipping"]),
        _score_highlight(analysis_b["clipping"]),
    )
    add(
        "saturation",
        analysis_a["saturation"]["mean"],
        analysis_b["saturation"]["mean"],
        "target_0.35",
        _score_saturation(analysis_a["saturation"]["mean"]),
        _score_saturation(analysis_b["saturation"]["mean"]),
    )
    add(
        "sharpness",
        analysis_a["sharpness"]["laplacian_var"],
        analysis_b["sharpness"]["laplacian_var"],
        "higher_better_log_scale",
        _score_sharpness(analysis_a["sharpness"]["laplacian_var"]),
        _score_sharpness(analysis_b["sharpness"]["laplacian_var"]),
    )
    add(
        "detail_density",
        analysis_a["detail"]["detail_density_pct"],
        analysis_b["detail"]["detail_density_pct"],
        "higher_better_saturates_at_25",
        _score_detail(analysis_a["detail"]["detail_density_pct"]),
        _score_detail(analysis_b["detail"]["detail_density_pct"]),
    )
    add(
        "banding",
        analysis_a["banding"]["risk"],
        analysis_b["banding"]["risk"],
        "lower_better",
        _score_risk(analysis_a["banding"]["risk"]),
        _score_risk(analysis_b["banding"]["risk"]),
    )
    add(
        "texture_repeat",
        analysis_a["tiling"]["risk"],
        analysis_b["tiling"]["risk"],
        "lower_better",
        _score_risk(analysis_a["tiling"]["risk"]),
        _score_risk(analysis_b["tiling"]["risk"]),
    )
    add(
        "composition_thirds",
        analysis_a["saliency"]["rule_of_thirds"]["score"],
        analysis_b["saliency"]["rule_of_thirds"]["score"],
        "higher_better",
        analysis_a["saliency"]["rule_of_thirds"]["score"],
        analysis_b["saliency"]["rule_of_thirds"]["score"],
        note="rule-of-thirds alignment of the saliency centre (centred subjects may score low intentionally)",
    )

    palette_mean_distance, palette_matches = _palette_distance(
        analysis_a["palette"], analysis_b["palette"]
    )
    if palette_mean_distance is None:
        palette_drift = {
            "reference": "a",
            "mean_rgb_distance": None,
            "distance_0_100": None,
            "within_tolerance": None,
            "score": None,
            "matches": [],
            "verdict": "similar",
            "note": "palette unavailable",
        }
        metrics["palette_drift"] = {
            "a": None, "b": None, "delta": None, "delta_pct": None,
            "polarity": "lower_better_vs_reference_a",
            "score_a": None, "score_b": None, "verdict": "similar",
        }
    else:
        distance_0_100 = palette_mean_distance / 441.673 * 100.0
        score = _clip(1.0 - distance_0_100 / 25.0)
        # Palette drift has no "better" direction except "closer to the reference",
        # so anything beyond the tolerance is reported as worse (drifted).
        verdict = "similar" if distance_0_100 <= 2.0 else "worse"
        palette_drift = {
            "reference": "a",
            "mean_rgb_distance": _f(palette_mean_distance),
            "distance_0_100": _f(distance_0_100),
            "within_tolerance": bool(distance_0_100 <= 5.0),
            "score": _f(score, 4),
            "matches": palette_matches,
            "verdict": verdict,
            "note": "B's dominant colours matched to A's palette; lower distance means a closer palette match",
        }
        metrics["palette_drift"] = {
            "a": 0.0,
            "b": _f(distance_0_100),
            "delta": _f(distance_0_100),
            "delta_pct": None,
            "polarity": "lower_better_vs_reference_a",
            "score_a": 1.0,
            "score_b": _f(score, 4),
            "verdict": verdict,
        }

    score_a_values = [row["score_a"] for row in metrics.values() if row["score_a"] is not None]
    score_b_values = [row["score_b"] for row in metrics.values() if row["score_b"] is not None]
    mean_a = sum(score_a_values) / len(score_a_values) if score_a_values else 0.0
    mean_b = sum(score_b_values) / len(score_b_values) if score_b_values else 0.0
    overall_delta = mean_b - mean_a
    if abs(overall_delta) <= 0.01:
        overall_verdict = "similar"
        better_image = "similar"
    elif overall_delta > 0:
        overall_verdict = "better"
        better_image = "b"
    else:
        overall_verdict = "worse"
        better_image = "a"
    counts = {"better": 0, "worse": 0, "similar": 0}
    for row in metrics.values():
        counts[row["verdict"]] += 1

    info = {
        "brightness_p05": {"a": analysis_a["brightness"]["p05"], "b": analysis_b["brightness"]["p05"]},
        "brightness_p50": {"a": analysis_a["brightness"]["p50"], "b": analysis_b["brightness"]["p50"]},
        "brightness_p95": {"a": analysis_a["brightness"]["p95"], "b": analysis_b["brightness"]["p95"]},
        "clipping_dark_pct": {"a": analysis_a["clipping"]["dark_pct"], "b": analysis_b["clipping"]["dark_pct"]},
        "clipping_bright_pct": {"a": analysis_a["clipping"]["bright_pct"], "b": analysis_b["clipping"]["bright_pct"]},
        "saturation_gray_pct": {"a": analysis_a["saturation"]["gray_pct"], "b": analysis_b["saturation"]["gray_pct"]},
        "edge_dx_mean_abs": {"a": analysis_a["edges"]["dx_mean_abs"], "b": analysis_b["edges"]["dx_mean_abs"]},
        "edge_dy_mean_abs": {"a": analysis_a["edges"]["dy_mean_abs"], "b": analysis_b["edges"]["dy_mean_abs"]},
        "edge_density_pct": {"a": analysis_a["edges"]["edge_density_pct"], "b": analysis_b["edges"]["edge_density_pct"]},
        "content_area_pct": {"a": analysis_a["content"]["content_area_pct"], "b": analysis_b["content"]["content_area_pct"]},
        "content_balanced": {"a": analysis_a["content"]["balanced"], "b": analysis_b["content"]["balanced"]},
        "margins_pct": {"a": analysis_a["content"]["margins_pct"], "b": analysis_b["content"]["margins_pct"]},
        "saliency_center_pct": {"a": analysis_a["saliency"]["center_pct"], "b": analysis_b["saliency"]["center_pct"]},
        "saliency_center_offset_pct": {"a": analysis_a["saliency"]["center_offset_pct"], "b": analysis_b["saliency"]["center_offset_pct"]},
        "color_cast": {"a": analysis_a["color_balance"]["cast"], "b": analysis_b["color_balance"]["cast"]},
        "color_cast_strength": {"a": analysis_a["color_balance"]["cast_strength"], "b": analysis_b["color_balance"]["cast_strength"]},
        "banding_raw": {
            "a": {key: analysis_a["banding"][key] for key in ("plateau_run_px", "smooth_pct", "unique_levels")},
            "b": {key: analysis_b["banding"][key] for key in ("plateau_run_px", "smooth_pct", "unique_levels")},
        },
        "tiling_raw": {
            "a": {key: analysis_a["tiling"][key] for key in ("peak_to_median_db", "suspected_period_px")},
            "b": {key: analysis_b["tiling"][key] for key in ("peak_to_median_db", "suspected_period_px")},
        },
    }

    def brief(analysis):
        return {
            "path": analysis.get("file", {}).get("path"),
            "name": analysis.get("file", {}).get("name"),
            "sha256": analysis.get("file", {}).get("sha256"),
            "size": analysis.get("size"),
            "quality_score": analysis.get("quality", {}).get("score"),
            "grade": analysis.get("quality", {}).get("grade"),
            "finding_codes": [item["code"] for item in analysis.get("findings", [])],
        }

    return {
        "same_file": same_file,
        "images": {"a": brief(analysis_a), "b": brief(analysis_b)},
        "palette_drift": palette_drift,
        "metrics": metrics,
        "verdict_counts": counts,
        "overall": {
            "score_a": _f(mean_a, 4),
            "score_b": _f(mean_b, 4),
            "delta": _f(overall_delta, 4),
            "verdict": overall_verdict,
        },
        "better_image": better_image,
        "verdict_meaning": "per-metric verdict compares B against A: better = B is better than A; palette_drift compares B to A's palette as reference",
        "info": info,
    }


# --------------------------------------------------------------------------- #
# Commands
# --------------------------------------------------------------------------- #
def cmd_analyze(parsed: dict) -> dict:
    images = []
    first_failure = None
    for raw_path in parsed["paths"]:
        try:
            image, meta = _load_image(raw_path)
            images.append(analyze_pil(image, meta, parsed["k"], parsed["max_side"]))
        except Fatal as failure:
            if first_failure is None:
                first_failure = failure
            images.append(
                {
                    "ok": False,
                    "path": os.path.abspath(os.path.expanduser(str(raw_path))),
                    "error": _error_payload(failure)["error"],
                }
            )
    succeeded = [item for item in images if item.get("ok")]
    if not succeeded:
        assert first_failure is not None
        raise first_failure
    return {
        "ok": True,
        "script": SCRIPT_REL,
        "version": VERSION,
        "command": "analyze",
        "generated_at": _now(),
        "engine": _engine(),
        "params": {"k": parsed["k"], "max_side": parsed["max_side"]},
        "images": images,
        "summary": _summary(succeeded),
    }


def cmd_palette(parsed: dict) -> dict:
    image, meta = _load_image(parsed["paths"][0])
    rgb_image, _alpha, _rgba = _image_to_rgb(image)
    analysis_image, scale = _resize_max(rgb_image, parsed["max_side"])
    rgb = np.asarray(analysis_image, dtype=np.float32)
    palette = _palette_kmeans(rgb, parsed["k"])
    width, height = image.size
    return {
        "ok": True,
        "script": SCRIPT_REL,
        "version": VERSION,
        "command": "palette",
        "generated_at": _now(),
        "engine": _engine(),
        "params": {"k": parsed["k"], "max_side": parsed["max_side"]},
        "image": {
            "path": meta.get("path"),
            "name": meta.get("name"),
            "bytes": meta.get("bytes"),
            "format": meta.get("format"),
            "source_mode": meta.get("source_mode"),
            "sha256": meta.get("sha256"),
            "width": width,
            "height": height,
            "analysis_scale": _f(scale, 4),
        },
        "palette": palette,
    }


def cmd_compare(parsed: dict) -> dict:
    image_a, meta_a = _load_image(parsed["paths"][0])
    image_b, meta_b = _load_image(parsed["paths"][1])
    analysis_a = analyze_pil(image_a, meta_a, parsed["k"], parsed["max_side"])
    analysis_b = analyze_pil(image_b, meta_b, parsed["k"], parsed["max_side"])
    result = compare_analyses(analysis_a, analysis_b)
    result.update(
        {
            "ok": True,
            "script": SCRIPT_REL,
            "version": VERSION,
            "command": "compare",
            "generated_at": _now(),
            "engine": _engine(),
            "params": {"k": parsed["k"], "max_side": parsed["max_side"]},
        }
    )
    return result


def cmd_selftest(parsed: dict) -> dict:
    """Validate metric directions on synthetic images (no files written)."""
    checks = []

    def check(name, passed, **detail):
        checks.append({"name": name, "ok": bool(passed), **detail})

    def synth(array):
        image = _pil.fromarray(np.clip(array, 0, 255).astype(np.uint8), mode="RGB")
        return analyze_pil(image, {"name": "<synthetic>"}, parsed["k"], parsed["max_side"])

    flat = synth(np.full((240, 320, 3), 90, dtype=np.float32))
    check(
        "flat_image_flagged",
        flat["quality"]["grade"] in ("fair", "poor")
        and any(item["code"] == "FLAT_LIGHT" for item in flat["findings"]),
        score=flat["quality"]["score"],
        contrast=flat["contrast"]["p95_minus_p05"],
    )
    check(
        "brightness_mean_matches_known_value",
        abs(flat["brightness"]["mean"] - 90.0) < 1.0,
        got=flat["brightness"]["mean"],
        expected=90,
    )

    gradient_x = np.linspace(0, 255, 320, dtype=np.float32)
    smooth = synth(np.stack([np.tile(gradient_x, (240, 1))] * 3, axis=-1))
    banded_x = (100.0 + np.floor(np.arange(320, dtype=np.float32) / 32.0) * 4.0).astype(np.float32)
    banded = synth(np.stack([np.tile(banded_x, (240, 1))] * 3, axis=-1))
    check(
        "banding_flags_banded_gradient",
        banded["banding"]["risk"] >= 0.5,
        banding_risk=banded["banding"]["risk"],
        plateau_run_px=banded["banding"]["plateau_run_px"],
        level=banded["banding"]["level"],
    )
    check(
        "banding_ignores_smooth_gradient",
        smooth["banding"]["risk"] < 0.35,
        banding_risk=smooth["banding"]["risk"],
        plateau_run_px=smooth["banding"]["plateau_run_px"],
    )

    rng = np.random.default_rng(7)
    tile = rng.integers(0, 255, size=(40, 40, 3), dtype=np.uint8)
    repeated = np.tile(tile, (6, 8, 1))
    noise = rng.integers(0, 255, size=(240, 320, 3), dtype=np.uint8)
    tiled_analysis = synth(repeated.astype(np.float32))
    noise_analysis = synth(noise.astype(np.float32))
    period = tiled_analysis["tiling"]["suspected_period_px"]
    period_values = [value for value in (period.get("x"), period.get("y")) if value]
    check(
        "tiling_flags_repeating_texture",
        tiled_analysis["tiling"]["risk"] >= 0.5,
        risk=tiled_analysis["tiling"]["risk"],
        peak_db=tiled_analysis["tiling"]["peak_to_median_db"],
    )
    check(
        "tiling_ignores_random_noise",
        noise_analysis["tiling"]["risk"] < 0.5,
        risk=noise_analysis["tiling"]["risk"],
        peak_db=noise_analysis["tiling"]["peak_to_median_db"],
    )
    check(
        "tiling_reports_40px_period",
        bool(period_values) and min(abs(value - 40.0) for value in period_values) <= 8.0,
        suspected_period_px=period,
    )

    palette_image = np.zeros((120, 300, 3), dtype=np.float32)
    palette_image[:, :100] = (200, 20, 20)
    palette_image[:, 100:200] = (20, 200, 20)
    palette_image[:, 200:] = (20, 20, 200)
    palette_analysis = synth(palette_image)
    palette_colors = palette_analysis["palette"]["colors"]
    expected = [(200, 20, 20), (20, 200, 20), (20, 20, 200)]
    found_all = all(
        any(
            math.dist(tuple(color["rgb"]), target) <= 20.0
            for color in palette_colors
        )
        for target in expected
    )
    shares = sum(color["share_pct"] for color in palette_colors)
    check(
        "palette_recovers_three_colours",
        found_all and abs(shares - 100.0) < 1.5,
        colours=len(palette_colors),
        share_sum=round(shares, 2),
    )

    comparison = compare_analyses(banded, smooth)
    check(
        "compare_says_smooth_is_better_than_banded",
        comparison["metrics"]["banding"]["verdict"] == "better",
        verdict=comparison["metrics"]["banding"]["verdict"],
        banded_score=comparison["metrics"]["banding"]["score_a"],
        smooth_score=comparison["metrics"]["banding"]["score_b"],
    )

    square = np.full((240, 320, 3), 30, dtype=np.float32)
    square[80:160, 120:200] = (220, 180, 40)
    square_analysis = synth(square)
    expected_area = (80.0 * 80.0) / (320.0 * 240.0) * 100.0
    check(
        "content_bbox_finds_centred_square",
        abs(square_analysis["content"]["content_area_pct"] - expected_area) <= 2.5
        and square_analysis["content"]["balanced"] is True,
        content_area_pct=square_analysis["content"]["content_area_pct"],
        expected_area=round(expected_area, 2),
        margins_pct=square_analysis["content"]["margins_pct"],
    )

    passed = sum(1 for item in checks if item["ok"])
    failed = len(checks) - passed
    return {
        "ok": failed == 0,
        "script": SCRIPT_REL,
        "version": VERSION,
        "command": "selftest",
        "generated_at": _now(),
        "engine": _engine(),
        "params": {"k": parsed["k"], "max_side": parsed["max_side"]},
        "checks": checks,
        "passed": passed,
        "failed": failed,
        "note": "synthetic in-memory images; every check asserts a metric direction, not a visual judgement",
    }


# --------------------------------------------------------------------------- #
# Shape-Match (Reference vs 3D Render Geometric & Silhouette Fidelity)
# --------------------------------------------------------------------------- #
def _extract_silhouette(pil_img, max_side: int = 512):
    rgb_pil, alpha, _rgba = _image_to_rgb(pil_img)
    rgb_small, _ = _resize_max(rgb_pil, max_side)
    w, h = rgb_small.size
    a_small = np.asarray(
        _pil.fromarray(alpha).resize((w, h), _pil.BILINEAR), dtype=np.uint8
    )
    rgb = np.asarray(rgb_small, dtype=np.float32)

    trans_ratio = float(np.mean(a_small < 245))
    solid_ratio = float(np.mean(a_small > 24))
    if trans_ratio > 0.05 and solid_ratio > 0.01:
        mask = a_small > 24
        method = "alpha"
    else:
        b = max(2, min(8, min(w, h) // 20))
        border = np.concatenate(
            [
                rgb[:b, :, :].reshape(-1, 3),
                rgb[-b:, :, :].reshape(-1, 3),
                rgb[:, :b, :].reshape(-1, 3),
                rgb[:, -b:, :].reshape(-1, 3),
            ],
            axis=0,
        )
        bg = np.median(border, axis=0)
        dist = np.sqrt(np.sum((rgb - bg[None, None, :]) ** 2, axis=2))
        b_dist = np.sqrt(np.sum((border - bg[None, :]) ** 2, axis=1))
        thresh = max(22.0, float(np.percentile(b_dist, 92)) + 14.0)
        mask = dist > thresh
        cov = float(np.mean(mask))
        if cov < 0.01 or cov > 0.96:
            thresh = float(np.percentile(dist, 68))
            mask = dist > max(thresh, 8.0)
        method = "border_bg_dist"

    ys, xs = np.where(mask)
    if len(xs) == 0:
        return rgb, np.ones((h, w), dtype=bool), (0, 0, w, h), method
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    return rgb, mask, (x0, y0, x1, y1), method


def _canonical_canvas(rgb, mask, bbox, canvas_size: int = 256, inner_max: int = 220):
    x0, y0, x1, y1 = bbox
    crop_m = mask[y0:y1, x0:x1]
    crop_rgb = rgb[y0:y1, x0:x1, :]
    cw = max(1, x1 - x0)
    ch = max(1, y1 - y0)
    scale = float(inner_max) / float(max(cw, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    m_pil = _pil.fromarray((crop_m.astype(np.uint8) * 255)).resize((nw, nh), _pil.NEAREST)
    r_pil = _pil.fromarray(np.clip(crop_rgb, 0, 255).astype(np.uint8)).resize((nw, nh), _pil.BILINEAR)

    m_out = np.zeros((canvas_size, canvas_size), dtype=bool)
    r_out = np.zeros((canvas_size, canvas_size, 3), dtype=np.float32)
    ox = (canvas_size - nw) // 2
    oy = (canvas_size - nh) // 2
    m_out[oy : oy + nh, ox : ox + nw] = np.asarray(m_pil, dtype=np.uint8) > 127
    r_out[oy : oy + nh, ox : ox + nw, :] = np.asarray(r_pil, dtype=np.float32)
    return r_out, m_out, float(cw) / float(ch)


def _dilate_bin(mask, radius: int = 2):
    out = mask.copy()
    h, w = mask.shape
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            if dx == 0 and dy == 0:
                continue
            shifted = np.zeros_like(mask)
            sy0 = max(0, dy)
            sy1 = min(h, h + dy)
            sx0 = max(0, dx)
            sx1 = min(w, w + dx)
            shifted[sy0:sy1, sx0:sx1] = mask[sy0 - dy : sy1 - dy, sx0 - dx : sx1 - dx]
            out |= shifted
    return out


def _erode_bin(mask, radius: int = 1):
    return ~_dilate_bin(~mask, radius)


def _band_widths(mask):
    ys, xs = np.where(mask)
    if len(ys) == 0:
        return [0.0, 0.0, 0.0]
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    total_w = max(1.0, float(xs.max() - xs.min() + 1))
    h = max(3, y1 - y0)
    bands = []
    for i in range(3):
        by0 = y0 + (h * i) // 3
        by1 = y0 + (h * (i + 1)) // 3
        sub = mask[by0:max(by0 + 1, by1), :]
        row_sums = np.sum(sub, axis=1)
        bands.append(round(float(np.mean(row_sums)) / total_w * 100.0, 2))
    return bands


def _symmetry_score(mask):
    ys, xs = np.where(mask)
    if len(xs) == 0:
        return 0.0
    sub = mask[int(ys.min()) : int(ys.max()) + 1, int(xs.min()) : int(xs.max()) + 1]
    flipped = sub[:, ::-1]
    inter = float(np.sum(sub & flipped))
    union = float(np.sum(sub | flipped))
    return round(100.0 * inter / max(union, 1.0), 2)


def cmd_shape_match(parsed):
    # paths[0] = render (B), paths[1] = reference (A)
    render_path, ref_path = parsed["paths"][0], parsed["paths"][1]
    img_b, meta_b = _load_image(render_path)
    img_a, meta_a = _load_image(ref_path)

    rgb_a, mask_a, bbox_a, meth_a = _extract_silhouette(img_a, min(parsed["max_side"], 512))
    rgb_b, mask_b, bbox_b, meth_b = _extract_silhouette(img_b, min(parsed["max_side"], 512))

    can_rgb_a, can_m_a, ar_a = _canonical_canvas(rgb_a, mask_a, bbox_a)
    can_rgb_b, can_m_b, ar_b = _canonical_canvas(rgb_b, mask_b, bbox_b)

    inter = float(np.sum(can_m_a & can_m_b))
    union = float(np.sum(can_m_a | can_m_b))
    iou_pct = round(100.0 * inter / max(union, 1.0), 2)

    # Contour F1 within 3px tolerance
    edge_a = can_m_a & (~_erode_bin(can_m_a, 1))
    edge_b = can_m_b & (~_erode_bin(can_m_b, 1))
    tol_a = _dilate_bin(edge_a, 3)
    tol_b = _dilate_bin(edge_b, 3)
    prec = float(np.sum(edge_b & tol_a)) / max(float(np.sum(edge_b)), 1.0)
    rec = float(np.sum(edge_a & tol_b)) / max(float(np.sum(edge_a)), 1.0)
    contour_f1_pct = round(100.0 * (2.0 * prec * rec / max(prec + rec, 1e-6)), 2)

    ar_delta_pct = round((ar_b - ar_a) / max(ar_a, 1e-4) * 100.0, 2)
    bands_a = _band_widths(can_m_a)
    bands_b = _band_widths(can_m_b)
    band_names = ("top", "middle", "bottom")
    band_names_ar = {"top": "الثلث العلوي", "middle": "الثلث الأوسط", "bottom": "الثلث السفلي"}
    band_deltas = {
        band_names[i]: round(bands_b[i] - bands_a[i], 2) for i in range(3)
    }

    sym_ref = _symmetry_score(can_m_a)
    sym_ren = _symmetry_score(can_m_b)

    # Regional RGB difference on overlapping foreground pixels
    both = can_m_a & can_m_b
    if np.any(both):
        mean_rgb_diff = float(np.mean(np.abs(can_rgb_b[both] - can_rgb_a[both])))
        color_match_pct = round(max(0.0, 100.0 - (mean_rgb_diff / 255.0) * 100.0), 2)
    else:
        color_match_pct = 0.0

    band_err_avg = float(np.mean([abs(v) for v in band_deltas.values()]))
    band_score = max(0.0, 100.0 - band_err_avg * 2.5)
    ar_score = max(0.0, 100.0 - abs(ar_delta_pct) * 2.0)
    shape_score = round(
        0.45 * iou_pct + 0.25 * contour_f1_pct + 0.20 * band_score + 0.10 * ar_score, 1
    )

    hints_ar = []
    hints_en = []
    if ar_delta_pct > 8.0:
        hints_ar.append(f"المجسم أعرض/أقصر من المرجع بنسبة {abs(ar_delta_pct):.1f}% — ارفع الارتفاع أو قلّل العرض.")
        hints_en.append(f"Render is {abs(ar_delta_pct):.1f}% wider/shorter than reference — increase height or narrow width.")
    elif ar_delta_pct < -8.0:
        hints_ar.append(f"المجسم أنحف/أطول من المرجع بنسبة {abs(ar_delta_pct):.1f}% — وسّع العرض أو قلّل الارتفاع.")
        hints_en.append(f"Render is {abs(ar_delta_pct):.1f}% narrower/taller than reference — widen body or reduce height.")
    for bkey, dv in band_deltas.items():
        if abs(dv) >= 8.0:
            dir_ar = "أعرض" if dv > 0 else "أضيق"
            dir_en = "wider" if dv > 0 else "narrower"
            hints_ar.append(f"{band_names_ar[bkey]} {dir_ar} من المرجع بـ {abs(dv):.1f} نقطة — عدّل مقاطع هذا الجزء.")
            hints_en.append(f"{bkey.title()} third is {abs(dv):.1f} pts {dir_en} than reference — adjust cross-sections here.")
    if sym_ref >= 85.0 and sym_ren < 82.0:
        hints_ar.append(f"المرجع متناظر ({sym_ref:.1f}%) بينما الرندر أقل تناظراً ({sym_ren:.1f}%) — شغّل mesh_retopo_sculpt بوضع enforce_symmetry.")
        hints_en.append(f"Reference is symmetric ({sym_ref:.1f}%) but render symmetry is {sym_ren:.1f}% — run mesh_retopo_sculpt enforce_symmetry.")
    if color_match_pct < 72.0:
        hints_ar.append(f"تطابق الألوان في مناطق المجسم {color_match_pct:.1f}% فقط — راجع لوحة الألوان والإضاءة.")
        hints_en.append(f"Foreground color match is {color_match_pct:.1f}% — adjust base albedo/lighting to match reference.")
    if not hints_ar:
        hints_ar.append("تطابق ممتاز في السيلويت والنسب مع المرجع.")
        hints_en.append("Strong silhouette and proportion match against reference.")

    grade = "excellent" if shape_score >= 85 else ("good" if shape_score >= 70 else ("fair" if shape_score >= 52 else "poor"))
    return {
        "ok": True,
        "script": SCRIPT_REL,
        "version": VERSION,
        "command": "shape_match",
        "generated_at": _now(),
        "engine": _engine(),
        "render": {"path": meta_b["path"], "name": meta_b["name"], "mask_method": meth_b},
        "reference": {"path": meta_a["path"], "name": meta_a["name"], "mask_method": meth_a},
        "shape_score_100": shape_score,
        "grade": grade,
        "grade_ar": GRADE_AR[grade],
        "metrics": {
            "silhouette_iou_pct": iou_pct,
            "contour_f1_pct": contour_f1_pct,
            "aspect_ratio_ref": round(ar_a, 3),
            "aspect_ratio_render": round(ar_b, 3),
            "aspect_delta_pct": ar_delta_pct,
            "vertical_profile_ref_pct": {"top": bands_a[0], "middle": bands_a[1], "bottom": bands_a[2]},
            "vertical_profile_render_pct": {"top": bands_b[0], "middle": bands_b[1], "bottom": bands_b[2]},
            "vertical_profile_delta_pts": band_deltas,
            "symmetry_ref_pct": sym_ref,
            "symmetry_render_pct": sym_ren,
            "foreground_color_match_pct": color_match_pct,
        },
        "correction_hints_ar": hints_ar,
        "correction_hints_en": hints_en,
    }


# --------------------------------------------------------------------------- #
# CLI
# --------------------------------------------------------------------------- #
HELP_PAYLOAD = {
    "ok": True,
    "script": SCRIPT_REL,
    "version": VERSION,
    "usage": [
        "python analyze.py analyze <image> [<image> ...] [--k 6] [--max-side 1280] [--compact]",
        "python analyze.py compare <image_a> <image_b> [--k 6] [--max-side 1280] [--compact]",
        "python analyze.py shape_match <render_b> <reference_a> [--max-side 1280] [--compact]",
        "python analyze.py palette <image> [--k 6] [--max-side 1280] [--compact]",
        "python analyze.py selftest [--compact]",
        "python analyze.py --help | --version",
    ],
    "commands": {
        "analyze": "full per-image QA metrics + palette + findings + heuristic quality score",
        "compare": "B against A: per-metric deltas and better/worse/similar verdicts",
        "shape_match": "render vs reference: silhouette IoU, contour F1, aspect delta, 3-band profile, symmetry & correction hints",
        "palette": "dominant colour palette only (k-means in RGB)",
        "selftest": "assert metric directions on synthetic in-memory images",
    },
    "metrics": [
        "brightness (mean/p05/p50/p95/std, 0-255 sRGB luma)",
        "clipping (dark/bright/near-dark/near-bright percentages)",
        "contrast (p95-p05, rms std)",
        "saturation (HSV-style mean/p95/gray share)",
        "color_balance (warm/green/blue/neutral shares, channel shares, cast)",
        "edges dx/dy (mean absolute gradients) + sharpness (Laplacian variance)",
        "content bbox + margins + background uniformity",
        "detail density (local-std share) + high-frequency energy",
        "tiling/texture-repeat risk (Hann-windowed FFT peak-to-median ratio)",
        "banding risk (plateau run length inside smooth regions)",
        "saliency centre + rule-of-thirds grid",
        "palette k colours with hex and share",
    ],
    "output": "single UTF-8 JSON document on stdout; errors are JSON with bilingual ar/en messages and exit code 2",
    "network": "none",
}


def _int_option(text, flag):
    try:
        return int(str(text).strip())
    except (TypeError, ValueError):
        raise Fatal(
            "INVALID_VALUE",
            f"قيمة غير صالحة للخيار {flag}: {text} — يجب أن تكون عدداً صحيحاً.",
            f"Invalid value for {flag}: {text} — expected an integer.",
        )


def parse_cli(argv):
    parsed = {
        "kind": "run",
        "command": None,
        "paths": [],
        "k": DEFAULT_K,
        "max_side": DEFAULT_MAX_SIDE,
        "compact": False,
    }
    if not argv:
        raise Fatal(
            "USAGE",
            "لا يوجد أمر. الاستخدام: python analyze.py analyze <image> | compare <a> <b> | palette <image> | selftest",
            "No command given. Usage: python analyze.py analyze <image> | compare <a> <b> | palette <image> | selftest",
        )
    first = str(argv[0])
    if first in ("--help", "-h", "help"):
        return {"kind": "help"}
    if first in ("--version", "-V", "version"):
        return {"kind": "version"}
    if first not in ("analyze", "compare", "shape_match", "palette", "selftest"):
        raise Fatal(
            "USAGE",
            f"أمر غير معروف: {first} — المتاح: analyze | compare | shape_match | palette | selftest.",
            f"Unknown command: {first} — available: analyze | compare | shape_match | palette | selftest.",
        )
    parsed["command"] = first
    index = 1
    while index < len(argv):
        argument = str(argv[index])
        if argument in ("--compact", "-c"):
            parsed["compact"] = True
        elif argument in ("--help", "-h"):
            return {"kind": "help"}
        elif argument.startswith("--k="):
            parsed["k"] = _int_option(argument[4:], "--k")
        elif argument == "--k":
            index += 1
            if index >= len(argv):
                raise Fatal(
                    "USAGE",
                    "الخيار --k يحتاج قيمة رقمية (مثال: --k 6).",
                    "Option --k needs a numeric value (e.g. --k 6).",
                )
            parsed["k"] = _int_option(argv[index], "--k")
        elif argument.startswith("--max-side="):
            parsed["max_side"] = _int_option(argument[len("--max-side="):], "--max-side")
        elif argument == "--max-side":
            index += 1
            if index >= len(argv):
                raise Fatal(
                    "USAGE",
                    "الخيار --max-side يحتاج قيمة رقمية (مثال: --max-side 1280).",
                    "Option --max-side needs a numeric value (e.g. --max-side 1280).",
                )
            parsed["max_side"] = _int_option(argv[index], "--max-side")
        elif argument.startswith("-") and argument != "-":
            raise Fatal(
                "USAGE",
                f"خيار غير معروف: {argument}. راجع --help.",
                f"Unknown option: {argument}. See --help.",
            )
        else:
            parsed["paths"].append(argument)
        index += 1
    if not (MIN_K <= parsed["k"] <= MAX_K):
        raise Fatal(
            "INVALID_VALUE",
            f"عدد الألوان k خارج المجال {MIN_K}..{MAX_K}: {parsed['k']}",
            f"Palette k outside {MIN_K}..{MAX_K}: {parsed['k']}",
        )
    if not (MIN_MAX_SIDE <= parsed["max_side"] <= MAX_MAX_SIDE):
        raise Fatal(
            "INVALID_VALUE",
            f"قيمة max-side خارج المجال {MIN_MAX_SIDE}..{MAX_MAX_SIDE}: {parsed['max_side']}",
            f"max-side outside {MIN_MAX_SIDE}..{MAX_MAX_SIDE}: {parsed['max_side']}",
        )
    command = parsed["command"]
    if command in ("compare", "shape_match"):
        if len(parsed["paths"]) != 2:
            raise Fatal(
                "USAGE",
                f"{command} يحتاج صورتين بالضبط: {command} <a> <b>.",
                f"{command} needs exactly two images: {command} <a> <b>.",
            )
    elif command == "palette":
        if len(parsed["paths"]) != 1:
            raise Fatal(
                "USAGE",
                "palette يحتاج صورة واحدة: palette <image>.",
                "palette needs exactly one image: palette <image>.",
            )
    elif command == "analyze":
        if len(parsed["paths"]) < 1:
            raise Fatal(
                "USAGE",
                "analyze يحتاج صورة واحدة على الأقل: analyze <image> [<image> ...].",
                "analyze needs at least one image: analyze <image> [<image> ...].",
            )
    else:
        if parsed["paths"]:
            raise Fatal(
                "USAGE",
                "selftest لا يقبل مسارات صور.",
                "selftest accepts no image paths.",
            )
    return parsed


def main(argv) -> int:
    compact = False
    try:
        compact = "--compact" in argv or "-c" in argv
        parsed = parse_cli(argv)
        kind = parsed.get("kind")
        if kind == "help":
            _write(HELP_PAYLOAD, compact)
            return 0
        if kind == "version":
            _write(
                {
                    "ok": True,
                    "script": SCRIPT_REL,
                    "version": VERSION,
                    "python": sys.version.split()[0],
                    "executable": sys.executable,
                },
                compact,
            )
            return 0
        _load_deps()
        command = parsed["command"]
        if command == "analyze":
            payload = cmd_analyze(parsed)
        elif command == "compare":
            payload = cmd_compare(parsed)
        elif command == "shape_match":
            payload = cmd_shape_match(parsed)
        elif command == "palette":
            payload = cmd_palette(parsed)
        else:
            payload = cmd_selftest(parsed)
        _write(payload, compact)
        return 0 if payload.get("ok") else 2
    except Fatal as failure:
        _write(_error_payload(failure), compact)
        return 2
    except KeyboardInterrupt:
        _write(
            _error_payload(
                Fatal("INTERRUPTED", "تم إيقاف التحليل.", "Analysis was interrupted.")
            ),
            compact,
        )
        return 130
    except BaseException as exc:  # noqa: BLE001 - JSON errors are the contract
        _write(
            _error_payload(
                Fatal(
                    "INTERNAL_ERROR",
                    "خطأ داخلي غير متوقع أثناء التحليل — أعد المحاولة، وإن تكرر أرسل التفاصيل.",
                    "Unexpected internal error during analysis — retry, and share the detail if it persists.",
                    detail="".join(traceback.format_exception_only(type(exc), exc)).strip()
                    + "\n"
                    + traceback.format_exc(limit=3),
                )
            ),
            compact,
        )
        return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
