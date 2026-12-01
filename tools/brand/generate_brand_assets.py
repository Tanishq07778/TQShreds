#!/usr/bin/env python3
"""Generate the TQ Shreds brand assets from original vector geometry.

The artwork is drawn with polygons and circles in a small dependency-free
rasteriser (no Pillow, no ImageMagick, no external fonts, no traced or
third-party artwork). Every glyph is constructed from the project's own
stroke grid, so the wordmark is original project artwork rather than a
typeface rendering.

Run from the repository root:

    python3 tools/brand/generate_brand_assets.py

Outputs (assets/brand/):
    tq-shreds-logo.png                 master lockup, cream field
    tq-shreds-logo-transparent.png     lockup, transparent, ink TQ
    tq-shreds-logo-dark.png            lockup, transparent, cream TQ
    icon.png                           1024x1024, cream field, TQ monogram
    adaptive-icon.png                  1024x1024, transparent, safe-zone TQ
    adaptive-icon-background.png       1024x1024, solid cream reference field
    splash-logo.png                    1024x1024, transparent TQ monogram
    splash-logo-dark.png               1024x1024, transparent TQ monogram (light)

Palette (identical to the app theme tokens):
    orange  #F47738   cream #F8EEDB   ink #191816
    dark accents: cream #F6EEDF, orange #FF8A4C
"""

from __future__ import annotations

import math
import os
import struct
import zlib
from array import array

# --------------------------------------------------------------------------
# palette
# --------------------------------------------------------------------------

ORANGE_LIGHT = (0xF4, 0x77, 0x38)
ORANGE_DARK = (0xFF, 0x8A, 0x4C)
CREAM = (0xF8, 0xEE, 0xDB)
CREAM_TEXT = (0xF6, 0xEE, 0xDF)
INK = (0x19, 0x18, 0x16)

# Forward lean of the whole lockup, in degrees. Applied as a shear on the
# geometry (not on the finished pixels) so edges stay crisp.
SHEAR_DEGREES = 8.0


# --------------------------------------------------------------------------
# PNG writer (8-bit RGBA, no interlace)
# --------------------------------------------------------------------------

def write_png(path: str, width: int, height: int, pixels: bytearray) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # filter type 0
        raw += pixels[y * stride:(y + 1) * stride]

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")

    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as handle:
        handle.write(png)
    print(f"wrote {path} ({width}x{height}, {len(png)} bytes)")


# --------------------------------------------------------------------------
# canvas + polygon rasteriser
# --------------------------------------------------------------------------

