// Delta Hack: a circuit puzzle. Every tile is a piece of wire; spin them until every node is linked
// back to the Delta core in the middle. Twenty-two networks, each one bigger: the first twelve, then
// ten Deep Delta networks with more junctions. Jinxie cheers you on, and the rest of the Pack chimes
// in when a network lights up.
// Eyejacker: Neuro's mechanical eyes can read a circuit from across the room. Each eyejack you spend
// snaps the next wrong tile into place and locks it. You earn 1 per network you finish, 2 if you
// finished it without spending any. They stockpile and are saved with your game progress.
/* global GAME_DATA, Stage */
(function () {
  const { LINES } = window.GAME_DATA;
  const $ = (id) => document.getElementById(id);
  const N = 1, E = 2, S = 4, Wd = 8;
  const DIRS = [[N, 0, -1, S], [E, 1, 0, Wd], [S, 0, 1, N], [Wd, -1, 0, E]];
  const SIZES = [4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8,
    // Deep Delta (13-22)
    8, 9, 9, 9, 10, 10, 10, 11, 11, 12];
  const DEEP = 13; // first Deep Delta network
  const EARN_CLEAN = 2, EARN_HINTED = 1; // eyejacks for a finished network
  const LEVELS = SIZES.length;
  const rotCW = (m) => ((m << 1) | (m >> 3)) & 15;
  const rotCCW = (m) => ((m >> 1) | ((m & 1) << 3)) & 15;
  const bits = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);

  // Same level number = same puzzle every time (seeded), so "best time" means something.
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // A random tree that reaches every tile from the core (randomized Prim), then every tile spun.
  function makeLevel(level, salt = 0) {
    const n = SIZES[level - 1];
    const rand = rng(level * 7919 + salt * 104729 + 17);
    const core = { x: Math.floor(n / 2), y: Math.floor(n / 2) };
    const sol = Array.from({ length: n }, () => new Array(n).fill(0));
    const seen = Array.from({ length: n }, () => new Array(n).fill(false));
    seen[core.y][core.x] = true;
    const frontier = [];
    const addEdges = (x, y) => { for (const [b, dx, dy, ob] of DIRS) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < n && ny < n && !seen[ny][nx]) frontier.push([x, y, nx, ny, b, ob]); } };
    addEdges(core.x, core.y);
    while (frontier.length) {
      const i = Math.floor(rand() * frontier.length);
      const [x, y, nx, ny, b, ob] = frontier.splice(i, 1)[0];
      if (seen[ny][nx]) continue;
      // keep crossings rare so the board stays readable (Deep Delta allows more junctions)
      if (bits(sol[y][x]) >= 3 && rand() < (level >= DEEP ? 0.55 : 0.85) && frontier.some((f) => !seen[f[3]][f[2]] && f[2] === nx && f[3] === ny && (f[0] !== x || f[1] !== y))) continue;
      sol[y][x] |= b; sol[ny][nx] |= ob; seen[ny][nx] = true;
      addEdges(nx, ny);
    }
    const tiles = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let m = sol[y][x]; const spins = Math.floor(rand() * 4);
      for (let k = 0; k < spins; k++) m = rotCW(m);
      tiles.push({ x, y, m, sol: sol[y][x], anim: 0, lit: false, flash: 0, locked: false, scan: 0 });
    }
    // never hand out a board that's already solved
    const b = { n, core, tiles, nodes: tiles.filter((t) => bits(t.sol) === 1 && !(t.x === core.x && t.y === core.y)).length };
    power(b);
    if (solved(b)) { const t = tiles.find((q) => q.m !== 5 && q.m !== 10 && q.m !== 15) || tiles[0]; t.m = rotCW(t.m); power(b); }
    return b;
  }
  const at = (b, x, y) => (x < 0 || y < 0 || x >= b.n || y >= b.n ? null : b.tiles[y * b.n + x]);
  function power(b) {
    for (const t of b.tiles) t.lit = false;
    const start = at(b, b.core.x, b.core.y); start.lit = true;
    const q = [start];
    while (q.length) {
      const t = q.shift();
      for (const [bit, dx, dy, ob] of DIRS) {
        if (!(t.m & bit)) continue;
        const o = at(b, t.x + dx, t.y + dy);
        if (o && !o.lit && (o.m & ob)) { o.lit = true; q.push(o); }
      }
    }
  }
  function solved(b) {
    for (const t of b.tiles) {
      if (!t.lit) return false;
      for (const [bit, dx, dy, ob] of DIRS) if (t.m & bit) { const o = at(b, t.x + dx, t.y + dy); if (!o || !(o.m & ob)) return false; }
    }
    return true;
  }
  const isNode = (b, t) => bits(t.m) === 1 && !(t.x === b.core.x && t.y === b.core.y);
  // Eyejacker target: walk the network out from the core along the true wiring and take the first
  // tile that isn't facing the right way yet, so the hint always grows the lit part of the board.
  function eyejackTarget(b) {
    const start = at(b, b.core.x, b.core.y);
    const seen = new Set([start]); const q = [start];
    while (q.length) {
      const t = q.shift();
      if (t.m !== t.sol && !t.locked) return t;
      for (const [bit, dx, dy] of DIRS) {
        if (!(t.sol & bit)) continue;
        const o = at(b, t.x + dx, t.y + dy);
        if (o && !seen.has(o)) { seen.add(o); q.push(o); }
      }
    }
    return null;
  }
  const earned = (used) => (used ? EARN_HINTED : EARN_CLEAN);
  const litNodes = (b) => b.tiles.filter((t) => t.lit && isNode(b, t)).length;

  // ---------- state ----------
  let app = null;
  let board = null, level = 1, moves = 0, t0 = 0, elapsed = 0, done = false;
  let saidHalf = false, hinted = 0, lastProgress = 0, lastLit = 0, salt = 0, jacksUsed = 0;
  let canvas, ctx, W = 0, H = 0, DPR = 1, cell = 60, ox = 0, oy = 0, hover = null;
  const particles = [];
  let running = false, introDone = false;

  function layout() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!board) return;
    cell = Math.floor(Math.min((W - 40) / board.n, (H - 40) / board.n, 88));
    ox = Math.floor((W - cell * board.n) / 2); oy = Math.floor((H - cell * board.n) / 2);
  }

  function updateHud() {
    $('hackLevel').textContent = `${level} / ${LEVELS}`;
    $('hackTier').classList.toggle('hidden', level < DEEP);
    const jacks = app.progress().eyejacks || 0;
    $('hackJacks').textContent = String(jacks);
    $('btnEyejack').disabled = done;
    $('btnEyejack').classList.toggle('empty', jacks < 1);
    $('hackJacksUsed').textContent = jacksUsed ? `${jacksUsed} used here, finish for +${EARN_HINTED}` : `Finish without one for +${EARN_CLEAN}`;
    const lit = board ? litNodes(board) : 0, total = board ? board.nodes : 0;
    $('hackLit').textContent = `${lit} / ${total}`;
    $('hackBar').style.width = total ? `${(lit / total) * 100}%` : '0%';
    $('hackMoves').textContent = String(moves);
    $('hackTime').textContent = fmt(elapsed);
    const best = app.progress().hackBest[level];
    $('hackBest').textContent = best ? `${fmt(best.time)} · ${best.moves} spins` : '—';
    $('btnHackPrev').disabled = level <= 1;
    $('btnHackNext').disabled = level >= Math.min(LEVELS, app.progress().hackLevel) && !done || level >= LEVELS;
  }
  const fmt = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  function load(lv, greet = true) {
    level = Math.max(1, Math.min(LEVELS, lv));
    board = makeLevel(level, salt);
    moves = 0; t0 = 0; elapsed = 0; done = false; saidHalf = false; hinted = 0; jacksUsed = 0;
    lastProgress = performance.now(); lastLit = litNodes(board);
    layout(); updateHud();
    canvas.classList.remove('won');
    Stage.sfx('start', 0.8);
    canvas.classList.toggle('deep', level >= DEEP);
    if (greet) { Stage.say(startLine()); introDone = true; }
  }

  function startLine() {
    if (!introDone) return LINES.dhIntro;
    if (level === DEEP) return LINES.dhDeep;
    return LINES.dhStart[(level - 1) % LINES.dhStart.length];
  }

  // ---------- Eyejacker ----------
  function eyejack() {
    if (done || !board) return;
    Stage.resume();
    const have = app.progress().eyejacks || 0;
    if (have < 1) { Stage.sfx('wrong', 0.6); Stage.say(LINES.ejEmpty); return; }
    const t = eyejackTarget(board);
    if (!t) return;
    app.save({ eyejacks: have - 1 });
    jacksUsed++;
    if (!t0) t0 = performance.now();
    const before = new Set(board.tiles.filter((q) => q.lit && isNode(board, q)));
    t.m = t.sol; t.locked = true; t.scan = 1; t.anim = Math.PI / 2;
    Stage.sfx('glitch', 0.7);
    sparkAt(t, '#7dff3c', 22);
    power(board);
    const fresh = board.tiles.filter((q) => q.lit && isNode(board, q) && !before.has(q));
    if (fresh.length) { Stage.sfx('power', 0.55); for (const q of fresh) { q.flash = 1; sparkAt(q, '#7dff3c', 10); } }
    lastProgress = performance.now(); lastLit = litNodes(board);
    updateHud();
    if (solved(board)) { win(); return; }
    Stage.say(nextEjLine());
  }

  // Neuro's eyejack lines come out of a shuffled bag: every line plays once, in random order, before any
  // repeats, and a fresh shuffle never starts with the line that was just spoken.
  let ejBag = [], ejLast = null;
  function nextEjLine(rnd = Math.random) {
    if (!ejBag.length) {
      ejBag = LINES.ejUse.slice();
      for (let i = ejBag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ejBag[i], ejBag[j]] = [ejBag[j], ejBag[i]]; }
      if (ejBag.length > 1 && ejBag[ejBag.length - 1] === ejLast) [ejBag[0], ejBag[ejBag.length - 1]] = [ejBag[ejBag.length - 1], ejBag[0]];
    }
    ejLast = ejBag.pop();
    return ejLast;
  }

  function spin(t, dir) {
    if (done || !t) return;
    if (t.locked) { t.scan = Math.max(t.scan, 0.35); Stage.sfx('hover', 0.4); return; }
    if (t.x === board.core.x && t.y === board.core.y && bits(t.m) === 4) return;
    t.m = dir > 0 ? rotCW(t.m) : rotCCW(t.m);
    t.anim = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    if (!t0) t0 = performance.now();
    moves++;
    Stage.sfx('rotate', 0.5);
    const before = new Set(board.tiles.filter((q) => q.lit && isNode(board, q)));
    power(board);
    const nowLit = board.tiles.filter((q) => q.lit && isNode(board, q));
    const fresh = nowLit.filter((q) => !before.has(q));
    if (fresh.length) {
      Stage.sfx('power', 0.55);
      for (const q of fresh) { q.flash = 1; sparkAt(q, '#7dff3c', 14); }
      lastProgress = performance.now();
    }
    lastLit = nowLit.length;
    if (!saidHalf && level > 1 && lastLit >= board.nodes / 2 && lastLit < board.nodes) {
      saidHalf = true;
      Stage.say(LINES.dhHalf[level % LINES.dhHalf.length]);
    }
    updateHud();
    if (solved(board)) win();
  }

  async function win() {
    done = true;
    elapsed = performance.now() - t0;
    canvas.classList.add('won');
    for (const t of board.tiles) { t.flash = 1; if (Math.random() < 0.4) sparkAt(t, Math.random() < 0.5 ? '#3cf0ff' : '#ff4fd8', 6); }
    Stage.sfx('clear');
    app.confetti();
    const p = app.progress();
    const best = p.hackBest[level];
    const rec = !best || elapsed < best.time ? { time: Math.round(elapsed), moves } : best;
    const gain = earned(jacksUsed), firstJack = !p.eyejackSeen;
    app.save({ hackBest: { [level]: rec }, hackLevel: Math.max(p.hackLevel, Math.min(LEVELS, level + 1)),
      eyejacks: (p.eyejacks || 0) + gain, eyejackSeen: true });
    updateHud();
    showGain(gain);
    const cheers = ['jinxie', 'neuro', 'gideon', 'hexie', 'bates'];
    Stage.cheer(cheers);
    const me = level;
    if (level === LEVELS) { Stage.sfx('victory'); await Stage.say(LINES.dhAllDeep, { anim: 'cheer' }); return; }
    if (level === DEEP - 1) { Stage.sfx('victory'); await Stage.say(LINES.dhAll, { anim: 'cheer' }); }
    else {
      const fast = elapsed < board.n * board.n * 1000;
      const line = fast ? LINES.dhFast : LINES.dhClear[(level - 1) % LINES.dhClear.length];
      await Stage.say(line, { anim: 'cheer' });
    }
    // Neuro explains the Eyejacker the first time you earn some, and now and then brags about a clean run
    if (!done || level !== me) return;
    if (firstJack) await Stage.say(LINES.ejIntro);
    else if (!jacksUsed && Math.random() < 0.35) await Stage.say(Stage.pick(LINES.ejBonus));
  }
  function showGain(n) {
    const el = $('hackGain');
    el.textContent = `+${n} eyejack${n === 1 ? '' : 's'}`;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }

  function sparkAt(t, col, n) {
    const cx = ox + (t.x + 0.5) * cell, cy = oy + (t.y + 0.5) * cell;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 160;
      particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, col });
    }
  }

  // ---------- drawing ----------
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function draw(now) {
    if (!running) return;
    requestAnimationFrame(draw);
    if (!board) return;
    const t = now / 1000;
    if (t0 && !done) { elapsed = now - t0; $('hackTime').textContent = fmt(elapsed); }
    // idle hint, once or twice a level
    if (!done && hinted < 2 && now - lastProgress > 40000 + hinted * 30000) {
      hinted++; lastProgress = now;
      Stage.say(LINES.dhHint[(level + hinted) % LINES.dhHint.length]);
    }
    ctx.clearRect(0, 0, W, H);
    // board glow
    ctx.save();
    ctx.shadowColor = done ? '#7dff3c' : level >= DEEP ? '#b07cff' : '#ff4fd8'; ctx.shadowBlur = done ? 40 + Math.sin(t * 6) * 10 : 24;
    roundRect(ctx, ox - 10, oy - 10, cell * board.n + 20, cell * board.n + 20, 16);
    ctx.fillStyle = 'rgba(12,6,30,0.86)'; ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,79,216,0.45)'; ctx.lineWidth = 1.5;
    roundRect(ctx, ox - 10, oy - 10, cell * board.n + 20, cell * board.n + 20, 16); ctx.stroke();

    for (const tile of board.tiles) drawTile(tile, t);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= 0.025; if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx / 60; p.y += p.vy / 60; p.vx *= 0.96; p.vy *= 0.96;
      ctx.globalAlpha = p.life; ctx.fillStyle = p.col;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
  }
  function drawTile(tile, t) {
    const x = ox + tile.x * cell, y = oy + tile.y * cell, c = cell;
    tile.anim *= 0.72; if (Math.abs(tile.anim) < 0.01) tile.anim = 0;
    tile.flash = Math.max(0, tile.flash - 0.02);
    const isCore = tile.x === board.core.x && tile.y === board.core.y;
    const hov = hover === tile && !done;
    // tile plate
    roundRect(ctx, x + 2, y + 2, c - 4, c - 4, 8);
    ctx.fillStyle = hov ? 'rgba(80,40,140,0.55)' : tile.lit ? 'rgba(40,20,80,0.6)' : 'rgba(25,14,50,0.6)';
    ctx.fill();
    ctx.strokeStyle = tile.lit ? `rgba(60,240,255,${0.25 + tile.flash * 0.6})` : 'rgba(120,90,200,0.18)';
    ctx.lineWidth = 1; ctx.stroke();
    // wires
    ctx.save();
    ctx.translate(x + c / 2, y + c / 2);
    ctx.rotate(tile.anim);
    const lw = Math.max(4, c * 0.15);
    const col = tile.lit ? (done ? '#7dff3c' : '#3cf0ff') : '#4a3a7a';
    ctx.lineCap = 'round';
    if (tile.lit) { ctx.shadowColor = col; ctx.shadowBlur = 14; }
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    for (const [bit, dx, dy] of DIRS) {
      if (!(tile.m & bit)) continue;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx * c / 2, dy * c / 2); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // current flowing along powered wires
    if (tile.lit) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.5, lw * 0.28);
      ctx.setLineDash([c * 0.08, c * 0.14]); ctx.lineDashOffset = -t * c * 0.6;
      for (const [bit, dx, dy] of DIRS) {
        if (!(tile.m & bit)) continue;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx * c / 2, dy * c / 2); ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    if (isCore) {
      // the Delta core
      const r = c * 0.34, pulse = 1 + Math.sin(t * 4) * 0.06;
      ctx.rotate(-tile.anim);
      ctx.shadowColor = '#ff4fd8'; ctx.shadowBlur = 24;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * (Math.PI * 2 / 3); ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r * pulse, Math.sin(a) * r * pulse + r * 0.12); }
      ctx.closePath();
      const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#ffd6f6'); g.addColorStop(1, '#ff4fd8');
      ctx.fillStyle = g; ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    } else if (bits(tile.m) === 1) {
      // a node terminal
      const r = c * 0.2, on = tile.lit;
      if (on) { ctx.shadowColor = '#7dff3c'; ctx.shadowBlur = 16 + tile.flash * 20; }
      roundRect(ctx, -r, -r, r * 2, r * 2, 5);
      ctx.fillStyle = on ? '#14331a' : '#1b1235'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = on ? '#7dff3c' : '#6a5aa0'; ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = on ? `rgba(125,255,60,${0.6 + Math.sin(t * 5 + tile.x) * 0.3})` : 'rgba(106,90,160,0.5)';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(0, 0, lw * 0.75, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (tile.locked || tile.scan > 0) drawEye(tile, x, y, c, t);
  }
  // Neuro's Eyejacker: a lime reticle sweeps in over the tile, then a small eye marks it as locked.
  function drawEye(tile, x, y, c, t) {
    const cx = x + c / 2, cy = y + c / 2;
    ctx.save();
    if (tile.scan > 0) {
      tile.scan = Math.max(0, tile.scan - 0.012);
      const k = tile.scan, r = c * (0.45 + k * 1.6);
      ctx.strokeStyle = `rgba(125,255,60,${0.9 * k})`; ctx.lineWidth = 2;
      ctx.shadowColor = '#7dff3c'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, t * 3, t * 3 + Math.PI * 1.2); ctx.stroke();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx + dx * r * 0.75, cy + dy * r * 0.75); ctx.lineTo(cx + dx * r * 1.15, cy + dy * r * 1.15); ctx.stroke();
      }
      // scan line across the tile
      const sy = y + ((t * 1.6) % 1) * c;
      ctx.globalAlpha = k; ctx.fillStyle = 'rgba(125,255,60,0.35)'; ctx.fillRect(x + 3, sy, c - 6, 2);
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    }
    if (tile.locked) {
      const s = Math.max(5, c * 0.11), ex = x + c - s * 1.6, ey = y + s * 1.4;
      ctx.fillStyle = 'rgba(10,30,10,0.85)'; ctx.strokeStyle = '#7dff3c'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(ex, ey, s * 1.2, s * 0.75, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7dff3c'; ctx.beginPath(); ctx.arc(ex, ey, s * 0.38, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function tileAt(ev) {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((ev.clientX - r.left - ox) / cell), y = Math.floor((ev.clientY - r.top - oy) / cell);
    return board ? at(board, x, y) : null;
  }

  window.DeltaHack = {
    init(a) {
      app = a;
      canvas = $('board'); ctx = canvas.getContext('2d');
      window.addEventListener('resize', layout);
      canvas.addEventListener('mousemove', (ev) => { hover = tileAt(ev); });
      canvas.addEventListener('mouseleave', () => { hover = null; });
      canvas.addEventListener('mousedown', (ev) => { Stage.resume(); spin(tileAt(ev), ev.button === 2 ? -1 : 1); });
      canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
      $('btnHackReset').addEventListener('click', () => { Stage.sfx('click'); salt++; load(level, false); });
      $('btnHackPrev').addEventListener('click', () => { Stage.sfx('click'); salt = 0; load(level - 1); });
      $('btnHackNext').addEventListener('click', () => { Stage.sfx('click'); salt = 0; load(level + 1); });
      $('btnEyejack').addEventListener('click', eyejack);
      document.addEventListener('keydown', (e) => { if (running && (e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.altKey) eyejack(); });
    },
    open(greet = true) {
      app.show('hack', 'deltahack', 'bg_deltahack');
      if (!running) { running = true; requestAnimationFrame(draw); }
      setTimeout(() => { layout(); }, 0);
      salt = 0;
      load(Math.min(LEVELS, app.progress().hackLevel || 1), greet);
    },
    greet() { Stage.say(introDone && level > 1 ? LINES.dhStart[(level - 1) % LINES.dhStart.length] : LINES.dhIntro); introDone = true; },
    leave() { running = false; },
    progressText() {
      const p = app.progress();
      const beaten = Object.keys(p.hackBest || {}).length, jacks = p.eyejacks || 0;
      const base = beaten ? `${beaten} of ${LEVELS} networks hacked` : `${LEVELS} networks to hack`;
      return jacks ? `${base} · ${jacks} eyejack${jacks === 1 ? '' : 's'}` : base;
    },
    // for tests
    _makeLevel: makeLevel, _solved: solved, _power: power, _eyejackTarget: eyejackTarget, _earned: earned, _eyejack: eyejack, _nextEjLine: nextEjLine, DEEP, SIZES, _board: () => board, _geom: () => ({ ox, oy, cell }), LEVELS,
  };
})();
