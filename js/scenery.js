// Scenery: every plant, building, animal and mountain is drawn once here,
// baked to an offscreen canvas, then placed in the world by ride.js.
// Units: 1 = 1px on an 800px-tall screen. y is negative upwards from the ground.
'use strict';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
function rng(seed) {
  let a = seed * 7919 + 13;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgb = (c, a = 1) => a === 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mixA = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mix = (a, b, t) => rgb(mixA(hex(a), hex(b), t));

// ---------- drawing helpers ----------
function shape(c, fill, pts) { c.fillStyle = fill; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); }
function path(c, fill, d) { c.fillStyle = fill; c.fill(new Path2D(d)); }
function ell(c, fill, x, y, rx, ry = rx, rot = 0) { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill(); }
function rect(c, fill, x, y, w, h, r = 0) { c.fillStyle = fill; c.beginPath(); r ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); }
function line(c, col, w, ...p) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
function curve(c, col, w, x0, y0, cx, cy, x1, y1) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.stroke(); }
// tapered curve: trunk, limb, tail
function taper(c, fill, x0, y0, cx, cy, x1, y1, w0, w1) {
  const L = [], R = [], n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = 1 - t, x = a * a * x0 + 2 * a * t * cx + t * t * x1, y = a * a * y0 + 2 * a * t * cy + t * t * y1;
    let dx = 2 * a * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * a * (cy - y0) + 2 * t * (y1 - cy); const m = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, t) / 2;
    L.push([x - dy / m * w, y + dx / m * w]); R.unshift([x + dy / m * w, y - dx / m * w]);
  }
  shape(c, fill, L.concat(R));
}
function blob(c, fill, x, y, rx, ry, r, wob = .16, n = 9) {
  const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, k = 1 - wob + r() * wob * 2; p.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); }
  c.fillStyle = fill; c.beginPath();
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? c.quadraticCurveTo(a[0], a[1], m[0], m[1]) : (() => { const z = p[n - 1]; c.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); c.quadraticCurveTo(a[0], a[1], m[0], m[1]); })(); }
  c.closePath(); c.fill();
}
// gouache foliage: shadow mass, body, lit crowns toward upper right, leaf dabs
function foliage(c, x, y, rx, ry, cols, r, n = 16, leaf = 5) {
  const spots = []; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()); spots.push([x + Math.cos(a) * d * rx * .74, y + Math.sin(a) * d * ry * .66, .27 + r() * .16]); }
  spots.sort((a, b) => a[1] - b[1]);
  for (const s of spots) blob(c, cols[0], s[0] - rx * .03, s[1] + ry * .1, rx * s[2], ry * s[2] * 1.05, r);
  for (const s of spots) blob(c, cols[1], s[0] + rx * .03, s[1] - ry * .03, rx * s[2] * .84, ry * s[2] * .8, r);
  for (const s of spots) if (s[0] > x - rx * .5 || r() < .3) blob(c, cols[2], s[0] + rx * .09, s[1] - ry * .12, rx * s[2] * .48, ry * s[2] * .42, r);
  for (let i = 0; i < n * 7; i++) { const a = r() * TAU, d = .55 + r() * .5; ell(c, cols[r() < .4 ? 0 : r() < .6 ? 1 : 2], x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry * .95, leaf * (.6 + r() * .7), leaf * .45, r() * 3); }
}
function frond(c, x, y, ang, len, cols, droop = .5, dens = 24) {
  const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len + len * droop, mx = x + Math.cos(ang) * len * .6, my = y + Math.sin(ang) * len * .75 - len * .1;
  for (let i = 2; i <= dens; i++) {
    const t = i / dens, a = 1 - t, px = a * a * x + 2 * a * t * mx + t * t * ex, py = a * a * y + 2 * a * t * my + t * t * ey, l = len * .3 * Math.sin(Math.PI * (.12 + t * .84)) + 4, s = Math.sign(Math.cos(ang)) || 1;
    curve(c, cols[0], 2.4, px, py, px + s * l * .35, py + l * .35, px + s * l * .45, py + l * .95);
    curve(c, cols[1], 2, px, py, px + s * l * .5, py - l * .05, px + s * l * .85, py + l * .4);
  }
  c.strokeStyle = cols[2]; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, ex, ey); c.stroke();
}
// paper grain, clipped to whatever is already painted
function grain(c, w, h, n, r) {
  c.save(); c.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < n; i++) { c.fillStyle = r() < .5 ? 'rgba(0,10,20,.075)' : 'rgba(255,245,215,.085)'; const s = .8 + r() * 2.1; c.fillRect(r() * w, r() * h, s * (1 + r() * 2), s); }
  c.restore();
}

// ---------- sprite baking ----------
let BAKE = 2;
const cache = new Map();
function bake(key, w, h, ax, ay, draw, opt = {}) {
  if (cache.has(key)) return cache.get(key);
  const k = opt.res ? Math.min(BAKE, opt.res) : BAKE, cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d'), r = rng(opt.seed || key.length * 31 + key.charCodeAt(0));
  c.scale(k, k); c.save(); c.translate(ax, ay); draw(c, r); c.restore();
  grain(c, w, h, w * h / (opt.res ? 260 : 70), r);
  if (opt.tint) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = opt.tint; c.fillRect(0, 0, w, h); }
  const s = { cv, w, h, ax, ay }; cache.set(key, s); return s;
}
function put(c, s, x, y, k = 1, flip = 1) {
  if (flip === 1) c.drawImage(s.cv, x - s.ax * k, y - s.ay * k, s.w * k, s.h * k);
  else { c.save(); c.translate(x, y); c.scale(-k, k); c.drawImage(s.cv, -s.ax, -s.ay, s.w, s.h); c.restore(); }
}

