// Camera vision: board homography and dart detection by frame differencing.
// Everything here works on plain RGBA pixel arrays so it can be tested
// without a camera.

export function solveH(src, dst) {
  const A = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    const d = A[c][c];
    if (Math.abs(d) < 1e-12) return null;
    for (let k = c; k < 9; k++) A[c][k] /= d;
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c];
      if (f) for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  return [...A.map(r => r[8]), 1];
}

export function applyH(H, x, y) {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}

export function invH(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map(v => v / det);
}

// Recover the camera pose from the board homography, assuming square pixels
// and the principal point at the image centre. Used to know which way a dart
// (which sticks out of the board) leans in the picture.
export function poseFromH(H, w, h) {
  const cx = w / 2, cy = h / 2;
  const h1 = [H[0] - cx * H[6], H[3] - cy * H[6], H[6]];
  const h2 = [H[1] - cx * H[7], H[4] - cy * H[7], H[7]];
  const h3 = [H[2] - cx * H[8], H[5] - cy * H[8], H[8]];
  const d1 = h1[2] * h2[2], n1 = -(h1[0] * h2[0] + h1[1] * h2[1]);
  const d2 = h1[2] ** 2 - h2[2] ** 2, n2 = h2[0] ** 2 + h2[1] ** 2 - h1[0] ** 2 - h1[1] ** 2;
  const f2 = Math.abs(d1) > Math.abs(d2) ? n1 / d1 : n2 / d2;
  const big = Math.max(w, h);
  let f = Math.sqrt(f2);
  if (!(f > 0.3 * big && f < 5 * big)) f = 0.8 * big;
  const k = v => [v[0] / f, v[1] / f, v[2]];
  let a = k(h1), b = k(h2), t = k(h3);
  let s = 2 / (Math.hypot(...a) + Math.hypot(...b));
  if (t[2] * s < 0) s = -s;
  a = a.map(v => v * s); b = b.map(v => v * s); t = t.map(v => v * s);
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const up = -(c[0] * t[0] + c[1] * t[1] + c[2] * t[2]) > 0 ? 1 : -1;
  return { f, cx, cy, a, b, c, t, up };
}

// Project a point `height` mm out of the board (towards the thrower).
export function projPose(P, X, Y, height) {
  const z = height * P.up;
  const x = P.a[0] * X + P.b[0] * Y + P.c[0] * z + P.t[0];
  const y = P.a[1] * X + P.b[1] * Y + P.c[1] * z + P.t[1];
  const w = P.a[2] * X + P.b[2] * Y + P.c[2] * z + P.t[2];
  return [P.cx + P.f * x / w, P.cy + P.f * y / w];
}

const STEP = 4; // subsampling for the cheap per-frame motion check

export class Detector {
  constructor(w, h) {
    this.w = w; this.h = h;
    const n = w * h;
    this.M = new Uint8Array(n); this.K = new Uint8Array(n); this.D = new Uint8Array(n);
    this.lab = new Int32Array(n); this.stack = new Int32Array(n); this.mask = new Uint8Array(n);
    this.lw = Math.ceil(w / STEP); this.lh = Math.ceil(h / STEP);
    this.curL = new Uint8Array(this.lw * this.lh); this.prevL = new Uint8Array(this.lw * this.lh);
    this.ref = new Uint8ClampedArray(n * 4); this.empty = new Uint8ClampedArray(n * 4);
    this.settleMs = 350; this.tipExtendMm = 0; this.shadows = true;
    this.reset();
  }

