// Every level comes from its number: same number, same level, forever.
import { ITEMS } from './items.js';
import FITS from './fits.json' with { type: 'json' };
import { growth } from './physics.js';

export const THEMES = [
  { name: 'Sushi Bar',     floor: 'walnut',  S: ['maki', 'salmon', 'tuna', 'tamago'], M: ['dango', 'mug', 'egg', 'can'],            L: ['plate', 'teapot'],            H: ['cabbage'] },
  { name: 'Breakfast',     floor: 'gingham', S: ['strawberry', 'cheese', 'cookie'],   M: ['toast', 'egg', 'mug', 'orange', 'milk'], L: ['pancake', 'plate', 'cereal'], H: ['teapot'] },
  { name: 'Fruit Stand',   floor: 'oak',     S: ['tomato', 'strawberry'],             M: ['apple', 'orange', 'lemon', 'banana', 'pepper'], L: ['pineapple', 'cabbage'], H: ['watermelon'] },
  { name: 'Bakery',        floor: 'marble',  S: ['macaron', 'cookie', 'strawberry'],  M: ['donut', 'cupcake', 'toast', 'mug'],      L: ['pancake', 'plate'],           H: ['cake'] },
  { name: 'Toy Room',      floor: 'carpet',  S: ['block', 'marble'],                  M: ['dice', 'tennis', 'book'],                L: ['basketball', 'pin'],          H: ['teddy', 'beachball'] },
  { name: 'Picnic',        floor: 'grass',   S: ['strawberry', 'cheese', 'tomato', 'cookie'], M: ['burger', 'can', 'apple', 'donut', 'banana'], L: ['plate', 'pizza'], H: ['watermelon', 'beachball'] },
  { name: 'Corner Shop',   floor: 'tile',    S: ['tomato', 'cheese', 'macaron'],      M: ['milk', 'can', 'pepper', 'lemon', 'egg'], L: ['cereal', 'pineapple', 'cabbage'], H: ['watermelon'] },
  { name: 'Game Night',    floor: 'lane',    S: ['marble', 'block', 'cookie'],        M: ['dice', 'can', 'burger', 'tennis', 'book'], L: ['pin', 'pizza', 'bowling'],  H: ['glove', 'teddy'] },
];

const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const TAU = Math.PI * 2;
const at = (t, x, z, y = 0, ry = 0) => ({ t, x, y: y + ITEMS[t].h / 2 + .002, z, ry });
const step = t => ITEMS[t].r * 2 + .14;

