// Game rules. Each game is a small state machine over plain JSON state so the
// app can snapshot it for undo and corrections.
//   init(players, opts) -> state
//   dart(state, hit)    -> events   (hit = {n, m, score, label})
//   next(state)         -> events   (darts pulled, next player up)
//   board(state)        -> scoreboard HTML, hint(state) -> one line of text
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const big = (text, cls = '') => ({ t: 'big', text, cls });
const say = text => ({ t: 'say', text });
const sum = a => a.reduce((x, y) => x + y, 0);
const turnSum = s => sum(s.turn.map(h => h.score));
const others = (s, c) => s.players.map((_, i) => i).filter(i => i !== c && !(s.out && s.out[i]));

function base(players, o, extra) {
  return { players, o, cur: 0, turn: [], wait: false, over: false, winners: [], round: 1, ...extra };
}
function advance(s) {
  const n = s.players.length;
  let i = s.cur, wrapped = false;
  do { i = (i + 1) % n; if (i === 0) wrapped = true; } while (s.out && s.out[i] && i !== s.cur);
  s.cur = i; s.turn = []; s.wait = false;
  if (wrapped) s.round++;
  return wrapped;
}
function drink(s, ev, who, why, n = 1) {
  if (!s.o.drink) return;
  who = [].concat(who);
  if (who.length) ev.push({ t: 'drink', who, why, n });
}
function win(s, who, ev) {
  s.over = true; s.wait = true; s.winners = who;
  ev.push({ t: 'win' });
}
function cards(s, fn) {
  return '<div class="cards">' + s.players.map((p, i) => {
    const c = fn(i);
    return `<div class="pc${i === s.cur && !s.over ? ' on' : ''}${c.out ? ' out' : ''}${s.winners.includes(i) ? ' won' : ''}"><div class="pn">${esc(p)}</div><div class="pm">${c.main}</div><div class="ps">${c.sub || ''}</div></div>`;
  }).join('') + '</div>';
}
function shuffled(a, rnd = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const nums = () => Array.from({ length: 20 }, (_, i) => i + 1);

// ---- checkout suggestions for x01 -------------------------------------
const DOUBLES = [20, 16, 18, 12, 10, 8, 14, 6, 4, 2, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1].map(n => ['D' + n, n * 2]).concat([['BULL', 50]]);
const SETUP = [];
for (let n = 20; n >= 1; n--) SETUP.push(['T' + n, n * 3]);
for (let n = 20; n >= 1; n--) SETUP.push([String(n), n]);
SETUP.push(['25', 25], ['BULL', 50]);
export function checkout(score, darts) {
  if (score > 170 || score < 2 || darts < 1) return null;
  const one = DOUBLES.find(d => d[1] === score);
  if (one) return [one[0]];
  if (darts < 2) return null;
  const two = left => {
    for (const d of DOUBLES) {
      const need = left - d[1];
      if (need <= 0) continue;
      const s = SETUP.find(x => x[1] === need && !x[0].startsWith('T')) || SETUP.find(x => x[1] === need);
      if (s) return [s[0], d[0]];
    }
    return null;
  };
  const t = two(score);
  if (t) return t;
  if (darts < 3) return null;
  for (const s of SETUP) { const r = two(score - s[1]); if (r) return [s[0], ...r]; }
  return null;
}

const CRICKET = [20, 19, 18, 17, 16, 15, 25];
const PUBS = ['The Rusty Flight', 'The Bent Barrel', 'Oche & Anchor', 'The Wobbly Tungsten', 'The Double Top', 'Treble Trouble', 'The Leaning Dart', 'The Mad House', "Shanghai Sally's", 'The Bag O’ Nails'];

export const GAMES = {
  x01: {
    name: '501', icon: '🎯', min: 1, blurb: 'The classic. Race down to exactly zero, finishing on a double.',
    opts: [
      { k: 'start', label: 'Start from', vals: [[301, '301'], [501, '501'], [701, '701']], def: 501 },
      { k: 'out', label: 'Finish', vals: [['double', 'Double out'], ['any', 'Straight out']], def: 'double' },
    ],
    title: o => String(o.start),
    init: (p, o) => base(p, o, { score: p.map(() => o.start), from: o.start, thrown: p.map(() => 0) }),
    dart(s, h) {
      const ev = [], c = s.cur, dbl = s.o.out === 'double';
      s.turn.push(h); s.thrown[c]++;
      const left = s.score[c] - h.score;
      if (left < 0 || (dbl && left === 1) || (left === 0 && dbl && h.m !== 2)) {
        s.score[c] = s.from; s.wait = true;
        ev.push(big('BUST', 'bad'), say('Bust'));
        drink(s, ev, c, 'bust');
        return ev;
      }
      s.score[c] = left;
      if (left === 0) { ev.push(big('GAME SHOT!', 'gold'), say(`Game shot, ${s.players[c]}`)); win(s, [c], ev); return ev; }
      if (s.turn.length === 3) {
        s.wait = true;
        const t = turnSum(s);
        if (t === 180) { ev.push(big('180!', 'gold'), say('One hundred and eighty!')); drink(s, ev, others(s, c), '180 — everyone else drinks'); }
        else {
          ev.push(say(t === 0 ? 'No score' : String(t)));
          if (t >= 100) { ev.push(big('TON' + (t > 100 ? '+' : ''), 'good')); }
          if (t === 26) { ev.push(big('BED & BREAKFAST', 'bad')); drink(s, ev, c, 'scored 26'); }
          if (t === 0) drink(s, ev, c, 'no score');
        }
      }
      return ev;
    },
    next(s) {
      advance(s); s.from = s.score[s.cur];
      const n = s.score[s.cur];
      return n <= 170 ? [say(`${s.players[s.cur]}, you require ${n}`)] : [];
    },
    board: s => cards(s, i => ({ main: s.score[i], sub: s.thrown[i] ? 'avg ' + ((s.o.start - s.score[i]) / s.thrown[i] * 3).toFixed(1) : '&nbsp;' })),
    hint(s) {
      if (s.o.out !== 'double') return '';
      const c = checkout(s.score[s.cur], 3 - s.turn.length);
      return c ? 'Checkout: ' + c.join(' → ') : '';
    },
  },

  cricket: {
    name: 'Cricket', icon: '🏏', min: 1, blurb: 'Close 20 down to 15 and the bull with three marks each. Score on numbers your opponents have left open.',
    opts: [{ k: 'points', label: 'Scoring', vals: [[1, 'With points'], [0, 'No points (race)']], def: 1 }],
    init: (p, o) => base(p, o, { marks: p.map(() => CRICKET.map(() => 0)), pts: p.map(() => 0), tm: 0 }),
    dart(s, h) {
      const ev = [], c = s.cur, k = CRICKET.indexOf(h.n);
      s.turn.push(h);
      if (k >= 0 && h.m) {
        for (let i = 0; i < h.m; i++) {
          if (s.marks[c][k] < 3) { s.marks[c][k]++; s.tm++; if (s.marks[c][k] === 3) ev.push(big((h.n === 25 ? 'BULL' : h.n) + ' CLOSED', 'good')); }
          else if (s.o.points && s.marks.some((m, j) => j !== c && m[k] < 3)) { s.pts[c] += h.n; s.tm++; }
        }
      }
      const done = s.marks[c].every(m => m >= 3);
      if (done && s.pts[c] >= Math.max(...s.pts)) { ev.push(big('WINNER!', 'gold'), say(`${s.players[c]} wins`)); win(s, [c], ev); return ev; }
      if (s.turn.length === 3) {
        s.wait = true;
        if (s.tm === 0) drink(s, ev, c, 'no marks');
        if (s.tm >= 7) { ev.push(big(s.tm + ' MARKS!', 'gold')); drink(s, ev, others(s, c), `${s.tm} marks — everyone else drinks`); }
        ev.push(say(s.tm ? `${s.tm} mark${s.tm > 1 ? 's' : ''}` : 'No marks'));
      }
      return ev;
    },
    next(s) { advance(s); s.tm = 0; return []; },
    board(s) {
      const sym = ['', '╱', '╳', '⊗'];
      let h = '<table class="cr"><tr><th></th>' + s.players.map((p, i) => `<th class="${i === s.cur && !s.over ? 'on' : ''}">${esc(p)}</th>`).join('') + '</tr>';
      CRICKET.forEach((n, k) => {
        const dead = s.marks.every(m => m[k] >= 3);
        h += `<tr class="${dead ? 'dead' : ''}"><td class="n">${n === 25 ? 'B' : n}</td>` + s.marks.map(m => `<td class="m${m[k]}">${sym[m[k]]}</td>`).join('') + '</tr>';
      });
      if (s.o.points) h += '<tr class="tot"><td class="n">pts</td>' + s.pts.map(p => `<td>${p}</td>`).join('') + '</tr>';
      return h + '</table>';
    },
    hint: () => '',
  },

  clock: {
    name: 'Around the Clock', icon: '🕐', min: 1, blurb: 'Hit 1 through 20 in order, then the bull. First home wins.',
    opts: [{ k: 'fast', label: 'Doubles & trebles', vals: [[1, 'Skip ahead (D +2, T +3)'], [0, 'Count as one']], def: 1 }],
    init: (p, o) => base(p, o, { pos: p.map(() => 1), hits: 0 }),
    dart(s, h) {
      const ev = [], c = s.cur, t = s.pos[c];
      s.turn.push(h);
      if (t <= 20 && h.n === t) { s.pos[c] = Math.min(21, t + (s.o.fast ? h.m : 1)); s.hits++; if (h.m > 1 && s.o.fast) ev.push(big('SKIP +' + h.m, 'good')); }
      else if (t === 21 && h.n === 25) { s.pos[c] = 22; ev.push(big('HOME!', 'gold'), say(`${s.players[c]} wins`)); win(s, [c], ev); return ev; }
      if (s.turn.length === 3) { s.wait = true; if (!s.hits) drink(s, ev, c, 'three misses'); if (s.hits === 3) { ev.push(big('HAT-TRICK', 'good')); drink(s, ev, others(s, c), 'three from three — everyone else drinks'); } }
      return ev;
    },
    next(s) { advance(s); s.hits = 0; const t = s.pos[s.cur]; return [say(`${s.players[s.cur]}, ${t > 20 ? 'bull' : t}`)]; },
    board: s => cards(s, i => ({ main: s.pos[i] > 21 ? '✓' : s.pos[i] === 21 ? 'BULL' : s.pos[i], sub: `<div class="bar"><i style="width:${(s.pos[i] - 1) / 21 * 100}%"></i></div>` })),
    hint: s => 'Target: ' + (s.pos[s.cur] > 20 ? 'BULL' : s.pos[s.cur]),
  },

  shanghai: {
    name: 'Shanghai', icon: '🏮', min: 1, blurb: 'Round 1 you aim at 1s, round 2 at 2s… A single, double and treble of the number in one turn wins on the spot.',
    opts: [{ k: 'rounds', label: 'Rounds', vals: [[7, '7'], [9, '9'], [20, '20']], def: 7 }],
    init: (p, o) => base(p, o, { score: p.map(() => 0) }),
    dart(s, h) {
      const ev = [], c = s.cur;
      s.turn.push(h);
      const on = s.turn.filter(x => x.n === s.round);
      if (h.n === s.round) s.score[c] += h.score;
      if ([1, 2, 3].every(m => on.some(x => x.m === m))) { ev.push(big('SHANGHAI!', 'gold'), say(`Shanghai! ${s.players[c]} wins`)); drink(s, ev, others(s, c), 'Shanghai — everyone else drinks'); win(s, [c], ev); return ev; }
      if (s.turn.length === 3) {
        s.wait = true;
        if (!on.length) drink(s, ev, c, 'blank round');
        ev.push(say(String(sum(on.map(x => x.score)))));
        if (c === s.players.length - 1 && s.round >= s.o.rounds) {
          const top = Math.max(...s.score);
          win(s, s.score.map((v, i) => v === top ? i : -1).filter(i => i >= 0), ev);
          ev.push(big('FINAL SCORES', 'gold'));
        }
      }
      return ev;
    },
    next(s) { advance(s); return []; },
    board: s => cards(s, i => ({ main: s.score[i] })),
    hint: s => `Round ${Math.min(s.round, s.o.rounds)} of ${s.o.rounds} — aim for ${Math.min(s.round, s.o.rounds)}s`,
  },

  killer: {
    name: 'Killer', icon: '☠️', min: 2, blurb: 'Everyone gets a number. Hit yours three times to become a Killer, then hit other players’ numbers to take their lives.',
    opts: [{ k: 'lives', label: 'Lives', vals: [[3, '3'], [5, '5']], def: 3 }],
    init: (p, o, rnd) => base(p, o, { num: shuffled(nums(), rnd).slice(0, p.length), arm: p.map(() => 0), lives: p.map(() => o.lives), out: p.map(() => false) }),
    dart(s, h) {
      const ev = [], c = s.cur, q = h.m ? s.num.indexOf(h.n) : -1;
      s.turn.push(h);
      if (q === c) {
        if (s.arm[c] < 3) { s.arm[c] = Math.min(3, s.arm[c] + h.m); if (s.arm[c] === 3) ev.push(big('KILLER!', 'bad'), say(`${s.players[c]} is a killer`)); }
        else { s.lives[c]--; ev.push(big('OWN GOAL', 'bad')); drink(s, ev, c, 'hit their own number'); }
      } else if (q >= 0 && !s.out[q] && s.arm[c] === 3) {
        s.lives[q] -= h.m;
        drink(s, ev, q, `hit by ${s.players[c]}`, h.m);
      }
      for (let i = 0; i < s.players.length; i++) if (!s.out[i] && s.lives[i] <= 0) {
        s.lives[i] = 0; s.out[i] = true;
        ev.push(big(`${s.players[i].toUpperCase()} IS OUT`, 'bad'), say(`${s.players[i]} is out`));
        drink(s, ev, i, 'eliminated — finish your drink', 0);
      }
      const alive = s.out.map((o, i) => o ? -1 : i).filter(i => i >= 0);
      if (alive.length <= 1) { ev.push(big('LAST ONE STANDING', 'gold'), say(`${s.players[alive[0] ?? c]} wins`)); win(s, alive.length ? alive : [c], ev); return ev; }
      if (s.turn.length === 3 || s.out[c]) s.wait = true;
      return ev;
    },
    next(s) { advance(s); return [say(`${s.players[s.cur]}, number ${s.num[s.cur]}`)]; },
    board: s => cards(s, i => ({ main: s.num[i], out: s.out[i], sub: s.out[i] ? 'OUT' : (s.arm[i] === 3 ? '<b class="k">KILLER</b> ' : '●'.repeat(s.arm[i]) + '○'.repeat(3 - s.arm[i]) + ' ') + '♥'.repeat(s.lives[i]) })),
    hint(s) {
      const c = s.cur;
      if (s.arm[c] < 3) return `Your number is ${s.num[c]} — hit it ${3 - s.arm[c]} more time${3 - s.arm[c] > 1 ? 's' : ''} to become a Killer`;
      return 'You’re a Killer. Hunt: ' + others(s, c).map(i => `${s.players[i]} ${s.num[i]}`).join(', ');
    },
  },

  crawl: {
    name: 'Pub Crawl', icon: '🍻', min: 1, blurb: 'Race along a crawl of pubs. Three marks on a pub’s number finishes your pint and moves you on. Any bull is a taxi to the next pub. Last stop: the bullseye.',
    opts: [{ k: 'pubs', label: 'Pubs on the crawl', vals: [[4, '4'], [6, '6'], [8, '8']], def: 6 }],
    init(p, o, rnd) {
      const n = shuffled(nums(), rnd).slice(0, o.pubs), names = shuffled(PUBS, rnd).slice(0, o.pubs);
      return base(p, o, { route: n.map((num, i) => ({ num, name: names[i] })).concat([{ num: 25, name: 'Last Orders' }]), pos: p.map(() => 0), marks: p.map(() => 0), tm: 0 });
    },
    dart(s, h) {
      const ev = [], c = s.cur, last = s.route.length - 1, stop = s.route[s.pos[c]];
      s.turn.push(h);
      const move = text => { s.pos[c]++; s.marks[c] = 0; ev.push(big(text, 'good')); };
      if (s.pos[c] === last) {
        if (h.n === 25) { s.pos[c]++; ev.push(big('TIME, GENTLEMEN!', 'gold'), say(`${s.players[c]} wins the crawl`)); win(s, [c], ev); return ev; }
      } else if (h.n === 25) { s.tm++; move('TAXI! 🚕'); }
      else if (h.n === stop.num && h.m) {
        s.tm++;
        if (h.m === 3 && s.marks[c] === 0) { move('DOWN IN ONE!'); drink(s, ev, others(s, c), 'down in one — everyone else drinks'); }
        else { s.marks[c] += h.m; if (s.marks[c] >= 3) move('PINT FINISHED'); }
      }
      if (s.turn.length === 3) { s.wait = true; if (!s.tm) drink(s, ev, c, 'dry round'); }
      return ev;
    },
    next(s) { advance(s); s.tm = 0; const st = s.route[s.pos[s.cur]]; return [say(`${s.players[s.cur]}, ${st.num === 25 ? 'bull' : st.num}`)]; },
    board(s) {
      const strip = '<div class="route">' + s.route.map((r, k) => `<div class="stop${s.pos[s.cur] === k && !s.over ? ' here' : ''}"><b>${r.num === 25 ? 'B' : r.num}</b><span>${esc(r.name)}</span><em>${s.players.map((p, i) => s.pos[i] === k ? esc(p[0].toUpperCase()) : '').join('')}</em></div>`).join('') + '</div>';
      return strip + cards(s, i => {
        const st = s.route[Math.min(s.pos[i], s.route.length - 1)];
        return { main: s.pos[i] >= s.route.length ? '✓' : st.num === 25 ? 'BULL' : st.num, sub: esc(st.name) + (st.num === 25 ? '' : ' ' + '🍺'.repeat(3 - s.marks[i])) };
      });
    },
    hint(s) {
      const st = s.route[s.pos[s.cur]];
      return st.num === 25 ? 'Last Orders — hit the bull to win' : `${st.name}: hit ${st.num}s (${3 - s.marks[s.cur]} to go) or bull for a taxi`;
    },
  },

  loser: {
    name: 'Loser Drinks', icon: '🍺', min: 2, drinking: true, blurb: 'Three darts each, every round. Lowest score drinks, and so does anyone who misses the board. A bullseye lets you nominate a drinker. Fewest sips wins.',
    opts: [{ k: 'rounds', label: 'Rounds', vals: [[3, '3'], [5, '5'], [8, '8']], def: 5 }],
    init: (p, o) => base(p, { ...o, drink: 1 }, { tot: p.map(() => 0), sips: p.map(() => 0), rs: p.map(() => null) }),
    dart(s, h) {
      const ev = [], c = s.cur;
      s.turn.push(h); s.tot[c] += h.score;
      if (!h.m) { s.sips[c]++; drink(s, ev, c, 'missed the board'); }
      if (h.n === 25 && h.m === 2) { ev.push(big('BULLSEYE!', 'gold'), { t: 'toast', text: `🎯 ${s.players[c]}: pick someone to drink` }); }
      if (s.turn.length === 3) {
        s.wait = true; s.rs[c] = turnSum(s);
        ev.push(say(String(s.rs[c])));
        if (c === s.players.length - 1) {
          const low = Math.min(...s.rs), losers = s.rs.map((v, i) => v === low ? i : -1).filter(i => i >= 0);
          losers.forEach(i => s.sips[i]++);
          ev.push(big('LOSER DRINKS', 'bad'));
          drink(s, ev, losers, `lowest score (${low})`);
          if (s.round >= s.o.rounds) {
            const best = Math.min(...s.sips);
            let w = s.sips.map((v, i) => v === best ? i : -1).filter(i => i >= 0);
            const top = Math.max(...w.map(i => s.tot[i]));
            w = w.filter(i => s.tot[i] === top);
            win(s, w, ev);
          }
        }
      }
      return ev;
    },
    next(s) { if (advance(s)) s.rs = s.players.map(() => null); return []; },
    board: s => cards(s, i => ({ main: s.rs[i] ?? (i === s.cur ? turnSum(s) : '–'), sub: `🍺 ${s.sips[i]} · total ${s.tot[i]}` })),
    hint: s => `Round ${Math.min(s.round, s.o.rounds)} of ${s.o.rounds} — lowest score drinks`,
  },
};
