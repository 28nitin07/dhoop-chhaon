"""Six trails, six weathers. Run: scenes.py <n> [layer]. Layers: sky, cloud, far, mid, ground."""
import sys, time
from brush import *
TS, TE = [0, 60, 270, 560, 770, 980], [150, 360, 650, 860, 1070, 1110]
n = int(sys.argv[1]); only = sys.argv[2:] ; T0 = time.time()
trip = (TE[n] - TS[n]) * 4.5; MW, FW, GW, GX = int(1500 + trip * .35 + 20), int(1500 + trip * .1 + 20), int(trip + 1540), TS[n] * 4.5 - 920
def want(k): return not only or k in only
def save(L, k, *a, **o): L.finish(f'art/{n}-{k}.webp', *a, **o); print(n, k, round(time.time() - T0, 1), flush=True)
BARK = pal('#2b2624', '#54453a', '#8a7358', '#bfa684')

def sky(cols, streak=None, amt=.5, sy=34, seed=3, wob=.12):
    L = Layer(1600, 860, 30, 1.1, seed); v = (L.Y + 860) / 890; L.over(ramp(pal(*cols), np.clip(v + (L.noise(420, 90, 1) - .5) * wob, 0, 1)), 1.)
    if streak: L.over(hx(streak), sm(.52, .95, L.noise(320, sy, 5, 5, .6)) * amt * sm(1.05, .3, v))
    return L
def clouds(L, spec, cc, light=(-.62, -.78), base=-.3, soft=80):
    for i, (x, y, w, h, m, s) in enumerate(spec):
        col, a, t = L.cloud(cumulus(np.random.default_rng(s + 40), x, y, w, h, m), pal(*cc), light, base * sm(-h * .75 + y, y, L.Y) + .1, s * 11); f = soft / 3; L.over(col, a * (1 - sm(y - f, y + f * .9, L.Y + (L.noise(150, 26, s + 60) - .5) * soft)))
def grassland(L, top, cols, seed=0, density=1., h=(7, 16), lean=.25, dry=0., bot=None, tone=0.):
    """a slope of blades; tone follows pools of light"""
    r = np.random.default_rng(seed + 70); pool = L.noise(260, 60, 21 + seed, 4); fine = L.noise(26, 9, 22 + seed, 3); y = np.broadcast_to(L.Y, pool.shape); t = np.clip(.12 + pool * .62 + fine * .28 + tone, 0, 1); L.over(ramp(cols, t), L.below(top(L.X), 2) * (1 if bot is None else (L.Y < bot)))
    b = bot or L.down; N = int(L.w * (b + 40) / 26 * density); x = r.uniform(0, L.w, N); tp = top(x); d = r.uniform(0, 1, N) ** 1.2; yy = tp + d * (b - tp) + 3; xi, yi = np.clip((x * L.r).astype(int), 0, L.W - 1), np.clip(((yy + L.up) * L.r).astype(int), 0, L.H - 1); tt = t[yi, xi] + r.normal(.04, .12, N); H = r.uniform(*h, N) * (.6 + d * .8); L.strokes(x, yy, H, H * lean + r.normal(0, 2.4, N), r.uniform(1.1, 2.6, N) * (.7 + d * .5), ramp(cols, tt))
def flowers(L, x, y, cols, seed, size=2.2):
    r = np.random.default_rng(seed); N = len(x); c = pal(*cols)[r.integers(0, len(cols), N)] * r.uniform(.86, 1.08, N)[:, None]; L.dabs(x, y, size * r.uniform(.6, 1.2, N), r.uniform(-.6, .6, N), np.clip(c, 0, 1), .75)
def rocks(L, G, cols, seed=1, light=(-.62, -.78)):
    r = np.random.default_rng(seed); P = [(x, y, R, [(x + np.cos(a) * R * .5, y + np.sin(a) * R * .5, R * k) for a, k in zip(r.uniform(0, 6.28, 4), r.uniform(.3, .6, 4))]) for x, y, R in G]; q = L.noise(16, 22, seed + 33, 4) - .5; c, a, t = L.cloud(P, cols, light, q * .5, seed + 3, .2, .1, .22, 1.5); L.over(c, a)
def fern(L, x, y, s, cols, seed):
    r = np.random.default_rng(seed); X, Y, S, A, C = [], [], [], [], []
    for a in np.linspace(-2.95, -.2, 9) + r.normal(0, .08, 9):
        l = s * r.uniform(.75, 1.1); q = np.linspace(.08, 1, 17); px = x + np.cos(a) * l * q; py = y + np.sin(a) * l * q * 1.15 + l * .55 * q ** 2.2; w = s * .16 * np.sin(np.pi * (q * .8 + .16)); tn = .35 + .4 * (-np.sin(a)) + r.uniform(-.15, .15)
        for sd in (-1, 1): X += list(px); Y += list(py + w * .35 * sd); S += list(w); A += list(np.full(17, a + sd * 1.05)); C += list(np.full(17, tn + (.14 if sd < 0 else -.08)))
    L.dabs(np.array(X), np.array(Y), np.array(S), np.array(A), ramp(cols, np.array(C) + r.normal(0, .05, len(C))), .17)
