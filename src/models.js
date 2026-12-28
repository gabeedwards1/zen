// How every item looks. All shapes and textures are made here in code; nothing is downloaded.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const C = c => new THREE.Color(c);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noise = (x, y, z) => (Math.sin(x * 3.1 + y * 1.7) + Math.sin(y * 4.3 - z * 2.9) + Math.sin(z * 3.7 + x * 2.3)) / 3;
const mix = (a, b, t) => C(a).lerp(C(b), Math.max(0, Math.min(1, t)));

// ---- textures
function tex(w, h, draw, color = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const fill = (x, w, h, c) => { x.fillStyle = c; x.fillRect(0, 0, w, h); };
const blob = (x, cx, cy, rx, ry, c, rot = 0) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, 7); x.fill(); };
const speck = (x, w, h, n, cols, a, b) => { for (let i = 0; i < n; i++) { const r = a + rnd() * (b - a); blob(x, rnd() * w, rnd() * h, r, r * (.6 + rnd() * .6), cols[i % cols.length], rnd() * 3); } };
const text = (x, s, cx, cy, size, c, font = '900', stroke) => { x.font = `${font} ${size}px "Arial Rounded MT Bold", ui-rounded, "Avenir Next", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; if (stroke) { x.lineWidth = size * .16; x.strokeStyle = stroke; x.lineJoin = 'round'; x.strokeText(s, cx, cy); } x.fillStyle = c; x.fillText(s, cx, cy); };

// ---- geometry helpers. g(geometry, colour | (pos, normal) => colour, {p, r, s}) gives a paintable piece
function g(geo, col = '#fff', o = {}) {
  geo = geo.clone();
  if (o.s) geo.scale(...(Array.isArray(o.s) ? o.s : [o.s, o.s, o.s]));
  if (o.r) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.r, o.order || 'XYZ')));
  if (o.p) geo.translate(...o.p);
  if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  for (const k in geo.attributes) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
  const P = geo.attributes.position, N = geo.attributes.normal, a = new Float32Array(P.count * 3);
  const p = new THREE.Vector3(), n = new THREE.Vector3(), fixed = typeof col === 'function' ? null : C(col);
  for (let i = 0; i < P.count; i++) { const c = fixed || col(p.fromBufferAttribute(P, i), n.fromBufferAttribute(N, i)); (c.isColor ? c : C(c)).toArray(a, i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
const warp = (geo, f) => { // move points, then relight smoothly (seams welded by position)
  const P = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); f(v); P.setXYZ(i, v.x, v.y, v.z); }
  const w = geo.clone(); w.deleteAttribute('uv'); w.deleteAttribute('normal'); if (w.attributes.color) w.deleteAttribute('color');
  const m = mergeVertices(w, 1e-4); m.computeVertexNormals(); const map = new Map(), key = (A, i) => `${Math.round(A.getX(i) * 1e3)},${Math.round(A.getY(i) * 1e3)},${Math.round(A.getZ(i) * 1e3)}`;
  for (let i = 0; i < m.attributes.position.count; i++) map.set(key(m.attributes.position, i), i);
  for (let i = 0; i < P.count; i++) { const j = map.get(key(P, i)); if (j !== undefined) geo.attributes.normal.setXYZ(i, m.attributes.normal.getX(j), m.attributes.normal.getY(j), m.attributes.normal.getZ(j)); }
  return geo;
};
const sph = (r, a = 24, b = 16) => new THREE.SphereGeometry(r, a, b);
const cylg = (r1, r2, h, s = 28, open = false) => new THREE.CylinderGeometry(r1, r2, h, s, 1, open);
const rbox = (w, h, d, r = .06, s = 2) => new RoundedBoxGeometry(w, h, d, s, r);
const tor = (R, r, a = 10, b = 32) => new THREE.TorusGeometry(R, r, a, b).rotateX(Math.PI / 2);
const lathe = (pts, s = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], .0001), p[1])), s);
const smooth = (pts, n = 24) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(n).map(p => [p.x, p.y]);
const puck = (r, h, b, s = 32) => lathe([[0, -h / 2], [r - b, -h / 2], [r - b * .3, -h / 2 + b * .3], [r, -h / 2 + b], [r, h / 2 - b], [r - b * .3, h / 2 - b * .3], [r - b, h / 2], [0, h / 2]], s);
const tube = (pts, r, n = 20, k = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, k);
const disc = (r, y, s = 32) => new THREE.CircleGeometry(r, s).rotateX(-Math.PI / 2).translate(0, y, 0);

// ---- materials
const M = {};
const std = (rough, o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, metalness: 0, envMapIntensity: .75, ...o });
function mats() {
  M.matte = std(.85); M.satin = std(.5); M.gloss = std(.22, { clearcoat: .6, clearcoatRoughness: .15 });
  M.china = std(.12, { clearcoat: 1, clearcoatRoughness: .05 }); M.metal = std(.28, { metalness: 1, envMapIntensity: 1.1 });
  M.fuzz = std(1, { sheen: .8, sheenRoughness: .6, sheenColor: C('#fff2dd') });
}
const T = (map, rough = .5, o = {}) => std(rough, { map, ...o });
const TAU = Math.PI * 2;

// shared bits
const rice = () => tex(128, 128, (x, w, h) => { fill(x, w, h, '#f4f0e4'); for (let i = 0; i < 260; i++) blob(x, rnd() * w, rnd() * h, 6, 2.8, i % 3 ? '#fffdf6' : '#e2dccb', rnd() * 3); });
const crumb = (a, b, c) => tex(256, 256, (x, w, h) => { fill(x, w, h, a); speck(x, w, h, 500, [b, c, a], 1, 5); });
const peel = () => tex(128, 128, (x, w, h) => { fill(x, w, h, '#999'); speck(x, w, h, 300, ['#777', '#6a6a6a', '#aaa'], 1.5, 3.2); }, false);

// Each maker returns [[geometry, material], ...] centred like the physics shape
const make = {
  maki() {
    const face = tex(256, 256, (x, w) => {
      fill(x, w, w, '#12241a'); blob(x, 128, 128, 116, 116, '#f3eee0');
      for (let i = 0; i < 420; i++) { const a = rnd() * TAU, r = 58 + rnd() * 54; blob(x, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 8, 3.6, i % 3 ? '#fffdf5' : '#dcd5c2', rnd() * 3); }
      blob(x, 128, 128, 58, 56, '#f4efe0'); blob(x, 108, 116, 36, 40, '#f58a55'); for (let i = 0; i < 4; i++) { x.strokeStyle = '#ffc9a5'; x.lineWidth = 4; x.beginPath(); x.moveTo(80 + i * 14, 92); x.lineTo(92 + i * 14, 148); x.stroke(); }
      blob(x, 156, 108, 24, 28, '#7fb64a'); blob(x, 158, 108, 15, 19, '#d7e8a0'); blob(x, 146, 156, 27, 21, '#f7cf4d'); blob(x, 142, 152, 14, 9, '#ffe48a');
    });
    const cap = T(face, .55), nori = tex(128, 64, (x, w, h) => { fill(x, w, h, '#17291d'); speck(x, w, h, 260, ['#0c1811', '#24402c', '#1d3525'], 1, 4); });
    return [[g(cylg(.44, .44, .54, 32, true)), T(nori, .5)], [mergeGeometries([g(disc(.43, .28)), g(disc(.43, -.28).rotateX(Math.PI))]), cap], [g(tor(.415, .03, 6, 32), '#1a2f21', { p: [0, .262, 0] }), M.satin]];
  },
  nigiri(topTex, col, rough = .3) {
    const r = warp(rbox(.92, .34, .5, .15, 3), v => { v.y += noise(v.x * 5, v.y * 5, v.z * 5) * .012; });
    const top = warp(new THREE.BoxGeometry(1.04, .2, .54, 16, 3, 8), v => { const e = Math.pow(Math.abs(v.x) / .52, 3), k = Math.pow(Math.abs(v.z) / .27, 4); v.y += .06 - e * .13 - k * .07; v.x *= 1 - k * .05; });
    return [[g(r, '#fff', { p: [0, -.11, 0] }), T(rice(), .7)], [g(top, '#fff', { p: [0, .12, 0] }), T(topTex, rough, { clearcoat: .5, clearcoatRoughness: .25 })]];
  },
  salmon() { return make.nigiri(tex(256, 128, (x, w, h) => { fill(x, w, h, '#f9793a'); x.strokeStyle = '#ffd2ae'; for (let i = -2; i < 12; i++) { x.lineWidth = 5 + rnd() * 3; x.beginPath(); x.moveTo(i * 26, 0); x.quadraticCurveTo(i * 26 + 26, 64, i * 26 + 10, 128); x.stroke(); } })); },
  tuna() { return make.nigiri(tex(256, 128, (x, w, h) => { fill(x, w, h, '#b3152a'); for (let i = 0; i < 16; i++) { x.strokeStyle = i % 2 ? 'rgba(225,70,80,.55)' : 'rgba(120,5,22,.5)'; x.lineWidth = 3 + rnd() * 5; x.beginPath(); x.moveTo(i * 18, 0); x.lineTo(i * 18 + 24, 128); x.stroke(); } })); },
  tamago() {
    const p = make.nigiri(tex(128, 64, (x, w, h) => { fill(x, w, h, '#f9cb3e'); speck(x, w, h, 40, ['#ffe07a', '#f0b52a', '#e9a828'], 2, 8); }), 0, .5);
    p.push([g(rbox(.17, .585, .575, .04), '#16281c', { p: [0, -.01, 0] }), M.satin]); return p;
  },
  strawberry() {
    const t = tex(256, 256, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f6d3b0'); gr.addColorStop(.14, '#ee3a35'); gr.addColorStop(1, '#d00f22'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
      for (let j = 0; j < 9; j++) for (let i = 0; i < 12; i++) { const cx = (i + (j % 2) / 2 + .25) * w / 12, cy = 44 + j * 23; blob(x, cx, cy, 5.5, 7, '#9c0a18'); blob(x, cx, cy, 3, 4.6, '#ffd874'); }
    });
    const body = lathe(smooth([[.02, -.4], [.16, -.36], [.31, -.14], [.38, .08], [.31, .24], [.14, .3], [0, .29]], 16), 24);
    const leaf = []; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; leaf.push(g(new THREE.ConeGeometry(.075, .3, 5), i % 2 ? '#3f9a35' : '#57b344', { s: [1, 1, .35], r: [0, 0, -1.75], p: [.15, 0, 0] }).rotateY(a).translate(0, .3, 0)); }
    leaf.push(g(cylg(.022, .03, .14, 6), '#6fae4a', { p: [0, .35, 0] }));
    return [[g(body), T(t, .3, { clearcoat: .7, clearcoatRoughness: .2 })], [mergeGeometries(leaf), M.satin]];
  },
  tomato() {
    const parts = [g(sph(.35, 24, 16), (p) => mix('#e0261b', '#f2572f', p.y * 2))], l = [];
    for (let i = 0; i < 5; i++) l.push(g(new THREE.ConeGeometry(.04, .25, 4), '#4c9a3a', { s: [1, 1, .4], r: [0, 0, -1.8], p: [.12, 0, 0] }).rotateY(i / 5 * TAU).translate(0, .345, 0));
    l.push(g(cylg(.016, .02, .1, 5), '#5da646', { p: [0, .38, 0] })); return [[parts[0], M.gloss], [mergeGeometries(l), M.satin]];
  },
  macaron() {
    const shell = lathe(smooth([[.4, -.06], [.41, -.04], [.38, .04], [.24, .11], [.0, .12]], 12), 28), f = [];
    const foot = p => mix('#f3a0b5', '#fbc3d0', .5 + noise(p.x * 9, p.y * 20, p.z * 9));
    f.push(g(shell, '#f58fab', { p: [0, .09, 0] }), g(shell, '#f58fab', { r: [Math.PI, 0, 0], p: [0, -.09, 0] }));
    const ruff = warp(tor(.375, .035, 6, 56), v => { const a = Math.atan2(v.z, v.x); const k = 1 + .02 * Math.sin(a * 28); v.x *= k; v.z *= k; });
    f.push(g(ruff, foot, { p: [0, .045, 0] }), g(ruff, foot, { p: [0, -.045, 0] })); return [[mergeGeometries(f), M.satin], [g(cylg(.36, .36, .09, 28, true), '#fff1e6'), M.satin]];
  },
  cookie() {
    const f = [g(warp(puck(.45, .17, .07, 36), v => { const r = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x); v.x *= 1 + .025 * Math.sin(a * 5) * r; v.z *= 1 + .025 * Math.sin(a * 7) * r; if (v.y > 0) v.y += .02 * noise(v.x * 5, 0, v.z * 5); }), p => mix('#c98a45', '#e3b06c', .5 + noise(p.x * 6, p.y * 4, p.z * 6) * .6))];
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .1 + (i % 4) * .085; f.push(g(sph(.055 + (i % 3) * .012, 7, 5), i % 4 ? '#4a2614' : '#5d331c', { s: [1, .6, 1], p: [Math.cos(a) * r, .085, Math.sin(a) * r] })); }
    return [[mergeGeometries(f), M.matte]];
  },
  cheese() {
    const t = tex(128, 128, (x, w, h) => { fill(x, w, h, '#fbc02d'); for (const [a, b, r] of [[30, 34, 13], [84, 24, 9], [98, 78, 15], [46, 90, 11], [16, 72, 6], [66, 56, 7]]) { blob(x, a, b, r, r, '#d9930f'); blob(x, a + r * .12, b + r * .18, r * .82, r * .8, '#eba91c'); } });
    return [[g(rbox(.62, .62, .62, .05)), T(t, .45)]];
  },
  block() {
    const cols = ['#e5483b', '#2f7fd6', '#f3b72f', '#39a55c', '#8d5bc9', '#ef7d2b'], L = 'AZBEN3';
    const t = tex(384, 256, (x) => { for (let i = 0; i < 6; i++) { const u = i % 3 * 128, v = (i / 3 | 0) * 128; x.save(); x.translate(u, v); fill(x, 128, 128, '#ecd0a0'); x.strokeStyle = 'rgba(170,120,60,.35)'; x.lineWidth = 2; for (let k = 0; k < 7; k++) { x.beginPath(); x.moveTo(0, k * 20 + 5); x.bezierCurveTo(40, k * 20, 80, k * 20 + 14, 128, k * 20 + 4); x.stroke(); } x.strokeStyle = cols[i]; x.lineWidth = 11; x.strokeRect(12, 12, 104, 104); text(x, L[i], 64, 68, 78, cols[i]); x.restore(); } });
    return [[atlas(rbox(.7, .7, .7, .045), 3, 2), T(t, .5)]];
  },
  marble() {
    const t = tex(256, 128, (x, w, h) => { fill(x, w, h, '#2a7fd0'); for (let i = 0; i < 6; i++) { x.strokeStyle = ['#e9f6ff', '#ffd34d', '#0f4f9d'][i % 3]; x.lineWidth = 9; x.beginPath(); x.moveTo(i * 44, 0); x.bezierCurveTo(i * 44 + 70, 40, i * 44 - 40, 90, i * 44 + 30, 128); x.stroke(); } });
    return [[g(sph(.3, 24, 16)), T(t, .05, { clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.2 })]];
  },
  egg() { return [[g(warp(sph(.42, 28, 20).rotateZ(Math.PI / 2), v => { v.x *= v.x > 0 ? 1.28 : 1.1; if (v.x > 0) { const k = 1 - v.x * .22; v.y *= k; v.z *= k; } }), p => mix('#f0c8a0', '#e8b98c', .5 + noise(p.x * 14, p.y * 14, p.z * 14))), M.satin]]; },
  dango() { const s = sph(.25, 20, 14); return [[mergeGeometries([g(s, '#f29bb8', { p: [-.68, 0, 0] }), g(s, '#fbf4e4', { p: [-.2, 0, 0] }), g(s, '#9cc56a', { p: [.28, 0, 0] })]), std(.35, { clearcoat: .4 })], [g(cylg(.03, .03, 1.95, 6), '#d9b077', { r: [0, 0, Math.PI / 2], p: [.08, 0, 0] }), M.matte]]; },
  lemon() { return [[g(warp(sph(.45, 28, 18).rotateZ(Math.PI / 2), v => { const u = v.x / .45; v.x = u * .5 + Math.sign(u) * Math.pow(Math.abs(u), 9) * .15; }), p => mix('#f7d21c', '#e9c414', Math.abs(p.x) * 1.5)), std(.4, { bumpMap: peel(), bumpScale: 1.2, clearcoat: .3 })]]; },
  apple() {
    const b = lathe(smooth([[0, -.42], [.16, -.53], [.34, -.5], [.58, -.2], [.66, .14], [.54, .44], [.3, .54], [.12, .48], [0, .36]], 26), 32);
    const t = tex(256, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d9b33c'); gr.addColorStop(.12, '#c92a26'); gr.addColorStop(.75, '#b8141f'); gr.addColorStop(1, '#cf8a35'); x.fillStyle = gr; x.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { x.strokeStyle = i % 2 ? 'rgba(245,190,80,.22)' : 'rgba(120,0,15,.22)'; x.lineWidth = 1 + rnd() * 2; const a = rnd() * w, y = 20 + rnd() * 120; x.beginPath(); x.moveTo(a, y); x.lineTo(a + 4 - rnd() * 8, y + 40 + rnd() * 70); x.stroke(); } });
    t.flipY = true; return [[g(b), T(t, .25, { clearcoat: .7, clearcoatRoughness: .15 })], [mergeGeometries([g(tube([[0, .34, 0], [.02, .5, 0], [.09, .66, .02]], .03, 8, 6), '#5b3a1e'), g(sph(.16, 10, 6), '#4f9d3c', { s: [1.3, .14, .6], r: [0, .4, .35], p: [.24, .6, .06] })]), M.satin]];
  },
  orange() { return [[g(sph(.64, 32, 22), p => mix('#f58a12', '#ef7a08', .5 + p.y)), std(.42, { bumpMap: rep(peel(), 3, 2), bumpScale: 1.6, clearcoat: .35, clearcoatRoughness: .4 })], [mergeGeometries([g(cylg(.05, .07, .04, 8), '#6e8b3a', { p: [0, .635, 0] })]), M.matte]]; },
  tennis() {
    const t = tex(512, 256, (x, w, h) => { fill(x, w, h, '#cfe23a'); speck(x, w, h, 1500, ['#dcee56', '#bfd22c', '#d6e848'], .8, 2.2); x.strokeStyle = '#f7f7ee'; x.lineWidth = 11; x.beginPath(); for (let i = 0; i <= 128; i++) { const u = i / 128 * TAU, y = h / 2 + Math.sin(u * 2) * h * .27; i ? x.lineTo(i * 4, y) : x.moveTo(0, y); } x.stroke(); });
    return [[g(sph(.6, 28, 20)), T(t, 1, { sheen: .6, sheenColor: C('#f4ffb0') })]];
  },
  donut() {
    const f = [g(tor(.5, .25, 14, 36), p => mix('#d79a55', '#efc68b', 1 - Math.abs(p.y) * 5), { s: [1.03, .95, 1.03] })];
    const ice = warp(tor(.5, .262, 14, 66), v => { const a = Math.atan2(v.z, v.x), lim = .02 + .05 * Math.sin(a * 6) + .03 * Math.sin(a * 11); if (v.y < lim) { const r = Math.hypot(v.x, v.z), k = (.5 + (r - .5) * .8) / r; v.x *= k; v.z *= k; v.y = Math.max(v.y * .6, lim - .1); } });
    const spr = [], cs = ['#fff', '#ffd84a', '#58c7f3', '#8be06b', '#b06bea']; for (let i = 0; i < 34; i++) { const a = rnd() * TAU, b = (rnd() - .5) * 2, r = .5 + Math.sin(b) * .262; spr.push(g(new THREE.CapsuleGeometry(.017, .06, 2, 5), cs[i % 5], { r: [Math.PI / 2, 0, rnd() * 3], p: [Math.cos(a) * r, Math.cos(b) * .262 + .006, Math.sin(a) * r] })); }
    return [[f[0], M.matte], [mergeGeometries([g(ice, '#f2679a'), ...spr]), M.gloss]];
  },
  toast() {
    const s = new THREE.Shape(); s.moveTo(-.5, -.58); s.lineTo(.5, -.58); s.quadraticCurveTo(.58, -.58, .58, -.5); s.lineTo(.56, .12); s.bezierCurveTo(.74, .3, .64, .6, .34, .6); s.lineTo(-.34, .6); s.bezierCurveTo(-.64, .6, -.74, .3, -.56, .12); s.lineTo(-.58, -.5); s.quadraticCurveTo(-.58, -.58, -.5, -.58);
    const ex = new THREE.ExtrudeGeometry(s, { depth: .2, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -.1).rotateX(-Math.PI / 2);
    const face = new THREE.ShapeGeometry(s, 8).scale(.88, .88, 1).rotateX(-Math.PI / 2), t = tex(128, 128, (x, w, h) => { fill(x, w, h, '#eec07a'); speck(x, w, h, 260, ['#f6d397', '#dea65a', '#cf9147'], 1, 5); });
    return [[g(ex, '#b06a2c'), M.matte], [mergeGeometries([g(face, '#fff', { p: [0, .133, 0] }), g(face, '#fff', { r: [Math.PI, 0, 0], p: [0, -.133, 0] })]), T(t, .9)]];
  },
  can() {
    const t = tex(512, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#12a5a0'); gr.addColorStop(1, '#0b6f86'); x.fillStyle = gr; x.fillRect(0, 0, w, h); for (let k = 0; k < 2; k++) { blob(x, 128 + k * 256, 128, 82, 82, '#ffdf57'); blob(x, 128 + k * 256, 128, 66, 66, '#ff9c2f'); for (let i = 0; i < 8; i++) { x.save(); x.translate(128 + k * 256, 128); x.rotate(i * Math.PI / 4); x.fillStyle = '#ffd27d'; x.beginPath(); x.moveTo(0, 0); x.lineTo(-17, -56); x.lineTo(17, -56); x.fill(); x.restore(); } text(x, 'FIZZ', 128 + k * 256, 132, 56, '#fff', '900', '#0b5563'); } for (let i = 0; i < 40; i++) blob(x, rnd() * w, rnd() * h, 3, 3, 'rgba(255,255,255,.3)'); });
    return [[g(cylg(.47, .47, 1.14, 32, true)), T(t, .25, { metalness: .45, clearcoat: .6 })], [mergeGeometries([g(lathe([[.47, .57], [.4, .67], [.41, .7], [.38, .7], [.36, .65], [0, .65]], 28), '#d5d9dd'), g(lathe([[0, -.66], [.34, -.66], [.37, -.7], [.4, -.69], [.47, -.57]], 28), '#c3c8cd'), g(tor(.09, .02, 5, 14), '#b3b8bd', { s: [1, 1, 1.4], p: [.05, .665, 0] })]), M.metal]];
  },
  mug() {
    const b = lathe([[0, -.55], [.44, -.55], [.5, -.5], [.55, -.3], [.55, .5], [.53, .55], [.49, .55], [.47, .5], [.47, .36], [0, .36]], 36);
    return [[mergeGeometries([g(b, p => p.y > .1 && p.y < .24 && Math.hypot(p.x, p.z) > .5 ? '#fff' : '#3f8fd2'), g(new THREE.TorusGeometry(.24, .065, 8, 20, Math.PI * 1.1), '#3f8fd2', { r: [0, 0, -Math.PI * .55], s: [1, 1.15, 1], p: [.54, 0, 0] })]), M.china], [g(disc(.475, .38), '#4a2a16'), M.gloss]];
  },
  milk() {
    const side = (x, u) => { x.save(); x.translate(u, 0); fill(x, 128, 256, '#fbfcff'); x.fillStyle = '#3d8be6'; x.fillRect(0, 0, 128, 70); x.beginPath(); x.moveTo(0, 66); x.bezierCurveTo(40, 110, 84, 40, 128, 84); x.lineTo(128, 60); x.lineTo(0, 60); x.fill(); x.fillRect(0, 226, 128, 30); text(x, 'MILK', 64, 128, 40, '#2467bd'); blob(x, 64, 186, 24, 24, '#e6f0fd'); blob(x, 64, 192, 13, 15, '#8fc0f7'); x.beginPath(); x.moveTo(52, 187); x.lineTo(64, 164); x.lineTo(76, 187); x.fillStyle = '#8fc0f7'; x.fill(); x.restore(); };
    const t = tex(512, 256, x => { for (let i = 0; i < 4; i++) side(x, i * 128); });
    const body = new THREE.CylinderGeometry(.48 * Math.SQRT2, .48 * Math.SQRT2, 1.3, 4, 1, true).rotateY(Math.PI / 4); flatN(body);
    const s = .48, y = .35, top = new THREE.BufferGeometry(), q = [], uv = [], tri = (...v) => v.forEach(a => { q.push(...a); uv.push(0, 0); });
    const A = [-s, y, s], B = [s, y, s], D = [s, y, -s], E = [-s, y, -s], F = [-s, .8, 0], G = [s, .8, 0]; tri(A, B, G); tri(A, G, F); tri(D, E, F); tri(D, F, G); tri(B, D, G); tri(E, A, F);
    top.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); top.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); top.computeVertexNormals();
    return [[g(body, '#fff', { p: [0, -.3, 0] }), T(t, .4)], [mergeGeometries([g(top, p => p.y > .7 ? '#f3f7ff' : '#4a95ea'), g(rbox(.96, .16, .05, .01), '#eef4ff', { p: [0, .86, 0] }), g(new THREE.PlaneGeometry(.96, .96).rotateX(Math.PI / 2), '#dfe8f5', { p: [0, -.95, 0] }), g(cylg(.13, .13, .1, 16), '#e5483b', { r: [.75, 0, 0], p: [0, .62, .24] })]), M.satin]];
  },
  cupcake() {
    const w = warp(cylg(.52, .38, .62, 60, true), v => { const a = Math.atan2(v.z, v.x), k = 1 + .05 * Math.sign(Math.sin(a * 20)); v.x *= k; v.z *= k; }), f = [];
    f.push(g(disc(.38, -.6).rotateX(Math.PI).translate(0, -1.2, 0), '#c5406d'));
    const swirl = []; let r = .43, y = .06; for (let k = 0; k < 4; k++) { swirl.push(g(tor(r, .2 - k * .025, 10, 30), mix('#ffd9e6', '#fff3f6', k / 3), { p: [0, y, 0], r: [.06, 0, .05] })); y += .16; r -= .125; } swirl.push(g(new THREE.ConeGeometry(.13, .22, 12), '#fff6f8', { p: [0, .5, 0] }), g(cylg(.42, .4, .2, 20), '#fbd5e2', { p: [0, .1, 0] }));
    const cs = ['#ff5d73', '#ffd24a', '#5cc4ee', '#7fd46a']; for (let i = 0; i < 22; i++) { const a = i * 2.4, k = i % 3; swirl.push(g(new THREE.CapsuleGeometry(.016, .06, 2, 5), cs[i % 4], { r: [rnd() * 3, rnd() * 3, 0], p: [Math.cos(a) * (.55 - k * .14), .16 + k * .17, Math.sin(a) * (.55 - k * .14)] })); }
    return [[mergeGeometries([g(w, p => Math.sin(Math.atan2(p.z, p.x) * 20) > 0 ? '#ee6d97' : '#d24c7c', { p: [0, -.29, 0] }), ...f, g(cylg(.5, .5, .1, 30), '#d89a57', { p: [0, .0, 0] })]), M.matte], [mergeGeometries(swirl), M.satin], [g(sph(.12, 14, 10), '#c9152c', { p: [0, .6, 0] }), M.gloss]];
  },
  pepper() {
    const b = warp(sph(.66, 40, 24), v => { const a = Math.atan2(v.z, v.x), h = v.y / .66, k = (1 + .1 * Math.cos(a * 4) * (1 - h * h * .4)) * (h < 0 ? 1 - h * h * .28 : 1); v.x *= k; v.z *= k; v.y = h * .68 - (h > .72 ? (h - .72) * .75 : 0) + (h < -.8 ? (-.8 - h) * .6 : 0) - .04; });
    return [[g(b, p => mix('#e9b400', '#ffcf24', .5 + p.y)), std(.16, { clearcoat: 1, clearcoatRoughness: .08 })], [mergeGeometries([g(tube([[0, .4, 0], [.01, .58, 0], [.08, .74, .02]], .065, 8, 8), '#4d8f34'), g(sph(.2, 12, 6), '#5a9c3c', { s: [1, .3, 1], p: [0, .46, 0] })]), M.satin]];
  },
  burger() {
    const bun = p => mix('#e8b066', '#b96a26', (p.y - .05) * 2.2 + .2), f = [];
    f.push(g(lathe(smooth([[.88, .1], [.9, .18], [.74, .4], [.4, .53], [0, .56]], 14), 32), bun), g(disc(.88, .1).rotateX(Math.PI).translate(0, .2, 0), '#f0d09a'), g(puck(.86, .24, .1), '#dc9f57', { p: [0, -.43, 0] }));
    for (let i = 0; i < 34; i++) { const a = i * 2.4, r = Math.sqrt(i / 34) * .62; f.push(g(sph(.032, 6, 4), '#fff1cf', { s: [1.5, .7, .9], r: [0, a, 0], p: [Math.cos(a) * r, .57 - r * r * .42, Math.sin(a) * r] })); }
    const patty = g(warp(puck(.89, .22, .09), v => { v.y += .015 * noise(v.x * 9, 1, v.z * 9); }), p => mix('#4d2716', '#6b3a22', .5 + noise(p.x * 9, p.y * 9, p.z * 9)), { p: [0, -.21, 0] });
    const leaf = g(warp(new THREE.RingGeometry(.3, .98, 56, 2).rotateX(-Math.PI / 2), v => { const r = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x); if (r > .8) v.y += .05 * Math.sin(a * 13); }), p => mix('#4fa53a', '#9ad55a', Math.hypot(p.x, p.z)), { p: [0, .06, 0] });
    return [[mergeGeometries([...f, patty]), M.matte], [mergeGeometries([leaf, g(rbox(1.42, .05, 1.42, .02), '#ffb52b', { r: [0, .4, 0], p: [0, -.075, 0] }), g(puck(.82, .1, .04), '#d8352a', { p: [0, 0, 0] })]), std(.4, { side: THREE.DoubleSide })]];
  },
  dice() {
    const d = [[], [[.5, .5]], [[.27, .27], [.73, .73]], [[.25, .25], [.5, .5], [.75, .75]], [[.27, .27], [.73, .27], [.27, .73], [.73, .73]], [[.26, .26], [.74, .26], [.5, .5], [.26, .74], [.74, .74]], [[.28, .22], [.28, .5], [.28, .78], [.72, .22], [.72, .5], [.72, .78]]];
    const t = tex(384, 256, x => { fill(x, 384, 256, '#fbfaf5'); [1, 6, 2, 5, 3, 4].forEach((n, i) => d[n].forEach(([u, v]) => blob(x, (i % 3 + u) * 128, ((i / 3 | 0) + v) * 128, n === 1 ? 19 : 13, n === 1 ? 19 : 13, n === 1 ? '#d8242c' : '#22252d'))); });
    return [[atlas(rbox(1.1, 1.1, 1.1, .13, 4), 3, 2), T(t, .2, { clearcoat: .8 })]];
  },
  banana() {
    const pts = [[-1.08, 0, -.36], [-.72, 0, -.08], [-.28, 0, .1], [.28, 0, .1], [.72, 0, -.08], [1.02, 0, -.34]], t = tube(pts, .25, 26, 12), P = t.attributes.position, curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const idx = 13; for (let i = 0; i <= 26; i++) { const u = i / 26, c = curve.getPointAt(u), k = Math.min(1, .28 + Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u * .97 + .015))), .55) * .8); for (let j = 0; j < idx; j++) { const n = i * idx + j, a = j / 12 * TAU, f = k * (1 + .05 * Math.cos(a * 5)); P.setXYZ(n, c.x + (P.getX(n) - c.x) * f, c.y + (P.getY(n) - c.y) * f, c.z + (P.getZ(n) - c.z) * f); } }
    return [[g(t, p => Math.abs(p.x) > .98 ? '#5e4622' : Math.abs(p.x) > .88 ? mix('#f5cf2d', '#8c9a2f', (Math.abs(p.x) - .88) * 9) : mix('#ffd92f', '#f3c321', .5 + noise(p.x * 4, p.y * 6, p.z * 6))), M.satin], [mergeGeometries([g(sph(.075, 8, 6), '#4f3a1c', { p: [-1.09, 0, -.365] }), g(cylg(.06, .075, .16, 7), '#6d6a2c', { r: [Math.PI / 2, 0, -.85], p: [1.06, 0, -.37] })]), M.matte]];
  },
  book() {
    const t = tex(256, 384, (x, w, h) => { fill(x, w, h, '#27477c'); x.strokeStyle = '#e8c268'; x.lineWidth = 6; x.strokeRect(20, 20, w - 40, h - 40); blob(x, 128, 215, 58, 58, '#f3d98f'); blob(x, 152, 198, 48, 48, '#27477c'); for (let i = 0; i < 9; i++) blob(x, 60 + rnd() * 140, 150 + rnd() * 170, 3, 3, '#f3d98f'); text(x, 'MOON', 128, 78, 46, '#f7e7b8'); text(x, 'STORIES', 128, 116, 26, '#f7e7b8'); });
    const cover = rbox(1.44, .05, 1.96, .02), f = [g(cover, '#27477c', { p: [0, .185, 0] }), g(cover, '#27477c', { p: [0, -.185, 0] }), g(rbox(.06, .42, 1.96, .02), '#1f3a67', { p: [-.7, 0, 0] })];
    return [[mergeGeometries(f), M.satin], [g(new THREE.BoxGeometry(1.32, .33, 1.86, 1, 5, 1), p => p.y > .1 || p.y < -.1 ? '#efe6cf' : '#fbf5e4', { p: [.0, 0, 0] }), M.matte], [g(new THREE.PlaneGeometry(1.42, 1.94).rotateX(-Math.PI / 2), '#fff', { p: [0, .2115, 0] }), T(t, .5)]];
  },
  plate() { return [[g(lathe([[0, -.09], [.72, -.09], [.74, -.13], [.82, -.13], [.86, -.08], [1.24, .08], [1.3, .11], [1.3, .13], [1.24, .13], [.84, -.01], [.78, -.03], [0, -.03]], 48), p => { const r = Math.hypot(p.x, p.z); return p.y > 0 && r > 1.23 ? '#3f74b8' : '#fbfbf8'; }), M.china], [g(new THREE.RingGeometry(1.0, 1.05, 48).rotateX(-Math.PI / 2), '#6a97d0', { r: [0, 0, 0], p: [0, .062, 0] }), M.china]]; },
  pancake() { return [[g(warp(puck(1.15, .31, .13, 44), v => { const a = Math.atan2(v.z, v.x), k = 1 + .012 * Math.sin(a * 5); v.x *= k; v.z *= k; }), p => { const r = Math.hypot(p.x, p.z); return Math.abs(p.y) > .1 ? mix('#c27a31', '#e6b15f', r > .98 ? (r - .98) * 8 : 0) : '#f4d596'; }), M.matte], [g(new THREE.CircleGeometry(.95, 36).rotateX(-Math.PI / 2), p => mix('#b56a26', '#cf8a3f', .5 + noise(p.x * 5, 0, p.z * 5)), { p: [0, .157, 0] }), M.satin]]; },
  pin() { const b = lathe(smooth([[0, -1.6], [.38, -1.6], [.5, -1.3], [.7, -.6], [.6, 0], [.34, .55], [.29, .8], [.37, 1.15], [.36, 1.4], [.2, 1.57], [0, 1.6]], 60), 32); return [[g(b, p => (p.y > .5 && p.y < .6) || (p.y > .68 && p.y < .78) ? '#d3222f' : '#faf8f2'), M.china]]; },
  pineapple() {
    const t = tex(512, 512, (x, w, h) => { fill(x, w, h, '#b8781f'); const n = 12, m = 10; for (let j = -1; j <= m; j++) for (let i = -1; i <= n; i++) { const cx = (i + (j % 2 ? .5 : 0)) * w / n, cy = (j + .5) * h / m; x.fillStyle = '#e4a52e'; x.beginPath(); x.moveTo(cx, cy - 46); x.lineTo(cx + 20, cy); x.lineTo(cx, cy + 46); x.lineTo(cx - 20, cy); x.fill(); blob(x, cx, cy, 11, 15, '#f3c352'); blob(x, cx, cy + 3, 4, 7, '#7e5417'); } });
    const f = []; for (let k = 0; k < 4; k++) for (let i = 0; i < 8 - k; i++) { const a = i / (8 - k) * TAU + k, tilt = .85 - k * .26, L = .75 + k * .16; f.push(g(new THREE.ConeGeometry(.12, L, 4), k % 2 ? '#4f9440' : '#3c7d38', { s: [1, 1, .35], p: [0, L / 2, 0] }).applyMatrix4(new THREE.Matrix4().makeRotationZ(-tilt)).rotateY(a).translate(0, .42 + k * .04, 0)); }
    return [[g(lathe(smooth([[.0, -1.6], [.5, -1.56], [.8, -1.2], [.88, -.55], [.76, .1], [.45, .42], [0, .46]], 26), 32)), T(t, .55, { bumpMap: t, bumpScale: 3 })], [mergeGeometries(f), std(.5, { side: THREE.DoubleSide })]];
  },
  cereal() {
    const t = tex(256, 384, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff9e2c'); gr.addColorStop(1, '#ee5a1e'); x.fillStyle = gr; x.fillRect(0, 0, w, h); text(x, 'HONEY', 128, 60, 54, '#fff', '900', '#a8330c'); text(x, 'HOOPS', 128, 116, 54, '#ffe36b', '900', '#a8330c'); blob(x, 128, 292, 104, 58, '#fff'); blob(x, 128, 272, 96, 34, '#fdf6e8'); for (let i = 0; i < 34; i++) { const a = i * 2.4, r = Math.sqrt(i / 34); x.strokeStyle = i % 2 ? '#dc9630' : '#c47c1e'; x.lineWidth = 8; x.beginPath(); x.ellipse(128 + Math.cos(a) * r * 80, 260 + Math.sin(a) * r * 26, 10, 8, 0, 0, 7); x.stroke(); } });
    const pl = new THREE.PlaneGeometry(1.88, 2.78);
    return [[g(rbox(1.9, 2.8, .72, .02, 1), p => p.y > 1.38 ? '#ffc06a' : '#e8641f'), M.satin], [mergeGeometries([g(pl, '#fff', { p: [0, 0, .364] }), g(pl, '#fff', { r: [0, Math.PI, 0], p: [0, 0, -.364] })]), T(t, .4)]];
  },
  teapot() {
    const c = p => p.y > .5 && p.y < .56 ? '#e8c25a' : '#2f9c95', f = [g(lathe(smooth([[0, -.95], [.5, -.95], [.56, -.88], [.86, -.4], [.92, 0], [.72, .5], [.42, .68], [0, .68]], 30), 36), c)];
    f.push(g(lathe(smooth([[.44, .66], [.4, .74], [.2, .82], [0, .84]], 8), 28), '#2f9c95'), g(sph(.12, 14, 10), '#e8c25a', { p: [0, .86, 0] }), g(tube([[.75, -.2, 0], [1.1, .0, 0], [1.25, .35, 0], [1.45, .52, 0]], .13, 16, 10), '#2f9c95'), g(tube([[-.65, .45, 0], [-1.1, .5, 0], [-1.35, .15, 0], [-1.15, -.3, 0], [-.8, -.42, 0]], .085, 20, 8), '#2f9c95'));
    return [[mergeGeometries(f), M.china]];
  },
  cabbage() {
    const f = [g(warp(sph(1.02, 32, 22), v => { const k = 1 + .02 * noise(v.x * 4, v.y * 4, v.z * 4); v.multiplyScalar(k); }), '#b9dd84')];
    for (let i = 0; i < 9; i++) { const l = warp(new THREE.SphereGeometry(1.08 + (i % 3) * .035, 18, 12, 0, 2.1, .25, 1.75), v => { const a = Math.atan2(v.z, v.x), h = v.y; const k = 1 + .035 * Math.sin(a * 16) * Math.max(0, h + .2) + .02 * Math.sin(h * 9); v.x *= k; v.z *= k; }); f.push(g(l, p => { const a = (Math.atan2(p.z, -p.x) + TAU) % TAU, vein = Math.abs(a - 1.05) < .07 || Math.abs(Math.sin(a * 6 + p.y * 4)) < .1; return vein ? '#e4f2bd' : mix('#6fae45', '#a7d56d', (p.y + 1) / 2); }, { r: [i % 2 ? .22 : -.15, 0, i % 3 * .16] }).rotateY(i * 2.4)); }
    return [[mergeGeometries(f), std(.5, { side: THREE.DoubleSide })]];
  },
  basketball() {
    const t = tex(512, 256, (x, w, h) => { fill(x, w, h, '#d9702a'); speck(x, w, h, 2200, ['#e27c36', '#c9611f'], .8, 1.7); x.strokeStyle = '#231a18'; x.lineWidth = 6; x.beginPath(); x.moveTo(0, 128); x.lineTo(w, 128); for (const u of [0, 256, 512]) { x.moveTo(u, 0); x.lineTo(u, h); } x.stroke(); for (const u of [128, 384]) { x.beginPath(); x.ellipse(u, 128, 66, 96, 0, 0, 7); x.stroke(); } });
    return [[g(sph(1.3, 36, 24)), T(t, .65)]];
  },
  bowling() {
    const t = tex(512, 256, (x, w, h) => { fill(x, w, h, '#4a2a9a'); for (let i = 0; i < 60; i++) { x.strokeStyle = ['rgba(150,90,230,.5)', 'rgba(40,20,110,.6)', 'rgba(90,150,240,.35)'][i % 3]; x.lineWidth = 6 + rnd() * 16; const a = rnd() * w, b = rnd() * h; x.beginPath(); x.moveTo(a, b); x.bezierCurveTo(a + 60, b - 50, a + 90, b + 60, a + 170, b + 10); x.stroke(); } });
    const hole = (a, b) => g(new THREE.CircleGeometry(.13, 16), '#0d0820', { p: [0, 0, 1.206] }).rotateX(a).rotateY(b);
    return [[g(sph(1.2, 36, 24)), T(t, .08, { clearcoat: 1, clearcoatRoughness: .04 })], [mergeGeometries([hole(-1.0, -.18), hole(-1.0, .18), hole(-.68, 0)]), M.matte]];
  },
  pizza() {
    const t = tex(256, 256, (x, w, h) => { fill(x, w, h, '#e9d3ac'); speck(x, w, h, 200, ['#e2c99e', '#efdcb9'], 1, 3); x.strokeStyle = '#c93a2b'; x.lineWidth = 7; x.strokeRect(14, 14, 228, 228); blob(x, 128, 138, 66, 66, '#c93a2b'); blob(x, 128, 138, 56, 56, '#f5c95c'); for (const [a, b] of [[100, 120], [146, 112], [128, 146], [98, 162], [156, 160]]) blob(x, a, b, 11, 11, '#b8271f'); text(x, 'PIZZA', 128, 46, 38, '#c93a2b'); });
    return [[g(rbox(2.8, .4, 2.8, .03, 1), p => p.y > 0 ? '#ead5b0' : '#d8bd8e'), M.matte], [mergeGeometries([g(new THREE.PlaneGeometry(2.76, 2.76).rotateX(-Math.PI / 2), '#fff', { p: [0, .204, 0] })]), T(t, .8)], [g(new THREE.BoxGeometry(2.82, .015, 2.82), '#a98a5a', { p: [0, .07, 0] }), M.matte]];
  },
  cake() {
    const f = [g(puck(1.45, 1.2, .16, 48), p => p.y > .3 ? '#fff6ee' : '#fdeadb', { p: [0, -.25, 0] })];
    const drip = warp(cylg(1.47, 1.47, .5, 72, true).toNonIndexed(), v => { if (v.y < 0) { const a = Math.atan2(v.z, v.x); v.y = -.08 - .2 * Math.abs(Math.sin(a * 6.5 + Math.sin(a * 3))); } }); f.push(g(drip, '#5a2d1a', { p: [0, .1, 0] }), g(puck(1.47, .08, .03, 48), '#5a2d1a', { p: [0, .35, 0] }));
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; f.push(g(sph(.18, 12, 8), '#fff', { s: [1, .8, 1], p: [Math.cos(a) * 1.15, .45, Math.sin(a) * 1.15] }), g(new THREE.ConeGeometry(.1, .16, 8), '#fff', { p: [Math.cos(a) * 1.15, .6, Math.sin(a) * 1.15] })); }
    const b = []; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, r = i ? .5 : 0; b.push(g(lathe(smooth([[0, -.18], [.2, -.16], [.24, -.02], [.13, .2], [0, .24]], 10), 14), '#d81c2c', { p: [Math.cos(a) * r, .55, Math.sin(a) * r] })); }
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; f.push(g(sph(.12, 8, 6), '#ffd6e0', { p: [Math.cos(a) * 1.44, -.77, Math.sin(a) * 1.44] })); }
    return [[mergeGeometries(f), M.satin], [mergeGeometries(b), M.gloss]];
  },
  glove() {
    const f = [g(warp(sph(.85, 32, 22), v => { if (v.x > 0) v.x *= 1.16; v.z *= .98; }), '#d3202b', { p: [.35, 0, 0] }), g(sph(.42, 20, 14), '#d3202b', { s: [1.4, .95, .9], r: [0, .35, 0], p: [.3, .05, .72] }), g(cylg(.62, .66, .85, 28), '#c01a25', { r: [0, 0, Math.PI / 2], p: [-.72, 0, 0] }), g(new THREE.TorusGeometry(.63, .09, 8, 28), '#fff', { r: [0, Math.PI / 2, 0], p: [-1.16, 0, 0] }), g(new THREE.TorusGeometry(.655, .03, 6, 28), '#fff', { r: [0, Math.PI / 2, 0], p: [-.5, 0, 0] })];
    return [[mergeGeometries(f), std(.2, { clearcoat: .8, clearcoatRoughness: .15 })], [mergeGeometries([g(new THREE.CircleGeometry(.6, 24), '#2a0b0e', { r: [0, -Math.PI / 2, 0], p: [-1.15, 0, 0] })]), M.matte]];
  },
  watermelon() {
    const t = tex(512, 256, (x, w, h) => { fill(x, w, h, '#7fbf4d'); speck(x, w, h, 400, ['#8bca58', '#72b243'], 2, 6); for (let i = 0; i < 10; i++) { const cx = i * 51.2 + 25; x.fillStyle = '#1f5c2c'; x.beginPath(); x.moveTo(cx - 5, 0); for (let y = 0; y <= h; y += 10) x.lineTo(cx - 11 - rnd() * 8, y); for (let y = h; y >= 0; y -= 10) x.lineTo(cx + 11 + rnd() * 8, y); x.fill(); } });
    return [[g(sph(1.6, 40, 26).rotateZ(Math.PI / 2), '#fff', { s: [1.29, 1, 1] }), T(t, .28, { clearcoat: .5, clearcoatRoughness: .2 })], [g(tube([[2.02, 0, 0], [2.2, .06, 0], [2.3, .2, .05]], .05, 8, 6), '#7a6a35'), M.matte]];
  },
  teddy() {
    const c = p => mix('#b97b45', '#cf9560', .5 + noise(p.x * 7, p.y * 7, p.z * 7) * .7), b = '#ecd0a3', f = [], s = (r, p, col = c, sc) => f.push(g(sph(r, 26, 18), col, { p, s: sc }));
    s(1.2, [0, -.8, 0]); s(.98, [0, 1, 0], c, [1.06, .96, 1]); s(.86, [0, -.72, .5], b, [1, 1.05, .9]); s(.42, [0, .8, .8], b, [1.1, .85, .9]);
    for (const k of [-1, 1]) { s(.34, [k * .72, 1.72, 0], c, [1, 1, .6]); s(.21, [k * .72, 1.72, .14], b, [1, 1, .5]); f.push(g(new THREE.CapsuleGeometry(.36, .55, 6, 16), c, { r: [.7, 0, k * .75], p: [k * 1.15, -.3, .35] }), g(new THREE.CapsuleGeometry(.42, .75, 6, 16), c, { r: [Math.PI / 2, 0, -k * .18], p: [k * .6, -1.55, .85] })); s(.29, [k * .68, -1.55, 1.58], b, [1, 1, .4]); }
    return [[mergeGeometries(f), M.fuzz], [mergeGeometries([g(sph(.105, 12, 10), '#1c1210', { p: [-.34, 1.18, .88] }), g(sph(.105, 12, 10), '#1c1210', { p: [.34, 1.18, .88] }), g(sph(.14, 12, 8), '#2a1812', { s: [1.2, .8, .7], p: [0, .95, 1.15] })]), M.gloss], [mergeGeometries([g(new THREE.ConeGeometry(.24, .42, 14), '#d23a45', { r: [0, 0, Math.PI / 2], s: [1, 1, .6], p: [.24, .12, 1.02] }), g(new THREE.ConeGeometry(.24, .42, 14), '#d23a45', { r: [0, 0, -Math.PI / 2], s: [1, 1, .6], p: [-.24, .12, 1.02] }), g(sph(.12, 10, 8), '#b52a36', { p: [0, .12, 1.08] })]), M.satin]];
  },
  beachball() {
    const cs = ['#f5463c', '#fff', '#ffc928', '#fff', '#2d8fe3', '#fff'], t = tex(384, 192, (x, w, h) => { cs.forEach((c, i) => { x.fillStyle = c; x.fillRect(i * 64, 0, 65, h); }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, 12); x.fillRect(0, h - 12, w, 12); });
    return [[g(sph(2, 40, 26), '#fff', { r: [.5, 0, .3] }), T(t, .18, { clearcoat: .9, clearcoatRoughness: .1 })]];
  },
};
function rep(t, x, y) { t.repeat.set(x, y); return t; }
function flatN(geo) { const n = geo.toNonIndexed(); n.computeVertexNormals(); geo.index = null; geo.attributes = n.attributes; }
// map the six faces of a rounded box onto a grid of pictures
function atlas(geo, nx, ny) {
  geo = g(geo); const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv; geo.computeBoundingBox(); const s = geo.boundingBox.max;
  for (let i = 0; i < P.count; i += 3) { // whole triangles pick one face
    let a = [0, 0, 0]; for (let k = 0; k < 3; k++) { a[0] += N.getX(i + k); a[1] += N.getY(i + k); a[2] += N.getZ(i + k); }
    const m = a.map(Math.abs), ax = m[1] >= m[0] - 1e-3 && m[1] >= m[2] - 1e-3 ? 1 : m[0] > m[2] ? 0 : 2, f = ax * 2 + (a[ax] < 0 ? 1 : 0);
    for (let k = 0; k < 3; k++) { const p = [P.getX(i + k) / s.x, P.getY(i + k) / s.y, P.getZ(i + k) / s.z], u = ax === 0 ? -p[2] * Math.sign(a[0]) : p[0] * (ax === 2 ? Math.sign(a[2]) : 1), v = ax === 1 ? -p[2] : p[1]; U.setXY(i + k, (f % nx + (u * .97 + 1) / 2) / nx, 1 - ((f / nx | 0) + 1 - (v * .97 + 1) / 2) / ny); }
  }
  return geo;
}

const cache = {};
export function model(type) {
  if (!M.matte) mats();
  return cache[type] ||= make[type]().map(([geo, mat]) => ({ geo, mat }));
}