// ---------- plants ----------
const G = { dawn: ['#0f4d43', '#1f7157', '#7aa85a'], forest: ['#0a3a2f', '#176045', '#5f9e4c'], day: ['#1c6b45', '#3b9150', '#a4c653'], neem: ['#2a6a3b', '#58963f', '#b9cc58'] };
const D = {};
D.palm = (c, r, col = G.dawn, H = 330) => {
  const top = 34 + r() * 22;
  taper(c, '#5b4038', 0, 4, -14, -H * .5, top, -H, 21, 10); taper(c, '#a5785a', 4, 4, -9, -H * .5, top + 2.5, -H, 8, 4);
  for (let i = 1; i < 26; i++) { const t = i / 26, a = 1 - t, x = 2 * a * t * -14 + t * t * top, y = a * a * 4 + 2 * a * t * -H * .5 - t * t * H; curve(c, 'rgba(40,20,20,.4)', 1.3, x - 8 + t * 3, y, x, y + 3.5, x + 8 - t * 3, y - 1); }
  const a = [[-2.95, .62], [-.15, .66], [-2.62, .42], [-.52, .42], [-2.2, .3], [-.95, .3], [-1.75, .2], [-1.35, .22], [2.75, .5], [.4, .5]];
  for (const [g, d] of a) frond(c, top, -H, g + (r() - .5) * .16, 116 + r() * 26, [col[0], r() < .45 ? col[2] : col[1], col[1]], d);
  for (let i = 0; i < 6; i++) ell(c, i % 2 ? '#c98a2e' : '#8f9a3c', top - 13 + i * 5.4, -H + 11 + (i % 3) * 4, 6.4, 7.6);
};
D.areca = (c, r) => { for (const [x, H, l] of [[-34, 300, -8], [0, 360, 10], [36, 270, 16]]) { taper(c, '#7d8468', x, 3, x, -H * .5, x + l, -H, 9, 6); taper(c, '#c3c49a', x + 2, 3, x + 2, -H * .5, x + l + 1, -H, 3, 2); taper(c, '#4d8b4a', x + l, -H + 4, x + l, -H - 14, x + l + 1, -H - 30, 9, 6); for (const g of [-2.8, -.35, -2.25, -.9, -1.6]) frond(c, x + l, -H - 28, g, 70 + r() * 14, [G.dawn[0], G.dawn[1], G.dawn[2]], .42, 16); } };
D.banana = (c, r, col = G.dawn) => {
  taper(c, '#6f8f4a', 0, 3, 3, -50, 4, -96, 20, 13); taper(c, '#b6c06a', 5, 3, 7, -50, 7, -96, 6, 4);
  for (const [a, l] of [[-2.75, 120], [-.4, 124], [-2.3, 132], [-.85, 136], [-1.85, 128], [-1.3, 134]]) {
    c.save(); c.translate(4, -94); c.rotate(a); const L = l;
    path(c, col[1], `M0 0C${L * .2} -34 ${L * .75} -36 ${L} 14C${L * .7} 34 ${L * .25} 30 0 0Z`); path(c, a > -1.57 ? col[2] : col[0], `M0 0Q${L * .5} -8 ${L} 14C${L * .7} 34 ${L * .25} 30 0 0Z`);
    for (let i = 1; i < 7; i++) line(c, 'rgba(8,45,35,.35)', 1, L * i / 8, -3, L * i / 8 + 11, 17);
    c.restore();
  }
};
D.teak = (c, r, col = G.forest) => {
  taper(c, '#3c2e2c', 0, 5, -10, -200, 6, -420, 40, 20); taper(c, '#7d5a48', 9, 5, 1, -200, 11, -420, 12, 6);
  path(c, '#3c2e2c', 'M-20 5Q-30 -4 -46 6L46 6Q30 -6 20 -34L-18 -30Z');
  for (const [y, x, l] of [[-300, -92, 12], [-335, 104, 11], [-375, -60, 9]]) taper(c, '#3c2e2c', 0, y + 30, x * .4, y, x, y - 50, l, 4);
  for (let i = 0; i < 22; i++) line(c, i % 2 ? 'rgba(20,12,16,.4)' : 'rgba(210,160,120,.22)', 1.4, -15 + r() * 28, -30 - r() * 330, -14 + r() * 28, -30 - r() * 330);
  foliage(c, -96, -372, 92, 66, col, r, 12); foliage(c, 104, -396, 96, 70, col, r, 13); foliage(c, 4, -466, 128, 84, col, r, 20);
};
D.banyan = (c, r) => {
  const b = '#46342f', l = '#94694d';
  for (const [x0, x1, w] of [[-52, -20, 30], [-22, -8, 36], [12, 10, 40], [44, 24, 30]]) { taper(c, b, x0, 6, x1, -60, x1 * .8, -190, w * 1.5, w * .8); taper(c, l, x0 + w * .3, 6, x1 + w * .22, -60, x1 * .8 + 5, -185, w * .34, 4); }
  for (const [x, y, w] of [[-260, -262, 30], [-150, -330, 28], [150, -335, 28], [270, -258, 30], [20, -350, 30]]) { taper(c, b, 0, -150, x * .32, -238, x, y, w, 7); taper(c, l, 4, -156, x * .32, -246, x, y - 2, 6, 2); }
  for (const x of [-236, -204, -172, -118, -92, 98, 128, 176, 214, 250]) { const y = -232 - r() * 30, w = 2 + r() * 6; taper(c, b, x + r() * 10, 5, x - 6 + r() * 12, y / 2, x, y, w * 1.5, w); if (w > 4) taper(c, l, x + 6, 5, x + 2, y / 2, x + 1, y, 2, 1.4); }
  for (let i = 0; i < 30; i++) { const x = -270 + r() * 540; line(c, 'rgba(70,52,44,.85)', 1.4, x, -240, x + r() * 6 - 3, -90 - r() * 100); }
  const col = G.forest;
  foliage(c, -224, -292, 124, 74, col, r, 18); foliage(c, 232, -290, 128, 76, col, r, 18); foliage(c, -96, -360, 150, 88, col, r, 24); foliage(c, 112, -366, 152, 90, col, r, 24); foliage(c, 10, -408, 140, 74, col, r, 20);
};
D.bamboo = (c, r) => { for (let i = 0; i < 15; i++) { const x = -34 + i * 5, l = (i - 7) * 15 + r() * 14, H = 290 + r() * 120, g = i % 3 ? '#5c8d3d' : '#93ad4a'; taper(c, g, x, 4, x + l * .1, -H * .6, x + l, -H, 6.5, 2); for (let j = 1; j < 11; j++) { const t = j / 11, a = 1 - t; line(c, '#d3d487', 1.4, a * a * x + 2 * a * t * (x + l * .1) + t * t * (x + l) - 3, 2 * a * t * -H * .6 - t * t * H, a * a * x + 2 * a * t * (x + l * .1) + t * t * (x + l) + 3, 2 * a * t * -H * .6 - t * t * H); } for (let j = 0; j < 20; j++) { const t = .42 + r() * .6, y = -H * t, xx = x + l * t * t; ell(c, G.forest[r() < .55 ? 1 : 2], xx + (r() - .5) * 44, y + r() * 22, 13, 2.8, .5 + r() * 1.4); } } };
D.fern = (c, r, cols = ['#0c4a38', '#1b6d49', '#69a44c']) => { for (let i = 0; i < 9; i++) { const a = -2.85 + i * .32 + r() * .1, L = 62 + r() * 26, ex = Math.cos(a) * L, ey = Math.sin(a) * L * .9 + 16, col = cols[i % 3 ? 1 : 2]; for (let j = 2; j < 15; j++) { const t = j / 15, x = ex * t, y = 2 * (1 - t) * t * ey * 1.3 + t * t * ey, l = 15 * Math.sin(Math.PI * (t * .85 + .1)); ell(c, col, x - 3, y + l * .35, l * .62, 2.1, 1.1); ell(c, i % 2 ? cols[0] : col, x + 3, y - l * .2, l * .62, 2.1, -.5); } curve(c, cols[2], 1.4, 0, 0, ex / 2, ey * 1.3, ex, ey); } };
D.grass = (c, r, cols = ['#2b7a45', '#6da74b', '#b9c95c'], H = 30) => { for (let i = 0; i < 18; i++) { const x = (i - 9) * 2.6, l = (i - 9) * 2.2 + r() * 8 - 4, h = H * (.5 + r() * .6); taper(c, cols[i % 3], x, 3, x + l * .2, -h * .6, x + l, -h, 3.2, .6); } };
D.gulmohar = (c, r) => {
  const b = '#54393a', l = '#a5725a'; taper(c, b, 0, 5, -8, -90, 8, -176, 36, 20); taper(c, l, 9, 5, 2, -90, 14, -176, 9, 5); path(c, b, 'M-18 5Q-32 0 -44 6L40 6Q24 -2 17 -26Z');
  for (const [x, y] of [[-180, -262], [-90, -300], [40, -310], [120, -290], [198, -250]]) taper(c, b, 4, -160, x * .35, -238, x, y, 17, 4);
  const R = ['#a81f2b', '#e23b2a', '#ff8242'], g = ['#2d6c3c', '#558f41', '#9dbb4d'];
  foliage(c, -160, -254, 98, 34, g, r, 10, 4); foliage(c, 160, -252, 104, 34, g, r, 10, 4); foliage(c, -150, -282, 112, 44, R, r, 15, 5); foliage(c, 156, -284, 116, 46, R, r, 15, 5); foliage(c, 0, -318, 158, 56, R, r, 24, 5);
};
D.neem = (c, r) => { taper(c, '#4e3b35', 0, 5, 9, -90, -2, -190, 30, 16); taper(c, '#a07a5a', 8, 5, 15, -90, 3, -190, 8, 4); for (const x of [-90, 84, 10]) taper(c, '#4e3b35', 0, -160, x * .4, -220, x, -268, 12, 4); foliage(c, -76, -252, 86, 62, G.neem, r, 13); foliage(c, 80, -262, 90, 64, G.neem, r, 13); foliage(c, 2, -314, 112, 70, G.neem, r, 18); };
D.khejri = (c, r, col = ['#4d3a28', '#7c6a32', '#c9a444']) => { taper(c, '#4a2430', 0, 5, 18, -60, -4, -120, 22, 13); taper(c, '#b6573a', 6, 5, 24, -60, 1, -120, 6, 3); for (const [x, y] of [[-88, -178], [-36, -214], [50, -206], [92, -168]]) { taper(c, '#4a2430', -2, -108, x * .3, -158, x, y, 9, 2.5); } for (const [x, y, w] of [[-90, -184, 48], [-34, -220, 54], [52, -212, 52], [94, -172, 44]]) foliage(c, x, y, w, 21, col, r, 9, 3.4); };
D.thor = (c, r) => { for (let i = 0; i < 11; i++) { const x = (i - 5) * 9, l = (i - 5) * 6, H = 52 + r() * 56; taper(c, '#4d5a35', x * .5, 4, x, -H * .4, x + l, -H, 10, 7); taper(c, '#c9a24b', x * .5 + 3, 4, x + 3, -H * .4, x + l + 2, -H, 2.6, 2); } };

