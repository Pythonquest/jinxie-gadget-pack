// Jinxie's Tune-Up: his weekly maintenance, with you as the mechanic and the best friend.
// Jinxie leaves the row and sits up close while you do five little jobs: plug in his back panel,
// press the calibration buttons in the right order, tune his ears, find his core's beat and shine
// his goggles. Slips make him loopier; three in one job and he goes "silly silly" (his hair puffs
// out and his goggles fly off), then you simply carry on. There is no clock and no way to lose.
/* global GAME_DATA, Stage */
(function () {
  const { LINES } = window.GAME_DATA;
  const $ = (id) => document.getElementById(id);
  const DAY = 864e5;
  const WEEK_DAYS = 7;       // any farther apart and he gets a little loopy
  const SILLY_AT = 3;        // slips in one job before he goes silly silly
  const KIT = [              // colour, mark and note for wires and buttons (never colour alone)
    { c: '#ff4fd8', m: '♥', f: 392 }, { c: '#3cf0ff', m: '●', f: 494 }, { c: '#7dff3c', m: '▲', f: 587 },
    { c: '#ffd23c', m: '★', f: 659 }, { c: '#b07cff', m: '◆', f: 784 }, { c: '#ff8f4f', m: '■', f: 880 },
  ];

  let app = null;
  let s = null;              // the session being played (see newSession)
  let run = 0;               // bumps when you leave or restart, so old timers and jobs stop
  let stopJob = null;        // tidies up the job on the bench
  let puff = 0;              // when the last silly-silly started (performance.now), 0 = never

  // ---------- rules (plain functions, tested in Node) ----------
  // Calendar weeks start on Monday, in the player's own time zone.
  const weekOf = (ms) => Math.floor(((ms - new Date(ms).getTimezoneOffset() * 60000) / DAY + 3) / 7);
  const daysSince = (last, now) => (last ? Math.max(0, (now - last) / DAY) : Infinity);
  const isDue = (last, now) => daysSince(last, now) >= WEEK_DAYS;
  // How loopy he is when he sits down (0-100): a bit more every day, and properly loopy after a week.
  const startLoopy = (last, now) => { const d = daysSince(last, now); return d >= WEEK_DAYS ? 85 : Math.round(15 + d * 8); };
  // Weeks in a row: same week keeps it, the very next week adds one, a missed week starts over.
  function weeksInRow(last, weeks, now) {
    if (!last) return 1;
    const gap = weekOf(now) - weekOf(last);
    return gap <= 0 ? Math.max(1, weeks) : gap === 1 ? Math.max(1, weeks) + 1 : 1;
  }
  const syncOf = (slips, sillies) => Math.max(40, 100 - 4 * slips - 4 * sillies);
  const starsOf = (sync) => (sync >= 92 ? 3 : sync >= 72 ? 2 : 1);
  // He trusts you with a bit more each time: 0 on the first tune-up, up to 2.
  const levelOf = (plays) => Math.min(2, Math.floor(plays / 2));
  function shuffle(list, rnd = Math.random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // The calibration order; never the same button twice in a row, so every press is easy to see.
  function makeOrder(len, n, rnd = Math.random) {
    const out = [];
    while (out.length < len) { const k = Math.floor(rnd() * n); if (k !== out[out.length - 1]) out.push(k); }
    return out;
  }
  // A signal for the ears, far enough from where the sliders sit that there is something to do.
  function makeSignal(from, rnd = Math.random) {
    const far = (v) => { let x; do x = 8 + Math.round(rnd() * 84); while (Math.abs(x - v) < 25); return x; };
    return { pitch: far(from.pitch), height: far(from.height) };
  }
  const EAR_OK = 4;          // slider steps (of 100) that still count as a match
  const earsMatch = (a, b) => Math.abs(a.pitch - b.pitch) <= EAR_OK && Math.abs(a.height - b.height) <= EAR_OK;
  // The ring takes BEAT ms from the rim to the middle and touches the light at TOUCH of the way.
  const BEAT = 1900, TOUCH = 0.72, NEAR = 190;
  const beatOff = (ms) => Math.abs(ms - BEAT * TOUCH);
  const onBeat = (ms) => beatOff(ms) <= NEAR;

  function newSession() {
    const p = app.progress(), now = Date.now();
    const start = startLoopy(p.tuneLast, now);
    return { i: -1, slips: 0, sillies: 0, jobSlips: 0, busy: false, start, loopy: start, level: levelOf(p.tunePlays || 0),
      per: JOBS.map(() => 0), oops: shuffle(LINES.tuneOops), saidSilly: false };
  }

  // ---------- talking ----------
  // Jobs with timing in them (the buttons, the beat) wait until Jinxie has finished his sentence.
  let talking = null;
  function talk(line, opts = {}) {
    const p = talking = Stage.say(line, { hold: 300, ...opts }).catch(() => {});
    p.then(() => { if (talking === p) talking = null; });
    return p;
  }
  async function quiet() { while (talking) await talking; }
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

  // ---------- Jinxie on the stool ----------
  function under(c, p, t) {
    // the maintenance cable, plugged in behind him once the back panel is wired
    if (s && s.i > 0) {
      c.lineCap = 'round';
      for (const [w, col] of [[13, '#1c2b12'], [9, '#ffd23c'], [3, '#fff3b8']]) {
        const fade = c.createLinearGradient(0, -90, 0, 0); // it trails off toward the floor
        fade.addColorStop(0, col); fade.addColorStop(1, col + '00');
        c.lineWidth = w; c.strokeStyle = fade;
        c.beginPath(); c.moveTo(50, -58); c.bezierCurveTo(100, -130 + Math.sin(t) * 5, 126, -70, 108, 20); c.stroke();
      }
    }
    // silly silly: his hair puffs out in every direction
    const k = puffAmount();
    if (k > 0) {
      const cx = headX(p), cy = -p.h + (p.m.hairTop || 105) + 46;
      for (const [r0, col, n, seed] of [[150, '#c23f7e', 30, 0], [132, '#f58fc0', 26, 1.3], [108, '#ffd3e8', 20, 2.1]]) {
        c.fillStyle = col; c.beginPath();
        for (let i = 0; i <= n * 2; i++) {
          const a = (i / (n * 2)) * Math.PI * 2 + seed;
          const tip = i % 2 === 0;
          const r = tip ? 46 + (r0 - 46) * k * (0.82 + 0.18 * Math.sin(i * 7.3 + seed + t * 16)) : 46 + 18 * k;
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.92;
          if (i) c.lineTo(x, y); else c.moveTo(x, y);
        }
        c.closePath(); c.fill();
      }
    }
  }
  function over(c, p) {
    // *fling*: there go the goggles
    if (!puff) return;
    const e = (performance.now() - puff) / 1000;
    if (e > 1.5) return;
    c.save();
    c.translate(headX(p) + e * 70, -p.h + 110 - 420 * e + 330 * e * e);
    c.rotate(e * 9); c.scale(0.3, 0.3);
    drawGoggles(c);
    c.restore();
  }
  const headX = (p) => (p.m.mouth ? p.m.mouth.x : p.w / 2) - p.w / 2;
  function puffAmount() {
    if (!puff) return 0;
    const e = (performance.now() - puff) / 1000;
    return e < 0.18 ? e / 0.18 : e < 3 ? 1 : Math.max(0, 1 - (e - 3) / 0.6);
  }
  function drawGoggles(c, glass = '#2b1140') {
    c.lineJoin = 'round';
    c.fillStyle = '#15101f'; c.fillRect(-250, -26, 500, 52);
    for (const x of [-88, 88]) {
      c.fillStyle = '#2a2436'; c.strokeStyle = '#050308'; c.lineWidth = 8;
      c.beginPath(); c.roundRect(x - 84, -66, 168, 132, 34); c.fill(); c.stroke();
      c.fillStyle = glass; c.strokeStyle = '#ff4f6e'; c.lineWidth = 5;
      c.beginPath(); c.roundRect(x - 66, -48, 132, 96, 24); c.fill(); c.stroke();
    }
    c.fillStyle = '#15101f'; c.fillRect(-14, -14, 28, 28);
  }

  function paintLoopy() {
    const v = Math.max(0, Math.min(100, Math.round(s ? s.loopy : startLoopy(app.progress().tuneLast, Date.now()))));
    $('tuneLoopy').style.width = `${v}%`;
    $('tuneLoopyWord').textContent = v === 0 ? '100% Jinxie' : v < 30 ? 'Pretty steady' : v < 60 ? 'A little loopy' : 'Loopy loopy';
    Stage.loopy(v / 100);
  }
  function paintSteps() {
    const ol = $('tuneSteps'); ol.textContent = '';
    JOBS.forEach((j, i) => {
      const li = document.createElement('li');
      const done = s && i < s.i, now = s && i === s.i;
      li.className = done ? 'done' : now ? 'now' : '';
      if (now) li.setAttribute('aria-current', 'step');
      li.textContent = (done ? '✓ ' : '') + j.short;
      ol.appendChild(li);
    });
  }
  function panel(which) {
    for (const id of ['tuneReady', 'tuneJob', 'tuneDone']) $(id).classList.toggle('hidden', id !== which);
  }
  function note(text, good) {
    $('tuneNote').textContent = text || '';
    $('tuneNote').className = 'tunenote' + (good ? ' good' : '');
  }

  // ---------- slips ----------
  // Resolves once Jinxie has settled, so a job can hold its next move until then.
  async function slip(text) {
    s.slips++; s.per[s.i]++; s.jobSlips++;
    s.loopy = Math.min(100, s.loopy + 6);
    paintLoopy();
    note(text);
    Stage.glitch(0.45);
    if (s.jobSlips >= SILLY_AT) return silly();
    Stage.sfx('wrong', 0.6);
    // he only comments on the first slip of a job, so he doesn't talk over your work
    if (s.jobSlips === 1 && s.oops.length) { talk(s.oops.pop()); await quiet(); }
  }
  async function silly() {
    const my = run, first = !s.saidSilly;
    s.jobSlips = 0; s.sillies++; s.saidSilly = true;
    puff = performance.now();
    Stage.sfx('glitch');
    Stage.glitch(1.1);
    Stage.burst('jinxie', 40, '#ffd3e8');
    if (!first) { Stage.face('jinxie', 'laughing'); await wait(1600); return; }
    talk(LINES.tuneSilly); await quiet();
    if (my !== run) return;
    talk(LINES.tuneHair); await quiet();
  }

  // ---------- the five jobs ----------
  // Each gets the bench area, the level (0-2) and finish(); it returns a function that tidies up.
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const SVG = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

  function jobWires(area, level, finish) {
    const n = 4 + level, W = 640, H = 300, kit = KIT.slice(0, n);
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}` });
    const lines = svgEl('g', {}), live = svgEl('path', { class: 'wire', opacity: 0.8, visibility: 'hidden' });
    svg.append(lines, live);
    const y = (i) => (H / (n + 1)) * (i + 1);
    const curve = (x1, y1, x2, y2) => `M${x1},${y1} C${x1 + 140},${y1} ${x2 - 140},${y2} ${x2},${y2}`;
    let sel = null, left = n, over = false;
    const plugs = shuffle(kit.map((_, k) => k)), socks = shuffle(kit.map((_, k) => k));
    function end(k, i, cls) {
      const plug = cls === 'plug', x = plug ? 90 : W - 90, name = `${plug ? 'Cable' : 'Socket'} ${kit[k].m}`;
      const g = svgEl('g', { class: cls, tabindex: 0, role: 'button', 'aria-label': name });
      g.append(
        plug ? svgEl('path', { d: `M0,${y(i)} H${x}`, stroke: kit[k].c, 'stroke-width': 9 })
          : svgEl('rect', { x: x - 6, y: y(i) - 24, width: 96, height: 48, rx: 10, fill: '#2a2436', stroke: '#5b5070', 'stroke-width': 2 }),
        svgEl('circle', { class: 'ring', cx: x, cy: y(i), r: 20, fill: plug ? kit[k].c : '#0b0618', stroke: plug ? '#12061f' : kit[k].c, 'stroke-width': 4 }));
      const t = svgEl('text', { x, y: y(i) + 7, 'text-anchor': 'middle', 'font-size': 20, fill: plug ? '#12061f' : kit[k].c });
      t.textContent = kit[k].m; g.append(t);
      g.k = k; g.x = x; g.y = y(i);
      svg.append(g);
      return g;
    }
    const P = plugs.map((k, i) => end(k, i, 'plug'));
    const S = socks.map((k, i) => end(k, i, 'sock'));
    const pick = (g) => {
      sel = g;
      for (const q of P) q.classList.toggle('sel', q === g);
      live.setAttribute('visibility', g ? 'visible' : 'hidden');
      if (g) { live.setAttribute('stroke', kit[g.k].c); live.setAttribute('d', curve(g.x, g.y, g.x + 60, g.y)); }
    };
    function connect(g) {
      const from = sel; pick(null);
      if (!from || g.classList.contains('used') || over) return;
      if (from.k !== g.k) { slip(`Bzzt! ${kit[from.k].m} doesn't go in ${kit[g.k].m}.`); return; }
      from.classList.add('used'); g.classList.add('used');
      lines.append(svgEl('path', { class: 'wire', stroke: kit[g.k].c, d: curve(from.x, from.y, g.x, g.y) }));
      Stage.sfx('power'); note('Click!', true);
      if (--left === 0) { over = true; finish(); }
    }
    const at = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    const hit = (list, [x, yy]) => list.find((g) => !g.classList.contains('used') && Math.hypot(g.x - x, g.y - yy) < 34);
    // drag a cable to its socket, or click one and then the other
    svg.addEventListener('pointerdown', (e) => {
      const pt = at(e), p = hit(P, pt), k = hit(S, pt);
      if (p) { pick(p); Stage.sfx('click', 0.5); svg.setPointerCapture(e.pointerId); } else if (k && sel) connect(k);
    });
    svg.addEventListener('pointermove', (e) => { if (sel) { const [x, yy] = at(e); live.setAttribute('d', curve(sel.x, sel.y, x, yy)); } });
    svg.addEventListener('pointerup', (e) => { if (sel) { const k = hit(S, at(e)); if (k) connect(k); } });
    svg.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const g = e.target.closest('.plug, .sock');
      if (!g || g.classList.contains('used')) return;
      e.preventDefault();
      if (g.classList.contains('plug')) pick(g); else if (sel) connect(g);
    });
    area.append(svg);
    return () => {};
  }

  function jobButtons(area, level, finish) {
    const n = 4 + level, lens = [3, 4, 5].map((x) => x + Math.min(1, level));
    const order = makeOrder(lens[2], n);
    const pad = el('div', 'calpad'), dots = el('div', 'caldots');
    let round = 0, at = 0, live = false, dead = false;
    const btns = KIT.slice(0, n).map((k, i) => {
      const b = el('button', 'calbtn', k.m); b.style.setProperty('--c', k.c);
      b.append(el('small', '', String(i + 1)));
      b.setAttribute('aria-label', `Button ${i + 1} ${k.m}`);
      b.addEventListener('click', () => press(i));
      pad.append(b); return b;
    });
    area.append(dots, pad);
    const paintDots = () => { dots.textContent = ''; for (let i = 0; i < lens[round]; i++) dots.append(el('i', i < at ? 'on' : '')); };
    async function flash(i, ms) { btns[i].classList.add('lit'); Stage.tone(KIT[i].f, ms / 1000 + 0.1); await wait(ms); btns[i].classList.remove('lit'); }
    async function show() {
      live = false; at = 0; pad.classList.remove('live'); paintDots();
      await quiet(); await wait(500);
      if (dead) return;
      note(`Watch closely... (${round + 1} of ${lens.length})`);
      for (const i of order.slice(0, lens[round])) { if (dead) return; await flash(i, 420); await wait(140); }
      if (dead) return;
      live = true; pad.classList.add('live'); note('Your turn! Same order.');
    }
    async function press(i) {
      if (!live || dead) return;
      flash(i, 180);
      if (order[at] !== i) {
        live = false; pad.classList.remove('live');
        await slip('Not that one! Jinxie will show you again.');
        if (!dead) { await wait(700); show(); }
        return;
      }
      at++; paintDots();
      if (at < lens[round]) return;
      live = false; pad.classList.remove('live');
      Stage.sfx('clue', 0.6); note('That\'s it!', true);
      await wait(700);
      if (dead) return;
      if (++round >= lens.length) { round = lens.length - 1; finish(); } else show();
    }
    const keys = (e) => {
      const i = Number(e.key) - 1;
      if (Number.isInteger(i) && i >= 0 && i < n && !e.repeat && !e.ctrlKey && !e.altKey) press(i);
    };
    document.addEventListener('keydown', keys);
    show();
    return () => { dead = true; document.removeEventListener('keydown', keys); };
  }

  function jobEars(area, level, finish) {
    const cv = el('canvas'); cv.width = 1280; cv.height = 400;
    const c = cv.getContext('2d');
    const row = el('div', 'ears'), my = { pitch: 50, height: 50 };
    for (const [key, label] of [['pitch', 'Left ear: how many squiggles'], ['height', 'Right ear: how tall']]) {
      const l = el('label', '', label), r = el('input');
      r.type = 'range'; r.min = 0; r.max = 100; r.value = my[key];
      r.addEventListener('input', () => { if (!locked) my[key] = Number(r.value); else r.value = my[key]; });
      l.append(r); row.append(l);
    }
    area.append(cv, row);
    const total = 2 + Math.min(1, level);
    let got = 0, target = makeSignal(my), held = 0, last = performance.now(), locked = false, raf = 0, dead = false;
    const wave = (w, t, col, width) => {
      c.strokeStyle = col; c.lineWidth = width; c.beginPath();
      for (let x = 0; x <= 1280; x += 6) {
        const yy = 200 + Math.sin((x / 1280) * Math.PI * 2 * (1.5 + w.pitch * 0.075) + t * 2) * (18 + w.height * 1.55);
        if (x) c.lineTo(x, yy); else c.moveTo(x, yy);
      }
      c.stroke();
    };
    const ask = () => note(`Signal ${got + 1} of ${total}: match the pink squiggle to the blue one.`);
    ask();
    function frame(now) {
      if (dead) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      c.clearRect(0, 0, 1280, 400);
      wave(target, now / 1000, 'rgba(60, 240, 255, 0.55)', 16);
      wave(my, now / 1000, locked ? '#7dff3c' : '#ff4fd8', 6);
      if (!locked) {
        held = earsMatch(my, target) ? held + dt : 0;
        if (held > 0.5) {
          locked = true; got++;
          Stage.sfx('power'); note('Locked on!', true); Stage.burst('jinxie', 14, '#3cf0ff');
          setTimeout(() => {
            if (dead) return;
            if (got >= total) return finish();
            target = makeSignal(my); held = 0; locked = false; ask();
          }, 900);
        }
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => { dead = true; cancelAnimationFrame(raf); };
  }

  function jobCore(area, level, finish) {
    const cv = el('canvas'); cv.width = 1280; cv.height = 560; cv.style.cursor = 'pointer';
    cv.tabIndex = 0; cv.setAttribute('role', 'button'); cv.setAttribute('aria-label', 'Jinxie\'s core: tap when the ring touches the light');
    const c = cv.getContext('2d');
    area.append(cv);
    const need = 6 + level, R = 90, RIM = 270;
    let hits = 0, t0 = 0, used = false, glow = 0, ready = false, dead = false, raf = 0, last = performance.now();
    const count = () => `${hits} of ${need} on the beat.`;
    // the ring shrinks steadily and is exactly on the light at TOUCH
    const radius = (ms) => RIM - (RIM - R) * (ms / (BEAT * TOUCH));
    async function begin() { await quiet(); if (dead) return; t0 = performance.now(); used = false; ready = true; }
    note(`Click the core, or press Space. ${count()}`);
    begin();
    async function tap() {
      if (!ready || used || dead) return;
      used = true;
      const ms = performance.now() - t0;
      if (onBeat(ms)) {
        hits++; glow = 1;
        Stage.tone(196, 0.35, 0.2, 'sine'); Stage.tone(392, 0.25, 0.08);
        note(`${beatOff(ms) < 80 ? 'Right on it!' : 'Ba-dum!'} ${count()}`, true);
        if (hits >= need) { ready = false; setTimeout(() => { if (!dead) finish(); }, 600); }
      } else {
        ready = false;
        await slip(ms < BEAT * TOUCH ? 'A little early. Wait for the ring to touch the light.' : 'A little late. Listen for his beat.');
        if (!dead) begin();
      }
    }
    function frame(now) {
      if (dead) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      glow = Math.max(0, glow - dt * 1.8);
      c.clearRect(0, 0, 1280, 560);
      const cx = 640, cy = 280;
      let ms = ready ? now - t0 : -1;
      if (ms >= BEAT) { t0 += BEAT; ms -= BEAT; used = false; Stage.tone(98, 0.18, 0.1, 'sine'); }
      const g = c.createRadialGradient(cx, cy, 10, cx, cy, 240);
      g.addColorStop(0, `rgba(255, 90, 150, ${0.55 + glow * 0.4})`); g.addColorStop(1, 'rgba(255, 79, 216, 0)');
      c.fillStyle = g; c.fillRect(0, 0, 1280, 560);
      const r = R * (1 + glow * 0.12);
      c.fillStyle = '#ff5f9e'; c.strokeStyle = '#ffe1ee'; c.lineWidth = 8;
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = '80px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('♥', cx, cy + 6);
      if (ms >= 0 && radius(ms) > 8) {
        c.strokeStyle = used ? 'rgba(255, 255, 255, 0.25)' : onBeat(ms) ? '#7dff3c' : '#3cf0ff'; c.lineWidth = 12;
        c.beginPath(); c.arc(cx, cy, radius(ms), 0, Math.PI * 2); c.stroke();
      }
      for (let i = 0; i < need; i++) {
        c.fillStyle = i < hits ? '#7dff3c' : 'rgba(255, 255, 255, 0.18)';
        c.beginPath(); c.arc(cx + (i - (need - 1) / 2) * 44, 530, 11, 0, Math.PI * 2); c.fill();
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    cv.addEventListener('pointerdown', tap);
    const keys = (e) => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); tap(); } };
    document.addEventListener('keydown', keys);
    return () => { dead = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', keys); };
  }

  function jobGoggles(area, level, finish) {
    const W = 1280, H = 560, cv = el('canvas'); cv.width = W; cv.height = H; cv.style.cursor = 'grab';
    const c = cv.getContext('2d');
    const mud = document.createElement('canvas'); mud.width = W; mud.height = H;
    const m = mud.getContext('2d');
    area.append(cv);
    // the lenses in canvas pixels; grime is counted on a grid so "clean" doesn't need pixel reading
    const K = 2.2, lenses = [-88, 88].map((x) => ({ x: W / 2 + (x - 66) * K, y: H / 2 - 48 * K, w: 132 * K, h: 96 * K }));
    const STEP = 24, spots = [];
    for (const z of lenses) for (let x = z.x + STEP; x <= z.x + z.w - STEP; x += STEP) for (let y = z.y + STEP; y <= z.y + z.h - STEP; y += STEP) spots.push({ x, y, wipes: 1 + (Math.random() < 0.25 + level * 0.15 ? 1 : 0) });
    const all = spots.length;
    m.save(); m.beginPath(); for (const z of lenses) m.roundRect(z.x, z.y, z.w, z.h, 24 * K); m.clip();
    m.fillStyle = 'rgba(96, 78, 62, 0.86)'; m.fillRect(0, 0, W, H);
    for (let i = 0; i < 150; i++) {
      const z = lenses[i % 2];
      m.fillStyle = `rgba(${50 + Math.random() * 70}, ${40 + Math.random() * 50}, ${30 + Math.random() * 40}, 0.4)`;
      m.beginPath(); m.ellipse(z.x + Math.random() * z.w, z.y + Math.random() * z.h, 12 + Math.random() * 34, 8 + Math.random() * 18, Math.random() * 3, 0, Math.PI * 2); m.fill();
    }
    m.restore(); m.globalCompositeOperation = 'destination-out';
    let cloth = null, down = false, clean = false, dead = false, raf = 0, squeak = 0, shine = 0;
    const left = () => spots.filter((q) => q.wipes > 0).length;
    note('Hold the mouse button and rub the lenses. (Or hold Space.)');
    function rub(x, y, fx = x, fy = y) {
      if (clean) return;
      const steps = Math.max(1, Math.ceil(Math.hypot(x - fx, y - fy) / 20));
      for (let i = 1; i <= steps; i++) {
        const px = fx + ((x - fx) * i) / steps, py = fy + ((y - fy) * i) / steps;
        const g = m.createRadialGradient(px, py, 10, px, py, 58);
        g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        m.fillStyle = g; m.beginPath(); m.arc(px, py, 58, 0, Math.PI * 2); m.fill();
        for (const q of spots) if (q.wipes > 0 && Math.hypot(q.x - px, q.y - py) < 44) q.wipes -= 0.25;
      }
      const now = performance.now();
      if (now - squeak > 260) { squeak = now; Stage.tone(900 + Math.random() * 500, 0.09, 0.035, 'sine'); }
      const pct = Math.round(100 * (1 - left() / all));
      note(`${pct}% shiny`, pct > 60);
      if (pct >= 96) {
        clean = true; m.clearRect(0, 0, W, H); m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
        Stage.sfx('clear', 0.7); note('Sparkling!', true);
        setTimeout(() => { if (!dead) finish(); }, 1100);
      }
    }
    const at = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
    cv.addEventListener('pointerdown', (e) => { down = true; cloth = at(e); cv.setPointerCapture(e.pointerId); rub(cloth.x, cloth.y); });
    cv.addEventListener('pointermove', (e) => { const p = at(e); if (down && cloth) rub(p.x, p.y, cloth.x, cloth.y); cloth = p; });
    cv.addEventListener('pointerup', () => { down = false; });
    cv.addEventListener('pointercancel', () => { down = false; });
    // keyboard: holding Space sends the cloth to whatever is still smudgy
    const keys = (e) => {
      if (e.key !== ' ') return;
      e.preventDefault();
      const q = spots.find((z) => z.wipes > 0); if (!q || clean) return;
      cloth = { x: q.x, y: q.y }; rub(q.x, q.y); rub(q.x, q.y);
    };
    document.addEventListener('keydown', keys);
    function frame() {
      if (dead) return;
      c.clearRect(0, 0, W, H);
      c.save(); c.translate(W / 2, H / 2); c.scale(K, K); drawGoggles(c, '#5a1f8a'); c.restore();
      // your reflection: a smile in each lens
      c.strokeStyle = '#ffd3f4'; c.lineWidth = 10; c.lineCap = 'round';
      for (const z of lenses) {
        const x = z.x + z.w / 2, y = z.y + z.h / 2;
        c.beginPath(); c.arc(x, y - 4, 52, 0.25 * Math.PI, 0.75 * Math.PI); c.stroke();
        c.fillStyle = '#ffd3f4'; for (const d of [-26, 26]) { c.beginPath(); c.arc(x + d, y - 22, 9, 0, Math.PI * 2); c.fill(); }
      }
      c.drawImage(mud, 0, 0);
      if (clean) {
        shine = Math.min(1, shine + 0.025);
        c.save(); c.beginPath(); for (const z of lenses) c.roundRect(z.x, z.y, z.w, z.h, 24 * K); c.clip();
        c.fillStyle = 'rgba(255, 255, 255, 0.45)'; c.translate(260 + shine * 820, 0); c.transform(1, 0, -0.4, 1, 0, 0); c.fillRect(0, 0, 70, H); c.restore();
      } else if (cloth) {
        c.fillStyle = 'rgba(60, 240, 255, 0.85)'; c.strokeStyle = '#d6fbff'; c.lineWidth = 4;
        c.beginPath(); c.roundRect(cloth.x - 46, cloth.y - 34, 92, 68, 18); c.fill(); c.stroke();
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => { dead = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', keys); };
  }

  const JOBS = [
    { short: 'Back panel', name: 'Plug in the back panel', help: 'Match every cable to the socket with the same mark. Drag it across, or click one and then the other.', say: 'tuneWires', done: 'tuneWiresDone', start: jobWires },
    { short: 'Calibration', name: 'Calibration buttons', help: 'Watch the buttons light up, then press them in the same order. The number keys work too.', say: 'tuneButtons', done: 'tuneButtonsDone', start: jobButtons },
    { short: 'Ear antennas', name: 'Tune the ear antennas', help: 'Slide each ear until the two squiggles line up, and hold it there for a moment.', say: 'tuneEars', done: 'tuneEarsDone', start: jobEars },
    { short: 'Core beat', name: 'Find the core\'s beat', help: 'Tap when the shrinking ring touches the light. If you miss one, just catch the next.', say: 'tuneCore', done: 'tuneCoreDone', start: jobCore },
    { short: 'Goggles', name: 'Shine the goggles', help: 'Rub the smudges off both lenses.', say: 'tuneGoggles', done: 'tuneGogglesDone', start: jobGoggles },
  ];

  // ---------- a session ----------
  function clearJob() { if (stopJob) stopJob(); stopJob = null; $('tuneJobArea').textContent = ''; }
  function startSession() {
    run++;
    clearJob();
    Stage.resume();
    puff = 0;
    s = newSession();
    Stage.sfx('start');
    paintLoopy();
    nextJob(run);
  }
  function nextJob(my) {
    if (my !== run) return;
    clearJob();
    s.i++; s.jobSlips = 0; s.busy = false;
    paintSteps();
    if (s.i >= JOBS.length) return endSession(my);
    const j = JOBS[s.i];
    panel('tuneJob');
    $('tuneJobName').textContent = j.name;
    $('tuneJobHelp').textContent = j.help;
    note('');
    talk(LINES[j.say]);
    stopJob = j.start($('tuneJobArea'), s.level, () => jobDone(my)) || null;
  }
  async function jobDone(my) {
    if (my !== run || s.busy) return;
    s.busy = true;
    const j = JOBS[s.i];
    s.loopy = Math.max(0, s.start * (1 - (s.i + 1) / JOBS.length));
    paintLoopy();
    Stage.sfx('clear', 0.8);
    note('System healthy!', true);
    talk(LINES[j.done], { anim: 'cheer' });
    await quiet();
    nextJob(my);
  }
  async function endSession(my) {
    const p = app.progress(), now = Date.now();
    const sync = syncOf(s.slips, s.sillies), st = starsOf(sync);
    const weeks = weeksInRow(p.tuneLast, p.tuneWeeks, now), onTime = weeks > (p.tuneWeeks || 0) && weeks > 1;
    const best = !p.tuneBest || sync > p.tuneBest.sync ? { sync, stars: st } : p.tuneBest;
    app.save({ tuneBest: best, tunePlays: (p.tunePlays || 0) + 1, tuneLast: now, tuneWeeks: weeks });
    s.loopy = 0; paintLoopy();
    panel('tuneDone');
    $('tuneStars').textContent = '★'.repeat(st) + '☆'.repeat(3 - st);
    $('tuneStars').setAttribute('aria-label', `${st} of 3 stars`);
    const ul = $('tuneReport'); ul.textContent = '';
    JOBS.forEach((j, i) => {
      const li = el('li'); li.append(el('span', '', j.short), el('b', '', s.per[i] === 0 ? 'Perfect' : s.per[i] <= 2 ? 'Healthy' : 'Healthy, a bit singed')); ul.append(li);
    });
    const due = new Date(now + WEEK_DAYS * DAY).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    $('tuneSum').textContent = `${sync}% in sync. ${weeks > 1 ? `${weeks} weeks in a row! ` : ''}Next tune-up: ${due}.`;
    Stage.sfx('victory'); app.confetti(); Stage.cheer(['gideon', 'hexie', 'neuro', 'bates']);
    await talk(st === 3 ? LINES.tunePerfect : st === 2 ? LINES.tuneGood : LINES.tuneRough, { anim: 'cheer', hold: 400 });
    if (my === run && onTime && !talking) talk(LINES.tuneStreak);
  }
  function friend(what) {
    const line = { five: LINES.tuneFive, scritch: LINES.tuneScritch, hug: LINES.tuneHug }[what];
    if (!line) return;
    Stage.sfx(what === 'five' ? 'stamp' : 'power', 0.7);
    talk(line, { anim: 'cheer' });
    Stage.burst('jinxie', 24, what === 'hug' ? '#ff4f6e' : '#ffd3e8');
  }

  // ---------- opening ----------
  function whenText(last, now) {
    if (!last) return 'Jinxie has never had a tune-up from you. He\'s been looking forward to it.';
    const days = Math.floor(daysSince(last, now));
    if (days >= WEEK_DAYS) return `It's been ${days} days since his last tune-up, and it shows.`;
    return `Last tune-up: ${days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}. He's not due yet, but he'd never say no.`;
  }
  function ready() {
    run++;
    clearJob();
    s = null; puff = 0;
    panel('tuneReady');
    paintSteps(); paintLoopy();
    $('tuneWhen').textContent = whenText(app.progress().tuneLast, Date.now());
  }
  async function greet() {
    const my = run, p = app.progress(), first = !p.tunePlays;
    const lines = first ? [LINES.tuneIntro, LINES.tuneTip] : isDue(p.tuneLast, Date.now()) ? [LINES.tuneLoopy, LINES.tuneCranky] : [Stage.pick(LINES.tuneStart)];
    for (const l of lines) { if (my !== run) return; await talk(l); }
  }

  window.TuneUp = {
    init(a) {
      app = a;
      $('btnTuneStart').addEventListener('click', () => { Stage.sfx('click'); startSession(); });
      $('btnTuneAgain').addEventListener('click', () => { Stage.sfx('click'); startSession(); });
      for (const b of document.querySelectorAll('.friend')) b.addEventListener('click', () => friend(b.dataset.friend));
    },
    open(hello = true) {
      app.show('tune', 'hub', 'bg_tuneup'); // no track of its own yet, so the game room's music plays on
      document.body.classList.add('tuning');
      Stage.setSolo('jinxie', $('tuneJinxie'), { under, over });
      Stage.resize();
      ready();
      if (hello) greet();
    },
    greet,
    leave() {
      run++; clearJob(); s = null; puff = 0; talking = null;
      Stage.hush();
      Stage.setSolo(null);
      document.body.classList.remove('tuning');
      Stage.resize();
    },
    progressText() {
      const p = app.progress();
      if (!p.tuneLast) return 'Five little jobs';
      if (isDue(p.tuneLast, Date.now())) return 'Due now! He\'s getting loopy';
      const st = p.tuneBest ? p.tuneBest.stars : 0;
      return `Best ${p.tuneBest ? p.tuneBest.sync : 0}% · ${'★'.repeat(st)}${'☆'.repeat(3 - st)}`;
    },
    // for tests
    _weekOf: weekOf, _isDue: isDue, _startLoopy: startLoopy, _weeksInRow: weeksInRow, _syncOf: syncOf, _starsOf: starsOf, _levelOf: levelOf,
    _makeOrder: makeOrder, _makeSignal: makeSignal, _earsMatch: earsMatch, _onBeat: onBeat, BEAT, TOUCH, JOBS,
  };
})();
