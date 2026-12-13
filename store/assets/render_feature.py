#!/usr/bin/env python3
"""Render the Google Play feature graphic (1024x500) with correctly shaped Bengali text.

Bengali needs real shaping (conjuncts, reordered vowel signs). Pillow alone cannot do
that, and we do not want a headless browser in the build. This script therefore:

  1. reads the *bundled* subset font in assets/fonts (so the art matches the app),
  2. shapes each line with HarfBuzz (uharfbuzz),
  3. rasterises every shaped glyph with FreeType (freetype-py) at the exact position
     HarfBuzz produced — no browser, no approximated mnemonics.

    pip install pillow uharfbuzz freetype-py fonttools brotli
    python3 store/assets/render_feature.py

Outputs into store/assets/:
    play-feature-1024x500.png
"""
import io
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

try:
    import uharfbuzz as hb
    import freetype
    from fontTools.ttLib import TTFont
except ImportError:  # pragma: no cover
    sys.exit("needs: pip install pillow uharfbuzz freetype-py fonttools brotli")

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "store/assets")
ICON = os.path.join(ROOT, "assets/icon-512.png")
FONT_DIR = os.path.join(ROOT, "assets/fonts")

TITLE = "মোবাইল ডক্টর"
SUBTITLE = "ফোন কেনার আগে চেকআপ করুন"
TAGLINE = "অবস্থা, দাম আর সন্দেহের কারণ"

W, H = 1024, 500


# ─────────────────────────── fonts ────────────────────────────
def ttf_bytes(weight: str, script: str = "bengali") -> bytes:
    path = os.path.join(FONT_DIR, f"noto-sans-bengali-{script}-{weight}-normal.woff2")
    font = TTFont(path)
    font.flavor = None
    buf = io.BytesIO()
    font.save(buf)
    return buf.getvalue()


# The bundled fonts are split by unicode-range (Bengali vs Latin+punctuation), exactly
# like the CSS does. Text must be shaped in runs so "comma", "—" etc. use the Latin face.
FONT_DATA = {
    ("bengali", "400"): ttf_bytes("400", "bengali"),
    ("bengali", "800"): ttf_bytes("800", "bengali"),
    ("latin", "400"): ttf_bytes("400", "latin"),
    ("latin", "800"): ttf_bytes("800", "latin"),
}


def _cmap(script: str, weight: str) -> set:
    font = TTFont(io.BytesIO(FONT_DATA[(script, weight)]))
    chars = set()
    for table in font["cmap"].tables:
        chars.update(table.cmap.keys())
    return chars


CMAPS = {k: _cmap(*k) for k in FONT_DATA}


def split_runs(text: str, weight: str):
    """Split into (script, chunk) runs, preferring Bengali for shared codepoints."""
    runs = []
    for ch in text:
        if ch.isspace() or ord(ch) in CMAPS[("bengali", weight)]:
            script = "bengali"
        elif ord(ch) in CMAPS[("latin", weight)]:
            script = "latin"
        else:
            script = "bengali"
        if runs and runs[-1][0] == script:
            runs[-1] = (script, runs[-1][1] + ch)
        else:
            runs.append((script, ch))
    return runs


# ───────────────────────── text → image ───────────────────────
def shape_run(text: str, script: str, weight: str, size: int, pen_start: float):
    """Shape one run; returns (placements, end_pen_x, bounds)."""
    data = FONT_DATA[(script, weight)]
    hb_face = hb.Face(data)
    hb_font = hb.Font(hb_face)
    hb_font.scale = (int(hb_face.upem), int(hb_face.upem))

    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(hb_font, buf, {"kern": True, "liga": True})

    ft_face = freetype.Face(io.BytesIO(data))
    ft_face.set_pixel_sizes(0, size)

    scale = size / hb_face.upem

    pen_x = pen_start
    placements = []
    x0 = y0 = 1e9
    x1 = y1 = -1e9
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        gx = pen_x + pos.x_offset * scale
        gy = -pos.y_offset * scale
        placements.append((info.codepoint, gx, gy))
        try:
            ft_face.load_glyph(info.codepoint, freetype.FT_LOAD_RENDER)
            bmp = ft_face.glyph.bitmap
            g_left = gx + ft_face.glyph.bitmap_left
            g_top = gy - ft_face.glyph.bitmap_top
            x0 = min(x0, g_left)
            y0 = min(y0, g_top)
            x1 = max(x1, g_left + bmp.width)
            y1 = max(y1, g_top + bmp.rows)
        except Exception as exc:  # pragma: no cover
            print(f"  ! glyph {info.codepoint}: {exc}", file=sys.stderr)
        pen_x += pos.x_advance * scale

    return placements, pen_x, (x0, y0, x1, y1), ft_face



