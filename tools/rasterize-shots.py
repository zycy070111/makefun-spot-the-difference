#!/usr/bin/env python3
"""Paint recorded Double Take draw commands (tools/record-shots.mjs) to JPEGs.

    python3 tools/rasterize-shots.py

For each entry in shots.json this runs the game's own modules in Node with
a recording canvas context, then rasterizes the captured fills, strokes,
gradients and text with PIL at 2x supersampling. The staged states are the
same ones a browser opens via game/index.html?shot=... — no scene is
redrawn here, only the game's draw commands are painted.
"""
import json
import pathlib
import re
import subprocess

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
SS = 2
FONTS = {
    ("serif", True): "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    ("serif", False): "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
    ("sans", True): "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ("sans", False): "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
}
_font_cache = {}


def parse_color(c, alpha=1.0):
    if not isinstance(c, str):
        return (255, 0, 255, 255)
    if c.startswith("#"):
        h = c[1:]
        if len(h) == 3:
            h = "".join(ch * 2 for ch in h)
        if len(h) == 8:
            return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (int(int(h[6:8], 16) * alpha),)
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (int(255 * alpha),)
    m = re.match(r"rgba?\(([^)]+)\)", c)
    if m:
        parts = [float(p) for p in m.group(1).split(",")]
        a = parts[3] if len(parts) > 3 else 1.0
        return tuple(int(p) for p in parts[:3]) + (int(255 * a * alpha),)
    return (255, 0, 255, 255)


def gradient_image(grad, box):
    """RGBA gradient over box=(x0,y0,x1,y1) in supersampled coords."""
    x0, y0, x1, y1 = [int(round(v)) for v in box]
    w, h = max(1, x1 - x0), max(1, y1 - y0)
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float64)
    xs = (xs + x0) / SS
    ys = (ys + y0) / SS
    stops = sorted(grad["stops"], key=lambda s: s[0])
    if grad["type"] == "radial":
        cx, cy, r0, _cx1, _cy1, r1 = grad["coords"]
        t = (np.hypot(xs - cx, ys - cy) - r0) / max(1.0, r1 - r0)
    else:
        gx0, gy0, gx1, gy1 = grad["coords"]
        dx, dy = gx1 - gx0, gy1 - gy0
        t = ((xs - gx0) * dx + (ys - gy0) * dy) / max(1.0, dx * dx + dy * dy)
    t = np.clip(t, 0.0, 1.0)
    out = np.zeros((h, w, 4), dtype=np.float64)
    positions = np.array([s[0] for s in stops])
    colors = np.array([parse_color(s[1]) for s in stops], dtype=np.float64)
    for ch in range(4):
        out[:, :, ch] = np.interp(t, positions, colors[:, ch])
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def scaled(path):
    return [[(x * SS, y * SS) for x, y in sub] for sub in path if len(sub) >= 2]


def clip_mask(size, clip):
    if not clip:
        return None
    mask = Image.new("L", size, 0)
    draw = ImageDraw.Draw(mask)
    for sub in scaled(clip):
        if len(sub) >= 3:
            draw.polygon(sub, fill=255)
    return mask


def composite(base, overlay, clip):
    if clip:
        mask = clip_mask(base.size, clip)
        alpha = overlay.getchannel("A")
        overlay.putalpha(Image.composite(alpha, Image.new("L", base.size, 0), mask))
    base.alpha_composite(overlay)


def paint_fill(base, op):
    subs = [s for s in scaled(op["path"]) if len(s) >= 3]
    if not subs:
        return
    style = op["style"]
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    if isinstance(style, dict):  # gradient: paint it, then mask to the path
        pts = [p for s in subs for p in s]
        box = (min(p[0] for p in pts), min(p[1] for p in pts),
               max(p[0] for p in pts), max(p[1] for p in pts))
        grad = gradient_image(style, box)
        mask = Image.new("L", base.size, 0)
        mdraw = ImageDraw.Draw(mask)
        for sub in subs:
            mdraw.polygon(sub, fill=255)
        layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
        layer.paste(grad, (int(round(box[0])), int(round(box[1]))))
        alpha = layer.getchannel("A")
        if op.get("alpha", 1) != 1:
            alpha = alpha.point(lambda a: int(a * op["alpha"]))
        layer.putalpha(Image.composite(alpha, Image.new("L", base.size, 0), mask))
        composite(base, layer, op.get("clip"))
        return
    color = parse_color(style, op.get("alpha", 1))
    for sub in subs:
        draw.polygon(sub, fill=color)
    composite(base, overlay, op.get("clip"))


