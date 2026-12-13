"""Makes the installer's skin bitmaps (build/art/*.bmp) from the app's own art.
Run: python3 build/art/make-installer-art.py  (needs Pillow). The .bmp files are committed, so the
installer build itself doesn't need Python."""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

APP = os.path.join(os.path.dirname(__file__), '..', '..')
OUT = os.path.dirname(__file__)
INK = (11, 6, 24)
PINK = (255, 79, 216)
CYAN = (60, 240, 255)
FONT_DIRS = ['/usr/share/fonts/opentype/inter', 'C:/Windows/Fonts']


def font(names, size):
    for d in FONT_DIRS:
        for n in names:
            p = os.path.join(d, n)
            if os.path.exists(p):
                return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def neon_text(img, xy, text, f, color, glow=6, anchor='la'):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.text(xy, text, font=f, fill=color + (255,), anchor=anchor)
    blur = layer.filter(ImageFilter.GaussianBlur(glow))
    img.alpha_composite(blur)
    img.alpha_composite(blur)
    d2 = ImageDraw.Draw(img)
    d2.text(xy, text, font=f, fill=(255, 245, 255, 255), anchor=anchor)


def scanlines(img, alpha=26):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for y in range(0, img.size[1], 4):
        d.line([(0, y), (img.size[0], y)], fill=(0, 0, 0, alpha))
    img.alpha_composite(layer)


def vgrad(size, top, bottom, a0, a1):
    g = Image.new('RGBA', size)
    d = ImageDraw.Draw(g)
    for y in range(size[1]):
        t = y / max(1, size[1] - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        d.line([(0, y), (size[0], y)], fill=c + (int(a0 + (a1 - a0) * t),))
    return g


def side_panel(path, title_sub):
    # welcome / finish page: 164x314 at 2x
    W, H = 328, 628
    bg = Image.open(os.path.join(APP, 'games/assets/art/bg_deltahack.jpg')).convert('RGB')
    bg = bg.crop((450, 0, 830, 720)).resize((W, H), Image.LANCZOS)
    bg = ImageEnhance.Brightness(bg).enhance(0.95).convert('RGBA')
    bg.alpha_composite(vgrad((W, H), INK, INK, 90, 0))
    jx = Image.open(os.path.join(APP, 'portraits/15_cheering.png')).convert('RGBA').resize((W + 40, W + 40), Image.LANCZOS)
    glow = Image.new('RGBA', bg.size, (0, 0, 0, 0))
    glow.paste(jx, (-20, H - W - 40), jx)
    tint = Image.new('RGBA', bg.size, PINK + (0,))
    tint.putalpha(glow.split()[3].filter(ImageFilter.GaussianBlur(14)).point(lambda a: int(a * 0.7)))
    bg.alpha_composite(tint)
    bg.alpha_composite(glow)
    bg.alpha_composite(vgrad((W, 120), INK, INK, 0, 200), (0, H - 120))
    neon_text(bg, (W // 2, 34), 'JINXIE', font(['InterDisplay-ExtraBold.otf', 'Inter-ExtraBold.otf', 'bahnschrift.ttf'], 62), PINK, 8, 'mt')
    neon_text(bg, (W // 2, 106), '& THE GADGET PACK', font(['InterDisplay-Bold.otf', 'Inter-Bold.otf', 'bahnschrift.ttf'], 24), CYAN, 5, 'mt')
    neon_text(bg, (W // 2, H - 34), title_sub, font(['Inter-SemiBold.otf', 'bahnschrift.ttf'], 20), CYAN, 4, 'mb')
    scanlines(bg)
    d = ImageDraw.Draw(bg)
    d.rectangle([W - 4, 0, W, H], fill=PINK + (255,))
    d.rectangle([W - 7, 0, W - 5, H], fill=CYAN + (255,))
    bg.convert('RGB').save(os.path.join(OUT, path))


def header(path):
    # inner pages' header: 150x57 at 2x, sits on the right of a dark header band
    W, H = 300, 114
    img = Image.new('RGBA', (W, H), INK + (255,))
    face = Image.open(os.path.join(APP, 'portraits/01_grin.png')).convert('RGBA')
    face = face.crop((40, 10, 280, 200)).resize((152, 120), Image.LANCZOS)
    halo = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse([W - 150, 4, W - 6, 150], fill=PINK + (150,))
    img.alpha_composite(halo.filter(ImageFilter.GaussianBlur(18)))
    img.alpha_composite(face, (W - 152, H - 120 + 6))
    neon_text(img, (14, 32), 'GADGET', font(['InterDisplay-ExtraBold.otf', 'Inter-ExtraBold.otf'], 30), PINK, 5)
    neon_text(img, (14, 64), 'PACK', font(['InterDisplay-ExtraBold.otf', 'Inter-ExtraBold.otf'], 30), CYAN, 5)
    scanlines(img, 18)
    d = ImageDraw.Draw(img)
    d.rectangle([0, H - 4, W, H], fill=PINK + (255,))
    d.rectangle([0, H - 7, W, H - 5], fill=CYAN + (255,))
    img.convert('RGB').save(os.path.join(OUT, path))


side_panel('welcome.bmp', 'BOOTING UP…')
side_panel('finish.bmp', 'GOT YOUR BACK!')
side_panel('uninstall.bmp', 'SEE YA, PALLY!')
header('header.bmp')
print('installer art written to', OUT)
