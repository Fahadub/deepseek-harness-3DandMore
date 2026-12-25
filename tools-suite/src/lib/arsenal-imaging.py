#!/usr/bin/env python3
"""
arsenal-imaging.py — Offline Pillow + NumPy computational imaging engine for the
DeepSeek Harness 250-Tool 3D & 2D Arsenal.

Zero stylistic lock-in: every generator takes open parameters (seed, palette/colors,
scale, slope rules, noise modes, lighting temperature, tile counts, dimensions).
"""
import json
import math
import os
import sys
import traceback
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def parse_hex(h, default=(180, 175, 165)):
    if not isinstance(h, str):
        return default
    s = h.strip().lstrip("#")
    if len(s) == 6:
        try:
            return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))
        except ValueError:
            pass
    return default


def resolve_out(workspace, rel_path, default_rel):
    p = rel_path or default_rel
    abs_p = p if os.path.isabs(p) else os.path.abspath(os.path.join(workspace, p))
    ws_abs = os.path.abspath(workspace)
    if not abs_p.startswith(ws_abs):
        raise ValueError(f"Output path escapes workspace: {p}")
    os.makedirs(os.path.dirname(abs_p), exist_ok=True)
    return abs_p


def value_noise_2d(h, w, scale=8.0, seed=42, octaves=5, persistence=0.5, lacunarity=2.0, mode="fbm"):
    rng = np.random.default_rng(int(seed))
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    total = np.zeros((h, w), dtype=np.float32)
    amp = 1.0
    freq = max(1.0, float(scale))
    norm = 0.0
    for _ in range(max(1, min(10, int(octaves)))):
        gh = max(2, int(math.ceil(freq)) + 2)
        gw = max(2, int(math.ceil(freq)) + 2)
        grid = rng.random((gh, gw), dtype=np.float32)
        # Tileable wrapping on grid edges
        grid[-1, :] = grid[0, :]
        grid[:, -1] = grid[:, 0]
        fx = (xx / max(1, w)) * freq
        fy = (yy / max(1, h)) * freq
        x0 = np.floor(fx).astype(np.int32) % (gw - 1)
        y0 = np.floor(fy).astype(np.int32) % (gh - 1)
        x1 = (x0 + 1) % (gw - 1)
        y1 = (y0 + 1) % (gh - 1)
        tx = fx - np.floor(fx)
        ty = fy - np.floor(fy)
        ux = tx * tx * (3.0 - 2.0 * tx)
        uy = ty * ty * (3.0 - 2.0 * ty)
        v00 = grid[y0, x0]
        v10 = grid[y0, x1]
        v01 = grid[y1, x0]
        v11 = grid[y1, x1]
        layer = (v00 * (1 - ux) + v10 * ux) * (1 - uy) + (v01 * (1 - ux) + v11 * ux) * uy
        if mode == "ridged":
            layer = 1.0 - np.abs(layer * 2.0 - 1.0)
            layer = layer * layer
        elif mode == "billow":
            layer = np.abs(layer * 2.0 - 1.0)
        total += layer * amp
        norm += amp
        amp *= persistence
        freq *= lacunarity
    out = total / max(1e-6, norm)
    if mode == "terrace":
        steps = 7.0
        out = np.floor(out * steps) / steps + 0.15 * (out * steps - np.floor(out * steps)) / steps
    elif mode == "island":
        nx = (xx / max(1, w - 1)) * 2.0 - 1.0
        ny = (yy / max(1, h - 1)) * 2.0 - 1.0
        dist = np.clip(np.sqrt(nx * nx + ny * ny), 0.0, 1.0)
        mask = np.clip(1.0 - dist * dist * 1.15, 0.0, 1.0)
        out = out * mask
    elif mode == "crater":
        nx = (xx / max(1, w - 1)) * 2.0 - 1.0
        ny = (yy / max(1, h - 1)) * 2.0 - 1.0
        r = np.sqrt(nx * nx + ny * ny)
        rim = np.exp(-((r - 0.55) / 0.12) ** 2) * 0.45
        bowl = np.clip(1.0 - (r / 0.55) ** 2, 0.0, 1.0) * 0.35
        out = np.clip(out * 0.55 + rim - bowl + 0.25, 0.0, 1.0)
    mn, mx = float(out.min()), float(out.max())
    if mx - mn > 1e-6:
        out = (out - mn) / (mx - mn)
    return out


def sobel_normals(height_01, strength=2.5):
    gx = (np.roll(height_01, -1, axis=1) - np.roll(height_01, 1, axis=1)) * 0.5 * strength
    gy = (np.roll(height_01, -1, axis=0) - np.roll(height_01, 1, axis=0)) * 0.5 * strength
    nz = np.ones_like(height_01)
    length = np.sqrt(gx * gx + gy * gy + nz * nz) + 1e-6
    nx = (-gx / length) * 0.5 + 0.5
    ny = (-gy / length) * 0.5 + 0.5
    nzn = (nz / length) * 0.5 + 0.5
    rgb = np.stack([nx, ny, nzn], axis=-1)
    return np.clip(rgb * 255.0, 0, 255).astype(np.uint8)


def op_heightmap(req):
    size = max(32, min(1024, int(req.get("size", 256))))
    mode = str(req.get("mode", "fbm"))
    octaves = int(req.get("octaves", 6))
    scale = float(req.get("scale", 5.0))
    seed = int(req.get("seed", 1337))
    hm = value_noise_2d(size, size, scale=scale, seed=seed, octaves=octaves, mode=mode)
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/terrain/heightmap.png")
    Image.fromarray((hm * 255.0).astype(np.uint8), mode="L").save(out_png)
    out_json = out_png[:-4] + ".meta.json" if out_png.lower().endswith(".png") else out_png + ".meta.json"
    meta = {
        "size": size, "mode": mode, "octaves": octaves, "scale": scale, "seed": seed,
        "min": round(float(hm.min()), 4), "max": round(float(hm.max()), 4),
        "mean": round(float(hm.mean()), 4), "std": round(float(hm.std()), 4),
    }
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    return {"ok": True, "files": [out_png, out_json], "data": meta}