class Canvas:
    """Straight-alpha RGBA canvas with vertical-supersampled polygon fills.

    Fills use the even-odd rule, so a single call can describe a shape with a
    hole (outer contour + reversed inner contour). Overlapping *separate* calls
    are safe because fills are composited with source-over.
    """

    SS = 8  # vertical sub-samples per pixel row

    def __init__(self, width: int, height: int) -> None:
        self.w = width
        self.h = height
        self.buf = bytearray(width * height * 4)
        self._cov = array("f", bytes(4 * width * height))
        self.shear_k = 0.0
        self.pivot_y = 0.0

    # -- geometry --------------------------------------------------------
    def _transform(self, points):
        k = self.shear_k
        if k == 0.0:
            return points
        p = self.pivot_y
        return [(x + (p - y) * k, y) for x, y in points]

    def _scan(self, points):
        """Rasterise coverage for one contour set. Returns a clipped bbox."""
        if len(points) < 3:
            return None
        ys = [p[1] for p in points]
        y0 = max(0, int(math.floor(min(ys))))
        y1 = min(self.h, int(math.ceil(max(ys))) + 1)
        if y1 <= y0:
            return None
        xs = [p[0] for p in points]
        x0 = max(0, int(math.floor(min(xs))))
        x1 = min(self.w, int(math.ceil(max(xs))) + 1)
        if x1 <= x0:
            return None

        cov = self._cov
        blank = array("f", [0.0]) * (x1 - x0)
        for y in range(y0, y1):
            base = y * self.w
            cov[base + x0:base + x1] = blank

        w = self.w
        ss = self.SS
        weight = 1.0 / ss
        edges = list(zip(points, points[1:] + points[:1]))

        for py in range(y0, y1):
            base = py * w
            for s in range(ss):
                y = py + (s + 0.5) / ss
                crossings: list[float] = []
                for (ax, ay), (bx, by) in edges:
                    if (ay <= y < by) or (by <= y < ay):
                        t = (y - ay) / (by - ay)
                        crossings.append(ax + (bx - ax) * t)
                if len(crossings) < 2:
                    continue
                crossings.sort()
                for i in range(0, len(crossings) - 1, 2):
                    start = max(crossings[i], float(x0))
                    end = min(crossings[i + 1], float(x1))
                    if end <= start:
                        continue
                    i0 = int(math.floor(start))
                    i1 = int(math.floor(end))
                    if i0 == i1:
                        cov[base + i0] += (end - start) * weight
                        continue
                    cov[base + i0] += (i0 + 1 - start) * weight
                    for ix in range(i0 + 1, min(i1, x1)):
                        cov[base + ix] += weight
                    if i1 < x1:
                        cov[base + i1] += (end - i1) * weight
        return (x0, y0, x1, y1)

    # -- compositing -----------------------------------------------------
    def _composite(self, x0, y0, x1, y1, color, alpha) -> None:
        cov = self._cov
        buf = self.buf
        sr, sg, sb = color
        w = self.w
        for y in range(y0, y1):
            base = y * w
            row = base * 4
            for x in range(x0, x1):
                c = cov[base + x]
                if c <= 0.0:
                    continue
                a = c * alpha
                if a > 1.0:
                    a = 1.0
                idx = row + x * 4
                da = buf[idx + 3] / 255.0
                oa = a + da * (1.0 - a)
                if oa <= 0.0:
                    continue
                inv = da * (1.0 - a)
                buf[idx] = int(round((sr * a + buf[idx] * inv) / oa))
                buf[idx + 1] = int(round((sg * a + buf[idx + 1] * inv) / oa))
                buf[idx + 2] = int(round((sb * a + buf[idx + 2] * inv) / oa))
                buf[idx + 3] = int(round(oa * 255))

    def _erase(self, x0, y0, x1, y1) -> None:
        cov = self._cov
        buf = self.buf
        w = self.w
        for y in range(y0, y1):
            base = y * w
            row = base * 4
            for x in range(x0, x1):
                c = cov[base + x]
                if c <= 0.0:
                    continue
                idx = row + x * 4
                keep = 1.0 - min(1.0, c)
                a = int(round(buf[idx + 3] * keep))
                buf[idx + 3] = a
                if a == 0:
                    buf[idx] = 0
                    buf[idx + 1] = 0
                    buf[idx + 2] = 0

    # -- public drawing --------------------------------------------------
    def polygon(self, points, color, alpha: float = 1.0) -> None:
        pts = self._transform(points)
        box = self._scan(pts)
        if box is not None:
            self._composite(*box, color, alpha)

    def erase_polygon(self, points) -> None:
        pts = self._transform(points)
        box = self._scan(pts)
        if box is not None:
            self._erase(*box)

    def rect(self, x0, y0, x1, y1, color) -> None:
        self.polygon([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], color)

    def circle(self, cx, cy, radius, color, segments: int = 160) -> None:
        self.polygon(
            [
                (cx + radius * math.cos(2 * math.pi * i / segments),
                 cy + radius * math.sin(2 * math.pi * i / segments))
                for i in range(segments)
            ],
            color,
        )

    def erase_circle(self, cx, cy, radius, segments: int = 160) -> None:
        self.erase_polygon(
            [
                (cx + radius * math.cos(2 * math.pi * i / segments),
                 cy + radius * math.sin(2 * math.pi * i / segments))
                for i in range(segments)
            ]
        )

    def fill_background(self, color) -> None:
        r, g, b = color
        self.buf[:] = bytes((r, g, b, 255)) * (self.w * self.h)


# --------------------------------------------------------------------------
# the TQ Shreds letter system
# --------------------------------------------------------------------------
# Cap height is 100 units, y grows downward. Strokes are 22 units and every
# joint overlaps its neighbour by several units, so no anti-aliasing seam can
# appear between two bars of the same letter.

STROKE = 22.0
PAD = 1.4  # extra coverage (pixels) on every bar, to close sub-pixel seams


