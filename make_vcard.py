"""make_vcard.py - write a short vCard so scanning the QR offers "Add to Contacts".

usage:
  python3 make_vcard.py --name "Jane Tan" --org "Kopi Corner" --title "Owner" \
      --phone +6591234567 --email jane@example.com --url https://example.com \
      --note "Open daily 8am-5pm" -o payload.txt

Keep it short. Every extra character makes the QR denser, the picture fainter
and the code harder for a phone to read. Aim for under about 200 characters.
"""
import argparse

ap = argparse.ArgumentParser(description="Write a short vCard payload")
ap.add_argument("--name", required=True, help="Full name or brand")
ap.add_argument("--first", help="First name (for people)")
ap.add_argument("--last", help="Last name (for people)")
ap.add_argument("--org")
ap.add_argument("--title")
ap.add_argument("--phone")
ap.add_argument("--email")
ap.add_argument("--url", action="append", default=[], help="Repeat for more links")
ap.add_argument("--note")
ap.add_argument("-o", "--out", default="payload.txt")
a = ap.parse_args()

esc = lambda s: s.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;")
lines = ["BEGIN:VCARD", "VERSION:3.0"]
if a.first or a.last:
    lines.append(f"N:{esc(a.last or '')};{esc(a.first or '')};;;")
else:
    lines.append(f"N:;{esc(a.name)};;;")
lines.append(f"FN:{esc(a.name)}")
if a.org:
    lines.append(f"ORG:{esc(a.org)}")
if a.title:
    lines.append(f"TITLE:{esc(a.title)}")
if a.phone:
    lines.append(f"TEL;TYPE=CELL:{a.phone.replace(' ', '')}")
if a.email:
    lines.append(f"EMAIL:{a.email}")
for u in a.url:
    lines.append(f"URL:{u}")
if a.note:
    lines.append(f"NOTE:{esc(a.note)}")
lines.append("END:VCARD")
v = "\r\n".join(lines)

with open(a.out, "w", encoding="utf-8", newline="") as f:
    f.write(v)
print(f"saved {a.out} ({len(v)} characters)")
if len(v) > 260:
    print("tip: this is long. Drop the longest links first for a clearer picture QR.")
