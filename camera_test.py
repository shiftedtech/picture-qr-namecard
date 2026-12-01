"""camera_test.py - check a QR the way a phone camera sees it, not just a perfect copy.

A picture QR can pass a normal decoder and still fail on a real phone, because a
camera blurs and averages the image. This test shrinks, blurs, adds noise and
JPEG-compresses the QR, then tries two decoders (ZBar and WeChat's camera-grade
reader) at each step.

usage:
  python3 camera_test.py <qr_or_wallpaper.png> <payload.txt>

A good result passes the first three rows with at least one reader. A plain
black-and-white QR of the same data is the benchmark.
"""
import io
import sys

import cv2
import numpy as np
import qrcode
from PIL import Image, ImageFilter
from pyzbar.pyzbar import decode

img_path, payload_path = sys.argv[1], sys.argv[2]
payload = open(payload_path, encoding="utf-8", newline="").read().replace("\r\n", "\n")

qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H)
qr.add_data(payload)
qr.make(fit=True)
n = len(qr.get_matrix()) - 8  # modules without the border

im = Image.open(img_path).convert("L")
w, h = im.size
square = abs(w - h) < 5
wechat = cv2.wechat_qrcode_WeChatQRCode()


def readers(x):
    z = decode(x)
    zb = bool(z) and z[0].data.decode("utf-8", "replace").replace("\r\n", "\n") == payload
    wc = wechat.detectAndDecode(cv2.cvtColor(np.array(x), cv2.COLOR_GRAY2BGR))[0]
    wb = bool(wc) and wc[0].replace("\r\n", "\n") == payload
    return zb, wb


def camera(scale, blur):
    x = im.resize((max(40, int(w * scale)), max(40, int(h * scale))), Image.BOX)
    x = x.filter(ImageFilter.GaussianBlur(blur))
    arr = np.array(x).astype(float) * 0.85 + 20 + np.random.default_rng(0).normal(0, 6, (x.height, x.width))
    x = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    buf = io.BytesIO()
    x.save(buf, "JPEG", quality=60)
    return Image.open(buf)


zb, wb = readers(im)
print(f"perfect copy           ZBar {'pass' if zb else 'FAIL'}   WeChat {'pass' if wb else 'FAIL'}")
if square:
    steps = [(4, 0.8), (3, 0.8), (3, 1.2), (2.5, 1.0)]
    for ppm, blur in steps:
        zb, wb = readers(camera(ppm * (n + 8) / w, blur))
        print(f"{ppm:>3} px/module blur {blur}  ZBar {'pass' if zb else 'FAIL'}   WeChat {'pass' if wb else 'FAIL'}")
else:
    for scale, blur in [(0.5, 1.0), (0.4, 1.0), (0.33, 0.8)]:
        zb, wb = readers(camera(scale, blur))
        print(f"{int(scale * 100):>3}% size blur {blur}     ZBar {'pass' if zb else 'FAIL'}   WeChat {'pass' if wb else 'FAIL'}")
print("Always finish with a real scan on an iPhone and an Android phone.")