def palm(L, x, y, h, cols, seed, s=1.):
    """a feather palm: arched ribs with separate leaflets hanging off both sides"""
    r = np.random.default_rng(seed); tx = x + r.uniform(-.12, .16) * h; L.limb([(x, y, x - h * .05, y - h * .5, tx, y - h, 10 * s, 6 * s)], BARK, seed); Q = []
    for a in np.r_[np.linspace(-3.5, .36, 13), [-2.3, -.85, -1.57]] + r.normal(0, .1, 16):
        l = 86 * s * r.uniform(.78, 1.12); q = np.linspace(.07, 1, 30); px = tx + np.cos(a) * l * q; py = y - h + np.sin(a) * l * .95 * q - l * .12 * np.sin(np.pi * q) + l * .58 * q ** 2.3; hh = l * .34 * np.sin(np.pi * (q * .84 + .13)); sg = np.sign(np.cos(a)) or 1; tn = .4 - .28 * np.sin(a) - .14 * np.cos(a) + r.uniform(-.12, .1)
        Q += [(px, py, -hh, sg * hh * .62, tn - .1), (px, py, hh * .16, sg * hh * .95, tn + .12)]
    c = lambda i: np.concatenate([q[i] for q in Q]); X = c(0); n_ = len(X); L.strokes(X, c(1), c(2) + r.normal(0, 1.2, n_) - 1e-3, c(3) + r.normal(0, 1.4, n_), np.full(n_, 2.1 * s), ramp(cols, np.repeat([q[4] for q in Q], 30) + r.normal(0, .08, n_)))
def deodar(L, x, y, h, cols, seed, snow=True):
    """a Himalayan cedar: uneven drooping shelves, snow caught here and there on the lit side"""
    r = np.random.default_rng(seed); w = h * .25; L.limb([(x, y + 5, x + r.uniform(-3, 3), y - h * .5, x, y - h, h * .045, 1.5)], BARK, seed); K = int(r.integers(9, 13)); lv = np.sort(np.linspace(.04, .97, K) + r.normal(0, .018, K)); P = []
    for q in lv:
        for sd in (-1, 1): P.append((q, sd, w * (.07 + q * .95) * r.uniform(.5, 1.2), r.uniform(.2, .58), r.random()))
    for q, sd, rad, dr, sn in P:
        m = int(rad * h / 26) + 14; u = r.uniform(0, 1, m) ** .8; th = h * .062 * (1.15 - u * .7); d = r.uniform(-.25, 1, m); X = x + sd * u * rad; Y = y - h + q * h * .92 + u * rad * dr - np.sin(u * 3.1) * rad * .07 + d * th; o = np.argsort(-d); t = .62 - d * .36 - .16 * sd * u + r.normal(0, .09, m); L.dabs(X[o], Y[o], h * .02 * r.uniform(.7, 1.4, m) + 1.3, sd * (.35 + dr) + r.normal(0, .25, m), ramp(cols, t[o]), .4)
        if snow and sn < (.66 if sd < 0 else .3): m2 = int(m * .34); u = r.uniform(r.uniform(.05, .5), r.uniform(.62, 1.02), m2); L.dabs(x + sd * u * rad, y - h + q * h * .92 + u * rad * dr - np.sin(u * 3.1) * rad * .07 - h * .008 + r.uniform(0, .3, m2) * h * .03, h * .017 * r.uniform(.7, 1.5, m2) + 1.2, sd * (.2 + dr) + r.normal(0, .15, m2), ramp(pal('#8398bd', '#bccadd', '#f1f2ee', '#fffaf0'), .7 - .3 * sd * u + r.normal(0, .12, m2)), .5)
def house(L, x, y, s, wall, roof, lit=None):
    S = 2; k = L.r * S; img = Image.new('RGBA', (L.W * S, L.H * S)); d = ImageDraw.Draw(img); p = lambda *q: [((x + a * s) * k, (y + b * s + L.up) * k) for a, b in q]; c = lambda h, m=1.: tuple(int(v * 255 * m) for v in np.clip(hx(h), 0, 1)) + (255,)
    d.polygon(p((-46, 0), (-46, -40), (46, -40), (46, 0)), fill=c(wall)); d.polygon(p((8, 0), (8, -40), (46, -40), (46, 0)), fill=c(wall, .74)); d.polygon(p((-60, -34), (-40, -72), (30, -72), (14, -34)), fill=c(roof)); d.polygon(p((14, -34), (30, -72), (62, -34)), fill=c(roof, .66)); r = np.random.default_rng(3)
    for i in range(9):
        a = i / 9; d.line(p((-60 + 20 * a, -34 - 38 * a), (14 + 16 * a, -34 - 38 * a)), fill=c(roof, .82), width=int(k * s * 1.2))
    for i in range(60): a = r.uniform(0, .95); X = r.uniform(-58 + 20 * a, 12 + 16 * a); d.line(p((X, -34 - 38 * a), (X + 2, -38 - 38 * a)), fill=c(roof, r.uniform(.8, 1.2)), width=int(k * s * 1.6))
    for wx in (-34, -14): d.polygon(p((wx, -12), (wx, -28), (wx + 11, -28), (wx + 11, -12)), fill=c(lit or '#3d4a4a')); d.line(p((wx + 5.5, -12), (wx + 5.5, -28)), fill=c('#4a372c'), width=int(k * s * 1.2))
    d.polygon(p((22, 0), (22, -26), (34, -26), (34, 0)), fill=c('#4a372c')); L.paste(img)
