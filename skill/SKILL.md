---
name: picture-qr-namecard
description: Turn a photo of a name card, a website, a logo or pasted details into a digital name card wallpaper whose QR is the picture itself and saves the contact when scanned.
---

# Picture-QR Digital Name Card

Personal rule: if the owner has asked to be greeted by name, start every response with that name.

The person sends any source (name card photo, website, Instagram, logo, flyer or typed details). You return phone wallpapers where **the QR code is made from the brand picture**, and scanning it opens **Add to Contacts** (a vCard), never a WhatsApp or website link unless asked.

The scripts this skill uses live in this repo: `make_vcard.py`, `picture_qr.py`, `camera_test.py`.

## Deliverables (default)
1. `<brand>_phone_9x16.png`: 1080x1920 phone wallpaper
2. `<brand>_desktop_16x9.png`: 1920x1080 landscape version (people sometimes say 16:9 when they mean phone, so make both)
3. `<brand>_picture_qr.png`: square picture QR on its own, for print

Reply briefly: what scanning saves, the print size, anything to check.

## Step 1: Collect the details
- **Photo of a card:** read every field. The back often has the company name, logo and UEN.
- **Website:** fetch it for phone, WhatsApp, email, address, hours, socials and tagline. If the logo can't be downloaded directly, open the site in a browser and capture the logo at full size.
- If two sources disagree, use the official website's version and say so in one line. Never guess a missing phone or email.

## Step 2: Build the vCard (short)
`python3 make_vcard.py --name ... --phone ... --url ... -o payload.txt`
Target under about 200 characters. Keep: name, org, phone, email, website. Then one short social link if it fits. Drop long Facebook and LinkedIn URLs and say which were left out. Put an address on the wallpaper text instead of in the QR if space is tight.

## Step 3: Get the brand picture clean
- **Logo file sent:** use it directly.
- **Only a photo:** crop the logo and extract it to a transparent PNG (colour mask, upscale 3x first, threshold, recolour to one flat brand colour). Remove overlapping small text with a polygon mask.
- If the art is soft, finish the job, then say the original logo file would make it sharp.
- Never use a real person's photo or someone else's brand unless it belongs to the client.

## Step 4: Make the picture QR
`python3 picture_qr.py logo.png payload.txt qr.png` (sturdy defaults: `--k 6 --c 4 --strength 0.45`)
- Thin or light art on a pale background: `--mono --ink R,G,B --paper R,G,B`
- Skin-tone avatars: `--ink-t 60 --acc-dark 0.6 --fill 0.9`
- Ink must be dark, paper light.

## Step 5: Camera test (required)
`python3 camera_test.py qr.png payload.txt`, then the same on each finished wallpaper.
It must pass the perfect copy and the 4 px and 3 px (blur 0.8) rows with at least one reader. If not, raise `--strength` (0.55, 0.65) or shorten the vCard. Simple decoder checks alone are not enough: a QR that passed them once failed on a real phone. Still ask for a real scan on an iPhone and an Android phone.

## Step 6: Wallpaper layout
Follow the client's own design: colours, a font close to theirs, their art. Light backgrounds.
- **9:16 phone:** top ~500px clear for the lock-screen clock (only a faint 8-10% watermark there). Then brand name, logo, tagline, name/title, phone (largest), email/website, then the picture QR on a white rounded card (QR at least 600px wide) with "Scan to save contact". Keep text off the bottom corners.
- **16:9 landscape:** big art bleeding off the left, details and a QR card (at least 500px) on the right.
- Look at every render before sending. Fix overlaps, clipped art and leftover mask bits.

## Print guidance
Print at least 4 x 4 cm. The data is fixed once printed; for details that may change, offer a short-link QR to a web name card page instead.
