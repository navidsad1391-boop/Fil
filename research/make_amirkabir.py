# -*- coding: utf-8 -*-
"""Build two handwriting-style notebook pages + PDF for the Amir Kabir essay."""
import sys, random
sys.path.insert(0, '/home/user/Fil/dastnevis')
from pen import Pen
from paper import make_page, photo_finish
from content import TITLE, PAGE1, PAGE2
from PIL import Image

FONT = "/tmp/fonts/AlirezaParsi_NastaliqKhodkar/NastaliqKhodkar-Regular.ttf"
INK = (22, 33, 76)
RED = (185, 38, 44)


def deorphan(lines, min_words=2):
    out = list(lines)
    for i in range(len(out) - 1, 0, -1):
        if len(out[i].split()) < min_words and len(out[i - 1].split()) > min_words + 1:
            moved = out[i - 1].split()[-1]
            out[i - 1] = " ".join(out[i - 1].split()[:-1])
            out[i] = moved + " " + out[i]
    return out


def build_plan(pen, blocks, title, body, head, max_w):
    plan = []
    if title:
        plan.append((title, "title", 0, 0))
    for kind, text in blocks:
        if kind == "h":
            plan.append((text, "head", 0.24, 0.10))        # gap before / after (in lines)
        else:
            lines = pen.wrap_ragged(text, body, max_w,
                                    random.Random(abs(hash(text)) % 99991), 0.84, 1.0)
            for ln in deorphan(lines):
                plan.append((ln, "body", 0, 0))
    cost = 0.0
    for _, kind, before, after in plan:
        cost += before + 1 + after
    if title:
        cost += 0.40                                    # breathing space under the title
    return plan, cost


def render_page(blocks, seed, title=None, max_w=1256):
    img, g = make_page(seed=seed)
    img = img.convert("RGBA")
    rng = random.Random(seed * 31)
    pen = Pen(FONT, seed=seed, ink=INK, slant=-0.16)
    pen_red = Pen(FONT, seed=seed + 2, ink=RED, slant=-0.16)

    TOP = 0.82          # first baseline sits just on the first ruled line
    avail = g['line_n'] - TOP + 0.05
    body = head = None
    plan = None
    for b in (58, 57, 56, 55, 54, 53, 52, 51, 50, 49, 48, 47, 46):
        sz_head = b + 5
        p, cost = build_plan(pen, blocks, title, b, sz_head, max_w)
        if cost <= avail:
            body, head, plan = b, sz_head, p
            break
    assert plan is not None, "text does not fit"

    y = g['top_pad'] + g['spacing'] * TOP
    for text, kind, before, after in plan:
        y += before * g['spacing']
        size = {'title': head + 8, 'head': head, 'body': body}[kind]
        px = pen_red if kind == 'title' else pen
        px.slant = rng.uniform(-0.20, -0.115)      # every line leans a little differently
        s = size * rng.uniform(0.97, 1.03)
        x = g['text_right'] + rng.uniform(-6, 9)
        px.draw(text, img, x, y + rng.uniform(-1.4, 1.4), s,
                var=1.35, strength=rng.uniform(0.96, 1.0), thin=0.0)
        y += g['spacing'] * rng.uniform(0.985, 1.015)
        y += after * g['spacing']
        if kind == 'title':
            y += 0.40 * g['spacing']

    print(f"  body={body} plan items={len(plan)} used≈{(y - g['top_pad'])/g['spacing']:.1f} / {g['line_n']}")
    # page number written in the printed "Page : (  )" box
    pag = Pen(FONT, seed=seed + 9, ink=INK, slant=-0.16)
    pag.draw("۱" if seed < 30 else "۲", img, g['w'] * 0.878, g['h'] * 0.0562, 34,
             var=0.55, strength=0.95)

    img = img.convert("RGB")
    img = photo_finish(img, seed=seed + 5)
    img = img.rotate(rng.uniform(-0.5, 0.5), resample=Image.BICUBIC, expand=False,
                     fillcolor=(246, 245, 239))
    return img


p1 = render_page(PAGE1, seed=21, title=TITLE)
p1.save('/home/user/Fil/dastnevis/amirkabir_page1.png')
print("page1 ok")
p2 = render_page(PAGE2, seed=34)
p2.save('/home/user/Fil/dastnevis/amirkabir_page2.png')
print("page2 ok")

p1.save('/home/user/Fil/dastnevis/تحقیق-امیرکبیر.pdf', save_all=True,
        append_images=[p2], resolution=200.0, quality=95)
print("done")
