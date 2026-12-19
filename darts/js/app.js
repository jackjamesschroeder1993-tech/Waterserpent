import { GAMES } from './games.js';
import { hitAt, mk, wireDist, R, CAL_POINTS, CAL_LABELS } from './board.js';
import { Detector, solveH, applyH, refineCalibration } from './vision.js';
import { SimCamera } from './sim.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('oche.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('oche.' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
const ui = Object.assign({ game: 'x01', players: ['Player 1', 'Player 2'], opts: {}, mode: 'camera', drink: false, voice: true, sound: true }, store.get('ui', {}));
const saveUi = () => store.set('ui', ui);

let ses = null;        // { game, players, opts, mode, state, snaps }
let src = null;        // { w, h, draw(ctx), stop(), sim? }
let det = null, cal = null, timer = null, phase = 'home';
let marks = [], selChip = -1, mult = 1, drag = -1, lastPt = null, drinkLog = [], wake = null;

// ---------------------------------------------------------------- view
const view = document.createElement('div');
view.className = 'view';
const fc = document.createElement('canvas'), ov = document.createElement('canvas');
view.append(fc, ov);
const fctx = fc.getContext('2d', { willReadFrequently: true }), octx = ov.getContext('2d');

function show(name) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== name;
  phase = name;
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- sound
let ac;
function beep(f, d = 0.09, type = 'square', v = 0.05, when = 0) {
  if (!ui.sound) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
  } catch { /* no audio */ }
}
const sfx = {
  hit: m => beep([150, 520, 700, 940][m] || 150, m ? 0.1 : 0.2, m ? 'square' : 'sawtooth'),
  bad: () => { beep(160, 0.3, 'sawtooth', 0.07); beep(110, 0.4, 'sawtooth', 0.07, 0.15); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => beep(f, 0.16, 'square', 0.06, i * 0.13)),
  drink: () => [300, 260, 220].forEach((f, i) => beep(f, 0.09, 'sine', 0.09, i * 0.1)),
  next: () => beep(880, 0.05, 'triangle'),
};
function speak(text) {
  if (!ui.voice || !ui.sound || !('speechSynthesis' in window)) return;
  try {
    if (speechSynthesis.pending) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.rate = 1.05;
    speechSynthesis.speak(u);
  } catch { /* no speech */ }
}
function fx(text, cls) {
  const d = document.createElement('div'); d.textContent = text; d.className = cls || '';
  $('#fx').replaceChildren(d);
  setTimeout(() => d.remove(), 1600);
}
function toast(text) {
  const d = document.createElement('div'); d.textContent = text;
  $('#toasts').append(d);
  setTimeout(() => d.remove(), 3100);
}

// ---------------------------------------------------------------- home & setup
function renderHome() {
  $('#games').innerHTML = Object.entries(GAMES).map(([k, g]) =>
    `<button class="card${g.drinking ? ' dr' : ''}" data-game="${k}"><span class="ic">${g.icon}</span><b>${g.name}</b><small>${esc(g.blurb.split('.')[0])}.</small></button>`).join('');
  const saved = store.get('ses', null);
  $('#resume').hidden = !(saved && saved.state && !saved.state.over && GAMES[saved.game]);
}
function gameOpts(k) {
  const o = {};
  for (const d of GAMES[k].opts) o[d.k] = ui.opts[k]?.[d.k] ?? d.def;
  return o;
}
function renderSetup() {
  const g = GAMES[ui.game], o = gameOpts(ui.game);
  $('#setupTitle').textContent = g.name;
  $('#setupBlurb').textContent = g.blurb;
  $('#opts').innerHTML = g.opts.map(d => `<div class="opt"><span>${d.label}</span><div class="seg" data-opt="${d.k}">` +
    d.vals.map(([v, l]) => `<button data-v="${v}" class="${String(o[d.k]) === String(v) ? 'on' : ''}">${l}</button>`).join('') + '</div></div>').join('');
  $('#players').innerHTML = ui.players.map((p, i) => `<div class="prow"><input data-i="${i}" value="${esc(p)}" maxlength="14" aria-label="Player ${i + 1} name"><button data-rm="${i}" aria-label="Remove player"${ui.players.length <= 1 ? ' disabled' : ''}>✕</button></div>`).join('');
  $('#addPlayer').hidden = ui.players.length >= 8;
  for (const b of $('#mode').children) b.classList.toggle('on', b.dataset.v === ui.mode);
  $('#modeNote').textContent = {
    camera: 'Uses the back camera to spot each dart as it lands. Needs a steady phone and decent light.',
    demo: 'A simulated board. Tap it to throw a dart and watch the detection work. No dartboard needed.',
    manual: 'Tap in each dart yourself.',
  }[ui.mode];
  $('#drinkRow').hidden = !!g.drinking;
  $('#drink').checked = ui.drink; $('#voice').checked = ui.voice;
}

