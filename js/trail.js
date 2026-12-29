// The trail behind the portfolio: painted layers (art/), a rider and a heron drawn as
// animation cels, and live weather. Scroll position is distance ridden.
// "u" is scroll in percent of one screen height; world x = u * SPEED.
'use strict';
{
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const $ = s => document.querySelector(s), cv = $('#trail'), ctx = cv.getContext('2d', { alpha: false }), off = document.createElement('canvas'), octx = off.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)'), pages = [...document.querySelectorAll('.page')];

// ---------- scenes; these numbers match paint/scenes.py ----------
const SPEED = 4.5, END = 1110, HOLD = [[0, 60], [150, 270], [360, 560], [650, 770], [860, 980], [1070, 1110]], STOP = [0, 210, 460, 710, 920, 1110];
const SC = [
  { name: 'Kaas plateau, Maharashtra', sky: 'Clear after rain', up: [860, 760, 330, 330, 330], cloudRes: 1.25, wind: .5, base: '#4d9dcb', amb: null, ink: 'dark', veil: ['#8cc9de', .5] },
  { name: 'Kodagu, Karnataka', sky: 'Morning mist', up: [860, 0, 640, 640, 640], wind: .15, base: '#c2d6cc', amb: ['#a9c0b6', .2], ink: 'light', veil: ['#dfe9de', .74] },
  { name: 'Wayanad, Kerala', sky: 'Monsoon rain', up: [860, 860, 400, 300, 430], cloudRes: 1.15, wind: .7, base: '#6f8690', amb: ['#6d8790', .24], ink: 'light', veil: ['#3a4d57', .55] },
  { name: 'Hampi, Karnataka', sky: 'Dry wind', up: [860, 760, 260, 300, 380], cloudRes: 1.25, wind: 1.6, base: '#c9d2b9', amb: ['#e2a659', .14], ink: 'dark', veil: ['#f3e6c1', .66] },
  { name: 'Narkanda, Himachal Pradesh', sky: 'First snow', up: [860, 0, 520, 330, 420], wind: .35, base: '#c3cfdb', amb: ['#8ea6cc', .2], ink: 'dark', veil: ['#dce4ec', .74] },
  { name: 'Vembanad lake, Kerala', sky: 'Dusk', up: [860, 700, 260, 260, 330], cloudRes: 1.25, wind: .25, base: '#37507f', amb: ['#2c3766', .46], ink: 'light', veil: ['#26345f', .86] }
];
const TS = i => i ? HOLD[i - 1][1] : 0, TE = i => i < 5 ? HOLD[i + 1][0] : END, RES = [1.1, 0, 1.15, 1.25, 1.4], NAMES = ['sky', 'cloud', 'far', 'mid', 'ground'];
function load(i) { const S = SC[i]; if (S.p) return S.p; S.img = {}; return S.p = Promise.all([...NAMES, 'tuft'].map(k => k === 'cloud' && !S.up[1] ? 0 : new Promise(r => { const m = new Image(); m.decoding = 'async'; m.onload = () => Promise.race([m.decode ? m.decode().catch(() => {}) : 0, new Promise(q => setTimeout(q, 800))]).then(() => { S.img[k] = m; dirty = true; r(); }); m.onerror = () => r(); m.src = `art/${i}-${k}.webp`; }))); }
let dirty = true;

// ---------- view ----------
let W, Hh, s, vw, vh, rx, base, dpr, unit;
const land = x => 11 * Math.sin(x / 310) + 6 * Math.sin(x / 137 + 1) + 2.5 * Math.sin(x / 61);
function size() {
  W = cv.clientWidth; Hh = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2); if (W * Hh * dpr * dpr > 5.5e6) dpr = Math.sqrt(5.5e6 / W / Hh); for (const c of [cv, off]) { c.width = W * dpr; c.height = Hh * dpr; }
  s = Math.max(Hh / 800, W / 1500); vw = W / s; vh = Hh / s; rx = vw < 620 ? vw * .47 : Math.min(vw * .59, 840); base = vh - 176; unit = pages[1].offsetTop / 150; dirty = true;
}
const scrollU = () => clamp(scrollY / Math.max(unit, .01), 0, END), sceneAt = u => { for (let i = 0; i < 5; i++) if (u < (HOLD[i][1] + HOLD[i + 1][0]) / 2) return i; return 5; };

let R = 0, V = 0, T = 0, last = 0, wheel = 0, crank = 0, face = 1, dir = 1, rung = 0, gust = 0, lift = 0; const drops = [];

