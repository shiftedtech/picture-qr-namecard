"""picture_qr.py - turn a logo, avatar or picture into a QR code that still scans.

The picture is flattened to 3 tones (ink / accent / paper). Each QR module is
drawn as a K x K grid of picture cells. Only the centre C x C cells carry the
real QR colour; the rest show the picture. Error correction H gives the
picture room to break the code a little without breaking the scan.

usage:
  python3 picture_qr.py <picture> <payload.txt> <out.png> [options]

payload.txt holds the exact text to encode (a vCard for a name card).
Make one with make_vcard.py.

options:
  --ink R,G,B       dark data colour (default 8,20,30). Must be dark.
  --paper R,G,B     light data colour (default 255,255,255). Must be light.
  --accent R,G,B    the picture's main brand colour (default: auto)
  --mono            treat every non-background pixel as ink. Use for thin or
                    light art on a pale background (gold calligraphy, line art).
  --ink-t N         luminance below this counts as ink (default 90; use 60 for
                    skin-tone avatars so faces don't turn dark)
  --acc-dark F      how dark a light accent colour gets on dark modules (0.35)
  --fill F          share of the QR the picture covers (default 0.80). Lower it
                    if the corner squares cover a face or a name.
  --strength F      0 = most picture, 1 = most robust (default 0.45). Softens the
                    picture only where it fights the code. Raise it if a phone
                    camera can't scan the result.
  --k N --c N       picture cells per module side, and data cells in the centre
                    (default 6 and 4: big data dots that phone cameras can read)
  --px N            output pixels per picture cell (default 3)
"""
import argparse

import numpy as np
import qrcode
from PIL import Image
from qrcode.constants import ERROR_CORRECT_H

ap = argparse.ArgumentParser(description="Build a picture QR")
ap.add_argument("picture")
ap.add_argument("payload")
ap.add_argument("out")
ap.add_argument("--ink", default="8,20,30")
ap.add_argument("--paper", default="255,255,255")
ap.add_argument("--accent")
ap.add_argument("--mono", action="store_true")
ap.add_argument("--ink-t", type=float, default=90)
ap.add_argument("--acc-dark", type=float, default=0.35)
ap.add_argument("--fill", type=float, default=0.80)
ap.add_argument("--strength", type=float, default=0.45)
ap.add_argument("--k", type=int, default=6)
ap.add_argument("--c", type=int, default=4)
ap.add_argument("--px", type=int, default=3)
a = ap.parse_args()

K, SUB, C = a.k, a.px, a.c
C0 = (K - C) // 2
rgb = lambda s: np.array([float(v) for v in s.split(",")])
INK, PAPER = rgb(a.ink), rgb(a.paper)
if INK.mean() > 100:
    print("warning: --ink is not dark; phones may not scan this")

# 1. The QR itself
qr = qrcode.QRCode(error_correction=ERROR_CORRECT_H, border=0)
qr.add_data(open(a.payload, encoding="utf-8", newline="").read())
qr.make(fit=True)
M = np.array(qr.get_matrix(), bool)
n = M.shape[0]

# 2. The picture, squared and padded with its own background colour
pic = Image.open(a.picture).convert("RGBA")
pic = Image.alpha_composite(Image.new("RGBA", pic.size, (255, 255, 255, 255)), pic).convert("RGB")
bgcol = np.array(pic.getpixel((3, 3)), float)
side = int(max(pic.size) / a.fill)
sq = Image.new("RGB", (side, side), tuple(bgcol.astype(int)))
sq.paste(pic, ((side - pic.width) // 2, (side - pic.height) // 2))
P = np.array(sq.resize((n * K, n * K), Image.LANCZOS)).astype(float)
lum, sat = P.mean(2), P.max(2) - P.min(2)

# 3. Flatten to ink / accent / paper
cells = np.empty_like(P)
cells[:] = PAPER
ACC = None
if a.mono:
    cells[np.abs(P - bgcol).sum(2) > 60] = INK
else:
    ink = lum < a.ink_t
    accent = (~ink) & (sat > 60)
    if a.accent:
        ACC = rgb(a.accent)
    elif accent.any():
        ACC = np.median(P[accent], axis=0)
    if ACC is not None:
        cells[accent] = ACC
    cells[ink] = INK


def solid(r, c):
    """Finder patterns and timing lines stay pure QR."""
    return (r < 8 and c < 8) or (r < 8 and c >= n - 8) or (r >= n - 8 and c < 8) or r == 6 or c == 6


# 4. Weave the data in
for r in range(n):
    for c in range(n):
        blk = cells[r * K:r * K + K, c * K:c * K + K]
        want = INK if M[r, c] else PAPER
        if solid(r, c):
            blk[:] = want
            continue
        if M[r, c] and ACC is not None and ACC.mean() > 110:
            m = np.all(np.abs(blk - ACC) < 1, axis=2)
            blk[m] = ACC * a.acc_dark
        if a.strength > 0:
            L = blk.mean(2)
            if M[r, c]:
                m = L > 95
                blk[m] = blk[m] * (1 - a.strength) + INK * a.strength
            else:
                m = L < 170
                blk[m] = blk[m] * (1 - a.strength) + PAPER * a.strength
        blk[C0:C0 + C, C0:C0 + C] = want

# 5. Save with a quiet zone
img = Image.fromarray(np.clip(cells, 0, 255).astype(np.uint8)).resize((n * K * SUB,) * 2, Image.NEAREST)
q = 4 * K * SUB
out = Image.new("RGB", (img.width + 2 * q,) * 2, tuple(PAPER.astype(int)))
out.paste(img, (q, q))
out.save(a.out)
print(f"saved {a.out}: QR version {qr.version}, {n} modules, {out.size[0]}px")
