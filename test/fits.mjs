// Finds the smallest hole each item really drops through, by trying it. Writes src/fits.json.
import R from '@dimforge/rapier3d-compat'; import fs from 'fs';
import { ITEMS } from '../src/items.js'; import { Sim, RADII } from '../src/physics.js';
await R.init();
const fits = {};
for (const t in ITEMS) {
  for (let s = 1; s <= 9; s++) {
    let ok = 0;
    for (const [ry, ax] of [[0, 1], [.8, 1], [1.57, 1], [2.4, .6]]) {
      const sim = new Sim(R, { w: 40, d: 40, items: [{ t, x: 0, y: ITEMS[t].h / 2, z: 0, ry }], fits: { [t]: 1 }, needs: [], maxSize: 1 }, null);
      sim.r = sim.rGoal = RADII[s]; sim.cutRing(); sim.x = -6; 
      // sweep in, then wiggle under the item like a player would
      for (let i = 0; i < 60 * 3.4 && sim.left; i++) {
        const it = sim.items[0], w = i / 60 * 3, a = .35 * RADII[s];
        const gx = it.p[0] + Math.cos(w) * a - sim.x, gz = it.p[2] + Math.sin(w) * a * ax - sim.z, d = Math.hypot(gx, gz) || 1, sp = Math.min(6, d * 5);
        sim.step(gx / d * sp, gz / d * sp);
      }
      if (!sim.left) ok++; sim.free();
    }
    // anything that gets stacked must also fit lying flat, since its neighbours stop it tipping
    const a = ITEMS[t].shapes[0], flat = !ITEMS[t].stack ? 0 : a.k === 'box' ? Math.hypot(a.a[0], a.a[2]) : ITEMS[t].r;
    if (ok === 4 && RADII[s] > flat + .02) { fits[t] = s; break; }
  }
  if (!fits[t]) console.log('NO FIT', t);
}
fs.writeFileSync(new URL('../src/fits.json', import.meta.url), JSON.stringify(fits, null, 1));
console.log(fits);