// ---------- rock and signs ----------
function boulder(c, x, y, rx, ry, r, cols) {
  c.save(); const p = new Path2D(), n = 10, pts = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, k = .9 + r() * .17; pts.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); }
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], z = pts[(i + n - 1) % n]; if (!i) p.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
  c.fillStyle = cols[1]; c.fill(p); c.clip(p);
  c.fillStyle = cols[2]; c.fill(p); ell(c, cols[1], x - rx * .17, y + ry * .24, rx * 1.04, ry * 1.06, -.12); ell(c, cols[0], x - rx * .42, y + ry * .72, rx * 1.02, ry * .78, -.16);
  const q = x - rx * .3 + r() * rx * .7, h = y - ry * .7 + r() * ry * .4; curve(c, 'rgba(50,25,30,.26)', 1.5, q, h, q + rx * .16, h + ry * .3, q + rx * .02, h + ry * .62); curve(c, 'rgba(50,25,30,.2)', 1.2, q + rx * .1, h + ry * .28, q + rx * .3, h + ry * .34, q + rx * .42, h + ry * .5);
  c.restore();
}
const HAMPI = ['#a85f45', '#d98f5c', '#f7cc8d'], SPITI = ['#101f3c', '#263f63', '#5d83a6'], PASS = ['#6d6277', '#a78f8c', '#f0c9a4'];
D.boulders = (c, r) => { const b = (x, y, a, d) => boulder(c, x, y, a, d, r, HAMPI); b(-118, -40, 72, 54); b(104, -46, 84, 60); b(-8, -58, 82, 70); b(176, -26, 44, 34); b(-52, -140, 58, 44); b(54, -138, 62, 42); b(6, -206, 52, 36); b(-176, -20, 40, 28); };
D.boulder = (c, r) => { boulder(c, -20, -34, 60, 44, r, HAMPI); boulder(c, 48, -20, 36, 28, r, HAMPI); };
D.rocks = (c, r, cols = SPITI) => { boulder(c, -44, -22, 46, 34, r, cols); boulder(c, 18, -36, 50, 48, r, cols); boulder(c, 72, -14, 32, 22, r, cols); };
D.cairn = (c, r, cols = PASS) => { let y = -8; for (const [w, h] of [[34, 12], [28, 11], [23, 10], [17, 9], [12, 8], [7, 6]]) { boulder(c, r() * 6 - 3, y, w, h, r, cols); y -= h * 1.62; } };
// Indian milestones: cap colour tells you who built the road
D.stone = (c, r, cap, deva, latin, km, dark) => {
  rect(c, '#5d5a52', -36, -4, 72, 9, 2); path(c, dark ? '#93a8bd' : '#fff9e6', 'M-30 0V-62A30 30 0 0 1 30 -62V0Z'); path(c, cap, 'M-30 -58V-62A30 30 0 0 1 30 -62V-58Z'); path(c, 'rgba(20,20,40,.18)', 'M-30 0V-62A30 30 0 0 1 -12 -90Q-20 -40 -18 0Z');
  c.fillStyle = '#17201f'; c.textAlign = 'center'; c.font = '19px "Yatra One"'; c.fillText(deva, 0, -40, 54); c.font = '600 11px Mukta'; c.fillText(latin, 0, -26, 54); c.font = '700 17px Mukta'; c.fillText(km, 0, -8);
};
D.pass = c => {
  rect(c, '#4c4a58', -112, -120, 9, 124); rect(c, '#4c4a58', 104, -120, 9, 124); rect(c, '#1d2430', -136, -196, 272, 122, 6); rect(c, '#ffd21f', -131, -191, 262, 112, 4);
  c.fillStyle = '#15202b'; c.textAlign = 'center'; c.font = '37px "Yatra One"'; c.fillText('कुंज़ुम ला', 0, -152); c.font = '700 25px Mukta'; c.fillText('KUNZUM LA', 0, -122); c.font = '600 19px Mukta'; c.fillText('4,551 m', 0, -96); path(c, 'rgba(255,255,255,.25)', 'M20 -191H80L30 -79H-30Z');
};

