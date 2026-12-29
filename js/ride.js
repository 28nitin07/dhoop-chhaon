// Ride: turns scroll position into distance, then draws the world around the rider.
// "u" is scroll measured in percent of one screen height. World x = u * 8.
'use strict';
{
const $ = s => document.querySelector(s), cv = $('#world'), g = cv.getContext('2d', { alpha: false });
const pages = [...document.querySelectorAll('.page')], still = matchMedia('(prefers-reduced-motion: reduce)');
// scroll ranges over which each page is fully "here"
const HOLD = [[0, 60], [160, 380], [480, 700], [800, 1020], [1120, 1340], [1440, 1540]], STOP = [0, 272, 590, 905, 1235, 1540], END = 1540;
const zone = u => { for (let i = 0; i < 6; i++) { if (u <= HOLD[i][1]) return i; if (i < 5 && u < HOLD[i + 1][0]) return i + smooth((u - HOLD[i][1]) / (HOLD[i + 1][0] - HOLD[i][1])); } return 5; };
const zX = x => zone(x / 8);
const key = (a, z) => { const i = Math.min(z | 0, a.length - 2), t = z - i; return Array.isArray(a[0]) ? a[i].map((v, k) => lerp(v, a[i + 1][k], t)) : lerp(a[i], a[i + 1], t); };
const H = a => a.map(hex);

// ---------- colour of the day ----------
const SKY = [H(['#ee8d78', '#0f4a3f', '#38b0cd', '#ec6a3b', '#07142f', '#5fa9d0']), H(['#f8b890', '#2c7d62', '#86d2d4', '#f7943f', '#133c66', '#f5c3b0']), H(['#fde6b4', '#b4d68c', '#f0f3cf', '#ffd271', '#4a88a3', '#ffe9c4'])];
const MID = H(['#3f8f73', '#2f7f56', '#9ab565', '#d97a3e', '#1c4166', '#b28d92']), NEAR = H(['#1f6b57', '#1d5f45', '#5f9a50', '#bd5a36', '#142f52', '#8a6f7e']);
const VERGE = H(['#2f7a4c', '#24633f', '#86a84a', '#d9803c', '#20385a', '#9d8186']), PATH = H(['#c9683f', '#a5502f', '#565d66', '#f0a552', '#41597a', '#cdaa98']), PATHL = H(['#e88f58', '#cf7444', '#7b838a', '#ffc877', '#6582a3', '#f0d0b4']), FRONT = H(['#175242', '#0f4031', '#3f7440', '#a94a30', '#0f2140', '#5a4a62']), DEEP = H(['#0a332c', '#06281f', '#173f33', '#4a1a26', '#060d20', '#262544']);
const SUN = [[-215, 62], [-330, 0], [-470, 34], [-168, 118], [70, 120], [-250, 0]], SUNC = H(['#fff3cc', '#fff3cc', '#fffbe2', '#ffe795', '#ffd070', '#fff6df']);
const NIGHT = hex('#0d2347');

// ---------- ground ----------
const ROLL = [x => 5 * Math.sin(x / 260), x => 15 * Math.sin(x / 210) + 7 * Math.sin(x / 91), x => 5 * Math.sin(x / 460), x => 25 * Math.sin(x / 320) + 9 * Math.sin(x / 127), x => 13 * Math.sin(x / 170) + 7 * Math.sin(x / 67), x => 7 * Math.sin(x / 240)];
const BUMP = [.3, 1.6, .05, 1, 3.4, 1.4];
const two = (a, z, x) => { const i = Math.min(z | 0, 4), t = z - i; return t ? lerp(a[i](x), a[i + 1](x), t) : a[i](x); };
const climb = x => -330 * smooth((x - 8500) / 2900);
const land = x => { const z = zX(x); return climb(x) + two(ROLL, z, x) + key(BUMP, z) * (Math.sin(x / 13.7) + Math.sin(x / 7.9 + 1.3) * .6); };
const HILL = [[78, 26], [96, 30], [44, 14], [66, 34], [96, 46], [70, 30]], KNOLL = [[34, 14], [48, 16], [20, 7], [30, 20], [44, 24], [28, 13]];

// ---------- what stands where ----------
const S = (n, w, h, ax, ay, v = 0, opt = {}, ...args) => () => bake(n + v + (opt.tint || ''), w, h, ax, ay, (c, r) => D[n](c, r, ...args), { seed: n.length * 17 + n.charCodeAt(1) + v * 101, ...opt });
const NT = 'rgba(9,28,62,.62)';
const A = {
  palm: v => S('palm', 450, 480, 215, 460, v), palmD: v => S('palm', 450, 480, 215, 460, v, {}, G.day, 300), areca: v => S('areca', 260, 480, 130, 470, v), banana: v => S('banana', 300, 260, 150, 240, v), teak: v => S('teak', 500, 590, 250, 575, v), banyan: S('banyan', 780, 520, 390, 505), bamboo: v => S('bamboo', 360, 440, 180, 430, v), fern: v => S('fern', 200, 110, 100, 90, v), grass: v => S('grass', 90, 48, 45, 40, v),
  dry: v => S('grass', 90, 48, 45, 40, v + 10, {}, ['#8f4a2c', '#cf8a3e', '#f3c266'], 26), cold: v => S('grass', 90, 48, 45, 40, v + 20, {}, ['#1a3152', '#36587d', '#6f94b2'], 20), alp: v => S('grass', 90, 48, 45, 40, v + 30, {}, ['#77606f', '#a98a7c', '#d9b58a'], 20),
  gulmohar: v => S('gulmohar', 620, 400, 310, 390, v), neem: v => S('neem', 420, 410, 210, 400, v), khejri: v => S('khejri', 320, 260, 160, 250, v), thor: v => S('thor', 200, 130, 100, 120, v),
  boulders: v => S('boulders', 460, 270, 230, 258, v), boulder: v => S('boulder', 200, 100, 100, 90, v), rocks: v => S('rocks', 250, 110, 120, 100, v), rocksD: v => S('rocks', 250, 110, 120, 100, v + 5, {}, PASS), cairn: v => S('cairn', 90, 110, 45, 100, v), cairnN: v => S('cairn', 90, 110, 45, 100, v + 5, {}, SPITI),
  house: S('house', 340, 190, 170, 178), elephant: S('elephant', 300, 200, 130, 192), calf: S('elephant', 300, 200, 130, 192, 1, {}, true), peacock: S('peacock', 210, 115, 155, 106), cow: S('cow', 210, 130, 105, 120), camel: S('camel', 260, 215, 110, 205), camelman: S('camelman', 260, 260, 110, 250), truck: S('truck', 420, 225, 205, 212), auto: S('auto', 180, 130, 90, 120), stall: S('stall', 420, 222, 160, 212), pole: S('pole', 80, 310, 40, 304), hut: S('hut', 270, 180, 115, 170), chhatri: S('chhatri', 260, 270, 130, 262), yak: S('yak', 230, 125, 115, 118), tent: S('tent', 350, 196, 170, 190), chortenN: S('chorten', 180, 240, 90, 233), chorten: S('chorten', 180, 240, 90, 233, 1, {}, true), pass: S('pass', 290, 208, 145, 200),
  stone: (v, ...a) => S('stone', 90, 100, 45, 94, v, {}, ...a), leaf: v => S('leaf', 420, 220, 200, 205, v)
};
// [x, sprite, scale, flip, sink]
const NEARBY = [
  [-640, A.banana(1), .7, 1], [-420, A.fern(2), 1, 1], [-215, A.palm(2), .8, -1], [-130, A.fern(1), .8, 1], [300, A.palm(3), 1.02, -1], [250, A.stone(1, '#ffd21f', 'कोझिकोड', 'KOZHIKODE', '0'), 1, 1], [560, A.house, 1.12, 1], [392, A.banana(2), .84, 1], [745, A.palm(1), 1.08, 1], [792, A.banana(1), .7, -1], [930, A.palm(2), .94, 1], [1040, A.areca(1), .95, 1],
  [1150, A.teak(1), .9, 1], [1220, A.fern(2), 1, 1], [1330, A.stone(2, '#2f9e58', 'वायनाड', 'WAYANAD', '12'), 1, 1], [1420, A.areca(2), 1, 1], [1530, A.teak(2), 1, -1], [1610, A.fern(1), 1.15, 1], [1725, A.bamboo(1), 1, 1], [1885, A.peacock, 1, 1], [2060, A.banyan, 1.02, 1], [2010, A.fern(2), .9, 1], [2345, A.fern(1), 1.1, -1], [2420, A.teak(1), 1, -1], [2560, A.elephant, 1.06, 1], [2394, A.calf, .56, 1], [2745, A.bamboo(2), 1.02, -1], [2830, A.fern(2), 1.1, 1], [2920, A.teak(2), 1, 1], [3070, A.areca(1), .95, -1], [3170, A.fern(1), .9, 1], [3250, A.teak(1), .84, 1], [3390, A.bamboo(1), .78, 1],
  [3560, A.palmD(4), .95, 1], [3690, A.boulder(1), 1, 1], [3790, A.stone(3, '#ffd21f', 'हम्पी', 'HAMPI', '8'), 1, 1], [3990, A.gulmohar(1), 1.06, 1], [4060, A.cow, .92, 1], [4330, A.boulders(1), .84, 1], [4640, A.stall, 1.06, 1], [4440, A.neem(1), .84, 1], [5150, A.truck, 1.06, 1], [5420, A.palmD(5), 1, -1], [5500, A.auto, 1.02, 1], [5720, A.gulmohar(2), .96, -1], [5890, A.boulders(2), .88, -1], [6010, A.neem(1), .7, -1],
  [6130, A.khejri(1), .9, 1], [6270, A.thor(1), 1, 1], [6420, A.stone(4, '#f0752a', 'थार', 'THAR', '∞'), 1, 1], [6590, A.hut, 1, 1], [6810, A.khejri(2), 1.05, -1], [6990, A.camelman, 1.02, 1], [7400, A.camel, .94, 1], [7560, A.thor(1), .8, -1], [7890, A.chhatri, 1.02, 1], [8110, A.khejri(1), .95, 1], [8080, A.thor(1), 1, 1], [8260, A.khejri(2), .8, 1],
  [8690, A.rocks(1), .9, 1], [8890, A.rocks(2), 1.15, -1], [9040, A.stone(5, '#ffd21f', 'स्पीति', 'SPITI', '40', 1), 1, 1], [9230, A.chortenN, .92, 1], [9480, A.rocks(1), .9, 1], [9610, A.yak, .95, 1], [9830, A.cairnN(1), .9, 1], [10080, A.tent, 1.05, 1], [10330, A.rocks(2), 1.1, 1], [10600, A.chortenN, .86, 1], [10880, A.rocks(1), 1.1, -1],
  [11150, A.rocksD(1), 1, 1], [11360, A.cairn(1), .9, 1], [11600, A.rocksD(2), .9, -1], [11790, A.cairn(2), 1.05, 1], [12080, A.chorten, 1.05, 1], [12560, A.pass, 1, 1], [12800, A.cairn(1), 1.1, 1], [12930, A.rocksD(1), 1, 1], [13150, A.chorten, .8, 1]
];
const FLAGS = [[9290, -196, 9560, -40], [10600, -186, 10360, -44], [12080, -236, 12456, -196], [12664, -196, 12990, -120], [12080, -236, 11800, -92]];
const MIDSET = [[A.palm(1), A.palm(2), A.areca(1), A.palm(3)], [A.teak(1), A.areca(2), A.teak(2), A.bamboo(1)], [A.palmD(4), A.neem(1), A.boulders(1), A.palmD(5)], [A.khejri(1), A.khejri(2), A.thor(1), A.khejri(1)], [A.rocks(1), A.cairnN(1), A.rocks(2), A.rocks(1)], [A.rocksD(1), A.cairn(1), A.rocksD(2), A.rocksD(1)]];
const MIDP = .42, MIDS = []; for (let x = -500, i = 0; x < 6300; i++) { const z = Math.round(zX(x / MIDP)); MIDS.push([x, MIDSET[z][hash(i) * 4 | 0], (.38 + hash(i + 50) * .16) * (z === 1 ? 1.1 : 1) * (x < -140 ? .62 : 1), hash(i + 9) < .5 ? 1 : -1, z]); x += [96, 54, 150, 200, 190, 210][z] * (.6 + hash(i + 77) * .9); }
const FORE = [[-560, A.leaf(1), .7], [900, A.leaf(2), .75], [1700, A.leaf(1), .8], [2600, A.leaf(2), .85], [3500, A.leaf(1), .7]];

// ---------- view ----------
let W, Hh, s, vw, vh, rx, dpr, unit, base;
function size() {
  dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; Hh = cv.clientHeight; if (W * Hh * dpr * dpr > 6.5e6) dpr = Math.sqrt(6.5e6 / W / Hh);
  cv.width = W * dpr; cv.height = Hh * dpr; s = Math.min(Hh / 800, W / 480); vw = W / s; vh = Hh / s; base = vh * (W < 700 ? .77 : .755); rx = vw * (W < 700 ? .42 : W < 1000 ? .52 : .58);
  unit = pages[1].offsetTop / 160; const b = Math.min(2, s * dpr); if (Math.abs(b / BAKE - 1) > .3) { BAKE = b; cache.clear(); } profile();
}
const scrollU = () => clamp(scrollY / Math.max(unit, .01), 0, END);

// ---------- state ----------
let R = 0, V = 0, wheel = 0, crank = 0, face = 1, dir = 1, lamp = 0, last = 0, T = 0, flash = 0, rung = 0; const dust = [], birds = [];

function strip(par, tab, off, cols, z0) { // a rolling hill line whose shape and colour change along the route
  const X0 = R * par, x0 = X0 - rx, grd = g.createLinearGradient(0, 0, vw, 0); for (let i = 0; i <= 8; i++) grd.addColorStop(i / 8, rgb(key(cols, lerp(zX((X0 + (i / 8 * vw - rx)) / par), z0, .8))));
  g.fillStyle = grd; g.beginPath(); g.moveTo(0, vh); for (let x = 0; x <= vw + 14; x += 14) g.lineTo(x, off(x0 + x)); g.lineTo(vw + 14, vh); g.fill();
}
const hillY = (par, tab) => X => { const z = zX(X / par), h = key(tab, z); return base - h[0] - h[1] * (Math.sin(X / 173) + .5 * Math.sin(X / 71 + 2)); };
const hillA = hillY(MIDP, HILL), hillB = hillY(.68, KNOLL);

function sky(z, cam) {
  const c = SKY.map(a => key(a, z)), gr = g.createLinearGradient(0, 0, 0, base - 20); gr.addColorStop(0, rgb(c[0])); gr.addColorStop(.55, rgb(c[1])); gr.addColorStop(1, rgb(c[2])); g.fillStyle = gr; g.fillRect(0, 0, vw, vh);
  const night = clamp(1 - Math.abs(z - 4) * 1.5, 0, 1), L = rx + Math.min(270, (vw - rx) * .56);
  if (night > 0) {
    g.save(); g.globalAlpha = night * .5; g.translate(vw * .5, base * .4); g.rotate(-.42); for (let i = 0; i < 5; i++) { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(150,196,220,.2)'); q.addColorStop(1, 'rgba(120,170,210,0)'); g.save(); g.translate((i - 2) * 300, Math.sin(i * 2) * 18); g.scale(330, 74 + i % 2 * 30); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); } g.restore();
    for (let i = 0; i < 190; i++) { const x = hash(i) * vw, y = hash(i + 400) * (base - 120), tw = still.matches ? .8 : .55 + .45 * Math.sin(T * (1 + hash(i + 7) * 2) + i); g.fillStyle = `rgba(255,248,224,${night * tw * (.35 + hash(i + 90) * .65)})`; const q = .7 + hash(i + 33) ** 5 * 2.2; g.fillRect(x, y, q, q); }
    const mx = rx + Math.min(420, (vw - rx) * .8), my = base - 440; const q = g.createRadialGradient(mx, my, 10, mx, my, 150); q.addColorStop(0, `rgba(210,232,245,${.4 * night})`); q.addColorStop(1, 'rgba(160,200,230,0)'); g.fillStyle = q; g.fillRect(mx - 150, my - 150, 300, 300); g.globalAlpha = night; g.fillStyle = '#f7f2da'; g.beginPath(); g.arc(mx, my, 26, -1.9, 1.35); g.quadraticCurveTo(mx + 15, my - 4, mx + Math.cos(-1.9) * 26, my + Math.sin(-1.9) * 26); g.fill(); g.globalAlpha = 1;
  }
  const sn = key(SUN, z), sc = key(SUNC, z);
  if (sn[1] > 1) { const y = base + sn[0], r = sn[1], q = g.createRadialGradient(L, y, r * .8, L, y, r * 3.6); q.addColorStop(0, rgb(sc, .62)); q.addColorStop(1, rgb(sc, 0)); g.fillStyle = q; g.fillRect(L - r * 4, y - r * 4, r * 8, r * 8); ell(g, rgb(sc), L, y, r); }
  // long flat clouds
  const ca = [.55, 0, .85, .5, .12, .8], cc = H(['#ffe3c0', '#ffffff', '#ffffff', '#ffc27a', '#6f9fc4', '#fff0e2']), a = key(ca, z);
  if (a > .02) { const col = key(cc, z); for (let i = 0; i < 7; i++) { const sp = vw + 520, x = ((hash(i + 3) * sp - cam * .03 - (still.matches ? 0 : T * (2 + i % 3))) % sp + sp) % sp - 260, y = base - 300 - hash(i + 20) * (vh * .46 - 60) * .8, w = 90 + hash(i + 5) * 110; g.fillStyle = rgb(col, a * (.5 + hash(i) * .5)); g.beginPath(); g.moveTo(x - w, y); g.bezierCurveTo(x - w * .7, y - 11, x - w * .5, y - 9, x - w * .32, y - 13); g.bezierCurveTo(x - w * .2, y - 34, x + w * .16, y - 34, x + w * .24, y - 16); g.bezierCurveTo(x + w * .5, y - 24, x + w * .62, y - 9, x + w, y); g.closePath(); g.fill(); } }
  // the chapter's great backdrop rises as the last one sinks
  for (let i = 0; i < 6; i++) { const w = 1 - Math.abs(z - i); if (w <= 0) continue; const e = smooth(w), mid = STOP[i] * 8, y = base - 26 + (1 - e) * (i === 1 ? 60 : 380); if (i === 1) g.globalAlpha = e; put(g, far(i), L - (cam - mid) * (i === 1 ? .16 : .06), y); g.globalAlpha = 1; }
  const hz = g.createLinearGradient(0, base - 210, 0, base - 30); hz.addColorStop(0, rgb(c[2], 0)); hz.addColorStop(1, rgb(c[2], key([.62, .34, .5, .5, .3, .5], z))); g.fillStyle = hz; g.fillRect(0, base - 210, vw, 240);
  return { night, L };
}

const grad = (tab, x0) => { const q = g.createLinearGradient(0, 0, vw, 0); for (let i = 0; i <= 12; i++) q.addColorStop(i / 12, rgb(key(tab, zX(x0 + i / 12 * vw)))); return q; };
function ground(x0, cy) {
  const n = Math.ceil(vw / 9) + 2, Y = []; for (let i = 0; i < n; i++) Y.push(land(x0 + i * 9) - cy + base);
  const band = (top, bot, f) => { g.fillStyle = f; g.beginPath(); for (let i = 0; i < n; i++) g.lineTo(i * 9, Y[i] + top(x0 + i * 9)); if (bot) for (let i = n - 1; i >= 0; i--) g.lineTo(i * 9, Y[i] + bot(x0 + i * 9)); else { g.lineTo(vw + 20, vh + 5); g.lineTo(0, vh + 5); } g.fill(); };
  band(x => -17 - 3 * Math.sin(x / 31), null, grad(VERGE, x0));
  band(() => -9, x => 38 + 3 * Math.sin(x / 44), grad(PATH, x0)); band(() => -9, () => -4, grad(PATHL, x0)); band(x => 24 + 2 * Math.sin(x / 60), x => 29 + 2 * Math.sin(x / 60), grad(PATHL, x0));
  const at = x => land(x) - cy + base;
  for (let i = Math.floor(x0 / 19); i * 19 < x0 + vw + 20; i++) { const x = i * 19 + hash(i) * 14, z = zX(x), rough = Math.abs(z - 2); const sx = x - x0;
    if (rough >= .4) { const y = at(x) - 4 + hash(i + 3) * 36, q = 1.5 + hash(i + 8) * (z > 3.5 && z < 5.4 ? 6 : 3); ell(g, rgb(key(FRONT, z), .55), sx, y + 1, q * 1.5, q * .72); ell(g, rgb(key(PATHL, z)), sx + .8, y - .6, q * 1.1, q * .5); } }
  for (let x = Math.floor(x0 / 110) * 110; x < x0 + vw + 20; x += 110) if (Math.abs(zX(x) - 2) < .3) shape(g, '#fff3d2', [[x - x0, at(x) + 13], [x + 54 - x0, at(x + 54) + 13], [x + 50 - x0, at(x + 50) + 18], [x - 4 - x0, at(x) + 18]]);
  return { band, at };
}
const TUFT = [[A.grass(1), A.fern(1), A.grass(2)], [A.fern(1), A.fern(2), A.grass(1)], [A.grass(1), A.grass(2), A.grass(2)], [A.dry(1), A.dry(2), A.dry(1)], [A.cold(1), A.rocks(1), A.cold(2)], [A.alp(1), A.alp(2), A.rocksD(1)]];
function tufts(x0, at, step, dy, k, seed, dens) { for (let i = Math.floor((x0 - 90) / step); i * step < x0 + vw + 90; i++) { const x = i * step + hash(i + seed) * step, z = Math.round(zX(x)); if (hash(i + seed + 5) > dens[z]) continue; const q = TUFT[z][hash(i + seed + 11) * 3 | 0]; const big = z === 1 ? .8 : z === 4 || z === 5 ? .62 : .85; put(g, q(), x - x0, at(x) + dy + hash(i + seed + 2) * 12, k * big * (.7 + hash(i + seed + 21) * .6), hash(i) < .5 ? 1 : -1); } }

function flags(x0, at, night) { const C = ['#2467c9', '#fff8ea', '#d92f3c', '#2a9a56', '#ffc62b']; for (const [ax, ay, bx, by] of FLAGS) { const X0 = Math.min(ax, bx), X1 = Math.max(ax, bx); if (X1 < x0 - 40 || X0 > x0 + vw + 40) continue; const x1 = ax - x0, y1 = at(ax) + ay, x2 = bx - x0, y2 = at(bx) + by, n = Math.round(Math.hypot(x2 - x1, y2 - y1) / 17), sag = 26 + Math.abs(x2 - x1) * .07, P = t => [lerp(x1, x2, t), lerp(y1, y2, t) + sag * 4 * t * (1 - t)]; g.strokeStyle = night ? '#4a6484' : '#6b5560'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i <= 24; i++) g.lineTo(...P(i / 24)); g.stroke();
  for (let i = 1; i < n; i++) { const [x, y] = P(i / n), w = still.matches ? 2 : Math.sin(T * 5 - i * .8) * 3.4, col = C[i % 5]; g.fillStyle = night > .3 ? mix(col, '#142c50', .5) : col; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y + .6); g.quadraticCurveTo(x + 8 + w, y + 8, x + 4 + w * 1.4, y + 17); g.lineTo(x - 7 + w * 1.4, y + 16); g.quadraticCurveTo(x - 4 + w, y + 8, x - 6, y); g.fill(); } } }