def shaped_text(text: str, weight: str, size: int, fill=(255, 255, 255, 255)) -> Image.Image:
    """Return a tight RGBA bitmap of `text`: HarfBuzz shaping, FreeType rasterising."""
    runs = []
    pen = 0.0
    max_x = max_y = -1e9
    min_x = min_y = 1e9
    for script, chunk in split_runs(text, weight):
        placements, pen, bounds, ft_face = shape_run(chunk, script, weight, size, pen)
        runs.append((placements, ft_face))
        bx0, by0, bx1, by1 = bounds
        if bx1 >= bx0:
            min_x, min_y = min(min_x, bx0), min(min_y, by0)
            max_x, max_y = max(max_x, bx1), max(max_y, by1)

    if max_x < min_x:
        return Image.new("RGBA", (1, 1), (0, 0, 0, 0))

    pad = 6
    width = int(max_x - min_x) + pad * 2
    height = int(max_y - min_y) + pad * 2
    layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)

    for placements, ft_face in runs:
        for gid, gx, gy in placements:
            ft_face.load_glyph(gid, freetype.FT_LOAD_RENDER)
            bmp = ft_face.glyph.bitmap
            if bmp.width == 0 or bmp.rows == 0:
                continue
            left = int(round(gx + ft_face.glyph.bitmap_left - min_x + pad))
            top = int(round(gy - ft_face.glyph.bitmap_top - min_y + pad))
            rows = bmp.buffer
            pitch = bmp.pitch
            for row in range(bmp.rows):
                line = rows[row * pitch: row * pitch + bmp.width]
                for col, cov in enumerate(line):
                    if cov > 12:
                        a = int(fill[3] * cov / 255)
                        draw.point((left + col, top + row), fill=(fill[0], fill[1], fill[2], a))
    return layer


# ───────────────────────── drawing ────────────────────────────
def background() -> Image.Image:
    """Deep teal canvas with the same grid + pulse line as the app's home screen."""
    base = Image.new("RGB", (W, H), (10, 79, 76))
    d = ImageDraw.Draw(base)
    # faint grid
    for x in range(0, W, 114):
        d.line([(x, 0), (x, H)], fill=(15, 96, 92), width=1)
    for y in range(0, H, 92):
        d.line([(0, y), (W, y)], fill=(15, 96, 92), width=1)
    canvas = base.convert("RGBA")

    # pulse line along the lower third
    pulse = [(0, 380), (170, 380), (186, 366), (204, 380), (224, 380), (236, 394),
             (254, 324), (276, 418), (294, 380), (354, 380), (374, 362), (396, 380),
             (1024, 380)]
    line = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(line).line(pulse, fill=(127, 227, 198, 255), width=4, joint="curve")
    canvas.alpha_composite(line)
    return canvas


def icon_layer() -> Image.Image:
    icon = Image.open(ICON).convert("RGBA")
    mask = Image.new("L", icon.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, icon.size[0], icon.size[1]], radius=int(icon.size[0] * 0.22), fill=255)
    icon.putalpha(mask)
    return icon.resize((250, 250), Image.LANCZOS)


def icon_card() -> Image.Image:
    """The new flat app icon, presented on a soft white card (matches the light UI)."""
    size = 280
    card = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(card).rounded_rectangle([0, 0, size - 1, size - 1], radius=64, fill=(255, 255, 255, 255))
    icon = Image.open(ICON).convert("RGBA").resize((208, 208), Image.LANCZOS)
    card.alpha_composite(icon, ((size - 208) // 2, (size - 208) // 2))
    return card


def main():
    canvas = background()
    canvas.alpha_composite(icon_card(), (72, 108))

    title = shaped_text(TITLE, "800", 78)
    sub = shaped_text(SUBTITLE, "400", 36, fill=(255, 255, 255, 255))
    tag = shaped_text(TAGLINE, "400", 30, fill=(207, 229, 226, 255))

    canvas.alpha_composite(title, (368, 118))
    canvas.alpha_composite(sub, (372, 232))
    canvas.alpha_composite(tag, (372, 292))

    if (canvas.width, canvas.height) != (W, H):  # Play requires exactly 1024x500
        canvas = canvas.resize((W, H), Image.LANCZOS)
    canvas.convert("RGB").save(os.path.join(OUT, "play-feature-1024x500.png"), "PNG", optimize=True)
    print("✓ store/assets/play-feature-1024x500.png")


if __name__ == "__main__":
    main()
