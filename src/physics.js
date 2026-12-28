// The world: a floor with a real, moving, round opening in it.
// Far from the hole, items rest on one plain slab. Near it, they rest on a ring of wedges whose
// inner edge IS the rim, so tipping, sliding and jamming all come from the physics engine.
import { ITEMS } from './items.js';

export const RADII = [0, .68, .85, 1.05, 1.35, 1.7, 2.1, 2.6, 3.1, 3.7]; // by hole size 1..9
export const DT = 1 / 60;
export const SPEEDS = { Slow: .7, Normal: 1, Fast: 1.5 };
export const topSpeed = r => 2.4 + r * 1.0; // units a second with the thumb fully out, before the speed setting
const SEG = 28, RING_W = 14, THICK = 3;
const FAR = 1, RING = 2, ITEM = 4, WALL = 8;
const g = (member, filter) => ((member << 16) | filter) >>> 0;
const G_FAR = g(ITEM, FAR | ITEM | WALL), G_NEAR = g(ITEM, RING | ITEM | WALL), G_GONE = g(ITEM, 0);

export function shapeDescs(R, type) {
  return ITEMS[type].shapes.map(s => {
    const a = s.a;
    const d = s.k === 'box' ? R.ColliderDesc.roundCuboid(a[0] - .02, a[1] - .02, a[2] - .02, .02)
      : s.k === 'cyl' ? R.ColliderDesc.cylinder(a[1], a[0])
      : s.k === 'cone' ? R.ColliderDesc.cone(a[1], a[0])
      : s.k === 'cap' ? R.ColliderDesc.capsule(a[1], a[0])
      : R.ColliderDesc.ball(a[0]);
    if (s.p) d.setTranslation(...s.p);
    const H = Math.SQRT1_2;
    if (s.ax === 'x') {
      const y = (s.ry || 0) / 2; // lay along x, then turn about y
      d.setRotation({ x: Math.sin(y) * H, y: Math.sin(y) * H, z: Math.cos(y) * H, w: Math.cos(y) * H });
    }
    if (s.ax === 'z') d.setRotation({ x: H, y: 0, z: 0, w: H });
    return d.setFriction(.65).setRestitution(.04).setDensity(s.l ? .02 : 1);
  });
}

