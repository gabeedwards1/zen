import RAPIER from '@dimforge/rapier3d-compat';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Sim, DT, SPEEDS, topSpeed } from './physics.js';
import { makeLevel, THEMES } from './levels.js';
import { View } from './view.js';

const $ = id => document.getElementById(id), show = (id, on) => $(id).classList.toggle('hide', !on);
const KEY = 'zen-hole-1';
let S = { level: 1, top: 1, cleared: [], sound: true, buzz: true, speed: 'Normal', run: null, seen: false };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

let sim, view, mode = 'home', acc = 0, last = 0, saveT = 0, px = 0, pz = 0;

// ---- sound: every bite is the next note of a gentle five-note scale
let ac, out; const SCALE = [0, 2, 4, 7, 9]; let note = 0, noteT = 0, bites = 0;
function wake() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .5; const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination); } catch { return; } } if (ac.state !== 'running') ac.resume(); }
function tone(f, len, vol, type = 'sine', slide = 1, wait = 0) { if (!ac || !S.sound || ac.state !== 'running') return; const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); }
const hz = n => 262 * 2 ** ((SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12);
function bite(pts) { const now = performance.now(); if (now - noteT > 900) note = 0; if (now - noteT < 38) return; noteT = now; tone(hz(note), .32, .16); tone(hz(note) * 2, .14, .04, 'triangle'); if (pts > 6) tone(110, .3, .34, 'sine', .5); note = Math.min(note + 1, 12) - (note >= 12 ? 5 : 0); }
const chord = a => a.forEach((n, i) => tone(hz(n), .9, .15, 'triangle', 1, i * .085));
let buzzT = 0; const native = Capacitor.isNativePlatform();
function buzz(s) { const n = performance.now(); if (!S.buzz || !native || (s === ImpactStyle.Light && n - buzzT < 60)) return; buzzT = n; Haptics.impact({ style: s }).catch(() => {}); }

// ---- little +1s
const pops = Array.from({ length: 14 }, () => { const e = document.createElement('div'); e.className = 'pop'; $('pops').append(e); return { e, t: 9, x: 0, y: 0 }; }); let pi = 0;
function pop(pts) { const p = pops[pi = (pi + 1) % pops.length], [x, y] = view.screen(sim.x, 0, sim.z - sim.r); p.x = x - 12 + (Math.random() - .5) * 46; p.y = y - 14; p.t = 0; p.e.textContent = '+' + pts; p.e.style.fontSize = 17 + Math.min(16, pts) + 'px'; }

// ---- levels
function start(n, fresh) {
  sim?.free(); const lv = makeLevel(n), run = !fresh && S.run?.n === n && S.run.items?.length ? S.run : null;
  sim = new Sim(RAPIER, lv, run); S.level = n; acc = 0; px = sim.x; pz = sim.z; view.load(sim); hud();
}
function keep() { if (sim && sim.left) S.run = { n: sim.level.n, ...sim.save() }; store(); }
function hud() { $('left').textContent = sim.left; $('bar').style.transform = `scaleX(${1 - sim.left / sim.total})`; $('size').textContent = 'Size ' + sim.size; }
function go(m) {
  mode = m; show('home', m === 'home'); show('menu', m === 'menu'); show('done', m === 'done'); show('hud', m === 'play' || m === 'menu'); show('size', m === 'play'); show('hint', m === 'play' && !S.seen); drop();
  if (m === 'home') { $('where').textContent = `Level ${S.level}: ${sim.level.theme.name}`; $('play').textContent = sim.left < sim.total ? 'Continue' : 'Play'; }
  if (m === 'menu') { $('menuInfo').textContent = `Level ${S.level}: ${sim.level.theme.name}. Your place is saved.`; $('menu').querySelector('[data-do=sound]').textContent = 'Sound ' + (S.sound ? 'on' : 'off'); $('menu').querySelector('[data-do=buzz]').textContent = 'Buzz ' + (S.buzz ? 'on' : 'off'); $('menu').querySelector('[data-do=speed]').textContent = 'Hole speed: ' + S.speed.toLowerCase(); }
}
function finish() { S.cleared = [...new Set([...S.cleared, S.level])]; S.top = Math.max(S.top, S.level + 1); S.run = null; $('doneInfo').textContent = `Every one of the ${sim.total} items, gone.`; const n = S.level; S.level = n + 1; store(); S.level = n; chord([0, 2, 4, 5, 7, 9]); buzz(ImpactStyle.Heavy); setTimeout(() => go('done'), 1100); }
function openList() { $('grid').innerHTML = ''; const max = Math.max(S.top + 5, 24); for (let n = 1; n <= max; n++) { const b = document.createElement('button'); b.innerHTML = `<b>${n}</b>${THEMES[(n - 1) % THEMES.length].name}`; b.className = (S.cleared.includes(n) ? 'ok ' : '') + (n === S.level ? 'now' : ''); b.onclick = () => { keep(); show('list', false); start(n); go('play'); }; $('grid').append(b); } show('list', true); }
const acts = { resume: () => go('play'), sound: () => { S.sound = !S.sound; store(); go('menu'); }, buzz: () => { S.buzz = !S.buzz; store(); go('menu'); buzz(ImpactStyle.Medium); }, speed: () => { const k = Object.keys(SPEEDS); S.speed = k[(k.indexOf(S.speed) + 1) % k.length]; store(); go('menu'); }, again: () => { S.run = null; start(S.level, true); store(); go('play'); }, home: () => { if (!sim.left) start(S.level + 1); keep(); go('home'); }, next: () => { start(S.level + 1); store(); go('play'); }, closeList: () => show('list', false) };
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; wake(); if (b.dataset.do) acts[b.dataset.do](); });
$('play').onclick = () => go('play'); $('levels').onclick = openList; $('pause').onclick = () => { keep(); go('menu'); };