def ground(up, dn=250, res=1.4, seed=9): L = Layer(GW, up, dn, res, seed + n * 7); return L, (lambda x: contour(np.asarray(x) + GX))
def track(L, C, cols, wide=30, rut=True, y0=-5):
    """the riding line: a worn band with ruts and small stones"""
    e = L.noise(38, 50, 81, 4) - .5; top = C(L.X) + y0 + e * 9; bot = C(L.X) + wide + e * 12; t = .28 + L.noise(90, 12, 82, 4) * .42 + (L.noise(9, 3, 83, 3) - .5) * .45; d = (L.Y - C(L.X)) / wide; t = t + .16 * np.exp(-((d - .22) / .16) ** 2) - (.16 * np.exp(-((d - .62) / .1) ** 2) if rut else 0); L.over(ramp(cols, t), L.below(top, 5) * (1 - L.below(bot, 5))); r = L.rng; N = int(L.w * .5); x = r.uniform(0, L.w, N); y = C(x) + r.uniform(2, wide, N); s = r.uniform(.7, 2.6, N) ** 1.2; L.dabs(x + .8, y + 1, s * 1.2, np.zeros(N), np.tile(cols[0], (N, 1)), .5); L.dabs(x, y, s, np.zeros(N), ramp(cols, r.uniform(.6, 1, N)), .5)
def verge(L, C, cols, y, h, per, seed, lean=.2, w=(1.4, 3.2), dt=0.):
    r = np.random.default_rng(seed); N = int(L.w * per); x = r.uniform(0, L.w, N); cl = np.interp(x, np.linspace(0, L.w, 260), r.uniform(0, 1, 260)); H = r.uniform(*h, N) * (.35 + cl * .9); yy = C(x) + r.uniform(*y, N); pool = np.interp(x, np.linspace(0, L.w, 40), r.uniform(-.2, .2, 40)); L.strokes(x, yy, H, H * lean + r.normal(0, 3, N), r.uniform(*w, N), ramp(cols, r.uniform(.15, .85, N) + pool + dt)); return x, yy - H, cl
def bank(L, C, cols, start, seed, h=(12, 30), lean=.2, dens=1.):
    """the near slope in front of the track, darker toward the viewer"""
    r = np.random.default_rng(seed); L.over(ramp(cols, .12 + L.noise(120, 40, 91) * .4 - .3 * sm(40, 230, L.Y)), L.below(C(L.X) + start + (L.noise(30, 60, 92) - .5) * 10, 3)); N = int(L.w * 9 * dens); d = np.sort(r.uniform(0, 1, N)); x = r.uniform(0, L.w, N); y = C(x) + start + 6 + d * 215; pl = L.noise(170, 60, 93, 3); xi, yi = np.clip((x * L.r).astype(int), 0, L.W - 1), np.clip(((y + L.up) * L.r).astype(int), 0, L.H - 1); H = r.uniform(*h, N) * (.8 + d * 1.5); L.strokes(x, y, H, H * lean + r.normal(0, 4, N), r.uniform(1.6, 3.4, N) * (1 + d * .9), ramp(cols, .1 + pl[yi, xi] * .75 - d * .34 + r.normal(0, .11, N)))

GREEN = pal('#122e2b', '#1f4a3b', '#386a44', '#66934b', '#b0bd69'); far_ = lambda up, w=FW, s=7: Layer(w, up, 40, 1.15, s + n * 13); mid_ = lambda up, s=8: Layer(MW, up, 60, 1.25, s + n * 13)
wv = lambda x, s, a, w: a * (np.sin(x / w + s) * .6 + np.sin(x / w * 2.3 + s * 3.1) * .28 + np.sin(x / w * 5.1 + s * 1.7) * .12)