document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.go) { stopSource(); show(t.dataset.go); if (t.dataset.go === 'home') renderHome(); return; }
  if (t.dataset.game) { ui.game = t.dataset.game; saveUi(); renderSetup(); show('setup'); return; }
  const seg = t.parentElement;
  if (!seg) return; // the button was re-rendered by its own handler
  if (seg.dataset.opt) {
    const d = GAMES[ui.game].opts.find(x => x.k === seg.dataset.opt);
    const v = d.vals.find(x => String(x[0]) === t.dataset.v)[0];
    (ui.opts[ui.game] ||= {})[d.k] = v; saveUi(); renderSetup(); return;
  }
  if (seg.id === 'mode') { ui.mode = t.dataset.v; saveUi(); renderSetup(); return; }
  if (t.dataset.rm) { ui.players.splice(+t.dataset.rm, 1); saveUi(); renderSetup(); return; }
});
$('#players').addEventListener('input', e => { ui.players[+e.target.dataset.i] = e.target.value; saveUi(); });
$('#addPlayer').onclick = () => { ui.players.push('Player ' + (ui.players.length + 1)); saveUi(); renderSetup(); };
$('#drink').onchange = e => { ui.drink = e.target.checked; saveUi(); };
$('#voice').onchange = e => { ui.voice = e.target.checked; saveUi(); };

function newSession() {
  const g = GAMES[ui.game];
  const players = ui.players.map((p, i) => p.trim() || 'Player ' + (i + 1));
  const opts = { ...gameOpts(ui.game), drink: ui.drink || g.drinking ? 1 : 0 };
  ses = { game: ui.game, players, opts, mode: ui.mode, state: g.init(players, opts), snaps: [] };
  marks = []; selChip = -1; drinkLog = [];
}
$('#start').onclick = () => {
  const g = GAMES[ui.game];
  if (ui.players.length < g.min) { toast(`${g.name} needs at least ${g.min} players`); return; }
  beep(1, 0.01); // unlock audio on this tap
  newSession();
  launch();
};
$('#resume').onclick = () => {
  const s = store.get('ses', null);
  if (!s) return;
  ses = s; ui.game = s.game; marks = []; drinkLog = [];
  launch();
};

// ---------------------------------------------------------------- camera
async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser has no camera access here');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  const video = $('#video');
  video.srcObject = stream;
  await video.play();
  const k = 960 / Math.max(video.videoWidth, video.videoHeight);
  const w = Math.round(video.videoWidth * k), h = Math.round(video.videoHeight * k);
  return { w, h, draw: ctx => ctx.drawImage(video, 0, 0, w, h), stop: () => stream.getTracks().forEach(t => t.stop()) };
}
function simSource() {
  const sim = new SimCamera(960, 540);
  return { w: 960, h: 540, sim, draw: ctx => { sim.render(); ctx.drawImage(sim.canvas, 0, 0); }, stop() {} };
}
function setSource(s) {
  stopSource();
  src = s;
  fc.width = ov.width = s.w; fc.height = ov.height = s.h;
  det = new Detector(s.w, s.h);
  timer = setInterval(tick, 90);
}
function stopSource() {
  clearInterval(timer); timer = null;
  if (src) src.stop();
  src = null; det = null;
  if (wake) { wake.release?.().catch(() => {}); wake = null; }
}
function defaultCal() {
  const { w, h } = src, r = 0.3 * Math.min(w, h);
  return [9, 99, 189, 279].map(d => [w / 2 + r * Math.sin(d * Math.PI / 180), h / 2 - r * Math.cos(d * Math.PI / 180)]);
}

