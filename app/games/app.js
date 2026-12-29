// The game window: game room, top bar (sound switches, held-notifications badge, window buttons),
// and switching between Robotown Case File, Delta Hack, Hexie's Door Check and Jinxie's Tune-Up.
/* global Stage, CaseFile, DeltaHack, DoorCheck, TuneUp, GAME_DATA */
(function () {
  const api = window.packGames || { state: async () => ({ settings: {}, held: 0 }), save() {}, window() {}, onHeld() {}, onGoto() {} };
  const $ = (id) => document.getElementById(id);
  const { LINES } = window.GAME_DATA;
  let progress = { solved: {}, hackLevel: 1, hackBest: {}, eyejacks: 0, eyejackSeen: false, doorBest: null, doorPlays: 0,
    tuneBest: null, tunePlays: 0, tuneLast: 0, tuneWeeks: 0 };
  let view = null;

  // ---------- screens ----------
  function show(id, track, bg) {
    if (view === 'hack' && id !== 'hack') DeltaHack.leave();
    if (view === 'case' && id !== 'case') CaseFile.leave();
    if (view === 'door' && id !== 'door') DoorCheck.leave();
    if (view === 'tune' && id !== 'tune') TuneUp.leave();
    view = id;
    for (const s of document.querySelectorAll('.view')) s.classList.toggle('on', s.id === id);
    $('bg').style.backgroundImage = `url("assets/art/${bg}.jpg")`;
    $('bg').className = bg;
    Stage.setMusic(track);
    if (id === 'hub') document.title = 'Play with the Pack';
    if (id === 'hack') document.title = 'Delta Hack';
    if (id === 'caselist') document.title = 'Robotown Case Files';
    if (id === 'door') document.title = 'Hexie\'s Door Check';
    if (id === 'tune') document.title = 'Jinxie\'s Tune-Up';
    $('title').textContent = id === 'hack' ? 'Delta Hack' : id === 'hub' ? 'Play with the Pack' : id === 'door' ? 'Hexie\'s Door Check' : id === 'tune' ? 'Jinxie\'s Tune-Up' : 'Robotown Case File';
  }
  function openHub(greet) {
    CaseFile.leave();
    show('hub', 'hub', 'bg_hub');
    $('caseProgress').textContent = CaseFile.progressText();
    $('hackProgress').textContent = DeltaHack.progressText();
    $('doorProgress').textContent = DoorCheck.progressText();
    $('tuneProgress').textContent = TuneUp.progressText();
    if (greet) greetHub();
  }
  async function greetHub() {
    await Stage.say(LINES.hubHello[0], { hold: 300 });
    if (view !== 'hub') return;
    await Stage.say(LINES.hubPaused, { hold: 300 });
    // then the rest of the gang says hi in turn (Neuro, Hexie, Gideon), stopping if a game is picked
    for (const line of LINES.hubHello.slice(1)) {
      if (view !== 'hub') return;
      await Stage.say(line, { hold: 300 });
    }
  }
  function go(which, greet = true) {
    Stage.resume();
    if (which === 'casefile') CaseFile.open(greet);
    else if (which === 'deltahack') DeltaHack.open(greet);
    else if (which === 'doorcheck') DoorCheck.open(greet);
    else if (which === 'tuneup') TuneUp.open(greet);
    else openHub(greet);
  }

  // ---------- confetti ----------
  function confetti() {
    const fx = $('fx');
    const cols = ['#ff4fd8', '#3cf0ff', '#7dff3c', '#b07cff', '#ff8ae6', '#fff27a'];
    for (let i = 0; i < 70; i++) {
      const p = document.createElement('i');
      p.style.left = `${Math.random() * 100}%`;
      p.style.background = cols[i % cols.length];
      p.style.setProperty('--dx', `${(Math.random() - 0.5) * 220}px`);
      p.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
      p.style.animationDelay = `${Math.random() * 0.4}s`;
      p.style.animationDuration = `${1.6 + Math.random() * 1.2}s`;
      fx.appendChild(p);
      setTimeout(() => p.remove(), 3400);
    }
  }

  // ---------- top bar ----------
  function paintToggles() {
    for (const [id, key] of [['btnMusic', 'music'], ['btnVoices', 'voices'], ['btnSfx', 'sfx']]) $(id).classList.toggle('off', !Stage.prefs[key]);
    $('volume').value = String(Stage.prefs.volume);
    $('btnVoices').title = Stage.prefs.muted ? 'Voices are off in the tray menu (Voice: Never speak)' : 'The Pack\'s voices';
  }
  function toggle(key) {
    Stage.setPrefs({ [key]: !Stage.prefs[key] });
    api.save({ [key]: Stage.prefs[key] });
    paintToggles();
    Stage.sfx('click');
  }
  function paintHeld(n) {
    $('heldText').textContent = n ? `${n} notification${n === 1 ? '' : 's'} waiting` : 'Notifications paused';
    $('held').classList.toggle('some', n > 0);
    if (n) { $('held').classList.remove('ping'); void $('held').offsetWidth; $('held').classList.add('ping'); }
  }
  async function quit() {
    Stage.sfx('whoosh');
    document.body.classList.add('closing');
    await Stage.say(Stage.pick(LINES.hubBye), { hold: 200 });
    api.window('close');
  }

  // ---------- start ----------
  async function boot() {
    const st = await api.state();
    const s = st.settings || {};
    progress = { solved: s.solved || {}, hackLevel: s.hackLevel || 1, hackBest: s.hackBest || {},
      eyejacks: Number.isInteger(s.eyejacks) ? s.eyejacks : 0, eyejackSeen: !!s.eyejackSeen,
      doorBest: s.doorBest && typeof s.doorBest === 'object' ? s.doorBest : null, doorPlays: Number.isInteger(s.doorPlays) ? s.doorPlays : 0,
      tuneBest: s.tuneBest && typeof s.tuneBest === 'object' ? s.tuneBest : null, tunePlays: Number.isInteger(s.tunePlays) ? s.tunePlays : 0,
      tuneLast: Number.isFinite(s.tuneLast) ? s.tuneLast : 0, tuneWeeks: Number.isInteger(s.tuneWeeks) ? s.tuneWeeks : 0 };
    Stage.setPrefs({ music: s.music !== false, voices: s.voices !== false, sfx: s.sfx !== false,
      volume: typeof s.volume === 'number' ? s.volume : 0.8, muted: !!s.muted });
    paintToggles();
    paintHeld(st.held || 0);
    Stage.resize();
    const appApi = {
      progress: () => progress,
      save(patch) {
        if (patch.solved) progress.solved = { ...progress.solved, ...patch.solved };
        if (patch.hackBest) progress.hackBest = { ...progress.hackBest, ...patch.hackBest };
        if (patch.hackLevel) progress.hackLevel = patch.hackLevel;
        if (Number.isInteger(patch.eyejacks)) progress.eyejacks = Math.max(0, patch.eyejacks);
        if (typeof patch.eyejackSeen === 'boolean') progress.eyejackSeen = patch.eyejackSeen;
        if (patch.doorBest && typeof patch.doorBest === 'object') progress.doorBest = patch.doorBest;
        if (Number.isInteger(patch.doorPlays)) progress.doorPlays = patch.doorPlays;
        if (patch.tuneBest && typeof patch.tuneBest === 'object') progress.tuneBest = patch.tuneBest;
        for (const k of ['tunePlays', 'tuneLast', 'tuneWeeks']) if (Number.isFinite(patch[k])) progress[k] = patch[k];
        api.save(patch);
      },
      show, confetti,
    };
    CaseFile.init(appApi);
    DeltaHack.init(appApi);
    DoorCheck.init(appApi);
    TuneUp.init(appApi);
    $('btnMusic').addEventListener('click', () => toggle('music'));
    $('btnVoices').addEventListener('click', () => toggle('voices'));
    $('btnSfx').addEventListener('click', () => toggle('sfx'));
    $('volume').addEventListener('input', (e) => { Stage.setPrefs({ volume: Number(e.target.value) }); });
    $('volume').addEventListener('change', (e) => { api.save({ volume: Number(e.target.value) }); Stage.sfx('click'); });
    $('btnHome').addEventListener('click', () => { Stage.sfx('click'); openHub(false); });
    $('btnMin').addEventListener('click', () => api.window('minimize'));
    $('btnMax').addEventListener('click', () => api.window('maximize'));
    $('btnClose').addEventListener('click', quit);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && view !== 'hub') openHub(false); });
    for (const b of document.querySelectorAll('.gamecard')) {
      b.addEventListener('mouseenter', () => Stage.sfx('hover', 0.4));
      b.addEventListener('click', () => { Stage.sfx('click'); go(b.dataset.game); });
    }
    api.onHeld(paintHeld);
    api.onGoto((which) => go(which));
    const which = new URLSearchParams(location.search).get('game') || 'hub';
    if (which === 'hub') go('hub');
    else {
      // straight into a game from the tray: Bates still mentions she's holding notifications
      go(which, false);
      setTimeout(() => {
        Stage.say(LINES.hubPaused, { hold: 300 }).then(() => {
          if (which === 'casefile' && view === 'caselist') Stage.say(LINES.cfPick);
          if (which === 'deltahack' && view === 'hack') DeltaHack.greet();
          if (which === 'doorcheck' && view === 'door') DoorCheck.greet();
          if (which === 'tuneup' && view === 'tune') TuneUp.greet();
        });
      }, 200);
    }
  }
  boot();
})();