// ---- one finger, anywhere
const REACH = 62; let id = null, ox = 0, oy = 0, jx = 0, jy = 0; const stick = $('stick'), nub = stick.firstChild;
function drop() { id = null; jx = jy = 0; stick.style.opacity = 0; }
const c = $('c');
c.addEventListener('pointerdown', e => { wake(); if (mode !== 'play' || id !== null) return; id = e.pointerId; try { c.setPointerCapture(id); } catch {} ox = e.clientX; oy = e.clientY; jx = jy = 0; stick.style.opacity = 1; place(); });
c.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy); if (d > REACH) { ox += dx * (1 - REACH / d); oy += dy * (1 - REACH / d); dx *= REACH / d; dy *= REACH / d; } jx = dx / REACH; jy = dy / REACH; if (!S.seen && d > 30) { S.seen = true; show('hint', false); } place(); });
for (const k of ['pointerup', 'pointercancel']) c.addEventListener(k, e => { if (e.pointerId === id) drop(); });
function place() { stick.style.transform = `translate(${ox}px,${oy}px)`; nub.style.transform = `translate(${jx * REACH}px,${jy * REACH}px)`; }

function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; let k = 1;
  if (mode === 'play' || mode === 'done') {
    acc += dt; let n = 0;
    while (acc >= DT && n++ < 3) {
      acc -= DT; px = sim.x; pz = sim.z; const m = Math.hypot(jx, jy), sp = m < .08 ? 0 : topSpeed(sim.r) * (SPEEDS[S.speed] || 1) * m ** 1.3; sim.step(m ? jx / m * sp : 0, m ? jy / m * sp : 0);
      for (const e of sim.events) { if (e.k === 'eat') { bite(e.pts); buzz(e.pts > 6 ? ImpactStyle.Medium : ImpactStyle.Light); pop(e.pts); bites++; } else if (e.k === 'size') { const u = $('up'); u.classList.remove('go'); void u.offsetWidth; u.classList.add('go'); view.sizeUp(); chord([2, 4, 7]); buzz(ImpactStyle.Heavy); } else finish(); }
      if (sim.events.length) { sim.events.length = 0; hud(); }
    }
    if (acc > DT) acc = 0; k = acc / DT;
    if (mode === 'play' && (saveT += dt) > 6) { saveT = 0; if (bites) { bites = 0; keep(); } }
  }
  const hx = px + (sim.x - px) * k, hz_ = pz + (sim.z - pz) * k; view.frame(dt, k, hx, hz_);
  if (mode === 'play') { const [x, y] = view.screen(hx, 0, hz_ + sim.r * 1.3), e = $('size'); e.style.transform = `translate(${x}px,${y + 5}px) translateX(-50%)`; }
  for (const p of pops) if (p.t < .8) { p.t += dt; p.e.style.opacity = Math.max(0, 1 - p.t / .8); p.e.style.transform = `translate(${p.x}px,${p.y - p.t * 62}px)`; }
}
addEventListener('resize', () => view?.resize());
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (sim) keep(); drop(); } else if (ac) ac.resume(); });
document.addEventListener('gesturestart', e => e.preventDefault());

(async () => { await RAPIER.init(); view = new View($('c')); start(S.level); go('home'); window.zen = { get sim() { return sim; }, view, steer: (x, y) => { jx = x; jy = y; }, start, go }; requestAnimationFrame(tick); $('wait').style.opacity = 0; setTimeout(() => $('wait').remove(), 450); })();
