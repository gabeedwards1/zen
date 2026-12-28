import { chromium } from 'playwright-core'; import http from 'http'; import fs from 'fs';
const srv = http.createServer((q, a) => { try { const f = fs.readFileSync('test/out' + q.url); a.setHeader('content-type', q.url.endsWith('js') ? 'text/javascript' : 'text/html'); a.end(f); } catch { a.statusCode = 404; a.end(); } }).listen(8125);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] }); const p = await b.newPage({ viewport: { width: 1024, height: 1024 } }); p.on('console', m => console.log(m.text())); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://localhost:8125/icon.html'); await p.waitForFunction('window.ready', null, { timeout: 30000 }); await p.screenshot({ path: 'test/out/icon.png' });  await b.close(); srv.close();
