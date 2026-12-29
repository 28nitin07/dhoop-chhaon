"""A small gouache kit: noise, lit lumps (clouds, canopies), leaf dabs, grass strokes, and a painterly filter.
Coordinates are world units; every Layer knows its own pixels-per-unit."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
F = np.float32
def hx(h): return np.array([int(h[i:i+2], 16) / 255 for i in (1, 3, 5)], F)
def pal(*a): return np.stack([hx(h) for h in a])
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def ramp(p, t):
    t = np.clip(t, 0, 1) * (len(p) - 1); i = np.minimum(t.astype(int), len(p) - 2); f = (t - i)[..., None]
    return p[i] * (1 - f) + p[i + 1] * f
def rs(a, w, h, m=Image.BICUBIC): return np.asarray(Image.fromarray(a.astype(F), 'F').resize((w, h), m), F)
def blur(a, s):
    if a.ndim == 3: return np.stack([blur(a[..., i], s) for i in range(a.shape[2])], -1)
    h, w = a.shape; k = max(1, s / 2.5); q = rs(a, max(2, int(w / k)), max(2, int(h / k)), Image.BOX); n = max(1, int(round(s / k)))
    for ax in (0, 1):
        for _ in range(2):
            p = np.pad(q, [(n + 1, n) if i == ax else (0, 0) for i in (0, 1)], 'edge').cumsum(ax)
            q = (np.take(p, range(2 * n + 1, p.shape[ax]), ax) - np.take(p, range(0, p.shape[ax] - 2 * n - 1), ax)) / (2 * n + 1)
    return rs(q, w, h)
def noise(w, h, sx, sy, seed, octv=4, gain=.5):
    r = np.random.default_rng(seed); out = np.zeros((h, w), F); amp = 1; tot = 0
    for _ in range(octv):
        gw, gh = int(w / sx) + 4, int(h / sy) + 4; g = r.random((gh, gw)).astype(F)
        big = rs(g, max(w, int(gw * sx)), max(h, int(gh * sy))); out += amp * big[:h, :w]; tot += amp; amp *= gain; sx = max(sx / 2, 1.2); sy = max(sy / 2, 1.2)
    out /= tot; return np.clip((out - .5) * 1.7 + .5, 0, 1)
def kuwahara(im, n):
    """edge-keeping filter that pools colour into flat brush-like patches; im is premultiplied RGBA"""
    h, w, _ = im.shape; v = im[..., :3].mean(-1) * .8 + im[..., 3] * .2; st = np.dstack([im, v, v * v]); q = np.pad(st, ((n + 1, n), (n + 1, n), (0, 0)), 'edge').astype(np.float64).cumsum(0).cumsum(1)
    def box(y0, y1, x0, x1): return (q[y1:y1 + h, x1:x1 + w] - q[y0:y0 + h, x1:x1 + w] - q[y1:y1 + h, x0:x0 + w] + q[y0:y0 + h, x0:x0 + w]) / ((y1 - y0) * (x1 - x0))
    best = np.full((h, w), 9., F); out = np.zeros_like(im)
    for y in (0, n):
        for x in (0, n):
            m = box(y, y + n + 1, x, x + n + 1).astype(F); s = m[..., 5] - m[..., 4] ** 2; k = s < best; best = np.where(k, s, best); out[k] = m[k][:, :4]
    return out

class Layer:
    def __init__(s, w, up, down, res=1.25, seed=1):
        s.w, s.up, s.down, s.r = w, up, down, res; s.W, s.H = int(w * res), int((up + down) * res); s.im = np.zeros((s.H, s.W, 4), F); s.rng = np.random.default_rng(seed); s.seed = seed
        s.X = (np.arange(s.W, dtype=F) / res)[None, :]; s.Y = (np.arange(s.H, dtype=F) / res - up)[:, None]
    def noise(s, sx, sy, k=0, o=4, g=.5): return noise(s.W, s.H, sx * s.r, sy * s.r, s.seed * 100 + k, o, g)
    def over(s, rgb, a): # composite colour (H,W,3 or 3) with coverage a
        a = np.broadcast_to(np.clip(a, 0, 1), (s.H, s.W))[..., None]; s.im[..., :3] = s.im[..., :3] * (1 - a) + rgb * a; s.im[..., 3:] = s.im[..., 3:] * (1 - a) + a
    def below(s, top, soft=.8): return np.clip((s.Y - top) * s.r / soft + .5, 0, 1)
    def tint(s, c, a): # glaze only over what is painted
        a = (np.broadcast_to(np.clip(a, 0, 1), (s.H, s.W)) * s.im[..., 3])[..., None]; s.im[..., :3] = s.im[..., :3] * (1 - a) + c * a
    def lumps(s, puffs, colors, light=(-.45, -.8, .5), warp=.22, fine=.45, base=None, soft=1.2, poster=.35, k=1, flat=1., contrast=1.):
        """spheres joined by height, shaded as one mass: cumulus, tree canopies, shrubs, snow"""
        H = np.full((s.H, s.W), -1e4, F); C = np.zeros((s.H, s.W), F); mr = float(np.median([p[2] for p in puffs]))
        n1 = s.noise(mr * 1.1, mr * 1.1, k, 5, .62) - .5; n2 = s.noise(mr * 1.1, mr * 1.1, k + 7, 5, .62) - .5
        for x, y, r, z in puffs:
            x0, x1 = int(max(0, (x - r * 1.5) * s.r)), int(min(s.W, (x + r * 1.5) * s.r)); y0, y1 = int(max(0, (y - r * 1.5 + s.up) * s.r)), int(min(s.H, (y + r * 1.5 + s.up) * s.r))
            if x1 <= x0 or y1 <= y0: continue
            sl = (slice(y0, y1), slice(x0, x1)); d = 1 - ((s.X[:, x0:x1] + n1[sl] * r * warp * 3 - x) ** 2 + ((s.Y[y0:y1] + n2[sl] * r * warp * 3 - y) * flat) ** 2) / (r * r)
            C[sl] = np.maximum(C[sl], np.clip(d * r * s.r / soft / 2, 0, 1)); h = z + r * np.sqrt(np.maximum(d, 0)); H[sl] = np.where(d > 0, np.maximum(H[sl], h), H[sl])
        lo = min(p[3] for p in puffs) - 1; H = np.maximum(H, lo); L = np.array(light, F); L /= np.linalg.norm(L)
        def lit(b, g):
            q = blur(H, b * s.r); gy, gx = np.gradient(q, 1 / s.r); n = np.sqrt(gx * gx * g + gy * gy * g + 1); return (-gx * g ** .5 * L[0] - gy * g ** .5 * L[1] + L[2]) / n
        t = lit(mr * .5, 1.3) * (1 - fine) + lit(mr * .08 + .8, .8) * fine; t = (t * .62 + .36 - .5) * contrast + .5 + (n1) * .2
        if base is not None: t = t + base
        st = 5.; q = np.floor(t * st) / st + sm(.3, .7, t * st % 1) / st; t = t * (1 - poster) + q * poster; return ramp(colors, t), C, t
    def window(s, x0, y0, x1, y1):
        X0, X1 = int(np.clip(x0 * s.r - 3, 0, s.W)), int(np.clip(x1 * s.r + 3, 0, s.W)); Y0, Y1 = int(np.clip((y0 + s.up) * s.r - 3, 0, s.H)), int(np.clip((y1 + s.up) * s.r + 3, 0, s.H)); return X0, Y0, X1 - X0, Y1 - Y0
    def dabs(s, x, y, size, ang, col, asp=.42, alpha=255):
        """thousands of small opaque leaf-shaped touches"""
        S = 2; m = float(np.max(size)) if len(x) else 0; B = s.window(x.min() - m, y.min() - m, x.max() + m, y.max() + m) if len(x) else (0, 0, 0, 0)
        if B[2] < 1 or B[3] < 1: return
        img = Image.new('RGBA', (B[2] * S, B[3] * S)); d = ImageDraw.Draw(img); k = s.r * S; c = np.clip(col * 255, 0, 255).astype(int)
        ca, sa = np.cos(ang) * size * k, np.sin(ang) * size * k; px, py = x * k - B[0] * S, (y + s.up) * k - B[1] * S
        for i in range(len(x)):
            a, b = ca[i], sa[i]; u, v = -b * asp, a * asp; X, Y = px[i], py[i]
            d.polygon((X - a, Y - b, X - a * .3 + u, Y - b * .3 + v, X + a * .5 + u * .8, Y + b * .5 + v * .8, X + a, Y + b, X + a * .4 - u * .8, Y + b * .4 - v * .8, X - a * .4 - u, Y - b * .4 - v), fill=(c[i, 0], c[i, 1], c[i, 2], alpha))
        s.paste(img, B)
    def strokes(s, x, y, h, lean, wid, col):
        """tapered blades from root (x,y) up to height h"""
        S = 2
        if not len(x): return
        ml, mh = np.abs(lean).max() + wid.max(), np.abs(h).max() + 2; B = s.window(x.min() - ml, y.min() - mh, x.max() + ml, y.max() + mh)
        if B[2] < 1 or B[3] < 1: return
        img = Image.new('RGBA', (B[2] * S, B[3] * S)); d = ImageDraw.Draw(img); k = s.r * S; c = np.clip(col * 255, 0, 255).astype(int)
        for i in np.argsort(y):
            X, Y, hh, l, w = x[i] * k, (y[i] + s.up) * k, h[i] * k, lean[i] * k, wid[i] * k * .5; X -= B[0] * S; Y -= B[1] * S
            d.polygon((X - w, Y, X - w * .8 + l * .25, Y - hh * .5, X + l, Y - hh, X + w * .8 + l * .25, Y - hh * .48, X + w, Y), fill=(c[i, 0], c[i, 1], c[i, 2], 255))
        s.paste(img, B)
    def limb(s, pts, cols, k=0):
        """list of (x0,y0,cx,cy,x1,y1,w0,w1): painted trunks with a lit side"""
        S = 2; A = np.array(pts, float); mw = A[:, 6:].max() * 1.6; B = s.window(A[:, [0, 2, 4]].min() - mw, A[:, [1, 3, 5]].min() - mw, A[:, [0, 2, 4]].max() + mw, A[:, [1, 3, 5]].max() + mw)
        if B[2] < 2 or B[3] < 2: return
        m = Image.new('L', (B[2] * S, B[3] * S)); lt = Image.new('L', (B[2] * S, B[3] * S)); d, e = ImageDraw.Draw(m), ImageDraw.Draw(lt); q = s.r * S; r = np.random.default_rng(s.seed + k + 5)
        for x0, y0, cx, cy, x1, y1, w0, w1 in pts:
            t = np.linspace(0, 1, 26); a = 1 - t; x = a * a * x0 + 2 * a * t * cx + t * t * x1 + np.cumsum(r.normal(0, w0 * .018, 26)); y = a * a * y0 + 2 * a * t * cy + t * t * y1; dx, dy = np.gradient(x), np.gradient(y); n = np.hypot(dx, dy) + 1e-6; w = (w0 + (w1 - w0) * t ** .8) / 2 * (1 + r.normal(0, .06, 26)); nx, ny = -dy / n, dx / n; sg = -1 if nx.mean() > 0 else 1; nx, ny = nx * sg, ny * sg
            for D, f0, f1 in ((d, -1, 1), (e, .05, .94)):
                sgn = -1 if D is e else 1; sx = np.ones(26)
                P = [((x[i] + nx[i] * w[i] * f0 * (sx[i] if D is e else 1)) * q - B[0] * S, (y[i] + ny[i] * w[i] * f0 * (sx[i] if D is e else 1) + s.up) * q - B[1] * S) for i in range(26)] + [((x[i] + nx[i] * w[i] * f1 * (sx[i] if D is e else 1)) * q - B[0] * S, (y[i] + ny[i] * w[i] * f1 * (sx[i] if D is e else 1) + s.up) * q - B[1] * S) for i in range(25, -1, -1)]
                D.polygon(P, fill=255)
        g = lambda i: np.asarray(i.resize((B[2], B[3]), Image.BOX), F) / 255
        M, Q = g(m), blur(g(lt), 1.4 * s.r); n = noise(B[2], B[3], 5 * s.r, 46 * s.r, s.seed * 100 + 31 + k, 4); t = np.clip(Q * .55 + (n - .5) * .75 + .24, 0, 1); M = M[..., None]; sl = (slice(B[1], B[1] + B[3]), slice(B[0], B[0] + B[2])); s.im[sl] = s.im[sl] * (1 - M) + np.dstack([ramp(cols, t), np.ones_like(t)]) * M
    def paste(s, img, B=None):
        B = B or (0, 0, s.W, s.H); a = np.asarray(img, F) / 255; a[..., :3] *= a[..., 3:]; i = np.stack([rs(a[..., j], B[2], B[3], Image.BOX) for j in range(4)], -1); sl = (slice(B[1], B[1] + B[3]), slice(B[0], B[0] + B[2])); s.im[sl] = s.im[sl] * (1 - i[..., 3:]) + i
    def tree(s, x, y, h, w, cols, bark, n=9, dens=1., leaf=3.4, seed=0, crown=.74, light=(-.62, -.78)):
        r = np.random.default_rng(seed + int(x)); cy = y - h * (1 - crown / 2); G = []
        for i in range(n):
            a = r.uniform(0, 6.28); d = r.uniform(.1, 1) ** .6; G.append((x + np.cos(a) * d * w * .4, cy + np.sin(a) * d * h * crown * .3, min(w * .27, h * crown * .36) * r.uniform(.55, 1)))
        tw = max(3, w * .07); s.limb([(x, y + 6, x + r.uniform(-.08, .08) * w, y - h * .3, x + r.uniform(-.04, .04) * w, cy, tw * 1.5, tw * .6)] + [(x, y - h * (1 - crown) * .8, x + (c[0] - x) * .3, y - h * .5, c[0], c[1], tw * .6, tw * .15) for c in G[:6]], bark, int(x) % 97)
        s.canopy(G, cols, dens, leaf, seed + int(x) % 991, light)
    def canopy(s, G, cols, dens=1., leaf=3.4, seed=0, light=(-.62, -.78), holes=.8, base=0.):
        """masses of leaves: lit like clouds, then broken up with thousands of leaf touches"""
        r = np.random.default_rng(seed + 9); G = sorted(G, key=lambda g: g[1]); m = 1.75; x0 = max(0, min(g[0] - g[2] * m for g in G)); x1 = min(s.w, max(g[0] + g[2] * m for g in G)); y0 = max(-s.up, min(g[1] - g[2] * m for g in G)); y1 = min(s.down, max(g[1] + g[2] * m for g in G))
        if x1 - x0 < 6 or y1 - y0 < 6: return
        q = Layer(x1 - x0, -y0, y1, s.r, seed % 9973 + 3); P = []
        for gx, gy, R in G:
            B = [(gx - x0 + np.cos(a) * R * d, gy + np.sin(a) * R * d * .9, R * k) for a, d, k in zip(r.uniform(0, 6.283, 20), r.uniform(.3, 1.08, 20), r.uniform(.14, .42, 20))]; P.append((gx - x0, gy, R, sorted(B, key=lambda b: -b[2])))
        lo, hi = min(g[1] for g in G), max(g[1] for g in G) + 1; bs = -.2 * sm(lo, hi, q.Y) + .05 + base; col, C, t = q.cloud(P, cols, light, bs, 3, .16, .22, .34); hole = sm(.24, .36, q.noise(leaf * 4, leaf * 3, 9, 3)); q.over(col, C * (1 - (1 - hole) * holes))
        R = np.array([g[2] for g in P]); A = np.array([g[:3] for g in P]); N = int((R ** 2).sum() / leaf ** 2 * 1.5 * dens); i = r.choice(len(P), N, p=R ** 2 / (R ** 2).sum()); a = r.uniform(0, 6.283, N); d = r.uniform(0, 1.2, N) ** .6 * 1.05
        x, y = A[i, 0] + np.cos(a) * d * A[i, 2], A[i, 1] + np.sin(a) * d * A[i, 2]; xi, yi = np.clip((x * q.r).astype(int), 0, q.W - 1), np.clip(((y + q.up) * q.r).astype(int), 0, q.H - 1); T = np.where(C[yi, xi] > .4, t[yi, xi], .4 + .28 * (np.cos(a) * light[0] + np.sin(a) * light[1]) + base) + r.normal(0, .1, N); o = np.argsort(T); q.dabs(x[o], y[o], leaf * r.uniform(.55, 1.2, N), r.uniform(-.9, .9, N), ramp(cols, T[o]))
        X, Y = int(x0 * s.r), int((y0 + s.up) * s.r); h, W = min(q.H, s.H - Y), min(q.W, s.W - X); a = q.im[:h, :W, 3:]; s.im[Y:Y + h, X:X + W] = s.im[Y:Y + h, X:X + W] * (1 - a) + q.im[:h, :W]
    def forest(s, top, bottom, R, cols, dens=1., seed=0, light=(-.62, -.78), pool=.5, fade=None):
        """a hillside of tree crowns seen from afar; fade=(colour, amount) lays mist toward the foot"""
        r = np.random.default_rng(seed + 4); xs = np.arange(0, s.w + R, 1.); tp = top(xs); t0 = tp.min(); G = []; y = t0
        s.over(cols[1], s.below(top(s.X), 2) * (s.Y < bottom + 2))
        while y < bottom + R:
            k = R * (.75 + .5 * (y - t0) / max(1, bottom - t0))
            for x in np.arange(-R, s.w + R, k * 1.25 / dens): x += r.normal(0, k * .4); yy = y + r.normal(0, k * .3); (yy > np.interp(x, xs, tp) - k * .1) and G.append((x, yy, k * r.uniform(.6, 1.1)))
            y += k * .72 / dens
        P = [(x, y, q, [(x + np.cos(a) * q * .75, y + np.sin(a) * q * .75, q * b) for a, b in zip(r.uniform(-3.6, .4, 5), r.uniform(.25, .5, 5))]) for x, y, q in G]; pl = (s.noise(330, 130, 41 + seed, 3) - .5) * pool * 2
        col, C, t = s.cloud(P, cols, light, pl, 5 + seed, .16, .12, .3, 1.4)
        if fade: c, amt = fade; f = np.clip(sm(t0, bottom, s.Y) * amt + amt * .15 + (s.noise(260, 50, 47 + seed) - .5) * amt * .5, 0, 1)[..., None]; col = col * (1 - f) + c * f
        s.over(col, C)
    def terrain(s, base, height, cols, seed, scale=300, snow=None, sharp=1.7, light=-1, haze=None, slices=170, depth=520, peak=None, terr=0):
        """a real height field, lit from one side and drawn slice by slice, front to back"""
        W = s.W // 2; D = slices * 2; n = np.zeros((D, W), F); amp, sc, tot = 1., scale * s.r / 2, 0
        for o in range(6): q = 1 - np.abs(noise(W, D, sc, sc * .62, seed * 31 + o, 1) * 2 - 1); n += amp * q ** sharp; tot += amp; amp *= .43; sc = max(2, sc * .5)
        n /= tot; X = np.arange(W) / W * s.w; e = np.zeros(W, F) + .55
        for px, pw, ph in peak or []: e = np.maximum(e, ph * np.exp(-np.abs((X - px) / pw) ** 1.35))
        zz = np.linspace(0, 1, D)[:, None]; h = (.5 + .62 * n) * (e[None] - .12) * (.86 + .28 * n) * (.35 + .65 * np.sin(np.pi * np.clip(zz * .9 + .08, 0, 1)))
        if terr: k = h * terr; h = h * .45 + (np.floor(k) + sm(.55, .95, k % 1)) / terr * .55
        gy, gx = np.gradient(blur(h, 1.1) * height); gx, gy = gx * s.r / 2 * 1.3, gy * .9; nm = np.sqrt(gx ** 2 + gy ** 2 + 1); t = (light * gx * .75 + .5 * gy + .62) / nm * .8 + .12 + (n - n.mean()) * .35; ylo = np.full(s.W, 1e9, F); out = np.zeros((s.H, s.W, 3), F); al = np.zeros((s.H, s.W), F); px = np.linspace(0, W - 1, s.W).astype(int)
        steep = nm - 1; sn = None if snow is None else sm(snow - .1, snow + .1, h - np.clip(steep - .9, 0, 1) * .16 + (noise(W, D, 9, 9, seed + 5) - .5) * .12)
        c = ramp(cols, t)
        if sn is not None: c = c * (1 - sn[..., None]) + ramp(pal('#6f86ae', '#9db0cd', '#d6dde8', '#fbf6ee'), t * 1.15) * sn[..., None]
        for z in range(D): # near slices first
            y = base - h[z, px] * height - z / D * depth * .16; m = (s.Y >= y[None]) & (s.Y < ylo[None]) & (s.Y < base + 2)
            q = c[z, px]
            if haze is not None: f = haze[1] * (z / D) ** .8; q = q * (1 - f) + haze[0] * f
            out = np.where(m[..., None], q[None], out); al = np.maximum(al, m); ylo = np.minimum(ylo, y)
        s.over(out, blur(al, .7))
    def finish(s, name, n=2, paper=.035, q=82, wash=.05, fmt='webp', mix=.75):
        im = s.im if n == 0 else s.im * (1 - mix) + kuwahara(s.im, n) * mix; a = np.clip(im[..., 3:], 0, 1); rgb = im[..., :3] / np.maximum(a, 1e-3)
        g = (s.noise(2.2, 2.2, 71, 2) - .5) * paper * 2; c = (s.noise(210, 160, 72, 3) - .5) * wash * 2; rgb = rgb + g[..., None] + c[..., None] * np.array([1.1, .5, -.9], F)
        o = np.dstack([np.clip(rgb, 0, 1), a]); o = (o * 255 + .5).astype(np.uint8); m = Image.fromarray(o, 'RGBA'); m = m if (o[..., 3] < 255).any() else m.convert('RGB'); m.save(name, 'WEBP', quality=q, method=4, alpha_quality=80); return m

def contour(x): return 11 * np.sin(x / 310) + 6 * np.sin(x / 137 + 1) + 2.5 * np.sin(x / 61)
def cumulus(r, x, y, w, h, n=9):
    """a towering cloud: big masses, then crowns budding on crowns"""
    P = []
    for i in range(n):
        t = r.uniform(-1, 1); q = (1 - abs(t) ** 1.6); R = w * r.uniform(.12, .2) * (.6 + q * .6); P.append((x + t * w * .46, y - r.uniform(.1, .8) * h * q - R * .4, R, r.uniform(0, w * .08)))
    out = list(P)
    for lvl, (m, k) in enumerate(((7, .5), (6, .46), (4, .45))):
        nx = []
        for px, py, R, z in P:
            for a in r.uniform(-3.3, .2, m): nx.append((px + np.cos(a) * R * .86, min(y, py + np.sin(a) * R * .8), R * k * r.uniform(.6, 1.15), z + R * r.uniform(.1, .42)))
        out += nx; P = nx if lvl < 1 else [nx[i] for i in r.choice(len(nx), min(len(nx), 150), replace=False)]
    return out

def _cloud(s, groups, colors, light=(-.62, -.78), base=None, k=1, edge=.1, grain=.16, bud=.3, soft=1.6):
    """groups: [(x, y, R, buds)] back to front. Each mass is shaded as one round form, its buds as small forms on it,
    so light pools into broad planes the way a painted cumulus does."""
    lx, ly = np.array(light) / np.hypot(*light); n1 = (s.noise(46, 40, k, 5, .55) - .5) * 2; n2 = (s.noise(46, 40, k + 7, 5, .55) - .5) * 2; f1 = s.noise(130, 70, k + 13, 5, .6) - .5
    tone = np.zeros((s.H, s.W), F); A = np.zeros((s.H, s.W), F)
    for gx, gy, R, buds in groups:
        m = R * 1.9; x0, x1 = int(max(0, (gx - m) * s.r)), int(min(s.W, (gx + m) * s.r)); y0, y1 = int(max(0, (gy - m + s.up) * s.r)), int(min(s.H, (gy + m + s.up) * s.r))
        if x1 - x0 < 2 or y1 - y0 < 2: continue
        sl = (slice(y0, y1), slice(x0, x1)); X = s.X[:, x0:x1] + n1[sl] * R * edge; Y = s.Y[y0:y1] + n2[sl] * R * edge
        big = ((X - gx) * lx + (Y - gy) * ly) / R; a = np.clip((1 - np.hypot(X - gx, Y - gy) / R) * R * s.r / soft + .5, 0, 1); t = .5 + .42 * big
        for bx, by, br in buds:
            d = np.hypot(X - bx, Y - by) / br; q = np.clip((1 - d) * br * s.r / soft + .5, 0, 1); loc = ((X - bx) * lx + (Y - by) * ly) / br; tb = .5 + .42 * ((bx - gx) * lx + (by - gy) * ly) / R * .8 + bud * loc * (1 - .35 * d); t = t * (1 - q) + tb * q; a = np.maximum(a, q)
        tone[sl] = tone[sl] * (1 - a) + t * a; A[sl] = A[sl] * (1 - a) + a
    t = tone + f1 * grain * 2
    if base is not None: t = t + base
    st = 6.; q = (np.floor(t * st) + sm(.15, .85, t * st % 1)) / st; t = t * .55 + q * .45; return ramp(colors, t), A, t
Layer.cloud = _cloud

def cumulus(r, x, y, w, h, n=12, top=.5):
    """x,y is the middle of the flat base. Masses pile up under a dome; buds crown the lit side."""
    G = []
    for i in range(n):
        q = i / max(1, n - 1); t = r.uniform(-1, 1) * (1 - .15 * q); lim = h * (1 - abs(t - (top - .5)) ** 1.7); R = w * r.uniform(.085, .15) * (1.15 - .35 * abs(t)); G.append([x + t * w * .5, y - R * .3 - r.uniform(.05, .95) * max(0, lim - R), R])
    G.sort(key=lambda g: g[1]); out = []
    for gx, gy, R in G:
        B = []
        for lvl, (m, a0, a1, d0, d1, s0, s1) in enumerate(((8, -3.5, .3, .72, .95, .3, .46), (15, -3.5, .3, .95, 1.12, .12, .24), (7, -3.3, .1, .3, .7, .2, .34))):
            for a in r.uniform(a0, a1, m): d = r.uniform(d0, d1); B.append((gx + np.cos(a) * R * d, min(gy + np.sin(a) * R * d, y), R * r.uniform(s0, s1)))
        out.append((gx, gy, R, sorted(B, key=lambda b: -b[2])))
    return out
