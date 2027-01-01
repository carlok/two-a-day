"""Draws moves as contact sheets, to look at what audit.py found.

    python3 sheet.py OUT.png [-n frames] [-t turn,turn] [-a at,at] move ids
"""
import argparse, base64, io
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from capture import page
a = argparse.ArgumentParser(); a.add_argument('out'); a.add_argument('-n', type=int, default=6); a.add_argument('-t', default='0'); a.add_argument('-a', default=''); a.add_argument('-s', type=int, default=230); a.add_argument('ids', nargs='+'); o = a.parse_args()
turns = [float(t) for t in o.t.split(',')]; at = [float(x) for x in o.a.split(',')] if o.a else [i / o.n for i in range(o.n)]; W, H = o.s, round(o.s * .95)
with sync_playwright() as p:
    b, pg = page(p); im = Image.new('RGB', (W * len(at), (H + 16) * len(o.ids) * len(turns)), '#ffb938'); dr = ImageDraw.Draw(im)
    for r, (id, t) in enumerate((i, t) for i in o.ids for t in turns):
        for c, u in enumerate(at):
            d = pg.evaluate("([id,u,t,w,h])=>{const m=ALL[id];A.size(w,h,2);A.draw(m,(m.d||2.6)*u,t,1.06);return A.canvas.toDataURL().split(',')[1]}", [id, u, t, W, H]); k = Image.open(io.BytesIO(base64.b64decode(d))).resize((W, H), Image.LANCZOS); im.paste(k, (c * W, r * (H + 16) + 16), k); dr.text((c * W + 4, r * (H + 16) + 2), f'{id} {u:.2f} turn {t:g}' if c == 0 else f'{u:.2f}', fill='#2b1640')
    im.save(o.out); b.close()
