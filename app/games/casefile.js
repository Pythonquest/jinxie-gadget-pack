// Robotown Case File: Bates brings a case, each member of the Pack finds one clue (in their own
// recorded voice), and you name the culprit from three suspects.
/* global GAME_DATA, Stage */
(function () {
  const { CASES, GUESTS, LINES } = window.GAME_DATA;
  const $ = (id) => document.getElementById(id);
  let app = null;           // set by app.js: { progress, save, show }
  let cur = null;           // { c, step, wrong, picked, solved }
  let run = 0;              // bumps when a case is left, so old timers stop

  const town = (c) => c.town || 'Robotown';
  const caseTitle = (c) => `${c.boss ? 'Boss Level: ' : ''}${town(c)} Case File ${c.no}:${c.name}`;
  // A boss level opens once every regular case is solved.
  const casesLeft = (c) => (c.boss ? CASES.filter((o) => !o.boss && !app.progress().solved[o.no]).length : 0);
  const lastClue = () => cur.c.clues.length - 1;

  function renderList() {
    const box = $('folders');
    box.textContent = '';
    CASES.forEach((c, i) => {
      const solved = app.progress().solved[c.no];
      const left = casesLeft(c);
      const b = document.createElement('button');
      b.className = 'folder' + (solved ? ' solved' : '') + (c.boss ? ' boss' : '') + (left ? ' locked' : '');
      b.style.setProperty('--d', `${i * 70}ms`);
      b.innerHTML = '<span class="tab"></span><span class="no"></span><span class="name"></span><span class="who"></span><span class="stamp">SOLVED</span><span class="stars"></span>';
      b.querySelector('.no').textContent = c.boss ? `BOSS LEVEL · ${town(c).toUpperCase()} ${c.no}` : `CASE FILE ${c.no}`;
      b.querySelector('.name').textContent = c.name;
      b.querySelector('.who').textContent = left ? `🔒 Solve ${left} more case${left === 1 ? '' : 's'} to unlock` : c.suspects.map((s) => s.name).join(' · ');
      if (left) b.setAttribute('aria-disabled', 'true');
      if (c.boss && c.guest && GUESTS[c.guest]) { const im = document.createElement('img'); im.className = 'guestart'; im.alt = ''; im.src = `assets/art/${GUESTS[c.guest].art}.png`; b.appendChild(im); }
      if (solved) b.querySelector('.stars').textContent = '★'.repeat(solved.stars || 1) + '☆'.repeat(3 - (solved.stars || 1));
      b.addEventListener('mouseenter', () => Stage.sfx('hover', 0.4));
      b.addEventListener('click', () => {
        if (left) { Stage.sfx('wrong'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); return; }
        Stage.sfx('click'); start(c);
      });
      box.appendChild(b);
    });
  }

  function openList(greet = true) {
    run++;
    Stage.setGuest(null);
    app.show('caselist', 'casefile', 'bg_casefile');
    renderList();
    if (greet) Stage.say(LINES.cfPick);
  }

  function suspectCard(s) {
    const d = document.createElement('button');
    d.className = 'suspect';
    d.dataset.id = s.id;
    d.innerHTML = '<div class="mug"><img alt=""><span class="initial"></span></div><div class="sname"></div><div class="sbio"></div><span class="verdict"></span>';
    const img = d.querySelector('img');
    img.src = `assets/art/${s.art}.png`;
    img.onerror = () => { img.remove(); d.classList.add('noart'); };
    d.querySelector('.initial').textContent = s.name[0];
    d.querySelector('.sname').textContent = s.name;
    d.querySelector('.sbio').textContent = s.bio;
    d.addEventListener('mouseenter', () => { if (cur && cur.step >= lastClue() && !cur.solved) Stage.sfx('hover', 0.4); });
    d.addEventListener('click', () => pickSuspect(s.id));
    return d;
  }

  async function start(c) {
    if (casesLeft(c)) return openList(false);
    const my = ++run;
    cur = { c, step: -1, wrong: 0, picked: null, solved: false, struck: new Set() };
    app.show('case', 'casefile', 'bg_casefile');
    $('caseNo').textContent = `${c.boss ? 'BOSS LEVEL · ' : ''}${town(c).toUpperCase()} CASE FILE ${c.no}`;
    document.getElementById('case').classList.toggle('boss', !!c.boss);
    const g = c.guest && GUESTS[c.guest], gb = $('caseGuest');
    gb.classList.toggle('hidden', !g);
    if (g) { gb.querySelector('img').src = `assets/art/${g.art}.png`; gb.querySelector('.gname').textContent = g.name; gb.querySelector('.gtitle').textContent = g.title || ''; }
    $('caseName').textContent = c.name;
    document.title = caseTitle(c);
    const lineup = $('lineup'); lineup.textContent = '';
    c.suspects.forEach((s, i) => { const d = suspectCard(s); d.style.setProperty('--d', `${200 + i * 120}ms`); lineup.appendChild(d); });
    const ol = $('clues'); ol.textContent = '';
    for (const cl of c.clues) {
      const li = document.createElement('li');
      li.className = 'clue locked';
      li.innerHTML = '<span class="cwho"></span><span class="ctext">? ? ?</span>';
      li.querySelector('.cwho').textContent = window.GADGET_PACK.CAST[cl.who].name;
      li.style.setProperty('--who', window.GADGET_PACK.CAST[cl.who].color);
      li.addEventListener('click', () => { if (!li.classList.contains('locked')) Stage.say(cl); });
      ol.appendChild(li);
    }
    $('btnNextClue').classList.remove('hidden'); $('btnNextClue').disabled = false;
    $('btnAccuse').classList.remove('hidden'); $('btnAccuse').disabled = true;
    $('btnNextCase').classList.add('hidden'); $('btnCaseList').classList.add('hidden');
    Stage.sfx('whoosh');
    Stage.setGuest(c.guest || null); // the visiting inspector stands with the Pack
    if (c.brief) { await Stage.say(c.brief); if (my !== run) return; }
    await sayLit(c.intro);
    if (my !== run) return;
    // boss level: each suspect gets a word in first
    for (const s of c.suspects) {
      if (!s.say) continue;
      await sayLit(s.say); // the suspect steps into the guest spot while they talk
      if (my !== run) return;
    }
    Stage.setGuest(c.guest || null);
    nextClueManual(my);
  }

  // A guest's line lights up whoever is talking: the visiting inspector's badge or a suspect's card.
  async function sayLit(line, opts) {
    const el = line.who === (cur && cur.c.guest) ? $('caseGuest') : [...$('lineup').children].find((d) => d.dataset.id === line.who);
    try { await Stage.say(line, { ...opts, onStart: () => el && el.classList.add('speaking') }); } finally { if (el) el.classList.remove('speaking'); }
  }

  // Clicking "Next clue" skips the line that's playing and moves on.
  function skipToNext() {
    if (!cur || cur.step >= lastClue()) return;
    Stage.hush();
    Stage.setGuest(cur.c.guest || null);
    run++;
    const my = run;
    nextClueManual(my);
  }
  async function nextClueManual(my) {
    cur.step++;
    const cl = cur.c.clues[cur.step];
    const li = $('clues').children[cur.step];
    li.classList.remove('locked'); li.classList.add('new');
    li.querySelector('.ctext').textContent = cl.short;
    Stage.sfx('clue');
    // reveal any earlier clue cards that were skipped past
    for (let i = 0; i < cur.step; i++) {
      const e = $('clues').children[i];
      if (e.classList.contains('locked')) { e.classList.remove('locked'); e.querySelector('.ctext').textContent = cur.c.clues[i].short; }
    }
    await Stage.say(cl);
    if (my !== run) return;
    li.classList.remove('new');
    if (cur.step < lastClue()) return nextClueManual(my);
    $('btnNextClue').classList.add('hidden');
    document.getElementById('lineup').classList.add('choosing');
    Stage.say(LINES.cfAccuse);
  }

  function pickSuspect(id) {
    if (!cur || cur.solved || cur.step < lastClue() || cur.struck.has(id)) return;
    cur.picked = id;
    Stage.sfx('click');
    for (const d of $('lineup').children) d.classList.toggle('picked', d.dataset.id === id);
    $('btnAccuse').disabled = false;
  }

  async function accuse() {
    if (!cur || !cur.picked || cur.solved) return;
    const my = run;
    const card = [...$('lineup').children].find((d) => d.dataset.id === cur.picked);
    $('btnAccuse').disabled = true;
    if (cur.picked !== cur.c.culprit) {
      cur.wrong++;
      cur.struck.add(cur.picked);
      card.classList.remove('picked'); card.classList.add('cleared');
      card.querySelector('.verdict').textContent = 'ALIBI';
      cur.picked = null;
      Stage.sfx('wrong');
      document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 400);
      await Stage.say(Stage.pick(LINES.cfWrong), { anim: 'shake' });
      return;
    }
    cur.solved = true;
    document.getElementById('lineup').classList.remove('choosing');
    card.classList.add('culprit');
    card.querySelector('.verdict').textContent = 'CULPRIT';
    Stage.sfx('stamp');
    app.confetti();
    const stars = Math.max(1, 3 - cur.wrong);
    const all = app.progress().solved;
    const prev = all[cur.c.no];
    app.save({ solved: { [cur.c.no]: { stars: Math.max(stars, (prev && prev.stars) || 0), at: Date.now() } } });
    Stage.cheer(['jinxie', 'hexie', 'gideon', 'neuro', 'bates']);
    await Stage.say(cur.c.solved, { anim: 'cheer' });
    if (my !== run) return;
    if (cur.c.thanks) { await sayLit(cur.c.thanks, { hold: 400 }); if (my !== run) return; }
    await Stage.say(Stage.pick(LINES.cfRight), { anim: 'cheer', hold: 400 });
    if (my !== run) return;
    const allDone = CASES.every((c) => app.progress().solved[c.no]);
    const idx = CASES.indexOf(cur.c);
    $('btnCaseList').classList.remove('hidden');
    if (idx < CASES.length - 1 && !casesLeft(CASES[idx + 1])) $('btnNextCase').classList.remove('hidden');
    $('btnAccuse').classList.add('hidden');
    if (allDone && !prev) { Stage.sfx('victory'); await Stage.say(LINES.cfAll); } else await Stage.say(LINES.cfClose);
  }

  window.CaseFile = {
    init(a) {
      app = a;
      $('btnNextClue').addEventListener('click', () => { Stage.sfx('click'); skipToNext(); });
      $('btnAccuse').addEventListener('click', () => accuse());
      $('btnCaseList').addEventListener('click', () => { Stage.sfx('click'); openList(false); });
      $('btnNextCase').addEventListener('click', () => {
        Stage.sfx('click');
        const i = CASES.indexOf(cur.c);
        if (i < CASES.length - 1) start(CASES[i + 1]);
      });
    },
    open: openList,
    leave() { run++; Stage.hush(); Stage.setGuest(null); },
    progressText() {
      const n = CASES.filter((c) => app.progress().solved[c.no]).length;
      return `${n} of ${CASES.length} cases closed`;
    },
    caseTitle, _casesLeft: casesLeft,
  };
})();
