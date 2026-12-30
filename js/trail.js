// The trail behind the portfolio, in flat shapes: a few solid colours per scene, no
// textures and no outlines. Scroll position is distance ridden; between scenes the
// colours blend, the hills change shape, and trees shrink away or grow in.
// "u" is scroll in percent of one screen height; world x = u * SPEED.
'use strict';
{
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const $ = s => document.querySelector(s), cv = $('#trail'), g = cv.getContext('2d', { alpha: false });
const still = matchMedia('(prefers-reduced-motion: reduce)'), pages = [...document.querySelectorAll('.page')];

// ---------- scenes ----------
const SPEED = 4.5, END = 1110, HOLD = [[0, 60], [150, 270], [360, 560], [650, 770], [860, 980], [1070, 1110]], STOP = [0, 210, 460, 710, 920, 1110];
const KEYS = ['sky', 'cloud', 'sun', 'far', 'mid', 'water', 'hill', 'ground', 'path', 'fore', 'blade', 'leaf', 'leaf2', 'trunk'];
const SC = [
  { name: 'Kaas plateau, Maharashtra', sky: 'Clear after rain', ink: 'dark', wind: .5, sun: [250, 470, 46, 1], c: ['#93d3e6', '#ffffff', '#fff3c4', '#78b7c6', '#6bb48c', '#93d3e6', '#4a9c6d', '#3b8a5c', '#e9b67c', '#256b4c', '#1b563f', '#2d7a55', '#4a9c6d', '#6d4a3c'] },
  { name: 'Kodagu, Karnataka', sky: 'Morning mist', ink: 'dark', wind: .15, sun: [120, 400, 88, 1], c: ['#dcebe2', '#eef6ef', '#f8faec', '#c5dbd0', '#a9cbbb', '#dcebe2', '#7eae9a', '#4f8e78', '#c98a62', '#2b6656', '#1f5147', '#5b9780', '#8dbba8', '#54756a'] },
  { name: 'Wayanad, Kerala', sky: 'Monsoon rain', ink: 'light', wind: .8, sun: [200, 440, 50, 0], c: ['#5d7f92', '#3f5c70', '#5d7f92', '#527686', '#437a78', '#86a9b5', '#3b8064', '#2f6f56', '#9a7864', '#1d4d44', '#153c38', '#2a6a53', '#3f8a66', '#4a3b3d'] },
  { name: 'Hampi, Karnataka', sky: 'Dry wind', ink: 'dark', wind: 1.5, sun: [190, 310, 96, 1], c: ['#fbd58a', '#fde7b8', '#fff3cf', '#eeb06d', '#e0975a', '#fbd58a', '#d39a45', '#bf8436', '#f6dcaa', '#8a5529', '#6e411f', '#7d8b3f', '#9aa34e', '#6d4630'] },
  { name: 'Narkanda, Himachal Pradesh', sky: 'First snow', ink: 'dark', wind: .35, sun: [330, 480, 40, .9], c: ['#bcd6e8', '#dbe9f3', '#f7fbfd', '#8dadc9', '#c9dcea', '#bcd6e8', '#e3eef5', '#f6fafc', '#b4c6d8', '#d5e3ee', '#a9bfd3', '#2f6668', '#3f7d7a', '#4b4550'] },
  { name: 'Vembanad lake, Kerala', sky: 'Dusk', ink: 'light', wind: .25, sun: [250, 128, 92, 1], c: ['#434482', '#5b5598', '#ffb072', '#5f5596', '#464684', '#8b74ab', '#323a70', '#28305f', '#7d6796', '#1b2249', '#131938', '#222c58', '#303b6d', '#1b2147'] }
];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), css = a => `rgb(${a.map(Math.round)})`, mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
for (const S of SC) S.c = S.c.map(rgb);

// ---------- view ----------
let W, Hh, s, vw, vh, rx, base, dpr, unit, small, dirty = true;
const land = x => 9 * Math.sin(x / 310) + 5 * Math.sin(x / 137 + 1);
function size() {
  W = cv.clientWidth; Hh = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = Hh * dpr;
  s = Math.max(Hh / 800, W / 1500); vw = W / s; vh = Hh / s; small = vw < 900; rx = small ? vw * .45 : Math.min(vw * .62, 880); base = vh - 160; unit = pages[1].offsetTop / 150; dirty = true;
}
const scrollU = () => clamp(scrollY / Math.max(unit, .01), 0, END), sceneAt = u => { for (let i = 0; i < 5; i++) if (u < (HOLD[i][1] + HOLD[i + 1][0]) / 2) return i; return 5; };

let R = 0, V = 0, T = 0, last = 0, wheel = 0, crank = 0, face = 1, dir = 1, rung = 0, lift = 0;
let A = 0, P = 0, M = 0, K = {}, wind = .5, hue = null; // current scene, progress to the next, its eased form, colours

// ---------- shapes ----------
const fill = (c, d) => { g.fillStyle = c; g.fill(typeof d === 'string' ? new Path2D(d) : d); };
const disc = (c, x, y, a, b = a, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill(); };
const line = (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
const pill = (c, x, y, w, h) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); };
function band(c, top, step = 8) { g.fillStyle = c; g.beginPath(); g.moveTo(-10, vh + 10); for (let x = -10; x <= vw + step; x += step) g.lineTo(x, top(x)); g.lineTo(vw + 20, vh + 10); g.fill(); }
function cloud(c, x, y, k) { g.fillStyle = c; g.beginPath(); for (const [a, b, r] of [[-78, -24, 24], [-42, -46, 36], [8, -66, 48], [54, -40, 36], [88, -22, 22]]) { g.moveTo(x + (a + r) * k, y + b * k); g.arc(x + a * k, y + b * k, r * k, 0, TAU); } g.roundRect(x - 102 * k, y - 44 * k, 212 * k, 44 * k, 22 * k); g.fill(); }