// ---------- people, animals, things ----------
D.house = (c, r) => {
  rect(c, '#e9d3a6', -120, -92, 240, 96); rect(c, '#c79a72', -120, -92, 74, 96); rect(c, '#8a3d31', -128, -12, 256, 16, 2);
  for (const x of [-112, -44, 24, 104]) { rect(c, '#5c3229', x, -90, 9, 80); rect(c, '#b3684b', x + 6, -90, 3, 80); }
  rect(c, '#26594f', -14, -74, 30, 64); rect(c, '#3f8b76', 2, -74, 14, 64); for (const x of [-86, 54]) { rect(c, '#26594f', x, -70, 34, 32); rect(c, '#f8cf6a', x + 4, -66, 11, 24); rect(c, '#f8cf6a', x + 19, -66, 11, 24); }
  path(c, '#a83e2b', 'M-158 -78L-96 -166H96L158 -78Q0 -66 -158 -78Z'); path(c, '#d9603a', 'M-60 -166H96L158 -78Q60 -70 -10 -72Z');
  for (let y = 0; y < 7; y++) for (let x = -14; x < 15; x++) { const yy = -160 + y * 12, hw = 96 + y * 8.6; const xx = x * 11 + (y % 2) * 5; if (Math.abs(xx) < hw - 5) curve(c, 'rgba(90,20,20,.38)', 1.4, xx - 5, yy, xx, yy + 6, xx + 5, yy); }
  path(c, '#7a2a24', 'M-104 -170H104L98 -160H-98Z'); shape(c, '#e9d3a6', [[-30, -122], [0, -160], [30, -122]]); shape(c, '#a83e2b', [[-42, -118], [0, -172], [42, -118], [32, -118], [0, -158], [-32, -118]]);
};
D.elephant = (c, r, small) => {
  const a = '#4c5058', b = '#6f747a', l = '#a5a59c';
  path(c, a, 'M-70 -60L-66 2H-40L-34 -50ZM26 -58L30 2H56L58 -60Z');
  path(c, b, 'M-104 -78C-108 -142 -62 -166 -14 -164C24 -162 40 -158 66 -152C92 -144 92 -84 70 -58C30 -40 -40 -40 -66 -48L-62 2H-94C-96 -30 -102 -50 -104 -78ZM8 -60L10 2H40L46 -66Z');
  path(c, a, 'M-98 -70C-60 -34 20 -36 62 -62C30 -44 -30 -40 -58 -46L-62 -20L-66 -46C-84 -52 -94 -60 -98 -70Z');
  path(c, l, 'M-70 -152C-40 -168 14 -164 44 -158C14 -156 -36 -156 -70 -152Z');
  path(c, b, 'M54 -150C58 -176 82 -186 98 -176C116 -176 130 -158 128 -134C132 -100 126 -66 132 -34C134 -20 148 -20 152 -28C158 -12 142 -2 128 -6C112 -10 112 -40 110 -76C106 -92 92 -92 78 -92C62 -100 52 -126 54 -150Z');
  path(c, l, 'M98 -174C114 -172 126 -156 124 -134C128 -100 122 -70 128 -40C116 -76 122 -110 112 -134C110 -152 106 -164 98 -174Z');
  for (let i = 0; i < 9; i++) curve(c, 'rgba(40,40,50,.35)', 1.2, 112, -90 + i * 8, 118, -87 + i * 8, 125, -91 + i * 8);
  path(c, a, 'M50 -152C68 -160 86 -148 84 -122C82 -98 70 -80 60 -84C46 -92 36 -136 50 -152Z'); path(c, '#7f7f80', 'M56 -146C68 -150 78 -140 77 -122C75 -104 68 -94 62 -96C52 -104 46 -134 56 -146Z');
  if (!small) path(c, '#fff2d2', 'M106 -98C116 -78 130 -70 146 -74C132 -80 122 -90 116 -102Z');
  ell(c, '#15171a', 104, -140, 3.4); curve(c, l, 1.2, 98, -147, 104, -150, 110, -145); curve(c, a, 4, -103, -110, -122, -80, -114, -44); ell(c, '#2a2c30', -113, -40, 4, 8);
  for (const x of [-90, -78, 14, 26]) ell(c, '#d8cdb8', x + 3, 0, 4, 2.6);
};
D.peacock = c => { path(c, '#1c6b4f', 'M-6 -34C-50 -30 -100 -12 -146 2C-96 6 -40 -6 2 -20Z'); path(c, '#5aa04a', 'M-10 -32C-50 -26 -100 -8 -146 2C-100 -4 -50 -12 -4 -24Z'); for (let i = 0; i < 9; i++) { const x = -34 - i * 12; ell(c, '#d9a92f', x, -20 + i * 2.2, 5, 3.4); ell(c, '#123e8a', x + 1, -20 + i * 2.2, 2.6, 2); } path(c, '#c2a06b', 'M-20 -40C-8 -50 10 -46 14 -34C8 -22 -10 -20 -22 -28Z'); path(c, '#1450a8', 'M4 -44C14 -52 16 -66 16 -78C20 -88 32 -86 32 -78C30 -62 32 -40 20 -26C8 -20 2 -30 4 -44Z'); path(c, '#2f86d8', 'M18 -78C22 -84 30 -84 30 -78C28 -62 28 -46 20 -34C24 -52 20 -64 18 -78Z'); shape(c, '#4b3b33', [[31, -80], [40, -77], [31, -75]]); ell(c, '#fff', 26, -80, 2.4); ell(c, '#111', 27, -80, 1.3); for (const x of [-4, 1, 6]) { line(c, '#1450a8', 1, 24, -86, 24 + x, -98); ell(c, '#1450a8', 24 + x, -99, 2); } line(c, '#5d4a3d', 2.4, 4, -24, 2, 2); line(c, '#5d4a3d', 2.4, 13, -24, 16, 2); };
D.cow = c => { path(c, '#d9c7ae', 'M-74 -30C-78 -56 -40 -62 -6 -60C0 -76 20 -78 26 -62C44 -56 50 -26 40 -4H-62C-74 -6 -76 -18 -74 -30Z'); path(c, '#fff6e2', 'M-60 -50C-36 -60 -14 -58 -2 -58C2 -72 18 -76 24 -62C40 -56 46 -34 40 -20C10 -34 -30 -40 -60 -50Z'); path(c, '#b89c80', 'M-66 -6C-40 -26 -10 -14 0 -2H-62ZM6 -2C16 -16 44 -12 58 -2Z'); path(c, '#fff6e2', 'M28 -62C30 -84 50 -92 62 -82C70 -74 78 -58 82 -52C82 -42 70 -42 62 -48C50 -52 38 -48 28 -62Z'); path(c, '#d9c7ae', 'M34 -80L14 -86Q16 -72 36 -72Z'); curve(c, '#d9412e', 4.5, 44, -90, 40, -106, 50, -114); curve(c, '#2f7fb8', 4.5, 54, -90, 58, -106, 68, -110); ell(c, '#1a1512', 56, -72, 2.6); ell(c, '#9b6f63', 77, -50, 6, 5); curve(c, '#f3b21c', 4, 30, -62, 42, -40, 56, -50); ell(c, '#c68a1a', 42, -42, 4, 5); curve(c, '#b89c80', 3.6, -73, -34, -92, -16, -80, -2); };
D.camel = (c, r, cloth = ['#0f6f78', '#ffc12e']) => {
  const a = '#7a3b2b', b = '#b76a3d', l = '#efb064';
  for (const [x, k, z] of [[-40, -8, -44], [34, 6, 36]]) { taper(c, a, x, -84, x + k, -46, z, 0, 13, 6); }
  for (const [x, k, z] of [[-54, 6, -58], [46, -4, 48]]) { taper(c, b, x, -90, x + k, -46, z, 0, 17, 7); ell(c, a, z + 3, 0, 8, 4); }
  path(c, b, 'M-72 -104C-70 -130 -40 -132 -28 -150C-16 -168 4 -168 14 -150C24 -132 50 -134 60 -118C66 -96 50 -78 28 -76C0 -70 -40 -72 -58 -80C-68 -84 -72 -92 -72 -104Z');
  taper(c, b, 48, -104, 104, -76, 100, -168, 32, 13); taper(c, l, 58, -112, 104, -94, 103, -166, 5, 4);
  path(c, b, 'M90 -174C96 -188 112 -188 120 -178C132 -176 140 -168 138 -162C132 -156 118 -158 108 -158C96 -156 88 -164 90 -174Z'); path(c, l, 'M100 -183C112 -186 118 -178 130 -174L112 -174Z'); shape(c, a, [[94, -180], [90, -192], [101, -184]]); ell(c, '#1a0f10', 112, -175, 2.2); line(c, '#c1183f', 2, 122, -176, 119, -160, 98, -166); line(c, '#c1183f', 2, 119, -160, 60, -140);
  path(c, cloth[0], 'M-46 -128C-30 -150 -20 -166 -6 -167C8 -167 20 -148 34 -130L30 -92Q-6 -84 -42 -92Z'); path(c, cloth[1], 'M-43 -104Q-6 -96 31 -104L30 -98Q-6 -90 -42 -98Z'); for (let i = 0; i < 8; i++) { ell(c, cloth[1], -36 + i * 9, -118, 3); line(c, cloth[i % 2], 2.6, -40 + i * 9.6, -92, -40 + i * 9.6, -78); }
  curve(c, a, 3.4, -71, -106, -88, -90, -82, -62);
};
D.camelman = (c, r) => { D.camel(c, r); path(c, '#fff0d4', 'M-20 -160C-22 -190 -14 -206 0 -206C14 -204 16 -186 14 -158Z'); path(c, '#d9b896', 'M-20 -160C-22 -190 -14 -206 -4 -206C-10 -190 -8 -170 -8 -158Z'); taper(c, '#fff0d4', 4, -194, 22, -186, 34, -166, 11, 7); taper(c, '#fff0d4', 2, -162, 26, -150, 20, -118, 15, 8); ell(c, '#6f3c29', 3, -217, 9, 11); path(c, '#ffb81c', 'M-13 -220C-16 -238 6 -244 16 -232C20 -224 14 -218 6 -222C0 -218 -8 -216 -13 -220Z'); path(c, '#e0402c', 'M-12 -224C-4 -236 8 -238 16 -230C8 -232 -2 -228 -10 -218Z'); path(c, '#ffb81c', 'M-12 -222C-24 -214 -22 -200 -18 -192C-14 -204 -8 -212 -6 -219Z'); };
D.truck = (c, r) => {
  ell(c, 'rgba(20,20,40,.28)', 0, 2, 200, 9); rect(c, '#20262d', -186, -44, 372, 18, 3);
  rect(c, '#125f7a', -188, -168, 246, 130, 4); rect(c, '#0c4358', -188, -56, 246, 18); rect(c, '#e8344a', -188, -176, 246, 14, 3); rect(c, '#ffc62b', -188, -163, 246, 5);
  for (let i = 0; i < 20; i++) shape(c, i % 2 ? '#fff2cf' : '#ff8a2b', [[-187 + i * 12.2, -158], [-175 + i * 12.2, -158], [-181 + i * 12.2, -147]]);
  const pan = (x, w, f) => { rect(c, '#ffc62b', x, -140, w, 78, 4); rect(c, f, x + 4, -136, w - 8, 70, 3); }; pan(-180, 62, '#fff2cf'); pan(-112, 100, '#d81e5b'); pan(-6, 58, '#fff2cf');
  const flower = (x, y, s, a, b) => { for (let i = 0; i < 8; i++) { const g = i / 8 * TAU; ell(c, a, x + Math.cos(g) * s, y + Math.sin(g) * s, s * .56, s * .36, g); } ell(c, b, x, y, s * .52); };
  for (const x of [-149, 23]) { flower(x, -104, 14, '#e8344a', '#ffc62b'); for (const s of [-1, 1]) { ell(c, '#1f8a5b', x + s * 14, -80, 9, 4, s * -.6); ell(c, '#1f8a5b', x + s * 14, -127, 7, 3.4, s * .6); } }
  c.fillStyle = '#fff2cf'; c.textAlign = 'center'; c.font = '27px "Yatra One"'; c.fillText('सुहाना', -62, -107); c.fillText('सफ़र', -62, -79); c.fillStyle = '#ffc62b'; c.font = '700 13px Mukta'; c.fillText('HORN OK PLEASE', -2, -43);
  path(c, '#ff8a2b', 'M62 -40V-164Q62 -170 70 -170H142Q152 -168 156 -154L176 -96Q184 -92 184 -80V-34H62Z'); path(c, '#d9581c', 'M62 -40V-164L84 -170V-34H62Z'); path(c, '#0e3340', 'M96 -152H138L154 -104H96Z'); path(c, '#8fd3dc', 'M112 -152H138L150 -116Z'); rect(c, '#fff2cf', 66, -84, 118, 8); rect(c, '#1f8a5b', 66, -76, 118, 5);
  path(c, '#e8344a', 'M56 -168Q104 -206 166 -182L176 -160Q120 -176 62 -160Z'); path(c, '#ffc62b', 'M62 -168Q108 -196 162 -178L166 -170Q116 -186 64 -162Z'); for (let i = 0; i < 6; i++) ell(c, i % 2 ? '#fff2cf' : '#1f8a5b', 76 + i * 15, -176 - Math.sin(i / 5 * 3) * 7, 3.6);
  flower(124, -56, 9, '#fff2cf', '#e8344a'); ell(c, '#fff6cc', 180, -58, 5, 9); rect(c, '#20262d', 172, -42, 20, 10, 3); for (let i = 0; i < 5; i++) line(c, i % 2 ? '#e8344a' : '#111', 2.4, 164 + i * 5, -34, 163 + i * 5, -14);
  for (const x of [-142, -92, 118]) { ell(c, '#171a1f', x, -26, 29); ell(c, '#2d333a', x, -26, 24); ell(c, '#e8344a', x, -26, 14); ell(c, '#ffc62b', x, -26, 10); for (let i = 0; i < 6; i++) ell(c, '#fff2cf', x + Math.cos(i * 1.047) * 6.6, -26 + Math.sin(i * 1.047) * 6.6, 1.7); ell(c, '#171a1f', x, -26, 3); }
};
D.auto = c => { ell(c, 'rgba(20,20,40,.25)', 0, 2, 84, 6); path(c, '#1f7a4d', 'M-74 -28V-60H-6V-34H34V-66H56Q70 -60 74 -36V-20H-70Z'); path(c, '#155a3a', 'M-70 -20H74V-32H-72Z'); path(c, '#ffc62b', 'M-76 -56C-80 -100 -66 -114 -40 -114H26C42 -112 52 -90 58 -64H48L34 -96H-4V-56Z'); path(c, '#d99a16', 'M-76 -56C-80 -100 -66 -114 -48 -114C-58 -96 -56 -72 -54 -56Z'); path(c, '#bfe6e4', 'M36 -98L54 -64H34V-96Z'); rect(c, '#2b2422', -10, -62, 30, 9, 3); rect(c, '#7a2633', -48, -58, 34, 26, 4); line(c, '#1b1b1b', 3, 40, -66, 32, -72); line(c, '#1b1b1b', 3, 34, -96, 34, -40); ell(c, '#fff6cc', 72, -46, 4, 6); for (const x of [-46, 58]) { ell(c, '#15181b', x, -13, 14); ell(c, '#b9c2c0', x, -13, 6); } path(c, '#1f7a4d', 'M40 -20C44 -36 70 -36 76 -20Z'); };
D.stall = (c, r) => {
  for (const x of [-124, 118]) { rect(c, '#5a3a2e', x, -178, 8, 182); } rect(c, '#2c5f78', -116, -160, 234, 90); rect(c, '#1f465b', -116, -160, 60, 90);
  for (let j = 0; j < 2; j++) { rect(c, '#8a5a3e', -104, -112 + j * 30, 130, 4); for (let i = 0; i < 9; i++) rect(c, ['#e8344a', '#ffc62b', '#fff2cf', '#1f8a5b'][(i + j) % 4], -100 + i * 14, -126 + j * 30, 10, 14, 2); }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) rect(c, ['#ff8a2b', '#d81e5b', '#ffc62b', '#33a0b8'][(i + (j >> 1)) % 4], 38 + i * 12.5, -154 + j * 11, 9, 9, 1);
  rect(c, '#8a4d33', -130, -68, 262, 72, 2); rect(c, '#bd7448', -40, -68, 172, 72, 2); for (let i = 0; i < 8; i++) rect(c, 'rgba(50,20,20,.3)', -98 + i * 32, -62, 2, 64); rect(c, '#e2b27a', -138, -74, 278, 9, 2);
  c.fillStyle = '#fff2cf'; c.font = '40px "Yatra One"'; c.textAlign = 'center'; c.fillText('चाय', 32, -22);
  rect(c, '#2a2a2e', -104, -84, 58, 11, 2); path(c, '#c9d3d2', 'M-98 -86Q-100 -116 -78 -118Q-54 -116 -56 -86Z'); path(c, '#7f8f91', 'M-98 -86Q-100 -116 -80 -118Q-90 -100 -86 -86Z'); curve(c, '#c9d3d2', 6, -58, -96, -46, -100, -40, -112); curve(c, '#39332f', 4, -92, -116, -77, -138, -62, -116); ell(c, '#39332f', -77, -120, 4);
  for (const x of [58, 82, 106]) { rect(c, 'rgba(220,240,235,.75)', x - 9, -98, 18, 24, 4); rect(c, '#d99a4c', x - 7, -90, 14, 15, 2); rect(c, '#e8344a', x - 9, -102, 18, 5, 2); } for (let i = 0; i < 4; i++) { rect(c, '#b9682f', -18 + i * 12, -86, 8, 12, 1); rect(c, '#fff6e0', -18 + i * 12, -87, 8, 3); }
  path(c, '#cf3f34', 'M-152 -168L-128 -206H132L158 -168Z'); for (let i = 0; i < 13; i += 2) shape(c, '#fff2cf', [[-128 + i * 20, -206], [-108 + i * 20, -206], [-128.5 + i * 23.9, -168], [-152 + i * 23.9, -168]].map(p => [Math.min(p[0], 158), p[1]])); for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#cf3f34' : '#fff2cf'; c.beginPath(); c.arc(-140 + i * 23.9, -168, 12, 0, Math.PI); c.fill(); }
  // someone waiting for tea
  rect(c, '#5a3a2e', 162, -34, 84, 7, 2); rect(c, '#5a3a2e', 170, -28, 6, 32); rect(c, '#5a3a2e', 232, -28, 6, 32);
  path(c, '#fff6e2', 'M178 -36C176 -66 184 -88 200 -88C216 -86 218 -60 216 -36Z'); path(c, '#d8c6ab', 'M178 -36C176 -66 184 -88 194 -88C190 -66 192 -50 194 -36Z'); taper(c, '#2f7fb8', 206, -40, 176, -36, 172, -4, 18, 11); taper(c, '#246697', 214, -40, 192, -34, 190, -4, 18, 11); taper(c, '#6f3c29', 196, -78, 172, -64, 168, -78, 9, 6); rect(c, '#c9712f', 161, -90, 8, 11, 1); ell(c, '#6f3c29', 194, -99, 9, 11); path(c, '#f2f2ee', 'M184 -104C184 -116 206 -116 205 -102C198 -106 192 -106 184 -104Z'); ell(c, '#2a1a16', 171, -2, 8, 3.6); ell(c, '#2a1a16', 189, -2, 8, 3.6);
};
D.pole = c => { rect(c, '#5c5552', -4, -300, 8, 304); rect(c, '#9b8f80', 1, -300, 3, 304); rect(c, '#5c5552', -34, -284, 68, 6); for (const x of [-30, 0, 30]) { rect(c, '#e9e2d0', x - 2.5, -294, 5, 10, 2); } };
D.hut = (c, r) => { path(c, '#a34b34', 'M-78 4V-70H78V4Z'); path(c, '#dd8250', 'M-26 4V-70H78V4Z'); for (let i = 0; i < 11; i++) { shape(c, '#fff0d4', [[-76 + i * 14, -20], [-62 + i * 14, -20], [-69 + i * 14, -32]]); ell(c, '#fff0d4', -69 + i * 14, -54, 2.6); } rect(c, '#fff0d4', -78, -18, 156, 2.4); rect(c, '#3b1721', -6, -56, 32, 60, 2); path(c, '#6d3a2c', 'M-104 -56Q-60 -120 0 -152Q62 -120 104 -56Q0 -76 -104 -56Z'); path(c, '#d79a4a', 'M0 -152Q62 -120 104 -56Q60 -66 18 -68Q24 -110 0 -152Z'); for (let i = 0; i < 40; i++) { const t = r() * 2 - 1; line(c, i % 2 ? 'rgba(255,220,140,.4)' : 'rgba(60,20,30,.35)', 1.4, t * 26, -138 + Math.abs(t) * 12, t * 96, -66 + Math.abs(t) * 8); } rect(c, '#4a2430', -2.5, -166, 5, 18); for (const [x, s] of [[104, 15], [130, 12]]) { ell(c, '#8c3726', x, -s, s, s * .9); ell(c, '#e07a48', x + 3, -s - 2, s * .6, s * .55); rect(c, '#8c3726', x - s * .45, -s * 2.05, s * .9, 5, 2); } };
D.chhatri = c => { const a = '#8f3f2f', b = '#d98146', l = '#ffc877'; rect(c, a, -116, -20, 232, 24); rect(c, b, -40, -20, 156, 24); rect(c, a, -98, -36, 196, 17); rect(c, b, -30, -36, 128, 17); for (const x of [-84, -40, 28, 74]) { rect(c, a, x, -134, 13, 98); rect(c, l, x + 8, -134, 4, 98); } for (const x of [-71, -27, 41]) { const w = x === -27 ? 55 : 31; path(c, b, `M${x} -106V-136H${x + w}V-106Q${x + w} -120 ${x + w / 2} -129Q${x} -120 ${x} -106Z`); } path(c, a, 'M-118 -132L-96 -148H96L118 -132Z'); path(c, b, 'M-20 -132L-10 -148H96L118 -132Z'); path(c, a, 'M-76 -148C-80 -196 -34 -222 0 -236C34 -222 80 -196 76 -148Z'); path(c, b, 'M0 -236C34 -222 80 -196 76 -148H6C30 -180 22 -214 0 -236Z'); path(c, l, 'M10 -230C44 -212 68 -190 68 -156C58 -190 38 -214 10 -230Z'); rect(c, l, -2, -258, 4, 24); ell(c, l, 0, -242, 5); };
D.yak = (c, r) => { const a = '#0b1226', b = '#1b2947', l = '#54759a'; for (const x of [-60, -34, 26, 48]) rect(c, a, x, -34, 15, 36, 3); path(c, b, 'M-84 -40C-88 -84 -60 -100 -30 -98C-6 -110 28 -112 44 -96C60 -90 66 -60 58 -26L50 -14L42 -26L32 -8L22 -22L10 -6L0 -20L-14 -6L-26 -20L-40 -6L-52 -22L-66 -8L-76 -22Z'); path(c, l, 'M-60 -92C-40 -100 -20 -98 -6 -104C20 -112 40 -106 50 -90C20 -100 -20 -92 -60 -92Z'); path(c, b, 'M44 -86C60 -92 84 -80 92 -56C94 -40 82 -38 74 -46C62 -50 48 -56 44 -86Z'); curve(c, '#c5d2dc', 5, 62, -84, 60, -108, 76, -112); curve(c, '#8296ab', 5, 74, -80, 82, -100, 94, -98); path(c, a, 'M-84 -58C-104 -50 -106 -20 -98 -8C-90 -20 -84 -34 -80 -44Z'); ell(c, '#dbe6ee', 74, -64, 1.8); for (let i = 0; i < 20; i++) { const x = -76 + i * 6.4; line(c, 'rgba(120,150,185,.2)', 1.3, x, -66 + r() * 16, x - 3, -30 + r() * 10); } path(c, '#d81e5b', 'M-34 -98L24 -106L28 -72Q-4 -64 -32 -70Z'); path(c, '#ffc62b', 'M-33 -80Q-4 -74 27 -82L28 -76Q-4 -68 -32 -74Z'); };
D.tent = c => { const g = c.createRadialGradient(8, -34, 6, 8, -34, 170); g.addColorStop(0, 'rgba(255,190,90,.5)'); g.addColorStop(1, 'rgba(255,170,70,0)'); c.fillStyle = g; c.fillRect(-170, -190, 350, 194); shape(c, '#a8421f', [[-92, 2], [-26, -92], [6, 2]]); shape(c, '#ffb23e', [[-26, -92], [58, -84], [106, 2], [6, 2]]); shape(c, '#ffe39a', [[-26, -92], [-2, 2], [26, 2]]); shape(c, '#4a2230', [[-26, -92], [-20, 2], [12, 2]]); line(c, '#8fa9c0', 1.4, -26, -92, -128, 3); line(c, '#8fa9c0', 1.4, 58, -84, 146, 3); };
D.chorten = (c, r, day) => { const w = day ? '#fff3df' : '#a9bfd6', s = day ? '#bfa7b0' : '#4d6a90', red = day ? '#b8322f' : '#5b2b49', go = day ? '#ffc62b' : '#d5b45e'; const box = (x, y, W, h) => { rect(c, w, x, y, W, h); rect(c, s, x, y, W * .36, h); }; box(-74, -24, 148, 28); box(-62, -40, 124, 17); rect(c, red, -62, -44, 124, 5); box(-50, -78, 100, 35); rect(c, red, -54, -84, 108, 7); box(-42, -94, 84, 11); path(c, w, 'M-32 -94C-46 -138 -26 -152 0 -152C26 -152 46 -138 32 -94Z'); path(c, s, 'M-32 -94C-46 -138 -26 -152 -4 -152C-20 -140 -20 -116 -14 -94Z'); rect(c, red, -13, -164, 26, 13); for (let i = 0; i < 9; i++) rect(c, i % 2 ? red : go, -10 + i * .95, -170 - i * 6, 20 - i * 1.9, 5.4); path(c, go, 'M-9 -224Q0 -212 9 -224Q4 -218 0 -218Q-4 -218 -9 -224Z'); ell(c, go, 0, -228, 4.4); rect(c, red, -18, -68, 36, 20, 2); rect(c, go, -12, -64, 24, 12, 2); };
D.leaf = (c, r) => { for (const [a, l, x] of [[-2.3, 170, -20], [-1.9, 200, 0], [-1.3, 190, 10], [-.8, 160, 26]]) { c.save(); c.translate(x, 6); c.rotate(a); path(c, '#062a24', `M0 0Q${l * .4} -34 ${l} 8Q${l * .4} 34 0 0Z`); path(c, '#0c3d32', `M0 0Q${l * .5} 2 ${l} 8Q${l * .4} 34 0 0Z`); c.restore(); } };

