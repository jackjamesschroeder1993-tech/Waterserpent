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

  root.classList.add('hm-js');
  if (reduce) return;

  /* ---- Hero bubbles (fewer on small screens) ---- */
  var hero = doc.querySelector('.hero');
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
  var targets = all('.section-header, .stat-card, .hm-checker, .contact-form, #yt-facade, .service-card, .testimonial-card, .blog-card, .suburb-grid, .faq-item, .cta-section .container');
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