function paint(g, i, u) {
  const S = SC[i], m = S.img || {}, d = (u - TS(i)) * SPEED, sh = rx - 840, put = (im, x, up, res) => im && g.drawImage(im, x, base - up, im.width / res, im.height / res), calm = still.matches;
  g.fillStyle = S.base; g.fillRect(0, 0, vw, vh);
  if (m.sky) { const h = Math.max(890, base + 40), k = h / 890; g.drawImage(m.sky, (vw - 1600 * k) / 2, base + 30 - h, 1600 * k, h); }
  put(m.cloud, -420 + sh - d * .035 - (calm ? 0 : 130 * Math.sin(T / 75)), S.up[1], S.cloudRes); put(m.far, Math.min(0, sh) - d * .1, S.up[2], RES[2]);
  if (i === 1) mist(g, .6, -150, 1); if (i === 2) mist(g, .5, -120, 2);
  put(m.mid, Math.min(0, sh) - d * .35, S.up[3], RES[3]);
  if (i === 1) { mist(g, .55, -90, 3); shafts(g); } if (i === 5) glints(g);
  // haze behind the words, so passing trees dissolve instead of colliding with them
  const [a, b] = HOLD[i], o = clamp(1 - Math.max(a - u, u - b) / 45, 0, 1);
  put(m.ground, TS(i) * SPEED - 920 - (u * SPEED - rx), S.up[4], RES[4]);
  if (o > 0 && S.veil[1]) { const w = W < 700 ? vw * 1.05 : Math.min(vw * .52, 690), h = W < 700 ? Math.min(base * .74, 460) : base * .72, c = S.veil[0], A = Math.round(S.veil[1] * o * 255).toString(16).padStart(2, '0'); g.save(); g.translate(W < 700 ? vw * .42 : vw * .17, W < 700 ? base * .26 : base * .36); g.scale(w, h); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, c + A); q.addColorStop(.5, c + Math.round(S.veil[1] * o * 215).toString(16).padStart(2, '0')); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }
  if (i === 1 || i === 2) { // a darker top edge keeps the menu readable
    const c = i === 1 ? '14,42,37' : '28,41,50', q = g.createLinearGradient(0, 0, 0, 130); q.addColorStop(0, `rgba(${c},.88)`); q.addColorStop(.45, `rgba(${c},.66)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, vw, 130);
  }
}
function soft(g, x, y, rw, rh, c, a) { g.save(); g.translate(x, y); g.scale(rw, rh); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(.55, `rgba(${c},${a * .5})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }
function mist(g, a, y, k) { const t = still.matches ? 0 : T, sp = vw + 900; for (let i = 0; i < 4; i++) { const x = ((hash(i + k * 9) * sp + t * (7 + k * 3 + i * 2) - R * .1 * k) % sp + sp) % sp - 450; soft(g, x, base + y - hash(i * 3 + k) * 90, 420, 62 + hash(i + k) * 46, '233,240,232', a * (.5 + hash(i + 5 * k) * .5)); } }
function shafts(g) { g.save(); const t = still.matches ? 0 : T; for (let i = 0; i < 5; i++) { const x = rx - 60 + i * 120 - R * .06 % 70, w = 30 + i * 12, a = .2 + .07 * Math.sin(t * .4 + i * 2), q = g.createLinearGradient(0, base - 640, 0, base); q.addColorStop(0, `rgba(255,252,222,${a})`); q.addColorStop(1, 'rgba(255,250,215,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(x, base - 680); g.lineTo(x + w, base - 680); g.lineTo(x - 210 + w * 2.6, base); g.lineTo(x - 240, base); g.fill(); } g.restore(); }
function glints(g) { const t = still.matches ? 1 : T; for (let i = 0; i < 46; i++) { const x = ((hash(i) * 1700 - R * .35) % 1700 + 1700) % 1700 - 100, y = base - 62 + hash(i + 40) * 46, a = Math.max(0, Math.sin(t * (.8 + hash(i + 9)) + i * 2.4)); g.fillStyle = `rgba(255,214,170,${a * .55})`; g.fillRect(x, y, 6 + hash(i + 3) * 18, 1.1); } }

function tufts(g, S, i, par, y, k, step, seed) { // painted clumps that lean with the wind
  const im = S.img && S.img.tuft; if (!im) return; const X0 = R * par - rx, w = S.wind, t = still.matches ? 0 : T; for (let j = Math.floor((X0 - 80) / step); j * step < X0 + vw + 80; j++) { const x = (j + hash(j + seed)) * step - X0, v = Math.floor(hash(j + seed + 3) * 3), q = k * (.6 + hash(j + seed + 6) * .7), sway = w * (.1 + .13 * Math.sin(t * (1.5 + w) - x / 90 + hash(j) * 2)) + (S === SC[3] ? .22 : 0) + gust * .12; const gy = par === 1 ? land(x + X0) * 1 + base + y : base + y + hash(j + 2) * 26; g.save(); g.translate(x, gy); g.transform(1, 0, -sway, 1, 0, 0); g.drawImage(im, v * 280, 0, 280, 216, -70 * q, -100 * q, 140 * q, 108 * q); if (S === SC[4]) soft(g, 0, 5 * q, 52 * q, 13 * q, '218,227,238', 1); g.restore(); }
}

// ---------- animation cels ----------
let AMB = null; const hexa = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), memo = new Map();
const C = h => { if (!AMB) return h; const k = h + AMB[0] + AMB[1].toFixed(2); if (memo.has(k)) return memo.get(k); if (memo.size > 900) memo.clear(); const a = hexa(h), b = hexa(AMB[0]), c = a.map((v, i) => Math.round(lerp(v, v * b[i] / 255 * .75 + b[i] * .25, AMB[1] * 1.25))), o = `rgb(${c})`; memo.set(k, o); return o; };
const INK = '#33261f'; let g = ctx, LW = 1.9;
function cel(d, fill, sh, clip = true) { const p = typeof d === 'string' ? new Path2D(d) : d; g.fillStyle = C(fill); g.fill(p); if (sh) { g.save(); g.clip(p); g.fillStyle = C(sh[0]); g.fill(new Path2D(sh[1])); g.restore(); } g.strokeStyle = C(INK); g.lineWidth = LW; g.lineJoin = g.lineCap = 'round'; g.stroke(p); }
function rod(col, w, ...p) { g.lineCap = g.lineJoin = 'round'; for (const [c, k] of [[INK, w + LW * 1.5], [col, w]]) { g.strokeStyle = C(c); g.lineWidth = k; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); } }
function ink(w, ...p) { g.strokeStyle = C(INK); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); p.length === 6 ? g.quadraticCurveTo(p[2], p[3], p[4], p[5]) : g.lineTo(p[2], p[3]); g.stroke(); }
function dot(c, x, y, a, b = a, r = 0) { g.fillStyle = C(c); g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill(); }
function limb(fill, shade, pts, w) { // two-bone limb as one outlined shape
  const [a, b, c] = pts, n = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / d, (q[0] - p[0]) / d]; }, u = n(a, b), v = n(b, c), m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], P = new Path2D(), [w0, w1, w2] = w, o = (p, q, k) => [p[0] + q[0] * k, p[1] + q[1] * k];
  P.moveTo(...o(a, u, w0)); P.quadraticCurveTo(...o(b, m, w1 * 1.25), ...o(c, v, w2)); P.lineTo(...o(c, v, -w2)); P.quadraticCurveTo(...o(b, m, -w1 * 1.25), ...o(a, u, -w0)); P.closePath(); g.fillStyle = C(fill); g.fill(P);
  if (shade) { g.save(); g.clip(P); g.strokeStyle = C(shade); g.lineWidth = w1 * 1.1; g.beginPath(); g.moveTo(...o(a, u, w0 * .9)); g.quadraticCurveTo(...o(b, m, w1 * 1.2), ...o(c, v, w2 * .9)); g.stroke(); g.restore(); } g.strokeStyle = C(INK); g.lineWidth = LW; g.lineJoin = 'round'; g.stroke(P);
}
const joint = (hx, hy, tx, ty, a, b, sg) => { const m = Math.min(Math.hypot(tx - hx, ty - hy), a + b - .3), q = Math.acos(clamp((a * a + m * m - b * b) / (2 * a * m), -1, 1)), th = Math.atan2(ty - hy, tx - hx) - q * sg; return [hx + Math.cos(th) * a, hy + Math.sin(th) * a]; };