// ---- arrangements. Each returns a list of items around 0,0
const ring = (t, rad, turn = 0) => { const n = Math.max(3, Math.floor(TAU * rad / step(t))); return Array.from({ length: n }, (_, i) => { const a = i / n * TAU + turn; return at(t, Math.cos(a) * rad, Math.sin(a) * rad, 0, -a); }); };
const grid = (t, nx, nz, gap = 0) => { const s = step(t) + gap, o = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) o.push(at(t, (i - (nx - 1) / 2) * s, (j - (nz - 1) / 2) * s)); return o; };
const spiral = (t, n) => { const o = [], s = step(t); let a = 4.2; for (let i = 0; i < n; i++) { const r = s * 1.12 * a / TAU + s * .4; o.push(at(t, Math.cos(a) * r, Math.sin(a) * r, 0, -a)); a += s / r; } return o; };
const along = (t, f, len, n = Math.floor(len / step(t))) => { // even spacing on a closed curve
  const N = 400, pts = Array.from({ length: N + 1 }, (_, i) => f(i / N)); let L = 0; const acc = [0];
  for (let i = 1; i <= N; i++) acc.push(L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  n = Math.floor(L / step(t)); const o = [];
  for (let k = 0, i = 0; k < n; k++) { while (acc[i] < k / n * L) i++; const [x, z] = pts[i]; if (o.some(p => Math.hypot(p.x - x, p.z - z) < ITEMS[t].r * 2)) continue; const [x2, z2] = pts[Math.min(N, i + 1)]; o.push(at(t, x, z, 0, -Math.atan2(z2 - z, x2 - x))); }
  return o;
};
const heart = (t, s) => along(t, u => { const a = u * TAU; return [s * 16 * Math.sin(a) ** 3 / 16, -s * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]; });
const flower = (t, s) => along(t, u => { const a = u * TAU, r = s * (1 + .3 * Math.cos(5 * a)); return [r * Math.cos(a), r * Math.sin(a)]; });
const square = (t, s) => along(t, u => { const k = u * 4, e = k % 1 * 2 - 1; return k < 1 ? [e * s, -s] : k < 2 ? [s, e * s] : k < 3 ? [-e * s, s] : [-s, k >= 4 ? -s : -e * s]; });

const column = (t, n, x = 0, z = 0, R, y = 0) => Array.from({ length: n }, (_, i) => at(t, x, z, y + i * (ITEMS[t].h + .002), R ? (R() - .5) * .25 : 0));
const extent = t => { const s = ITEMS[t].shapes[0]; return s.k === 'box' ? [s.a[0] * 2, s.a[2] * 2] : [ITEMS[t].r * 2, ITEMS[t].r * 2]; };
const slab = (t, nx, nz, h, gap = .05) => { const [w, d] = extent(t), o = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) o.push(...column(t, h, (i - (nx - 1) / 2) * (w + gap), (j - (nz - 1) / 2) * (d + gap))); return o; };
const pyramid = (t, n) => { const [w, d] = extent(t), o = []; for (let k = 0; k < n; k++) for (let i = 0; i < n - k; i++) for (let j = 0; j < n - k; j++) o.push(at(t, (i - (n - k - 1) / 2) * (w + .06), (j - (n - k - 1) / 2) * (d + .06), k * (ITEMS[t].h + .002))); return o; };
const wall = (t, n, h) => { const [w] = extent(t), o = []; for (let k = 0; k < Math.min(h, n); k++) for (let i = 0; i < n - k; i++) o.push(at(t, (i - (n - k - 1) / 2) * (w + .05), 0, k * (ITEMS[t].h + .002))); return o; };
const drum = (t, n, h) => { const [ex, ez] = extent(t), isBox = ITEMS[t].shapes[0].k === 'box', rad = isBox ? (ez / 2 + .04) / Math.tan(Math.PI / n) + ex / 2 : (ex / 2 + .03) / Math.sin(Math.PI / n), o = []; for (let k = 0; k < h; k++) for (let i = 0; i < n; i++) { const a = (i + k % 2 / 2) / n * TAU; o.push(at(t, Math.cos(a) * rad, Math.sin(a) * rad, k * (ITEMS[t].h + .002), -a)); } return o; };
// trays held up by legs, floor upon floor
const tiers = (tray, leg, n) => { const o = [], c = .62; let y = 0; for (let k = 0; k < n; k++) { for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) o.push(at(leg, a * c, b * c, y)); y += ITEMS[leg].h + .002; o.push(at(tray, 0, 0, y)); y += ITEMS[tray].h + .002; } return o; };