export class Sim {
  // level: { w, d, items: [{t,x,y,z,ry}|{t,x,y,z,q}], fits, needs, maxSize }
  constructor(R, level, saved) {
    this.R = R; this.level = level;
    this.world = new R.World({ x: 0, y: -30, z: 0 });
    this.world.timestep = DT;
    this.world.numSolverIterations = 6;
    this.size = saved?.size || 1;
    this.score = saved?.score || 0;
    this.r = this.rGoal = RADII[this.size];
    this.x = saved?.x || 0; this.z = saved?.z || 0;
    this.vx = 0; this.vz = 0;
    this.events = [];
    const fixed = this.world.createRigidBody(R.RigidBodyDesc.fixed());
    const slab = (hx, hy, hz, x, y, z, m) => this.world.createCollider(
      R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setCollisionGroups(g(m, ITEM)).setFriction(m === WALL ? .1 : .8), fixed);
    const W = level.w / 2, D = level.d / 2;
    slab(W + 20, THICK / 2, D + 20, 0, -THICK / 2, 0, FAR);
    slab(1, 40, D + 4, -W - 1, 39, 0, WALL); slab(1, 40, D + 4, W + 1, 39, 0, WALL);
    slab(W + 4, 40, 1, 0, 39, -D - 1, WALL); slab(W + 4, 40, 1, 0, 39, D + 1, WALL);
    this.ring = this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(this.x, 0, this.z));
    this.wedges = [];
    this.cutRing();
    this.items = (saved?.items || level.items).map((it, i) => this.addItem(it, i));
    this.total = level.items.length;
    this.left = this.items.length;
  }
  addItem(it, i) {
    const R = this.R, def = ITEMS[it.t];
    const q = it.q || [0, Math.sin((it.ry || 0) / 2), 0, Math.cos((it.ry || 0) / 2)];
    const body = this.world.createRigidBody(R.RigidBodyDesc.dynamic()
      .setTranslation(it.x, it.y, it.z).setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] })
      .setLinearDamping(.08).setAngularDamping(1.6).setSleeping(true));
    const cols = shapeDescs(R, it.t).map(d => this.world.createCollider(d.setCollisionGroups(G_FAR), body));
    return { i, t: it.t, reach: Math.hypot(def.r, def.h / 2), body, cols, near: false, gone: false, dead: false,
      p: [it.x, it.y, it.z], q: [...q], pp: [it.x, it.y, it.z], pq: [...q], moved: true };
  }
  cutRing() {
    for (const c of this.wedges) this.world.removeCollider(c, false);
    this.wedges = [];
    const ri = this.r / Math.cos(Math.PI / SEG) * .995, ro = this.r + RING_W;
    for (let i = 0; i < SEG; i++) {
      const a = i / SEG * Math.PI * 2, b = (i + 1) / SEG * Math.PI * 2, pts = [];
      for (const t of [a, b]) for (const rr of [ri, ro]) for (const y of [0, -THICK]) pts.push(Math.cos(t) * rr, y, Math.sin(t) * rr);
      const d = this.R.ColliderDesc.convexHull(new Float32Array(pts));
      this.wedges.push(this.world.createCollider(d.setCollisionGroups(g(RING, ITEM)).setFriction(.13).setFrictionCombineRule(this.R.CoefficientCombineRule.Min), this.ring));
    }
  }
  setGroups(it, grp) { for (const c of it.cols) c.setCollisionGroups(grp); }

  // mx, mz: wanted velocity of the hole
  step(mx = 0, mz = 0) {
    const L = this.level, ease = .22;
    this.vx += (mx - this.vx) * ease; this.vz += (mz - this.vz) * ease;
    if (Math.abs(this.vx) + Math.abs(this.vz) < .01) this.vx = this.vz = 0;
    const ox = this.x, oz = this.z;
    this.x = Math.max(-L.w / 2, Math.min(L.w / 2, this.x + this.vx * DT));
    this.z = Math.max(-L.d / 2, Math.min(L.d / 2, this.z + this.vz * DT));
    const dx = this.x - ox, dz = this.z - oz, moving = dx || dz;
    let grew = false;
    if (this.r < this.rGoal) { this.r = Math.min(this.rGoal, this.r + .02); this.cutRing(); grew = true; }
    if (moving) this.ring.setTranslation({ x: this.x, y: 0, z: this.z }, false);

    for (const it of this.items) {
      if (it.dead) continue;
      it.pp[0] = it.p[0]; it.pp[1] = it.p[1]; it.pp[2] = it.p[2];
      it.pq[0] = it.q[0]; it.pq[1] = it.q[1]; it.pq[2] = it.q[2]; it.pq[3] = it.q[3];
      const ex = it.p[0] - this.x, ez = it.p[2] - this.z, dist = Math.hypot(ex, ez);
      if (it.gone) {
        // swallowed: ride along with the hole and slip towards its middle
        const v = it.body.linvel(), room = Math.max(0, this.r - Math.min(it.reach, this.r) * .8);
        const pull = dist > room ? 7 : 1.5;
        it.body.setTranslation({ x: it.p[0] + dx, y: it.p[1], z: it.p[2] + dz }, true);
        it.body.setLinvel({ x: -ex * pull, y: Math.min(v.y, -5), z: -ez * pull }, true);
        continue;
      }
      const edge = this.r + it.reach;
      if (!it.near && dist < edge + 1) { it.near = true; this.setGroups(it, G_NEAR); }
      else if (it.near && dist > edge + 2) { it.near = false; this.setGroups(it, G_FAR); }
      if (it.near && dist < edge + .15 && (moving || grew)) it.body.wakeUp();
      if (it.moved && dist > edge) { // rolling resistance, so round things come to rest
        const v = it.body.linvel();
        if (v.x * v.x + v.y * v.y + v.z * v.z < .04) { const w = it.body.angvel(); it.body.setLinvel({ x: v.x * .9, y: v.y, z: v.z * .9 }, false); it.body.setAngvel({ x: w.x * .9, y: w.y * .9, z: w.z * .9 }, false); }
      }
      // a gentle draw for anything already leaning over the opening
      if (it.near && dist < this.r * .9 && it.p[1] < ITEMS[it.t].h * .6 && !it.body.isSleeping()) {
        const m = it.body.mass() * DT;
        it.body.applyImpulse({ x: -ex / (dist + .2) * 9 * m, y: -8 * m, z: -ez / (dist + .2) * 9 * m }, false);
      }
    }
    this.world.step();
    for (const it of this.items) {
      if (it.dead) continue;
      it.moved = !it.body.isSleeping();
      if (!it.moved) continue;
      const p = it.body.translation(), q = it.body.rotation();
      it.p[0] = p.x; it.p[1] = p.y; it.p[2] = p.z;
      it.q[0] = q.x; it.q[1] = q.y; it.q[2] = q.z; it.q[3] = q.w;
      if (!it.gone && p.y < -.22) this.swallow(it);
      else if (it.gone && p.y < -9) { it.dead = true; this.world.removeRigidBody(it.body); }
    }
  }
  swallow(it) {
    it.gone = true; this.setGroups(it, G_GONE);
    this.left--;
    const pts = POINTS[this.level.fits[it.t]];
    this.score += pts;
    this.events.push({ k: 'eat', it, pts });
    while (this.size < this.level.maxSize && this.score >= this.level.needs[this.size]) {
      this.size++; this.rGoal = RADII[this.size];
      this.events.push({ k: 'size', size: this.size });
    }
    if (this.left === 0) this.events.push({ k: 'done' });
  }
  save() {
    const f = n => Math.round(n * 1000) / 1000;
    return { size: this.size, score: this.score, x: f(this.x), z: f(this.z),
      items: this.items.filter(i => !i.gone).map(i => ({ t: i.t, x: f(i.p[0]), y: f(i.p[1]), z: f(i.p[2]), q: i.q.map(f) })) };
  }
  free() { this.world.free(); }
}
export const POINTS = [0, 1, 2, 4, 7, 12, 18, 26, 36, 50]; // by the size an item needs

// Score needed to leave each size. Always well under what already fits, so no level can get stuck.
export function growth(items, fits) {
  const avail = Array(11).fill(0);
  let maxFit = 1;
  for (const it of items) { const f = fits[it.t]; maxFit = Math.max(maxFit, f); for (let s = f; s < 11; s++) avail[s] += POINTS[f]; }
  const maxSize = Math.min(9, maxFit + 1), needs = [0];
  for (let s = 1; s < maxSize; s++) needs[s] = Math.max(1, Math.round(Math.min(avail[s] * .85, Math.max(avail[s] * ([0, .14, .28, .4][s] || .5), (needs[s - 1] || 0) * 1.35))));
  return { needs, maxSize };
}
