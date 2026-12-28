// Plays levels without a screen. 1) nothing topples before you touch it. 2) every item can be collected.
import R from '@dimforge/rapier3d-compat';
import { Sim, topSpeed } from '../src/physics.js'; import { makeLevel } from '../src/levels.js';
await R.init();
const [from, to] = [+(process.argv[2] || 1), +(process.argv[3] || 16)]; let bad = 0;
for (let n = from; n <= to; n++) {
  const lv = makeLevel(n), t0 = performance.now();
  // stand still, everything awake, 6 seconds
  const still = new Sim(R, lv); for (const i of still.items) i.body.wakeUp();
  for (let i = 0; i < 360; i++) { if (i % 60 === 0) for (const it of still.items) it.body.wakeUp(); still.step(); }
  const drift = still.items.map((it, i) => Math.hypot(it.p[0] - lv.items[i].x, it.p[1] - lv.items[i].y, it.p[2] - lv.items[i].z));
  const who = still.items.filter((it, i) => drift[i] > .3 || it.gone).slice(0, 6).map(it => it.t + drift[it.i].toFixed(1) + "/y" + lv.items[it.i].y.toFixed(1)).join(" "); if (who) console.log("     moved:", n, who);
  const fell = drift.filter(x => x > .3).length + still.items.filter(i => i.gone).length; still.free();
  // autopilot: go under the nearest item that fits, circle a little
  const sim = new Sim(R, lv); let s = 0, worst = 0, slow = 0, frames = 0, tgt = null, since = 0, lastT = 0; const max = 60 * 60 * 10, tall = Math.max(...lv.items.map(i => i.y));
  while (sim.left && s < max) {
    if (!tgt || tgt.gone || since > 240) {
      if (since > 240 && tgt) tgt.avoid = s + 1800;
      const skip = since > 240 ? tgt : null; since = 0; let b = 1e9; tgt = null;
      for (const it of sim.items) if (!it.gone && !(it.avoid > s) && lv.fits[it.t] <= sim.size) { const q = Math.hypot(it.p[0] - sim.x, it.p[2] - sim.z) + it.p[1] * .3; if (q < b) { b = q; tgt = it; } }
      if (!tgt) tgt = skip || sim.items.find(i => !i.gone);
    }
    const a = s / 60 * 3, k = .3 * sim.r * Math.abs(Math.sin(s / 47)), gx = tgt.p[0] + Math.cos(a) * k - sim.x, gz = tgt.p[2] + Math.sin(a) * k - sim.z, D = Math.hypot(gx, gz) || 1, sp = Math.min(topSpeed(sim.r), D * 5);
    const f0 = performance.now(); sim.step(gx / D * sp, gz / D * sp); const f = performance.now() - f0; worst = Math.max(worst, f); if (f > 6) slow++; frames++; s++; since++; for (const e of sim.events) if (e.k === 'eat') { if (s - lastT > 480) console.log(`     slow: ${n} ${e.it.t} took ${((s - lastT) / 60).toFixed(0)}s at size ${sim.size}, ${sim.left} left`); lastT = s; } sim.events.length = 0;
  }
  if (sim.left) console.log('     stuck:', n, 'r', sim.r, 'hole', sim.x.toFixed(1), sim.z.toFixed(1), 'tgt', tgt?.t, tgt?.p.map(v => v.toFixed(2)), 'near:', sim.items.filter(i => !i.gone && Math.hypot(i.p[0] - sim.x, i.p[2] - sim.z) < sim.r + i.reach).map(i => `${i.t} y${i.p[1].toFixed(2)} d${Math.hypot(i.p[0] - sim.x, i.p[2] - sim.z).toFixed(2)} sleep${i.body.isSleeping()}`).join('; '));
  const lost = sim.items.filter(i => !i.gone);
  const ok = !fell && !lost.length && sim.size === lv.maxSize; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${n} ${lv.theme.name}: ${lv.items.length} items, tallest ${tall.toFixed(1)}, ${lv.w.toFixed(0)}x${lv.d.toFixed(0)}, moved-at-rest ${fell}, left ${lost.length}${lost.length ? ' (' + lost.slice(0, 5).map(i => i.t + '@' + i.p.map(v => v.toFixed(1))) + ')' : ''}, size ${sim.size}/${lv.maxSize}, ${(s / 60).toFixed(0)}s play, worst step ${worst.toFixed(1)}ms, >6ms ${slow}/${frames}, needs ${lv.needs.slice(1)}`);
  sim.free();
}
process.exit(bad ? 1 : 0);
