// Start-up splash: a short music intro, then Jinxie: "The Gadget Pack has got your back!" and his giggle.
// Click, Esc, Space or Enter skips it. Voice set to Never speak, or quiet hours: the card shows for a moment with no sound.
// Voice set to Only for critical events: the music plays and the tagline is shown, but Jinxie doesn't say it.
(() => {
  const TAGLINE = 'The Gadget Pack Has Got Your Back!';
  const LINE_AT = 4.5;       // the intro lands its last big hit at about 4.3 s; Jinxie jumps in while it rings out
  const GIGGLE_AT = 2.4;     // seconds into his clip where the giggle starts (from the recording's word timings)
  const say = document.getElementById('say');
  const tag = document.getElementById('tag');
  const fill = document.getElementById('fill');
  const art = document.getElementById('art');
  let finished = false;
  const started = performance.now();
  let silentTotal = 0;

  function finish() {
    if (finished) return;
    finished = true;
    fill.style.width = '100%';
    document.body.classList.add('bye');
    for (const a of [music, line]) { try { a.pause(); } catch {} }
    setTimeout(() => window.splash.done(), 450);
  }
  // type the tagline out, about as fast as Jinxie says it
  function typeTagline(ms) {
    let i = 0;
    const step = Math.max(20, ms / TAGLINE.length);
    const t = setInterval(() => { say.textContent = TAGLINE.slice(0, ++i); if (i >= TAGLINE.length) clearInterval(t); }, step);
  }
  function hit() { art.classList.remove('hit'); void art.offsetWidth; art.classList.add('hit'); }

  const music = new Audio('intro.mp3');
  const line = new Audio('../voice/splash_jinxie.mp3');
  let lineStarted = false;
  let voice = true;
  function startLine() {
    if (lineStarted || finished) return;
    lineStarted = true;
    hit();
    typeTagline(2100);
    if (!voice) { setTimeout(finish, 2600); return; }
    setTimeout(() => tag.classList.add('giggle'), GIGGLE_AT * 1000);
    line.onended = () => setTimeout(finish, 500);
    line.onerror = () => setTimeout(finish, 2600);
    line.play().catch(() => setTimeout(finish, 2600));
  }

  // progress bar follows the intro's real length
  setInterval(() => {
    const total = silentTotal || LINE_AT + (line.duration || 3.4) + 0.5;
    fill.style.width = Math.min(100, ((performance.now() - started) / 1000 / total) * 100) + '%';
  }, 120);

  window.splash.config().then((cfg) => {
    voice = cfg.voice !== false;
    if (!voice) silentTotal = LINE_AT + 2.6;
    if (cfg.silent) { // Never speak or quiet hours: no sound, just the card
      silentTotal = 3.2;
      setTimeout(() => { hit(); typeTagline(1200); }, 400);
      setTimeout(() => tag.classList.add('giggle'), 1800);
      setTimeout(finish, 3200);
      return;
    }
    music.volume = 0.8; // a touch under Jinxie, who plays at full volume like his other clips
    music.ontimeupdate = () => { if (music.currentTime >= LINE_AT) startLine(); };
    music.onended = startLine;
    music.onerror = startLine;
    music.play().catch(startLine);
    setTimeout(hit, 1600);
    setTimeout(hit, 4300); // on the intro's big final hit
  });

  // never hang around: the Pack starts even if something about the audio goes wrong
  setTimeout(finish, 20000);
  window.addEventListener('mousedown', finish);
  window.addEventListener('keydown', (e) => { if (['Escape', ' ', 'Enter'].includes(e.key)) finish(); });
})();