def _bar(c: Canvas, x: float, y: float, s: float,
         a: float, b: float, cc: float, d: float, color) -> None:
    """Draw a bar in glyph units, expanded by PAD pixels."""
    c.rect(
        x + a * s - PAD,
        y + b * s - PAD,
        x + cc * s + PAD,
        y + d * s + PAD,
        color,
    )


def glyph_t(c, x, y, s, color) -> float:
    _bar(c, x, y, s, 0, 0, 80, STROKE, color)
    _bar(c, x, y, s, 29, 14, 51, 100, color)
    return 80


def glyph_q(c, x, y, s, color) -> float:
    cx, cy = x + 42 * s, y + 50 * s
    c.circle(cx, cy, 42 * s, color)
    # Tail: both attachment points sit inside the ring band (radius 20..42),
    # so the tail merges into solid ink instead of leaving a seam.
    c.polygon(
        [
            (x + 60 * s, y + 72 * s),
            (x + 72 * s, y + 60 * s),
            (x + 96 * s, y + 92 * s),
            (x + 84 * s, y + 104 * s),
        ],
        color,
    )
    c.erase_circle(cx, cy, 20 * s)
    return 84


def glyph_s(c, x, y, s, color) -> float:
    _bar(c, x, y, s, 0, 0, 78, STROKE, color)          # top
    _bar(c, x, y, s, 0, 10, STROKE, 52, color)         # upper left
    _bar(c, x, y, s, 0, 44, 66, 64, color)             # middle (stops short)
    _bar(c, x, y, s, 56, 54, 78, 100, color)           # lower right
    _bar(c, x, y, s, 0, 78, 78, 100, color)            # bottom
    return 78


def glyph_h(c, x, y, s, color) -> float:
    _bar(c, x, y, s, 0, 0, STROKE, 100, color)
    _bar(c, x, y, s, 58, 0, 80, 100, color)
    _bar(c, x, y, s, 0, 39, 80, 61, color)
    return 80


def glyph_r(c, x, y, s, color) -> float:
    _bar(c, x, y, s, 0, 0, STROKE, 100, color)
    _bar(c, x, y, s, 0, 0, 62, STROKE, color)
    _bar(c, x, y, s, 58, 0, 80, 58, color)
    _bar(c, x, y, s, 0, 36, 62, 58, color)
    c.polygon(
        [
            (x + 54 * s, y + 52 * s),
            (x + 74 * s, y + 52 * s),
            (x + 86 * s, y + 100 * s),
            (x + 66 * s, y + 100 * s),
        ],
        color,
    )
    return 86


def glyph_e(c, x, y, s, color) -> float:
    _bar(c, x, y, s, 0, 0, STROKE, 100, color)
    _bar(c, x, y, s, 0, 0, 76, STROKE, color)
    _bar(c, x, y, s, 0, 39, 64, 61, color)
    _bar(c, x, y, s, 0, 78, 76, 100, color)
    return 76


def glyph_d(c, x, y, s, color) -> float:
    c.rect(x - PAD, y - PAD, x + 78 * s + PAD, y + 100 * s + PAD, color)
    c.erase_polygon(
        [
            (x + 22 * s, y + 22 * s),
            (x + 56 * s, y + 22 * s),
            (x + 56 * s, y + 78 * s),
            (x + 22 * s, y + 78 * s),
        ]
    )
    return 78


SHREDS = [
    (glyph_s, 78),
    (glyph_h, 80),
    (glyph_r, 86),
    (glyph_e, 76),
    (glyph_d, 78),
    (glyph_s, 78),
]

TRACKING = 16.0          # glyph units between letters
TQ_CAP = 300.0           # cap height of the TQ block, in pixels
SHREDS_CAP = 132.0       # cap height of the SHREDS block, in pixels
BAR_H = 26.0
GAP = 46.0


def shreds_width(cap: float) -> float:
    s = cap / 100.0
    return sum(w for _, w in SHREDS) * s + TRACKING * s * (len(SHREDS) - 1)


