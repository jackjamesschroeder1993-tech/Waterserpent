// A simulated camera: renders a dartboard seen in perspective, with darts
// that stick out of it. Used for the demo mode and for measuring how well
// the detector does when the true answer is known.
import { boardColour, CAL_POINTS } from './board.js';

const norm = v => { const l = Math.hypot(...v); return v.map(c => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const FLIGHTS = ['#ff3b6b', '#2ad4ff', '#ffd23b', '#f4f4f4', '#8b5cff', '#ff8a1f'];

export class SimCamera {
  // cam: position in mm (x right, y up, z out of the board) and focal length in px.
  constructor(w = 960, h = 540, cam = { x: 330, y: -280, z: 640, f: 0.78 * 960 }, rnd = Math.random) {
    this.w = w; this.h = h; this.rnd = rnd; this.cam = cam;
    this.canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.C = [cam.x, cam.y, cam.z];
    this.fw = norm(this.C.map(c => -c));
    this.rt = norm(cross(this.fw, [0, 1, 0]));
    this.upv = cross(this.rt, this.fw);
    this.darts = []; this.hand = 0; this.frame = 0; this.shadow = [0.12, -0.3];
    this.buildBackground();
    this.render();
  }

  // World point (x right, y up, z out) to pixel.
  projW(p) {
    const d = [p[0] - this.C[0], p[1] - this.C[1], p[2] - this.C[2]];
    const z = dot(d, this.fw);
    return [this.w / 2 + this.cam.f * dot(d, this.rt) / z, this.h / 2 - this.cam.f * dot(d, this.upv) / z, this.cam.f / z];
  }
  // Board point (mm, y down) to pixel.
  project(x, y, height = 0) { return this.projW([x, -y, height]); }
  // Pixel to board point.
  toBoard(u, v) {
    const xn = (u - this.w / 2) / this.cam.f, yn = (v - this.h / 2) / this.cam.f;
    const dir = [0, 1, 2].map(i => this.fw[i] + this.rt[i] * xn - this.upv[i] * yn);
    const s = -this.C[2] / dir[2];
    return [this.C[0] + s * dir[0], -(this.C[1] + s * dir[1])];
  }
  calibPoints() { return CAL_POINTS.map(([x, y]) => this.project(x, y).slice(0, 2)); }

  buildBackground() {
    const { w, h } = this, base = new Uint8ClampedArray(w * h * 4);
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p += 4) {
      let r = 0, g = 0, b = 0;
      for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
        const [bx, by] = this.toBoard(x + ox, y + oy);
        const c = this.C[2] / (this.fw[2] + this.rt[2] * (x - w / 2) / this.cam.f - this.upv[2] * (y - h / 2) / this.cam.f) < 0 ? boardColour(bx, by) : [60, 50, 44];
        r += c[0]; g += c[1]; b += c[2];
      }
      base[p] = r / 4; base[p + 1] = g / 4; base[p + 2] = b / 4; base[p + 3] = 255;
    }
    // A few pre-noised copies stand in for sensor noise.
    this.bg = [];
    for (let k = 0; k < 4; k++) {
      const img = new ImageData(w, h), d = img.data;
      for (let p = 0; p < base.length; p += 4) {
        const n = (this.rnd() - 0.5) * 10;
        d[p] = base[p] + n; d[p + 1] = base[p + 1] + n; d[p + 2] = base[p + 2] + n; d[p + 3] = 255;
      }
      this.bg.push(img);
    }
  }

  throwAt(x, y, tilt) {
    const r = this.rnd;
    tilt = tilt || [(r() - 0.5) * 0.3, (r() - 0.3) * 0.35];
    this.darts.push({ x, y, tilt, age: 0, flight: FLIGHTS[Math.floor(r() * FLIGHTS.length)], shaft: r() < 0.5 ? '#222' : '#ddd' });
  }
  pull() { this.hand = 5; }
  clear() { this.darts = []; this.hand = 0; }

  drawDart(d, shadow) {
    const ctx = this.ctx;
    let tx = d.tilt[0], ty = d.tilt[1];
    if (d.age < 3) { tx += (this.rnd() - 0.5) * 0.15; ty += (this.rnd() - 0.5) * 0.15; }
    const A = norm([tx, ty, 1]), p1 = norm(cross(A, [0, 1, 0])), p2 = cross(A, p1);
    const W0 = [d.x, -d.y, 0];
    const at = (l, a = 0, b = 0) => {
      let p = [0, 1, 2].map(i => W0[i] + A[i] * l + p1[i] * a + p2[i] * b);
      if (shadow) p = [p[0] + p[2] * this.shadow[0], p[1] + p[2] * this.shadow[1], 0];
      return this.projW(p);
    };
    const seg = (l0, l1, wmm, col) => {
      const a = at(l0), b = at(l1);
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, wmm * (a[2] + b[2]) / 2); ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    };
    if (shadow) {
      seg(0, 22, 1.5, 'rgba(0,0,0,0.16)'); seg(22, 115, 5, 'rgba(0,0,0,0.16)'); seg(115, 155, 22, 'rgba(0,0,0,0.16)');
      return;
    }
    seg(0, 22, 1.4, '#b9bcc2'); seg(22, 70, 6.5, '#8d939c'); seg(70, 116, 3.2, d.shaft);
    ctx.fillStyle = d.flight;
    for (const [a, b] of [[1, 0], [0, 1]]) {
      ctx.beginPath();
      [[112, 0], [124, 15], [154, 15], [149, 0], [154, -15], [124, -15]].forEach(([l, s], i) => {
        const q = at(l, a * s, b * s);
        i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
      });
      ctx.closePath(); ctx.fill();
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.putImageData(this.bg[this.frame++ % this.bg.length], 0, 0);
    if (this.hand > 0 && --this.hand === 2) this.darts = [];
    for (const d of this.darts) this.drawDart(d, true);
    for (const d of this.darts) { this.drawDart(d, false); d.age++; }
    if (this.hand > 0) {
      const c = this.project(40 * this.hand - 80, 0);
      ctx.fillStyle = '#c99a7a';
      ctx.beginPath(); ctx.ellipse(c[0], c[1] + 60, 150, 260, 0.3, 0, 7); ctx.fill();
    }
  }
  pixels() { return this.ctx.getImageData(0, 0, this.w, this.h).data; }
}
