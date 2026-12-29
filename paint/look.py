"""Contact sheet of all scenes as the page will frame them: look.py out.jpg [scene ...]"""
import sys, os
from PIL import Image
TS, TE = [0, 60, 270, 560, 770, 980], [150, 360, 650, 860, 1070, 1110]; W, H, B, RX = 1422, 800, 620, 840
def frame(n, u=None):
    u = u if u is not None else (TS[n] + TE[n]) / 2 if n else 20; o = Image.new('RGBA', (W, H)); d = (u - TS[n]) * 4.5
    def put(k, x, up, res):
        f = f'art/{n}-{k}.webp'
        if os.path.exists(f): i = Image.open(f).convert('RGBA'); i = i.resize((int(i.width / res), int(i.height / res)), Image.LANCZOS); X, Y = int(x), int(B - up); o.alpha_composite(i, (max(0, X), max(0, Y)), (max(0, -X), max(0, -Y)))
    UF = [330, 640, 400, 260, 520, 260][n]; UM = [330, 640, 300, 300, 330, 260][n]; UG = [330, 640, 430, 380, 420, 330][n]
    put('sky', -60, 860, 1.1); put('cloud', -420, [760, 0, 860, 760, 0, 700][n], [1.25, 1, 1.15, 1.25, 1, 1.25][n]); put('far', -d * .1, UF, 1.15); put('mid', -d * .35, UM, 1.25); put('ground', TS[n] * 4.5 - 920 - (u * 4.5 - RX), UG, 1.4); return o.convert('RGB')
if sys.argv[1] == 'thumbs':
    for i, (n, u, b) in enumerate(((2, 470, (760, 330, 1240, 630)), (5, 1040, (820, 330, 1300, 630)), (3, 720, (900, 260, 1422, 586)), (1, 200, (380, 250, 940, 600)))): frame(n, u).crop(b).resize((600, 375), Image.LANCZOS).save(f'art/work-{i + 1}.webp', quality=82)
elif __name__ == '__main__':
    q = [int(a) for a in sys.argv[2:]] or range(6); fs = [frame(n) for n in q]; c = 2 if len(fs) > 1 else 1; s = .68 if c == 2 else 1; w, h = int(W * s), int(H * s); S = Image.new('RGB', (w * c, h * ((len(fs) + c - 1) // c)))
    for i, f in enumerate(fs): S.paste(f.resize((w, h), Image.LANCZOS), (i % c * w, i // c * h))
    S.save(sys.argv[1], quality=88)