// how much of scene i stands at screen x: the change sweeps in from ahead
const grow = (i, x) => { const k = clamp(P * 1.7 - (1 - x / vw) * .7, 0, 1); if (i === A) return 1 - smooth(k / .5); const t = clamp((k - .42) / .58, 0, 1) - 1; return t === -1 ? 0 : Math.max(0, 1 + 2.2 * t * t * t + 1.2 * t * t); };
const weight = i => i === A ? 1 - M : i === A + 1 ? M : 0;
// scenery keeps low beside the words so nothing crosses them
const room = x => small ? .68 : lerp(.46, 1, smooth((x - 560) / 260));
function field(i, par, step, seed, y, draw) { if (weight(i) === 0 && i !== A) return; const X0 = R * par - rx; for (let j = Math.floor((X0 - 200) / step); j * step < X0 + vw + 200; j++) { const n = j * 7 + seed, x = (j + .5 + (hash(n) - .5) * .6) * step - X0, k = grow(i, x); if (k < .02) continue; g.save(); g.translate(x, y(x + X0)); g.scale(k, k); draw(n, x); g.restore(); } }

const tree = (h, n) => { const l = css(K.leaf), l2 = css(K.leaf2); fill(css(K.trunk), `M${-h * .035} 2L${-h * .02} ${-h * .6}H${h * .02}L${h * .04} 2Z`); disc(l, 0, -h * .7, h * .3); disc(l, -h * .24, -h * .54, h * .2); disc(l, h * .25, -h * .56, h * .21); disc(l2, -h * .07, -h * .77, h * .18); disc(l2, -h * .27, -h * .58, h * .1); };
const bush = (h) => { const l = css(K.leaf); g.fillStyle = l; g.beginPath(); g.arc(-h * .6, 0, h * .6, Math.PI, 0); g.arc(h * .15, 0, h, Math.PI, 0); g.arc(h * 1.05, 0, h * .55, Math.PI, 0); g.fill(); };
const palm = (h, n) => { const b = (hash(n + 2) - .5) * h * .3, sw = still.matches ? 0 : Math.sin(T * 1.4 + n) * .05 * wind; g.strokeStyle = css(K.trunk); g.lineCap = 'round'; g.lineWidth = h * .035; g.beginPath(); g.moveTo(0, 2); g.quadraticCurveTo(b * .1, -h * .5, b, -h); g.stroke(); g.translate(b, -h); for (const [a, l, c] of [[-2.95, .36, 1], [-.2, .36, 1], [-2.45, .37, 0], [-.7, .37, 0], [-1.85, .3, 1], [-1.25, .32, 0], [2.75, .3, 0], [.4, .3, 1]]) { g.save(); g.rotate(a + sw); const L = h * l, f = Math.cos(a) < 0 ? -1 : 1; fill(css(c ? K.leaf2 : K.leaf), `M0 0Q${L * .5} ${-L * .26 * f} ${L} ${L * .22 * f}Q${L * .5} ${L * .08 * f} 0 0Z`); g.restore(); } disc(css(K.trunk), 0, 2, h * .022); };
const deodar = h => { fill(css(K.trunk), `M${-h * .025} 2V${-h * .3}H${h * .025}V2Z`); for (let k = 0; k < 4; k++) { const y = -h * (.1 + k * .2), w = h * (.27 - k * .052), t = y - h * .33; fill(css(k % 2 ? K.leaf2 : K.leaf), `M0 ${t}L${w} ${y - 4}Q${w * 1.02} ${y + 2} ${w * .9} ${y}Q0 ${y - h * .03} ${-w * .9} ${y}Q${-w * 1.02} ${y + 2} ${-w} ${y - 4}Z`); } g.globalAlpha = weight(4); for (let k = 0; k < 4; k++) { const y = -h * (.1 + k * .2), w = h * (.27 - k * .052), t = y - h * .33; fill('#fff', k === 3 ? `M0 ${t}L${w * .52} ${lerp(t, y, .52)}Q${w * .2} ${lerp(t, y, .42)} 0 ${lerp(t, y, .56)}Q${-w * .24} ${lerp(t, y, .42)} ${-w * .52} ${lerp(t, y, .52)}Z` : `M${-w} ${y - 4}L${-w * .56} ${lerp(t, y, .56)}Q${-w * .36} ${lerp(t, y, .78)} ${-w * .3} ${y - h * .06}Q${-w * .6} ${y - h * .05} ${-w} ${y - 4}Z`); } g.globalAlpha = 1; };
const house = (k, lit) => { g.scale(k, k); fill(css(mix(rgb('#f6e6cf'), K.ground, hue ? .5 : .05)), 'M-34 2V-34H34V2Z'); fill(css(mix(rgb('#c9553f'), K.ground, hue ? .4 : 0)), 'M-46 -32L-26 -60H26L46 -32Z'); fill(lit ? '#ffd27a' : css(K.trunk), 'M-22 -24H-8V-10H-22Z'); fill(css(K.trunk), 'M8 2V-24H22V2Z'); };
const mandapa = k => { g.scale(k, k); const a = css(mix(rgb('#c98a5b'), K.far, .15)), b = css(mix(rgb('#a96a42'), K.far, .1)); fill(b, 'M-62 2V-8H62V2Z'); for (const x of [-50, -18, 12, 42]) fill(a, `M${x} -8V-56H${x + 9}V-8Z`); fill(b, 'M-66 -56V-66H66V-56Z'); fill(a, 'M-46 -66L-38 -78H38L46 -66ZM-26 -78L-18 -90H18L26 -78ZM-8 -90L-5 -104H5L8 -90Z'); };
const rocks = (k, n) => { g.scale(k, k); const a = css(mix(rgb('#d99a68'), K.far, .2)), b = css(mix(rgb('#b97548'), K.far, .15)); fill(b, 'M-40 2C-46 -26 -22 -36 -4 -30C8 -26 10 -10 8 2Z'); fill(a, 'M-8 2C-12 -22 12 -32 32 -24C48 -18 46 -4 44 2Z'); if (hash(n) > .4) fill(a, 'M-26 -31C-28 -50 -8 -58 6 -50C18 -44 14 -30 6 -27Z'); };
const boat = () => { fill(css(mix(rgb('#1c2147'), K.hill, .2)), 'M-66 -10Q-50 6 -30 6H34Q58 6 78 -16Q56 -8 30 -8H-34Q-54 -8 -66 -10Z'); fill('#c98d62', 'M-36 -8C-36 -34 -18 -40 0 -40C20 -40 36 -32 36 -8Z'); fill('#ffd27a', 'M-20 -10V-24H-8V-10ZM2 -10V-24H14V-10Z'); };
const flower = n => { const h = 14 + hash(n + 3) * 16, c = ['#f49ac1', '#fff', '#ffd75e'][Math.floor(hash(n + 5) * 3)], w = still.matches ? 0 : Math.sin(T * 1.6 + n) * 2; line(css(K.leaf), 1.8, 0, 2, w, -h); disc(c, w, -h, 4.4); };
const blades = (c, h) => { const w = still.matches ? 0 : (Math.sin(T * (1.2 + wind)) * .1 + (wind > 1 ? .16 : 0)) * h * Math.min(wind, 1.2); fill(c, `M${-h * .3} 4Q${-h * .26} ${-h * .4} ${-h * .42 + w} ${-h * .72}Q${-h * .1} ${-h * .34} ${-h * .08} 4ZM${-h * .12} 4Q${-h * .04} ${-h * .5} ${h * .03 + w * 1.4} ${-h}Q${h * .1} ${-h * .5} ${h * .12} 4ZM${h * .08} 4Q${h * .12} ${-h * .4} ${h * .4 + w} ${-h * .66}Q${h * .3} ${-h * .3} ${h * .3} 4Z`); };

