// Dartboard geometry. Board coordinates are millimetres from the bull,
// x to the right and y down, with the 20 segment at the top.
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const R = { bull: 6.35, outer: 15.9, t1: 99, t2: 107, d1: 162, d2: 170, edge: 225 };

export function mk(n, m) {
  const score = n * m;
  let label;
  if (!m || !n) label = 'MISS';
  else if (n === 25) label = m === 2 ? 'BULL' : '25';
  else label = (m === 3 ? 'T' : m === 2 ? 'D' : '') + n;
  return { n: m ? n : 0, m: n ? m : 0, score, label };
}

export function sectorIndex(x, y) {
  const a = Math.atan2(x, -y) * 180 / Math.PI; // clockwise from the top
  return Math.floor(((a + 9 + 360) % 360) / 18) % 20;
}

export function hitAt(x, y) {
  const r = Math.hypot(x, y);
  if (r <= R.bull) return mk(25, 2);
  if (r <= R.outer) return mk(25, 1);
  if (r > R.d2) return mk(0, 0);
  const n = ORDER[sectorIndex(x, y)];
  return mk(n, r >= R.d1 ? 2 : r >= R.t1 && r <= R.t2 ? 3 : 1);
}

// Distance in mm from a point to the nearest wire: how close the call was.
export function wireDist(x, y) {
  const r = Math.hypot(x, y);
  let d = Infinity;
  for (const k of [R.bull, R.outer, R.t1, R.t2, R.d1, R.d2]) d = Math.min(d, Math.abs(r - k));
  if (r > R.outer && r < R.d2) {
    const a = ((Math.atan2(x, -y) * 180 / Math.PI + 9 + 360) % 18);
    d = Math.min(d, Math.min(a, 18 - a) * Math.PI / 180 * r);
  }
  return d;
}

// Centre of a segment, for the simulator and tests.
export function segmentCentre(n, m) {
  if (n === 25) return m === 2 ? [0, 0] : [0, -11];
  const a = ORDER.indexOf(n) * 18 * Math.PI / 180;
  const r = m === 3 ? 103 : m === 2 ? 166 : 135;
  return [r * Math.sin(a), -r * Math.cos(a)];
}

// The four calibration points: outer corners of the double ring on the wires
// between 20|1, 6|10, 3|19 and 11|14.
export const CAL_LABELS = ['20 | 1', '6 | 10', '3 | 19', '11 | 14'];
export const CAL_POINTS = [9, 99, 189, 279].map(d => {
  const a = d * Math.PI / 180;
  return [R.d2 * Math.sin(a), -R.d2 * Math.cos(a)];
});

export function boardColour(x, y) {
  const r = Math.hypot(x, y);
  if (r > R.edge) return [92, 74, 58];
  if (r > R.d2) return [24, 24, 26];
  if (wireDist(x, y) < 0.7) return [170, 172, 176];
  if (r <= R.bull) return [200, 24, 46];
  if (r <= R.outer) return [14, 125, 62];
  const even = sectorIndex(x, y) % 2 === 0;
  const ring = r >= R.d1 || (r >= R.t1 && r <= R.t2);
  if (ring) return even ? [200, 24, 46] : [14, 125, 62];
  return even ? [28, 28, 30] : [230, 218, 190];
}
