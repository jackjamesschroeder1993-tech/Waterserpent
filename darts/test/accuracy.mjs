// Measures detector accuracy against the simulated camera.
// Usage: node test/accuracy.mjs   (serves the darts folder itself)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGE ERROR', e.message));
await page.goto(`http://localhost:${port}/test/accuracy.html`);
await page.waitForFunction('window.ready');
const cams = {
  'low right, 37deg': { x: 330, y: -280, z: 640, f: 750 },
  'side, 50deg': { x: 620, y: -60, z: 520, f: 720 },
  'below, 30deg': { x: 0, y: -400, z: 700, f: 760 },
  'steep side, 62deg': { x: 800, y: -100, z: 430, f: 700 },
  'nearly head-on, 12deg': { x: 120, y: -100, z: 750, f: 780 },
};
const turns = +process.argv[2] || 60;
for (const [name, cam] of Object.entries(cams)) {
  for (const [jitter, refine] of [[0, false], [5, false], [5, true]]) {
    const r = await page.evaluate(([c, n, j, f]) => window.run(c, n, 7, { jitter: j, refine: f }), [cam, turns, jitter, refine]);
    console.log(`${name.padEnd(22)} dots off by ≤${jitter}px${refine ? ' + auto-align' : '             '} (worst dot now ${r.calErr.toFixed(1)}px)  correct ${(100 * r.right / r.darts).toFixed(1)}% of ${r.darts}  undetected ${r.missed}  median err ${r.median.toFixed(1)}mm  p95 ${r.p95.toFixed(1)}mm  within2mm-of-wire ${r.nearRight}/${r.near}  takeouts ${r.takeouts}/${r.turns}`);
    if (process.argv[3]) console.log('   wrong:', JSON.stringify(r.wrong));
  }
  if (name.startsWith('low')) await page.locator('#c').screenshot({ path: process.env.SHOT || '/tmp/sim.png' });
}
await browser.close(); server.close();