// far ridges, one outline per scene, blended while the scenes change
const tent = x => { let h = 0; for (let j = Math.floor(x / 300) - 1; j <= Math.floor(x / 300) + 1; j++) h = Math.max(h, (190 + hash(j + 3) * 150) * (1 - Math.abs(x - (j + .3 + hash(j) * .4) * 300) / 235)); return 70 + h; };
const RIDGE = [
  x => 92 + 104 * smooth(Math.sin(x / 150 + 1.2) * 1.5 + .25) + 6 * Math.sin(x / 50), x => 92 + 26 * Math.sin(x / 190), x => 112 + 52 * Math.sin(x / 165) + 16 * Math.sin(x / 71),
  x => 66 + 52 * Math.abs(Math.sin(x / 120)) ** .6, tent, x => 84 + 34 * Math.sin(x / 210) + 12 * Math.sin(x / 83)];

function scenery(u) {
  const c = {}, B = A < 5 ? A + 1 : A; KEYS.forEach((k, i) => { c[k] = mix(SC[A].c[i], SC[B].c[i], M); }); K = c;
  const calm = still.matches, t = calm ? 0 : T, both = [A, A + 1].filter(i => i < 6), low = x => base - x;
  g.fillStyle = css(c.sky); g.fillRect(0, 0, vw, vh);
  if (weight(5)) for (let k = 0; k < 46; k++) { g.globalAlpha = weight(5) * (.45 + .4 * Math.sin(t * 1.2 + k * 2)); disc('#fff', hash(k) * vw, hash(k + 70) * base * .62, 1 + hash(k + 9) * 1.1); } g.globalAlpha = 1;
  const sa = SC[A].sun, sb = SC[B].sun, su = sa.map((v, i) => lerp(v, sb[i], M)), sx = rx + su[0] * (small ? .42 : 1), sr = su[2] * (small ? .72 : 1), sy = base - su[1] * (small && su[1] > 200 ? .72 : 1);
  if (small) su[3] *= 1 - weight(4); g.globalAlpha = su[3] * .28; disc(css(c.sun), sx, sy, sr * 1.4); g.globalAlpha = su[3]; disc(css(c.sun), sx, sy, sr); g.globalAlpha = 1;
  // clouds
  if (weight(0) || weight(3) || weight(4) || weight(5)) { const a = Math.max(weight(0), weight(3), weight(4), weight(5)); g.globalAlpha = a; const f = css(c.cloud), sway = 30 * Math.sin(t / 40), o = R * .012; if (small) { cloud(f, rx + 95 + sway * .5 - o, base - 208, .56); cloud(f, 34 - sway * .4, base - 150, .4); } else { cloud(f, rx + 40 + sway - o, base - 330, 1.5); cloud(f, rx + 500 - sway - o, base - 270, .8); cloud(f, rx - 160 - sway * .4 - o, base - 205, .42); } g.globalAlpha = 1; }
  if (weight(2)) { const d = (1 - weight(2)) * -230; for (const [q, y, r, sp] of [[.45, 40, 92, 5], [0, 0, 84, 9]]) { g.fillStyle = css(mix(c.cloud, c.sky, q)); g.beginPath(); g.rect(-10, -10, vw + 20, y + d + 30); const off = (t * sp + R * .04) % 150; for (let x = -160 - off; x < vw + 180; x += 75) { const n = Math.round((x + off) / 75), rr = r * (.7 + .4 * hash(n + 31)); g.moveTo(x + rr, y + d + 16); g.arc(x, y + d + 16, rr, 0, TAU); } g.fill(); } }
  // hills
  const fr = x => { const X = x + R * .1; let h = RIDGE[A](X); if (M) h = lerp(h, RIDGE[B](X), M); return h * lerp(small ? .72 : .66, small ? .72 : 1, small ? 0 : smooth((x - 480) / 320)); };
  band(css(c.far), x => low(fr(x)), 5);
  if (weight(4)) { g.save(); g.globalAlpha = weight(4); g.beginPath(); for (let x = -10; x <= vw + 10; x += 5) g.lineTo(x, low(fr(x))); for (let x = vw + 10; x >= -10; x -= 5) { const X = x + R * .1; g.lineTo(x, Math.max(low(fr(x)), low((small ? 172 : 246) + 18 * (Math.abs((X / 46) % 2 - 1) - .5) * 2))); } g.fillStyle = '#fff'; g.fill(); g.restore(); }
  for (const i of both) if (i === 1) { field(1, .16, 74, 11, () => base + 4, (n, x) => { const w = 9 + hash(n + 1) * 9; fill(css(c.far), `M${-w} 0L${-w * .6} ${-base}H${w * .6}L${w} 0Z`); }); }
  band(css(c.mid), x => low(50 + 17 * Math.sin((x + R * .2) / 170) + 9 * Math.sin((x + R * .2) / 77)));
  const my = X => low(47 + 17 * Math.sin(X / 170) + 9 * Math.sin(X / 77));
  for (const i of both) if (i === 0 || i === 3 || i === 5) field(i, .2, 128, 5, X => my(X + rx), n => { g.globalAlpha = .55; bush(9 + hash(n) * 9); g.globalAlpha = 1; });
  const wt = Math.max(weight(2), weight(5));
  if (wt) { g.globalAlpha = wt; g.fillStyle = css(c.water); g.fillRect(0, base - 46, vw, 60); for (let k = 0; k < 16; k++) { const x = ((hash(k) * (vw + 200) - R * .3) % (vw + 200) + vw + 200) % (vw + 200) - 100; pill(css(mix(c.water, [255, 255, 255], .28)), x + Math.sin(t * .7 + k) * 6, base - 42 + hash(k + 4) * 26, 18 + hash(k + 8) * 44, 2.4); } if (weight(5)) for (let k = 0; k < 4; k++) { g.globalAlpha = weight(5) * .85; const w = (84 - k * 15) * (1 + .08 * Math.sin(t * 1.3 + k)); pill(css(c.sun), sx - w / 2, base - 43 + k * 7.5, w, 3.4); } g.globalAlpha = 1; }
  if (weight(5)) { const x = rx + (small ? -120 : -250) - (R - STOP[5] * SPEED) * .3; g.save(); g.translate(x, base - 24 + Math.sin(t) * 1.2); const k = grow(5, x) * .9; g.scale(k, k); boat(); g.restore(); }
  for (const i of both) if (i === 1) { // tall shola trunks, fading into the mist behind the words
    field(1, .45, 168, 23, () => base + 6, (n, x) => { const w = 13 + hash(n + 1) * 9, q = small ? .72 : lerp(.8, .12, smooth((x - 480) / 340)), k = css(mix(c.trunk, c.sky, q)); fill(k, `M${-w * 1.5} 4Q${-w} -30 ${-w * .75} -150L${-w * .5} ${-base - 20}H${w * .5}L${w * .8} -150Q${w} -30 ${w * 1.6} 4Z`); line(k, w * .55, 0, -base * .62, (hash(n) > .5 ? 1 : -1) * 62, -base * .86); });
    const d = -190 * (1 - weight(1)); for (const [q, y, r] of [[.55, 12, 58], [.1, -14, 54]]) { g.fillStyle = css(mix(c.leaf2, c.sky, q)); g.beginPath(); g.rect(-10, -30, vw + 20, y + d + 40); const o = R * (.45 - q * .3) % 116; for (let x = -130 - o; x < vw + 130; x += 58) { const rr = r * (.72 + .4 * hash(Math.round((x + o) / 58) % 2 + q * 9)); g.moveTo(x + rr, y + d + 12); g.arc(x, y + d + 12, rr, 0, TAU); } g.fill(); }
    g.globalAlpha = weight(1); for (let k = 0; k < 5; k++) { const w = 260 + hash(k) * 260, x = ((hash(k + 3) * (vw + 600) + t * (6 + k * 2) - R * .3) % (vw + 600) + vw + 600) % (vw + 600) - 400; g.globalAlpha = weight(1) * .55; pill(css(c.cloud), x, base - 66 - hash(k + 6) * 150, w, 20 + hash(k + 1) * 12); } g.globalAlpha = 1; }
  const hy = X => low(lerp(27, 13, wt) + lerp(9, 4, wt) * Math.sin(X / 120)); band(css(c.hill), x => hy(x + R * .5));
  for (const i of both) {
    if (i === 0) { field(0, .5, 430, 3, X => hy(X + rx) + 5, (n, x) => tree((130 + hash(n) * 70) * room(x), n)); field(0, .5, 900, 41, X => hy(X + rx) + 4, () => house(.62)); }
    if (i === 2) { field(2, .5, 190, 3, X => hy(X + rx) + 5, (n, x) => palm((170 + hash(n) * 60) * Math.max(.72, room(x)), n)); field(2, .5, 760, 41, X => hy(X + rx) + 5, () => house(.8, true)); field(2, .5, 260, 71, X => hy(X + rx) + 6, n => bush(20 + hash(n) * 12)); }
    if (i === 3) { field(3, .5, 520, 17, X => hy(X + rx) + 5, (n, x) => tree((110 + hash(n) * 60) * room(x), n)); field(3, .5, 330, 3, X => hy(X + rx) + 5, (n, x) => rocks((.8 + hash(n + 1) * .7) * Math.max(.7, room(x)), n)); field(3, .5, 1050, 45, X => hy(X + rx) + 5, (n, x) => mandapa(1.15 * Math.max(.6, room(x)))); }
    if (i === 4) field(4, .5, 112, 3, X => hy(X + rx) + 5, (n, x) => deodar((105 + hash(n) * 75) * room(x)));
    if (i === 5) { field(5, .5, 330, 3, X => hy(X + rx) + 5, (n, x) => palm((150 + hash(n) * 60) * room(x), n)); field(5, .5, 240, 71, X => hy(X + rx) + 6, n => bush(14 + hash(n) * 10)); }
  }
  // the bank, then the track
  const G = X => base + land(X); band(css(c.ground), x => G(x + R - rx) - 13);
  for (const i of both) { if (i === 0) field(0, 1, 21, 9, X => G(X) - 9, flower); else if (i === 4) field(4, 1, 540, 9, X => G(X) - 8, (n, x) => deodar((190 + hash(n) * 60) * room(x))); field(i, 1, i === 4 ? 120 : 64, 19, X => G(X) - 8, n => blades(css(i === 4 ? c.blade : c.leaf), 15 + hash(n) * 12)); }
  band(css(c.path), x => G(x + R - rx) - 2);
  g.globalAlpha = .5; for (let j = Math.floor((R - rx) / 62); j * 62 < R - rx + vw; j++) { const X = (j + hash(j)) * 62, y = G(X) + 5 + hash(j + 4) * 13; pill(css(mix(c.path, c.trunk, .3)), X - R + rx, y, 7 + hash(j + 8) * 16, 2.6); } g.globalAlpha = 1;
  if (weight(2)) { g.globalAlpha = weight(2); field(2, 1, 210, 61, X => G(X) + 14, n => disc(css(c.water), 0, 0, 30 + hash(n) * 22, 3.6)); g.globalAlpha = 1; }
}
function front() {
  const c = K; band(css(c.fore), x => base + land(x + R - rx) + 25 + 3 * Math.sin((x + R - rx) / 43));
  for (const i of [A, A + 1]) if (i < 6) { field(i, 1, i === 4 ? 150 : 88, 29, X => base + land(X) + 30, n => blades(css(c.fore), 17 + hash(n) * 12)); if (i === 0) field(0, 1.1, 58, 13, () => base + 66, n => { g.translate(0, hash(n + 1) * 30); disc(['#f49ac1', '#fff', '#ffd75e'][Math.floor(hash(n + 5) * 3)], 0, 0, 4.6); }); field(i, 1.3, i === 4 ? 260 : 150, 37, () => vh + 6, n => blades(css(c.blade), 62 + hash(n) * 50)); }
}

