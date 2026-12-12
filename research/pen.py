# -*- coding: utf-8 -*-
"""Whole-line Persian handwriting renderer (nastaliq ballpoint) with organic warping."""
import math, random
import numpy as np
import freetype, uharfbuzz as hb
from PIL import Image, ImageFilter


class Pen:
    def __init__(self, font_path, seed=3, ink=(23, 34, 74), slant=-0.06):
        self.fp = font_path
        self.blob = hb.Blob.from_file_path(font_path)
        self.hbf = hb.Font(hb.Face(self.blob))
        self.upem = self.hbf.face.upem
        self.hbf.scale = (self.upem, self.upem)
        self.rng = random.Random(seed)
        self.ink = ink
        self.slant = slant     # negative = lean to the left top (persian handwriting lean)

    # ---------- bidi-lite: keep digit runs left-to-right ----------
    PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹"
    ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩"

    @classmethod
    def _fix_numbers(cls, text):
        out, run = [], []
        def flush():
            if run:
                out.append("".join(reversed(run)))
                run.clear()
        for ch in text:
            if ch.isdigit() or ch in cls.PERSIAN_DIGITS or ch in cls.ARABIC_DIGITS:
                run.append(ch)
            else:
                flush()
                out.append(ch)
        flush()
        return "".join(out)

    # ---------- shape a whole line ----------
    def shape(self, text):
        text = self._fix_numbers(text)
        buf = hb.Buffer()
        buf.add_str(text)
        buf.direction = "rtl"
        buf.script = "Arab"
        buf.language = "fa"
        hb.shape(self.hbf, buf)
        return list(zip(buf.glyph_infos, buf.glyph_positions))

    def render_line(self, text, size, var=1.0, thin=0.0):
        """Returns (alpha uint8 patch, xmin, ascent, width) for one shaped line."""
        face = freetype.Face(self.fp)
        face.set_pixel_sizes(0, int(round(size)))
        k = (face.size.x_ppem or size) / self.upem
        glyphs = self.shape(text)
        pen = 0.0
        items = []
        for gi, gp in glyphs:
            face.load_glyph(gi.codepoint, freetype.FT_LOAD_RENDER | freetype.FT_LOAD_NO_HINTING)
            g = face.glyph
            b = g.bitmap
            arr = None
            if b.width and b.rows:
                arr = np.array(b.buffer, dtype=np.uint8).reshape(b.rows, b.pitch)[:, :b.width].copy()
                if thin > 0:
                    # erode: emulate a lighter pen stroke
                    arr = (arr * (1.0 - thin)).astype(np.uint8)
            items.append((arr, g.bitmap_left, g.bitmap_top,
                          pen + gp.x_offset * k, gp.y_offset * k))
            pen += gp.x_advance * k
        vis = [it for it in items if it[0] is not None]
        if not vis:
            return None
        asc = max(it[2] + it[4] for it in vis)
        desc = max(it[0].shape[0] - it[2] - it[4] for it in vis)
        asc, desc = max(asc, 1), max(desc, 1)
        xmin = min(it[3] + it[1] for it in vis)
        xmax = max(it[3] + it[1] + it[0].shape[1] for it in vis)
        pad = 10
        W = int(math.ceil(xmax - xmin)) + 2 * pad
        H = int(math.ceil(asc + desc)) + 2 * pad
        patch = np.zeros((H, W), dtype=np.uint8)
        for arr, left, top, x, y in vis:
            px, py = int(round(x + left - xmin)) + pad, int(round(asc - top - y)) + pad
            h, w = arr.shape
            x0, y0 = max(px, 0), max(py, 0)
            x1, y1 = min(px + w, W), min(py + h, H)
            if x1 <= x0 or y1 <= y0:
                continue
            sub = arr[y0 - py:y1 - py, x0 - px:x1 - px]
            np.maximum(patch[y0:y1, x0:x1], sub, out=patch[y0:y1, x0:x1])
        return dict(patch=patch, xmin=xmin, xmax=xmax, ascent=asc + pad, pad=pad)

    # ---------- organic deformation of one line ----------
    def _warp(self, arr, var):
        """Baseline wobble + uneven letter spacing + slight shear."""
        h, w = arr.shape
        if h < 4 or w < 4 or var <= 0:
            return arr, 0
        rng = np.random.RandomState(self.rng.randint(0, 10 ** 6))
        # horizontal remap: uneven spacing (letter crowding / spreading)
        xs = np.arange(w, dtype=np.float32)
        phase = rng.uniform(0, 6.28, 3)
        amp = var * 2.3
        disp = (np.sin(xs / (w / max(1, rng.randint(2, 4))) * 3.14 + phase[0]) * amp +
                np.sin(xs / max(8.0, w / 9.0) * 3.14 + phase[1]) * amp * 0.55)
        # small cumulative drift so words aren't perfectly rigid
        src = np.clip(xs + disp, 0, w - 1)
        x0 = np.floor(src).astype(np.int32)
        x1 = np.minimum(x0 + 1, w - 1)
        frac = (src - x0)[None, :]
        warped = arr[:, x0] * (1 - frac) + arr[:, x1] * frac
        warped = warped.astype(np.float32)
        # vertical baseline wobble (per column)
        cy = np.sin(xs / max(10.0, w / 5.0) * 3.14 + phase[2]) * var * 1.5
        cy += np.linspace(0, rng.uniform(-1.8, 1.8) * var, w)  # gentle tilt along the line
        rows = np.arange(h, dtype=np.float32)[:, None]
        srcy = np.clip(rows + cy[None, :], 0, h - 1)
        y0 = np.floor(srcy).astype(np.int32)
        y1 = np.minimum(y0 + 1, h - 1)
        fy = srcy - y0
        out = np.zeros_like(warped)
        for yy in range(h):
            out[yy] = warped[y0[yy], np.arange(w)] * (1 - fy[yy]) + warped[y1[yy], np.arange(w)] * fy[yy]
        return np.clip(out, 0, 255).astype(np.uint8), 0

    # ---------- ink application ----------
    def _ink_rgba(self, alpha, strength=1.0):
        a = alpha.astype(np.float32) / 255.0
        h, w = a.shape
        if h == 0 or w == 0:
            return Image.new("RGBA", (1, 1), (0, 0, 0, 0))
        # pen pressure: thinner in fast strokes (center of long horizontal joins)
        small = np.array(Image.fromarray((a * 255).astype(np.uint8)).resize(
            (max(2, w // 10), max(2, h // 10)), Image.BILINEAR), dtype=np.float32) / 255.0
        press = np.array(Image.fromarray((np.clip(small, 0, 1) * 255).astype(np.uint8)).resize(
            (w, h), Image.BICUBIC), dtype=np.float32) / 255.0
        press = 0.74 + 0.46 * press
        rng = np.random.RandomState(self.rng.randint(0, 10 ** 6))
        grain = rng.rand(h, w).astype(np.float32)
        grain = np.array(Image.fromarray((grain * 255).astype(np.uint8)).filter(
            ImageFilter.GaussianBlur(0.9)), dtype=np.float32) / 255.0
        grain = 0.90 + 0.22 * grain
        alpha = np.clip(a * press * grain * strength, 0, 1) ** 0.94
        rgba = np.zeros((h, w, 4), dtype=np.uint8)
        rgba[..., 0], rgba[..., 1], rgba[..., 2] = self.ink
        rgba[..., 3] = (np.clip(alpha, 0, 1) * 255).astype(np.uint8)
        return Image.fromarray(rgba, "RGBA")

    def draw(self, text, page, x_right, y_base, size, max_w=None,
             var=1.0, justify=False, strength=1.0, thin=0.0, slant=None):
        """Draw one text (auto-wraps into several lines if max_w given).
        Returns number of lines drawn."""
        lines = [text]
        if max_w:
            lines = self.wrap(text, size, max_w)
        drawn = 0
        for i, ln in enumerate(lines):
            L = self.render_line(ln, size, thin=thin)
            if L is None:
                continue
            patch = L["patch"]; ascent = L["ascent"]; xmax = L["xmax"] + L["pad"]
            patch, _ = self._warp(patch, var)
            img = Image.fromarray(patch)
            ang = self.rng.uniform(-0.85, 0.85) * var
            if abs(ang) > 0.05:
                img = img.rotate(ang, resample=Image.BICUBIC, expand=False)
            sl = self.slant if slant is None else slant
            if abs(sl) > 0.001:
                w0, h0 = img.size
                extra = int(abs(sl) * h0) + 2
                if sl < 0:
                    img = img.transform((w0 + extra, h0), Image.AFFINE,
                                        (1, -sl, 0, 0, 1, 0), resample=Image.BICUBIC)
                    xmax += extra
                else:
                    img = img.transform((w0 + extra, h0), Image.AFFINE,
                                        (1, -sl, extra, 0, 1, 0), resample=Image.BICUBIC)
            arr = np.array(img)
            ink = self._ink_rgba(arr, strength)
            left = int(round(x_right - xmax))
            top = int(round(y_base - ascent + self.rng.uniform(-1.5, 1.5) * var))
            page.paste(ink, (left, top), ink)
            drawn += 1
        return drawn

    # ---------- wrapping by measuring shaped lines ----------
    def line_width(self, text, size):
        k = size / self.upem
        return sum(gp.x_advance * k for _, gp in self.shape(text))

    def wrap_ragged(self, text, size, max_w, rng, lo=0.84, hi=1.0):
        """Wrap so that every line has its own (slightly different) target width,
        which produces the ragged left edge real handwriting has."""
        words = text.split()
        out, cur = [], ""
        target = max_w * rng.uniform(lo, hi)
        for w in words:
            trial = (cur + " " + w).strip()
            if self.line_width(trial, size) <= target or not cur:
                cur = trial
            else:
                out.append(cur)
                cur = w
                target = max_w * rng.uniform(lo, hi)
        if cur:
            out.append(cur)
        return out

    def wrap(self, text, size, max_w, tol=0.99):
        words = text.split()
        out, cur = [], ""
        for w in words:
            trial = (cur + " " + w).strip()
            if self.line_width(trial, size) <= max_w * tol or not cur:
                cur = trial
            else:
                out.append(cur)
                cur = w
        if cur:
            out.append(cur)
        return out