  setH(H) {
    const { w, h } = this;
    this.H = H; this.Hi = invH(H); this.pose = poseFromH(H, w, h);
    const o = applyH(H, 0, 0), a = applyH(H, 50, 0), b = applyH(H, 0, 50);
    this.s = (Math.hypot(a[0] - o[0], a[1] - o[1]) + Math.hypot(b[0] - o[0], b[1] - o[1])) / 100; // px per mm
    const Hi = this.Hi, sign = Math.sign(Hi[6] * o[0] + Hi[7] * o[1] + Hi[8]);
    let area = 0;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const q = Hi[6] * x + Hi[7] * y + Hi[8];
      let v = 0;
      if (q * sign > 0) {
        const X = (Hi[0] * x + Hi[1] * y + Hi[2]) / q, Y = (Hi[3] * x + Hi[4] * y + Hi[5]) / q;
        if (X * X + Y * Y < 450 * 450) v = 1;
      }
      this.mask[i] = v; area += v;
    }
    this.maskArea = area;
    this.minArea = Math.max(25, 35 * this.s * this.s);
    this.reset();
  }

  // Forget everything; the next frame is taken as the empty board.
  reset() {
    this.started = false; this.dartsOn = 0; this.blocked = false; this.noise = 2;
    this.lastMotion = -1e9; this.lastCheck = -1e9; this.dirty = false;
  }

  process(px, t) {
    if (!this.H) return null;
    const { w, h, lw, lh, mask } = this;
    const cur = this.curL, prev = this.prevL;
    const thr = Math.max(16, 5 * this.noise);
    let count = 0, sum = 0, n = 0;
    for (let ly = 0, j = 0; ly < lh; ly++) for (let lx = 0; lx < lw; lx++, j++) {
      const i = ly * STEP * w + lx * STEP, p = i * 4;
      const L = (px[p] + 2 * px[p + 1] + px[p + 2]) >> 2;
      cur[j] = L;
      if (mask[i]) { const d = Math.abs(L - prev[j]); sum += d; n++; if (d > thr) count++; }
    }
    this.curL = prev; this.prevL = cur;
    if (!this.started) {
      this.ref.set(px); this.empty.set(px); this.started = true; this.lastMotion = t;
      return null;
    }
    const moving = count > Math.max(8, 0.0015 * n);
    if (!moving) this.noise = 0.9 * this.noise + 0.1 * (sum / Math.max(1, n));
    if (moving) { this.lastMotion = t; this.dirty = true; return null; }
    if (t - this.lastMotion < this.settleMs) return null;
    if (!this.dirty && t - this.lastCheck < 500) return null;
    this.lastCheck = t; this.dirty = false;
    return this.analyse(px);
  }

  // Mark pixels of `px` that differ from `base`; returns how many survive
  // despeckling (result in this.K).
  diff(px, base) {
    const { w, h, mask, M, K } = this;
    const T = Math.min(150, Math.max(48, this.noise * 10 + 36));
    // Compensate for auto-exposure drift with one overall gain.
    let sa = 0, sb = 0;
    for (let i = 0; i < w * h; i += 37) if (mask[i]) { const p = i * 4; sa += px[p] + px[p + 1] + px[p + 2]; sb += base[p] + base[p + 1] + base[p + 2]; }
    let g = sa > 0 ? sb / sa : 1;
    if (Math.abs(g - 1) < 0.02 || g < 0.6 || g > 1.6) g = 1;
    this.g = g; this.T = T;
    const shadows = this.shadows;
    for (let i = 0, p = 0; i < w * h; i++, p += 4) {
      let v = 0;
      if (mask[i]) {
        const r = px[p] * g, gg = px[p + 1] * g, b = px[p + 2] * g;
        const br = base[p], bg = base[p + 1], bb = base[p + 2];
        if (Math.abs(r - br) + Math.abs(gg - bg) + Math.abs(b - bb) > T) {
          v = 1;
          if (shadows) { // a shadow darkens a little without changing colour
            const lc = r + gg + b, lb = br + bg + bb, q = lc / lb;
            if (q > 0.7 && q < 0.97 && Math.abs(r - br * q) + Math.abs(gg - bg * q) + Math.abs(b - bb * q) < 0.04 * lb + 8) v = 0;
          }
        }
      }
      M[i] = v;
    }
    let kept = 0;
    K.fill(0);
    for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
      if (!M[i]) continue;
      const nb = M[i - 1] + M[i + 1] + M[i - w] + M[i + w] + M[i - w - 1] + M[i - w + 1] + M[i + w - 1] + M[i + w + 1];
      if (nb >= 2) { K[i] = 1; kept++; }
    }
    return kept;
  }

  analyse(px) {
    const { w, h, K, D, lab, stack } = this;
    if (this.dartsOn > 0 && this.diff(px, this.empty) < this.minArea * 0.6) {
      this.ref.set(px); this.empty.set(px); this.dartsOn = 0; this.blocked = false;
      return { type: 'takeout' };
    }
    const changed = this.diff(px, this.ref);
    if (changed < this.minArea) {
      this.ref.set(px);
      if (this.dartsOn === 0 && changed < this.minArea * 0.25) this.empty.set(px);
      const was = this.blocked; this.blocked = false;
      return was ? { type: 'clear' } : null;
    }
    if (changed > 0.18 * this.maskArea) {
      const was = this.blocked; this.blocked = true;
      return was ? null : { type: 'blocked' };
    }
    this.blocked = false;

    // Dilate by 2px so a dart broken up by same-coloured background joins up.
    const tmp = this.M; tmp.fill(0); D.fill(0);
    for (let y = 0; y < h; y++) for (let x = 2, i = y * w + 2; x < w - 2; x++, i++)
      if (K[i - 2] | K[i - 1] | K[i] | K[i + 1] | K[i + 2]) tmp[i] = 1;
    for (let y = 2; y < h - 2; y++) for (let x = 0, i = y * w; x < w; x++, i++)
      if (tmp[i - 2 * w] | tmp[i - w] | tmp[i] | tmp[i + w] | tmp[i + 2 * w]) D[i] = 1;

    // Label connected components.
    lab.fill(0);
    const comps = [null];
    for (let s0 = 0; s0 < w * h; s0++) {
      if (!D[s0] || lab[s0]) continue;
      const id = comps.length, c = { area: 0, sx: 0, sy: 0, x0: w, x1: 0, y0: h, y1: 0 };
      let sp = 0; stack[sp++] = s0; lab[s0] = id;
      while (sp) {
        const i = stack[--sp], x = i % w, y = (i - x) / w;
        if (K[i]) { c.area++; c.sx += x; c.sy += y; }
        if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = yy * w + xx;
          if (D[j] && !lab[j]) { lab[j] = id; stack[sp++] = j; }
        }
      }
      comps.push(c);
    }
    let main = 0;
    for (let i = 1; i < comps.length; i++) if (!main || comps[i].area > comps[main].area) main = i;
    if (!main || comps[main].area < this.minArea * 0.5) { this.ref.set(px); return null; }

    const sel = new Uint8Array(comps.length); sel[main] = 1;
    const pca = () => {
      let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
      for (let i = 1; i < comps.length; i++) if (sel[i]) { const c = comps[i]; x0 = Math.min(x0, c.x0); x1 = Math.max(x1, c.x1); y0 = Math.min(y0, c.y0); y1 = Math.max(y1, c.y1); }
      for (let y = y0; y <= y1; y++) for (let x = x0, i = y * w + x0; x <= x1; x++, i++) {
        if (!K[i] || !sel[lab[i]]) continue;
        n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
      }
      const mx = sx / n, my = sy / n, cxx = sxx / n - mx * mx, cyy = syy / n - my * my, cxy = sxy / n - mx * my;
      const th = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
      const tr = cxx + cyy, df = Math.sqrt(Math.max(0, (cxx - cyy) ** 2 + 4 * cxy * cxy));
      return { n, mx, my, ax: Math.cos(th), ay: Math.sin(th), l1: (tr + df) / 2, l2: (tr - df) / 2, x0, x1, y0, y1 };
    };
    let P = pca();
    // A dart sticks out of the board, so in the picture it runs from the tip
    // towards where "out of the board" projects. (ux, uy) is that direction.
    const [bx, by] = applyH(this.Hi, P.mx, P.my);
    const p0 = projPose(this.pose, bx, by, 0), p1 = projPose(this.pose, bx, by, 80);
    let ux = p1[0] - p0[0], uy = p1[1] - p0[1];
    const ul = Math.hypot(ux, uy), pxPerOut = ul / 80;
    const poseOk = ul > 0.1 * 80 * this.s;
    if (poseOk) { ux /= ul; uy /= ul; }
    // Pull in fragments lying along the same line: the rest of a dart whose
    // middle is hidden against a same-coloured segment.
    const lx = poseOk ? ux : P.ax, ly = poseOk ? uy : P.ay;
    const reach = poseOk ? 170 * pxPerOut + 10 : Math.sqrt(P.l1) * 2 + 70 * this.s;
    let merged = false;
    for (let i = 1; i < comps.length; i++) {
      const c = comps[i];
      if (sel[i] || c.area < 4) continue;
      const dx = c.sx / c.area - P.mx, dy = c.sy / c.area - P.my;
      const along = Math.abs(dx * lx + dy * ly);
      if (along < reach && Math.abs(-dx * ly + dy * lx) < 4 * this.s + 3 + 0.27 * along) { sel[i] = 1; merged = true; }
    }
    if (merged) P = pca();
    if (P.n < this.minArea) { this.ref.set(px); return null; }

    // Was something removed rather than added? Compare against the empty board.
    let dc = 0, dr = 0;
    const E = this.empty, Rf = this.ref;
    for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0, i = y * w + P.x0; x <= P.x1; x++, i++) {
      if (!K[i] || !sel[lab[i]]) continue;
      const p = i * 4;
      dc += Math.abs(px[p] - E[p]) + Math.abs(px[p + 1] - E[p + 1]) + Math.abs(px[p + 2] - E[p + 2]);
      dr += Math.abs(Rf[p] - E[p]) + Math.abs(Rf[p + 1] - E[p + 1]) + Math.abs(Rf[p + 2] - E[p + 2]);
    }
    if (dc < 0.6 * dr) {
      this.ref.set(px); this.dartsOn = Math.max(0, this.dartsOn - 1);
      return { type: 'removed' };
    }

    let { ax, ay } = P;
    if (poseOk) {
      if (P.l1 < 4.8 * P.l2) { ax = ux; ay = uy; } // stubby blob: trust the geometry over PCA
      else if (ax * ux + ay * uy < 0) { ax = -ax; ay = -ay; }
    }
    const proj = [];
    for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0, i = y * w + P.x0; x <= P.x1; x++, i++) {
      if (K[i] && sel[lab[i]]) proj.push(((x - P.mx) * ax + (y - P.my) * ay) * 4096 | 0, i);
    }
    const m = proj.length / 2, ps = new Float64Array(m);
    for (let i = 0; i < m; i++) ps[i] = proj[i * 2] / 4096;
    const sorted = Float64Array.from(ps).sort();
    if (!poseOk) { // head-on camera: fall back to "the thin end is the tip"
      const lo = sorted[Math.floor(m * 0.2)], hi = sorted[Math.floor(m * 0.8)];
      let wl = 0, nl = 0, wh = 0, nh = 0;
      for (let i = 0; i < m; i++) {
        const j = proj[i * 2 + 1], x = j % w, y = (j - x) / w;
        const perp = Math.abs(-(x - P.mx) * ay + (y - P.my) * ax);
        if (ps[i] <= lo) { wl += perp; nl++; } else if (ps[i] >= hi) { wh += perp; nh++; }
      }
      if (wh / Math.max(1, nh) < wl / Math.max(1, nl)) { ax = -ax; ay = -ay; for (let i = 0; i < m; i++) ps[i] = -ps[i]; sorted.reverse(); for (let i = 0; i < m; i++) sorted[i] = -sorted[i]; }
    }
    const pMin = sorted[Math.min(2, m - 1)];
    let tx = 0, ty = 0, tn = 0;
    for (let i = 0; i < m; i++) if (ps[i] <= pMin + 1.5) { const j = proj[i * 2 + 1], x = j % w; tx += x; ty += (j - x) / w; tn++; }
    tx /= tn; ty /= tn;
    // The steel point is thin and often too faint for the main threshold.
    // Follow it outward from the end of the blob at a lower threshold.
    const g = this.g, Tlow = this.T * 0.45, Rf2 = this.ref, shadows = this.shadows;
    const dval = (x, y) => {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= w || y >= h) return 0;
      const p = (y * w + x) * 4;
      const r = px[p] * g, gg = px[p + 1] * g, b = px[p + 2] * g, br = Rf2[p], bg = Rf2[p + 1], bb = Rf2[p + 2];
      const d = Math.abs(r - br) + Math.abs(gg - bg) + Math.abs(b - bb);
      if (shadows && d > 0) {
        const lb = br + bg + bb, q = (r + gg + b) / lb;
        if (q > 0.7 && q < 0.97 && Math.abs(r - br * q) + Math.abs(gg - bg * q) + Math.abs(b - bb * q) < 0.04 * lb + 8) return 0;
      }
      return d;
    };
    const maxSteps = Math.round(30 * (poseOk ? pxPerOut : this.s)) + 2;
    let cxp = tx, cyp = ty, gap = 0;
    for (let k = 0; k < maxSteps && gap < 3; k++) {
      cxp -= ax; cyp -= ay;
      let best = 0, bo = 0;
      for (const o of [0, -1, 1]) { const d = dval(cxp - ay * o, cyp + ax * o); if (d > best) { best = d; bo = o; } }
      if (best >= Tlow) { cxp += -ay * bo * 0.5; cyp += ax * bo * 0.5; tx = cxp; ty = cyp; gap = 0; } else gap++;
    }
    const ext = this.tipExtendMm * this.s;
    tx -= ax * ext; ty -= ay * ext;
    const [X, Y] = applyH(this.Hi, tx, ty);
    this.ref.set(px); this.dartsOn++;
    return { type: 'dart', x: X, y: Y, px: tx, py: ty, area: P.n };
  }
}