// ---------- rider and heron ----------
const tone = new Map(), C = h => { if (!hue) return h; const k = h + hue[1].toFixed(2) + hue[0]; if (!tone.has(k)) { if (tone.size > 600) tone.clear(); tone.set(k, css(mix(rgb(h), hue[0], hue[1]))); } return tone.get(k); };
const joint = (hx, hy, tx, ty, a, b) => { const m = Math.min(Math.hypot(tx - hx, ty - hy), a + b - .3), q = Math.acos(clamp((a * a + m * m - b * b) / (2 * a * m), -1, 1)), th = Math.atan2(ty - hy, tx - hx); return sg => [hx + Math.cos(th - q * sg) * a, hy + Math.sin(th - q * sg) * a]; };
function rider(i) {
  const t = still.matches ? .8 : T, sp = clamp(Math.abs(V) / 420, 0, 1), rain = i === 2, snow = i === 4, bob = still.matches ? 0 : Math.sin(crank * 2) * (.4 + sp * .7), air = clamp(sp * .8 + wind * .3, 0, 1.2), fl = still.matches ? 0 : Math.sin(t * 7) * air;
  const tyre = C('#2a2740'), red = C('#e2533f'), steel = C('#f2ede2'), skin = C('#c17f57'), skin2 = C('#a86a46'), hair = C('#2b2238'), trou = C(snow ? '#4a4460' : '#3b4a7a'), trou2 = C(snow ? '#37334b' : '#2c385f'), top = C(rain ? '#f9c440' : snow ? '#2f7f8c' : '#fff7e8'), top2 = C(rain ? '#dba02c' : snow ? '#246673' : '#dcd3c6');
  for (const x of [-57, 57]) { g.strokeStyle = tyre; g.lineWidth = 5; g.beginPath(); g.arc(x, -34, 31, 0, TAU); g.stroke(); g.strokeStyle = steel; g.lineWidth = 1.1; g.globalAlpha = Math.abs(V) > 900 ? .4 : .85; g.beginPath(); for (let k = 0; k < 5; k++) { const a = wheel + k * Math.PI / 5; g.moveTo(x - Math.cos(a) * 28, -34 - Math.sin(a) * 28); g.lineTo(x + Math.cos(a) * 28, -34 + Math.sin(a) * 28); } g.stroke(); g.globalAlpha = 1; disc(tyre, x, -34, 4.5); }
  const BB = [-7, -31], foot = a => [BB[0] + Math.cos(a) * 16, BB[1] + Math.sin(a) * 16], hip = [-24, -99 - bob], sh = [-3 + sp * 5, -146 - bob + sp * 1.5], grip = [28, -101], hd = [8 + sp * 6, -175 - bob + sp * 2.5];
  const leg = (a, near) => { const p = foot(a), an = [p[0] - 5, p[1] - 9], k = joint(...hip, ...an, 44, 43)(1); line(near ? skin : skin2, 7.5, k[0], k[1], an[0], an[1]); line(near ? trou : trou2, 16, ...hip, ...k); line(near ? trou : trou2, 13, ...k, lerp(k[0], an[0], .55), lerp(k[1], an[1], .55)); fill(near ? C('#ffffff') : C('#cfcbd0'), `M${an[0] - 7} ${an[1] + 9}V${an[1]}Q${an[0]} ${an[1] - 4} ${an[0] + 5} ${an[1] + 1}Q${an[0] + 17} ${an[1] + 2} ${an[0] + 17} ${an[1] + 9}Z`); };
  leg(crank + Math.PI, false); line(tyre, 3, ...BB, ...foot(crank + Math.PI));
  line(tyre, 3, -92, -73, -34, -75); line(tyre, 2.4, -86, -73, -57, -34); g.fillStyle = C('#f2a65a'); g.beginPath(); g.roundRect(-92, -94, 38, 19, 9); g.fill(); g.fillStyle = C('#d9853d'); g.fillRect(-82, -94, 4, 19); g.fillRect(-68, -94, 4, 19);
  line(red, 5, -57, -34, ...BB, 38, -72); line(red, 5, -57, -34, -23, -82); line(red, 5, ...BB, -25, -91); line(red, 5, -22, -80, 36, -87); line(red, 5, 35, -94, 41, -66, 57, -34); line(tyre, 4, 35, -94, 34, -106, 20, -101); line(tyre, 6.5, -40, -94, -14, -94); disc(tyre, ...BB, 7.5); disc(steel, ...BB, 3); disc(i === 5 ? '#fff0b0' : steel, 48, -86, 6);
  line(tyre, 3, ...BB, ...foot(crank)); leg(crank, true);
  const [hx, hy] = hip, [X, Y] = sh, B = 6 + air * 11;
  if (snow) fill(red, `M${hd[0] - 10} ${hd[1] + 15}C${hd[0] - 26} ${hd[1] + 14 + fl * 3} ${hd[0] - 38} ${hd[1] + 14 - fl * 3} ${hd[0] - 52 - B} ${hd[1] + 18 + fl * 6}L${hd[0] - 49 - B} ${hd[1] + 29 + fl * 6}C${hd[0] - 34} ${hd[1] + 26} ${hd[0] - 20} ${hd[1] + 28} ${hd[0] - 6} ${hd[1] + 25}Z`);
  line(skin2, 10, X + 1, Y, hd[0] - 1, hd[1] + 10);
  const hem = rain ? 15 : 7, out = rain ? 26 : 13;
  const body = new Path2D(`M${X + 7} ${Y - 6}C${X + 20} ${Y + 12} ${hx + 28} ${hy - 24} ${hx + 25} ${hy + (rain ? 5 : 0)}Q${hx + 4} ${hy + hem + 3} ${hx - out - B * .6} ${hy + hem + fl * 2}C${hx - 16} ${hy - 10} ${hx - 13} ${hy - 34} ${X - 12} ${Y}Q${X - 3} ${Y - 10} ${X + 7} ${Y - 6}Z`); fill(top, body);
  g.save(); g.clip(body); fill(top2, `M${X - 16} ${Y - 4}C${hx - 2} ${hy - 32} ${hx + 2} ${hy - 12} ${hx - 5} ${hy + 30}L${hx - 60} ${hy + 30}L${hx - 40} ${hy - 40}Z`); g.restore();
  if (!rain) { line(C('#8a5638'), 2.4, X + 3, Y - 3, hx - 4, hy - 14); g.fillStyle = C('#8a5638'); g.beginPath(); g.roundRect(hx - 18, hy - 20, 22, 20, 5); g.fill(); }
  const e = joint(X, Y + 6, grip[0] - 2, grip[1], 30, 30)(-1), q = rain || snow ? .8 : .1; line(skin, 7, ...e, grip[0] - 2, grip[1]); line(top2, 13.5, X, Y + 6, ...e, lerp(e[0], grip[0], q), lerp(e[1], grip[1], q)); line(top, 11, X, Y + 5, e[0], e[1] - 1, lerp(e[0], grip[0], q), lerp(e[1], grip[1], q) - 1); disc(skin, grip[0] - 1, grip[1], 4.6);
  g.save(); g.translate(...hd); const h = air * 8;
  if (!rain) fill(hair, `M-4 -16C-18 -16 -20 -4 ${-24 - h} ${1 + fl}L${-17 - h * .4} ${4 + fl}L${-22 - h * .7} ${12 + fl * 1.4}Q-10 14 -2 9Z`);
  fill(skin, 'M-9 -12C0 -20 14 -15 14 -3Q18 3 16.6 5Q14.4 6 14 9C13 16 3 17 -2 13C-8 9 -12 0 -9 -12Z'); disc(hair, 9.4, 1.4, 1.9, 2.7);
  if (rain) fill(top, 'M-7 18C-24 12 -24 -14 -8 -23C4 -28 16 -20 16 -10C4 -14 -1 -4 1 5Q2 12 5 17Q-1 21 -7 18Z'); else { fill(hair, `M-8 6C-18 -4 -16 -22 -2 -24C10 -27 19 -17 16 -7Q8 -8 5 -12Q3 -4 -3 -3Q-3 3 -8 6Z`); disc(skin, -4, 4, 3.4); }
  if (snow) { g.fillStyle = red; g.beginPath(); g.roundRect(-13, 11, 27, 12, 6); g.fill(); } g.restore();
}
function heron(x, y, k, flying) {
  const t = T, G1 = C('#8fa3b5'), G2 = C('#66798f'), D = C('#38405a'), Wt = C(weight(4) > .5 ? '#cfdbe8' : '#ffffff'), Y = C('#f5b041'), leg = C('#7d6a5a'); g.save(); g.translate(x, y); g.scale(k, k);
  if (flying) {
    const p = still.matches ? .6 : Math.sin(t * 3), q = still.matches ? .3 : Math.sin(t * 3 - .7), wy = -56 * p - 6, ty = -76 * q - 2; g.rotate(-.05 + p * .025);
    const wing = (o, a, b) => { const w = new Path2D(`M${12 + o} -5C${2 + o} ${wy * .55 - 14} ${-18 + o} ${wy - 12} ${-62 + o} ${ty}C${-50 + o} ${ty + 22} ${-36 + o} 6 ${-22 + o} 6Z`); fill(a, w); g.save(); g.clip(w); fill(b, `M${-22 + o} ${wy - 40}L${-90 + o} ${ty - 40}V${ty + 60}L${-34 + o} ${wy * .5 + 22}Z`); g.restore(); };
    wing(13, G2, D); line(leg, 2.4, -34, 4, -84, 11 + p * 2); fill(G1, 'M32 -5C20 -14 -6 -12 -22 -5C-34 -1 -44 1 -50 5C-34 11 -8 12 12 8C26 6 34 2 32 -5Z'); fill(Wt, 'M20 -7C34 -14 30 -27 44 -28C54 -28 57 -20 52 -18C45 -16 44 -14 42 -8C40 0 32 7 20 4Z'); fill(Y, 'M53 -25L88 -19L52 -17Z'); fill(D, 'M56 -24C48 -31 38 -30 28 -21C38 -25 48 -24 56 -24Z'); disc(D, 49, -21.6, 1.7); wing(0, G1, D);
  } else {
    const n = still.matches ? 0 : Math.sin(t * .7) * 2; line(leg, 2.6, -4, -44, -5, 0, 4, 0); line(leg, 2.6, 5, -44, 7, 0, 16, 0); fill(G1, 'M18 -72C8 -88 -12 -80 -26 -64C-36 -52 -44 -44 -48 -34C-28 -32 0 -36 12 -46C24 -56 24 -64 18 -72Z'); fill(D, 'M-20 -58C-34 -50 -46 -40 -52 -30C-34 -32 -20 -42 -14 -52Z');
    fill(Wt, `M6 -66C18 -86 2 -100 ${8 + n * .4} -118C${11 + n} -132 ${26 + n} -134 ${30 + n} -127C${31 + n} -121 ${22 + n} -120 ${19 + n * .8} -113C14 -101 28 -88 22 -66C18 -54 6 -56 6 -66Z`); fill(Y, `M${27 + n} -130L${62 + n} -123L${28 + n} -121Z`); fill(D, `M${30 + n} -128C${20 + n} -137 ${8 + n} -130 ${-8 + n} -115C${6 + n} -124 ${18 + n} -128 ${30 + n} -128Z`); disc(D, 24 + n, -125.6, 1.7);
  }
  g.restore();
}