def dash_segments(pts, dash):
    if not dash:
        yield pts
        return
    pattern = [d * SS for d in dash]
    if len(pattern) % 2:
        pattern = pattern * 2
    seg, idx, left, drawing = [pts[0]], 0, pattern[0], True
    for a, b in zip(pts, pts[1:]):
        dist = float(np.hypot(b[0] - a[0], b[1] - a[1]))
        pos, cur = 0.0, a
        while pos < dist:
            step = min(left, dist - pos)
            u = (pos + step) / dist if dist else 1
            nxt = (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)
            if drawing:
                seg.append(nxt)
            pos += step
            left -= step
            cur = nxt
            if left <= 0.01:
                if drawing and len(seg) >= 2:
                    yield seg
                drawing = not drawing
                idx = (idx + 1) % len(pattern)
                left = pattern[idx]
                seg = [cur]
        if drawing and seg[-1] != b:
            seg.append(b)
    if drawing and len(seg) >= 2:
        yield seg


def paint_stroke(base, op):
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    color = parse_color(op["style"], op.get("alpha", 1)) \
        if isinstance(op["style"], str) else (255, 255, 255, 255)
    width = max(1, int(round(op["width"] * SS)))
    for sub in scaled(op["path"]):
        for seg in dash_segments(sub, op.get("dash") or []):
            if len(seg) >= 2:
                draw.line(seg, fill=color, width=width, joint="curve")
            for x, y in (seg[0], seg[-1]):  # round caps
                r = width / 2
                draw.ellipse([x - r, y - r, x + r, y + r], fill=color)
    composite(base, overlay, op.get("clip"))


def font_for(spec):
    m = re.match(r"(?:(\d+)\s+)?([\d.]+)px\s+(.+)", spec)
    weight = int(m.group(1)) if m and m.group(1) else 400
    size = float(m.group(2)) if m else 16
    family = m.group(3) if m else "sans-serif"
    kind = "serif" if "Georgia" in family or "serif" in family and "sans" not in family else "sans"
    key = (kind, weight >= 600, round(size * SS))
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(FONTS[(kind, weight >= 600)], key[2])
    return _font_cache[key]


def paint_text(base, op):
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    font = font_for(op["font"])
    color = parse_color(op["style"], op.get("alpha", 1))
    anchor_x = {"left": "l", "center": "m", "right": "r"}.get(op["align"], "l")
    anchor_y = "m" if op["baseline"] == "middle" else "a"
    draw.text((op["x"] * SS, op["y"] * SS), op["text"], font=font, fill=color,
              anchor=anchor_x + anchor_y)
    composite(base, overlay, op.get("clip"))


def render(shot):
    proc = subprocess.run(
        ["node", "tools/record-shots.mjs", shot["query"]],
        cwd=ROOT, capture_output=True, text=True, timeout=60, check=True,
    )
    frame = json.loads(proc.stdout)
    base = Image.new("RGBA", (frame["width"] * SS, frame["height"] * SS), (0, 0, 0, 255))
    for op in frame["ops"]:
        if op["op"] == "fill":
            paint_fill(base, op)
        elif op["op"] == "stroke":
            paint_stroke(base, op)
        elif op["op"] == "text":
            paint_text(base, op)
    img = base.convert("RGB").resize((frame["width"], frame["height"]), Image.LANCZOS)
    out = ROOT / "screenshots" / shot["name"]
    out.parent.mkdir(exist_ok=True)
    img.save(out, quality=87)
    print(f"{shot['name']}: {img.size[0]}x{img.size[1]}, {out.stat().st_size} bytes, {len(frame['ops'])} draw ops")


if __name__ == "__main__":
    for shot in json.loads((ROOT / "shots.json").read_text()):
        render(shot)