// Fine-tune hand-placed calibration points against what the camera sees:
// the red/green treble and double rings (found by colour saturation) and the
// straight boundaries between segments (found by colour steps). Returns the
// adjusted points, or null if the board could not be made out.
export function refineCalibration(px, w, h, pts, boardPts) {
  const sample = (x, y) => {
    const xi = Math.round(x), yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= w || yi >= h) return null;
    const p = (yi * w + xi) * 4;
    return [px[p], px[p + 1], px[p + 2]];
  };
  const residuals = (P, obs, clip) => {
    const H = solveH(boardPts, P);
    if (!H) return null;
    const Hi = invH(H);
    return obs.map(o => {
      const [X, Y] = applyH(Hi, o.u, o.v);
      const r = o.rho ? Math.hypot(X, Y) - o.rho : X * o.nx + Y * o.ny;
      return Math.abs(r) > clip ? 0 : r;
    });
  };
  let cur = pts.map(p => p.slice()), used = 0;
  for (const win of [9, 6, 4, 3]) {
    const H = solveH(boardPts, cur);
    if (!H) return null;
    const obs = [];
    // Ring bands: centre of the saturated (red/green) stretch along a radius.
    for (let k = 0; k < 120; k++) {
      const a = (k + 0.5) * 3 * Math.PI / 180, sx = Math.sin(a), sy = -Math.cos(a);
      for (const rho of [103, 166]) {
        let sw = 0, st = 0, peak = 0;
        for (let t = -4 - win; t <= 4 + win; t += 0.4) {
          const c = sample(...applyH(H, (rho + t) * sx, (rho + t) * sy));
          if (!c) { sw = 0; break; }
          const sat = Math.max(...c) - Math.min(...c);
          if (sat > peak) peak = sat;
          if (sat > 45) { sw += sat; st += sat * t; }
        }
        if (sw > 0 && peak > 70) { const p = applyH(H, (rho + st / sw) * sx, (rho + st / sw) * sy); obs.push({ u: p[0], v: p[1], rho }); }
      }
    }
    // Segment boundaries: strongest colour step across each one.
    for (let i = 0; i < 20; i++) {
      const a = (i * 18 + 9) * Math.PI / 180, sx = Math.sin(a), sy = -Math.cos(a), nx = Math.cos(a), ny = Math.sin(a);
      for (const r of [50, 65, 80, 120, 135, 150]) {
        const lim = Math.min(win, r * 0.13), cols = [];
        for (let t = -lim - 1; t <= lim + 1; t += 0.4) cols.push(sample(...applyH(H, r * sx + t * nx, r * sy + t * ny)));
        if (cols.includes(null)) continue;
        let best = 0, bt = 0;
        for (let j = 2; j < cols.length - 2; j++) {
          const g = Math.abs(cols[j + 2][0] - cols[j - 2][0]) + Math.abs(cols[j + 2][1] - cols[j - 2][1]) + Math.abs(cols[j + 2][2] - cols[j - 2][2]);
          if (g > best) { best = g; bt = -lim - 1 + j * 0.4; }
        }
        if (best > 90) { const p = applyH(H, r * sx + bt * nx, r * sy + bt * ny); obs.push({ u: p[0], v: p[1], nx, ny }); }
      }
    }
    if (obs.length < 80) return null;
    used = obs.length;
    // Gauss-Newton over the eight point coordinates.
    for (let it = 0; it < 4; it++) {
      const r0 = residuals(cur, obs, win * 1.3);
      if (!r0) return null;
      const J = [];
      for (let j = 0; j < 8; j++) {
        const P = cur.map(p => p.slice()); P[j >> 1][j & 1] += 0.25;
        const r1 = residuals(P, obs, 1e9);
        J.push(r1.map((v, i) => r0[i] === 0 ? 0 : (v - r0[i]) / 0.25));
      }
      const A = [], b = [];
      for (let j = 0; j < 8; j++) {
        A.push([]);
        for (let k = 0; k < 8; k++) { let s = 0; for (let i = 0; i < r0.length; i++) s += J[j][i] * J[k][i]; A[j].push(s + (j === k ? 1e-6 : 0)); }
        let s = 0; for (let i = 0; i < r0.length; i++) s += J[j][i] * r0[i];
        b.push(-s);
      }
      for (let c = 0; c < 8; c++) { // solve A d = b
        let p = c;
        for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
        [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
        if (Math.abs(A[c][c]) < 1e-12) return null;
        for (let r = 0; r < 8; r++) {
          if (r === c) continue;
          const f = A[r][c] / A[c][c];
          for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
          b[r] -= f * b[c];
        }
      }
      for (let j = 0; j < 8; j++) cur[j >> 1][j & 1] += Math.max(-8, Math.min(8, b[j] / A[j][j]));
    }
  }
  for (let i = 0; i < 4; i++) if (Math.hypot(cur[i][0] - pts[i][0], cur[i][1] - pts[i][1]) > 0.06 * Math.max(w, h)) return null; // wandered off: don't trust it
  cur.used = used;
  return cur;
}