// ---------- the rider ----------
const knee = (hx, hy, tx, ty, a, b, sgn) => { let d = Math.hypot(tx - hx, ty - hy); const m = Math.min(d, a + b - .2), q = Math.acos(clamp((a * a + m * m - b * b) / (2 * a * m), -1, 1)), th = Math.atan2(ty - hy, tx - hx) - q * sgn; return [hx + Math.cos(th) * a, hy + Math.sin(th) * a]; };
function limb(col, p, q, w0, w1) { taper(g, col, p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, q[0], q[1], w0, w1); ell(g, col, p[0], p[1], w0 / 2); ell(g, col, q[0], q[1], w1 / 2); }
function bikeWheel(x, C, blur) {
  ell(g, C('#141a1f'), x, -34, 34); g.globalCompositeOperation = 'source-over'; 
  g.strokeStyle = C('#d8dcd6'); g.lineWidth = 2.2; g.beginPath(); g.arc(x, -34, 29, 0, TAU); g.stroke();
}
function rider(night, rough, slope) {
  const C = night > .02 ? c => mix(c, '#12305c', night * .42) : c => c, t = still.matches ? 0 : T, sp = clamp(Math.abs(V) / 900, 0, 1), bob = still.matches ? 0 : Math.sin(crank * 2) * (.5 + sp) + Math.sin(R / 9) * rough * sp * .9;
  // wheels: ring only, so the land shows through the spokes
  for (const x of [-55, 56]) {
    g.lineWidth = 5; g.strokeStyle = C('#171b20'); g.beginPath(); g.arc(x, -34, 31.5, 0, TAU); g.stroke(); g.lineWidth = 1.8; g.strokeStyle = C('#e6e3d6'); g.beginPath(); g.arc(x, -34, 28, 0, TAU); g.stroke();
    if (Math.abs(V) > 1500) { ell(g, 'rgba(235,235,225,.2)', x, -34, 27); } g.lineWidth = .8; g.strokeStyle = C('#cfd0c8'); g.globalAlpha = Math.abs(V) > 1500 ? .35 : .85; g.beginPath(); for (let i = 0; i < 16; i++) { const a = wheel + i * TAU / 16, b = a + (i % 2 ? .5 : -.5); g.moveTo(x + Math.cos(b) * 4, -34 + Math.sin(b) * 4); g.lineTo(x + Math.cos(a) * 28, -34 + Math.sin(a) * 28); } g.stroke(); g.globalAlpha = 1; ell(g, C('#8f979b'), x, -34, 4.2);
  }
  const fr = C('#12343b'), hi = C('#4f8f92'), gold = C('#ffc62b'), steel = C('#cfd4d1'), skin = C('#8a4f30'), skinL = C('#b8714a'), pink = C('#d81e5b'), pinkD = C('#9d1147'), pinkL = C('#f4557f'), cream = C('#fff3d9'), creamD = C('#d5c0a0'), hair = C('#1c1418');
  const BB = [-7, -31], foot = a => [BB[0] + Math.cos(a) * 17, BB[1] + Math.sin(a) * 17], hip = [-24, -97 - bob], lean = clamp(slope * -26 + rough * 1.2 + sp * 7, -3, 16), sh = [-7 + lean, -148 - bob * 1.3 + lean * .3], grip = [24, -101], head = [5 + lean * 1.25, -175 - bob * 1.4 + lean * .45];
  const leg = (a, col, sho) => { const p = foot(a), an = [p[0] - 6, p[1] - 9], k = knee(hip[0], hip[1], an[0], an[1], 44, 43, 1); limb(col, hip, k, 19, 13); limb(col, k, an, 13, 8); limb(skin, [an[0] - .5, an[1] - 3], [an[0], an[1] + 1], 6, 6); path2(sho, [[an[0] - 7, an[1] + 7], [an[0] - 6, an[1] - 1], [an[0] + 4, an[1] - 2], [an[0] + 17, an[1] + 5], [an[0] + 17, an[1] + 8]]); line(g, C('#22272b'), 3.4, p[0] - 7, p[1] + 1, p[0] + 9, p[1] + 1); };
  const path2 = (f, p) => { g.fillStyle = f; g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.closePath(); g.fill(); };
  const fa = foot(crank + Math.PI); leg(crank + Math.PI, creamD, C('#7a2417')); line(g, steel, 3, BB[0], BB[1], fa[0], fa[1]);
  limb(skin, [sh[0] + 3, sh[1] + 5], [18 + lean * .5, -119], 9, 8); limb(skin, [18 + lean * .5, -119], [grip[0] + 5, grip[1] - 1], 8, 6);
  // load on the carrier: rolled durrie and a steel tiffin
  line(g, fr, 2.6, -92, -72, -36, -74); line(g, fr, 2, -88, -72, -55, -34); 
  g.save(); g.translate(-70, -84); ell(g, C('#0f7f86'), 0, 0, 15, 12); for (let i = 0; i < 3; i++) { g.strokeStyle = [gold, cream, pink][i]; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 12 - i * 3.6, 9.4 - i * 2.8, 0, 0, TAU); g.stroke(); } line(g, C('#6b3a25'), 2, -4, -12, -4, 12); line(g, C('#6b3a25'), 2, 5, -12, 5, 12); g.restore();
  const sw = still.matches ? 0 : Math.sin(t * 5 + R / 30) * .08 * (sp + .2); g.save(); g.translate(-86, -70); g.rotate(sw); line(g, steel, 1.6, 0, 0, 0, 7); rect(g, steel, -8, 7, 16, 25, 3); rect(g, C('#8e999b'), -8, 7, 5, 25, 2); for (const y of [15, 23]) rect(g, C('#8e999b'), -8, y, 16, 1.3); g.restore();
  // mudguards, frame, chaincase
  for (const [x, a, b] of [[-55, 3.3, 5.9], [56, 3.7, 6.35]]) { g.strokeStyle = fr; g.lineWidth = 3.4; g.beginPath(); g.arc(x, -34, 37.5, a, b); g.stroke(); g.strokeStyle = gold; g.lineWidth = .8; g.beginPath(); g.arc(x, -34, 38.2, a + .1, b - .1); g.stroke(); }
  line(g, fr, 4, -55, -34, ...BB); line(g, fr, 3.4, -55, -34, -22, -82); line(g, fr, 4.6, ...BB, -24, -90); line(g, fr, 4.8, ...BB, 38, -70); line(g, fr, 4.4, -22, -82, 36, -84); line(g, hi, 1.1, -20, -83.4, 34, -85.4); line(g, hi, 1.1, -5, -33, 37, -72); line(g, gold, 1.2, 2, -39, 12, -47); line(g, fr, 5.4, 35, -92, 40, -66); curve(g, fr, 4.2, 40, -66, 46, -44, 56, -34);
  line(g, steel, 3, 35, -92, 33, -104); curve(g, steel, 3.2, 38, -102, 34, -108, 18, -100); line(g, C('#22272b'), 5, 28, -101.5, 17, -99.5); line(g, C('#2f3a3f'), 5, -36, -91, -14, -93); path2(C('#5b2c1c'), [[-41, -96], [-28, -99], [-6, -95], [-12, -91], [-36, -88]]);
  path2(fr, [[-62, -40], [-10, -43], [6, -31], [-10, -20], [-62, -27]]); path2(C('#1d4c52'), [[-58, -37], [-12, -39], [0, -31], [-12, -30], [-58, -33]]); ell(g, gold, BB[0], BB[1], 7.6); ell(g, fr, BB[0], BB[1], 5);
  ell(g, steel, 53, -82, 6.4, 6); rect(g, C('#8e999b'), 44, -86, 6, 8, 2); ell(g, lamp > .06 ? '#fff4bf' : C('#e6e8d5'), 57.5, -82, 3, 5.6);
  const pn = foot(crank); line(g, steel, 3.4, BB[0], BB[1], pn[0], pn[1]); leg(crank, cream, C('#b23b22'));
  // braid, kurta, arm, head
  const fl = still.matches ? 0 : Math.sin(t * 6) * (2 + sp * 5), bk = sp * 22 * 1; const bx = head[0] - 14, by = head[1] + 8; g.strokeStyle = hair; g.lineCap = 'round'; const b1 = [bx - 14 - bk * .5, by + 22 - bk * .3], b2 = [bx - 12 - bk * 1.25, by + 50 - bk * 1.1 + fl]; for (let i = 0; i < 11; i++) { const q = i / 10, a = 1 - q; ell(g, hair, a * a * bx + 2 * a * q * b1[0] + q * q * b2[0], a * a * by + 2 * a * q * b1[1] + q * q * b2[1], 5.4 - q * 2.2, 4.8 - q * 1.8); } ell(g, gold, b2[0], b2[1], 3.6); line(g, hair, 3.4, b2[0], b2[1], b2[0] - 3 - bk * .16, b2[1] + 9 - bk * .3);
  const hem = still.matches ? 0 : Math.sin(t * 7 + 1) * (1 + sp * 4);
  g.fillStyle = pink; g.beginPath(); g.moveTo(sh[0] + 6, sh[1] - 5); g.bezierCurveTo(sh[0] + 17, sh[1] + 12, hip[0] + 26, hip[1] - 22, hip[0] + 24, hip[1] - 2); g.quadraticCurveTo(hip[0] + 22, hip[1] + 13, hip[0] + 4, hip[1] + 12); g.quadraticCurveTo(hip[0] - 14, hip[1] + 24 + hem, hip[0] - 27 - sp * 11, hip[1] + 19 + hem - sp * 7); g.bezierCurveTo(hip[0] - 14, hip[1] - 10, hip[0] - 14, hip[1] - 34, sh[0] - 11, sh[1] - 1); g.quadraticCurveTo(sh[0] - 4, sh[1] - 9, sh[0] + 6, sh[1] - 5); g.fill();
  g.fillStyle = pinkD; g.beginPath(); g.moveTo(sh[0] - 11, sh[1] - 1); g.bezierCurveTo(hip[0] - 14, hip[1] - 34, hip[0] - 14, hip[1] - 10, hip[0] - 27 - sp * 11, hip[1] + 19 + hem - sp * 7); g.quadraticCurveTo(hip[0] - 12, hip[1] + 14, hip[0] - 2, hip[1] - 8); g.bezierCurveTo(hip[0] - 4, hip[1] - 30, sh[0] - 6, sh[1] + 14, sh[0] - 11, sh[1] - 1); g.fill();
  curve(g, gold, 1.8, hip[0] - 25 - sp * 11, hip[1] + 17 + hem - sp * 7, hip[0] - 13, hip[1] + 21 + hem, hip[0] + 5, hip[1] + 10); curve(g, pinkL, 2.4, sh[0] + 9, sh[1] + 5, hip[0] + 26, hip[1] - 26, hip[0] + 21, hip[1] - 4);
  const el = knee(sh[0], sh[1] + 5, grip[0] - 3, grip[1] - 1, 31, 29, -1); limb(pink, [sh[0], sh[1] + 5], el, 14, 11); line(g, gold, 2, el[0] - 4, el[1] - 4, el[0] + 3, el[1] + 5); limb(skinL, [el[0] + 1, el[1]], [grip[0] - 3, grip[1] - 1], 8, 6); for (const q of [.72, .82]) { const x = lerp(el[0], grip[0] - 3, q), y = lerp(el[1], grip[1] - 1, q); line(g, gold, 1.6, x - 1, y - 4, x + 1, y + 4); } ell(g, skinL, grip[0] - 1, grip[1] - 1, 4.8, 4);
  limb(skin, [sh[0] + 1, sh[1] - 2], [head[0] - 2, head[1] + 9], 10, 9); const [hx, hy] = head; ell(g, hair, hx - 6, hy + 3, 11, 12);
  g.fillStyle = skinL; g.beginPath(); g.moveTo(hx - 5, hy - 8); g.quadraticCurveTo(hx + 12, hy - 12, hx + 12, hy - 1); g.lineTo(hx + 16, hy + 4.5); g.quadraticCurveTo(hx + 15, hy + 6.5, hx + 12.4, hy + 6); g.quadraticCurveTo(hx + 13, hy + 15, hx + 5, hy + 15); g.quadraticCurveTo(hx - 5, hy + 14, hx - 5, hy + 2); g.closePath(); g.fill(); path2(skin, [[hx - 6, hy - 2], [hx - 1, hy], [hx + 2, hy + 14], [hx - 2, hy + 14], [hx - 6, hy + 8]]);
  curve(g, hair, 1.5, hx + 6.5, hy + .5, hx + 9, hy + 2, hx + 11, hy + .8); line(g, hair, 1.3, hx + 6, hy - 3.6, hx + 11, hy - 4); curve(g, C('#7a2f2a'), 1.5, hx + 8, hy + 10, hx + 10, hy + 11.4, hx + 12.4, hy + 9.2); ell(g, hair, hx - 4, hy + 2, 4.4, 8); ell(g, gold, hx - 1.6, hy + 9.6, 2.2, 3);
  g.fillStyle = gold; g.beginPath(); g.moveTo(hx - 18, hy - 1); g.bezierCurveTo(hx - 21, hy - 22, hx - 2, hy - 26, hx + 8, hy - 18); g.quadraticCurveTo(hx + 15, hy - 12, hx + 16, hy - 6); g.quadraticCurveTo(hx - 2, hy - 7, hx - 18, hy - 1); g.fill(); g.fillStyle = C('#d18a12'); g.beginPath(); g.moveTo(hx - 18, hy - 1); g.bezierCurveTo(hx - 21, hy - 22, hx - 6, hy - 24, hx - 2, hy - 22); g.quadraticCurveTo(hx - 14, hy - 16, hx - 11, hy - 3.6); g.fill(); for (const q of [0, 6.5]) line(g, C('#8a4a10'), 2, hx - 4 + q, hy - 16 + q * .1, hx - 2 + q, hy - 11 + q * .2); line(g, hair, 1.4, hx - 5, hy - 4, hx + 3, hy + 14);
}

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; T += dt; const u = scrollU(), quiet = still.matches;
  let target = u * 8; if (quiet) target = STOP[Math.round(zone(u))] * 8; const prev = R; R = quiet ? target : R + (target - R) * (1 - Math.exp(-dt * 6.5)); if (Math.abs(target - R) < .05) R = target;
  const dR = R - prev, v = dR / dt; V += (v - V) * (1 - Math.exp(-dt * 10)); if (!quiet) { if (v > 25) dir = 1; else if (v < -25) dir = -1; face += (dir - face) * (1 - Math.exp(-dt * 13)); wheel += Math.abs(dR) / 34 * 1; crank += Math.min(Math.abs(dR) / 78, .34); lamp += ((Math.abs(V) > 12 ? clamp(.35 + Math.abs(V) / 500, 0, 1) : 0) - lamp) * (1 - Math.exp(-dt * (Math.abs(V) > 12 ? 6 : 1.4))); } else { face = 1; lamp = .8; V = 0; }
  const z = zone(R / 8), cy = climb(R) + two(ROLL, z, R) * .6, x0 = R - rx; g.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
  const { night } = sky(z, R);
  strip(MIDP, HILL, hillA, MID, z); const mx = R * MIDP - rx; for (const [x, f, k, fl, mz] of MIDS) { const q = x - mx, al = clamp((1 - Math.abs(mz - z)) * 2, 0, 1); if (al && q > -190 && q < vw + 190) { g.globalAlpha = al; put(g, f(), q, hillA(x) + 7, k, fl); } } g.globalAlpha = 1;
  const hc = key(SKY[2], z), hz = g.createLinearGradient(0, base - 190, 0, base); hz.addColorStop(0, rgb(hc, 0)); hz.addColorStop(1, rgb(hc, key([.4, .3, .34, .34, .16, .34], z))); g.fillStyle = hz; g.fillRect(0, base - 190, vw, 200);
  strip(.68, KNOLL, hillB, NEAR, z);
  const { band, at } = ground(x0, cy);
  // wires along the highway
  for (let x = 3620; x < 6000; x += 330) if (x + 330 > x0 && x < x0 + vw) { if (x + 330 < 6000) for (const o of [-30, 0, 30]) curve(g, 'rgba(50,50,60,.6)', 1, x + o - x0, at(x) - 306, x + 165 + o - x0, (at(x) + at(x + 330)) / 2 - 262, x + 330 + o - x0, at(x + 330) - 306); }
  for (let x = 3620; x < 6000; x += 330) if (x > x0 - 50 && x < x0 + vw + 50) put(g, A.pole(), x - x0, at(x) - 12);
  tufts(x0, at, 34, -11, .8, 1, [.8, .9, .55, .32, .3, .35]);
  flags(x0, at, night);
  for (const [x, f, k, fl] of NEARBY) { const q = x - x0; if (q > -440 && q < vw + 440) { const p = f(); if (q + p.w * k > 0 && q - p.w * k < vw) put(g, p, q, at(x) - 9, k, fl); } }
  if (!quiet) steam(x0, at);
  if (z > .4 && z < 1.7) shafts(z);
  veil(quiet ? target / 8 : u, z);
  const dusk = z > 3 && z < 4 ? Math.sin((z - 3) * Math.PI) * .4 : 0; if (dusk) { g.fillStyle = rgb(NIGHT, dusk); g.fillRect(0, 0, vw, vh); }
  ambient(z, x0, at, dt, quiet);
  // rider
  const a = land(R - 55) - cy + base, b = land(R + 56) - cy + base, ang = Math.atan2(b - a, 111), rough = key(BUMP, z), ry = (a + b) / 2 + 9;
  ell(g, 'rgba(10,16,30,.3)', rx, ry + 1, 86, 6, ang);
  if (night > .05 || lamp > .3 && z > 3.5 && z < 4.8) { const p = Math.max(night, 0) * lamp; g.save(); g.translate(rx, ry); g.rotate(ang); g.scale(face < 0 ? -1 : 1, 1); const q = g.createRadialGradient(58, -82, 4, 58, -82, 400); q.addColorStop(0, `rgba(255,232,160,${.75 * p})`); q.addColorStop(.35, `rgba(255,220,140,${.26 * p})`); q.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(58, -86); g.lineTo(460, -120); g.lineTo(440, 62); g.lineTo(150, 40); g.lineTo(58, -78); g.fill(); const w = g.createRadialGradient(0, 0, 0, 0, 0, 1); w.addColorStop(0, `rgba(255,236,170,${.5 * p})`); w.addColorStop(1, 'rgba(255,220,140,0)'); g.translate(230, 6); g.scale(150, 22); g.fillStyle = w; g.fillRect(-1, -1, 2, 2); g.restore(); }
  puff(dt, x0, cy, z, rough, quiet);
  g.save(); g.translate(rx, ry); g.rotate(ang); g.scale(Math.abs(face) < .12 ? .12 * dir : face, 1); rider(night, rough, ang); g.restore();
  if (rung > 0 && !quiet) { rung -= dt; for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(255,246,214,${clamp(rung, 0, .8)})`; g.lineWidth = 2.4; g.beginPath(); const q = 12 + i * 8 + (1 - rung) * 16; g.arc(rx + 30 * face, ry - 108, q, -2.1, -1); g.stroke(); } }
  // near verge
  band(x => 36 + 3 * Math.sin(x / 44) + 2 * Math.sin(x / 17), null, grad(FRONT, x0));
  const dp = key(DEEP, z), q = g.createLinearGradient(0, base + 40, 0, vh); q.addColorStop(0, rgb(dp, 0)); q.addColorStop(.5, rgb(dp, .8)); q.addColorStop(1, rgb(dp)); g.fillStyle = q; g.fillRect(0, base + 20, vw, vh - base);
  tufts(x0, at, 40, 48, 1.15, 60, [.85, 1, .7, .42, .34, .4]);
  for (const [x, f, k] of FORE) { const p = x - R * 1.4 + rx; if (p > -300 && p < vw + 300) put(g, f(), p, vh + 26, k); }
  if (z > .1 && z < 1.9) canopy(clamp(1.5 - Math.abs(z - 1) * 1.7, 0, 1));
  flock(dt); flash = 0; ui(u, z);
}
const VEIL = H(['#f6a98a', '#0c4537', '#6cc6d3', '#f37d3f', '#0b2145', '#e8c6be']);
function veil(u, z) {
  let o = 0; HOLD.forEach(([a, b]) => { o = Math.max(o, clamp(u < a ? 1 - (a - u) / 42 : u > b ? 1 - (u - b) / 42 : 1, 0, 1)); }); if (!o) return;
  const small = W < 700, c = key(VEIL, z), q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, rgb(c, .86 * o)); q.addColorStop(.58, rgb(c, .74 * o)); q.addColorStop(1, rgb(c, 0));
  const w = (small ? W * .95 : Math.min(W * .5, 700) + 40) / s, h = (small ? Math.min(Hh * .43, 380) : Math.min(Hh * .37, 360)) / s; g.save(); g.translate((small ? W * .4 : Math.min(W * .19, 300)) / s, (small ? 190 : Math.min(Hh * .29, 285)) / s); g.scale(w, h); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore();
}
function shafts(z) { const a = clamp(1 - Math.abs(z - 1) * 1.6, 0, 1) * .3; g.save(); for (let i = 0; i < 5; i++) { const x = vw * (.36 + i * .17) - (R * .12 % 160), w = 34 + i * 13; const q = g.createLinearGradient(0, 0, 0, base); q.addColorStop(0, `rgba(240,255,190,${a})`); q.addColorStop(1, 'rgba(230,250,170,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(x, -10); g.lineTo(x + w, -10); g.lineTo(x - 170 + w * 2.1, base); g.lineTo(x - 190, base); g.fill(); } g.restore(); }
const boughs = () => bake('boughs', 1700, 190, 0, 0, (c, r) => { for (let i = 0; i < 15; i++) foliage(c, i * 122, -6 + r() * 14, 112, 58 + (i % 3) * 22, ['#062b24', '#0b3f32', '#155a42'], r, 11, 8); for (let i = 0; i < 17; i++) { const x = i * 100 + r() * 60; curve(c, '#0b3f32', 2, x, 30, x + 8, 90, x - 4, 100 + r() * 60); } }, { res: 1.5 });
function canopy(e) { if (e <= 0) return; const p = boughs(), o = -(R * .9 % 1700), y = -150 + e * 104; for (let x = o - 1700; x < vw; x += 1690) put(g, p, x, y); }
function steam(x0, at) { const x = 4640 - 40 * 1.06 - x0; if (x < -50 || x > vw + 50) return; const y = at(4640) - 9 - 116 * 1.06; for (let i = 0; i < 7; i++) { const t = (T * .45 + i / 7) % 1; ell(g, `rgba(255,255,250,${.5 * (1 - t) * Math.min(1, t * 6)})`, x + Math.sin(t * 6 + i) * 7 - t * 16, y - t * 84, 4 + t * 13, 4 + t * 10); } }
function ambient(z, x0, at, dt, quiet) {
  const t = quiet ? 0 : T, wrap = (i, sp, par) => { const w = vw + 80; return ((hash(i) * w - R * par + sp) % w + w) % w - 40; };
  const f = clamp(1 - Math.abs(z - 1) * 1.4, 0, 1); if (f > 0) for (let i = 0; i < 26; i++) { const x = wrap(i, Math.sin(t * .5 + i) * 30, .8), y = base - 20 - hash(i + 60) * 330 + Math.sin(t * .8 + i * 2) * 14, a = f * (.4 + .6 * Math.sin(t * 2 + i * 1.7) ** 2); ell(g, `rgba(240,255,150,${a * .22})`, x, y, 8); ell(g, `rgba(252,255,196,${a})`, x, y, 2); }
  const p = clamp(1 - Math.abs(z - 2) * 1.6, 0, 1); if (p > 0) for (let i = 0; i < 22; i++) { const fall = (t * (16 + hash(i) * 14) + hash(i + 8) * 480) % 480, x = wrap(i + 90, -t * 14 + Math.sin(t + i) * 22, 1); g.globalAlpha = p; ell(g, i % 3 ? '#e23b2a' : '#ff9a4a', x, base - 470 + fall + (i % 5) * 8, 4, 2, t * 1.6 + i); g.globalAlpha = 1; }
  const d = clamp(1 - Math.abs(z - 3) * 1.6, 0, 1); if (d > 0) for (let i = 0; i < 26; i++) { const x = wrap(i + 200, t * (60 + hash(i) * 90), 1.1), y = base - 6 - hash(i + 40) ** 2 * 130; line(g, `rgba(255,226,160,${d * (.2 + hash(i + 3) * .4)})`, 1.3, x, y, x + 16 + hash(i) * 24, y - 1); }
  const n = clamp(1 - Math.abs(z - 4.35) * 1.3, 0, 1); if (n > 0) for (let i = 0; i < 46; i++) { const x = wrap(i + 300, -t * (20 + hash(i) * 26) + Math.sin(t + i) * 10, .9 + hash(i) * .4), y = (hash(i + 70) * vh + t * (26 + hash(i + 4) * 30)) % (base + 30); ell(g, `rgba(240,248,255,${n * (.35 + hash(i + 9) * .5)})`, x, y, 1 + hash(i + 2) * 1.6); }
}
function puff(dt, x0, cy, z, rough, quiet) { if (!quiet && rough > .8 && Math.abs(V) > 120 && dust.length < 60) dust.push({ x: R - 62 * dir, y: 0, a: 1, r: 3 + Math.random() * 4, vx: -dir * (12 + Math.random() * 26), vy: 8 + Math.random() * 22 }); const c = key(PATHL, z); for (let i = dust.length - 1; i >= 0; i--) { const p = dust[i]; p.a -= dt * 1.25; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 17; if (p.a <= 0) { dust.splice(i, 1); continue; } ell(g, rgb(c, p.a * .42), p.x - x0, land(p.x) - cy + base + 4 - p.y, p.r, p.r * .72); } }
function flock(dt) { for (let i = birds.length - 1; i >= 0; i--) { const b = birds[i]; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 10 * dt; if (b.x < -80 || b.x > vw + 80 || b.y < -80) { birds.splice(i, 1); continue; } const w = Math.sin(b.t * 17 + b.p), k = b.k * Math.sign(b.vx); g.save(); g.translate(b.x, b.y); g.scale(k, b.k); g.rotate(-.18); path(g, b.c[0], 'M-34 2Q-10 -5 8 -5Q17 -5 17 0Q12 6 -4 5Z'); shape(g, b.c[1], [[-6, -2], [8, -3], [-6, -24 * w], [-14, -20 * w]]); shape(g, '#e0402c', [[16, -3], [22, 1], [15, 2]]); ell(g, '#101010', 12, -2, 1.1); g.restore(); } }

// ---------- words and instruments ----------
const KM = [0, 80, 560, 2300, 3650, 3730], ALT = [5, 780, 470, 225, 3800, 4551], WHERE = ['Kozhikode', 'Wayanad', 'Hampi', 'Thar', 'Spiti', 'Kunzum La'];
const stopAt = u => { let i = 0; while (i < 4 && u > STOP[i + 1]) i++; return i + clamp((u - STOP[i]) / (STOP[i + 1] - STOP[i]), 0, 1); };
const nav = $('#route'), svg = nav.querySelector('svg'), dot = nav.querySelector('i'), links = [...nav.querySelectorAll('a')]; let pw = 0, shown = '';
const ALTY = ALT.map(v => (v / 4551) ** .72); let PH = 50; const py = u => PH - 5 - key(ALTY, Math.min(stopAt(u), 5)) * (PH - 14);
function profile() { pw = svg.clientWidth; PH = svg.clientHeight; if (!pw) return; let d = ''; for (let i = 0; i <= 120; i++) { const u = i / 120 * END; d += (i ? 'L' : 'M') + (u / END * pw).toFixed(1) + ' ' + (py(u) + Math.sin(i * 1.9) * .9 * (i % 24 ? 1 : 0)).toFixed(1); } svg.setAttribute('viewBox', `0 0 ${pw} ${PH}`); svg.innerHTML = `<path d="${d}"/><path class="done" pathLength="1" d="${d}"/>`; links.forEach((a, i) => { a.style.left = STOP[i] / END * 100 + '%'; a.style.setProperty('--y', py(STOP[i]) + 'px'); }); shown = ''; }
const num = new Intl.NumberFormat('en-IN');
function ui(u, z) {
  const p = R / 8, f = stopAt(p), text = num.format(Math.round(key(KM, f))) + '|' + num.format(Math.round(key(ALT, f) / 5) * 5);
  if (text !== shown) { shown = text; const [k, a] = text.split('|'); $('#km').textContent = k; $('#alt').textContent = a === '4,550' ? '4,551' : a; svg.lastChild && (svg.lastChild.style.strokeDasharray = `${p / END} 1`); dot.style.transform = `translate(${p / END * pw}px, ${py(p)}px)`; }
  const near = Math.round(z); links.forEach((a, i) => i === near ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); document.body.dataset.ink = [0, 2, 3, 5].includes(near) ? 'dark' : 'light';
  pages.forEach((el, i) => { const [a, b] = HOLD[i], at = q => clamp(q < a ? 1 - (a - q) / 28 : q > b ? 1 - (q - b) / 28 : 1, 0, 1), o = Math.min(at(u), at(R / 8)), w = el.firstElementChild, v = still.matches ? +(near === i) : clamp(o, 0, 1); w.style.opacity = v; w.style.visibility = v ? 'visible' : 'hidden'; if (!still.matches) w.firstElementChild.style.transform = `translate3d(${clamp((a + b) / 2 - u, -150, 150) * (i && i < 5 ? .14 : 0)}px,0,0)`; });
}

// ---------- riding by link, bell ----------
let trip = 0; const stopTrip = () => { trip = 0; }; for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, stopTrip, { passive: true });
function go(i) { const from = scrollY, to = i === 5 ? document.documentElement.scrollHeight - innerHeight : STOP[i] * unit, id = trip = Math.random(), d = still.matches ? 0 : clamp(Math.abs(to - from) / unit * 5.4, 1200, 6500), t0 = performance.now(); if (!d) return scrollTo(0, to); const step = n => { if (trip !== id) return; const t = clamp((n - t0) / d, 0, 1), e = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2; scrollTo({ top: lerp(from, to, e), behavior: 'instant' }); if (t < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (a) { e.preventDefault(); go(+a.dataset.go); } });
let ac; function ring() {
  rung = 1; const z = zone(R / 8), dark = z > 3.4 && z < 4.6; if (!still.matches) for (let i = 0; i < 8; i++) { const d = Math.random() < .75 ? 1 : -1; birds.push({ x: rx + (Math.random() - .3) * 420, y: base - 130 - Math.random() * 130, vx: d * (150 + Math.random() * 150), vy: -90 - Math.random() * 110, t: 0, p: Math.random() * 6, k: .62 + Math.random() * .4, c: dark ? ['#4f7599', '#7fa6c4'] : ['#3fa14a', '#8ed04f'] }); }
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const t0 = ac.currentTime + .01; for (let k = 0; k < 2; k++) for (let j = 0; j < 9; j++) { const t = t0 + k * .42 + j * .032; for (const [f, v] of [[2090, .05], [2637, .035], [5320, .012]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f * (j % 2 ? 1.012 : 1); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0001, t + (j === 8 ? .7 : .11)); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + .75); } } } catch { /* the birds still fly without sound */ }
}
$('#bell').addEventListener('click', ring); addEventListener('keydown', e => { if (e.key.toLowerCase() === 'b' && !e.metaKey && !e.ctrlKey) ring(); });

// ---------- start ----------
let ready = false; const loop = n => { frame(n); requestAnimationFrame(loop); };
addEventListener('resize', size); size(); R = scrollU() * 8;
const fonts = Promise.race([Promise.all([document.fonts.load('30px "Yatra One"', 'चाय Aa'), document.fonts.load('700 20px Mukta', 'Aa 1')]).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
const signs = [...cache.keys()]; frame(performance.now()); requestAnimationFrame(loop);
fonts.then(() => { for (const k of [...cache.keys()]) if (/^(stone|stall|truck|pass)/.test(k)) cache.delete(k); // paint the rest between frames so the first scroll is smooth
  const q = [...NEARBY.map(n => n[1]), boughs, ...FAR.map((_, i) => () => far(i)), ...TUFT.flat(), ...MIDSET.flat()]; const next = () => { const f = q.shift(); if (f) { f(); setTimeout(next, 12); } }; next(); });
}