if n == 0: # clear after rain, a flowering plateau in the Sahyadri
    if want('sky'): save(sky(['#2f79b5', '#4d9dcb', '#82c3da', '#c3e2de', '#ebefdc'], '#eef6f4'), 'sky', 2, paper=.012, q=80)
    if want('cloud'): L = Layer(2100, 760, 40, 1.25, 5); clouds(L, [(340, -110, 640, 110, 12, 1), (1960, -90, 560, 170, 12, 2), (860, -60, 700, 130, 13, 4), (1420, -70, 980, 540, 30, 3)], ['#6f93b8', '#8fafca', '#b9cddb', '#e3e6e2', '#fff6e4', '#fffdf4']); save(L, 'cloud', 3, paper=.012, wash=.02, q=80)
    if want('far'):
        L = far_(330); L.terrain(10, 300, pal('#4c7f9a', '#6d9fae', '#93bdb4', '#bcd6b9'), 5, 330, terr=5, haze=(hx('#bcdbe0'), .5), peak=[(1080, 330, 1.), (260, 300, .8), (640, 200, .66)]); L.forest(lambda x: -46 + wv(x, 2, 26, 170), 20, 9, pal('#3f7f86', '#5b9b8a', '#86b78a', '#b9d49a'), 1., 1, fade=(hx('#c3dfd6'), .5)); save(L, 'far', 2)
    if want('mid'):
        L = mid_(330); L.forest(lambda x: -96 + wv(x, 1, 40, 210), 30, 13, pal('#1c4c46', '#2f6b4f', '#548b57', '#8cb067', '#c2cd86'), 1., 2, fade=(hx('#a8cfae'), .35)); grassland(L, lambda x: -50 + wv(x, 4, 24, 240), pal('#255a42', '#41794a', '#74a052', '#aac067', '#d3d489'), 1, 1.3, (5, 11)); house(L, 1130, -40, .62, '#efe2c6', '#b5573d'); house(L, 1190, -34, .5, '#e6d6b8', '#a34c38')
        for x, y, h, w in ((90, -14, 170, 150), (250, -30, 110, 110), (1040, -40, 96, 100), (1270, -26, 150, 150), (1390, -18, 200, 190), (1640, -10, 150, 140), (620, -34, 74, 80), (700, -36, 90, 84)): L.tree(x, y, h, w, GREEN, BARK, 9, 1., 2.6, 4)
        save(L, 'mid', 2)
    if want('ground'):
        L, C = ground(330); G = lambda x: C(x) - 13; r = L.rng
        for x, h, w in ((205, 300, 300), (1960, 290, 280)): L.tree(x, G(x) + 4, h, w, GREEN, BARK, 13, 1., 3.4, 8)
        for i in range(17): x = r.uniform(0, GW); R = r.uniform(12, 28); L.canopy([(x + r.uniform(-1.6, 1.6) * R, G(x) - R * r.uniform(.2, .7), R * r.uniform(.6, 1)) for _ in range(5)], GREEN, 1., 3, i * 7)
        grassland(L, G, GREEN, 2, .7, (8, 18), bot=40); x, y, c = verge(L, C, GREEN, (-14, -5), (14, 44), 3.2, 3); track(L, C, pal('#6b4a35', '#9a6e4a', '#c79a68', '#e6c795')); bank(L, C, GREEN, 27, 5); xx, yy, _ = verge(L, C, GREEN, (29, 40), (12, 30), 2.6, 6)
        k = r.random(len(x)) < .3 * c; flowers(L, x[k], y[k], ['#d773a8', '#e9a3c6', '#b86bb4', '#f3dd6b', '#fff3e2'], 4); N = 3400; x = r.uniform(0, GW, N); cl = np.interp(x, np.linspace(0, GW, 90), r.uniform(0, 1, 90)); d = r.uniform(0, 1, N); k = r.random(N) < cl ** 2; flowers(L, x[k], (C(x) + 34 + d * 170)[k], ['#d773a8', '#ec9fc4', '#b266b0', '#f3dd6b', '#fff3e2'], 5, 3.1); save(L, 'ground', 2)
