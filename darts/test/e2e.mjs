// Drives the real page in demo mode: throws simulated darts at the simulated
// board and checks the scoreboard follows. Usage: node test/e2e.mjs [shotDir]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(0);
const shots = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 860 }, deviceScaleFactor: shots ? 2 : 1 });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png') }); };
await page.goto(`http://localhost:${server.address().port}/`);
await shot('1-home');

// 501 on the demo board
await page.click('[data-game="x01"]');
await page.click('#mode [data-v="demo"]');
await page.check('#drink');
await shot('2-setup');
await page.click('#start');
await page.waitForSelector('#game:not([hidden])');
const { segmentCentre } = await import('../js/board.js');
// Tap the simulated board where a given segment is.
const throwAt = async (n, m) => {
  const before = await page.locator('.chip.set').count();
  const [x, y] = segmentCentre(n, m);
  const pt = await page.evaluate(async ([x, y]) => {
    const { SimCamera } = await import('./js/sim.js');
    const sim = new SimCamera(960, 540); const [u, v] = sim.project(x, y);
    const r = document.querySelector('.view canvas + canvas').getBoundingClientRect();
    return [r.left + u / 960 * r.width, r.top + v / 540 * r.height];
  }, [x, y]);
  await page.mouse.click(pt[0], pt[1]);
  await page.waitForFunction(b => document.querySelectorAll('.chip.set').length === b + 1, before, { timeout: 5000 });
};
await throwAt(20, 3); await throwAt(19, 3); await throwAt(18, 3); // spread out so the darts don't hide each other
assert.deepEqual((await page.locator('.chip.set').allTextContents()).map(t => t.replace('?', '')), ['T20', 'T19', 'T18']);
assert.equal(await page.locator('.pc.on .pm').textContent(), String(501 - 171));
await shot('3-180');
await page.click('#simPull');
await page.waitForFunction(() => document.querySelectorAll('.chip.set').length === 0, null, { timeout: 6000 });
assert.equal(await page.locator('.pc.on .pn').textContent(), 'Player 2');
await throwAt(19, 1); await throwAt(7, 2);
assert.equal(await page.locator('.pc.on .pm').textContent(), String(501 - 19 - 14));
// correct the second dart to a treble 7 with the keypad
await page.click('[data-chip="1"]');
await page.click('#mult [data-m="3"]');
await page.click('#nums [data-n="7"]');
assert.equal(await page.locator('.pc.on .pm').textContent(), String(501 - 19 - 21));
await page.click('#undo');
assert.equal(await page.locator('.pc.on .pm').textContent(), String(501 - 19));
await shot('4-correct');

// each game starts and takes keypad darts without errors
for (const k of ['cricket', 'clock', 'shanghai', 'killer', 'crawl', 'loser']) {
  await page.click('#quit');
  await page.click(`[data-game="${k}"]`);
  await page.click('#mode [data-v="manual"]');
  await page.click('#start');
  await page.waitForSelector('#game:not([hidden])');
  for (let i = 0; i < 14; i++) {
    if (!(await page.locator('#over').isHidden())) break;
    await page.click('#mult [data-m="' + (1 + i % 3) + '"]');
    await page.click(`#nums [data-n="${[20, 19, 25, 0, 7, 15][i % 6]}"]`);
  }
  await shot('5-' + k);
}
assert.deepEqual(errors, []);
console.log('e2e ok');
await browser.close(); server.close();