export function makeLevel(n) {
  const R = rng(n * 7919 + 13), th = THEMES[(n - 1) % THEMES.length];
  const pick = a => a[Math.floor(R() * a.length)], int = (a, b) => a + Math.floor(R() * (b - a + 1));
  const grow = Math.min(1, (n - 1) / 16); // levels get roomier and taller, then level off
  const flat = l => l.filter(t => ITEMS[t].stack), has = (l, t) => l.includes(t);
  const { S, M, L, H } = th, feats = [], add = (o, turn = R() * TAU) => {
    const c = Math.cos(turn), s = Math.sin(turn); // spin the whole arrangement
    feats.push({ o: o.map(i => ({ ...i, x: i.x * c + i.z * s, z: -i.x * s + i.z * c, ry: i.ry + turn })), r: Math.max(...o.map(i => Math.hypot(i.x, i.z) + ITEMS[i.t].r)) });
  };
  const cap = (t, k) => Math.max(2, Math.round(k * (.8 + grow * .5) * (ITEMS[t].h < .3 ? 2 : ITEMS[t].h < .7 ? 1.4 : ITEMS[t].h > 1.5 ? .7 : 1)));

  // small things: easy first bites
  const flatS = n === 1 ? 5 : int(6, 7) + Math.round(grow * 3);
  for (let i = 0; i < flatS; i++) {
    const t = S[i % S.length], k = int(0, 5);
    add(k === 0 ? ring(t, 1.8 + R() * 1.6) : k === 1 ? grid(t, int(3, 5), int(3, 5), .1) : k === 2 ? spiral(t, int(16, 28)) : k === 3 ? heart(t, 2.2 + R()) : k === 4 ? flower(t, 1.9 + R()) : square(t, 1.7 + R()), k === 3 ? 0 : k === 5 || k === 1 ? 0 : undefined);
  }
  for (const t of flat(S).slice(0, 3)) add(R() < .5 ? slab(t, 2, 2, cap(t, 4)) : R() < .5 ? pyramid(t, 3) : drum(t, 7, cap(t, 3)));
  // medium: rows, stacks, walls, drums
  for (const t of M) {
    if (ITEMS[t].stack) {
      const k = int(0, 4);
      add(k === 0 ? slab(t, 2, 2, cap(t, 4)) : k === 1 ? pyramid(t, 3) : k === 2 ? wall(t, 5, cap(t, 4)) : k === 3 ? drum(t, 6, cap(t, 3)) : [...column(t, cap(t, 5), -step(t) / 2 - .3, 0, R), ...column(t, cap(t, 5), step(t) / 2 + .3, 0, R)]);
      add(R() < .5 ? grid(t, 3, 2, .2) : column(t, cap(t, 6), 0, 0, R));
    } else { add(R() < .5 ? grid(t, 3, 3, .15) : ring(t, 2 + R())); add(grid(t, int(2, 3), 2, .2)); }
  }
  // large
  for (const t of L) {
    if (t === 'plate' || t === 'pancake') { add(column(t, 8 + int(0, 4) + Math.round(grow * 6), 0, 0, R)); add(column(t, 5 + int(0, 3), 0, 0, R)); }
    else if (ITEMS[t].stack) { add(column(t, t === 'pizza' ? int(6, 9) : 2, 0, 0, R)); add([at(t, 0, 0)]); }
    else { if (t === 'pin') add([[0, 0], [-1, -1.7], [1, -1.7], [-2, -3.4], [0, -3.4], [2, -3.4]].map(([x, z]) => at(t, x, z + 1.7)), 0); else for (let i = 0; i < 2; i++) add([at(t, 0, 0)]); }
  }
  if (has(L, 'plate')) { const legs = flat(M).filter(t => ITEMS[t].h > 1 && t !== 'mug' && ITEMS[t].r < .8); if (legs.length) add(tiers('plate', pick(legs), 3 + Math.round(grow * 2))); }
  for (const t of H) add([at(t, 0, 0, 0, R() * .8 - .4)], 0);

  // lay them out: small things near the start, big things further out, nothing touching
  const area = feats.reduce((a, f) => a + (f.r * 2 + .9) ** 2, 0);
  let w = Math.sqrt(area * .72) + 2, d = w * 1.35;
  for (let tries = 0; ; tries++) {
    const put = [{ x: 0, z: 0, r: 1.2 }]; let ok = true;
    for (const f of feats) {
      let best = null;
      for (let k = 0; k < 160; k++) {
        const x = (R() - .5) * (w - 2 * f.r - .6), z = (R() - .5) * (d - 2 * f.r - .6);
        if (put.some(p => Math.hypot(p.x - x, p.z - z) < p.r + f.r + .35)) continue;
        const near = Math.hypot(x, z); if (!best || near < best.near) best = { x, z, r: f.r, near };
        if (k > 40 && best) break;
      }
      if (!best) { ok = false; break; }
      f.at = best; put.push(best);
    }
    if (ok) break; w *= 1.04; d *= 1.04;
  }
  const items = feats.flatMap(f => f.o.map(i => ({ ...i, x: i.x + f.at.x, z: i.z + f.at.z })));
  return { n, theme: th, w, d, items, fits: FITS, ...growth(items, FITS) };
}