def op_hydraulic_erode(req):
    size = max(32, min(512, int(req.get("size", 192))))
    droplets = max(100, min(25000, int(req.get("droplets", 3000))))
    seed = int(req.get("seed", 77))
    in_png = req.get("input_png")
    if in_png:
        abs_in = in_png if os.path.isabs(in_png) else os.path.join(req["workspace"], in_png)
        if os.path.exists(abs_in):
            im = Image.open(abs_in).convert("L").resize((size, size))
            hm = np.asarray(im, dtype=np.float32) / 255.0
        else:
            hm = value_noise_2d(size, size, scale=4.5, seed=seed, octaves=6, mode="ridged")
    else:
        hm = value_noise_2d(size, size, scale=4.5, seed=seed, octaves=6, mode="ridged")

    flow = np.zeros_like(hm)
    sediment_map = np.zeros_like(hm)
    rng = np.random.default_rng(seed)
    inertia = 0.25
    erode_rate = float(req.get("erode_rate", 0.18))
    deposit_rate = float(req.get("deposit_rate", 0.22))
    evap = 0.04
    for _ in range(droplets):
        px = float(rng.uniform(1, size - 2))
        py = float(rng.uniform(1, size - 2))
        dx = dy = 0.0
        speed = 1.0
        water = 1.0
        sed = 0.0
        for _step in range(36):
            ix, iy = int(px), int(py)
            if ix < 1 or iy < 1 or ix >= size - 2 or iy >= size - 2:
                break
            gx = (hm[iy, ix + 1] - hm[iy, ix - 1]) * 0.5
            gy = (hm[iy + 1, ix] - hm[iy - 1, ix]) * 0.5
            dx = dx * inertia - gx * (1.0 - inertia)
            dy = dy * inertia - gy * (1.0 - inertia)
            ln = math.hypot(dx, dy)
            if ln < 1e-5:
                break
            dx /= ln
            dy /= ln
            nx, ny = px + dx, py + dy
            nix, niy = int(nx), int(ny)
            if nix < 1 or niy < 1 or nix >= size - 2 or niy >= size - 2:
                break
            h_old = hm[iy, ix]
            h_new = hm[niy, nix]
            dh = h_new - h_old
            cap = max(-dh * speed * water * 4.0, 0.002)
            if sed > cap or dh > 0:
                dep = min(dh, sed) if dh > 0 else (sed - cap) * deposit_rate
                sed -= dep
                hm[iy, ix] = min(1.0, hm[iy, ix] + dep)
                sediment_map[iy, ix] += dep
            else:
                er = min((cap - sed) * erode_rate, -dh)
                hm[iy, ix] = max(0.0, hm[iy, ix] - er)
                sed += er
            flow[iy, ix] += water * 0.1
            speed = math.sqrt(max(0.01, speed * speed + max(0.0, -dh) * 4.0))
            water *= (1.0 - evap)
            px, py = nx, ny

    # Thermal talus smoothing pass
    for _ in range(3):
        avg = (np.roll(hm, 1, 0) + np.roll(hm, -1, 0) + np.roll(hm, 1, 1) + np.roll(hm, -1, 1)) * 0.25
        diff = hm - avg
        hm -= np.where(np.abs(diff) > 0.035, diff * 0.25, 0.0)

    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/terrain/eroded_heightmap.png")
    flow_png = out_png[:-4] + "_flow.png" if out_png.lower().endswith(".png") else out_png + "_flow.png"
    Image.fromarray(np.clip(hm * 255.0, 0, 255).astype(np.uint8), "L").save(out_png)
    fmax = max(1e-5, float(np.percentile(flow, 98)))
    Image.fromarray(np.clip((flow / fmax) * 255.0, 0, 255).astype(np.uint8), "L").save(flow_png)
    return {
        "ok": True, "files": [out_png, flow_png],
        "data": {"size": size, "droplets": droplets, "sedimentTotal": round(float(sediment_map.sum()), 4), "maxFlow": round(fmax, 4)},
    }


def op_splatmap(req):
    size = max(32, min(512, int(req.get("size", 256))))
    seed = int(req.get("seed", 101))
    hm = value_noise_2d(size, size, scale=5.0, seed=seed, octaves=5, mode="fbm")
    gx = (np.roll(hm, -1, 1) - np.roll(hm, 1, 1)) * 0.5
    gy = (np.roll(hm, -1, 0) - np.roll(hm, 1, 0)) * 0.5
    slope = np.clip(np.sqrt(gx * gx + gy * gy) * 14.0, 0.0, 1.0)
    # R=low/sand/soil, G=grass/mid-flat, B=rock/steep, A=peak/snow/scree
    w_rock = np.clip((slope - 0.25) * 2.5, 0.0, 1.0)
    w_peak = np.clip((hm - 0.72) * 3.5, 0.0, 1.0) * (1.0 - w_rock * 0.5)
    w_low = np.clip((0.28 - hm) * 3.5, 0.0, 1.0) * (1.0 - w_rock)
    w_mid = np.clip(1.0 - (w_rock + w_peak + w_low), 0.0, 1.0)
    s = w_low + w_mid + w_rock + w_peak + 1e-6
    rgba = np.stack([w_low / s, w_mid / s, w_rock / s, w_peak / s], axis=-1)
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/terrain/splatmap_rgba.png")
    Image.fromarray(np.clip(rgba * 255.0, 0, 255).astype(np.uint8), "RGBA").save(out_png)
    return {
        "ok": True, "files": [out_png],
        "data": {"size": size, "channels": {"R": "low_ground", "G": "mid_flat", "B": "steep_rock", "A": "high_peak"},
                 "coverage": {"R": round(float((w_low / s).mean()), 3), "G": round(float((w_mid / s).mean()), 3), "B": round(float((w_rock / s).mean()), 3), "A": round(float((w_peak / s).mean()), 3)}},
    }


def op_road_carve(req):
    size = max(32, min(512, int(req.get("size", 256))))
    seed = int(req.get("seed", 55))
    road_width = float(req.get("road_width", 10.0))
    hm = value_noise_2d(size, size, scale=4.0, seed=seed, octaves=5)
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    pts = req.get("points")
    if not isinstance(pts, list) or len(pts) < 2:
        pts = [(0, int(size * 0.65)), (int(size * 0.35), int(size * 0.42)), (int(size * 0.7), int(size * 0.58)), (size - 1, int(size * 0.35))]
    else:
        pts = [(int(p[0] * (size - 1)) if p[0] <= 1.0 else int(p[0]), int(p[1] * (size - 1)) if p[1] <= 1.0 else int(p[1])) for p in pts]
    draw.line(pts, fill=255, width=max(2, int(road_width)))
    soft = np.asarray(mask.filter(ImageFilter.GaussianBlur(radius=max(2.0, road_width * 0.5))), dtype=np.float32) / 255.0
    road_elev = float(np.mean([hm[max(0, min(size - 1, y)), max(0, min(size - 1, x))] for x, y in pts]))
    carved = hm * (1.0 - soft) + road_elev * soft
    out_hm = resolve_out(req["workspace"], req.get("out_png"), "assets/terrain/road_carved_height.png")
    out_mask = out_hm[:-4] + "_mask.png" if out_hm.lower().endswith(".png") else out_hm + "_mask.png"
    Image.fromarray(np.clip(carved * 255.0, 0, 255).astype(np.uint8), "L").save(out_hm)
    Image.fromarray(np.clip(soft * 255.0, 0, 255).astype(np.uint8), "L").save(out_mask)
    return {"ok": True, "files": [out_hm, out_mask], "data": {"size": size, "roadElevation": round(road_elev, 4), "waypoints": len(pts)}}


def op_watershed(req):
    size = max(32, min(512, int(req.get("size", 192))))
    seed = int(req.get("seed", 88))
    hm = value_noise_2d(size, size, scale=4.0, seed=seed, octaves=5)
    water_level = float(req.get("water_level", 0.34))
    lake = (hm < water_level).astype(np.float32)
    # Gradient magnitude valleys = rivers
    gx = (np.roll(hm, -1, 1) - np.roll(hm, 1, 1)) * 0.5
    gy = (np.roll(hm, -1, 0) - np.roll(hm, 1, 0)) * 0.5
    lap = (np.roll(hm, 1, 0) + np.roll(hm, -1, 0) + np.roll(hm, 1, 1) + np.roll(hm, -1, 1)) * 0.25 - hm
    river = np.clip(lap * 35.0, 0.0, 1.0) * (1.0 - lake)
    shore = np.clip((water_level + 0.05 - hm) * 18.0, 0.0, 1.0) * (1.0 - lake)
    rgb = np.stack([lake, river, shore], axis=-1)
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/terrain/watershed_mask.png")
    Image.fromarray(np.clip(rgb * 255.0, 0, 255).astype(np.uint8), "RGB").save(out_png)
    return {"ok": True, "files": [out_png], "data": {"size": size, "waterLevel": water_level, "lakeRatio": round(float(lake.mean()), 4), "channels": "R=lake, G=river_valley, B=wet_shore"}}


