# Picture QR Name Card

**Live page, process and in-browser builder:** https://shiftedtechsg.com/picture-qr-namecard/ (mirror: https://shiftedtech.github.io/picture-qr-namecard/)

Turn a logo, avatar or picture into a QR code that **is** the picture, and that **saves your contact** when someone scans it.

Put it on your phone's lock screen. When someone asks for your number, they scan your phone and tap "Add to Contacts". No app and no link to open.

![Logo before and after](examples/demo_before_after.png)

*Left: a made-up demo logo ("Your Preferred Name" is a placeholder, not a real business). Right: the same logo as a working QR that saves a contact.*

## What's inside

| File | What it does |
|---|---|
| `make_vcard.py` | Writes a short contact card (vCard), so the scan offers **Add to Contacts** |
| `picture_qr.py` | Builds the picture QR from your logo or avatar |
| `camera_test.py` | Checks the QR the way a phone camera sees it (blurred, noisy, compressed) |
| `skill/SKILL.md` | The full workflow as a Claude skill, including wallpaper layouts |

## Quick start

```bash
pip install qrcode pillow numpy pyzbar opencv-contrib-python-headless
# pyzbar needs the zbar library: apt install libzbar0  /  brew install zbar

# 1. The contact card
python3 make_vcard.py --name "Your Preferred Name" --url https://example.com \
  --note "Open daily 8am-5pm" -o payload.txt

# 2. The picture QR
python3 picture_qr.py logo.png payload.txt qr.png

# 3. Test it like a phone camera would
python3 camera_test.py qr.png payload.txt
```

Then scan `qr.png` from your screen with an iPhone and an Android phone. Both should show **Add to Contacts**.

## Which settings to use

| Your picture | Command |
|---|---|
| Bold logo on a coloured background | `python3 picture_qr.py logo.png payload.txt qr.png` |
| Thin or light art on a pale background (gold calligraphy, line art) | add `--mono --ink 92,62,24 --paper 251,248,241` (your own dark and light colours) |
| Cartoon avatar with skin tones | add `--ink-t 60 --acc-dark 0.6 --fill 0.9` |
| Phone camera can't scan it | raise `--strength` to `0.55` or `0.65`, or shorten the contact card |
| Corner squares cover a face or a name | lower `--fill` to `0.7` |

The ink colour must be dark and the paper colour light. Gold, cyan or pastel can't carry the data on their own.

![Avatar example](examples/avatar_qr.png)

*The Career Shift Tech Guy avatar as a contact QR.*

## Why `camera_test.py` matters

A picture QR can pass a normal QR decoder and still fail on a real phone. A decoder reads the exact centre of every square on a perfect image. A camera sees a blurred, averaged photo, and big solid areas of the logo drown the small data dots.

This happened to us: a funeral service's logo QR passed every simple check, then wouldn't scan on a phone. The fix that is now built in:

- **Bigger data dots** in the middle of every square (`--k 6 --c 4`)
- **The picture is softened only where it fights the code** (`--strength 0.45`)
- **Shorter contact cards** (under about 200 characters), so the squares are bigger

The trade-off is honest: the sturdier the code, the fainter the picture. Scanning has to win.

## Tips

- **Print at least 4 x 4 cm.** Picture QRs are denser than plain ones.
- **Details can't change after printing.** If they might, point the QR at a web page instead of a vCard.
- **Use the original logo file** (PNG or SVG). A logo taken from a photo comes out softer.
- **Leave out long links.** Facebook `profile.php?id=` and LinkedIn URLs make the code much denser.

## How it works

Every square (module) of the QR is drawn as a 6 x 6 grid of picture cells. The 4 x 4 cells in the middle carry the real QR colour; the ring around them shows your picture, reduced to three tones (ink, accent, paper). The three corner finder squares and the timing lines stay pure QR so phones can lock on. Error correction level H covers the small mistakes the picture introduces.

## License

MIT. Use it for your own cards and your clients'. Only use logos you own or have permission to use. The tool is provided as is, without warranty: always test a QR on two phones before printing.

The page in `docs/` self-hosts its fonts (SIL Open Font License) and bundles qrcode-generator (MIT); it sets no cookies and loads nothing from third parties.

Made by [Career Shift Tech Guy](https://instagram.com/careershifttechguy) · [shiftedtech](https://github.com/shiftedtech)