async function launch() {
  const mode = ses.mode;
  if (mode === 'manual') { stopSource(); enterGame(); return; }
  if (mode === 'demo') {
    setSource(simSource());
    cal = src.sim.calibPoints();
    det.setH(solveH(CAL_POINTS, cal));
    enterGame();
    return;
  }
  try {
    setSource(await openCamera());
  } catch (err) {
    toast('Camera unavailable: ' + (err.message || err.name) + '. Using the keypad instead.');
    ses.mode = 'manual'; stopSource(); enterGame();
    return;
  }
  const saved = store.get('cal', null);
  cal = saved && Math.abs(saved.a - src.w / src.h) < 0.01 ? saved.p.map(([x, y]) => [x * src.w, y * src.h]) : defaultCal();
  $('#calibView').append(view); view.style.maxWidth = '';
  show('calib');
}
$('#calReset').onclick = () => { cal = defaultCal(); };
$('#calAuto').onclick = () => {
  src.draw(fctx);
  const better = refineCalibration(fctx.getImageData(0, 0, src.w, src.h).data, src.w, src.h, cal, CAL_POINTS);
  if (better) { cal = better.map(p => [p[0], p[1]]); toast('Snapped to the board — check the green outline'); }
  else toast('Couldn’t make out the board. Move the dots closer first, or improve the light.');
};
$('#calDone').onclick = () => {
  const H = solveH(CAL_POINTS, cal);
  if (!H) { toast('Those dots don’t make a board — spread them out'); return; }
  store.set('cal', { a: src.w / src.h, p: cal.map(([x, y]) => [x / src.w, y / src.h]) });
  det.setH(H);
  enterGame();
};

function evPos(e) {
  const r = ov.getBoundingClientRect();
  return [(e.clientX - r.left) * ov.width / r.width, (e.clientY - r.top) * ov.height / r.height];
}
ov.addEventListener('pointerdown', e => {
  const p = evPos(e);
  if (phase === 'calib') {
    let best = 0;
    cal.forEach((c, i) => { if (Math.hypot(c[0] - p[0], c[1] - p[1]) < Math.hypot(cal[best][0] - p[0], cal[best][1] - p[1])) best = i; });
    drag = best; lastPt = p; ov.setPointerCapture(e.pointerId);
  } else if (phase === 'game' && src?.sim && ses && !ses.state.over) {
    src.sim.throwAt(...src.sim.toBoard(p[0], p[1]));
  }
});
ov.addEventListener('pointermove', e => {
  if (drag < 0) return;
  const p = evPos(e);
  // Move the dot by the finger's travel so the finger never has to cover it.
  cal[drag] = [cal[drag][0] + p[0] - lastPt[0], cal[drag][1] + p[1] - lastPt[1]];
  lastPt = p;
});
const endDrag = () => { drag = -1; };
ov.addEventListener('pointerup', endDrag); ov.addEventListener('pointercancel', endDrag);

