// Hexie's Door Check: a quick-fire round of "let in or bounce". Made-up notifications line up at
// Hexie's door, one at a time, each with a shrinking timer. Let the real ones in, bounce the spam.
// Three strikes (spam let in, a real one bounced, or one left waiting) and the shift is over.
/* global GAME_DATA, Stage */
(function () {
  const { DOOR, LINES } = window.GAME_DATA;
  const $ = (id) => document.getElementById(id);
  const SHIFT = 15;          // messages per shift
  const STRIKES = 3;         // strikes and you're out
  const SLOW_START = 6.5;    // seconds for the first message...
  const SLOW_STEP = 0.25;    // ...a little less for each one after...
  const FASTEST = 3.0;       // ...but never less than this

  let app = null;
  let shift = null;          // the shift being played (see newShift)
  let msg = null;            // { m, start, limit, decided }
  let run = 0;               // bumps when you leave, so old timers stop
  let raf = 0;

  // ---------- rules (plain functions, tested in Node) ----------
  function shuffle(list, rnd = Math.random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // A shift: about half spam, half real, in a random order, never the same message twice.
  function makeQueue(rnd = Math.random) {
    const spam = shuffle(DOOR.filter((m) => m.spam), rnd), real = shuffle(DOOR.filter((m) => !m.spam), rnd);
    const nSpam = 7 + Math.floor(rnd() * 2); // 7 or 8 of 15
    return shuffle([...spam.slice(0, nSpam), ...real.slice(0, SHIFT - nSpam)], rnd);
  }
  const timeLimit = (i) => Math.max(FASTEST, SLOW_START - i * SLOW_STEP);
  // letIn: true (let in), false (bounce), null (time ran out). Right when spam is bounced or a real one let in.
  const isRight = (m, letIn) => letIn !== null && letIn === !m.spam;
  // 100 for a right call, up to 100 more for speed, plus 10 per message of streak (up to 100).
  const points = (left, streak) => 100 + Math.round(100 * Math.max(0, Math.min(1, left))) + 10 * Math.min(10, streak);
  function stars(s) {
    if (s.strikes >= STRIKES) return 0;
    const wrong = s.log.length;
    return wrong === 0 ? 3 : wrong <= 2 ? 2 : 1;
  }

  function newShift() {
    return { queue: makeQueue(), i: 0, score: 0, streak: 0, bestStreak: 0, strikes: 0,
      caught: 0, spamTotal: 0, welcomed: 0, realTotal: 0, log: [], said: {} };
  }

  // ---------- screen ----------
  function paintStats() {
    const s = shift;
    $('doorNo').textContent = s ? `${Math.min(s.i + 1, SHIFT)} / ${SHIFT}` : `– / ${SHIFT}`;
    $('doorScore').textContent = s ? s.score.toLocaleString() : '0';
    $('doorStreak').textContent = s ? String(s.streak) : '0';
    const k = $('doorStrikes'); k.textContent = '';
    for (let i = 0; i < STRIKES; i++) {
      const x = document.createElement('i'); x.className = 'strike' + (s && i < s.strikes ? ' on' : ''); x.textContent = '✖'; k.appendChild(x);
    }
    const b = app.progress().doorBest;
    $('doorBest').textContent = b ? b.score.toLocaleString() : '–';
  }
  function panel(which) {
    for (const id of ['doorReady', 'doorPlay', 'doorDone']) $(id).classList.toggle('hidden', id !== which);
  }
  function showCard(m) {
    const c = $('doorCard');
    c.className = 'msgcard';
    void c.offsetWidth;
    c.classList.add('arrive');
    c.querySelector('.mapp').textContent = m.app;
    c.querySelector('.mfrom').textContent = m.from;
    c.querySelector('.mtitle').textContent = m.title;
    c.querySelector('.mtext').textContent = m.text;
    $('doorTell').className = 'tell';
    $('doorTell').textContent = '';
    $('doorBtns').classList.remove('locked');
  }

  // ---------- a shift ----------
  async function startShift() {
    const my = ++run;
    Stage.resume();
    shift = newShift();
    panel('doorPlay');
    paintStats();
    $('doorCard').className = 'msgcard empty';
    $('doorBtns').classList.add('locked');
    $('doorTimer').style.width = '100%';
    Stage.sfx('start');
    talk(Stage.pick(LINES.doorStart));
    await wait(900);
    await hexieDone();
    if (my !== run) return;
    next(my);
  }
  function next(my) {
    if (my !== run) return;
    if (shift.i >= SHIFT || shift.strikes >= STRIKES) return endShift(my);
    const m = shift.queue[shift.i];
    msg = { m, start: performance.now(), limit: timeLimit(shift.i) * 1000, decided: false };
    if (m.spam) shift.spamTotal++; else shift.realTotal++;
    paintStats();
    showCard(m);
    Stage.sfx('whoosh', 0.5);
    cancelAnimationFrame(raf);
    const tick = () => {
      if (my !== run || !msg || msg.decided) return;
      const left = 1 - (performance.now() - msg.start) / msg.limit;
      const bar = $('doorTimer');
      bar.style.width = `${Math.max(0, left) * 100}%`;
      bar.classList.toggle('hurry', left < 0.33);
      if (left <= 0) return decide(null);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  // Hexie speaks only on the moments that matter, and the shift pauses while she does:
  // the next message waits (no timer running) until she has finished talking.
  let talking = null;
  function talk(line, opts = {}) {
    $('door').classList.add('hexie-talking');
    const p = talking = Stage.say(line, { hold: 250, ...opts }).catch(() => {});
    p.then(() => { if (talking === p) { talking = null; $('door').classList.remove('hexie-talking'); } });
    return p;
  }
  async function hexieDone() { while (talking) await talking; }
  function hexieOnce(key, line) {
    if (shift.said[key]) return;
    shift.said[key] = true;
    talk(line);
  }
  async function decide(letIn) {
    if (!msg || msg.decided || !shift) return;
    const my = run;
    msg.decided = true;
    cancelAnimationFrame(raf);
    const m = msg.m, s = shift;
    const left = 1 - (performance.now() - msg.start) / msg.limit;
    const right = isRight(m, letIn);
    const card = $('doorCard'), tell = $('doorTell');
    $('doorBtns').classList.add('locked');
    card.classList.remove('arrive');
    if (right) {
      s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak);
      s.score += points(left, s.streak - 1);
      if (m.spam) s.caught++; else s.welcomed++;
      card.classList.add(letIn ? 'in' : 'out');
      Stage.sfx(letIn ? 'power' : 'stamp');
      tell.className = 'tell good';
      tell.textContent = (letIn ? 'Welcome in! ' : 'Bounced! ') + m.tell;
      if (s.streak === 5) talk(LINES.doorStreak5);
      else if (s.streak === 10) talk(LINES.doorStreak10);
      else if (!letIn) Stage.cheer(['hexie']);
    } else {
      s.streak = 0; s.strikes++;
      s.log.push({ m, letIn });
      card.classList.add(...(letIn === null ? ['timeout'] : [letIn ? 'in' : 'out', 'bad']));
      Stage.sfx('wrong');
      document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake');
      tell.className = 'tell bad';
      if (letIn === null) {
        tell.textContent = (m.spam ? 'Too slow, the spam slipped in! ' : 'Too slow, they gave up waiting! ') + m.tell;
        hexieOnce('slow', LINES.doorSlow);
      } else if (letIn) {
        tell.textContent = 'That was spam! ' + m.tell;
        hexieOnce('letspam', LINES.doorLetSpam);
      } else {
        tell.textContent = 'That one was real! ' + m.tell;
        hexieOnce('bounced', LINES.doorBouncedReal);
      }
    }
    paintStats();
    s.i++;
    await wait(right ? 1100 : 2300);
    await hexieDone(); // paused while Hexie talks; the next message comes once she's done
    if (my !== run) return;
    msg = null;
    next(my);
  }
  async function endShift(my) {
    const s = shift;
    msg = null;
    cancelAnimationFrame(raf);
    const st = stars(s);
    const prev = app.progress().doorBest;
    const record = !prev || s.score > prev.score;
    const best = record ? { score: s.score, stars: st, streak: s.bestStreak } : { ...prev, stars: Math.max(prev.stars || 0, st), streak: Math.max(prev.streak || 0, s.bestStreak) };
    app.save({ doorBest: best, doorPlays: (app.progress().doorPlays || 0) + 1 });
    panel('doorDone');
    paintStats();
    $('doorDoneTitle').textContent = s.strikes >= STRIKES ? 'Three strikes, shift over!' : st === 3 ? 'Perfect shift!' : 'Shift over!';
    $('doorStars').textContent = '★'.repeat(st) + '☆'.repeat(3 - st);
    $('doorSum').textContent = `Score ${s.score.toLocaleString()} · Spam bounced ${s.caught} of ${s.spamTotal} · Real ones let in ${s.welcomed} of ${s.realTotal} · Best streak ${s.bestStreak}`;
    $('doorRecord').classList.toggle('hidden', !record);
    const ul = $('doorMistakes'); ul.textContent = '';
    for (const { m, letIn } of s.log) {
      const li = document.createElement('li');
      const what = letIn === null ? 'Left waiting' : letIn ? 'Let in' : 'Bounced';
      li.innerHTML = '<b></b><span class="mt"></span><span class="mw"></span>';
      li.querySelector('b').textContent = `${what}: ${m.spam ? 'spam' : 'real'}`;
      li.querySelector('.mt').textContent = `${m.from}: ${m.title}`;
      li.querySelector('.mw').textContent = m.tell;
      ul.appendChild(li);
    }
    $('doorMistakesBox').classList.toggle('hidden', !s.log.length);
    if (st >= 2) { Stage.sfx('victory'); app.confetti(); Stage.cheer(['hexie', 'jinxie', 'neuro', 'gideon']); } else Stage.sfx('clear');
    const line = s.strikes >= STRIKES ? LINES.doorRough : st === 3 ? LINES.doorPerfect : st === 2 ? LINES.doorGood : LINES.doorRough;
    await Stage.say(line, { anim: st >= 2 ? 'cheer' : undefined, hold: 400 });
    if (my !== run) return;
    if (record && prev) Stage.say(LINES.doorRecord, { anim: 'cheer' });
  }
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

  function ready(greet) {
    run++;
    shift = null; msg = null;
    cancelAnimationFrame(raf);
    panel('doorReady');
    paintStats();
    if (greet) Stage.say((app.progress().doorPlays || 0) === 0 ? LINES.doorIntro : Stage.pick(LINES.doorStart));
  }

  window.DoorCheck = {
    init(a) {
      app = a;
      $('btnDoorStart').addEventListener('click', () => { Stage.sfx('click'); startShift(); });
      $('btnDoorAgain').addEventListener('click', () => { Stage.sfx('click'); startShift(); });
      $('btnDoorIn').addEventListener('click', () => decide(true));
      $('btnDoorOut').addEventListener('click', () => decide(false));
      document.addEventListener('keydown', (e) => {
        if (!$('door').classList.contains('on') || e.ctrlKey || e.altKey || e.repeat) return;
        const k = e.key.toLowerCase();
        if (msg && !msg.decided) {
          if (k === 'arrowleft' || k === 'l') { e.preventDefault(); decide(true); }
          if (k === 'arrowright' || k === 'b') { e.preventDefault(); decide(false); }
        } else if ((k === 'enter' || k === ' ') && !msg && (!shift || !$('doorDone').classList.contains('hidden'))) { e.preventDefault(); startShift(); }
      });
    },
    open(greet = true) {
      app.show('door', 'deltahack', 'bg_doorcheck');
      ready(greet);
    },
    greet() { Stage.say((app.progress().doorPlays || 0) === 0 ? LINES.doorIntro : Stage.pick(LINES.doorStart)); },
    leave() { run++; shift = null; msg = null; talking = null; $('door').classList.remove('hexie-talking'); cancelAnimationFrame(raf); },
    progressText() {
      const b = app.progress().doorBest;
      return b ? `Best ${b.score.toLocaleString()} · ${'★'.repeat(b.stars || 0)}${'☆'.repeat(3 - (b.stars || 0))}` : `${SHIFT} messages a shift`;
    },
    // for tests
    _talking: () => !!talking, _makeQueue: makeQueue, _timeLimit: timeLimit, _isRight: isRight, _points: points, _stars: stars, SHIFT, STRIKES, FASTEST,
  };
})();
