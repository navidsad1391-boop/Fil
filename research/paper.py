# -*- coding: utf-8 -*-
"""Synthesize a Sonobar-type Persian school notebook page (right-bound spiral, ruled, red margin)."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


def _font(size, bold=False):
    base = "/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if bold else "")
    try:
        return ImageFont.truetype(base, size)
    except Exception:
        return ImageFont.load_default()


def make_page(w=1695, h=2420, seed=11, spiral=True):
    rng = np.random.default_rng(seed)

    # ---- paper base with fibre noise and soft photo lighting ----
    base = np.empty((h, w, 3), np.float32)
    base[..., 0], base[..., 1], base[..., 2] = 250.5, 249.0, 241.5
    noise = rng.normal(0, 3.2, (h // 2, w // 2)).astype(np.float32)
    noise = np.array(Image.fromarray(np.clip(noise + 128, 0, 255).astype(np.uint8))
                     .resize((w, h), Image.BICUBIC), np.float32) - 128
    base += noise[..., None] * np.array([1.0, 0.96, 0.86], np.float32)
    fine = rng.normal(0, 1.6, (h, w)).astype(np.float32)
    base += fine[..., None]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    light = 1.02 - 0.10 * ((xx / w - 0.45) ** 2 * 2.2 + (yy / h - 0.5) ** 2 * 1.6)
    base *= np.clip(light, 0.88, 1.04)[..., None]
    img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), "RGB")

    d = ImageDraw.Draw(img)

    # ---- geometry ----
    top_pad = int(h * 0.118)            # header band
    bottom_pad = int(h * 0.113)
    line_n = 21
    spacing = (h - top_pad - bottom_pad) / line_n
    red_x = int(w * 0.865)
    num_x = int(w * 0.052)
    text_right = red_x - int(w * 0.018)
    text_left = num_x + int(w * 0.055)

    # ---- ruled lines (slightly hand printed) ----
    for i in range(line_n + 1):
        y = top_pad + i * spacing
        pts = [(x, y + 0.55 * math.sin(x / 260.0 + i * 1.7) + float(rng.normal(0, 0.22)))
               for x in range(num_x - 40, w - 20, 10)]
        d.line(pts, fill=(196, 206, 204), width=2)
    # left number separator
    d.line([(num_x + 30, top_pad - 6), (num_x + 30, h - bottom_pad + 4)], fill=(222, 228, 226), width=1)

    # ---- red margin ----
    d.line([(red_x, top_pad - 10), (red_x, h - bottom_pad + 10)], fill=(228, 174, 176), width=3)
    d.line([(red_x - 7, top_pad - 10), (red_x - 7, h - bottom_pad + 10)], fill=(242, 205, 206), width=1)

    # ---- printed header ----
    hx, hy = int(w * 0.055), int(h * 0.021)
    f_small = _font(int(h * 0.0125))
    f_tab = _font(int(h * 0.0135), bold=True)
    # olive "SUBJECT" tab
    tab_w, tab_h = int(w * 0.125), int(h * 0.0215)
    d.rounded_rectangle([hx, hy, hx + tab_w, hy + tab_h], radius=3, fill=(150, 152, 122))
    d.text((hx + 12, hy + int(tab_h * 0.16)), "SUBJECT", font=f_tab, fill=(252, 252, 250))
    # Year / Month / Day row
    by = hy + tab_h
    row_w = int(w * 0.455)
    d.line([(hx, by), (hx + row_w, by)], fill=(160, 162, 160), width=2)
    d.line([(hx, by + int(h * 0.0195)), (hx + row_w, by + int(h * 0.0195))], fill=(160, 162, 160), width=2)
    xs = [hx + int(row_w * f) for f in (0.0, 0.34, 0.61)]
    for i, lbl in enumerate(["Year:", "Month:", "Day:"]):
        d.text((xs[i] + 10, by + int(h * 0.0035)), lbl, font=f_small, fill=(120, 122, 120))
    for x in xs[1:]:
        d.line([(x, by), (x, by + int(h * 0.0195))], fill=(188, 190, 188), width=1)
    d.line([(hx, by), (hx, by + int(h * 0.0195))], fill=(160, 162, 160), width=1)
    # Page : (   )
    px = int(w * 0.775)
    d.text((px, by + int(h * 0.0035)), "Page : (     )", font=f_small, fill=(120, 122, 120))

    # ---- brand bottom-left ----
    f_brand = _font(int(h * 0.0175))
    bx, byy = int(w * 0.085), int(h * 0.938)
    d.text((bx, byy), "Sonobar", font=f_brand, fill=(120, 121, 118))
    d.line([(bx - int(w * 0.012), byy + int(h * 0.0205)), (bx + int(w * 0.115), byy + int(h * 0.0205))],
           fill=(170, 171, 168), width=1)
    tx, ty = bx - int(w * 0.032), byy + int(h * 0.0035)
    d.line([(tx, ty + int(h * 0.016)), (tx, ty + int(h * 0.004))], fill=(128, 129, 126), width=2)
    for a in range(6):
        d.arc([tx - int(w * 0.0105), ty - int(h * 0.0062), tx + int(w * 0.0105), ty + int(h * 0.0072)],
              a * 60 + 15, a * 60 + 72, fill=(128, 129, 126), width=2)

    # ---- line numbers 1..21 ----
    for i in range(line_n):
        y = top_pad + (i + 0.5) * spacing
        d.text((num_x - (10 if i < 9 else 16), y - int(spacing * 0.30)), "%d." % (i + 1),
               font=f_small, fill=(140, 141, 138))

    # ---- spiral binding on the right edge ----
    if spiral:
        strip_w = int(w * 0.030)
        # binding shadow band
        grad = np.linspace(0.0, 1.0, strip_w)[None, :]
        shade = Image.new("L", (w - strip_w, h), 255)
        img.paste(Image.new("RGB", (w - strip_w, h), (247, 246, 240)), (0, 0)) if False else None
        holes = 26
        y0, y1 = int(h * 0.055), int(h * 0.945)
        r_out = int(w * 0.0092)
        for k in range(holes):
            cy = y0 + (y1 - y0) * k / (holes - 1)
            cx = w - int(w * 0.0135)
            # punched hole with soft rim
            d.ellipse([cx - r_out, cy - r_out, cx + r_out, cy + r_out], fill=(206, 204, 197))
            d.ellipse([cx - r_out + 3, cy - r_out + 3, cx + r_out - 3, cy + r_out - 3], fill=(163, 161, 154))
            d.ellipse([cx - r_out + 6, cy - r_out + 6, cx + r_out - 6, cy + r_out - 6], fill=(120, 119, 113))
            # metal wire loop arching over the edge
            rr = r_out + int(w * 0.0075)
            d.arc([cx - rr, cy - rr - int(h * 0.004), cx + rr + int(w * 0.006), cy + rr + int(h * 0.004)],
                  140, 400, fill=(146, 146, 143), width=5)
            d.arc([cx - rr + 2, cy - rr - int(h * 0.004) + 2, cx + rr + int(w * 0.006) - 2,
                   cy + rr + int(h * 0.004) - 2], 140, 400, fill=(196, 196, 192), width=2)

    img = img.filter(ImageFilter.GaussianBlur(0.4))
    return img, dict(w=w, h=h, top_pad=top_pad, spacing=spacing, line_n=line_n,
                     red_x=red_x, num_x=num_x, text_right=text_right, text_left=text_left)


def photo_finish(img, seed=3):
    """Add a light photographic vignette + grain + subtle page curl shading."""
    w, h = img.size
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    vig = 1.0 - 0.055 * (((xx / w - 0.5) * 1.35) ** 2 + ((yy / h - 0.5) * 1.05) ** 2)
    curl = 1.0 - 0.055 * np.clip((xx / w - 0.72) / 0.28, 0, 1) ** 2
    arr = np.array(img).astype(np.float32) * (vig * curl)[..., None]
    arr += rng.normal(0, 1.7, (h, w, 1)).astype(np.float32)
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