function drawWire(ctx, H, colour, alpha) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = colour; ctx.lineWidth = 1.5;
  for (const r of [R.outer, R.t1, R.t2, R.d1, R.d2]) {
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) { const a = i / 72 * 2 * Math.PI, p = applyH(H, r * Math.sin(a), -r * Math.cos(a)); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    ctx.stroke();
  }
  ctx.beginPath();
  for (let i = 0; i < 20; i++) {
    const a = (i * 18 + 9) * Math.PI / 180, p = applyH(H, R.outer * Math.sin(a), -R.outer * Math.cos(a)), q = applyH(H, R.d2 * Math.sin(a), -R.d2 * Math.cos(a));
    ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
  }
  ctx.stroke();
  const t = applyH(H, 0, -197);
  ctx.fillStyle = colour; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('20', t[0], t[1]);
  ctx.restore();
}
function drawCalib() {
  octx.clearRect(0, 0, ov.width, ov.height);
  const H = solveH(CAL_POINTS, cal);
  if (H) drawWire(octx, H, '#3dff9a', 0.85);
  cal.forEach((c, i) => {
    octx.beginPath(); octx.arc(c[0], c[1], 9, 0, 7);
    octx.strokeStyle = i === drag ? '#ffd23b' : '#ff2e88'; octx.lineWidth = 3; octx.stroke();
    octx.beginPath(); octx.arc(c[0], c[1], 1.5, 0, 7); octx.fillStyle = '#fff'; octx.fill();
    octx.font = 'bold 16px system-ui'; octx.fillStyle = '#fff'; octx.textAlign = 'center';
    octx.strokeStyle = '#000'; octx.lineWidth = 3;
    octx.strokeText(CAL_LABELS[i], c[0], c[1] - 16); octx.fillText(CAL_LABELS[i], c[0], c[1] - 16);
  });
  if (drag >= 0) { // magnifier, in the corner away from the dot
    const [x, y] = cal[drag], S = Math.round(ov.width * 0.3), z = 5;
    const lx = x < ov.width / 2 ? ov.width - S - 6 : 6, ly = 6;
    octx.imageSmoothingEnabled = false;
    octx.drawImage(fc, x - S / z / 2, y - S / z / 2, S / z, S / z, lx, ly, S, S);
    if (H) { // the outline, magnified the same way
      octx.save(); octx.beginPath(); octx.rect(lx, ly, S, S); octx.clip();
      octx.translate(lx + S / 2, ly + S / 2); octx.scale(z, z); octx.translate(-x, -y);
      octx.lineWidth = 0.3; drawWireThin(octx, H);
      octx.restore();
    }
    octx.strokeStyle = '#ffd23b'; octx.lineWidth = 2; octx.strokeRect(lx, ly, S, S);
    octx.beginPath(); octx.moveTo(lx + S / 2 - 12, ly + S / 2); octx.lineTo(lx + S / 2 + 12, ly + S / 2); octx.moveTo(lx + S / 2, ly + S / 2 - 12); octx.lineTo(lx + S / 2, ly + S / 2 + 12); octx.stroke();
  }
}
function drawWireThin(ctx, H) {
  ctx.strokeStyle = '#3dff9a'; ctx.lineWidth = 0.35;
  for (const r of [R.t1, R.t2, R.d1, R.d2]) {
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) { const a = i / 180 * 2 * Math.PI, p = applyH(H, r * Math.sin(a), -r * Math.cos(a)); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    ctx.stroke();
  }
  ctx.beginPath();
  for (let i = 0; i < 20; i++) {
    const a = (i * 18 + 9) * Math.PI / 180, p = applyH(H, R.outer * Math.sin(a), -R.outer * Math.cos(a)), q = applyH(H, R.d2 * Math.sin(a), -R.d2 * Math.cos(a));
    ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
  }
  ctx.stroke();
}
function drawGameOverlay() {
  octx.clearRect(0, 0, ov.width, ov.height);
  if (det?.H) drawWire(octx, det.H, '#3dff9a', 0.3);
  marks.forEach((m, i) => {
    octx.beginPath(); octx.arc(m.px, m.py, 7, 0, 7); octx.strokeStyle = '#ffd23b'; octx.lineWidth = 2.5; octx.stroke();
    octx.font = 'bold 18px system-ui'; octx.fillStyle = '#ffd23b'; octx.strokeStyle = '#000'; octx.lineWidth = 3; octx.textAlign = 'left';
    octx.strokeText(m.label, m.px + 11, m.py - 8); octx.fillText(m.label, m.px + 11, m.py - 8);
  });
}