if n == 1: # morning mist in shola forest
    MG = pal('#1b3a33', '#2f5a45', '#54804f', '#8dab62', '#cdd592'); mist = hx('#cddcd2')
    if want('sky'): L = sky(['#a9c4bf', '#c2d6cc', '#dbe6d8', '#eef0de', '#f4f2df'], '#fdfbec', .35, 90, 4, .3); save(L, 'sky', 2, paper=.012, q=78)
    def trunks(L, N, w, hz, seed, up, ytop):
        r = np.random.default_rng(seed); b = BARK * (1 - hz) + mist * hz; x = np.sort((np.arange(N) + r.uniform(.1, .9, N)) / N * L.w); L.limb([(a, 26, a + r.uniform(-16, 16), -up * .5, a + r.uniform(-30, 30), -up, w * r.uniform(.7, 1.3), w * .5) for a in x] + [(a, -up * r.uniform(.45, .7), a + 40 * s, -up * .8, a + s * r.uniform(70, 130), -up, w * .34, w * .1) for a, s in zip(x, r.choice([-1, 1], N))], b, seed); c = MG * (1 - hz) + mist * hz
        L.canopy([(r.uniform(0, L.w), r.uniform(-up, -ytop), r.uniform(50, 95)) for _ in range(int(L.w / 46))], c, .8, 4.4, seed, holes=1.); L.forest(lambda q: -26 + wv(q, seed, 18, 90), 30, 17, c, 1., seed, fade=(mist, hz * .6))
    if want('far'): L = far_(640); trunks(L, 26, 17, .8, 3, 640, 440); trunks(L, 17, 25, .64, 8, 640, 480); f = np.clip(.3 + .5 * sm(-330, -20, L.Y) + (L.noise(420, 80, 5) - .5) * .5, 0, .8); L.tint(mist, f); save(L, 'far', 2, q=78)
    if want('mid'): L = mid_(640); trunks(L, 14, 36, .38, 11, 640, 500); L.tint(mist, np.clip(.05 + .42 * sm(-240, 0, L.Y) + (L.noise(380, 60, 5) - .5) * .4, 0, .6)); save(L, 'mid', 2, q=78)
    if want('ground'):
        L, C = ground(640); r = L.rng; G = lambda x: C(x) - 12; FB = pal('#1e2622', '#3e4438', '#6d6a4c', '#a7a06c')
        for i, x in enumerate((140, 640, 1010, 1500, 1890, 2380, 2760)):
            w = (58, 40, 30, 66, 36, 50, 44)[i]; y = G(x) + 5; L.limb([(x + s * w * .2, y + 4, x + s * w, y - 8, x + s * w * 1.9, y + 5, w * .5, 3) for s in (-1, 1)] + [(x, y + 6, x + r.uniform(-18, 18), -330, x + r.uniform(-34, 34), -650, w * 1.15, w * .62), (x, -400, x + 60, -500, x + 170 * (-1) ** i, -640, w * .4, w * .15)], FB, i); N = 900; a = r.uniform(0, 1, N) ** 1.6; L.dabs(x - w * r.uniform(.05, .6, N) * (1 - a * .4), y - a * 330, r.uniform(1.4, 3.6, N), r.uniform(-1, 1, N), ramp(MG, .45 + r.normal(0, .16, N)), .6)
        L.canopy([(r.uniform(0, GW), r.uniform(-680, -585), r.uniform(46, 92)) for _ in range(int(GW / 40))], MG, .8, 5, 3, holes=1., base=-.12); L.tint(mist, .1 * sm(-60, -300, L.Y))
        for i in range(26): x = r.uniform(0, GW); R = r.uniform(12, 30); L.canopy([(x + r.uniform(-1.6, 1.6) * R, G(x) - R * r.uniform(.1, .6), R * r.uniform(.6, 1)) for _ in range(4)], MG, 1., 3.2, i * 5)
        grassland(L, G, MG, 2, .5, (6, 14), bot=40)
        for i in range(70): x = r.uniform(0, GW); fern(L, x, G(x) + 4, r.uniform(24, 52), MG, i)
        track(L, C, pal('#4d2f28', '#7d4a37', '#ab6f4e', '#d3a077')); bank(L, C, MG, 27, 5, (8, 20), .05, .8); y = np.sort(r.uniform(34, 200, 150))
        rocks(L, [(x, C(x) + 36 + r.uniform(0, 60), r.uniform(9, 24)) for x in r.uniform(0, GW, 26)], pal('#28332f', '#49564b', '#7c8767', '#b6bb8b'), 3)
        for i, q in enumerate(y): x = r.uniform(0, GW); fern(L, x, C(x) + q, r.uniform(26, 50) * (1 + q / 230), MG * (1 - .45 * q / 230), 200 + i)
        save(L, 'ground', 2)