// ---------- weather in front ----------
function weather(i, a) {
  if (a < .01) return; const t = still.matches ? 1 : T, w = vw + 120, wrap = (k, sp, par) => ((hash(k) * w - R * par + sp) % w + w) % w - 60, many = clamp(vw / 1100, .45, 1.2); g.globalAlpha = a;
  if (i === 2) { g.strokeStyle = '#dcebf0'; g.lineWidth = 2; g.lineCap = 'round'; g.globalAlpha = a * .55; g.beginPath(); for (let k = 0; k < 84 * many; k++) { const y = (hash(k + 40) * (vh + 80) + t * 720 * (.85 + hash(k) * .3)) % (vh + 80) - 40, x = wrap(k + 300, -y * .22, .5), l = 16 + hash(k + 2) * 14; g.moveTo(x, y); g.lineTo(x - l * .22, y + l); } g.stroke(); g.globalAlpha = a; for (let k = 0; k < 20 * many; k++) { const q = t * 1.6 + hash(k) * 9, p = q % 1, x = wrap(k + 500 + Math.floor(q) * 7, 0, 1); g.globalAlpha = a * (1 - p) * .8; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, base + land(x + R - rx) + 8 + hash(k + Math.floor(q)) * 12, 3 + p * 9, 1 + p * 2.4, 0, 0, TAU); g.stroke(); } }
  if (i === 3) { for (let k = 0; k < 15 * many; k++) { const x = wrap(k + 80, t * (140 + hash(k + 1) * 160), 1.1), y = base - 20 - hash(k + 9) ** 1.5 * 250 + Math.sin(t * 2.2 + k) * 18; g.save(); g.translate(x, y); g.rotate(t * 2 + k); fill(k % 2 ? '#c4703a' : '#8d9a45', 'M-7 0Q0 -5.5 7 0Q0 5.5 -7 0Z'); g.restore(); } g.strokeStyle = '#fff6df'; g.lineWidth = 3; g.lineCap = 'round'; for (let k = 0; k < 4; k++) { const x = wrap(k + 300, t * 260, 1), y = base - 80 - k * 48; g.globalAlpha = a * .8; g.beginPath(); g.moveTo(x - 120, y); g.lineTo(x, y); g.arc(x, y - 11, 11, Math.PI / 2, -Math.PI * .9, true); g.stroke(); } }
  if (i === 4) for (let k = 0; k < 80 * many; k++) { const z = hash(k + 3), y = (hash(k + 11) * (vh + 30) + t * (24 + z * 46)) % (vh + 30) - 15; disc('#fff', wrap(k + 700, -t * (8 + z * 18) + Math.sin(t * .9 + k) * 12, .5 + z * .7), y, 1.6 + z * 3); }
  if (i === 5) for (let k = 0; k < 16; k++) { const b = Math.max(0, Math.sin(t * 1.3 + k * 1.9)), x = wrap(k + 900, Math.sin(t * .5 + k) * 34, .9), y = base + 70 - hash(k + 6) * 190 + Math.sin(t * .8 + k * 2) * 16; g.globalAlpha = a * b * .25; disc('#ffe28a', x, y, 8); g.globalAlpha = a * b; disc('#fff1b0', x, y, 2.6); }
  g.globalAlpha = 1;
}

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016), calm = still.matches; last = now; const u0 = scrollU(), to = (calm ? STOP[sceneAt(u0)] : u0) * SPEED, prev = R; R = calm ? to : R + (to - R) * (1 - Math.exp(-dt * 6)); if (Math.abs(to - R) < .05) R = to; const dR = R - prev, v = dR / dt;
  if (calm && !dirty && dR === 0) return; dirty = false; T += calm ? 0 : dt; V = calm ? 0 : V + (v - V) * (1 - Math.exp(-dt * 9)); if (!calm) { if (v > 14) dir = 1; else if (v < -14) dir = -1; face += (dir - face) * (1 - Math.exp(-dt * 11)); wheel += Math.abs(dR) / 26; crank += Math.min(Math.abs(dR) / 50, .3); }
  const u = R / SPEED, cur = sceneAt(u); A = 0; while (A < 5 && u >= HOLD[A + 1][0]) A++; P = A < 5 ? clamp((u - HOLD[A][1]) / (HOLD[A + 1][0] - HOLD[A][1]), 0, 1) : 0; M = smooth(P); wind = lerp(SC[A].wind, SC[Math.min(A + 1, 5)].wind, M);
  const dusk = weight(5) * .42, wet = weight(2) * .1; hue = dusk > .01 ? [rgb('#3a3a78'), dusk] : wet > .01 ? [rgb('#3f5c70'), wet] : null;
  g.setTransform(s * dpr, 0, 0, s * dpr, 0, 0); scenery(u);
  const k = small ? .74 : .86, half = 57 * k, t0 = land(R - half) + base, t1 = land(R + half) + base, ry = (t0 + t1) / 2 + 12, ang = Math.atan2(t1 - t0, half * 2);
  const down = smooth((u - 1062) / 30), low = Math.max(1 - smooth(Math.max(360 - u, u - 560) / 50), small ? 1 : 0), fx = rx + (small ? 78 : 230) + (calm ? 0 : Math.sin(T * .31) * (small ? 12 : 40)), fy = base - lerp(262, small ? 158 : 140, low) + (calm ? 0 : Math.sin(T * .9) * 10) - lift, gx = rx + (small ? 118 : 215); lift += ((rung > 0 ? 50 : 0) - lift) * .05;
  if (down > .985 || calm && cur === 5) heron(gx, land(R - rx + gx) + base + 6, .66, false); else heron(lerp(fx, gx, down), lerp(fy, base - 46, down), small ? .6 : .8, true);
  g.globalAlpha = .18; disc('#10162c', rx, ry + 1, 74 * k, 4, ang); g.globalAlpha = 1;
  if (weight(5)) { g.save(); g.translate(rx, ry); g.scale(face < 0 ? -k : k, k); g.globalAlpha = weight(5) * .28; fill('#ffe9a8', 'M50 -88L158 -44Q170 -26 156 -10L50 -83Z'); g.restore(); g.globalAlpha = 1; }
  g.save(); g.translate(rx, ry); g.rotate(ang); g.scale((Math.abs(face) < .1 ? .1 * dir : face) * k, k); rider(cur); g.restore();
  if (rung > 0) { rung -= dt; g.strokeStyle = SC[cur].ink === 'light' ? '#fff' : '#2a2740'; g.globalAlpha = clamp(rung, 0, .9); g.lineWidth = 2.6; g.lineCap = 'round'; for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(rx + 26 * face, ry - 92 * k, 10 + j * 7 + (1 - rung) * 12, -2.2, -.95); g.stroke(); } g.globalAlpha = 1; dirty = true; }
  front(); weather(A, 1 - M); if (P) weather(A + 1, M); words(u0, u, cur);
}

