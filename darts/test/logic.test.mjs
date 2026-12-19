import test from 'node:test';
import assert from 'node:assert/strict';
import { hitAt, mk, segmentCentre, wireDist } from '../js/board.js';
import { GAMES, checkout } from '../js/games.js';
import { solveH, applyH, invH } from '../js/vision.js';

const H = s => { const m = s[0] === 'T' ? 3 : s[0] === 'D' ? 2 : 1; if (s === 'BULL') return mk(25, 2); if (s === 'MISS') return mk(0, 0); return mk(+s.replace(/^[TD]/, ''), m); };
const play = (g, s, ...labels) => labels.flatMap(l => l === '>' ? g.next(s) : g.dart(s, H(l)));

test('board scoring', () => {
  assert.equal(hitAt(0, 0).label, 'BULL');
  assert.equal(hitAt(0, -10).label, '25');
  assert.equal(hitAt(0, -103).label, 'T20');
  assert.equal(hitAt(0, -166).label, 'D20');
  assert.equal(hitAt(0, -175).label, 'MISS');
  assert.equal(hitAt(135, 0).label, '6');
  assert.equal(hitAt(0, 135).label, '3');
  assert.equal(hitAt(-135, 0).label, '11');
  for (let n = 1; n <= 20; n++) for (const m of [1, 2, 3]) assert.deepEqual(hitAt(...segmentCentre(n, m)), mk(n, m));
  assert.ok(wireDist(0, -103) > 3.9 && wireDist(0, -99.5) < 0.6);
});

test('homography round trip', () => {
  const Hm = solveH([[0, 0], [1, 0], [1, 1], [0, 1]], [[10, 20], [200, 40], [180, 220], [30, 190]]);
  const p = applyH(Hm, 0.3, 0.7), q = applyH(invH(Hm), ...p);
  assert.ok(Math.abs(q[0] - 0.3) < 1e-9 && Math.abs(q[1] - 0.7) < 1e-9);
});

test('501: scoring, bust, double out', () => {
  const g = GAMES.x01, s = g.init(['A', 'B'], { start: 501, out: 'double' });
  play(g, s, 'T20', 'T20', 'T20');
  assert.equal(s.score[0], 321); assert.ok(s.wait);
  play(g, s, '>', '20', '20', '20', '>');
  assert.equal(s.score[1], 441); assert.equal(s.cur, 0);
  s.score[0] = 40; s.from = 40;
  play(g, s, '20', '20');            // 0 left but not on a double
  assert.equal(s.score[0], 40); assert.ok(s.wait && !s.over);
  play(g, s, '>', '>');
  play(g, s, '20', '19');            // leaves 1
  assert.equal(s.score[0], 40);
  play(g, s, '>', '>', 'D20');
  assert.ok(s.over); assert.deepEqual(s.winners, [0]);
});

test('checkouts', () => {
  assert.deepEqual(checkout(170, 3), ['T20', 'T20', 'BULL']);
  assert.deepEqual(checkout(40, 1), ['D20']);
  assert.equal(checkout(169, 3), null);
  assert.equal(checkout(100, 1), null);
  for (let n = 2; n <= 170; n++) {
    const c = checkout(n, 3);
    if (c) assert.equal(c.map(H).reduce((a, h) => a + h.score, 0), n, 'checkout ' + n);
    else assert.ok([159, 162, 163, 165, 166, 168, 169].includes(n), 'no checkout for ' + n);
  }
});

test('cricket: marks, points, win', () => {
  const g = GAMES.cricket, s = g.init(['A', 'B'], { points: 1 });
  play(g, s, 'T20', '20', '5');
  assert.equal(s.marks[0][0], 3); assert.equal(s.pts[0], 20);
  play(g, s, '>', 'T20', 'T20', '1', '>');
  assert.equal(s.pts[1], 0, 'no points on a number everyone has closed');
  play(g, s, 'T19', 'T18', 'T17', '>', '1', '1', '1', '>', 'T16', 'T15', 'BULL', '>', '1', '1', '1', '>');
  assert.ok(!s.over);
  play(g, s, '25');
  assert.ok(s.over); assert.deepEqual(s.winners, [0]);
});

test('around the clock', () => {
  const g = GAMES.clock, s = g.init(['A'], { fast: 1 });
  play(g, s, '1', 'T2', '5');
  assert.equal(s.pos[0], 6);
  s.pos[0] = 20; play(g, s, '>', 'T20', '25');
  assert.ok(s.over);
});

test('shanghai: instant win and final scores', () => {
  const g = GAMES.shanghai;
  let s = g.init(['A', 'B'], { rounds: 7 });
  play(g, s, '1', 'D1', 'T1');
  assert.ok(s.over); assert.equal(s.score[0], 6);
  s = g.init(['A', 'B'], { rounds: 7 });
  for (let r = 1; r <= 7; r++) play(g, s, String(r), 'MISS', 'MISS', '>', 'MISS', 'MISS', 'MISS', ...(r < 7 ? ['>'] : []));
  assert.ok(s.over); assert.deepEqual(s.winners, [0]); assert.equal(s.score[0], 28);
});

test('killer', () => {
  const g = GAMES.killer, s = g.init(['A', 'B', 'C'], { lives: 3 }, () => 0.5);
  const [a, b, c] = s.num;
  play(g, s, 'T' + a, 'T' + b, String(c));
  assert.deepEqual(s.lives, [3, 0, 2]); assert.ok(s.out[1]);
  play(g, s, '>');
  assert.equal(s.cur, 2, 'skips the eliminated player');
  play(g, s, 'MISS', 'MISS', 'MISS', '>', 'D' + c);
  assert.ok(s.over); assert.deepEqual(s.winners, [0]);
});

test('pub crawl', () => {
  const g = GAMES.crawl, s = g.init(['A', 'B'], { pubs: 4 }, () => 0.3);
  const n = s.route.map(r => r.num);
  play(g, s, String(n[0]), 'D' + n[0], 'T' + n[1]);
  assert.equal(s.pos[0], 2);
  play(g, s, '>', '25', 'MISS', 'MISS', '>', 'T' + n[2], 'T' + n[3], 'BULL');
  assert.ok(s.over); assert.deepEqual(s.winners, [0]);
});

test('loser drinks', () => {
  const g = GAMES.loser, s = g.init(['A', 'B'], { rounds: 3 });
  for (let r = 0; r < 3; r++) play(g, s, 'T20', '20', '20', '>', '1', 'MISS', '1', ...(r < 2 ? ['>'] : []));
  assert.ok(s.over); assert.deepEqual(s.sips, [0, 6]); assert.deepEqual(s.winners, [0]);
});
