"""Cuts the clips from tools/record-preview.sh into an App Store app preview.

    python3 tools/make-preview.py <clips-dir> <out.mp4> [WxH]

Default size is 886x1920, Apple's portrait size for the 6.9" iPhone (1200x1600 for a 13" iPad).
Output: H.264 High, 30 fps, under 30 s, with a stereo AAC track (the original tank's water sound),
which is what App Store Connect accepts. Captions are drawn here with Pillow and laid over with ffmpeg,
so ffmpeg needs no text support. Needs ffmpeg and Pillow.
"""
import os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLIPS, OUT = sys.argv[1], sys.argv[2]
W, H = map(int, (sys.argv[3] if len(sys.argv) > 3 else '886x1920').split('x'))
FONT = '/Library/Fonts/SF-Pro-Display-Light.otf'
BOLD = '/Library/Fonts/SF-Pro-Display-Medium.otf'
if not os.path.exists(FONT): FONT = BOLD = '/System/Library/Fonts/SFNS.ttf'
SOUND = os.path.join(ROOT, 'classic', 'water-loop.mp3')
ICON = os.path.join(ROOT, 'apple', 'AquaClock', 'Assets.xcassets', 'AppIcon.appiconset', 'AppIcon-1024.png')
FPS = 30
# The simulator draws the Dynamic Island into its recordings (whatever --mask says): crop off the top
# 6%, centred, which zooms in a touch and leaves the pill out of frame. Set TOP=0 for an iPad.
TOP = float(os.environ.get('TOP', '0.06'))
# On an iPad the clock sits near the top of the tank, so the captions go at the bottom, over the sand.
BOTTOM = os.environ.get('CAPTIONS', 'bottom' if W / H > 0.6 else 'top') == 'bottom'
TRIM = f'crop=iw*{1 - TOP}:ih*{1 - TOP}:(iw-ow)/2:ih*{TOP},' if TOP else ''

# (clip, start s, length s, caption line 1, line 2)
SHOTS = [
    ('1-gather',   2.0, 11.5, 'Every minute,', 'the fish tell the time'),
    ('2-night',    0.5,  4.5, 'The light follows', 'your day'),
    ('3-disperse', 3.0,  5.5, 'Then back to', 'the shoal'),
    ('4-classic',  0.5,  4.0, 'The original 2D tank,', 'one tap away'),
]
END = 3.0
tmp = tempfile.mkdtemp()
s = W / 886


def caption(path, a, b):
    """Two lines of text at the top, over a soft dark band so they read against the water."""
    band = Image.new('L', (W, H), 0)
    ImageDraw.Draw(band).rectangle([0, H - int(330 * s), W, H] if BOTTOM else [0, 0, W, int(330 * s)], fill=150)
    band = band.filter(ImageFilter.GaussianBlur(70 * s))
    img = Image.composite(Image.new('RGBA', (W, H), (3, 14, 22, 255)), Image.new('RGBA', (W, H), (0, 0, 0, 0)), band)
    d = ImageDraw.Draw(img)
    f1, f2 = ImageFont.truetype(FONT, int(58 * s)), ImageFont.truetype(BOLD, int(64 * s))
    for text, font, y, fill in ((a, f1, 120, (234, 243, 247)), (b, f2, 196, (233, 214, 169))):
        w = d.textlength(text, font=font)
        d.text(((W - w) / 2, (H - (330 - y) * s) if BOTTOM else y * s), text, font=font, fill=fill)
    img.save(path)


def end_card(path):
    img = Image.new('RGB', (W, H), (4, 20, 28))
    icon = Image.open(ICON).convert('RGB').resize((int(300 * s),) * 2, Image.LANCZOS)
    m = Image.new('L', icon.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([4 * s, 4 * s, icon.size[0] - 4 * s, icon.size[1] - 4 * s], radius=int(66 * s), fill=255)
    top = int(H * 0.30)
    img.paste(icon, ((W - icon.size[0]) // 2, top), m)
    d = ImageDraw.Draw(img)
    lines = [('Aqua Clock', ImageFont.truetype(BOLD, int(92 * s)), (234, 243, 247), top + 380 * s),
             ('Where the fish', ImageFont.truetype(FONT, int(60 * s)), (234, 243, 247), top + 520 * s),
             ('tell the time.', ImageFont.truetype(BOLD, int(60 * s)), (233, 214, 169), top + 596 * s),
             ('Now in 3D', ImageFont.truetype(FONT, int(40 * s)), (110, 199, 222), top + 730 * s)]
    for text, font, fill, y in lines:
        d.text(((W - d.textlength(text, font=font)) / 2, y), text, font=font, fill=fill)
    img.save(path)


def run(*args):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], check=True)


parts = []
for i, (clip, start, length, a, b) in enumerate(SHOTS):
    cap = os.path.join(tmp, f'cap{i}.png'); caption(cap, a, b)
    part = os.path.join(tmp, f'part{i}.mp4'); parts.append(part)
    fade = 0.35
    run('-ss', str(start), '-t', str(length), '-i', os.path.join(CLIPS, clip + '.mp4'), '-loop', '1', '-t', str(length), '-i', cap,
        '-filter_complex',
        f'[0:v]fps={FPS},{TRIM}scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1[v];'
        f'[1:v]format=rgba,fade=in:st=0.3:d=0.5:alpha=1,fade=out:st={length - 0.8}:d=0.5:alpha=1[c];'
        f'[v][c]overlay=0:0,fade=in:st=0:d={fade},fade=out:st={length - fade}:d={fade},format=yuv420p[o]',
        '-map', '[o]', '-r', str(FPS), '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-an', part)
card = os.path.join(tmp, 'end.png'); end_card(card)
part = os.path.join(tmp, 'partend.mp4'); parts.append(part)
run('-loop', '1', '-t', str(END), '-i', card, '-vf', f'fps={FPS},fade=in:st=0:d=0.4,format=yuv420p',
    '-r', str(FPS), '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', part)

lst = os.path.join(tmp, 'list.txt')
open(lst, 'w').write(''.join(f"file '{p}'\n" for p in parts))
total = sum(x[2] for x in SHOTS) + END
run('-f', 'concat', '-safe', '0', '-i', lst, '-stream_loop', '-1', '-i', SOUND,
    '-filter_complex', f'[1:a]atrim=0:{total},afade=in:st=0:d=1,afade=out:st={total - 1.5}:d=1.5,aformat=sample_rates=48000:channel_layouts=stereo[a]',
    '-map', '0:v', '-map', '[a]', '-t', str(total),
    '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-preset', 'slow', '-crf', '18',
    '-maxrate', '10M', '-bufsize', '20M', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', OUT)
print(OUT, f'{total:.1f} s')