def draw_lockup(c: Canvas, ox: float, oy: float, scale: float,
                tq_color, shreds_color, accent) -> tuple[float, float]:
    """Draw the stacked lockup. Returns (content width, content height)."""
    s_tq = TQ_CAP * scale / 100.0
    tq_w = 80 * s_tq + 24 * s_tq + 84 * s_tq
    sh_cap = SHREDS_CAP * scale
    s_sh = sh_cap / 100.0
    sh_w = shreds_width(sh_cap)
    content_w = max(tq_w, sh_w)

    glyph_t(c, ox + (content_w - tq_w) / 2, oy, s_tq, tq_color)
    glyph_q(c, ox + (content_w - tq_w) / 2 + 104 * s_tq, oy, s_tq, tq_color)

    bar_y = oy + TQ_CAP * scale + GAP * scale
    bar_h = BAR_H * scale
    left = ox + (content_w - sh_w * 0.9) / 2
    right = left + sh_w * 0.9
    c.polygon(
        [
            (left, bar_y),
            (right - bar_h, bar_y),
            (right, bar_y + bar_h),
            (left + bar_h, bar_y + bar_h),
        ],
        accent,
    )

    sh_y = bar_y + bar_h + GAP * scale
    x = ox + (content_w - sh_w) / 2
    for fn, adv in SHREDS:
        fn(c, x, sh_y, s_sh, shreds_color)
        x += (adv + TRACKING) * s_sh

    return content_w, sh_y + sh_cap - oy


def draw_monogram(c: Canvas, ox: float, oy: float, cap: float,
                  tq_color, accent) -> tuple[float, float]:
    s = cap / 100.0
    tq_w = 80 * s + 24 * s + 84 * s
    glyph_t(c, ox, oy, s, tq_color)
    glyph_q(c, ox + 104 * s, oy, s, tq_color)

    bar_h = max(6.0, cap * 0.07)
    gap = cap * 0.12
    bar_w = tq_w * 0.62
    bar_y = oy + cap + gap
    left = ox + (tq_w - bar_w) / 2
    c.polygon(
        [
            (left, bar_y),
            (left + bar_w - bar_h, bar_y),
            (left + bar_w, bar_y + bar_h),
            (left + bar_h, bar_y + bar_h),
        ],
        accent,
    )
    return tq_w, cap + gap + bar_h


# --------------------------------------------------------------------------
# canvas helpers
# --------------------------------------------------------------------------

def trim_alpha(c: Canvas) -> Canvas:
    w, h, buf = c.w, c.h, c.buf
    minx, miny, maxx, maxy = w, h, -1, -1
    for y in range(h):
        row = y * w * 4
        for x in range(w):
            if buf[row + x * 4 + 3] > 0:
                if x < minx:
                    minx = x
                if x > maxx:
                    maxx = x
                if y < miny:
                    miny = y
                if y > maxy:
                    maxy = y
    if maxx < 0:
        raise RuntimeError("nothing was drawn")
    out = Canvas(maxx - minx + 1, maxy - miny + 1)
    ow = out.w
    for y in range(miny, maxy + 1):
        srow = (y * w + minx) * 4
        drow = (y - miny) * ow * 4
        out.buf[drow:drow + ow * 4] = buf[srow:srow + ow * 4]
    return out


def pad_canvas(c: Canvas, margin: int, background) -> Canvas:
    out = Canvas(c.w + margin * 2, c.h + margin * 2)
    stride = c.w * 4
    if background is None:
        # Transparent destination: straight-alpha rows copy verbatim.
        for y in range(c.h):
            src = y * stride
            dst = ((y + margin) * out.w + margin) * 4
            out.buf[dst:dst + stride] = c.buf[src:src + stride]
        return out

    out.fill_background(background)
    for y in range(c.h):
        for x in range(c.w):
            si = y * stride + x * 4
            a = c.buf[si + 3]
            if a == 0:
                continue
            di = ((y + margin) * out.w + (x + margin)) * 4
            if a == 255:
                out.buf[di:di + 4] = c.buf[si:si + 4]
                continue
            inv = 255 - a
            out.buf[di] = (c.buf[si] * a + out.buf[di] * inv) // 255
            out.buf[di + 1] = (c.buf[si + 1] * a + out.buf[di + 1] * inv) // 255
            out.buf[di + 2] = (c.buf[si + 2] * a + out.buf[di + 2] * inv) // 255
            out.buf[di + 3] = 255
    return out