function tick() {
  if (!src) return;
  src.draw(fctx);
  if (phase === 'calib') drawCalib();
  else if (phase === 'game') {
    if (det?.H && !$('#camPanel').hidden) {
      const ev = det.process(fctx.getImageData(0, 0, src.w, src.h).data, performance.now());
      if (ev) onVision(ev);
    }
    drawGameOverlay();
  }
}
function status(text, warn) { const s = $('#camStatus'); s.textContent = text; s.classList.toggle('warn', !!warn); }
function onVision(ev) {
  const st = ses.state;
  if (ev.type === 'dart') {
    if (st.over) return;
    const hit = hitAt(ev.x, ev.y);
    if (st.wait) { toast('Turn is over — that dart wasn’t counted'); return; }
    marks.push({ px: ev.px, py: ev.py, label: hit.label });
    if (wireDist(ev.x, ev.y) < 2.5 && Math.hypot(ev.x, ev.y) < R.d2 + 3) hit.unsure = 1;
    throwDart(hit);
    status(hit.unsure ? `${hit.label}? Close to the wire — tap it below if wrong` : `Saw ${hit.label}`, hit.unsure);
  } else if (ev.type === 'takeout') {
    marks = [];
    if (!st.over && (st.wait || st.turn.length)) nextTurn();
    status('Board clear — throw!');
  } else if (ev.type === 'blocked') status('Something is in front of the board…', true);
  else if (ev.type === 'clear') status('Watching…');
}

// ---------------------------------------------------------------- game
const G = () => GAMES[ses.game];
function save() {
  store.set('ses', { ...ses, snaps: ses.snaps.slice(-45) });
}
function enterGame() {
  const cam = ses.mode !== 'manual';
  $('#camPanel').hidden = !cam;
  $('#camToggle').hidden = !cam;
  $('#simPull').hidden = ses.mode !== 'demo';
  $('#recal').hidden = ses.mode !== 'camera';
  $('#pad').hidden = cam;
  $('#padToggle').hidden = !cam;
  if (cam) {
    $('#gameView').append(view);
    view.style.maxWidth = `calc(36vh * ${src.w / src.h})`; view.style.margin = '0 auto';
    status(ses.mode === 'demo' ? 'Tap the board to throw a dart' : 'Watching… throw when ready');
    navigator.wakeLock?.request('screen').then(w => { wake = w; }).catch(() => {});
  }
  show('game');
  render();
  save();
}
function play(evs) {
  for (const e of evs) {
    if (e.t === 'big') { fx(e.text, e.cls); if (e.cls === 'bad') sfx.bad(); }
    else if (e.t === 'say') speak(e.text);
    else if (e.t === 'toast') toast(e.text);
    else if (e.t === 'win') sfx.win();
    else if (e.t === 'drink') {
      const names = e.who.map(i => ses.players[i]).join(', ');
      drinkLog.push(`🍺 ${names}: ${e.n === 0 ? '' : e.n > 1 ? e.n + ' sips — ' : 'sip — '}${e.why}`);
      sfx.drink();
    }
  }
}
function throwDart(hit) {
  const st = ses.state;
  if (st.over || st.wait) return;
  ses.snaps.push(JSON.stringify(st));
  sfx.hit(hit.m);
  play(G().dart(st, hit));
  selChip = -1;
  if (st.wait && !st.over && ses.mode !== 'manual') status('Pull your darts for the next player');
  render(); save();
}
function nextTurn() {
  const st = ses.state;
  if (st.over) return;
  ses.snaps.push(JSON.stringify(st));
  drinkLog = []; marks = []; selChip = -1;
  const evs = G().next(st);
  if (!evs.some(e => e.t === 'say') && st.players.length > 1) evs.push({ t: 'say', text: st.players[st.cur] });
  sfx.next(); play(evs);
  render(); save();
}
function undo() {
  if (!ses.snaps.length) return;
  ses.state = JSON.parse(ses.snaps.pop());
  marks = marks.slice(0, ses.state.turn.length); selChip = -1; drinkLog = [];
  render(); save();
}
// Replace dart i of the current turn and replay the darts after it.
function correct(i, hit) {
  const hits = ses.state.turn.slice();
  for (let k = hits.length; k > i; k--) ses.state = JSON.parse(ses.snaps.pop());
  drinkLog = [];
  hits[i] = hit;
  for (const h of hits.slice(i)) {
    if (ses.state.wait || ses.state.over) break;
    ses.snaps.push(JSON.stringify(ses.state));
    play(G().dart(ses.state, { n: h.n, m: h.m, score: h.score, label: h.label }));
  }
  if (marks[i]) marks[i].label = hit.label;
  selChip = -1;
  render(); save();
}