if n == 2: # monsoon over paddy country
    RG = pal('#17352f', '#24574a', '#3d7f58', '#6fa766', '#aecb86'); rain = hx('#a9bcbc')
    if want('sky'): L = sky(['#566b78', '#6f8690', '#93a7aa', '#b9c6bf', '#cdd3c4'], '#c7d2cf', .4, 60, 6, .25); save(L, 'sky', 2, paper=.012, q=78)
    if want('cloud'): L = Layer(2100, 860, 20, 1.15, 5); clouds(L, [(250, -470, 1300, 260, 22, 5), (900, -500, 1500, 260, 26, 15), (1750, -440, 1300, 300, 26, 6), (1000, -560, 1700, 300, 26, 7), (1500, -300, 700, 130, 12, 8), (420, -280, 640, 110, 12, 9)], ['#465966', '#5a6f7b', '#76898f', '#98a8a8', '#bcc6c0', '#d6dad0'], base=-.42, soft=230); save(L, 'cloud', 3, paper=.012, wash=.02, q=78)
    if want('far'): L = far_(400); L.terrain(10, 310, pal('#4b6a74', '#5f8083', '#7d9b93', '#9db3a2'), 8, 300, haze=(rain, .7), peak=[(1050, 300, 1.05), (240, 260, .9)]); L.tint(rain, np.clip(.12 + sm(-190, 0, L.Y) * .7 + (L.noise(420, 60, 3) - .5) * .9, 0, .92)); L.forest(lambda x: -34 + wv(x, 5, 20, 150), 20, 9, pal('#3b5f62', '#4f7a72', '#6f9682', '#98b394'), 1., 1, fade=(rain, .5)); save(L, 'far', 2)
    if want('mid'):
        L = mid_(300); r = L.rng; L.forest(lambda x: -84 + wv(x, 1, 26, 200), 10, 13, pal('#24504c', '#3a6f5c', '#5c9168', '#8db27a'), 1., 2, fade=(rain, .45))
        for i in range(6): # stepped paddies holding the sky
            y = -56 + i * 13; t = (lambda x, y=y, i=i: y + wv(x, i * 2.1, 5, 160)); L.over(ramp(pal('#7f989b', '#a3b6b3', '#cad4c9'), L.noise(120, 5, 50 + i, 3)), L.below(t(L.X), 1)); N = int(L.w * 1.1); x = r.uniform(0, L.w, N); k = np.interp(x, np.linspace(0, L.w, 26), r.uniform(0, 1, 26)) > .32; x = x[k]; N = len(x); L.strokes(x, t(x) + r.uniform(3, 13, N), r.uniform(5, 11, N), r.normal(1, 1.6, N), r.uniform(1, 2, N), ramp(pal('#2d6b4b', '#4f9458', '#86bd69', '#c2dc8b'), r.uniform(.1, 1, N))); x = r.uniform(0, L.w, N); L.strokes(x, t(x) + 1.5, r.uniform(2.5, 6, N), r.normal(0, 1, N), r.uniform(1.4, 2.6, N), ramp(RG, r.uniform(.2, .8, N)))
        house(L, 1180, -46, .9, '#ddd3bd', '#9b4b3a', '#f3c877')
        for i, (x, h) in enumerate(((90, 190), (150, 150), (210, 210), (1050, 170), (1095, 205), (1290, 190), (1340, 150), (1700, 200), (1760, 160), (640, 130), (680, 160))): palm(L, x, -26, h, RG, i, .82)
        for x, h, w in ((330, 120, 130), (1245, 110, 120), (1560, 130, 150), (1900, 150, 160)): L.tree(x, -24, h, w, RG, BARK, 9, 1., 2.6, 4)
        L.tint(rain, .13); save(L, 'mid', 2)
    if want('ground'):
        L, C = ground(430); r = L.rng; G = lambda x: C(x) - 13
        for i, (x, h) in enumerate(((60, 300), (150, 250), (1120, 0), (2070, 290), (2170, 240), (3080, 300))): h and palm(L, x, G(x) + 4, h, RG, i + 30, 1.25)
        L.tree(2620, G(2620) + 4, 290, 300, RG, BARK, 13, 1., 3.4, 8)
        for i in range(24): x = r.uniform(0, GW); R = r.uniform(12, 28); L.canopy([(x + r.uniform(-1.6, 1.6) * R, G(x) - R * r.uniform(.2, .7), R * r.uniform(.6, 1)) for _ in range(5)], RG, 1., 3, i * 7)
        grassland(L, G, RG, 2, .7, (8, 18), bot=40); verge(L, C, RG, (-14, -5), (14, 46), 3.4, 3); track(L, C, pal('#3d3a38', '#5f5850', '#857a69', '#aaa08a'), 34)
        for i in range(34): # puddles
            x = r.uniform(0, GW); w = r.uniform(26, 90); y = C(x) + r.uniform(8, 27); e = ((L.X - x) / w) ** 2 + ((L.Y - y - (C(L.X) - C(x)) + (L.noise(30, 8, 77, 2) - .5) * 5) / (w * .075 + 1.6)) ** 2; m = np.clip((1 - e) * 4, 0, 1) * L.below(C(L.X) - 2) * (1 - L.below(C(L.X) + 34)); L.over(ramp(pal('#6c828a', '#93a7aa', '#c9d3cc'), L.noise(50, 2.4, 78, 3)), m)
        bank(L, C, RG, 31, 5, (14, 34), .3); verge(L, C, RG, (33, 44), (12, 32), 2.6, 6, .3); save(L, 'ground', 2)
if n == 3: # wind on a dry Deccan plateau, late sun
    WG = pal('#4a3a2c', '#80613a', '#b78f4b', '#dfbd69', '#f8e3a1'); TR = pal('#27382c', '#45583a', '#75803f', '#b3a352', '#e6cd7c'); RK = pal('#5c4644', '#8a6757', '#bb9070', '#e2bd92', '#f8dfb5'); LT = (.7, -.7); warm = hx('#f0d9a8')
    if want('sky'): save(sky(['#5f93b0', '#8fb7bf', '#c9d2b9', '#f0dfae', '#f9e2a4'], '#fff3d6', .75, 26, 8, .2), 'sky', 2, paper=.012, q=80)
    if want('cloud'): L = Layer(2100, 760, 40, 1.25, 5); clouds(L, [(300, -250, 760, 150, 14, 11), (1180, -330, 700, 90, 12, 12), (1700, -200, 900, 300, 22, 13), (900, -120, 800, 90, 13, 14)], ['#9a8fa3', '#bba6a6', '#dcc0a6', '#f4dab0', '#fff0cd', '#fffae6'], LT, -.28, 110); save(L, 'cloud', 3, paper=.012, wash=.02, q=80)
    if want('far'): L = far_(260); L.terrain(10, 200, pal('#86859a', '#a89a9a', '#cdb59a', '#ecd3a2'), 12, 360, light=1, terr=4, haze=(warm, .55), peak=[(1180, 340, .95)]); save(L, 'far', 2)
    if want('mid'):
        L = mid_(300); r = L.rng; g = lambda x: -58 + wv(x, 3, 26, 260); G = []
        for cx, m, hh in ((180, 26, 90), (1150, 30, 120), (1560, 26, 90)): G += [(cx + r.normal(0, 60) * (1 - i / m), g(cx) + 8 - i / m * hh, r.uniform(13, 30)) for i in range(m)]
        rocks(L, sorted(G, key=lambda q: q[1]), RK, 2, LT); grassland(L, g, WG, 1, 1.7, (6, 14), .75)
        for x, h, w in ((420, 110, 130), (700, 74, 90), (1330, 130, 160), (1820, 120, 140), (60, 120, 130)): L.tree(x, g(x) + 10, h, w, TR, BARK, 9, 1., 2.6, 4, light=LT)
        save(L, 'mid', 2)
    if want('ground'):
        L, C = ground(380); r = L.rng; G = lambda x: C(x) - 13; L.tree(2030, G(2030) + 4, 350, 420, TR, BARK, 17, 1., 3.4, 8, .56, LT); L.tree(330, G(330) + 4, 270, 300, TR, BARK, 13, 1., 3.4, 9, .58, LT)
        rocks(L, [(x + r.normal(0, 40), G(x) - r.uniform(-6, 26), r.uniform(16, 44)) for x in (760, 1420, 2560) for _ in range(6)], RK, 6, LT); grassland(L, G, WG, 2, .9, (10, 24), .7, bot=40); verge(L, C, WG, (-14, -5), (22, 66), 5, 3, .75); track(L, C, pal('#6e4d37', '#a47a50', '#d3a86f', '#f2d29a')); bank(L, C, WG, 40, 5, (14, 34), .75, 1.1); verge(L, C, WG, (42, 52), (10, 26), 3, 6, .75); save(L, 'ground', 2)