def fit(c: Canvas, target_w: int, target_h: int) -> Canvas:
    """Centre an already-rendered canvas on a fixed-size transparent canvas."""
    out = Canvas(target_w, target_h)
    ox = (target_w - c.w) // 2
    oy = (target_h - c.h) // 2
    stride = c.w * 4
    for y in range(c.h):
        src = y * stride
        dst = ((y + oy) * target_w + ox) * 4
        out.buf[dst:dst + stride] = c.buf[src:src + stride]
    return out


def over(base: Canvas, layer: Canvas) -> None:
    """Source-over composite a same-size straight-alpha canvas onto base."""
    src = layer.buf
    dst = base.buf
    for i in range(0, len(dst), 4):
        a = src[i + 3]
        if a == 0:
            continue
        if a == 255:
            dst[i:i + 4] = src[i:i + 4]
            continue
        inv = 255 - a
        dst[i] = (src[i] * a + dst[i] * inv) // 255
        dst[i + 1] = (src[i + 1] * a + dst[i + 1] * inv) // 255
        dst[i + 2] = (src[i + 2] * a + dst[i + 2] * inv) // 255
        dst[i + 3] = 255


def render_lockup(tq_color, shreds_color, accent) -> Canvas:
    c = Canvas(2000, 1400)
    c.shear_k = math.tan(math.radians(SHEAR_DEGREES))
    c.pivot_y = 0.0
    draw_lockup(c, 700, 200, 1.0, tq_color, shreds_color, accent)
    return trim_alpha(c)


def render_monogram(cap: float, tq_color, accent) -> Canvas:
    c = Canvas(1400, 900)
    c.shear_k = math.tan(math.radians(SHEAR_DEGREES))
    c.pivot_y = 0.0
    draw_monogram(c, 420, 150, cap, tq_color, accent)
    return trim_alpha(c)


# --------------------------------------------------------------------------
# asset builds
# --------------------------------------------------------------------------

def main() -> None:
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    out = os.path.join(root, "assets", "brand")

    lockup_light = render_lockup(INK, ORANGE_LIGHT, ORANGE_LIGHT)
    lockup_dark = render_lockup(CREAM_TEXT, ORANGE_DARK, ORANGE_DARK)

    # Master lockup on the cream field (README / press use).
    master = pad_canvas(lockup_light, 72, CREAM)
    write_png(os.path.join(out, "tq-shreds-logo.png"), master.w, master.h, master.buf)

    # In-app transparent variants (identical geometry and aspect ratio).
    transparent = pad_canvas(lockup_light, 32, None)
    write_png(os.path.join(out, "tq-shreds-logo-transparent.png"),
              transparent.w, transparent.h, transparent.buf)
    dark = pad_canvas(lockup_dark, 32, None)
    write_png(os.path.join(out, "tq-shreds-logo-dark.png"),
              dark.w, dark.h, dark.buf)

    # Launcher icon: monogram on cream, generous margin.
    icon_layer = fit(render_monogram(430.0, INK, ORANGE_LIGHT), 1024, 1024)
    icon = Canvas(1024, 1024)
    icon.fill_background(CREAM)
    over(icon, icon_layer)
    write_png(os.path.join(out, "icon.png"), 1024, 1024, icon.buf)

    # Adaptive foreground: monogram inside the 66% safe zone, transparent.
    adaptive = render_monogram(275.0, INK, ORANGE_LIGHT)
    adaptive = fit(adaptive, 1024, 1024)
    write_png(os.path.join(out, "adaptive-icon.png"), 1024, 1024, adaptive.buf)

    bg = Canvas(1024, 1024)
    bg.fill_background(CREAM)
    write_png(os.path.join(out, "adaptive-icon-background.png"), 1024, 1024, bg.buf)

    # Splash: the monogram alone stays legible at ~200 dp.
    splash = render_monogram(320.0, INK, ORANGE_LIGHT)
    splash = fit(splash, 1024, 1024)
    write_png(os.path.join(out, "splash-logo.png"), 1024, 1024, splash.buf)

    splash_dark = render_monogram(320.0, CREAM_TEXT, ORANGE_DARK)
    splash_dark = fit(splash_dark, 1024, 1024)
    write_png(os.path.join(out, "splash-logo-dark.png"),
              1024, 1024, splash_dark.buf)


if __name__ == "__main__":
    main()
