"""Generate app icons and black launch screens. Run: python3 scripts/generate-icons.py"""
from PIL import Image, ImageDraw
import os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public')

def icon(size, maskable=False):
    s = 1024
    im = Image.new('RGB', (s, s), (255, 255, 255))
    d = ImageDraw.Draw(im)
    # paper
    d.rectangle([0, 0, s, s], fill=(253, 252, 247))
    # header band
    band = int(s * 0.27)
    for y in range(band):
        t = y / band
        c = (int(250 - 12 * t), int(206 - 18 * t), int(70 - 20 * t))
        d.line([(0, y), (s, y)], fill=c)
    # perforation dots
    for x in range(40, s, 64):
        d.ellipse([x - 9, band + 22, x + 9, band + 40], fill=(205, 203, 196))
    # ruled lines
    for i in range(5):
        y = band + 150 + i * 135
        d.rounded_rectangle([110, y, s - 110, y + 14], radius=7, fill=(214, 212, 206))
    if maskable:
        pass  # full-bleed artwork already safe for masking
    return im.resize((size, size), Image.LANCZOS)

os.makedirs(os.path.join(ROOT, 'icons'), exist_ok=True)
for size in (180, 192, 512):
    icon(size).save(os.path.join(ROOT, 'icons', f'icon-{size}.png'))
icon(512, maskable=True).save(os.path.join(ROOT, 'icons', 'maskable-512.png'))
icon(32).save(os.path.join(ROOT, 'icons', 'favicon-32.png'))

# (css width, css height, scale)
DEVICES = [
    (320, 568, 2), (375, 667, 2), (414, 736, 3), (375, 812, 3), (414, 896, 2), (414, 896, 3),
    (360, 780, 3), (390, 844, 3), (428, 926, 3), (393, 852, 3), (430, 932, 3), (402, 874, 3), (440, 956, 3),
]
os.makedirs(os.path.join(ROOT, 'splash'), exist_ok=True)
links = []
for w, h, r in DEVICES:
    name = f'splash-{w*r}x{h*r}.png'
    Image.new('RGB', (w * r, h * r), (0, 0, 0)).save(os.path.join(ROOT, 'splash', name), optimize=True)
    links.append(
        f'<link rel="apple-touch-startup-image" href="./splash/{name}" '
        f'media="(device-width: {w}px) and (device-height: {h}px) and (-webkit-device-pixel-ratio: {r}) and (orientation: portrait)" />'
    )
with open(os.path.join(ROOT, 'splash', 'links.html'), 'w') as f:
    f.write('\n'.join(links) + '\n')
print('ok', len(links))
