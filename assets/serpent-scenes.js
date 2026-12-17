/* Water Serpent Plumbing - fixture scenes: the serpent clears a blocked toilet, shower, sink or bath.
   Used on the matching service pages. Markup: <div class="ts-scene" data-scene="toilet"><canvas></canvas>...</div> */
(function () {
  'use strict';
  var doc = document, bands = doc.querySelectorAll('.ts-scene');
  if (!bands.length || !doc.createElement('canvas').getContext) return;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- the serpent (same drawing as the homepage intro) ---- */
    function tri(c, x1, y1, x2, y2, x3, y3) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); c.fill(); }
    var CREAM = '#ddd7c0', CREAM2 = '#c8c2aa', BONE = '#f3efdf', TEAL = '#00c4c8', TEAL2 = '#0a8f93', INK = '#1d2a24';
    function serpent(g, hx, t, amp, jaw) {
      var c = g.ctx, mid = g.mid, ph = g.ph, u = g.u, N = 30;
      var sp = 7.2 * u, R = 9.5 * u, i, x, y, r, f, k, pts = [];
      for (i = 0; i < N; i++) {
        f = i / (N - 1); x = hx - i * sp;
        y = mid + ph * 0.04 + Math.sin(x * 0.045 / u - t * 9) * ph * amp * (0.2 + 0.8 * f);
        pts.push([x, y, R * Math.pow(1 - f, 0.75) + 1.6 * u]);
      }
      x = pts[N - 1][0]; y = pts[N - 1][1]; // tail: teal flame fin
      c.fillStyle = TEAL2; tri(c, x + 3 * u, y, x - 16 * u, y - 9 * u, x - 9 * u, y);
      c.fillStyle = TEAL; tri(c, x + 3 * u, y, x - 18 * u, y + 2 * u, x - 9 * u, y + 7 * u);
      for (i = N - 2; i >= 1; i--) { // teal dorsal mane running down the back
        x = pts[i][0]; y = pts[i][1]; r = pts[i][2]; k = 1.5 + (i < 8 ? (8 - i) * 0.12 : 0);
        c.fillStyle = i % 2 ? TEAL : TEAL2;
        tri(c, x + r * 0.5, y - r * 0.75, x - r * 1.5, y - r * (k + 0.35 + 0.2 * Math.sin(t * 12 + i)), x - r * 0.75, y - r * 0.7);
      }
      for (i = N - 1; i >= 0; i--) { // scaled body, tail first
        x = pts[i][0]; y = pts[i][1]; r = pts[i][2];
        c.fillStyle = i % 2 ? CREAM2 : CREAM; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill();
        c.fillStyle = BONE; c.beginPath(); c.ellipse(x, y + r * 0.5, r * 0.75, r * 0.45, 0, 0, 6.3); c.fill(); // belly plates
        c.strokeStyle = 'rgba(60,70,58,0.6)'; c.lineWidth = 0.9 * u; // scale edges
        c.beginPath(); c.arc(x - r * 0.25, y - r * 0.1, r * 0.8, -1.15, 1.0); c.stroke();
        if (r > 4 * u) { c.beginPath(); c.arc(x - r * 0.25, y - r * 0.55, r * 0.5, -0.9, 0.9); c.stroke(); }
      }
      // ---- dragon head ----
      x = pts[0][0]; y = pts[0][1]; r = R * 1.45;
      var wv = Math.sin(t * 10) * r * 0.18;
      for (k = 0; k < 5; k++) { // mane streaming back from the skull
        c.fillStyle = k % 2 ? TEAL2 : TEAL;
        tri(c, x + r * (0.5 - k * 0.3), y - r * 0.6, x - r * (1.5 + k * 0.45), y - r * (1.75 - k * 0.42) + wv * (k + 1) * 0.5, x - r * (0.3 + k * 0.3), y + r * (-0.1 + k * 0.12));
      }
      c.strokeStyle = BONE; c.lineCap = 'round'; c.lineJoin = 'round'; // antlers
      c.lineWidth = 2.4 * u; c.beginPath(); c.moveTo(x + r * 0.35, y - r * 0.75); c.quadraticCurveTo(x - r * 0.5, y - r * 2.0, x - r * 2.1, y - r * 2.1); c.stroke();
      c.lineWidth = 1.8 * u; c.beginPath(); c.moveTo(x - r * 0.55, y - r * 1.72); c.lineTo(x - r * 0.75, y - r * 2.5); c.stroke();
      c.beginPath(); c.moveTo(x + r * 0.75, y - r * 0.8); c.quadraticCurveTo(x + r * 0.5, y - r * 1.7, x - r * 0.6, y - r * 2.05); c.stroke();
      c.save(); c.translate(x + r * 0.55, y + r * 0.22); c.rotate(jaw * 0.55); // lower jaw swings open
      c.fillStyle = '#7a1420'; c.beginPath(); c.moveTo(0, -r * 0.3); c.lineTo(r * 1.9, -r * 0.05); c.lineTo(r * 0.2, r * 0.3); c.closePath(); c.fill();
      c.fillStyle = CREAM2; c.beginPath(); c.moveTo(-r * 0.3, -r * 0.05); c.lineTo(r * 2.05, 0); c.quadraticCurveTo(r * 2.1, r * 0.4, r * 1.2, r * 0.5); c.lineTo(-r * 0.2, r * 0.6); c.closePath(); c.fill();
      c.fillStyle = '#fff'; tri(c, r * 1.75, 0, r * 1.9, -r * 0.42, r * 2.02, 0); tri(c, r * 1.2, 0, r * 1.3, -r * 0.3, r * 1.42, 0);
      c.fillStyle = TEAL2; tri(c, r * 0.2, r * 0.5, r * 0.5, r * 1.25 + wv, r * 1.0, r * 0.5); // beard
      c.restore();
      if (jaw > 0.05) { c.fillStyle = '#7a1420'; c.beginPath(); c.moveTo(x + r * 0.5, y); c.lineTo(x + r * 2.5, y + r * 0.05); c.lineTo(x + r * 0.6, y + r * 0.45); c.closePath(); c.fill(); }
      c.fillStyle = CREAM; // skull and long upper snout
      c.beginPath(); c.ellipse(x + r * 0.45, y - r * 0.08, r * 1.15, r * 0.92, 0, 0, 6.3); c.fill();
      c.beginPath(); c.moveTo(x + r * 0.7, y - r * 0.85); c.quadraticCurveTo(x + r * 1.9, y - r * 0.5, x + r * 2.45, y - r * 0.72);
      c.quadraticCurveTo(x + r * 2.95, y - r * 0.55, x + r * 2.85, y + r * 0.02); c.lineTo(x + r * 0.7, y + r * 0.28); c.closePath(); c.fill();
      c.fillStyle = '#fff'; tri(c, x + r * 2.35, y + r * 0.04, x + r * 2.5, y + r * 0.55, x + r * 2.68, y + r * 0.03); tri(c, x + r * 1.75, y + r * 0.1, x + r * 1.86, y + r * 0.45, x + r * 2.0, y + r * 0.08);
      c.fillStyle = INK; c.beginPath(); c.arc(x + r * 2.55, y - r * 0.38, r * 0.1, 0, 6.3); c.fill(); // nostril
      c.fillStyle = '#ffe27a'; c.beginPath(); c.ellipse(x + r * 1.0, y - r * 0.33, r * 0.36, r * 0.27, 0, 0, 6.3); c.fill(); // eye
      c.fillStyle = INK; c.beginPath(); c.ellipse(x + r * 1.05, y - r * 0.33, r * 0.1, r * 0.25, 0, 0, 6.3); c.fill();
      c.strokeStyle = TEAL2; c.lineWidth = 2.6 * u; c.beginPath(); c.moveTo(x + r * 0.45, y - r * 0.85); c.lineTo(x + r * 1.5, y - r * 0.52); c.stroke(); // brow
      c.strokeStyle = BONE; c.lineWidth = 1.1 * u; // whiskers
      c.beginPath(); c.moveTo(x + r * 2.6, y - r * 0.25); c.bezierCurveTo(x + r * 3.3, y - r * 1.4, x + r * 1.8, y - r * 1.9 + wv, x + r * 1.0, y - r * 1.55 - wv); c.stroke();
      c.beginPath(); c.moveTo(x + r * 2.5, y - r * 0.1); c.bezierCurveTo(x + r * 3.0, y + r * 1.5, x + r * 1.6, y + r * 1.7 - wv, x + r * 0.6, y + r * 1.5 + wv); c.stroke();
      return [x + r * 2.7, y + r * 0.22];
    }

  var DW = 960, DH = 520, FLOOR = 300, PY = 412, PH = 74, TOP = PY - PH / 2, BOT = PY + PH / 2, JET = 1.7, HIT = 2.6;
  var POR = '#e8e4d8', POR2 = '#d9d4c5', SHADE = '#b7b2a2', STEEL = '#9aa39c', DARK = '#0a1512';
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function mix(a, b, k) { return Math.round(a + (b - a) * k); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  // water surface inside a clipped shape, between x0 and x1, down to yb
  function pool(c, S, x0, x1, level, yb, alpha) {
    var x, busy = S.q > 0 && S.q < 2;
    c.fillStyle = S.W(alpha); c.beginPath(); c.moveTo(x0, yb);
    for (x = x0; x <= x1; x += 8) c.lineTo(x, level + Math.sin(x * 0.07 + S.t * (busy ? 9 : 2)) * (busy ? 3 : 1.2));
    c.lineTo(x1, yb); c.closePath(); c.fill();
  }
  function bubbles(c, S, level, bottom) {
    if (S.q > 0) return;
    for (var i = 0, p, y; i < S.bub.length; i++) { p = S.bub[i]; y = bottom - ((S.t * p.sp + p.ph) % 1) * (bottom - level); c.strokeStyle = 'rgba(220,215,180,0.7)'; c.lineWidth = 1.2; c.beginPath(); c.arc(p.x + Math.sin(S.t * 3 + i) * 3, y, p.r, 0, 6.3); c.stroke(); }
  }
  function swirl(c, S, cx, level, w) {
    if (S.q <= 0 || S.q >= 1.8) return;
    c.strokeStyle = 'rgba(220,250,252,' + (0.7 * (1 - S.q / 1.8)) + ')'; c.lineWidth = 2;
    for (var i = 0; i < 3; i++) { c.beginPath(); c.ellipse(cx, level + 8 + i * 6, Math.max(4, w - i * w * 0.27), 4, 0, S.t * 9 + i, S.t * 9 + i + 4.2); c.stroke(); }
  }
  function smell(c, S, x0, y0, gap) {
    var st = 1 - ease(S.q / 0.7), i, y, x; if (st <= 0) return;
    c.strokeStyle = 'rgba(165,180,85,' + 0.75 * st + ')'; c.lineWidth = 3; c.lineCap = 'round';
    for (i = 0; i < 3; i++) { c.beginPath(); for (y = 0; y <= 54; y += 6) { x = x0 + i * gap + Math.sin(y * 0.16 + S.t * 3 + i * 2) * 7; if (y) c.lineTo(x, y0 - y - i % 2 * 8); else c.moveTo(x, y0 - i % 2 * 8); } c.stroke(); }
  }
  function sparkles(c, S, list) {
    if (S.q <= 1.2) return; c.fillStyle = '#00e5ea';
    list.forEach(function (s) { var z = (0.5 + 0.5 * Math.sin(S.t * 4 + s[2])) * 9 * ease((S.q - 1.2) / 0.5) + 1; c.beginPath(); c.moveTo(s[0], s[1] - z); c.quadraticCurveTo(s[0], s[1], s[0] + z, s[1]); c.quadraticCurveTo(s[0], s[1], s[0], s[1] + z); c.quadraticCurveTo(s[0], s[1], s[0] - z, s[1]); c.quadraticCurveTo(s[0], s[1], s[0], s[1] - z); c.fill(); });
  }
  // a waste pipe drawn as a tube you can see into
  function tube(c, S, path, w) {
    c.lineCap = 'butt'; c.lineJoin = 'round';
    c.strokeStyle = '#c3cbc5'; c.lineWidth = w + 8; c.stroke(path);
    c.strokeStyle = DARK; c.lineWidth = w; c.stroke(path);
    c.strokeStyle = S.W(0.85); c.lineWidth = w - 5; c.stroke(path);
  }
  function drip(c, S, x, y0, y1) { // slow drip from a tap
    var f = (S.t * 0.9) % 1, y = y0 + (y1 - y0) * f * f;
    c.fillStyle = 'rgba(160,235,240,0.9)'; c.beginPath(); c.ellipse(x, y, 2.4, 3.6, 0, 0, 6.3); c.fill();
  }

  var SCENES = {
    toilet: {
      rx0: 195, rx1: 249, bubX: [300, 385],
      cols: ['#cfc9b6', '#b3ad9b', '#8f8a78', '#6f5a3c', '#5b4630', '#e2ddcc', '#7a6a55'],
      init: function () {
        var p = new Path2D(); p.moveTo(262, 200); p.lineTo(400, 200); p.quadraticCurveTo(400, 250, 362, 264); p.lineTo(330, 268); p.quadraticCurveTo(306, 262, 300, 240); p.quadraticCurveTo(292, 212, 262, 200); p.closePath(); this.bowl = p;
        p = new Path2D(); p.moveTo(342, 258); p.quadraticCurveTo(300, 296, 270, 268); p.quadraticCurveTo(254, 238, 240, 234); p.quadraticCurveTo(222, 234, 222, 262); p.lineTo(222, 306); this.trap = p;
      },
      draw: function (c, S) {
        c.lineJoin = 'round'; c.strokeStyle = SHADE; c.lineWidth = 3;
        c.fillStyle = POR2; rr(c, 206, 62, 16, 132, 7); c.fill(); c.stroke();
        c.fillStyle = POR; rr(c, 112, 76, 98, 150, 12); c.fill(); c.stroke();
        rr(c, 106, 64, 110, 18, 8); c.fill(); c.stroke();
        c.fillStyle = STEEL; rr(c, 150, 58, 22, 8, 4); c.fill();
        c.fillStyle = POR; c.beginPath(); c.moveTo(196, 196); c.lineTo(414, 196); c.quadraticCurveTo(418, 250, 372, 284); c.lineTo(360, FLOOR - 2); c.lineTo(188, FLOOR - 2); c.quadraticCurveTo(196, 250, 196, 196); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = POR2; rr(c, 198, 186, 220, 13, 6); c.fill(); c.stroke();
        c.fillStyle = DARK; c.fill(this.bowl);
        c.strokeStyle = DARK; c.lineWidth = 24; c.lineCap = 'butt'; c.stroke(this.trap);
        c.strokeStyle = S.W(0.85); c.lineWidth = 19; c.stroke(this.trap);
        var level = 207 + 38 * ease(S.q / 1.5);
        c.save(); c.clip(this.bowl); pool(c, S, 250, 410, level, 280, 0.88 - 0.3 * S.k); bubbles(c, S, level, 262); swirl(c, S, 334, level, 44); c.restore();
        smell(c, S, 292, 176, 40); sparkles(c, S, [[246, 150, 0], [430, 168, 1.7], [300, 118, 3.1], [392, 128, 4.4]]);
      }
    },
    sink: {
      rx0: 194, rx1: 230, bubX: [240, 330],
      cols: ['#d8cf9a', '#c9b86a', '#e6dfb8', '#a8956a', '#8a7a4a', '#efe8c8', '#6f5a3c'],
      init: function () {
        var p = new Path2D(); p.moveTo(218, 146); p.lineTo(352, 146); p.lineTo(352, 196); p.quadraticCurveTo(352, 214, 334, 214); p.lineTo(236, 214); p.quadraticCurveTo(218, 214, 218, 196); p.closePath(); this.basin = p;
        p = new Path2D(); p.moveTo(285, 212); p.lineTo(285, 252); p.bezierCurveTo(285, 286, 247, 286, 247, 254); p.bezierCurveTo(247, 228, 212, 228, 212, 256); p.lineTo(212, FLOOR + 8); this.trap = p;
      },
      draw: function (c, S) {
        c.lineJoin = 'round';
        c.fillStyle = '#12281f'; c.strokeStyle = '#2c4a3b'; c.lineWidth = 3; rr(c, 122, 158, 278, FLOOR - 160, 4); c.fill(); c.stroke();   // cupboard, door off
        c.fillStyle = '#2c4a3b'; c.fillRect(122, FLOOR - 14, 278, 12);
        tube(c, S, this.trap, 18);
        c.fillStyle = POR2; c.strokeStyle = SHADE; rr(c, 106, 146, 310, 15, 4); c.fill(); c.stroke();                                  // benchtop
        c.fillStyle = DARK; c.fill(this.basin);
        var level = 158 + 62 * ease(S.q / 1.6);
        c.save(); c.clip(this.basin); pool(c, S, 210, 360, level, 220, 0.9 - 0.3 * S.k); bubbles(c, S, level, 210); swirl(c, S, 285, level, 40);
        if (S.q < 0.6) { c.fillStyle = 'rgba(225,205,120,' + 0.55 * (1 - ease(S.q / 0.6)) + ')'; [[244, 0], [300, 2], [332, 4]].forEach(function (g) { c.beginPath(); c.ellipse(g[0] + Math.sin(S.t + g[1]) * 4, level + 3, 13, 3, 0, 0, 6.3); c.fill(); }); } // grease film
        c.restore();
        c.strokeStyle = STEEL; c.lineWidth = 4; c.stroke(this.basin);
        c.fillStyle = POR2; c.fillRect(210, 143, 150, 5);
        c.strokeStyle = STEEL; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(186, 144); c.lineTo(186, 104); c.quadraticCurveTo(186, 80, 214, 80); c.lineTo(240, 80); c.quadraticCurveTo(254, 80, 254, 96); c.stroke(); // mixer tap
        c.lineWidth = 6; c.beginPath(); c.moveTo(186, 112); c.lineTo(166, 100); c.stroke();
        if (S.q <= 0) drip(c, S, 254, 104, level);
        smell(c, S, 262, 132, 34); sparkles(c, S, [[150, 110, 0], [384, 118, 1.7], [300, 70, 3.1], [430, 190, 4.4]]);
      }
    },
    shower: {
      rx0: 262, rx1: 298, bubX: [170, 400], hair: 1,
      cols: ['#3a2a1c', '#5b4630', '#2a1e14', '#6f5a3c', '#b3ad9b', '#4a3826', '#cfc9b6'],
      init: function () {
        var i; this.drops = []; for (i = 0; i < 26; i++) this.drops.push({ a: rnd(-0.42, 0.42), ph: rnd(0, 1), sp: rnd(1.3, 1.9) });
        var p = new Path2D(); p.rect(146, 240, 268, 44); this.tray = p;
      },
      draw: function (c, S) {
        var i, d, f, x, y, level = 262 + 24 * ease(S.q / 1.6);
        // spray from the rose
        c.lineCap = 'round'; c.lineWidth = 2;
        for (i = 0; i < this.drops.length; i++) { d = this.drops[i]; f = (S.t * d.sp + d.ph) % 1; x = 262 + d.a * (20 + 190 * f); y = 116 + (Math.min(level, 284) - 116) * f;
          c.strokeStyle = 'rgba(170,240,245,' + (0.25 + 0.5 * (1 - f)) + ')'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + d.a * 5, y + 13); c.stroke(); }
        // standing water in the base
        c.save(); c.clip(this.tray); pool(c, S, 140, 420, level, 290, 0.85 - 0.3 * S.k); bubbles(c, S, level, 284); swirl(c, S, 280, level - 6, 46); c.restore();
        c.lineJoin = 'round'; c.fillStyle = POR; c.strokeStyle = SHADE; c.lineWidth = 3;
        c.beginPath(); c.moveTo(130, 258); c.lineTo(146, 258); c.lineTo(146, 284); c.lineTo(414, 284); c.lineTo(414, 258); c.lineTo(430, 258); c.lineTo(430, FLOOR - 2); c.lineTo(130, FLOOR - 2); c.closePath(); c.fill(); c.stroke(); // shower base
        c.fillStyle = DARK; c.fillRect(264, 283, 32, FLOOR - 283); c.fillStyle = S.W(0.85); c.fillRect(267, 283, 26, FLOOR - 283);         // waste
        c.strokeStyle = STEEL; c.lineWidth = 3; c.beginPath(); c.moveTo(258, 284); c.lineTo(302, 284); c.stroke();
        c.strokeStyle = 'rgba(150,230,235,0.28)'; c.lineWidth = 6; c.beginPath(); c.moveTo(422, 56); c.lineTo(422, 258); c.stroke();      // glass screen
        c.strokeStyle = 'rgba(230,255,255,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(420, 56); c.lineTo(420, 258); c.stroke();
        c.strokeStyle = STEEL; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(152, 258); c.lineTo(152, 100); c.quadraticCurveTo(152, 78, 174, 78); c.lineTo(262, 78); c.lineTo(262, 96); c.stroke(); // riser + arm
        c.fillStyle = STEEL; c.beginPath(); c.moveTo(250, 96); c.lineTo(274, 96); c.lineTo(292, 112); c.lineTo(232, 112); c.closePath(); c.fill();
        c.fillStyle = '#c3cbc5'; rr(c, 143, 176, 18, 26, 5); c.fill();                                                                     // mixer
        sparkles(c, S, [[200, 150, 0], [370, 130, 1.7], [330, 60, 3.1], [200, 232, 4.4]]);
      }
    },
    bath: {
      rx0: 152, rx1: 188, bubX: [190, 400], hair: 1,
      cols: ['#3a2a1c', '#cfc9b6', '#5b4630', '#e2ddcc', '#8f8a78', '#4a3826', '#b3ad9b'],
      init: function () {
        var p = new Path2D(); p.moveTo(126, 172); p.lineTo(424, 172); p.quadraticCurveTo(422, 262, 388, 264); p.lineTo(160, 264); p.quadraticCurveTo(128, 262, 126, 172); p.closePath(); this.tub = p;
        p = new Path2D(); p.moveTo(170, 262); p.lineTo(170, FLOOR + 8); this.waste = p;
      },
      draw: function (c, S) {
        var level = 186 + 84 * ease(S.q / 2.0), dy = Math.min(level, 252) + Math.sin(S.t * 2.2) * (S.q > 2 ? 0 : 1.6), dx = 318;
        c.lineJoin = 'round';
        tube(c, S, this.waste, 18);
        c.fillStyle = POR; c.strokeStyle = SHADE; c.lineWidth = 3;
        c.beginPath(); c.moveTo(112, 170); c.lineTo(438, 170); c.quadraticCurveTo(438, 276, 396, 278); c.lineTo(154, 278); c.quadraticCurveTo(112, 276, 112, 170); c.closePath(); c.fill(); c.stroke(); // tub
        c.fillStyle = POR2; rr(c, 204, 278, 22, FLOOR - 280, 3); c.fill(); c.stroke(); rr(c, 378, 278, 22, FLOOR - 280, 3); c.fill(); c.stroke();  // feet
        c.fillStyle = POR; rr(c, 100, 160, 350, 14, 7); c.fill(); c.stroke();                                                                // rim
        c.fillStyle = DARK; c.fill(this.tub);
        c.save(); c.clip(this.tub); pool(c, S, 120, 430, level, 270, 0.86 - 0.3 * S.k); bubbles(c, S, level, 262); swirl(c, S, 176, level - 2, 34);
        // rubber duck rides the water down
        c.fillStyle = '#f2c230'; c.beginPath(); c.ellipse(dx, dy - 5, 17, 11, 0, 0, 6.3); c.fill(); c.beginPath(); c.arc(dx + 12, dy - 19, 9, 0, 6.3); c.fill();
        c.fillStyle = '#e07b1a'; c.beginPath(); c.moveTo(dx + 19, dy - 21); c.lineTo(dx + 29, dy - 17); c.lineTo(dx + 19, dy - 14); c.closePath(); c.fill();
        c.fillStyle = '#1d2a24'; c.beginPath(); c.arc(dx + 14, dy - 21, 1.6, 0, 6.3); c.fill();
        c.fillStyle = '#dba91f'; c.beginPath(); c.ellipse(dx - 4, dy - 5, 8, 5, -0.3, 0, 6.3); c.fill();
        c.restore();
        c.strokeStyle = STEEL; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(118, 160); c.lineTo(118, 132); c.quadraticCurveTo(118, 116, 134, 116); c.lineTo(150, 116); c.quadraticCurveTo(160, 116, 160, 128); c.stroke(); // tap
        if (S.q <= 0) drip(c, S, 160, 136, level);
        sparkles(c, S, [[230, 130, 0], [420, 140, 1.7], [330, 96, 3.1], [140, 226, 4.4]]);
      }
    }
  };

  function Scene(band) {
    var cv = band.querySelector('canvas'), ctx = cv.getContext('2d'), F = SCENES[band.getAttribute('data-scene')] || SCENES.toilet;
    var rx0 = F.rx0, rx1 = F.rx1, CX0 = rx1 + 47, CX1 = rx1 + 107, STOP = CX1 + PH * 2.1;
    var G = { ctx: ctx, mid: PY, ph: PH, u: PH / 60 }, S = { t: 0, q: -HIT, k: 0, bub: [], W: null };
    var clog = [], specks = [], streaks = [], last = 0, raf = 0, seen = false, i, wr, wg, wb;
    F.init();
    S.W = function (a) { return 'rgba(' + wr + ',' + wg + ',' + wb + ',' + a + ')'; };
    var drain = new Path2D(); drain.moveTo(rx0, FLOOR); drain.lineTo(rx1, FLOOR); drain.lineTo(rx1, TOP - 3); drain.quadraticCurveTo(rx1, TOP, rx1 + 15, TOP); drain.lineTo(DW + 30, TOP); drain.lineTo(DW + 30, BOT); drain.lineTo(rx0 + 67, BOT); drain.quadraticCurveTo(rx0, BOT, rx0, TOP - 3); drain.closePath();
    function size() {
      var d = Math.min(window.devicePixelRatio || 1, 2), w = band.clientWidth, sc = w / DW; if (!w) return;
      cv.width = Math.round(w * d); cv.height = Math.round(w * DH / DW * d); ctx.setTransform(d * sc, 0, 0, d * sc, 0, 0);
    }
    function build() {
      clog = []; for (i = 0; i < 46; i++) clog.push({ x: rnd(CX0, CX1), y: rnd(TOP + 8, BOT - 8), r: rnd(7, 17), c: F.cols[i % F.cols.length], vx: rnd(220, 640), vy: rnd(-130, 130), sp: rnd(-5, 5) });
      specks = []; for (i = 0; i < 70; i++) specks.push({ x: rnd(0, DW), y: rnd(FLOOR + 10, DH), r: rnd(0.8, 2.2) });
      streaks = []; for (i = 0; i < 22; i++) streaks.push({ x: rnd(0, DW), y: rnd(0.6, 0.92), l: rnd(18, 60), v: rnd(260, 480), a: rnd(0.2, 0.55) });
      S.bub = []; for (i = 0; i < 7; i++) S.bub.push({ x: rnd(F.bubX[0], F.bubX[1]), ph: rnd(0, 1), sp: rnd(0.35, 0.8), r: rnd(2, 4.5) });
      S.t = 0;
    }
    function headX(t) { // swim up the drain towards the blockage, rear back, blast, then ride out with the flush
      var back = STOP + 16, q;
      if (t < 1.4) return DW + 60 - (DW + 60 - STOP) * ease((t - 0.2) / 1.2);
      if (t < JET) return STOP + 16 * ease((t - 1.4) / (JET - 1.4));
      if (t < HIT) return back + Math.sin(t * 90) * 0.8;
      q = t - HIT - 0.35; return q < 0 ? back : back + q * q * 520 + q * 120;
    }
    function draw(dt) {
      var t = S.t, q = t - HIT, k = ease(q / 1.0), p, x, y;
      S.q = q; S.k = k; wr = mix(104, 0, k); wg = mix(98, 196, k); wb = mix(60, 200, k);
      ctx.clearRect(0, 0, DW, DH); ctx.save();
      if (q > 0 && q < 0.35 && !still) ctx.translate(rnd(-3, 3) * (1 - q / 0.35), rnd(-3, 3) * (1 - q / 0.35));
      // wall, floor and the ground underneath
      ctx.fillStyle = '#0d2118'; ctx.fillRect(-10, -10, DW + 20, FLOOR + 10);
      ctx.strokeStyle = 'rgba(0,196,200,0.07)'; ctx.lineWidth = 1;
      for (x = 30; x < DW; x += 62) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FLOOR); ctx.stroke(); }
      for (y = 52; y < FLOOR; y += 62) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(DW, y); ctx.stroke(); }
      ctx.fillStyle = '#060d0a'; ctx.fillRect(-10, FLOOR, DW + 20, DH - FLOOR + 10);
      ctx.fillStyle = 'rgba(120,150,125,0.18)'; for (i = 0; i < specks.length; i++) { p = specks[i]; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill(); }
      ctx.fillStyle = '#243b30'; ctx.fillRect(-10, FLOOR - 3, DW + 20, 7);
      // ---- the drain under the floor ----
      ctx.fillStyle = '#040b08'; ctx.fill(drain);
      ctx.save(); ctx.clip(drain);
      if (q <= 0) { ctx.fillStyle = S.W(0.8); ctx.fillRect(rx0 - 15, FLOOR, CX0 + 20 - rx0 + 15, 200); } // backed up behind the blockage
      else {
        var front = CX0 + q * 1150, lvl = PY + PH * (0.5 - 0.55 * (1 - 0.55 * ease((q - 1.6) / 1.4))), xe = Math.min(front, DW + 30);
        ctx.fillStyle = S.W(0.55); ctx.beginPath(); ctx.moveTo(rx0 + 5, BOT);
        for (x = rx0 + 5; x <= xe; x += 10) ctx.lineTo(x, lvl + Math.sin(x * 0.03 + t * 8) * 2.2);
        ctx.lineTo(xe, BOT); ctx.closePath(); ctx.fill();
        ctx.fillStyle = S.W(0.55 * (1 - ease((q - 1.4) / 1.2))); ctx.fillRect(rx0 + 9, FLOOR, rx1 - rx0 - 18, 130); // water dropping down from the fixture
        ctx.lineCap = 'round'; ctx.lineWidth = 1.8;
        for (i = 0; i < streaks.length; i++) { p = streaks[i]; p.x += p.v * dt; if (p.x > DW + 60) p.x = rx1; if (p.x > front || p.x < rx1) continue;
          y = TOP + PH * p.y; if (y < lvl + 3) continue; ctx.strokeStyle = 'rgba(200,250,252,' + p.a + ')'; ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x - p.l, y); ctx.stroke(); }
      }
      var hx = headX(t), jetting = t > JET && q < 0, jig = jetting ? 0.6 + 2.4 * (t - JET) / (HIT - JET) : 0, fade = q > 0 ? Math.max(0, 1 - q / 1.2) : 1;
      if (fade > 0) { // the blockage
        ctx.globalAlpha = fade;
        for (i = 0; i < clog.length; i++) { p = clog[i]; x = p.x + rnd(-jig, jig); y = p.y + rnd(-jig, jig);
          if (q > 0) { x = p.x + p.vx * q; y = Math.max(TOP + p.r * 0.5, Math.min(BOT - p.r * 0.5, p.y + p.vy * q)); }
          if (F.hair && i % 2) { ctx.strokeStyle = p.c; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, p.r, p.sp + (q > 0 ? q * p.sp : 0), p.sp + (q > 0 ? q * p.sp : 0) + 4.4); ctx.stroke(); }
          else { ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(x, y, p.r, p.r * 0.72, q > 0 ? p.sp * q : p.sp, 0, 6.3); ctx.fill(); } }
        ctx.globalAlpha = 1;
      }
      if (q > 0 && q < 0.5) { ctx.strokeStyle = 'rgba(0,229,234,' + (1 - q / 0.5) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse((CX0 + CX1) / 2, PY, PH * (0.4 + q * 2.6), PH * (0.4 + q * 1.1), 0, 0, 6.3); ctx.stroke(); }
      // the serpent faces left here, so draw it mirrored
      ctx.save(); ctx.translate(DW, 0); ctx.scale(-1, 1);
      var jaw = jetting ? 1 : ease((t - 1.3) / 0.3) * (q < 0 ? 0.5 : 1 - ease(q / 0.4));
      var m = serpent(G, DW - hx, t, jetting ? 0.05 : 0.12, jaw);
      if (jetting) { // 5000 PSI jet into the blockage
        var x2 = DW - (CX1 + 2), on = ease((t - JET) / 0.12), reach = m[0] + (x2 - m[0]) * on, sp = PH * 0.17, g;
        g = ctx.createLinearGradient(m[0], 0, x2, 0); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(0,229,234,0.55)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(m[0], m[1] - 1.5); ctx.lineTo(reach, PY - sp + rnd(-1, 1)); ctx.lineTo(reach, PY + sp + rnd(-1, 1)); ctx.lineTo(m[0], m[1] + 1.5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(m[0], m[1]); ctx.lineTo(reach, PY + rnd(-sp, sp) * 0.8); ctx.stroke(); }
        if (on >= 1) for (i = 0; i < 16; i++) { var a = rnd(1.9, 4.4), r = rnd(4, 26); ctx.fillStyle = 'rgba(200,250,252,' + rnd(0.4, 0.95) + ')'; ctx.beginPath(); ctx.arc(x2 + Math.cos(a) * r, PY + Math.sin(a) * r * 0.9, rnd(0.8, 2.6), 0, 6.3); ctx.fill(); }
      }
      ctx.restore(); ctx.restore();
      ctx.strokeStyle = '#2d6e47'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.stroke(drain); // pipe wall
      ctx.strokeStyle = 'rgba(160,230,190,0.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(rx1 + 17, TOP - 4); ctx.lineTo(DW, TOP - 4); ctx.stroke();
      ctx.fillStyle = '#060d0a'; ctx.fillRect(rx0 + 1, FLOOR - 8, rx1 - rx0 - 2, 12); // open top where the fixture connects
      if (jetting && t > JET + 0.12) { // pressure tag in the ground above the jet
        x = (hx - 40 + CX1) / 2; ctx.font = '900 15px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; ctx.textAlign = 'center';
        var tw = ctx.measureText('5000 PSI').width + 14; ctx.fillStyle = '#04231f'; ctx.strokeStyle = '#00e5ea'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.rect(x - tw / 2, TOP - 34, tw, 22); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#00e5ea'; ctx.fillText('5000 PSI', x, TOP - 18);
      }
      F.draw(ctx, S);
      ctx.restore();
      band.classList.toggle('ts-cleared', q > 1.0);
    }
    function frame(now) {
      var dt = Math.min((now - last) / 1000 || 0, 0.05); last = now; S.t += dt; draw(dt);
      raf = requestAnimationFrame(frame);
    }
    function play() { if (still || raf) return; last = performance.now(); raf = requestAnimationFrame(frame); }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    size(); build();
    if (still) { S.t = 9; draw(0); window.addEventListener('resize', function () { size(); draw(0); }); return; }
    draw(0);
    window.addEventListener('resize', function () { size(); if (!raf) draw(0); });
    band.addEventListener('click', function () { build(); play(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        var e = es[es.length - 1];
        if (e.isIntersecting) { if (!seen && e.intersectionRatio < 0.45) return; if (!seen) { seen = true; S.t = 0; } play(); } else stop();
      }, { threshold: [0, 0.45] }).observe(band);
    } else play();
  }
  for (var n = 0; n < bands.length; n++) Scene(bands[n]);
})();