// ---------- distant backdrops, one wide painting per chapter ----------
// origin x is the landmark; width 2800, landmark at 1400
const wave = (x, s) => Math.sin(x / 211 + s) * .5 + Math.sin(x / 97 + s * 2.3) * .27 + Math.sin(x / 47 + s * 4.1) * .12 + Math.sin(x / 23 + s) * .05;
function ridge(c, top, bot, base, amp, s, f = wave) { const g = c.createLinearGradient(0, base - amp, 0, 40); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.beginPath(); c.moveTo(-1400, 60); for (let x = -1400; x <= 1400; x += 6) c.lineTo(x, base - f(x, s) * amp); c.lineTo(1400, 60); c.fill(); }
function peaks(c, r, base, H, col, n, seed, lead) {
  const N = 260, y = new Float32Array(N + 1), ps = [];
  for (let i = 0; i < n; i++) ps.push([-1400 + (i + .5) / n * 2800 + (r() - .5) * 120, H * (.5 + r() * .38), 150 + r() * 120]); ps.push([lead[0], lead[1], lead[2]]);
  const at = x => { let m = 24; for (const p of ps) { const d = (x - p[0]) / p[2]; m = Math.max(m, p[1] * (1 - Math.abs(d) * (.92 + .16 * Math.sin(d * 3 + p[0])))); } return base - m - 9 * Math.sin(x / 13 + seed) - 6 * Math.sin(x / 7.3 + seed * 2); };
  const X = i => -1400 + i / N * 2800; for (let i = 0; i <= N; i++) y[i] = at(X(i));
  c.save(); c.beginPath(); c.moveTo(-1400, 60); for (let i = 0; i <= N; i++) c.lineTo(X(i), y[i]); c.lineTo(1400, 60); c.closePath(); const g = c.createLinearGradient(0, base - H, 0, 30); g.addColorStop(0, col.lit); g.addColorStop(.42, col.rock); g.addColorStop(1, col.foot); c.fillStyle = g; c.fill(); c.clip();
  for (const p of ps.sort((a, b) => a[1] - b[1])) { const t = at(p[0]), h = p[1], w = p[2]; const z = []; let zx = p[0], zy = t; for (let k = 0; k < 9; k++) { zx += (k % 2 ? -1 : 1) * w * .1 * (.5 + r()) + 2; zy += h / 8; z.push([zx, zy]); } const cap = [[p[0], t - 6]]; for (let k = 0; k <= 8; k++) { const q = 1 - k / 4, d = .3 + (k % 2 ? .13 : 0) + r() * .05; cap.push([p[0] + q * w * (d + .08), t + h * d * (Math.abs(q) < .3 ? .62 : 1)]); } shape(c, col.snow, cap);
    shape(c, col.shade, [[p[0], t - 4], ...z, [p[0] - w * 1.15, t + h * 1.1], [p[0] - w * .5, t + h * .5]]);
    for (let k = 0; k < 3; k++) { const sx = p[0] + w * (.2 + k * .2), sy = t + h * (.36 + k * .15); shape(c, col.shade2, [[sx, sy], [sx + w * .1, sy + h * .16], [sx + w * .05, sy + h * .34], [sx - w * .02, sy + h * .16]]); } }
  c.restore();
}
const FAR = [
  c => { ridge(c, '#e2a58d', '#f6d3a5', -118, 78, 1.2); ridge(c, '#a6ac90', '#eccf9c', -92, 74, 3.4); ridge(c, '#5f9a86', '#c9cf98', -62, 64, 5.1); ridge(c, '#2f7b6a', '#8fb285', -30, 46, 8.2); },
  (c, r) => { for (const [col, n, w, sh] of [['#79b283', 30, 20, '#8fc38a'], ['#3f8a63', 22, 30, '#5a9f6c'], ['#1c6148', 14, 42, '#2d7a56']]) for (let i = 0; i < n; i++) { const x = -1400 + (i + r() * .8) / n * 2800, l = (r() - .5) * 60; taper(c, col, x, 40, x + l * .3, -300, x + l, -720, w * (.8 + r() * .5), w * .55); taper(c, sh, x + w * .22, 40, x + l * .3 + w * .2, -300, x + l + w * .12, -720, w * .22, w * .12); if (r() < .6) taper(c, col, x + l * .4, -380, x + l + 60, -470, x + (r() < .5 ? -1 : 1) * 170, -620, w * .5, w * .16); if (r() < .4) curve(c, col, 3, x + l, -640, x + 90, -260, x + 190, -650); } const m = ['#0b4236', '#155a45', '#2d7d50']; for (let i = 0; i < 30; i++) foliage(c, -1400 + i * 97, -735 + r() * 50, 120, 66, m, r, 9, 7); for (let i = 0; i < 26; i++) foliage(c, -1400 + i * 112, 6 - r() * 24, 100, 50, ['#1d6a4d', '#36875a', '#74ad5f'], r, 8, 5); },
  (c, r) => {
    ridge(c, '#8cc3bd', '#d9e8c4', -78, 46, 2.2); const H = ['#c4866c', '#dda27c', '#f6d2a0'];
    for (const [cx, W, n, h] of [[-1050, 360, 40, 130], [-420, 420, 52, 170], [420, 330, 40, 120], [1000, 420, 52, 180]]) for (let i = 0; i < n; i++) { const t = i / n, x = cx + (r() - .5) * W * (1.15 - t), y = -t * h + 8; boulder(c, x, y, 26 + r() * 34 * (1 - t * .4), 20 + r() * 20, r, H); }
    // gopuram, tier on tier
    const a = '#b98a63', b = '#e9c48c', l = '#fff0c4'; let w = 150, y = 6; const T = (h, W0, W1, f) => { shape(c, a, [[-W0 / 2, y], [W0 / 2, y], [W1 / 2, y - h], [-W1 / 2, y - h]]); shape(c, b, [[-W0 * .2, y], [W0 / 2, y], [W1 / 2, y - h], [-W1 * .2, y - h]]); f && f(h, W0); y -= h; };
    T(58, 158, 154, h => { rect(c, '#6b4038', -17, y - 46, 34, 46, 2); for (const x of [-60, -40, 38, 58]) rect(c, 'rgba(90,50,45,.35)', x - 4, y - 48, 8, 42); }); rect(c, l, -82, y - 4, 164, 6);
    for (let i = 0; i < 9; i++) { const W = 146 - i * 11.4, h = 27 - i * .9; T(h, W, W - 9, h2 => { const n = 9 - (i >> 1); for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * W / (n + .4); rect(c, k === (n - 1) / 2 ? '#6b4038' : 'rgba(110,62,52,.55)', x - 3, y - h2 * .74, 6, h2 * .56, 3); ell(c, l, x + 5, y - h2 * .84, 2.6); } }); rect(c, l, -(W - 6) / 2, y - 1.5, W - 6, 4, 2); }
    path(c, a, `M-26 ${y}C-30 ${y - 34} -14 ${y - 40} 0 ${y - 40}C14 ${y - 40} 30 ${y - 34} 26 ${y}Z`); path(c, b, `M-6 ${y}C-6 ${y - 28} 0 ${y - 40} 4 ${y - 40}C18 ${y - 40} 30 ${y - 34} 26 ${y}Z`); for (const x of [-15, -5, 5, 15]) { rect(c, '#e09a1e', x - 1, y - 52, 2, 14); ell(c, '#e09a1e', x, y - 43, 2.6); }
    for (let i = 0; i < 46; i++) { const x = -1400 + i * 61 + r() * 30, h = 46 + r() * 34; if (Math.abs(x) < 100) continue; taper(c, '#6b8a68', x, 14, x + 3, -h / 2, x + 7, -h, 4, 2.4); for (let k = 0; k < 7; k++) curve(c, k % 2 ? '#4f9468' : '#8fba6a', 4, x + 7, -h, x + 7 + Math.cos(k * .9 - 3.1) * 14, -h - 9, x + 7 + Math.cos(k * .9 - 3.1) * 25, -h + 8 + (k % 3) * 3); }
  },
  (c, r) => {
    const dune = (x0, x1, yb, h, lit, sh) => { const px = lerp(x0, x1, .56); c.fillStyle = lit; c.beginPath(); c.moveTo(x0, yb); c.bezierCurveTo(lerp(x0, px, .5), yb, lerp(x0, px, .72), yb - h * .92, px, yb - h); c.bezierCurveTo(lerp(px, x1, .3), yb - h * .82, lerp(px, x1, .6), yb, x1, yb); c.fill(); c.fillStyle = sh; c.beginPath(); c.moveTo(x0, yb); c.bezierCurveTo(lerp(x0, px, .5), yb, lerp(x0, px, .72), yb - h * .92, px, yb - h); c.bezierCurveTo(px - 26, yb - h * .6, px + 60, yb - h * .3, px - 10, yb); c.fill(); };
    ridge(c, '#e58a4c', '#f6ae5c', -34, 24, .6); 
    const a = '#a8452f', b = '#df7f42', l = '#ffbf6c'; path(c, '#8f3a2e', 'M-330 20C-280 -40 -230 -74 -180 -84H190C240 -70 290 -30 340 20Z'); path(c, '#c4603a', 'M-60 -84H190C240 -70 290 -30 340 20H20C20 -30 -20 -60 -60 -84Z');
    for (let i = 0; i < 11; i++) { const x = -178 + i * 36, h = 60 + (i % 3) * 7; rect(c, a, x - 17, -84 - h, 34, h + 16, 8); path(c, b, `M${x - 2} ${-68}V${-84 - h}H${x + 10}Q${x + 17} ${-84 - h} ${x + 17} ${-76 - h}V-68Z`); for (let k = 0; k < 5; k++) rect(c, l, x - 16 + k * 7, -91 - h, 4.6, 9, 1); rect(c, l, x - 17, -72 - h, 34, 2.4); }
    for (const [x, w, h] of [[-112, 54, 116], [-40, 66, 150], [44, 74, 172], [120, 50, 122]]) { rect(c, a, x - w / 2, -84 - h, w, h); rect(c, b, x - w * .1, -84 - h, w * .6, h); for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { path(c, '#5e1f2a', `M${x - w * .32 + k * w * .26} ${-h - 50 + j * 24}v-9q4 -6 8 0v9Z`); } path(c, b, `M${x - w * .3} ${-84 - h}q${w * .3} ${-w * .62} ${w * .6} 0Z`); path(c, l, `M${x} ${-84 - h - w * .3}q${w * .24} 4 ${w * .3} ${w * .3}h-6q-4 -${w * .2} -${w * .24} -${w * .3}Z`); rect(c, l, x - 1, -84 - h - w * .3 - 14, 2, 14); }
    line(c, '#4a1520', 2, 44, -292, 44, -326); shape(c, '#ffc12e', [[44, -326], [70, -319], [44, -311]]);
    for (const d of [[-1500, -700, 24, 78], [-800, -180, 24, 66], [180, 860, 24, 74], [700, 1500, 24, 92]]) dune(...d, '#f4a04e', '#bf5636'); for (const d of [[-1300, -420, 40, 62], [-520, 260, 42, 44], [120, 980, 42, 60], [820, 1600, 42, 56]]) dune(...d, '#e98a43', '#a3412f');
  },
  (c, r) => {
    peaks(c, r, 0, 420, { lit: '#c9dff0', rock: '#6d93b8', foot: '#2c587e', shade: 'rgba(24,62,104,.72)', shade2: 'rgba(30,70,112,.5)', snow: 'rgba(200,224,242,.6)' }, 8, 2, [430, 455, 330]);
    // Key monastery on its cone of rock
    c.save(); c.translate(0, 0); path(c, '#16365a', 'M-330 40C-230 -20 -150 -110 -84 -176L70 -190C150 -120 250 -20 350 40Z'); path(c, '#2a5478', 'M0 -186L70 -190C150 -120 250 -20 350 40H60C70 -40 30 -110 0 -186Z'); for (let i = 0; i < 26; i++) curve(c, 'rgba(150,190,220,.14)', 2, -60 + r() * 130, -170 + r() * 40, -80 + r() * 220, -90, -240 + r() * 480, 30);
    const box = (x, y, w, h) => { rect(c, '#c8d9e8', x, y - h, w, h); rect(c, '#6d8bac', x, y - h, w * .32, h); rect(c, '#5a2742', x - 2, y - h - 4, w + 4, 6); const n = Math.max(1, w / 17 | 0); for (let k = 0; k < n; k++) for (let j = 0; j < (h > 34 ? 2 : 1); j++) { const lit = r() < .5; rect(c, lit ? '#ffcf6b' : '#16294a', x + 6 + k * (w - 6) / n, y - h + 9 + j * 17, 6.5, 9); rect(c, '#5a2742', x + 5 + k * (w - 6) / n, y - h + 7 + j * 17, 8.5, 2.4); } };
    for (const b of [[-120, -96, 48, 30], [-66, -88, 54, 34], [-6, -84, 56, 32], [54, -92, 52, 34], [108, -78, 40, 26], [-146, -66, 40, 24], [-98, -124, 50, 36], [-44, -120, 50, 40], [10, -118, 54, 40], [66, -124, 46, 32], [-74, -156, 50, 42], [-20, -156, 56, 44], [38, -154, 44, 36], [-46, -194, 46, 38], [4, -196, 44, 42], [-20, -232, 46, 34]]) box(...b); rect(c, '#e3b04a', -4, -288, 12, 24, 3); c.restore();
  },
  (c, r) => { peaks(c, r, 0, 330, { lit: '#ffd9bd', rock: '#c9a5ae', foot: '#e9c3b4', shade: 'rgba(120,120,165,.66)', shade2: 'rgba(150,130,165,.5)', snow: 'rgba(255,238,222,.7)' }, 7, 5, [40, 400, 360]); peaks(c, r, 34, 210, { lit: '#fff0dc', rock: '#a98d96', foot: '#cfa9a0', shade: 'rgba(88,86,128,.72)', shade2: 'rgba(120,100,130,.5)', snow: 'rgba(255,240,226,.8)' }, 9, 9, [-330, 236, 260]); }
];
const FARH = [230, 790, 420, 420, 500, 440];
const far = z => bake('far' + z, 2800, FARH[z] + 60, 1400, FARH[z], FAR[z], { res: 1.25, seed: 40 + z });