if n == 4: # first snow above the deodars
    SN = pal('#7d92b6', '#a4b5cf', '#ccd6e3', '#eef0f0', '#fffaf0'); DG = pal('#1b2f35', '#2c4a49', '#476a5b', '#70886c'); cold = hx('#cfd9e4'); RK = pal('#343b4a', '#555d6c', '#858a92', '#b9b9b6')
    if want('sky'): save(sky(['#7f97b8', '#a0b4cb', '#c3cfdb', '#dfe2e3', '#eee7de'], '#f1f1ee', .6, 70, 9, .25), 'sky', 2, paper=.012, q=78)
    if want('far'): L = far_(520); L.terrain(10, 500, RK, 21, 330, snow=.3, sharp=1.5, haze=(hx('#b9c8da'), .42), peak=[(1130, 300, 1.12), (780, 260, .8), (190, 330, .74), (1500, 260, .9)], depth=300, slices=210); L.tint(cold, np.clip(sm(-250, 0, L.Y) * .75 + (L.noise(400, 60, 3) - .5) * .4, 0, .85)); save(L, 'far', 2)
    def snowfield(L, top, k, bot=None):
        t = .5 + (L.noise(300, 50, 21 + k) - .5) * .8 + (L.noise(30, 7, 22 + k, 3) - .5) * .22; L.over(ramp(SN, t + .16 * sm(22, 0, L.Y - top(L.X))), L.below(top(L.X), 2.5) * (1 if bot is None else (L.Y < bot)))
    if want('mid'):
        L = mid_(330); r = L.rng; g = lambda x: -74 + wv(x, 2, 34, 230); snowfield(L, g, 1); X = np.sort(np.r_[r.normal(120, 90, 12), r.normal(1180, 130, 16), r.normal(1620, 120, 13), r.uniform(0, MW, 10)]); Y = r.uniform(2, 34, len(X))
        for i in np.argsort(Y): deodar(L, X[i], g(X[i]) + Y[i], r.uniform(90, 175), DG, i)
        L.tint(cold, .16); snowfield(L, lambda x: -18 + wv(x, 6, 14, 200), 2); save(L, 'mid', 2)
    if want('ground'):
        L, C = ground(420); r = L.rng; G = lambda x: C(x) - 13; snowfield(L, lambda x: G(x) - 5 + wv(x, 3, 7, 60), 3, 60)
        for i, (x, h) in enumerate(((70, 380), (230, 300), (700, 330), (1830, 390), (1950, 300), (2050, 350), (2690, 380), (2800, 290))): deodar(L, x, G(x) + 3, h, DG, i + 50)
        def capped(G2, k): rocks(L, G2, RK, k); r2 = np.random.default_rng(k); rocks(L, [(x + dx * R, y - R * dy, R * .34) for x, y, R in G2 for dx, dy in ((-.42, .42), (.02, .6), (.38, .46))], SN, k + 1)
        capped([(x + r.normal(0, 34), G(x) - r.uniform(-4, 10), r.uniform(12, 30)) for x in (470, 1290, 2380) for _ in range(4)], 6); track(L, C, pal('#6f7587', '#98a0b2', '#c0c8d4', '#e6e8e8'), 30); verge(L, C, pal('#5b4a3e', '#92764f', '#c9ad78'), (-12, -4), (8, 26), .35, 3, .3, (1, 1.8)); snowfield(L, lambda x: C(x) + 26 + wv(x, 9, 4, 50), 5); L.tint(hx('#6d81a8'), .6 * sm(40, 240, L.Y)); verge(L, C, pal('#4b4038', '#80694a', '#bfa678'), (34, 120), (12, 36), .32, 7, .3, (1, 2)); save(L, 'ground', 2)