function render() {
  const st = ses.state, g = G();
  $('#gameTitle').textContent = g.title ? g.title(st.o) : g.name;
  $('#board').innerHTML = g.board(st);
  $('#hint').textContent = st.over ? '' : g.hint(st) || '\u00a0';
  $('#chips').innerHTML = [0, 1, 2].map(i => {
    const h = st.turn[i];
    return `<button class="chip${h ? ' set' : ''}${h?.unsure ? ' unsure' : ''}${selChip === i ? ' sel' : ''}" data-chip="${i}"${h ? '' : ' disabled'} aria-label="Dart ${i + 1}">${h ? h.label + (h.unsure ? '?' : '') : ''}</button>`;
  }).join('');
  $('#turnTotal').textContent = st.turn.length ? st.turn.reduce((a, h) => a + h.score, 0) : '';
  $('#drinks').innerHTML = drinkLog.slice(-4).map(d => `<div class="dk">${esc(d)}</div>`).join('');
  $('#next').classList.toggle('go', st.wait && !st.over);
  $('#next').disabled = st.over;
  $('#undo').disabled = !ses.snaps.length;
  $('#over').hidden = !st.over;
  if (st.over) $('#overText').textContent = '🏆 ' + st.winners.map(i => st.players[i]).join(' & ') + (st.winners.length > 1 ? ' share the win!' : ' wins!');
  $('#padNote').textContent = selChip >= 0 ? `Pick the right score for dart ${selChip + 1}` : ses.mode === 'manual' ? '' : 'Tap a dart above to correct it, or add one the camera missed.';
  $('#soundToggle').classList.toggle('off', !ui.sound);
}

$('#nums').innerHTML = Array.from({ length: 20 }, (_, i) => `<button data-n="${i + 1}">${i + 1}</button>`).join('') + '<button data-n="25" class="w">25 / Bull</button><button data-n="0" class="w miss">Miss</button>';
$('#nums').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || !ses) return;
  const n = +b.dataset.n, hit = n ? mk(n, n === 25 ? Math.min(mult, 2) : mult) : mk(0, 0);
  const st = ses.state;
  if (selChip >= 0 && selChip < st.turn.length) correct(selChip, hit);
  else {
    if (st.wait && !st.over && ses.mode === 'manual') nextTurn();
    if (ses.state.wait) { toast('Turn is over — tap Next player'); return; }
    throwDart(hit);
  }
  setMult(1);
});
function setMult(m) { mult = m; for (const b of $('#mult').children) b.classList.toggle('on', +b.dataset.m === m); }
$('#mult').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMult(+b.dataset.m); });
$('#chips').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  selChip = selChip === +b.dataset.chip ? -1 : +b.dataset.chip;
  if (selChip >= 0) $('#pad').hidden = false;
  render();
});
$('#next').onclick = nextTurn;
$('#undo').onclick = undo;
$('#padToggle').onclick = () => { $('#pad').hidden = !$('#pad').hidden; };
$('#camToggle').onclick = () => { $('#camPanel').hidden = !$('#camPanel').hidden; };
$('#soundToggle').onclick = () => { ui.sound = !ui.sound; saveUi(); if (!ui.sound) window.speechSynthesis?.cancel(); render(); };
$('#simPull').onclick = () => src?.sim?.pull();
$('#recal').onclick = () => { $('#calibView').append(view); view.style.maxWidth = ''; show('calib'); };
$('#quit').onclick = () => { stopSource(); renderHome(); show('home'); };
$('#newGame').onclick = () => { stopSource(); store.set('ses', null); renderHome(); show('home'); };
$('#rematch').onclick = () => { const mode = ses.mode; ui.game = ses.game; newSession(); ses.mode = mode; render(); save(); if (mode !== 'manual') status('New game — throw when ready'); };

// ---------------------------------------------------------------- boot
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
const hot = window.claude?.hot;
try { hot?.snapshot?.(() => (ses ? { ses: { ...ses, snaps: ses.snaps.slice(-45) } } : {})); } catch { /* not hosted */ }
function boot(d) {
  renderHome();
  if (d?.ses?.state && GAMES[d.ses.game]) { ses = d.ses; ui.game = ses.game; launch(); }
}
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
