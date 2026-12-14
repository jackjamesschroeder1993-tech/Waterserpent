/* Homepage-only motion & interaction (loaded with defer; no dependencies).
   Scroll reveals, stat count-up, review stars, service-card spotlight,
   hero bubbles and the "what's your drain doing?" symptom checker. */
(function () {
  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  function all(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }

  /* ---- Symptom checker (tabs) ---- */
  var chips = all('.hm-chip'), panels = all('.hm-panel');
  function pick(i, focus) {
    chips.forEach(function (c, n) {
      c.setAttribute('aria-selected', n === i ? 'true' : 'false');
      c.tabIndex = n === i ? 0 : -1;
    });
    panels.forEach(function (p, n) { p.classList.toggle('hm-active', n === i); });
    if (focus) chips[i].focus();
  }
  chips.forEach(function (c, i) {
    c.addEventListener('click', function () { pick(i); });
    c.addEventListener('keydown', function (e) {
      var k = e.key, n = chips.length;
      if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); pick((i + 1) % n, true); }
      else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); pick((i + n - 1) % n, true); }
      else if (k === 'Home') { e.preventDefault(); pick(0, true); }
      else if (k === 'End') { e.preventDefault(); pick(n - 1, true); }
    });
  });
  if (chips.length) pick(0);

  /* ---- Review stars: wrap each star so they can pop in one at a time ---- */
  all('.testimonial-card .stars').forEach(function (el) {
    var stars = el.textContent.trim().split('');
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', stars.length + ' out of 5 stars');
    el.textContent = '';
    stars.forEach(function (s, i) {
      var sp = doc.createElement('span');
      sp.textContent = s; sp.style.setProperty('--i', i); sp.setAttribute('aria-hidden', 'true');
      el.appendChild(sp);
    });
  });

  /* ---- Step-by-step enquiry form ---- */
  var form = doc.getElementById('contact-form'), steps = all('.hm-step', form), cur = 0;
  var fill = doc.getElementById('hm-progress-fill'), status = doc.getElementById('hm-step-status'), labels = all('.hm-progress-steps li', form);
  function show(i, focus) {
    cur = i;
    steps.forEach(function (st, n) { st.classList.toggle('hm-current', n === i); });
    labels.forEach(function (l, n) { l.classList.toggle('hm-on', n <= i); });
    if (fill) fill.style.transform = 'scaleX(' + (i + 1) / steps.length + ')';
    if (status) status.textContent = 'Step ' + (i + 1) + ' of ' + steps.length + (i === steps.length - 1 ? ' — last one' : i === 0 ? ' — takes under a minute' : '');
    if (focus) { var f = steps[i].querySelector('.hm-tile, input:not([type=checkbox]), select, textarea'); if (f) f.focus({ preventScroll: true }); }
  }
  if (form && steps.length) {
    form.classList.add('hm-stepped');
    // urgency: big tap targets that drive the original <select>
    var sel = doc.getElementById('cf-urgency'), note = doc.getElementById('hm-emerg-note');
    if (sel) {
      var tiles = doc.createElement('div'); tiles.className = 'hm-tiles'; tiles.setAttribute('role', 'group'); tiles.setAttribute('aria-label', 'How urgent is this?');
      all('option', sel).forEach(function (o) {
        if (!o.value) return;
        var t = doc.createElement('button'); t.type = 'button'; t.className = 'hm-tile'; t.textContent = o.textContent; t.setAttribute('aria-pressed', 'false');
        t.addEventListener('click', function () {
          sel.value = o.value;
          all('.hm-tile', tiles).forEach(function (x) { x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); });
          if (note) note.hidden = o.value !== 'Emergency';
        });
        tiles.appendChild(t);
      });
      sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
      sel.parentNode.insertBefore(tiles, sel.nextSibling);
    }
    all('.hm-next', form).forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (cur === 0) { // the problem description is the only required field before the last step
          var g = doc.getElementById('fg-message'), m = doc.getElementById('cf-message');
          if (!m.value.trim()) { g.classList.add('has-error'); m.focus(); return; }
          g.classList.remove('has-error');
        }
        show(cur + 1, true);
      });
    });
    all('.hm-back', form).forEach(function (btn) { btn.addEventListener('click', function () { show(cur - 1, true); }); });
  }

  /* ---- Symptom checker -> enquiry form, with the service already chosen ---- */
  all('.hm-prefill').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var svc = doc.getElementById('cf-service'), target = doc.getElementById('enquiry');
      if (!svc || !target || !form || form.style.display === 'none') return; // fall back to the plain #enquiry jump
      e.preventDefault();
      svc.value = a.getAttribute('data-service');
      if (steps.length) show(0);
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      var box = form.parentNode; box.classList.remove('hm-flash'); void box.offsetWidth; box.classList.add('hm-flash');
      setTimeout(function () { var m = doc.getElementById('cf-message'); if (m) m.focus({ preventScroll: true }); }, reduce ? 0 : 700);
    });
  });

  /* ---- The serpent itself: shared by the intro and the swim-through effects ---- */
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

  /* ---- Intro: the water serpent swims down a blocked pipe and smashes the clog ---- */
  (function () {
    var band = doc.querySelector('.hm-pipe'), inner = doc.querySelector('.inner-hero');
    if (!band && inner) {
      band = doc.createElement('div'); band.className = 'hm-pipe'; band.setAttribute('aria-hidden', 'true'); band.title = 'Tap to replay';
      band.innerHTML = '<canvas></canvas><span class="hm-pipe-caption">Blocked drain?&nbsp;<b>Cleared.</b></span>';
      inner.insertBefore(band, inner.firstChild);
    }
    var cv = band && band.querySelector('canvas');
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d'), W = 0, H = 0, top, bot, ph, mid, cx, u;
    var G, clog = [], roots = [], streaks = [], specks = [], t0 = null, raf = 0, onScreen = true, last = 0;
    var JET = 1.6, HIT = 2.3, END = 4.15, N = 30;
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
    function size() {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      W = band.clientWidth; H = band.clientHeight;
      cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      top = H * 0.16; bot = H * 0.84; ph = bot - top; mid = (top + bot) / 2; G = { ctx: ctx, mid: mid, ph: ph, u: ph / 60 }; cx = W * (W < 700 ? 0.66 : 0.6); u = ph / 60;
      var cols = ['#5b4630', '#6f5a3c', '#4a3a28', '#7a6a55', '#3c3227', '#8a7a5a', '#565046'], i;
      clog = [];
      for (i = 0; i < 54; i++) clog.push({ x: cx + rnd(-ph * 0.42, ph * 0.42), y: rnd(top + 3, bot - 3), r: rnd(ph * 0.07, ph * 0.2), c: cols[i % cols.length], vx: rnd(160, 620), vy: rnd(-190, 190), sp: rnd(-6, 6) });
      roots = [];
      for (i = 0; i < 7; i++) roots.push({ x: cx + rnd(-ph * 0.4, ph * 0.4), l: rnd(ph * 0.45, ph * 0.95), w: rnd(1.2, 3) * u, k: rnd(0.8, 1.6), vx: rnd(200, 500) });
      streaks = [];
      for (i = 0; i < Math.round(W / 38); i++) streaks.push({ x: rnd(0, W), y: rnd(0.52, 0.94), l: rnd(14, 54), v: rnd(240, 470), a: rnd(0.15, 0.5) });
      specks = [];
      for (i = 0; i < Math.round(W / 22); i++) specks.push({ x: rnd(0, W), y: Math.random() < 0.5 ? rnd(0, top - 5) : rnd(bot + 5, H), r: rnd(0.5, 1.6) });
    }
    function headX(t) { // glide in, rear back, hold while the jet blasts, then power out the far end
      var stop = cx - ph * 2.0, back = stop - 16 * u;
      if (t < 1.4) return -30 * u + (stop + 30 * u) * ease((t - 0.2) / 1.2);
      if (t < JET) return stop - 16 * u * ease((t - 1.4) / (JET - 1.4));
      if (t < HIT) return back + Math.sin(t * 90) * 0.8 * u; // recoil shudder from the jet
      var q = t - HIT; return back + q * 240 * u + q * q * 560 * u;
    }
    function jet(m, t) { // high-pressure water blast from the mouth into the blockage
      var x1 = m[0], y1 = m[1], x2 = cx - ph * 0.36, on = ease((t - JET) / 0.12), i, g, a;
      var reach = x1 + (x2 - x1) * on, spread = ph * 0.16;
      g = ctx.createLinearGradient(x1, 0, x2, 0); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(0,229,234,0.55)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x1, y1 - 1.5 * u); ctx.lineTo(reach, mid - spread + rnd(-1, 1) * u); ctx.lineTo(reach, mid + spread + rnd(-1, 1) * u); ctx.lineTo(x1, y1 + 1.5 * u); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * u; ctx.lineCap = 'round';
      for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(reach, mid + rnd(-spread, spread) * 0.8); ctx.stroke(); }
      if (on < 1) return;
      for (i = 0; i < 16; i++) { // spray kicking back off the blockage
        a = rnd(1.9, 4.4); g = rnd(4, 26) * u;
        ctx.fillStyle = 'rgba(200,250,252,' + rnd(0.4, 0.95) + ')'; ctx.beginPath(); ctx.arc(x2 + Math.cos(a) * g, mid + Math.sin(a) * g * 0.9, rnd(0.8, 2.6) * u, 0, 6.3); ctx.fill();
      }
      ctx.font = '900 ' + Math.round(11 * u) + 'px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#04231f'; ctx.strokeStyle = '#00e5ea'; ctx.lineWidth = 1.2 * u; g = ctx.measureText('5000 PSI').width + 10 * u; a = (x1 + x2) / 2;
      ctx.beginPath(); ctx.rect(a - g / 2, top + 2.5 * u, g, 14 * u); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#00e5ea'; ctx.fillText('5000 PSI', a, top + 13.2 * u);
    }
    function frame(now) {
      raf = 0;
      if (t0 === null) t0 = now;
      var t = reduce ? 99 : (now - t0) / 1000, dt = Math.min((now - last) / 1000 || 0, 0.05), q = t - HIT, i, p, x, y;
      last = now;
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      if (q > 0 && q < 0.35) ctx.translate(rnd(-3, 3) * (1 - q / 0.35), rnd(-3, 3) * (1 - q / 0.35)); // impact shake
      ctx.fillStyle = 'rgba(120,150,125,0.16)'; // soil
      for (i = 0; i < specks.length; i++) { p = specks[i]; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill(); }
      ctx.fillStyle = '#040b08'; ctx.fillRect(-9, top, W + 18, ph); // bore
      // water: murky and backed up behind the clog, then a clean surge runs the length of the pipe
      var front = q > 0 ? cx + q * 1100 : cx, lvl = 0.14 + 0.36 * ease(q / 0.9), mix = ease(q / 0.7);
      var wy = top + ph * lvl, wave = function (xx) { return Math.sin(xx * 0.03 + t * (q > 0 ? 7 : 1.5)) * (q > 0 ? 2.2 : 1) * u; };
      ctx.fillStyle = 'rgba(' + Math.round(86 - 86 * mix) + ',' + Math.round(96 + 100 * mix) + ',' + Math.round(62 + 138 * mix) + ',' + (0.6 - 0.28 * mix) + ')';
      ctx.beginPath(); ctx.moveTo(-9, bot);
      for (x = -9; x <= Math.min(front, W + 9); x += 8) ctx.lineTo(x, wy + wave(x));
      ctx.lineTo(Math.min(front, W + 9), bot); ctx.closePath(); ctx.fill();
      if (q > 0) {
        ctx.lineCap = 'round'; ctx.lineWidth = 1.6 * u;
        for (i = 0; i < streaks.length; i++) {
          p = streaks[i]; p.x += p.v * dt; if (p.x > W + 60) p.x = -60;
          if (p.x > front) continue;
          ctx.strokeStyle = 'rgba(190,250,252,' + p.a + ')'; y = top + ph * p.y;
          ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x - p.l, y); ctx.stroke();
        }
      }
      // the blockage
      var hx = headX(t), jetting = t > JET && q < 0, jig = jetting ? (0.6 + 2.2 * (t - JET) / (HIT - JET)) * u : 0, fade = q > 0 ? Math.max(0, 1 - q / 1.15) : 1;
      if (fade > 0) {
        ctx.globalAlpha = fade; ctx.lineCap = 'round'; ctx.strokeStyle = '#6b4a2b';
        for (i = 0; i < roots.length; i++) {
          p = roots[i]; x = p.x + (q > 0 ? p.vx * q : 0); ctx.lineWidth = p.w;
          ctx.beginPath(); ctx.moveTo(x, top - 2); ctx.bezierCurveTo(x + 8 * u * p.k, top + p.l * 0.3, x - 9 * u * p.k, top + p.l * 0.65, x + (q > 0 ? 30 * q * u : 4 * u), top + p.l); ctx.stroke();
        }
        for (i = 0; i < clog.length; i++) {
          p = clog[i]; x = p.x + rnd(-jig, jig); y = p.y + rnd(-jig, jig);
          if (q > 0) { x = p.x + p.vx * q * u; y = p.y + p.vy * q * u; y = Math.max(top + p.r * 0.5, Math.min(bot - p.r * 0.5, y)); }
          ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(x, y, p.r, p.r * 0.78, q > 0 ? p.sp * q : p.sp, 0, 6.3); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (q > 0 && q < 0.5) { // impact burst
        ctx.strokeStyle = 'rgba(0,229,234,' + (1 - q / 0.5) + ')'; ctx.lineWidth = 3 * u;
        ctx.beginPath(); ctx.ellipse(cx, mid, ph * (0.3 + q * 2.4), ph * (0.3 + q * 1.1), 0, 0, 6.3); ctx.stroke();
      }
      if (t < END + 1) { var mouth = serpent(G, hx, t, jetting ? 0.05 : 0.13, jetting ? 1 : ease((t - 1.3) / 0.3) * (q < 0 ? 0.5 : 1 - ease(q / 0.4))); if (jetting) jet(mouth, t); }
      else { // afterwards the serpent patrols the clear pipe now and then
        var loop = (t - END - 1) % 11, len = N * 7.2 * u;
        if (loop > 6.5) serpent(G, -40 * u + (W + len + 80 * u) * ((loop - 6.5) / 4.5), t, 0.13, 0);
      }
      // pipe walls and collars on top, so everything stays inside the pipe
      var wall = 4.5 * u;
      ctx.fillStyle = '#2d6e47'; ctx.fillRect(-9, top - wall, W + 18, wall); ctx.fillRect(-9, bot, W + 18, wall);
      ctx.fillStyle = 'rgba(160,230,190,0.35)'; ctx.fillRect(-9, top - wall, W + 18, 1.2 * u);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-9, bot + wall - 1.2 * u, W + 18, 1.2 * u);
      for (x = W * 0.12; x < W; x += Math.max(240, W * 0.26)) {
        ctx.fillStyle = '#3d8f5f'; ctx.fillRect(x, top - wall - 2.5 * u, 9 * u, wall + 2.5 * u); ctx.fillRect(x, bot, 9 * u, wall + 2.5 * u);
      }
      ctx.restore();
      band.classList.toggle('hm-cleared', q > 0.55);
      if (!reduce && onScreen && !doc.hidden) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    size(); kick();
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (band.clientWidth !== W) { size(); kick(); } }, 150); });
    doc.addEventListener('visibilitychange', kick);
    if (hasIO) new IntersectionObserver(function (en) { onScreen = en[0].isIntersecting; if (onScreen) kick(); }).observe(band);
    band.addEventListener('click', function () { if (reduce) return; t0 = null; size(); kick(); });
  })();

  /* ---- How it works: steps light up in order as the pipe fills ---- */
  var how = doc.querySelector('.hm-how');
  if (how) {
    if (reduce || !hasIO) how.classList.add('hm-in');
    else new IntersectionObserver(function (en, o) {
      if (!en[0].isIntersecting) return;
      how.classList.add('hm-in'); o.disconnect();
      // the serpent leads the water down the pipe, from the first step to the last
      var dots = all('.hm-how-dot', how);
      swim(how, 'hm-how-serpent', 0.8, 2.95, function (cv) {
        var o = cv.getBoundingClientRect(), a = dots[0].getBoundingClientRect(), b = dots[dots.length - 1].getBoundingClientRect();
        return [a.left + a.width / 2 - o.left, a.top + a.height / 2 - o.top, b.left + b.width / 2 - o.left, b.top + b.height / 2 - o.top];
      }, function (t, dist) { return dist * (t - 0.2) / 2.1; }, function (t) { return t < 2.3 ? Math.min(1, t / 0.3) : Math.max(0, 1 - (t - 2.3) / 0.6); });
    }, { threshold: 0.3 }).observe(how);
  }
  /* one pass of the serpent along a line inside `host`, drawn on its own overlay canvas */
  function swim(host, cls, scale, dur, pathFn, hxFn, alphaFn) {
    var cv = doc.createElement('canvas'); cv.className = cls; cv.setAttribute('aria-hidden', 'true'); host.appendChild(cv);
    var c = cv.getContext('2d'), d = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight, t0 = null;
    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    var P = pathFn(cv), ang = Math.atan2(P[3] - P[1], P[2] - P[0]), dist = Math.sqrt(Math.pow(P[2] - P[0], 2) + Math.pow(P[3] - P[1], 2));
    var g = { ctx: c, mid: 0, ph: 60 * scale, u: scale };
    requestAnimationFrame(function step(now) {
      if (t0 === null) t0 = now;
      var t = (now - t0) / 1000;
      c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
      if (t >= dur) { if (cv.parentNode) cv.parentNode.removeChild(cv); return; }
      c.globalAlpha = alphaFn(t); c.translate(P[0], P[1]); c.rotate(ang);
      serpent(g, hxFn(t, dist), t, 0.1, 0);
      requestAnimationFrame(step);
    });
  }
  /* and once across the bottom of the final call-to-action */
  var cta = doc.querySelector('.cta-section');
  if (cta && hasIO && !reduce) new IntersectionObserver(function (en, o) {
    if (!en[0].isIntersecting) return;
    o.disconnect();
    swim(cta, 'hm-cta-serpent', 1, 4.2, function (cv) { return [0, cv.clientHeight - 30, cv.clientWidth, cv.clientHeight - 30]; },
      function (t, dist) { return -30 + (dist + 280) * t / 4.2; }, function () { return 0.9; });
  }, { threshold: 0.5 }).observe(cta);

  root.classList.add('hm-js');
  if (reduce) return;

  /* ---- Hero bubbles (fewer on small screens) ---- */
  var hero = doc.querySelector('.hero, .inner-hero');
  if (hero) {
    var wrap = doc.createElement('div');
    wrap.className = 'hm-bubbles'; wrap.setAttribute('aria-hidden', 'true');
    var count = window.innerWidth < 700 ? 8 : 16;
    for (var b = 0; b < count; b++) {
      var s = doc.createElement('span'), size = 6 + Math.random() * 20;
      s.style.cssText = 'left:' + (Math.random() * 100).toFixed(1) + '%;width:' + size.toFixed(0) + 'px;height:' + size.toFixed(0) +
        'px;animation-duration:' + (7 + Math.random() * 9).toFixed(1) + 's;animation-delay:-' + (Math.random() * 14).toFixed(1) + 's';
      wrap.appendChild(s);
    }
    hero.insertBefore(wrap, hero.firstChild);
    // pause the looping hero animations when the hero is off screen
    if (hasIO) new IntersectionObserver(function (en) {
      wrap.style.display = en[0].isIntersecting ? '' : 'none';
    }).observe(hero);
  }

  /* ---- Scroll reveal with per-row stagger ---- */
  var targets = all('.section-header, .stat-card, .why-feature, .hm-checker, .contact-form, #yt-facade, .service-card, .testimonial-card, .blog-card, .suburb-grid, .faq-item, .cta-section .container');
  if (!hasIO) return;
  var vh = window.innerHeight;
  targets = targets.filter(function (el) { return el.getBoundingClientRect().top > vh * 0.9; }); // never hide what is already on screen
  targets.forEach(function (el) { el.classList.add('hm-reveal'); });
  var io = new IntersectionObserver(function (entries) {
    var shown = entries.filter(function (e) { return e.isIntersecting; });
    shown.forEach(function (e, i) {
      var el = e.target;
      el.style.setProperty('--hm-d', Math.min(i, 5) * 0.08 + 's');
      el.classList.add('hm-in');
      io.unobserve(el);
      setTimeout(function () { el.classList.add('hm-done'); }, 1300);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  targets.forEach(function (el) { io.observe(el); });

  /* ---- Stat count-up ---- */
  var cio = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      var el = e.target, m = /^(\d+)(\D*)$/.exec(el.textContent.trim());
      if (!m) return; // e.g. "24/7" stays as is
      var end = +m[1], suffix = m[2], t0 = null, dur = 1400;
      el.style.minWidth = el.offsetWidth + 'px';
      function step(t) {
        if (t0 === null) t0 = t;
        var p = Math.min((t - t0) / dur, 1), eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(end * eased) + suffix;
        if (p < 1) requestAnimationFrame(step);
      }
      el.textContent = '0' + suffix;
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  all('.stat-card .num').forEach(function (el) { cio.observe(el); });
  all('.stat-card .stat-num').forEach(function (el) { if (/^\d+\s*PSI$/.test(el.textContent.trim())) cio.observe(el); }); // inner pages: only the PSI figure, never postcodes

  /* ---- Service cards: spotlight follows the cursor (mouse only) ---- */
  if (window.matchMedia('(hover: hover)').matches) {
    all('.service-card').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      }, { passive: true });
    });
  }
})();