if n == 5: # dusk on still water
    NG = pal('#0f1f2c', '#1a3540', '#2f5550', '#5b7a5c', '#a39a6b'); LT = (.55, -.6)
    if want('sky'):
        L = sky(['#1c2f55', '#37507f', '#7a7ca4', '#d1968f', '#f5c088'], '#e9a493', .5, 26, 10, .14); r = L.rng; N = 150; L.dabs(r.uniform(0, 1600, N), -860 + r.uniform(0, 1, N) ** 1.5 * 420, r.uniform(.5, 1.5, N), np.zeros(N), np.tile(hx('#fdf0d0'), (N, 1)), .9); save(L, 'sky', 0, paper=.012, q=82)
    if want('cloud'): L = Layer(2100, 700, 40, 1.25, 5); clouds(L, [(380, -260, 820, 90, 14, 21), (1560, -190, 900, 190, 20, 22), (1000, -130, 760, 80, 13, 23)], ['#3f4a75', '#59608c', '#86779c', '#c38d9b', '#f0b295', '#fbd5a5'], LT, -.3, 120); save(L, 'cloud', 3, paper=.012, wash=.02, q=80)
    if want('far'): L = far_(260); L.terrain(0, 220, pal('#38466f', '#4b5780', '#6b6b90', '#a38199'), 31, 340, light=1, haze=(hx('#b88d9c'), .4), peak=[(1100, 330, 1.)]); save(L, 'far', 2)
    if want('mid'):
        L = mid_(260); w = -66; L.forest(lambda x: w - 26 + wv(x, 3, 16, 150), w, 11, NG, 1., 2, light=LT, fade=(hx('#6d6a86'), .3)); house(L, 1130, w + 2, .85, '#9a8d8c', '#6b3f41', '#ffd27a')
        for i, (x, h) in enumerate(((90, 130), (140, 160), (1240, 150), (1285, 120), (1500, 140))): palm(L, x, w + 2, h, NG, i, .7)
        for x, h, q in ((260, 90, 110), (1040, 100, 120), (1390, 90, 110)): L.tree(x, w + 2, h, q, NG, BARK * .5, 9, 1., 2.6, 4, light=LT)
        row = int((w + L.up) * L.r); m = L.H - row; src = np.clip(row - 1 - (np.arange(m) * 1.05).astype(int), 0, row); R = L.im[src]; dx = ((noise(L.W, m, 60, 3, 5, 3) - .5) * np.linspace(4, 34, m)[:, None] * L.r).astype(int); R = np.take_along_axis(R, np.clip(np.arange(L.W)[None] + dx, 0, L.W - 1)[..., None].repeat(4, 2), 1); v = np.linspace(0, 1, m)[:, None]; water = ramp(pal('#e9b18c', '#b98a98', '#5f6990', '#31466f'), np.clip(v * .95 + (noise(L.W, m, 200, 4, 6, 4) - .5) * .5, 0, 1)); W2 = water * (1 - R[..., 3:] * .85) + R[..., :3] * .85 * .9; L.im[row:, :, :3] = W2; L.im[row:, :, 3] = 1; N = 260; r = L.rng; y = w + r.uniform(3, 100, N) ** 1; L.dabs(r.uniform(0, MW, N), y, r.uniform(8, 30, N), np.zeros(N), ramp(pal('#8c7f9f', '#dba596', '#fbd5a5'), r.uniform(0, 1, N)), .035); save(L, 'mid', 1)
    if want('ground'):
        L, C = ground(330); r = L.rng; G = lambda x: C(x) - 10; L.tree(170, G(170) + 4, 300, 330, NG, BARK * .5, 13, 1., 3.4, 8, light=LT); L.tree(1990, G(1990) + 4, 270, 290, NG, BARK * .5, 13, 1., 3.4, 9, light=LT); grassland(L, G, NG, 2, .7, (8, 18), bot=40); verge(L, C, NG, (-12, -4), (18, 62), 3.2, 3, .12); track(L, C, pal('#2e2c3c', '#4d4453', '#7d6667', '#b98f7d')); bank(L, C, NG, 27, 5, (14, 34), .15); x, y, c = verge(L, C, NG, (29, 42), (14, 36), 2.6, 6, .15); save(L, 'ground', 2)

if want('tuft'): # small clumps the page can sway in the wind
    c = [GREEN, pal('#1b3a33', '#2f5a45', '#54804f', '#8dab62', '#cdd592'), pal('#17352f', '#24574a', '#3d7f58', '#6fa766', '#aecb86'), pal('#4a3a2c', '#80613a', '#b78f4b', '#dfbd69', '#f8e3a1'), pal('#4b4038', '#80694a', '#bfa678', '#e2d2ae'), pal('#0f1f2c', '#1a3540', '#2f5550', '#5b7a5c', '#a39a6b')][n]
    L = Layer(420, 100, 8, 2, 77 + n); r = L.rng
    for i in range(3):
        m = 60 if n != 4 else 22; x = 70 + i * 140 + r.normal(0, 17, m); q = (x - 70 - i * 140) / 30; L.strokes(x, np.full(m, 4.) + r.uniform(-2, 3, m), r.uniform(26, 84, m) * (1.1 - np.abs(q) * .45), q * 17 + r.normal(0, 6, m), r.uniform(2, 4.4, m), ramp(c, r.uniform(.1, .85, m)))
        if n == 0: k = 9; flowers(L, 70 + i * 140 + r.normal(0, 24, k), r.uniform(-74, -34, k), ['#d773a8', '#ec9fc4', '#f3dd6b'], i, 3.6)
    L.im *= sm(6, -8, L.Y + 5 * L.noise(14, 6, 5))[..., None]; save(L, 'tuft', 1)
