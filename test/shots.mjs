// Plays in a real browser at iPhone size and takes pictures. node test/shots.mjs 1 6 7
import { chromium } from 'playwright-core'; import http from 'http'; import fs from 'fs';
const srv = http.createServer((q, a) => { const u = q.url === '/' ? '/index.html' : q.url.split('?')[0]; try { const f = fs.readFileSync('www' + u); a.setHeader('content-type', u.endsWith('js') ? 'text/javascript' : u.endsWith('css') ? 'text/css' : 'text/html'); a.end(f); } catch { a.statusCode = 404; a.end(); } }).listen(8124);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
await Promise.all((process.argv.slice(2).length ? process.argv.slice(2) : ['1']).map(async n => {
  const p = await b.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2 }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.log(m.text()));
  await p.goto('http://localhost:8124/'); await p.waitForFunction('window.zen', null, { timeout: 30000 }); if (n === '1') { await p.waitForTimeout(700); await p.screenshot({ path: 'test/out/home.png' }); }
  await p.evaluate(n => { zen.start(+n, true); zen.go('play'); window.auto = setInterval(() => { const s = zen.sim; let b = null, d = 1e9; for (const i of s.items) if (!i.gone && s.level.fits[i.t] <= s.size) { const q = Math.hypot(i.p[0] - s.x, i.p[2] - s.z); if (q < d) { d = q; b = i; } } if (b) { const x = b.p[0] - s.x, z = b.p[2] - s.z, h = Math.max(1, Math.hypot(x, z) * 1.2); zen.steer(x / h, z / h); } }, 50); }, n);
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(i ? 7000 : 2500); await p.screenshot({ path: `test/out/l${n}-${i}.png` }); }
  console.log(n, await p.evaluate(() => JSON.stringify({ size: zen.sim.size, left: zen.sim.left, calls: zen.view.r.info.render.calls, tris: zen.view.r.info.render.triangles }))); await p.close();
}));
await b.close(); srv.close();