def op_hdri_studio(req):
    w = max(64, min(1024, int(req.get("width", 512))))
    h = max(32, min(512, int(req.get("height", w // 2))))
    zenith = np.array(parse_hex(req.get("zenith_hex"), (72, 126, 206)), dtype=np.float32)
    horizon = np.array(parse_hex(req.get("horizon_hex"), (218, 224, 232)), dtype=np.float32)
    ground = np.array(parse_hex(req.get("ground_hex"), (96, 92, 84)), dtype=np.float32)
    sun_col = np.array(parse_hex(req.get("sun_hex"), (255, 244, 220)), dtype=np.float32)
    sun_elev = math.radians(float(req.get("sun_elevation_deg", 38.0)))
    sun_az = math.radians(float(req.get("sun_azimuth_deg", 125.0)))
    studio_lights = bool(req.get("studio_softboxes", False))

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    theta = (0.5 - yy / max(1, h - 1)) * math.pi  # +pi/2 zenith to -pi/2 nadir
    phi = (xx / max(1, w - 1)) * 2.0 * math.pi
    dx = np.cos(theta) * np.cos(phi)
    dy = np.sin(theta)
    dz = np.cos(theta) * np.sin(phi)

    sky_t = np.clip(dy, 0.0, 1.0) ** 0.55
    gnd_t = np.clip(-dy, 0.0, 1.0) ** 0.5
    img = np.zeros((h, w, 3), dtype=np.float32)
    for c in range(3):
        sky_c = horizon[c] * (1.0 - sky_t) + zenith[c] * sky_t
        gnd_c = horizon[c] * (1.0 - gnd_t) + ground[c] * gnd_t
        img[:, :, c] = np.where(dy >= 0, sky_c, gnd_c)

    if studio_lights:
        # Three neutral calibrated softbox panels (key, fill, rim)
        for lx, ly, lz, inten in [(0.7, 0.5, 0.5, 1.15), (-0.7, 0.35, 0.6, 0.65), (0.0, 0.6, -0.8, 0.85)]:
            ln = math.sqrt(lx * lx + ly * ly + lz * lz)
            dot = np.clip((dx * lx + dy * ly + dz * lz) / ln, 0.0, 1.0)
            box = np.clip((dot - 0.86) * 8.0, 0.0, 1.0) * inten * 255.0
            for c in range(3):
                img[:, :, c] = np.clip(img[:, :, c] + box, 0, 255)
    else:
        sx, sy, sz = math.cos(sun_elev) * math.cos(sun_az), math.sin(sun_elev), math.cos(sun_elev) * math.sin(sun_az)
        dot = np.clip(dx * sx + dy * sy + dz * sz, 0.0, 1.0)
        disc = np.power(dot, 220.0) * 1.4 + np.power(dot, 16.0) * 0.35
        for c in range(3):
            img[:, :, c] = np.clip(img[:, :, c] + disc * sun_col[c], 0, 255)

    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/lighting/env_hdri_preview.png")
    Image.fromarray(img.astype(np.uint8), "RGB").save(out_png)
    return {"ok": True, "files": [out_png], "data": {"width": w, "height": h, "studioSoftboxes": studio_lights, "sunElevationDeg": float(req.get("sun_elevation_deg", 38.0))}}


def op_color_lut(req):
    n = max(8, min(33, int(req.get("lut_size", 17))))
    contrast = float(req.get("contrast", 1.05))
    saturation = float(req.get("saturation", 1.0))
    warmth = float(req.get("warmth", 0.0))  # -0.3 cool .. +0.3 warm
    gamma = float(req.get("gamma", 1.0))
    out_cube = resolve_out(req["workspace"], req.get("out_cube"), "assets/lighting/grade.cube")
    lines = [
        'TITLE "DeepSeek Harness Custom Grade LUT"',
        f"LUT_3D_SIZE {n}",
        "DOMAIN_MIN 0.0 0.0 0.0",
        "DOMAIN_MAX 1.0 1.0 1.0",
    ]
    for b in range(n):
        for g in range(n):
            for r in range(n):
                rf, gf, bf = r / (n - 1), g / (n - 1), b / (n - 1)
                rf, gf, bf = rf ** gamma, gf ** gamma, bf ** gamma
                rf = (rf - 0.5) * contrast + 0.5
                gf = (gf - 0.5) * contrast + 0.5
                bf = (bf - 0.5) * contrast + 0.5
                lum = 0.2126 * rf + 0.7152 * gf + 0.0722 * bf
                rf = lum + (rf - lum) * saturation + warmth * 0.12
                gf = lum + (gf - lum) * saturation + warmth * 0.03
                bf = lum + (bf - lum) * saturation - warmth * 0.12
                lines.append(f"{max(0.0, min(1.0, rf)):.5f} {max(0.0, min(1.0, gf)):.5f} {max(0.0, min(1.0, bf)):.5f}")
    with open(out_cube, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    return {"ok": True, "files": [out_cube], "data": {"lutSize": n, "entries": n * n * n, "contrast": contrast, "saturation": saturation, "warmth": warmth}}


def op_seamless_tile(req):
    size = max(32, min(1024, int(req.get("size", 256))))
    seed = int(req.get("seed", 12))
    in_png = req.get("input_png")
    if in_png:
        abs_in = in_png if os.path.isabs(in_png) else os.path.join(req["workspace"], in_png)
        if os.path.exists(abs_in):
            src = np.asarray(Image.open(abs_in).convert("RGB").resize((size, size)), dtype=np.float32)
        else:
            src = None
    else:
        src = None
    if src is None:
        base_col = np.array(parse_hex(req.get("base_hex"), (148, 138, 124)), dtype=np.float32)
        n1 = value_noise_2d(size, size, scale=float(req.get("scale", 8.0)), seed=seed, octaves=5)
        src = np.clip(base_col[None, None, :] * (0.78 + 0.44 * n1[:, :, None]), 0, 255)
    # Mirror-free half-shift cross-fade with cosine diamond window
    shifted = np.roll(np.roll(src, size // 2, axis=0), size // 2, axis=1)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    wx = 0.5 - 0.5 * np.cos(2.0 * math.pi * xx / size)
    wy = 0.5 - 0.5 * np.cos(2.0 * math.pi * yy / size)
    w = (wx * wy)[:, :, None]
    out = src * w + shifted * (1.0 - w)
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/textures/seamless_tile.png")
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB").save(out_png)
    edge_diff = float(np.abs(out[0, :, :] - out[-1, :, :]).mean() + np.abs(out[:, 0, :] - out[:, -1, :]).mean()) * 0.5
    return {"ok": True, "files": [out_png], "data": {"size": size, "seamMeanDelta": round(edge_diff, 3)}}


def op_height_to_pbr(req):
    size = max(32, min(1024, int(req.get("size", 256))))
    strength = float(req.get("normal_strength", 3.0))
    seed = int(req.get("seed", 33))
    in_png = req.get("input_png")
    if in_png:
        abs_in = in_png if os.path.isabs(in_png) else os.path.join(req["workspace"], in_png)
        if os.path.exists(abs_in):
            hm = np.asarray(Image.open(abs_in).convert("L").resize((size, size)), dtype=np.float32) / 255.0
        else:
            hm = value_noise_2d(size, size, scale=8.0, seed=seed, octaves=5)
    else:
        hm = value_noise_2d(size, size, scale=8.0, seed=seed, octaves=5)

    out_dir = resolve_out(req["workspace"], os.path.join(req.get("out_dir", "assets/textures/pbr_derived"), "normal.png"), "assets/textures/pbr_derived/normal.png")
    base_dir = os.path.dirname(out_dir)
    normal_p = os.path.join(base_dir, "normal.png")
    rough_p = os.path.join(base_dir, "roughness.png")
    ao_p = os.path.join(base_dir, "ao.png")
    Image.fromarray(sobel_normals(hm, strength=strength), "RGB").save(normal_p)
    blur = np.asarray(Image.fromarray((hm * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(radius=4)), dtype=np.float32) / 255.0
    ao = np.clip(0.55 + (hm - blur) * 1.8 + hm * 0.35, 0.15, 1.0)
    rough = np.clip(float(req.get("base_roughness", 0.65)) + (0.5 - hm) * 0.35, 0.08, 0.98)
    Image.fromarray((rough * 255).astype(np.uint8), "L").save(rough_p)
    Image.fromarray((ao * 255).astype(np.uint8), "L").save(ao_p)
    return {"ok": True, "files": [normal_p, rough_p, ao_p], "data": {"size": size, "normalStrength": strength}}


def op_channel_pack(req):
    size = max(32, min(1024, int(req.get("size", 256))))
    def load_ch(p, default_val):
        if p:
            ab = p if os.path.isabs(p) else os.path.join(req["workspace"], p)
            if os.path.exists(ab):
                return np.asarray(Image.open(ab).convert("L").resize((size, size)), dtype=np.uint8)
        return np.full((size, size), int(max(0, min(255, round(default_val * 255)))), dtype=np.uint8)
    r = load_ch(req.get("ao_png"), float(req.get("default_ao", 1.0)))
    g = load_ch(req.get("roughness_png"), float(req.get("default_roughness", 0.65)))
    b = load_ch(req.get("metallic_png"), float(req.get("default_metallic", 0.0)))
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/textures/packed_orm.png")
    Image.fromarray(np.stack([r, g, b], axis=-1), "RGB").save(out_png)
    return {"ok": True, "files": [out_png], "data": {"size": size, "layout": "R=AO, G=Roughness, B=Metallic (linear)"}}


def op_wear_mask(req):
    size = max(32, min(1024, int(req.get("size", 256))))
    seed = int(req.get("seed", 99))
    hm = value_noise_2d(size, size, scale=7.0, seed=seed, octaves=5)
    blur = np.asarray(Image.fromarray((hm * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(radius=3)), dtype=np.float32) / 255.0
    curv = hm - blur
    edge_wear = np.clip(curv * 4.5 + 0.15, 0.0, 1.0)
    dirt_cavity = np.clip(-curv * 4.5 + 0.1, 0.0, 1.0)
    top_dust = np.clip(value_noise_2d(size, size, scale=4.0, seed=seed + 7, octaves=4) * 0.8 + hm * 0.3, 0.0, 1.0)
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/textures/wear_mask_rgb.png")
    Image.fromarray(np.clip(np.stack([edge_wear, dirt_cavity, top_dust], axis=-1) * 255, 0, 255).astype(np.uint8), "RGB").save(out_png)
    return {"ok": True, "files": [out_png], "data": {"size": size, "channels": "R=edge_wear, G=cavity_dirt, B=top_dust"}}


def op_decal_sheet(req):
    size = max(128, min(1024, int(req.get("size", 512))))
    cols = max(2, min(4, int(req.get("cols", 2))))
    cell = size // cols
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    col = parse_hex(req.get("color_hex"), (62, 58, 54))
    rng = np.random.default_rng(int(req.get("seed", 19)))
    manifest = []
    kinds = ["crack", "stain", "scorch", "tracks"]
    for idx in range(cols * cols):
        cx, cy = (idx % cols) * cell, (idx // cols) * cell
        kind = kinds[idx % len(kinds)]
        mx, my = cx + cell // 2, cy + cell // 2
        if kind == "crack":
            for _ in range(7):
                ang = float(rng.uniform(0, 2 * math.pi))
                pts = [(mx, my)]
                x, y = float(mx), float(my)
                for step in range(5):
                    ang += float(rng.uniform(-0.45, 0.45))
                    x += math.cos(ang) * (cell * 0.08)
                    y += math.sin(ang) * (cell * 0.08)
                    pts.append((int(x), int(y)))
                draw.line(pts, fill=(*col, 220), width=max(1, cell // 64))
        elif kind == "stain":
            for _ in range(12):
                ox, oy = int(rng.integers(-cell // 4, cell // 4)), int(rng.integers(-cell // 4, cell // 4))
                r = int(rng.integers(cell // 10, cell // 4))
                draw.ellipse((mx + ox - r, my + oy - r, mx + ox + r, my + oy + r), fill=(*col, 85))
        elif kind == "scorch":
            for r in range(cell // 3, 4, -max(2, cell // 20)):
                a = int(170 * (1.0 - r / (cell / 3.0)))
                draw.ellipse((mx - r, my - r, mx + r, my + r), fill=(*col, a))
        else:
            for lane in (-cell // 5, cell // 5):
                for seg in range(cx + cell // 6, cx + cell - cell // 6, max(6, cell // 14)):
                    draw.rectangle((seg, my + lane - 4, seg + cell // 22, my + lane + 4), fill=(*col, 175))
        manifest.append({"index": idx, "kind": kind, "uv": [cx / size, cy / size, cell / size, cell / size]})
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/textures/decal_atlas.png")
    out_json = out_png[:-4] + ".json" if out_png.lower().endswith(".png") else out_png + ".json"
    img.save(out_png)
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump({"size": size, "cols": cols, "decals": manifest}, f, indent=2)
    return {"ok": True, "files": [out_png, out_json], "data": {"size": size, "count": len(manifest)}}


def op_anisotropic_flow(req):
    size = max(32, min(512, int(req.get("size", 256))))
    pattern = str(req.get("pattern", "radial"))  # radial | brushed | woven | wood
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size - 0.5
    if pattern == "radial":
        ang = np.arctan2(yy, xx) + math.pi * 0.5
    elif pattern == "woven":
        ang = np.where(((np.floor((xx + 0.5) * 16) + np.floor((yy + 0.5) * 16)) % 2) == 0, 0.0, math.pi * 0.5)
    elif pattern == "wood":
        r = np.sqrt(xx * xx * 4.0 + yy * yy * 0.4)
        ang = np.sin(r * 25.0) * 0.35
    else:
        ang = np.zeros_like(xx) + value_noise_2d(size, size, scale=12.0, seed=7, octaves=2) * 0.15
    tx = np.cos(ang) * 0.5 + 0.5
    ty = np.sin(ang) * 0.5 + 0.5
    tz = np.full_like(tx, 0.5)
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/textures/anisotropic_flow.png")
    Image.fromarray(np.clip(np.stack([tx, ty, tz], axis=-1) * 255, 0, 255).astype(np.uint8), "RGB").save(out_png)
    return {"ok": True, "files": [out_png], "data": {"size": size, "pattern": pattern}}


def op_sss_thickness(req):
    size = max(32, min(512, int(req.get("size", 256))))
    seed = int(req.get("seed", 44))
    hm = value_noise_2d(size, size, scale=5.0, seed=seed, octaves=4)
    thickness = np.clip(1.0 - hm * 0.75, 0.1, 1.0)
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/textures/sss_thickness.png")
    Image.fromarray((thickness * 255).astype(np.uint8), "L").save(out_png)
    return {"ok": True, "files": [out_png], "data": {"size": size, "meanThickness": round(float(thickness.mean()), 3)}}


def op_vfx_flipbook(req):
    grid = max(2, min(8, int(req.get("grid", 4))))
    cell = max(32, min(128, int(req.get("cell_size", 64))))
    kind = str(req.get("kind", "smoke"))  # smoke | fire | splash | sparks | burst | ripple
    col = parse_hex(req.get("color_hex"), (245, 162, 72) if kind in ("fire", "sparks") else (210, 218, 224))
    w = grid * cell
    sheet = Image.new("RGBA", (w, w), (0, 0, 0, 0))
    rng = np.random.default_rng(int(req.get("seed", 202)))
    total = grid * grid
    for i in range(total):
        t = i / max(1, total - 1)
        frame = Image.new("RGBA", (cell, cell), (0, 0, 0, 0))
        d = ImageDraw.Draw(frame)
        cx, cy = cell // 2, cell // 2
        fade = math.sin(t * math.pi)
        if kind == "ripple":
            rad = int(cell * (0.1 + 0.38 * t))
            d.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), outline=(*col, int(230 * (1 - t))), width=max(2, cell // 18))
        elif kind == "sparks":
            for k in range(10):
                ang = (k / 10.0) * 2 * math.pi + float(rng.uniform(-0.2, 0.2))
                dist = cell * (0.08 + 0.38 * t)
                px, py = int(cx + math.cos(ang) * dist), int(cy + math.sin(ang) * dist)
                r = max(1, int(cell * 0.05 * (1 - t * 0.6)))
                d.ellipse((px - r, py - r, px + r, py + r), fill=(*col, int(255 * fade)))
        else:
            puffs = 7
            for k in range(puffs):
                ang = k * 1.9 + t * 0.9
                dist = cell * (0.06 + 0.22 * t)
                px = int(cx + math.cos(ang) * dist)
                py = int(cy + math.sin(ang) * dist - (t * cell * 0.18 if kind in ("fire", "smoke") else 0))
                rad = max(3, int(cell * (0.12 + 0.18 * math.sin(t * math.pi))))
                d.ellipse((px - rad, py - rad, px + rad, py + rad), fill=(*col, int(190 * fade)))
            frame = frame.filter(ImageFilter.GaussianBlur(radius=max(1.0, cell * 0.04)))
        sheet.paste(frame, ((i % grid) * cell, (i // grid) * cell))
    out_png = resolve_out(req["workspace"], req.get("out_png"), f"assets/vfx/{kind}_flipbook_{grid}x{grid}.png")
    sheet.save(out_png)
    return {"ok": True, "files": [out_png], "data": {"grid": grid, "frames": total, "cellSize": cell, "kind": kind}}


def op_impostor_sheet(req):
    angles = max(4, min(16, int(req.get("angles", 8))))
    cell = max(32, min(128, int(req.get("cell_size", 64))))
    col = parse_hex(req.get("color_hex"), (116, 146, 98))
    sheet = Image.new("RGBA", (angles * cell, cell), (0, 0, 0, 0))
    for i in range(angles):
        frame = Image.new("RGBA", (cell, cell), (0, 0, 0, 0))
        d = ImageDraw.Draw(frame)
        shade = 0.78 + 0.22 * math.cos((i / angles) * 2 * math.pi)
        c = tuple(int(max(0, min(255, ch * shade))) for ch in col)
        d.ellipse((cell * 0.18, cell * 0.12, cell * 0.82, cell * 0.72), fill=(*c, 255))
        d.rectangle((cell * 0.44, cell * 0.62, cell * 0.56, cell * 0.92), fill=(92, 72, 54, 255))
        sheet.paste(frame, (i * cell, 0))
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/opt/octahedral_impostor.png")
    sheet.save(out_png)
    return {"ok": True, "files": [out_png], "data": {"angles": angles, "cellSize": cell, "atlasSize": [angles * cell, cell]}}


def op_sprite_pack(req):
    inputs = req.get("inputs") or []
    padding = max(0, min(16, int(req.get("padding", 2))))
    extrude = max(0, min(4, int(req.get("extrude", 1))))
    sprites = []
    for item in inputs:
        ab = item if os.path.isabs(item) else os.path.join(req["workspace"], item)
        if os.path.exists(ab):
            sprites.append((os.path.basename(ab), Image.open(ab).convert("RGBA")))
    if not sprites:
        # Synthesize 4 distinct demo sprites if none passed so tool always proves valid packing
        palette = [(186, 88, 72), (76, 142, 112), (82, 118, 178), (194, 156, 74)]
        for i, col in enumerate(palette):
            im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
            ImageDraw.Draw(im).rounded_rectangle((4, 4, 43, 43), radius=10, fill=(*col, 255))
            sprites.append((f"sprite_{i}.png", im))
    sprites.sort(key=lambda kv: max(kv[1].width, kv[1].height), reverse=True)
    # Shelf / Skyline deterministic packing
    total_area = sum((im.width + padding + extrude * 2) * (im.height + padding + extrude * 2) for _, im in sprites)
    atlas_w = 64
    while atlas_w * atlas_w < total_area * 1.35:
        atlas_w *= 2
    atlas_w = min(2048, max(atlas_w, max(im.width for _, im in sprites) + padding * 2 + extrude * 2))
    x = y = row_h = 0
    placements = []
    for name, im in sprites:
        bw = im.width + extrude * 2
        bh = im.height + extrude * 2
        if x + bw + padding > atlas_w:
            x = 0
            y += row_h + padding
            row_h = 0
        placements.append((name, im, x + extrude, y + extrude))
        x += bw + padding
        row_h = max(row_h, bh)
    atlas_h = 64
    while atlas_h < y + row_h + padding:
        atlas_h *= 2
    atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
    frames = {}
    for name, im, px, py in placements:
        atlas.paste(im, (px, py))
        if extrude > 0:
            # 1px edge extrusion to prevent bilinear tile bleeding
            top = im.crop((0, 0, im.width, 1))
            bot = im.crop((0, im.height - 1, im.width, im.height))
            atlas.paste(top, (px, py - 1))
            atlas.paste(bot, (px, py + im.height))
        frames[name] = {"frame": {"x": px, "y": py, "w": im.width, "h": im.height}, "pivot": {"x": 0.5, "y": 0.5}}
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/2d/atlas.png")
    out_json = out_png[:-4] + ".json" if out_png.lower().endswith(".png") else out_png + ".json"
    atlas.save(out_png)
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump({"meta": {"image": os.path.basename(out_png), "size": {"w": atlas_w, "h": atlas_h}, "extrude": extrude}, "frames": frames}, f, indent=2)
    return {"ok": True, "files": [out_png, out_json], "data": {"atlasSize": [atlas_w, atlas_h], "spriteCount": len(frames)}}


def op_sprite_slice(req):
    in_png = req.get("input_png")
    cols = max(1, int(req.get("cols", 2)))
    rows = max(1, int(req.get("rows", 2)))
    if in_png:
        ab = in_png if os.path.isabs(in_png) else os.path.join(req["workspace"], in_png)
        im = Image.open(ab).convert("RGBA") if os.path.exists(ab) else Image.new("RGBA", (128, 128), (120, 140, 160, 255))
    else:
        im = Image.new("RGBA", (128, 128), (120, 140, 160, 255))
    cw, ch = max(1, im.width // cols), max(1, im.height // rows)
    out_dir_rel = req.get("out_dir", "assets/2d/sliced")
    files = []
    slices = []
    idx = 0
    for r in range(rows):
        for c in range(cols):
            crop = im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
            p = resolve_out(req["workspace"], os.path.join(out_dir_rel, f"slice_{idx:03d}.png"), f"assets/2d/sliced/slice_{idx:03d}.png")
            crop.save(p)
            files.append(p)
            slices.append({"index": idx, "row": r, "col": c, "w": cw, "h": ch})
            idx += 1
    meta_p = resolve_out(req["workspace"], os.path.join(out_dir_rel, "slices.json"), "assets/2d/sliced/slices.json")
    with open(meta_p, "w", encoding="utf-8") as f:
        json.dump({"cols": cols, "rows": rows, "slices": slices}, f, indent=2)
    files.append(meta_p)
    return {"ok": True, "files": files, "data": {"count": len(slices), "cellSize": [cw, ch]}}


def op_sprite_normal_2d(req):
    in_png = req.get("input_png")
    strength = float(req.get("strength", 3.5))
    if in_png:
        ab = in_png if os.path.isabs(in_png) else os.path.join(req["workspace"], in_png)
        im = Image.open(ab).convert("RGBA") if os.path.exists(ab) else None
    else:
        im = None
    if im is None:
        im = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
        ImageDraw.Draw(im).ellipse((18, 18, 110, 110), fill=(180, 160, 140, 255))
    arr = np.asarray(im, dtype=np.float32) / 255.0
    alpha = arr[:, :, 3]
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    # Soft beveled distance estimate from alpha + luminance volume
    soft_a = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(radius=4)), dtype=np.float32) / 255.0
    height = (soft_a * 0.72 + lum * 0.28) * (alpha > 0.05)
    nrgb = sobel_normals(height, strength=strength)
    rgba = np.concatenate([nrgb, (alpha * 255).astype(np.uint8)[:, :, None]], axis=-1)
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/2d/sprite_normal.png")
    Image.fromarray(rgba, "RGBA").save(out_png)
    return {"ok": True, "files": [out_png], "data": {"size": [im.width, im.height], "strength": strength}}


def op_sprite_palette(req):
    in_png = req.get("input_png")
    pal_hex = req.get("palette") or ["#1e2229", "#4f5d75", "#8d99ae", "#d8c3a5", "#e8a87c", "#f4f1de"]
    pal = np.array([parse_hex(h) for h in pal_hex], dtype=np.float32)
    if in_png:
        ab = in_png if os.path.isabs(in_png) else os.path.join(req["workspace"], in_png)
        im = Image.open(ab).convert("RGBA") if os.path.exists(ab) else None
    else:
        im = None
    if im is None:
        im = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        for y in range(96):
            d.line((8, y, 88, y), fill=(int(50 + y * 2), int(90 + y * 1.4), int(140 - y * 0.6), 255))
    arr = np.asarray(im, dtype=np.float32)
    rgb = arr[:, :, :3]
    alpha = arr[:, :, 3:4]
    # Ordered Bayer 4x4 dithering
    bayer = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], dtype=np.float32) / 16.0 - 0.5) * 24.0
    bh, bw = rgb.shape[:2]
    dith = np.tile(bayer, (bh // 4 + 1, bw // 4 + 1))[:bh, :bw, None]
    work = np.clip(rgb + dith, 0, 255)
    dists = np.sum((work[:, :, None, :] - pal[None, None, :, :]) ** 2, axis=-1)
    idx = np.argmin(dists, axis=-1)
    quant = pal[idx]
    out_rgba = np.concatenate([quant, alpha], axis=-1).astype(np.uint8)
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/2d/sprite_quantized.png")
    Image.fromarray(out_rgba, "RGBA").save(out_png)
    return {"ok": True, "files": [out_png], "data": {"paletteCount": len(pal_hex), "size": [bw, bh]}}


def op_sprite_outline_shadow(req):
    in_png = req.get("input_png")
    outline_col = parse_hex(req.get("outline_hex"), (24, 22, 28))
    thickness = max(1, min(6, int(req.get("thickness", 2))))
    if in_png:
        ab = in_png if os.path.isabs(in_png) else os.path.join(req["workspace"], in_png)
        im = Image.open(ab).convert("RGBA") if os.path.exists(ab) else None
    else:
        im = None
    if im is None:
        im = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
        ImageDraw.Draw(im).rounded_rectangle((20, 14, 76, 74), radius=14, fill=(170, 132, 96, 255))
    w, h = im.size
    canvas = Image.new("RGBA", (w + thickness * 4, h + thickness * 4 + 12), (0, 0, 0, 0))
    # Contact ellipse shadow
    sd = ImageDraw.Draw(canvas)
    sd.ellipse((w * 0.22, h + thickness * 2 - 4, w * 0.78 + thickness * 4, h + thickness * 4 + 8), fill=(15, 18, 24, 96))
    alpha = im.split()[3]
    outline_img = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ox, oy = thickness * 2, thickness * 2
    solid = Image.new("RGBA", im.size, (*outline_col, 255))
    for dy in range(-thickness, thickness + 1):
        for dx in range(-thickness, thickness + 1):
            if dx * dx + dy * dy <= thickness * thickness + 1:
                outline_img.paste(solid, (ox + dx, oy + dy), alpha)
    canvas = Image.alpha_composite(canvas, outline_img)
    canvas.paste(im, (ox, oy), im)
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/2d/sprite_outlined.png")
    canvas.save(out_png)
    return {"ok": True, "files": [out_png], "data": {"size": list(canvas.size), "thickness": thickness}}


def op_sprite_isometric(req):
    tw = max(32, min(256, int(req.get("tile_width", 128))))
    th = tw // 2
    h_px = max(16, int(req.get("height_px", tw // 2)))
    top_c = parse_hex(req.get("top_hex"), (132, 166, 108))
    left_c = parse_hex(req.get("left_hex"), (102, 124, 84))
    right_c = parse_hex(req.get("right_hex"), (82, 98, 68))
    im = Image.new("RGBA", (tw, th + h_px), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    hw, hh = tw // 2, th // 2
    d.polygon([(hw, 0), (tw - 1, hh), (hw, th - 1), (0, hh)], fill=(*top_c, 255))
    d.polygon([(0, hh), (hw, th - 1), (hw, th - 1 + h_px), (0, hh + h_px)], fill=(*left_c, 255))
    d.polygon([(tw - 1, hh), (hw, th - 1), (hw, th - 1 + h_px), (tw - 1, hh + h_px)], fill=(*right_c, 255))
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/2d/isometric_block.png")
    im.save(out_png)
    return {"ok": True, "files": [out_png], "data": {"tileWidth": tw, "tileHeight": th, "heightPx": h_px, "ratio": "2:1"}}


def op_sprite_tween(req):
    frames = max(3, min(16, int(req.get("frames", 6))))
    motion = str(req.get("motion", "breathe"))  # breathe | squash_bounce | walk_bob
    size = max(32, min(192, int(req.get("size", 64))))
    col = parse_hex(req.get("color_hex"), (116, 148, 178))
    strip = Image.new("RGBA", (size * frames, size), (0, 0, 0, 0))
    for i in range(frames):
        phase = (i / frames) * 2.0 * math.pi
        sx = 1.0 + 0.1 * math.sin(phase) if motion != "walk_bob" else 1.0
        sy = 1.0 / sx
        by = int(math.sin(phase) * size * (0.08 if motion == "walk_bob" else 0.04))
        w = int(size * 0.56 * sx)
        h = int(size * 0.62 * sy)
        f = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        cx, cy = size // 2, size - h // 2 - 4 - max(0, by)
        ImageDraw.Draw(f).rounded_rectangle((cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2), radius=max(4, size // 8), fill=(*col, 255))
        strip.paste(f, (i * size, 0))
    out_png = resolve_out(req["workspace"], req.get("out_png"), f"assets/2d/tween_{motion}.png")
    strip.save(out_png)
    return {"ok": True, "files": [out_png], "data": {"frames": frames, "motion": motion, "frameSize": size}}


def op_sprite_paperdoll(req):
    size = max(32, min(256, int(req.get("size", 128))))
    layers = req.get("layers") or []
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    used = []
    for lyr in layers:
        p = lyr.get("png") if isinstance(lyr, dict) else str(lyr)
        ab = p if os.path.isabs(p) else os.path.join(req["workspace"], p)
        if os.path.exists(ab):
            im = Image.open(ab).convert("RGBA").resize((size, size))
            canvas = Image.alpha_composite(canvas, im)
            used.append(p)
    if not used:
        d = ImageDraw.Draw(canvas)
        body = parse_hex(req.get("body_hex"), (214, 178, 148))
        outfit = parse_hex(req.get("outfit_hex"), (74, 108, 134))
        accent = parse_hex(req.get("accent_hex"), (188, 144, 72))
        d.ellipse((size * 0.36, size * 0.12, size * 0.64, size * 0.38), fill=(*body, 255))
        d.rounded_rectangle((size * 0.30, size * 0.38, size * 0.70, size * 0.76), radius=10, fill=(*outfit, 255))
        d.rectangle((size * 0.30, size * 0.56, size * 0.70, size * 0.62), fill=(*accent, 255))
        used = ["procedural:body", "procedural:outfit", "procedural:accent"]
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/2d/paperdoll_composed.png")
    canvas.save(out_png)
    return {"ok": True, "files": [out_png], "data": {"size": size, "layers": used}}


def op_pixel_upscale(req):
    scale = max(2, min(8, int(req.get("scale", 2))))
    mode = str(req.get("mode", "epx"))  # nearest | epx
    in_png = req.get("input_png")
    if in_png:
        ab = in_png if os.path.isabs(in_png) else os.path.join(req["workspace"], in_png)
        im = Image.open(ab).convert("RGBA") if os.path.exists(ab) else None
    else:
        im = None
    if im is None:
        im = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        ImageDraw.Draw(im).polygon([(16, 3), (28, 16), (16, 29), (4, 16)], fill=(140, 172, 128, 255))
    if mode == "epx":
        # Genuine EPX/Scale2x edge-preserving pass (repeated for power-of-2 up to scale)
        cur = np.asarray(im, dtype=np.uint8)
        steps = 1 if scale <= 2 else (2 if scale <= 4 else 3)
        for _ in range(steps):
            h, w, c = cur.shape
            out = np.zeros((h * 2, w * 2, c), dtype=np.uint8)
            P = cur
            A = np.roll(P, 1, axis=0)
            B = np.roll(P, -1, axis=1)
            C = np.roll(P, 1, axis=1)
            D = np.roll(P, -1, axis=0)
            eq_CA = np.all(C == A, axis=-1) & np.any(C != D, axis=-1) & np.any(A != B, axis=-1)
            eq_AB = np.all(A == B, axis=-1) & np.any(A != C, axis=-1) & np.any(B != D, axis=-1)
            eq_DC = np.all(D == C, axis=-1) & np.any(D != B, axis=-1) & np.any(C != A, axis=-1)
            eq_BD = np.all(B == D, axis=-1) & np.any(B != A, axis=-1) & np.any(D != C, axis=-1)
            out[0::2, 0::2] = np.where(eq_CA[:, :, None], A, P)
            out[0::2, 1::2] = np.where(eq_AB[:, :, None], B, P)
            out[1::2, 0::2] = np.where(eq_DC[:, :, None], C, P)
            out[1::2, 1::2] = np.where(eq_BD[:, :, None], D, P)
            cur = out
        res_im = Image.fromarray(cur, "RGBA")
    else:
        res_im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    out_png = resolve_out(req["workspace"], req.get("out_png"), f"assets/2d/upscaled_{mode}_{scale}x.png")
    res_im.save(out_png)
    return {"ok": True, "files": [out_png], "data": {"inputSize": [im.width, im.height], "outputSize": [res_im.width, res_im.height], "mode": mode}}


def op_nine_slice(req):
    size = max(48, min(256, int(req.get("size", 96))))
    border = max(6, min(size // 3, int(req.get("border", 16))))
    radius = max(0, min(border, int(req.get("radius", 10))))
    fill_c = parse_hex(req.get("fill_hex"), (34, 38, 46))
    stroke_c = parse_hex(req.get("border_hex"), (188, 168, 126))
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((2, 2, size - 3, size - 3), radius=radius, fill=(*fill_c, 240), outline=(*stroke_c, 255), width=3)
    d.rounded_rectangle((7, 7, size - 8, size - 8), radius=max(2, radius - 4), outline=(*stroke_c, 110), width=1)
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/2d/ui_nine_slice.png")
    out_json = out_png[:-4] + ".json" if out_png.lower().endswith(".png") else out_png + ".json"
    im.save(out_png)
    meta = {"size": [size, size], "slice": {"left": border, "right": border, "top": border, "bottom": border}}
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    return {"ok": True, "files": [out_png, out_json], "data": meta}


def op_bitmap_font(req):
    chars = str(req.get("chars", "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+-:./!?"))
    cell = max(16, min(64, int(req.get("cell_size", 24))))
    cols = max(4, min(16, int(math.ceil(math.sqrt(len(chars))))))
    rows = int(math.ceil(len(chars) / cols))
    im = Image.new("RGBA", (cols * cell, rows * cell), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    fg = parse_hex(req.get("color_hex"), (248, 246, 240))
    glyphs = {}
    for i, ch in enumerate(chars):
        x, y = (i % cols) * cell, (i // cols) * cell
        d.text((x + cell // 4, y + cell // 5), ch, fill=(*fg, 255))
        glyphs[ch] = {"x": x, "y": y, "w": cell, "h": cell, "xadvance": int(cell * 0.72)}
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/2d/bitmap_font.png")
    out_json = out_png[:-4] + ".json" if out_png.lower().endswith(".png") else out_png + ".json"
    im.save(out_png)
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump({"cellSize": cell, "atlasSize": [im.width, im.height], "glyphs": glyphs}, f, indent=2)
    return {"ok": True, "files": [out_png, out_json], "data": {"glyphCount": len(glyphs), "atlasSize": [im.width, im.height]}}


def op_card_frame(req):
    w = max(128, min(512, int(req.get("width", 240))))
    h = max(180, min(720, int(req.get("height", 340))))
    bg = parse_hex(req.get("bg_hex"), (38, 42, 48))
    rim = parse_hex(req.get("border_hex"), (198, 174, 118))
    art_bg = parse_hex(req.get("art_hex"), (78, 96, 114))
    title = str(req.get("title", "Card Title"))
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((4, 4, w - 5, h - 5), radius=16, fill=(*bg, 255), outline=(*rim, 255), width=4)
    d.rounded_rectangle((16, 42, w - 16, int(h * 0.56)), radius=8, fill=(*art_bg, 255), outline=(*rim, 180), width=2)
    d.rounded_rectangle((16, int(h * 0.60), w - 16, h - 20), radius=8, fill=(24, 27, 32, 220), outline=(*rim, 120), width=1)
    d.text((20, 16), title[:26], fill=(244, 240, 232, 255))
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/2d/card_frame.png")
    im.save(out_png)
    return {"ok": True, "files": [out_png], "data": {"size": [w, h], "title": title}}


def op_parallax_layers(req):
    w = max(128, min(1024, int(req.get("width", 512))))
    h = max(64, min(512, int(req.get("height", 256))))
    count = max(2, min(5, int(req.get("layers", 3))))
    seed = int(req.get("seed", 303))
    base_hexes = req.get("palette") or ["#9bb4cc", "#68829b", "#455a6e", "#2d3b47", "#1e2830"]
    out_dir_rel = req.get("out_dir", "assets/2d/parallax")
    files = []
    for i in range(count):
        im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        col = parse_hex(base_hexes[i % len(base_hexes)])
        base_y = int(h * (0.35 + 0.14 * i))
        amp = h * (0.16 - 0.02 * i)
        pts = []
        for x in range(w):
            t = (x / w) * 2.0 * math.pi  # seamless horizontal wrap!
            y = base_y + amp * (0.55 * math.sin(t * (2 + i) + seed) + 0.3 * math.sin(t * (5 + i * 2) + seed * 1.7) + 0.15 * math.cos(t * (9 + i) + i))
            pts.append((x, int(max(8, min(h - 4, y)))))
        d.polygon([(0, h - 1)] + pts + [(w - 1, h - 1)], fill=(*col, 255))
        p = resolve_out(req["workspace"], os.path.join(out_dir_rel, f"layer_{i}.png"), f"assets/2d/parallax/layer_{i}.png")
        im.save(p)
        files.append(p)
    return {"ok": True, "files": files, "data": {"width": w, "height": h, "layers": count, "seamlessHorizontal": True}}


def op_seamless_2d_ground(req):
    tile = max(32, min(256, int(req.get("tile_size", 64))))
    variants = max(1, min(8, int(req.get("variants", 4))))
    base_c = np.array(parse_hex(req.get("base_hex"), (118, 138, 92)), dtype=np.float32)
    seed = int(req.get("seed", 404))
    sheet = Image.new("RGB", (tile * variants, tile))
    for i in range(variants):
        n = value_noise_2d(tile, tile, scale=6.0, seed=seed + i * 31, octaves=4)
        arr = np.clip(base_c[None, None, :] * (0.82 + 0.36 * n[:, :, None]), 0, 255).astype(np.uint8)
        sheet.paste(Image.fromarray(arr, "RGB"), (i * tile, 0))
    out_png = resolve_out(req["workspace"], req.get("out_png"), "assets/2d/ground_tiles.png")
    sheet.save(out_png)
    return {"ok": True, "files": [out_png], "data": {"tileSize": tile, "variants": variants}}


def op_wang_autotile(req):
    tile = max(16, min(128, int(req.get("tile_size", 32))))
    mode = str(req.get("mode", "16"))  # 16 (4-bit cardinal) | 47 (8-bit blob)
    fill_c = parse_hex(req.get("fill_hex"), (110, 146, 88))
    edge_c = parse_hex(req.get("edge_hex"), (164, 142, 108))
    bg_c = parse_hex(req.get("bg_hex"), (56, 62, 68))
    count = 47 if mode == "47" else 16
    cols = 8 if count == 47 else 4
    rows = int(math.ceil(count / cols))
    sheet = Image.new("RGBA", (cols * tile, rows * tile), (0, 0, 0, 0))
    masks = []
    # Bit order: 1=N, 2=E, 4=S, 8=W
    for idx in range(count):
        mask = idx if count == 16 else (idx % 16)
        im = Image.new("RGBA", (tile, tile), (*bg_c, 0))
        d = ImageDraw.Draw(im)
        m = max(3, tile // 5)
        x0 = 0 if (mask & 8) else m
        x1 = tile - 1 if (mask & 2) else tile - 1 - m
        y0 = 0 if (mask & 1) else m
        y1 = tile - 1 if (mask & 4) else tile - 1 - m
        d.rectangle((x0, y0, x1, y1), fill=(*fill_c, 255), outline=(*edge_c, 255), width=max(1, tile // 14))
        sheet.paste(im, ((idx % cols) * tile, (idx // cols) * tile))
        masks.append({"tileIndex": idx, "bitmask": mask, "col": idx % cols, "row": idx // cols})
    out_png = resolve_out(req["workspace"], req.get("out_png"), f"assets/2d/wang_autotile_{count}.png")
    out_json = out_png[:-4] + ".json" if out_png.lower().endswith(".png") else out_png + ".json"
    sheet.save(out_png)
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump({"mode": f"{count}-tile", "tileSize": tile, "cols": cols, "rows": rows, "bitOrder": "N=1,E=2,S=4,W=8", "tiles": masks}, f, indent=2)
    return {"ok": True, "files": [out_png, out_json], "data": {"count": count, "tileSize": tile, "sheetSize": [sheet.width, sheet.height]}}


def op_audit_pbr_tex(req):
    in_png = req.get("input_png")
    issues = []
    stats = {}
    if in_png:
        ab = in_png if os.path.isabs(in_png) else os.path.join(req["workspace"], in_png)
        if not os.path.exists(ab):
            return {"ok": False, "error": f"Texture not found: {in_png}"}
        im = Image.open(ab)
        w, h = im.size
        is_pot = (w & (w - 1) == 0) and (h & (h - 1) == 0)
        if not is_pot:
            issues.append(f"Non-power-of-two texture dimensions ({w}x{h}) break GPU mipmapping.")
        arr = np.asarray(im.convert("RGB"), dtype=np.float32) / 255.0
        lum = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]
        too_dark = float((lum < 0.03).mean())
        too_bright = float((lum > 0.90).mean())
        if too_dark > 0.25:
            issues.append(f"{too_dark * 100:.1f}% pixels below 0.03 reflectance (crushed albedo).")
        if too_bright > 0.25:
            issues.append(f"{too_bright * 100:.1f}% pixels above 0.90 reflectance (blown albedo).")
        vram_mb = round((w * h * 4 * 1.333) / (1024 * 1024), 3)
        stats = {"width": w, "height": h, "isPowerOfTwo": is_pot, "meanLuma": round(float(lum.mean()), 3), "estimatedVramMB": vram_mb}
    else:
        stats = {"note": "Pass input_png to inspect a specific PBR texture."}
    return {"ok": True, "files": [], "data": {"passed": len(issues) == 0, "issues": issues, "stats": stats}}


def op_audit_2d_art(req):
    in_png = req.get("input_png")
    issues = []
    metrics = {}
    if in_png:
        ab = in_png if os.path.isabs(in_png) else os.path.join(req["workspace"], in_png)
        if not os.path.exists(ab):
            return {"ok": False, "error": f"2D image not found: {in_png}"}
        im = Image.open(ab).convert("RGBA")
        arr = np.asarray(im, dtype=np.float32) / 255.0
        alpha = arr[:, :, 3]
        fg = alpha > 0.1
        lum = 0.2126 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
        contrast = float(np.std(lum[fg])) if np.any(fg) else float(np.std(lum))
        semi_alpha = float(((alpha > 0.02) & (alpha < 0.92)).mean())
        if contrast < 0.06:
            issues.append("Low tonal/value contrast — silhouette may read muddy.")
        if semi_alpha > 0.35:
            issues.append(f"High semi-transparent fringe ({semi_alpha * 100:.1f}%) — check for alpha haloing.")
        metrics = {"width": im.width, "height": im.height, "valueStd": round(contrast, 4), "semiAlphaRatio": round(semi_alpha, 4)}
    else:
        metrics = {"note": "Pass input_png to audit 2D artwork value contrast and alpha edges."}
    return {"ok": True, "files": [], "data": {"passed": len(issues) == 0, "issues": issues, "metrics": metrics}}


OPS = {
    "heightmap": op_heightmap,
    "hydraulic_erode": op_hydraulic_erode,
    "splatmap": op_splatmap,
    "road_carve": op_road_carve,
    "watershed": op_watershed,
    "hdri_studio": op_hdri_studio,
    "color_lut": op_color_lut,
    "seamless_tile": op_seamless_tile,
    "height_to_pbr": op_height_to_pbr,
    "channel_pack": op_channel_pack,
    "wear_mask": op_wear_mask,
    "decal_sheet": op_decal_sheet,
    "anisotropic_flow": op_anisotropic_flow,
    "sss_thickness": op_sss_thickness,
    "vfx_flipbook": op_vfx_flipbook,
    "impostor_sheet": op_impostor_sheet,
    "sprite_pack": op_sprite_pack,
    "sprite_slice": op_sprite_slice,
    "sprite_normal_2d": op_sprite_normal_2d,
    "sprite_palette": op_sprite_palette,
    "sprite_outline_shadow": op_sprite_outline_shadow,
    "sprite_isometric": op_sprite_isometric,
    "sprite_tween": op_sprite_tween,
    "sprite_paperdoll": op_sprite_paperdoll,
    "pixel_upscale": op_pixel_upscale,
    "nine_slice": op_nine_slice,
    "bitmap_font": op_bitmap_font,
    "card_frame": op_card_frame,
    "parallax_layers": op_parallax_layers,
    "seamless_2d_ground": op_seamless_2d_ground,
    "wang_autotile": op_wang_autotile,
    "audit_pbr_tex": op_audit_pbr_tex,
    "audit_2d_art": op_audit_2d_art,
}


def main():
    if len(sys.argv) < 2:
        print(json.dumps({"ok": False, "error": "Missing payload JSON path"}))
        return
    with open(sys.argv[1], "r", encoding="utf-8") as f:
        req = json.load(f)
    op = req.get("op", "")
    fn = OPS.get(op)
    if fn is None:
        print(json.dumps({"ok": False, "error": f"Unknown imaging op: {op}"}))
        return
    try:
        res = fn(req)
        print(json.dumps(res))
    except Exception as e:
        print(json.dumps({"ok": False, "error": str(e), "trace": traceback.format_exc()[-500:]}))


if __name__ == "__main__":
    main()
