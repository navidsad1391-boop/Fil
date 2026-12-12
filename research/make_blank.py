# -*- coding: utf-8 -*-
"""Build BLANK Sonobar-style notebook pages (no essay text) so the student can handwrite."""
import sys
import random
sys.path.insert(0, '/home/user/Fil/research')
from paper import make_page, photo_finish
from PIL import Image

OUT = '/home/user/Fil/research'


def render_blank(seed, out):
    img, g = make_page(seed=seed)
    rng = random.Random(seed * 7)
    img = photo_finish(img, seed=seed + 5)
    img = img.rotate(rng.uniform(-0.5, 0.5), resample=Image.BICUBIC, expand=False,
                     fillcolor=(246, 245, 239))
    img.save(out)
    print('saved', out, img.size)
    return img


p1 = render_blank(101, f'{OUT}/blank-notebook-page1.jpg')
p2 = render_blank(207, f'{OUT}/blank-notebook-page2.jpg')

# A4-ish PDF: fit each page onto an A4 canvas with a small margin
def fit_pdf(page1, page2, out_pdf):
    A4_W, A4_H = 2480, 3508
    m = int(A4_W * 0.012)
    def pad(img):
        canvas = Image.new('RGB', (A4_W, A4_H), (252, 251, 246))
        scale = min((A4_W - 2 * m) / img.width, (A4_H - 2 * m) / img.height)
        nw, nh = int(img.width * scale), int(img.height * scale)
        resized = img.resize((nw, nh), Image.LANCZOS)
        canvas.paste(resized, ((A4_W - nw) // 2, (A4_H - nh) // 2))
        return canvas
    pad(page1).save(out_pdf, save_all=True, append_images=[pad(page2)],
                    resolution=200.0, quality=92)
    print('saved', out_pdf)


fit_pdf(p1, p2, f'{OUT}/blank-notebook.pdf')
print('done')