// ---------- words ----------
let shown = -1; const links = [...document.querySelectorAll('header nav a')], at = (q, [a, b]) => clamp(1 - Math.max(a - q, q - b) / 26, 0, 1);
function words(u0, u, cur) {
  pages.forEach((el, i) => { const w = el.firstElementChild, o = still.matches ? +(cur === i) : Math.min(at(u0, HOLD[i]), at(u, HOLD[i])); w.style.opacity = o; w.style.visibility = o > .01 ? 'visible' : 'hidden'; });
  if (cur !== shown) { shown = cur; document.body.dataset.ink = SC[cur].ink; document.body.dataset.scene = cur; $('#place').textContent = SC[cur].name; $('#sky').textContent = SC[cur].sky; const key = ['', 'about', 'work', 'about', 'rides', 'contact'][cur]; links.forEach(a => a.hash === '#' + key ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
}

// ---------- riding by link, bell ----------
let trip = 0; for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, () => { trip = 0; }, { passive: true });
function go(i, quick) { const from = scrollY, to = i === 5 ? document.documentElement.scrollHeight - innerHeight : STOP[i] * unit; if (still.matches || quick) return scrollTo(0, to); const id = trip = Math.random(), d = clamp(Math.abs(to - from) / unit * 6, 1100, 4800), t0 = performance.now(), step = n => { if (trip !== id) return; const t = clamp((n - t0) / d, 0, 1); scrollTo({ top: lerp(from, to, t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2), behavior: 'instant' }); if (t < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (a) { e.preventDefault(); history.replaceState(null, '', a.hash === '#home' ? location.pathname + location.search : a.hash); go(+a.dataset.go); } });
let ac; function ring() { rung = 1; dirty = true; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const t0 = ac.currentTime + .01; for (let k = 0; k < 2; k++) for (let j = 0; j < 8; j++) { const t = t0 + k * .4 + j * .034; for (const [f, v] of [[1980, .045], [2510, .03], [4980, .01]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f * (j % 2 ? 1.01 : 1); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0001, t + (j === 7 ? .8 : .12)); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + .85); } } } catch { /* silent is fine */ } }
$('#bell').addEventListener('click', ring); addEventListener('keydown', e => { if (e.key.toLowerCase() === 'b' && !e.metaKey && !e.ctrlKey && !e.altKey) ring(); });
const reel = $('.reel'), nudge = d => reel.scrollBy({ left: d * reel.clientWidth * .8, behavior: still.matches ? 'auto' : 'smooth' }); $('#prev').addEventListener('click', () => nudge(-1)); $('#next').addEventListener('click', () => nudge(1));

addEventListener('resize', size); still.addEventListener?.('change', () => { dirty = true; }); size();
const start = { '#about': 1, '#work': 2, '#services': 3, '#rides': 4, '#contact': 5 }[location.hash], jump = () => { if (start) go(start, true); R = scrollU() * SPEED; dir = face = 1; dirty = true; }; jump(); if (start) addEventListener('load', () => setTimeout(jump, 0), { once: true });
const loop = n => { frame(n); requestAnimationFrame(loop); }; frame(performance.now()); requestAnimationFrame(loop);
}
