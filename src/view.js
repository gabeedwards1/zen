import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { model } from './models.js';
import { ITEMS } from './items.js';

const FLOORS = { // painter, repeat size in world units, surround colour, sky
  walnut:  [(x, w) => planks(x, w, ['#7a4a30', '#83513a', '#744429', '#8a573c'], '#4d2c1b', 4), 12, '#3e2418'],
  oak:     [(x, w) => planks(x, w, ['#d9ab72', '#e0b47c', '#d2a168', '#dcb07a'], '#b07f4b', 4), 12, '#8f6137'],
  lane:    [(x, w) => planks(x, w, ['#e4bd84', '#ddb277', '#ebc792', '#e0b67d', '#d8ab6f', '#e8c38c', '#dfb47b', '#e5be88'], '#bf9157', 8), 10, '#4a3a6b'],
  gingham: [(x, w) => { x.fillStyle = '#fbf8f0'; x.fillRect(0, 0, w, w); x.fillStyle = 'rgba(92,150,200,.42)'; for (let i = 0; i < 4; i++) { x.fillRect(i * w / 4, 0, w / 8, w); x.fillRect(0, i * w / 4, w, w / 8); } grain(x, w, .05); }, 9, '#7fa6c6'],
  marble:  [(x, w) => { x.fillStyle = '#ecd9da'; x.fillRect(0, 0, w, w); for (let i = 0; i < 26; i++) { x.strokeStyle = i % 2 ? 'rgba(255,255,255,.5)' : 'rgba(190,140,150,.2)'; x.lineWidth = 1 + rnd() * 7; let a = rnd() * w, b = rnd() * w; x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 6; k++) x.lineTo(a += rnd() * 90 - 25, b += rnd() * 90 - 25); x.stroke(); } }, 16, '#c08e98'],
  carpet:  [(x, w) => { x.fillStyle = '#6f9fb8'; x.fillRect(0, 0, w, w); grain(x, w, .2, 26000); x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 12; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.beginPath(); x.arc(w / 4 + i * w / 2, w / 4 + j * w / 2, w / 7, 0, 7); x.stroke(); } }, 11, '#47708a'],
  grass:   [(x, w) => { x.fillStyle = '#76ad4a'; x.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { const a = rnd() * w, b = rnd() * w; x.strokeStyle = ['rgba(130,190,80,.5)', 'rgba(80,130,50,.45)', 'rgba(165,210,100,.35)'][i % 3]; x.lineWidth = 1.5; x.beginPath(); x.moveTo(a, b); x.lineTo(a + rnd() * 6 - 3, b - 5 - rnd() * 8); x.stroke(); } }, 11, '#4c7a31'],
  tile:    [(x, w) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#dfe9e4' : '#c3d8d1'; x.fillRect(i * w / 4, j * w / 4, w / 4, w / 4); } x.strokeStyle = 'rgba(120,150,145,.5)'; x.lineWidth = 4; for (let i = 0; i < 4; i++) { x.strokeRect(i * w / 4, -5, w / 4, w + 10); x.strokeRect(-5, i * w / 4, w + 10, w / 4); } }, 10, '#7d9c95'],
};
let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
function grain(x, w, a, n = 9000) { for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * .7})`; x.fillRect(rnd() * w, rnd() * w, 2, 2); } }
function planks(x, w, cols, line, n) {
  const h = w / n;
  cols = Array.from({ length: n }, (_, i) => cols[i % cols.length]);
  cols.forEach((c, i) => {
    x.save(); x.beginPath(); x.rect(0, i * h, w, h); x.clip(); x.fillStyle = c; x.fillRect(0, i * h, w, h);
    for (let k = 0; k < 16; k++) { x.strokeStyle = k % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,235,200,.08)'; x.lineWidth = 1 + rnd() * 4; const y = (i + rnd()) * h, d = rnd() * 14 - 7; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + d, w * .7, y - d, w, y); x.stroke(); }
    x.restore(); x.fillStyle = line; x.fillRect(0, i * h, w, 3); x.fillRect((i * .37 % 1) * w, i * h, 3, h);
  });
}

export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(36, 1, .5, 140);
    const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.scene.environmentIntensity = .55;
    this.sun = new THREE.DirectionalLight('#fff1da', 2.15); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03; this.sun.shadow.radius = 3;
    this.scene.add(this.sun, this.sun.target);
    this.hole = { value: new THREE.Vector3(0, 0, 1) };
    // hole: well, rim, progress
    const well = new THREE.CylinderGeometry(1.004, .93, 1, 72, 14, true); const P = well.attributes.position, c = new Float32Array(P.count * 3), a = new THREE.Color('#34506e'), b = new THREE.Color('#04070d');
    for (let i = 0; i < P.count; i++) a.clone().lerp(b, Math.pow(.5 - P.getY(i), .27)).toArray(c, i * 3);
    well.setAttribute('color', new THREE.BufferAttribute(c, 3)); well.translate(0, -.5, 0);
    this.well = new THREE.Mesh(well, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false }));
    this.pit = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#04070d' }));
    this.rim = new THREE.Mesh(new THREE.LatheGeometry([[1, -.3], [1, .02], [1.02, .035], [1.15, .035], [1.17, .02], [1.17, -.02]].map(p => new THREE.Vector2(...p)), 72), new THREE.MeshStandardMaterial({ color: '#f2f4f7', roughness: .3, metalness: .1, side: THREE.DoubleSide })); this.rim.receiveShadow = true;
    this.arc = new THREE.Mesh(new THREE.RingGeometry(1.21, 1.33, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { p: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float p;varying vec2 v;void main(){float a=fract(atan(-v.x,v.y)/6.2831853+1.);bool on=a<p;vec3 c=on?mix(vec3(1.,.48,.16),vec3(1.,.83,.25),a):vec3(0.);gl_FragColor=vec4(c,on?1.:.16);}' }));
    this.burst = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false })); this.burstT = 9;
    const tri = new THREE.Shape([[0, .32], [-.26, -.16], [0, -.04], [.26, -.16]].map(p => new THREE.Vector2(...p)));
    this.arrow = new THREE.Mesh(new THREE.ShapeGeometry(tri).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    // where something tall stands in front of the hole, its outline still shows through
    this.ghost = new THREE.Mesh(new THREE.RingGeometry(1, 1.17, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .6, depthWrite: false, depthFunc: THREE.GreaterDepth })); this.ghost.renderOrder = 5;
    this.scene.add(this.ghost, this.well, this.pit, this.rim, this.arc, this.burst, this.arrow);
    this.dist = 18; this.high = 0; this.floors = []; this.batches = {}; this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  floorMat(o) {
    const m = new THREE.MeshStandardMaterial({ roughness: .82, envMapIntensity: .5, ...o });
    m.onBeforeCompile = s => {
      s.uniforms.uHole = this.hole;
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vHP;\nvoid main() {\n vHP = (modelMatrix * vec4(position, 1.)).xz;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uHole; varying vec2 vHP;\nvoid main() {\n if (distance(vHP, uHole.xy) < uHole.z) discard;');
    };
    return m;
  }
  load(sim) {
    this.clear(); this.sim = sim; const L = sim.level, [paint, size, edge] = FLOORS[L.theme.floor];
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024; sd = 11; paint(cv.getContext('2d'), 1024);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    const w = L.w + 2, d = L.d + 2; t.repeat.set(w / size, d / size);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), this.floorMat({ map: t }));
    const out = new THREE.Mesh(new THREE.PlaneGeometry(w + 90, d + 90).rotateX(-Math.PI / 2).translate(0, -.03, 0), this.floorMat({ color: edge }));
    top.receiveShadow = out.receiveShadow = true; this.floors = [top, out]; this.scene.add(top, out); this.scene.background = new THREE.Color(edge);
    const n = {}; for (const it of sim.items) n[it.t] = (n[it.t] || 0) + 1;
    for (const type in n) {
      let share; const meshes = model(type).map(({ geo, mat }) => { const m = new THREE.InstancedMesh(geo, mat, n[type]); if (share) m.instanceMatrix = share; else { share = m.instanceMatrix; share.setUsage(THREE.DynamicDrawUsage); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); return m; });
      this.batches[type] = { meshes, list: sim.items.filter(i => i.t === type) };
    }
    this.cx = sim.x; this.cz = sim.z; this.high = 0; this.dist = 15.5 + sim.r * 6; this.arcP = 0;
  }
  clear() { for (const f of this.floors) { this.scene.remove(f); f.geometry.dispose(); f.material.map?.dispose(); f.material.dispose(); } this.floors = []; for (const k in this.batches) for (const m of this.batches[k].meshes) { this.scene.remove(m); m.dispose(); } this.batches = {}; this.sim = null; }
  sizeUp() { this.burstT = 0; }
  // k: how far we are between the last two physics steps (0..1)
  frame(dt, k, hx, hz) {
    const s = this.sim; if (!s) return; const r = s.r;
    this.hole.value.set(hx, hz, r);
    for (const o of [this.well, this.rim, this.arc, this.pit]) o.position.set(hx, 0, hz);
    this.well.scale.set(r, 5 + r * 2, r); this.pit.position.y = -(5 + r * 2) + .01; this.pit.scale.setScalar(r); this.rim.scale.set(r, 1, r); this.arc.scale.set(r, 1, r); this.arc.position.y = .012; this.ghost.position.set(hx, .05, hz); this.ghost.scale.set(r, 1, r);
    const L = s.level, a = L.needs[s.size - 1] || 0, b = L.needs[s.size], want = s.size >= L.maxSize ? 1 : Math.min(1, (s.score - a) / (b - a));
    this.arcP += (want - this.arcP) * Math.min(1, dt * 9); this.arc.material.uniforms.p.value = this.arcP;
    // step back when there is something tall close by
    let tall = 0; for (const it of s.items) if (!it.gone && Math.abs(it.p[0] - hx) < 7 && it.p[2] - hz < 9 && it.p[2] - hz > -7) tall = Math.max(tall, it.p[1] + ITEMS[it.t].h / 2);
    this.high += (tall - this.high) * Math.min(1, dt * 1.6);
    const dist = 15.5 + r * 6 + Math.max(0, this.high - 1.5) * 1.05; this.dist += (dist - this.dist) * Math.min(1, dt * 2.5);
    const f = Math.min(1, dt * 14); this.cx += (hx - this.cx) * f; this.cz += (hz - this.cz) * f;
    const tilt = 1.1, D = this.dist, tz = this.cz + D * .035;
    this.cam.position.set(this.cx, Math.sin(tilt) * D, tz + Math.cos(tilt) * D); this.cam.lookAt(this.cx, 0, tz);
    const half = D * .42; const sc = this.sun.shadow.camera; if (Math.abs((this.half || 0) - half) > .4) { this.half = half; sc.left = sc.bottom = -half; sc.right = sc.top = half; sc.near = 1; sc.far = 90; sc.updateProjectionMatrix(); }
    const g = half * 2 / 2048 * 8, sx = Math.round(this.cx / g) * g, sz = Math.round(this.cz / g) * g; this.sun.position.set(sx - 13, 34, sz - 8); this.sun.target.position.set(sx, 0, sz);
    // items in view
    const vh = D * .36, vw = vh * Math.max(.6, this.cam.aspect) + 3, m4 = View.m, q = View.q, q2 = View.q2, p = View.p, one = View.one; this.seen = 0; let near = null, nd = 1e9;
    for (const t in this.batches) {
      const B = this.batches[t]; let n = 0; const im = B.meshes[0];
      for (const it of B.list) {
        if (it.dead) continue;
        const dx = it.p[0] - hx, dz = it.p[2] - hz;
        if (!it.gone) { const e = dx * dx + dz * dz; if (L.fits[t] <= s.size && e < nd) { nd = e; near = it; } }
        if (Math.abs(dx) > vw + it.reach + 1 || dz < -vh - 6 || dz > vh + 6 + it.p[1]) continue;
        if (it.moved && k < 1) { p.set(it.pp[0] + (it.p[0] - it.pp[0]) * k, it.pp[1] + (it.p[1] - it.pp[1]) * k, it.pp[2] + (it.p[2] - it.pp[2]) * k); q.fromArray(it.pq); q2.fromArray(it.q); q.slerp(q2, k); }
        else { p.fromArray(it.p); q.fromArray(it.q); }
        m4.compose(p, q, one); im.setMatrixAt(n++, m4);
      }
      for (const m of B.meshes) { m.count = n; m.visible = n > 0; }
      im.instanceMatrix.needsUpdate = true; im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16);
    }
    // quiet pointer to the nearest thing that fits, only when it is a way off
    const far = near && nd > (r + 4) ** 2, A = this.arrow; A.material.opacity += ((far ? .8 : 0) - A.material.opacity) * Math.min(1, dt * 4); A.visible = A.material.opacity > .02;
    if (near) { const an = Math.atan2(near.p[0] - hx, near.p[2] - hz); A.rotation.y = an + Math.PI; const R = r * 1.33 + .55; A.position.set(hx + Math.sin(an) * R, .05, hz + Math.cos(an) * R); A.scale.setScalar(.8 + r * .3); }
    this.burstT += dt; const u = this.burstT / .7; this.burst.visible = u < 1; if (u < 1) { const e = 1 - (1 - u) ** 3; this.burst.position.set(hx, .06, hz); this.burst.scale.setScalar(r * (1.2 + e * 2.2)); this.burst.material.opacity = (1 - u) * .8; }
    this.r.render(this.scene, this.cam);
  }
  screen(x, y, z) { const v = View.p.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }
}
View.m = new THREE.Matrix4(); View.q = new THREE.Quaternion(); View.q2 = new THREE.Quaternion(); View.p = new THREE.Vector3(); View.one = new THREE.Vector3(1, 1, 1);