function rider(i, wind) {
  const t = still.matches ? .8 : T, sp = clamp(Math.abs(V) / 420, 0, 1), rain = i === 2, snow = i === 4, bob = still.matches ? 0 : Math.sin(crank * 2) * (.4 + sp * .8) + Math.sin(R / 7) * sp * .5, air = clamp(sp * .8 + wind * .3, 0, 1.3), fl = still.matches ? 0 : Math.sin(t * 7) * air, f2 = still.matches ? 0 : Math.sin(t * 7 - 1.3) * air;
  const bike = '#4f7f86', bikeD = '#355a62', steel = '#d9d6c8';
  for (const x of [-57, 57]) { g.strokeStyle = C(INK); g.lineWidth = 6.6; g.beginPath(); g.arc(x, -34, 31, 0, TAU); g.stroke(); g.strokeStyle = C('#5b524c'); g.lineWidth = 3.2; g.stroke(); g.strokeStyle = C(steel); g.lineWidth = 1.7; g.beginPath(); g.arc(x, -34, 27, 0, TAU); g.stroke(); g.strokeStyle = C('#a7a59b'); g.lineWidth = .8; g.beginPath(); const fast = Math.abs(V) > 900; g.globalAlpha = fast ? .35 : .9; for (let k = 0; k < 14; k++) { const a = wheel + k * TAU / 14, b = a + (k % 2 ? .5 : -.5); g.moveTo(x + Math.cos(b) * 4, -34 + Math.sin(b) * 4); g.lineTo(x + Math.cos(a) * 27, -34 + Math.sin(a) * 27); } g.stroke(); g.globalAlpha = 1; dot(INK, x, -34, 4.6); dot(steel, x, -34, 2.8); }
  const BB = [-7, -31], foot = a => [BB[0] + Math.cos(a) * 16, BB[1] + Math.sin(a) * 16], hip = [-24, -98 - bob], sh = [-4 + sp * 5, -146 - bob * 1.2 + sp * 1.5], grip = [27, -100], hd = [9 + sp * 6.5, -174 - bob * 1.3 + sp * 2.6];
  const skin = '#c98d66', skinD = '#a66a4b', trou = snow ? '#5c5a5f' : '#7d6a4c', trouD = snow ? '#454349' : '#5f4f39', shirt = '#f3ecda', shirtD = '#cbc7bd';
  const leg = (a, near) => { const p = foot(a), an = [p[0] - 5, p[1] - 10], k = joint(...hip, ...an, 44, 43, 1), cuff = [lerp(k[0], an[0], .72), lerp(k[1], an[1], .72)]; limb(near ? skin : skinD, null, [k, [(k[0] + an[0]) / 2, (k[1] + an[1]) / 2], an], [5, 5, 3.4]); limb(near ? trou : trouD, near ? trouD : null, [hip, k, cuff], [10.5, 9, 7]); cel(`M${an[0] - 7} ${an[1] + 8}Q${an[0] - 9} ${an[1] - 3} ${an[0] - 3} ${an[1] - 4}L${an[0] + 4} ${an[1] - 3}Q${an[0] + 9} ${an[1] + 2} ${an[0] + 17} ${an[1] + 4}Q${an[0] + 19} ${an[1] + 9} ${an[0] + 15} ${an[1] + 9}Z`, near ? '#efe6d2' : '#b9ae9a'); ink(3.4, p[0] - 6, p[1] + 1.5, p[0] + 9, p[1] + 1.5); };
  leg(crank + Math.PI, false); const fa = foot(crank + Math.PI); rod('#9b998f', 2.4, ...BB, ...fa);
  { const e = joint(sh[0] + 4, sh[1] + 6, grip[0] + 4, grip[1] - 1, 30, 30, -1); limb(rain ? '#b98a2a' : shirtD, null, [[sh[0] + 4, sh[1] + 6], e, [lerp(e[0], grip[0], .5), lerp(e[1], grip[1], .5)]], [6.5, 6, 5]); limb(skinD, null, [e, [lerp(e[0], grip[0] + 4, .5), lerp(e[1], grip[1], .5)], [grip[0] + 4, grip[1] - 1]], [3.6, 3.4, 3]); }
  // rolled blanket and tin on the carrier
  rod(bikeD, 2, -96, -72, -34, -74); rod(bikeD, 1.8, -90, -72, -57, -34);
  cel('M-92 -84C-92 -96 -60 -97 -56 -85C-56 -73 -90 -72 -92 -84Z', '#a9563f', ['#833f33', 'M-92 -82C-80 -78 -66 -78 -56 -82V-70H-92Z']); ink(1.5, -82, -93, -79, -84, -82, -75); ink(1.5, -67, -93, -64, -84, -67, -75); dot('#e0b26a', -58, -84, 2.4, 5);
  for (const [x, a, b] of [[-57, 3.35, 5.95], [57, 3.75, 6.3]]) { g.lineCap = 'round'; g.strokeStyle = C(INK); g.lineWidth = 5.4; g.beginPath(); g.arc(x, -34, 37, a, b); g.stroke(); g.strokeStyle = C(bike); g.lineWidth = 2.8; g.stroke(); }
  rod(bike, 3, -57, -34, ...BB); rod(bike, 2.6, -57, -34, -23, -80); rod(bike, 3.6, ...BB, -25, -90); rod(bike, 3.8, ...BB, 38, -72); rod(bike, 3.6, -21, -78, 36, -86); rod(bike, 4.2, 35, -92, 41, -66); rod(bike, 3.4, 41, -66, 48, -46, 57, -34); rod(steel, 2.2, 35, -92, 34, -104); rod(steel, 2.4, 41, -106, 34, -107, 20, -99); rod('#6d4a34', 3.6, 29, -102.6, 19, -98.6);
  cel('M-42 -95Q-30 -101 -8 -95Q-6 -91 -16 -90Q-30 -87 -40 -89Z', '#7a4a32'); cel('M-62 -41Q-34 -45 -8 -42Q5 -40 5 -31Q4 -21 -8 -20Q-34 -23 -62 -27Q-66 -34 -62 -41Z', bike, [bikeD, 'M-66 -31Q-30 -30 6 -29V-16H-66Z']); dot(INK, ...BB, 6); dot('#c9a35c', ...BB, 4);
  cel('M46 -88Q56 -91 58 -84Q58 -77 46 -79Z', steel); if (i === 5 || i === 1) dot('#fff0b8', 57.5, -84, 2, 4.4);
  const pn = foot(crank); rod('#b9b7ab', 2.6, ...BB, ...pn); leg(crank, true);
  // satchel strap side bag, then the shirt or raincoat
  const [hx, hy] = hip, [sx, sy] = sh, hem = fl * 3, B = 10 + air * 13;
  if (rain) { cel(`M${sx + 8} ${sy - 5}C${sx + 20} ${sy + 12} ${hx + 33} ${hy - 22} ${hx + 33} ${hy + 4}Q${hx + 24} ${hy + 17} ${hx + 8} ${hy + 14}Q${hx - 12} ${hy + 24 + hem} ${hx - 26 - B} ${hy + 22 + hem - B * .4}C${hx - 18} ${hy - 6} ${hx - 14} ${hy - 32} ${sx - 13} ${sy}Q${sx - 4} ${sy - 9} ${sx + 8} ${sy - 5}Z`, '#e3b23a', ['#bd8429', `M${sx - 16} ${sy - 4}C${hx - 6} ${hy - 30} ${hx + 2} ${hy - 6} ${hx - 6} ${hy + 30}L${hx - 60} ${hy + 40}L${hx - 40} ${hy - 40}Z`]); ink(1.2, hx + 6, hy + 12, hx + 6, hy - 6, hx + 14, hy - 22); }
  else {
    cel(`M${sx + 7} ${sy - 5}C${sx + 18} ${sy + 11} ${hx + 27} ${hy - 24} ${hx + 25} ${hy - 1}Q${hx + 14} ${hy + 8} ${hx + 2} ${hy + 7}Q${hx - 10} ${hy + 13 + hem} ${hx - 15 - B * .7} ${hy + 9 + hem - B * .35}C${hx - 13 - B * .3} ${hy - 10} ${hx - 13} ${hy - 32} ${sx - 11} ${sy}Q${sx - 3} ${sy - 9} ${sx + 7} ${sy - 5}Z`, snow ? '#4d6076' : shirt, [snow ? '#37475b' : shirtD, `M${sx - 14} ${sy - 4}C${hx - 4} ${hy - 32} ${hx + 3} ${hy - 12} ${hx - 5} ${hy + 20}L${hx - 50} ${hy + 30}L${hx - 34} ${hy - 40}Z`]); ink(1.1, hx + 2, hy + 4, hx + 4, hy - 8, hx + 12, hy - 16); ink(1, sx + 4, sy + 14, sx + 8, sy + 24, sx + 6, sy + 32);
    rod('#8a6a45', 1.8, sx + 4, sy - 2, hx - 3, hy - 14); cel(`M${hx - 17} ${hy - 20}Q${hx - 6} ${hy - 24} ${hx + 4} ${hy - 18}L${hx + 3} ${hy + 3}Q${hx - 8} ${hy + 8} ${hx - 18} ${hy + 2}Z`, '#b08d5b', ['#8d6d44', `M${hx - 20} ${hy - 6}H${hx + 6}V${hy + 10}H${hx - 20}Z`]); ink(1.2, hx - 16, hy - 10, hx - 6, hy - 6, hx + 4, hy - 9);
  }
  const e = joint(sx, sy + 6, grip[0] - 3, grip[1], 30, 30, -1), wr = [grip[0] - 3, grip[1]], mid = [lerp(e[0], wr[0], .5), lerp(e[1], wr[1], .5)], sl = rain ? '#e3b23a' : snow ? '#4d6076' : shirt, sD = rain ? '#bd8429' : snow ? '#37475b' : shirtD;
  limb(skin, null, [e, mid, wr], [4.2, 4, 3.2]); limb(sl, sD, [[sx, sy + 5], e, rain || snow ? [lerp(e[0], wr[0], .8), lerp(e[1], wr[1], .8)] : [lerp(e[0], wr[0], .22), lerp(e[1], wr[1], .22)]], [8, 7.5, 6]); cel(`M${wr[0] - 4} ${wr[1] - 3}Q${wr[0] + 3} ${wr[1] - 6} ${wr[0] + 6} ${wr[1] - 1}Q${wr[0] + 5} ${wr[1] + 4} ${wr[0] - 2} ${wr[1] + 3}Z`, skin);
  head(hd[0], hd[1], sx, sy, rain, snow, air, fl, f2, t);
}
function head(x, y, sx, sy, rain, snow, air, fl, f2, t) {
  limb('#a66a4b', null, [[sx + 1, sy + 1], [(sx + x) / 2, (sy + y) / 2 + 6], [x - 2, y + 9]], [5, 4.6, 4.6]); g.save(); g.translate(x, y);
  const h = air * 9, hair = '#2f2726', hi = '#544642';
  if (snow) { cel(`M-13 14C-26 ${15 + fl * 3} ${-38 - h} ${11 + f2 * 5} ${-50 - h * 1.7} ${20 + fl * 9}L${-46 - h * 1.7} ${30 + fl * 9}C${-34 - h} ${22 + f2 * 5} -24 ${26 + fl * 2} -9 23Z`, '#b8432f', ['#8d2f27', `M-60 ${26 + fl * 6}L-9 19V34H-70Z`]); }
  if (!rain) cel(`M-6 -17C-16 -17 -20 -8 ${-22 - h * .5} ${-4 + fl}L${-18 - h * .3} ${-1 + fl}L${-25 - h} ${6 + f2 * 2}L${-17 - h * .4} ${6 + fl}L${-20 - h * .7} ${14 + f2 * 2}C-14 13 -8 14 -4 11L4 -12Z`, hair);
  cel('M-7 -12C4 -18 14 -13 14 -3C14 0 17 3 17 4.6C17 6 14.6 6.2 14.4 7C14.6 9 14 10 13.6 11C12 16 5 17 1 14.6C-5 12 -9 4 -7 -12Z', '#d79d76', ['#b87a58', 'M-10 -14C-3 -10 -3 4 2 10C5 13 9 14 13 14L10 20H-10Z']);
  dot('#cf7a5a', 7, 7, 3.2, 2); const blink = !still.matches && t % 4.6 < .13; if (blink) ink(1.5, 7.6, 2, 10, 3.2, 12.4, 2); else { dot(INK, 10, 1.6, 1.9, 3.3); dot('#fffaf0', 10.7, .2, .75, .95); ink(1.5, 7, -1.6, 9.6, -3.4, 13, -1.8); } ink(1.3, 7.2, -6.4, 10, -7.8, 13, -6.4); ink(1.2, 9.4, 11, 11.2, 12.2, 13.2, 10.8);
  if (rain) { cel('M-9 17C-22 12 -23 -14 -8 -22C2 -27 13 -22 16 -12C11 -14 6 -13 3 -9C-1 -3 -1 8 1 16C-1 19 -6 19 -9 17Z', '#e3b23a', ['#bd8429', 'M-24 -4C-14 -2 -8 6 -4 20H-24Z']); cel('M3 -9C7 -14 12 -13 15 -10C12 -8 9 -5 6 -6C5 -3 4 -2 2 -1Z', hair); }
  else { cel('M-4 3C-7 -1 -9 1 -8 4.6C-7 8 -4 8 -3 6Z', '#cf9068'); cel(`M-7 -3C-12 -4 -16 -9 -13 -14C-12 -20 -4 -24 3 -22C12 -23 18 -15 17 -7L14 -9L14.4 -3.6L10.6 -9L9.6 -4L5.4 -9.4L3 -2.6L0 -7.6C-1 -4 -2 -1 -3 2L-6 -1Z`, hair, [hi, 'M-6 -18Q3 -22 11 -16Q3 -18 -6 -14Z']); for (let k = 0; k < 3; k++) { g.strokeStyle = C(hair); g.lineWidth = 2.4; g.beginPath(); g.moveTo(-6 + k * 5, -20.5); g.quadraticCurveTo(-11 + k * 5 - h * .3, -26 + fl, -15 + k * 5 - h * .8, -23.5 + f2 * 2); g.stroke(); } }
  if (snow) cel('M-10 11C-4 17 6 18 13 12L14 19C6 25 -6 24 -13 18Z', '#b8432f', ['#8d2f27', 'M-14 17Q0 22 14 16V28H-14Z']);
  g.restore();
}
function heron(x, y, k, t, flying, wind) { // a grey heron, common on every one of these trails
  g.save(); g.translate(x, y); g.scale(k, k); const G = '#93a0aa', GD = '#6d7a87', D = '#3d4654', Wt = '#f3efe3', keep = LW; LW = 1.7 / k * .8;
  if (flying) {
    const p = still.matches ? .6 : Math.sin(t * 3.1), q = still.matches ? .3 : Math.sin(t * 3.1 - .7), wy = -58 * p - 8, ty = -78 * q - 4; g.rotate(-.05 + p * .025);
    const wing = (o, c, d) => cel(`M${10 + o} -6C${2 + o} ${wy * .55 - 14} ${-16 + o} ${wy - 12} ${-38 + o} ${ty - 6}L${-60 + o} ${ty + 4}L${-54 + o} ${ty + 9}L${-64 + o} ${ty + 15}L${-55 + o} ${ty + 18}L${-62 + o} ${ty + 26}C${-46 + o} ${wy * .6 + 14} ${-34 + o} 8 ${-22 + o} 6Z`, c, [d, `M${-20 + o} ${wy - 4}L${-80 + o} ${ty - 20}V${ty + 60}L${-32 + o} ${wy * .5 + 14}Z`]);
    wing(12, GD, D); rod('#8c7a5a', 1.8, -34, 3, -84, 9 + p * 2); rod('#8c7a5a', 1.8, -34, 5, -80, 13 + p * 2); cel('M32 -5C22 -13 0 -12 -18 -6C-32 -3 -44 0 -50 5C-34 10 -8 12 12 8C26 6 34 2 32 -5Z', G, [Wt, 'M36 2C10 10 -20 8 -40 6L-30 20H40Z']);
    cel('M22 -8C34 -16 30 -26 42 -27C50 -28 56 -24 56 -20C52 -14 44 -16 42 -10C41 -2 32 6 22 4Z', Wt); cel('M54 -24L88 -19L54 -17Z', '#d9a04a'); cel('M40 -27C46 -31 54 -28 56 -24C48 -25 42 -24 30 -19C32 -24 36 -26 40 -27Z', D); dot('#f0c33c', 52, -22, 1.9); dot(INK, 52.3, -22, .9); wing(0, G, D);
  } else {
    const n = still.matches ? 0 : Math.sin(t * .7) * 2, f = still.matches ? 0 : Math.sin(t * 1.9) * wind * 2; rod('#8c7a5a', 2, -4, -44, -6, -22, -3, 0); rod('#8c7a5a', 2, 4, -44, 5, -22, 8, 0); ink(1.6, -3, 0, 6, 0); ink(1.6, 8, 0, 17, 0);
    cel('M18 -72C10 -86 -8 -82 -22 -68C-34 -56 -44 -44 -46 -36C-28 -34 0 -38 12 -48C22 -56 24 -64 18 -72Z', G, [GD, 'M-50 -30C-34 -44 -10 -50 14 -50V-28H-50Z']); cel('M-20 -58C-34 -50 -46 -38 -50 -30L-36 -34C-26 -38 -18 -46 -14 -54Z', D);
    cel(`M8 -70C16 -86 4 -100 ${8 + n * .4} -118C${10 + n} -130 ${22 + n} -134 ${29 + n} -128C${31 + n} -122 ${22 + n} -120 ${19 + n * .8} -114C14 -102 28 -88 22 -66C18 -56 8 -58 8 -70Z`, Wt); cel(`M${27 + n} -130L${62 + n} -123L${28 + n} -121Z`, '#d9a04a'); cel(`M${10 + n} -126C${16 + n} -135 ${27 + n} -134 ${30 + n} -128C${22 + n} -130 ${14 + n} -126 ${-8 + n + f} ${-116 + f}C${0 + n} -122 ${6 + n} -122 ${10 + n} -126Z`, D); dot('#f0c33c', 25 + n, -127, 1.9); dot(INK, 25.4 + n, -127, .9); ink(1, 14, -96, 17, -86, 15, -74); ink(1, 18, -90, 20, -80, 19, -70);
  }
  LW = keep; g.restore();
}

// ---------- weather in front of the rider ----------
function weather(i, a, dt) {
  const t = still.matches ? 1 : T, wrap = (k, sp, par, w = vw + 120) => ((hash(k) * w - R * par + sp) % w + w) % w - 60; g.save(); g.globalAlpha = a;
  if (i === 0) for (let k = 0; k < 20; k++) { const x = wrap(k, t * (14 + hash(k + 4) * 14), .8), y = base - 30 - hash(k + 60) * 300 + Math.sin(t * .8 + k) * 16; g.fillStyle = 'rgba(255,253,240,.9)'; g.beginPath(); g.arc(x, y, 1 + hash(k + 2) * 1.2, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,253,240,.45)'; g.lineWidth = .7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1.5, y + 5); g.stroke(); }
  if (i === 1) { mist(g, .5, 40, 4); for (let k = 0; k < 16; k++) { const x = wrap(k + 20, Math.sin(t * .4 + k) * 20, .7), y = base - 40 - hash(k + 6) * 340 + Math.sin(t * .5 + k * 2) * 12; g.fillStyle = `rgba(255,252,222,${.35 + .35 * Math.sin(t + k)})`; g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.fill(); } }
  if (i === 2) { for (const [n, sp, l, w, o] of [[90, 760, 24, .8, .3], [60, 980, 42, 1.3, .42]]) { g.strokeStyle = `rgba(226,238,240,${o})`; g.lineWidth = w; g.beginPath(); for (let k = 0; k < n * clamp(vw / 1100, .5, 1.2); k++) { const y = (hash(k + n) * (vh + 80) + t * sp * (.85 + hash(k) * .3)) % (vh + 80) - 40, x = wrap(k + n * 3, -y * .2, .5); g.moveTo(x, y); g.lineTo(x - l * .2, y + l); } g.stroke(); } g.strokeStyle = 'rgba(232,242,242,.6)'; g.lineWidth = 1; for (let k = 0; k < 34; k++) { const c = t * 1.7 + hash(k) * 9, p = c % 1, x = wrap(k + 500 + Math.floor(c) * 7, 0, 1), y = base + land(x + R - rx) + 5 + hash(k + Math.floor(c)) * 24; g.globalAlpha = a * (1 - p) * .8; g.beginPath(); g.ellipse(x, y, 2 + p * 9, .7 + p * 2.4, 0, 0, TAU); g.stroke(); if (p < .3) { g.beginPath(); g.moveTo(x - 2, y - 2); g.lineTo(x - 5, y - 7 - p * 12); g.moveTo(x + 2, y - 2); g.lineTo(x + 5, y - 6 - p * 14); g.stroke(); } } }
  if (i === 3) { for (let k = 0; k < 30; k++) { const v = 150 + hash(k + 1) * 190, x = wrap(k + 80, t * v, 1.1), y = base - 14 - hash(k + 9) ** 1.6 * 330 + Math.sin(t * 2.2 + k) * 20; g.save(); g.translate(x, y); g.rotate(t * (2 + hash(k) * 3) + k); g.fillStyle = ['#b98a3a', '#e6c877', '#8a7a3a'][k % 3]; g.beginPath(); g.ellipse(0, 0, 4 + hash(k) * 2.4, 1.5, 0, 0, TAU); g.fill(); g.restore(); } g.strokeStyle = 'rgba(255,248,222,.5)'; g.lineWidth = 1.1; for (let k = 0; k < 5; k++) { const x = wrap(k + 300, t * 330, 1, vw + 700) - 200, y = base - 90 - k * 62; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 70, y - 14, x + 130, y + 12, x + 200, y - 2); g.stroke(); } }
  if (i === 4) for (let k = 0; k < 120 * clamp(vw / 1100, .5, 1.2); k++) { const z = hash(k + 3), y = (hash(k + 11) * (vh + 30) + t * (24 + z * 48)) % (vh + 30) - 15, x = wrap(k + 700, -t * (10 + z * 22) + Math.sin(t * .9 + k) * 12, .5 + z * .7); g.fillStyle = `rgba(255,253,248,${.55 + z * .45})`; g.beginPath(); g.arc(x, y, .9 + z * z * 3, 0, TAU); g.fill(); }
  if (i === 5) for (let k = 0; k < 26; k++) { const x = wrap(k + 900, Math.sin(t * .5 + k) * 34, .9), y = base + 60 - hash(k + 6) * 210 + Math.sin(t * .8 + k * 2) * 16, b = Math.max(0, Math.sin(t * 1.4 + k * 1.9)); soft(g, x, y, 13, 13, '244,226,120', .5 * b * a); g.fillStyle = `rgba(255,250,196,${b})`; g.beginPath(); g.arc(x, y, 1.6, 0, TAU); g.fill(); }
  g.restore();
}

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016), calm = still.matches; last = now; const u0 = scrollU(); let to = (calm ? STOP[sceneAt(u0)] : u0) * SPEED; const prev = R; R = calm ? to : R + (to - R) * (1 - Math.exp(-dt * 6)); if (Math.abs(to - R) < .05) R = to; const dR = R - prev, v = dR / dt;
  if (calm && !dirty && dR === 0) return; dirty = false; T += calm ? 0 : dt; V = calm ? 0 : V + (v - V) * (1 - Math.exp(-dt * 9)); if (!calm) { if (v > 14) dir = 1; else if (v < -14) dir = -1; face += (dir - face) * (1 - Math.exp(-dt * 11)); wheel += Math.abs(dR) / 23; crank += Math.min(Math.abs(dR) / 50, .3); }
  const u = R / SPEED, cur = sceneAt(u); let a = 0; while (a < 5 && u >= TE(a)) a++; const over = a < 5 && u > TS(a + 1) && u < TE(a), p = over ? (u - TS(a + 1)) / (TE(a) - TS(a + 1)) : 0; for (const k of [cur, cur + 1, cur - 1]) SC[k] && load(k);
  g = ctx; g.setTransform(s * dpr, 0, 0, s * dpr, 0, 0); paint(g, a, u);
  if (over) { // the next weather rolls in from ahead
    octx.setTransform(s * dpr, 0, 0, s * dpr, 0, 0); octx.globalCompositeOperation = 'source-over'; paint(octx, a + 1, u); const sw = Math.max(520, vw * .7), e = lerp(vw + 10, -sw - 10, p), q = octx.createLinearGradient(e, 0, e + sw, 0); for (let k = 0; k <= 6; k++) q.addColorStop(k / 6, `rgba(0,0,0,${smooth(k / 6)})`); octx.globalCompositeOperation = 'destination-in'; octx.fillStyle = q; octx.fillRect(0, 0, vw, vh); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(off, 0, 0); g.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
  }
  const S = SC[cur], b0 = SC[a].amb, b1 = over ? SC[a + 1].amb : b0, m = smooth(p * 1.25 - .1); AMB = over ? (m < .5 ? b0 && [b0[0], b0[1] * (1 - m * 2)] : b1 && [b1[0], b1[1] * (m * 2 - 1)]) : b0; const wind = lerp(SC[a].wind, over ? SC[a + 1].wind : SC[a].wind, m); gust = calm ? 0 : Math.max(0, Math.sin(T * .7)) * wind;
  tufts(g, S, cur, 1, -9, .4, 74, 5);
  // heron: flies beside the rider, settles at the lake
  const t0 = land(R - 39) + base, t1 = land(R + 39) + base, ry = (t0 + t1) / 2 + 13, ang = Math.atan2(t1 - t0, 78), down = smooth((u - 1062) / 30), small = vw < 620, fx = rx + (small ? 70 : 215) + (calm ? 0 : Math.sin(T * .31) * 46), low = Math.max(1 - smooth(Math.max(360 - u, u - 560) / 50), small ? smooth((u - 800) / 50) : 0), fy = base - lerp(small ? 215 : 262, small ? 126 : 128, low) + (calm ? 0 : Math.sin(T * .9) * 11) - lift, gx = rx + (small ? 112 : 190); lift += ((rung > 0 ? 60 : 0) - lift) * .05;
  g.fillStyle = 'rgba(20,24,34,.26)'; g.beginPath(); g.ellipse(rx, ry + .5, 60, 4, ang, 0, TAU); g.fill();
  if (down > .985 || calm && cur === 5) { const y = land(R - rx + gx) + base + 4; g.beginPath(); g.ellipse(gx, y, 17, 2.4, 0, 0, TAU); g.fill(); heron(gx, y, .58, T, false, wind); } else heron(lerp(fx, gx, down), lerp(fy, base - 46, down), small ? .56 : .7, T, true, wind);
  if (cur === 5 || over && a === 4) { const o = (over ? m : 1) * .5; g.save(); g.translate(rx, ry); g.scale(face < 0 ? -1 : 1, 1); soft(g, 120, -30, 130, 40, '255,226,150', o * .7); soft(g, 39, -57, 22, 22, '255,236,170', o * 1.6); g.restore(); }
  if (!calm && cur === 2 && Math.abs(V) > 60 && drops.length < 50) drops.push({ x: R - 40 * dir, y: 4, vx: -dir * (30 + Math.random() * 60), vy: 50 + Math.random() * 70, l: 1 }); for (let k = drops.length - 1; k >= 0; k--) { const d = drops[k]; d.x += d.vx * dt; d.y += d.vy * dt; d.vy -= 260 * dt; d.l -= dt * 1.8; if (d.l <= 0) { drops.splice(k, 1); continue; } g.fillStyle = `rgba(226,236,236,${d.l * .8})`; g.beginPath(); g.arc(d.x - R + rx, ry - d.y, 1.4, 0, TAU); g.fill(); }
  g.save(); g.translate(rx, ry); g.rotate(ang); g.scale((Math.abs(face) < .1 ? .1 * dir : face) * .69, .69); rider(cur, wind); g.restore();
  if (rung > 0) { rung -= dt; g.strokeStyle = `rgba(255,252,236,${clamp(rung, 0, .9)})`; g.lineWidth = 1.8; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(rx + 24 * face, ry - 78, 9 + k * 6 + (1 - rung) * 12, -2.2, -.95); g.stroke(); } dirty = true; }
  tufts(g, S, cur, 1, 46, .55, 58, 40); tufts(g, S, cur, 1.25, 158, 1.25, 96, 90);
  if (over) { weather(a, 1 - m, dt); weather(a + 1, m, dt); } else weather(a, 1, dt);
  words(u0, u, cur);
}

// ---------- words ----------
let shown = -1; const links = [...document.querySelectorAll('header nav a')], at = (q, [a, b]) => clamp(1 - Math.max(a - q, q - b) / 26, 0, 1);
function words(u0, u, cur) {
  pages.forEach((el, i) => { const w = el.firstElementChild, o = still.matches ? +(cur === i) : Math.min(at(u0, HOLD[i]), at(u, HOLD[i])); w.style.opacity = o; w.style.visibility = o > .01 ? 'visible' : 'hidden'; });
  if (cur !== shown) { shown = cur; document.body.dataset.ink = SC[cur].ink; $('#place').textContent = SC[cur].name; $('#sky').textContent = SC[cur].sky; const key = ['', 'about', 'work', 'about', 'rides', 'contact'][cur]; links.forEach(a => a.hash === '#' + key ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
}

// ---------- riding by link, bell ----------
let trip = 0; for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, () => { trip = 0; }, { passive: true });
function go(i, quick) { const from = scrollY, to = i === 5 ? document.documentElement.scrollHeight - innerHeight : STOP[i] * unit; if (still.matches || quick) return scrollTo(0, to); const id = trip = Math.random(), d = clamp(Math.abs(to - from) / unit * 6, 1100, 4800), t0 = performance.now(), step = n => { if (trip !== id) return; const t = clamp((n - t0) / d, 0, 1); scrollTo({ top: lerp(from, to, t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2), behavior: 'instant' }); if (t < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (a) { e.preventDefault(); history.replaceState(null, '', a.hash === '#home' ? location.pathname + location.search : a.hash); go(+a.dataset.go); } });
let ac; function ring() { rung = 1; dirty = true; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const t0 = ac.currentTime + .01; for (let k = 0; k < 2; k++) for (let j = 0; j < 8; j++) { const t = t0 + k * .4 + j * .034; for (const [f, v] of [[1980, .045], [2510, .03], [4980, .01]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f * (j % 2 ? 1.01 : 1); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0001, t + (j === 7 ? .8 : .12)); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + .85); } } } catch { /* silent is fine */ } }
$('#bell').addEventListener('click', ring); addEventListener('keydown', e => { if (e.key.toLowerCase() === 'b' && !e.metaKey && !e.ctrlKey && !e.altKey) ring(); });
const reel = $('.reel'); $('#prev').addEventListener('click', () => reel.scrollBy({ left: -reel.clientWidth * .8, behavior: still.matches ? 'auto' : 'smooth' })); $('#next').addEventListener('click', () => reel.scrollBy({ left: reel.clientWidth * .8, behavior: still.matches ? 'auto' : 'smooth' }));

addEventListener('resize', size); still.addEventListener?.('change', () => { dirty = true; }); size();
const start = { '#about': 1, '#work': 2, '#services': 3, '#rides': 4, '#contact': 5 }[location.hash], jump = () => { if (start) go(start, true); R = scrollU() * SPEED; dir = face = 1; }; jump(); if (start) addEventListener('load', () => setTimeout(jump, 0), { once: true });
const loop = n => { frame(n); requestAnimationFrame(loop); }; frame(performance.now()); requestAnimationFrame(loop);
load(sceneAt(scrollU())).then(async () => { document.body.classList.add('ready'); const c = sceneAt(scrollU()); for (let i = 0; i < 6; i++) await load((c + i) % 6); });
}
