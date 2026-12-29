// The game window's stage: the whole Gadget Pack along the bottom, talking in their own recorded
// voices, plus the music and sound effects. Only recorded clips are ever spoken; when a clip is
// missing the speaker plays their own chime and the words show in the speech box.
/* global GADGET_PACK, CAST_PORTRAITS, JINXIE_PORTRAITS */
(function () {
  const { CAST } = window.GADGET_PACK;
  const PORTRAITS = window.CAST_PORTRAITS || {};
  if (window.JINXIE_PORTRAITS) PORTRAITS.jinxie = window.JINXIE_PORTRAITS;
  const ORDER = ['neuro', 'jinxie', 'gideon', 'hexie', 'bates'];

  // ---------- sound ----------
  const prefs = { music: true, voices: true, sfx: true, volume: 0.8, muted: false };
  let audioCtx = null, analyser = null, ampBuf = null;
  try {
    audioCtx = new AudioContext();
    analyser = audioCtx.createAnalyser(); analyser.fftSize = 512;
    analyser.connect(audioCtx.destination);
    ampBuf = new Float32Array(analyser.fftSize);
  } catch {}
  function readAmp() {
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(ampBuf);
    let s = 0; for (const v of ampBuf) s += v * v;
    return Math.min(1, Math.sqrt(s / ampBuf.length) * 6);
  }

  const music = { el: null, track: null, duck: 1, fade: null };
  function musicVolume() { return prefs.music ? prefs.volume * 0.42 * music.duck : 0; }
  function setMusic(track) {
    if (music.track === track) return;
    const old = music.el;
    music.track = track;
    if (old) fadeOut(old);
    if (!track) { music.el = null; return; }
    const el = new Audio(`assets/music/${track}.mp3`);
    el.loop = true; el.volume = 0;
    el.addEventListener('error', () => {}); // track not on disk yet: stay quiet
    music.el = el;
    el.play().catch(() => {});
    fadeTo(el, musicVolume(), 900);
  }
  function fadeTo(el, target, ms) {
    const start = el.volume, t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      try { el.volume = Math.max(0, Math.min(1, start + (target - start) * k)); } catch {}
      if (k < 1) requestAnimationFrame(step);
    };
    step();
  }
  function fadeOut(el) { fadeTo(el, 0, 700); setTimeout(() => { try { el.pause(); } catch {} }, 750); }
  function refreshMusic() { if (music.el) fadeTo(music.el, musicVolume(), 250); }

  const sfxCache = {};
  function sfx(name, vol = 1) {
    if (!prefs.sfx || prefs.volume <= 0) return;
    let base = sfxCache[name];
    if (!base) { base = sfxCache[name] = new Audio(`assets/sfx/${name}.mp3`); base.addEventListener('error', () => { base.bad = true; }); }
    if (base.bad) return synthBlip(name);
    const a = base.cloneNode();
    a.volume = Math.min(1, prefs.volume * 0.7 * vol);
    a.play().catch(() => {});
  }
  // Until the sound files are on disk, a tiny synth blip stands in for the effect (not a voice).
  function synthBlip(name) {
    if (!audioCtx) return;
    const f = { click: 880, hover: 1400, rotate: 520, power: 1320, wrong: 160, clue: 990, stamp: 120 }[name] || 660;
    const t = audioCtx.currentTime + 0.01, o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = name === 'wrong' ? 'square' : 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * prefs.volume, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + 0.2);
  }

  // ---------- the gang ----------
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);

  const actors = {};
  for (const id of ORDER) {
    actors[id] = { id, def: CAST[id], portraits: {}, current: null, previous: null, fadeT: 1,
      mouthState: 0, mouthHold: 0, hop: 0, cheer: 0, shake: 0, focus: 0, x: 0 };
  }
  // Fade the hard cut at the bottom of each portrait so the busts melt into the stage.
  function fadeBottom(cx, w, h) {
    const img = cx.getImageData(0, 0, w, h), d = img.data;
    let y1 = -1;
    for (let y = h - 1; y >= 0 && y1 < 0; y--) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { y1 = y; break; }
    if (y1 < 0) return;
    for (let y = Math.max(0, y1 - 50); y <= y1; y++) {
      const k = (y1 - y) / 50, kk = k * k * (3 - 2 * k);
      for (let x = 0; x < w; x++) d[(y * w + x) * 4 + 3] *= kk;
    }
    cx.putImageData(img, 0, 0);
  }
  function loadActor(a) {
    const base = a.def.portraits, meta = PORTRAITS[a.id] || {};
    return Promise.all(Object.entries(meta).map(([name, m]) => new Promise((ok) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const cx = c.getContext('2d'); cx.drawImage(img, 0, 0); fadeBottom(cx, img.width, img.height);
        a.portraits[name] = { img: c, m, w: img.width, h: img.height };
        if (m.mouth && m.mouth.patch) {
          const pi = new Image(); pi.onload = () => { a.portraits[name].patch = pi; }; pi.src = base + m.mouth.patch;
        }
        ok();
      };
      img.onerror = () => ok();
      img.src = base + m.file;
    }))).then(() => { a.current = (a.def.idle || []).find((n) => a.portraits[n]) || Object.keys(a.portraits)[0]; });
  }
  ORDER.forEach((id) => loadActor(actors[id]));

  function setFace(a, name) {
    if (!name || !a.portraits[name] || name === a.current) return;
    a.previous = a.current; a.current = name; a.fadeT = 0;
  }
  function restFace(a) { setFace(a, (a.def.idle || [])[0]); }

  const talk = { actor: null, active: false, fakeUntil: 0 };
  function updateMouth(a, dt) {
    a.mouthHold -= dt;
    if (a.mouthHold > 0) return;
    let target = 0;
    if (talk.actor === a && talk.active) {
      if (talk.fakeUntil) target = Math.random() < 0.55 ? (Math.random() < 0.4 ? 2 : 1) : 0;
      else { const amp = readAmp(); target = amp > 0.42 ? 2 : amp > 0.13 ? 1 : 0; }
    }
    if (target !== a.mouthState) { a.mouthState = target; a.mouthHold = talk.fakeUntil ? 0.09 : 0.07; }
  }
  function mouthPath(c, Wm, Hh) {
    c.beginPath(); c.moveTo(-Wm / 2, 0);
    c.quadraticCurveTo(0, -Hh * 0.18, Wm / 2, 0);
    c.bezierCurveTo(Wm * 0.42, Hh * 1.05, -Wm * 0.42, Hh * 1.05, -Wm / 2, 0);
    c.closePath();
  }
  function drawMouth(c, a, p) {
    if (!p || !a.mouthState || !p.m.mouth || !p.patch) return;
    const mo = p.m.mouth;
    c.save();
    c.drawImage(p.patch, mo.px - p.w / 2, mo.py - p.h);
    const md = a.def.mouth || {}, mx = md.max || 22, k = md.scale || 1;
    const base = mo.open ? Math.max(10, Math.min(mx, mo.w * k)) : Math.max(12, Math.min(mx, mo.w * 0.85 * k));
    const Wm = a.mouthState === 2 ? base : base * 0.82;
    const Hh = a.mouthState === 2 ? Wm * 0.72 : Wm * 0.38;
    c.translate(mo.x - p.w / 2, mo.y - p.h - Hh * 0.3); c.rotate(mo.angle || 0);
    mouthPath(c, Wm, Hh); c.fillStyle = md.fill || '#4a1526'; c.fill();
    c.save(); c.clip(); c.fillStyle = md.tongue || '#e8708c';
    c.beginPath(); c.ellipse(0, Hh * 0.92, Wm * 0.3, Hh * 0.42, 0, 0, Math.PI * 2); c.fill();
    if (a.mouthState === 2) { c.fillStyle = 'rgba(255,246,248,0.92)'; c.fillRect(-Wm / 2, -Hh * 0.2, Wm, Hh * 0.2); }
    c.restore();
    c.lineWidth = 1.1; c.strokeStyle = md.line || '#2a0d16'; mouthPath(c, Wm, Hh); c.stroke();
    c.restore();
  }

  const sparks = [];
  function burst(id, n = 26, color) {
    const a = actors[id]; if (!a) return;
    const col = color || a.def.color;
    if (solo.id === id) {
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2, sp = 80 + Math.random() * 240;
        solo.sparks.push({ x: solo.w / 2, y: solo.h * 0.5, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 120, life: 1, col, r: 2 + Math.random() * 3 });
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 180;
      sparks.push({ x: a.x, y: H * 0.35, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 120, life: 1, col, r: 1.5 + Math.random() * 2.5 });
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = now / 1000;
    ctx.clearRect(0, 0, W, H);
    // floor glow
    const g = ctx.createLinearGradient(0, H * 0.55, 0, H);
    g.addColorStop(0, 'rgba(255,79,216,0)'); g.addColorStop(1, 'rgba(255,79,216,0.16)');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.55, W, H);
    const row = lineup();
    const slot = W / row.length;
    // draw the speaker last so they stand in front
    const list = row.map((a, i) => ({ a, i })).sort((p, q) => (p.a === talk.actor) - (q.a === talk.actor));
    for (const { a, i } of list) drawActor(a, i, slot, t, dt);
    drawSparks(ctx, sparks, dt);
    if (solo.id) drawSolo(t, dt);
    requestAnimationFrame(frame);
  }
  function drawSparks(c, list, dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      s.life -= dt * 1.2; if (s.life <= 0) { list.splice(i, 1); continue; }
      s.vy += 260 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      c.globalAlpha = Math.max(0, s.life); c.fillStyle = s.col;
      c.beginPath(); c.arc(s.x, s.y, s.r, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
  }

  // One Pack member can leave the row and sit up close on a canvas of their own (Jinxie on the
  // maintenance stool). `loopy` 0-1 makes them glitch: twitches, torn scan lines, colour ghosts.
  // `under` / `over` draw behind and in front of them, in the portrait's own pixels.
  const solo = { id: null, canvas: null, ctx: null, buf: null, w: 0, h: 0, sparks: [], loopy: 0, tear: 0, under: null, over: null };
  function setSolo(id, el, opts = {}) {
    solo.id = id && actors[id] && el ? id : null;
    solo.canvas = el || null;
    solo.ctx = el ? el.getContext('2d') : null;
    solo.sparks = []; solo.loopy = 0; solo.tear = 0;
    solo.under = opts.under || null; solo.over = opts.over || null;
    sayBox.className = 'hidden';
  }
  function drawSolo(t, dt) {
    const a = actors[solo.id], el = solo.canvas, w = el.clientWidth, h = el.clientHeight, p = a.portraits[a.current];
    if (!w || !h || !p) return;
    if (el.width !== Math.round(w * DPR) || el.height !== Math.round(h * DPR)) { el.width = Math.round(w * DPR); el.height = Math.round(h * DPR); }
    if (!solo.buf) solo.buf = document.createElement('canvas');
    const buf = solo.buf;
    if (buf.width !== el.width || buf.height !== el.height) { buf.width = el.width; buf.height = el.height; }
    solo.w = w; solo.h = h;
    a.fadeT = Math.min(1, a.fadeT + dt * 6);
    updateMouth(a, dt);
    a.hop = Math.max(0, a.hop - dt); a.cheer = Math.max(0, a.cheer - dt); a.shake = Math.max(0, a.shake - dt);
    const s = Math.min(h / 330, w / 250);
    const x = w / 2 + (a.shake ? Math.sin(a.shake * 60) * 6 : 0);
    let y = h + 4 + Math.sin(t * 1.8) * 3;
    y -= Math.abs(Math.sin(a.hop * 10)) * 12 * Math.min(1, a.hop * 2);
    y -= Math.abs(Math.sin(a.cheer * 9)) * 20 * Math.min(1, a.cheer);
    a.x = el.getBoundingClientRect().left + w / 2;
    const b = buf.getContext('2d');
    b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, buf.width, buf.height);
    b.setTransform(DPR, 0, 0, DPR, 0, 0);
    b.save();
    b.translate(x, y); b.rotate(Math.sin(t * 0.7) * 0.015 + Math.sin(a.cheer * 14) * 0.04 * Math.min(1, a.cheer)); b.scale(s, s);
    if (solo.under) solo.under(b, p, t);
    const prev = a.previous && a.portraits[a.previous];
    if (prev && a.fadeT < 1) { b.globalAlpha = 1 - a.fadeT; b.drawImage(prev.img, -prev.w / 2, -prev.h); }
    b.globalAlpha = prev ? a.fadeT : 1;
    b.drawImage(p.img, -p.w / 2, -p.h);
    b.globalAlpha = 1;
    drawMouth(b, a, p);
    if (solo.over) solo.over(b, p, t);
    b.restore();
    // onto the screen, torn up a little when he's loopy
    const c = solo.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, el.width, el.height);
    solo.tear = Math.max(0, solo.tear - dt);
    if (!solo.tear && Math.random() < solo.loopy * 0.02) { solo.tear = 0.08 + Math.random() * 0.22; if (Math.random() < 0.5) a.shake = Math.max(a.shake, 0.15); }
    if (solo.tear) {
      const off = (4 + solo.loopy * 14) * DPR;
      c.globalAlpha = 0.35; c.drawImage(buf, off, 0); c.drawImage(buf, -off, 0); c.globalAlpha = 1;
      for (let yy = 0; yy < buf.height;) {
        const hh = Math.max(4, Math.round(Math.random() * 38 * DPR)), dx = Math.random() < 0.35 ? (Math.random() - 0.5) * off * 3 : 0;
        const n = Math.min(hh, buf.height - yy);
        c.drawImage(buf, 0, yy, buf.width, n, dx, yy, buf.width, n);
        yy += hh;
      }
    } else c.drawImage(buf, 0, 0);
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSparks(c, solo.sparks, dt);
  }
  function drawActor(a, i, slot, t, dt) {
    const p = a.portraits[a.current];
    if (!p) return;
    a.fadeT = Math.min(1, a.fadeT + dt * 6);
    updateMouth(a, dt);
    const speaking = talk.actor === a;
    a.focus += ((speaking ? 1 : 0) - a.focus) * Math.min(1, dt * 6);
    a.hop = Math.max(0, a.hop - dt);
    a.cheer = Math.max(0, a.cheer - dt);
    a.shake = Math.max(0, a.shake - dt);
    a.x = slot * (i + 0.5);
    const base = Math.min((H - 8) / 300, slot / 300) * (a.def.heightScale || 1) * 0.92;
    const s = base * (1 + a.focus * 0.12);
    const ph = i * 1.7;
    let y = H + 6 + Math.sin(t * 1.8 + ph) * (a.def.hologram ? 5 : 3);
    y -= Math.abs(Math.sin(a.hop * 10)) * 22 * Math.min(1, a.hop * 2);
    y -= Math.abs(Math.sin(a.cheer * 9)) * 26 * Math.min(1, a.cheer);
    const x = a.x + (a.shake ? Math.sin(a.shake * 60) * 5 : 0);
    const tilt = Math.sin(t * 0.7 + ph) * 0.015 + Math.sin(a.cheer * 14) * 0.05 * Math.min(1, a.cheer);
    ctx.save();
    ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(s, s);
    if (a.guest) a.enter = Math.min(1, a.enter + dt * 3);
    let alpha = (0.72 + a.focus * 0.28) * (a.guest ? a.enter : 1);
    if (a.def.hologram) alpha *= 0.88 * (Math.random() < 0.025 ? 0.6 : 1);
    if (speaking) { ctx.shadowColor = a.def.color; ctx.shadowBlur = 26; }
    const prev = a.previous && a.portraits[a.previous];
    if (prev && a.fadeT < 1) { ctx.globalAlpha = alpha * (1 - a.fadeT); ctx.drawImage(prev.img, -prev.w / 2, -prev.h); }
    ctx.globalAlpha = alpha * (prev ? a.fadeT : 1);
    ctx.drawImage(p.img, -p.w / 2, -p.h);
    ctx.shadowBlur = 0;
    drawMouth(ctx, a, p);
    if (a.def.hologram) { // scan lines
      ctx.globalAlpha = 0.08; ctx.fillStyle = '#ffffff';
      for (let yy = -p.h; yy < 0; yy += 4) ctx.fillRect(-p.w / 2, yy + ((t * 30) % 4), p.w, 1);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // name tag
    ctx.font = '600 12px Bahnschrift, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = speaking ? a.def.color : 'rgba(255,255,255,0.45)';
    ctx.fillText(a.def.name.toUpperCase(), a.x, H - 6);
  }
  requestAnimationFrame(frame);

  // ---------- speaking ----------
  const sayBox = document.getElementById('say');
  const sayWho = document.getElementById('sayWho');
  const sayText = document.getElementById('sayText');
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let current = null; // { audio, resolve }
  let sayId = 0;

  function showSay(a, text) {
    sayWho.textContent = a.def.name;
    sayWho.style.color = a.def.color;
    sayBox.style.setProperty('--who', a.def.color);
    sayText.textContent = text || '';
    sayBox.className = '';
    if (a.id === solo.id) { // up close: the box sits under them, and the tail points up
      const r = solo.canvas.getBoundingClientRect(), w = Math.min(r.width + 24, W - 24);
      a.x = r.left + r.width / 2;
      const left = Math.max(12, a.x - w / 2);
      sayBox.className = 'solo';
      sayBox.style.left = left + 'px'; sayBox.style.width = w + 'px';
      sayBox.style.setProperty('--tail', Math.round(a.x - left - 10) + 'px');
      return;
    }
    const w = Math.min(560, W - 24);
    const left = Math.min(Math.max(a.x - w / 2, 12), W - w - 12);
    sayBox.style.left = left + 'px'; sayBox.style.width = w + 'px';
    sayBox.style.setProperty('--tail', Math.round(Math.min(Math.max(a.x - left - 10, 24), w - 40)) + 'px');
  }
  function hideSay(id) { if (id === sayId) sayBox.className = 'hidden'; }

  // A short musical note (calibration buttons, the core's beat). Not a voice.
  function tone(freq, len = 0.3, gain = 0.12, wave = 'triangle') {
    if (!audioCtx || !prefs.sfx || prefs.volume <= 0) return;
    try {
      audioCtx.resume();
      const t = audioCtx.currentTime + 0.01, o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = wave; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain * prefs.volume, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + len + 0.05);
    } catch {}
  }
  function chime(a) {
    const c = a.def.chime;
    if (!audioCtx || !c || !prefs.sfx) return wait(300);
    try {
      audioCtx.resume();
      const t0 = audioCtx.currentTime + 0.02;
      c.notes.forEach((f, i) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = c.wave || 'sine'; o.frequency.value = f;
        const tt = t0 + i * c.step;
        g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime((c.gain || 0.12) * prefs.volume, tt + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + c.len);
        o.connect(g); g.connect(audioCtx.destination); o.start(tt); o.stop(tt + c.len + 0.05);
      });
    } catch {}
    return wait(Math.round((c.notes.length - 1) * c.step * 1000 + c.len * 1000));
  }
  function playClip(a, clip) {
    return new Promise((resolve) => {
      const audio = new Audio(`../voice/${clip}.mp3`);
      let done = false;
      const finish = (ok) => { if (done) return; done = true; if (current && current.audio === audio) current = null; resolve(ok); };
      current = { audio, finish };
      audio.volume = Math.min(1, prefs.volume * 1.0);
      audio.addEventListener('error', () => finish(false));
      audio.addEventListener('ended', () => finish(true));
      audio.addEventListener('canplaythrough', () => {
        try { if (audioCtx) audioCtx.createMediaElementSource(audio).connect(analyser); } catch {}
        if (audioCtx) audioCtx.resume();
        talk.actor = a; talk.active = true; talk.fakeUntil = 0;
        audio.play().catch(() => finish(false));
      }, { once: true });
      setTimeout(() => finish(true), 20000);
    });
  }
  // Stop whoever is talking right now (e.g. you skipped ahead).
  function hush() {
    if (current) { try { current.audio.pause(); } catch {} current.finish(true); }
    talk.active = false; talk.actor = null;
  }

  // Case guests (Inspector Jack, the suspects): they step onto the stage at the right-hand end,
  // as a bust cut from their case portrait, so their speech balloons point at them.
  const guests = {};
  let stageGuest = null;
  function guestActor(id) {
    const g = ((window.GAME_DATA || {}).GUESTS || {})[id];
    if (!g) return null;
    if (!guests[id]) {
      const a = guests[id] = { id, guest: true, def: { name: g.name, color: g.color, heightScale: 1 }, portraits: {}, current: null, previous: null,
        fadeT: 1, enter: 0, mouthState: 0, mouthHold: 0, hop: 0, cheer: 0, shake: 0, focus: 0, x: 0 };
      if (g.art) {
        const img = new Image();
        img.onload = () => {
          // head and shoulders: the top of the waist-up portrait, about as tall as it is wide
          const ch = Math.min(img.height, Math.round(img.width * 1.02));
          const c = document.createElement('canvas'); c.width = img.width; c.height = ch;
          const cx = c.getContext('2d'); cx.drawImage(img, 0, 0, img.width, ch, 0, 0, img.width, ch);
          try { fadeBottom(cx, img.width, ch); } catch {}
          a.portraits.bust = { img: c, m: {}, w: img.width, h: ch };
          a.current = 'bust';
          a.def.heightScale = (g.stageScale || 1) * 330 / ch;
        };
        img.src = `assets/art/${g.art}.png`;
      }
    }
    return guests[id];
  }
  // Who stands in the guest spot (null = just the Pack).
  function setGuest(id) {
    const a = id ? guestActor(id) : null;
    if ((a && a.id) === stageGuest) return;
    stageGuest = a ? a.id : null;
    if (a) a.enter = 0;
  }
  function lineup() {
    const row = ORDER.filter((id) => id !== solo.id).map((id) => actors[id]);
    return stageGuest ? [...row, guests[stageGuest]] : row;
  }

  // One line: face, gesture, speech box, their recorded voice (or their chime), then a short hold.
  async function say(line, opts = {}) {
    if (!line) return;
    let a = actors[line.who];
    if (!a && guestActor(line.who)) {
      setGuest(line.who);
      a = guests[line.who];
      const row = lineup(); a.x = (W / row.length) * (row.length - 0.5);
    }
    if (!a) a = actors.jinxie;
    if (opts.onStart) opts.onStart();
    const id = ++sayId;
    hush();
    setFace(a, line.face);
    if (opts.anim === 'cheer' && !a.guest) { a.cheer = 1.6; burst(a.id, 40); } else a.hop = 0.5;
    if (opts.anim === 'shake') a.shake = 0.5;
    showSay(a, line.text);
    talk.actor = a;
    music.duck = 0.45; refreshMusic();
    const start = performance.now();
    let played = false;
    if (prefs.voices && !prefs.muted && line.clip) played = await playClip(a, line.clip);
    if (id !== sayId) return; // someone else started talking
    if (!played) {
      // no recording (or voices off): mouth moves with the words, plus their chime when voices are on
      talk.active = true; talk.fakeUntil = 1;
      const dur = Math.min(5200, 500 + (line.text || '').length * 45);
      if (prefs.voices && !prefs.muted && line.clip) chime(a);
      await wait(dur);
      if (id !== sayId) return;
    }
    talk.active = false; talk.fakeUntil = 0;
    music.duck = 1; refreshMusic();
    const hold = Math.max(900, 1600 + (line.text || '').length * 18 - (performance.now() - start));
    await wait(opts.hold ?? hold);
    if (id !== sayId) return;
    talk.actor = null;
    hideSay(id);
    setTimeout(() => restFace(a), 1200);
  }
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  window.Stage = {
    resize, say, hush, sfx, tone, burst, pick, setMusic, setGuest, setSolo,
    loopy(v) { solo.loopy = Math.max(0, Math.min(1, v)); },
    glitch(sec = 0.5) { solo.tear = Math.max(solo.tear, sec); if (solo.id) actors[solo.id].shake = Math.max(actors[solo.id].shake, sec); },
    prefs, setPrefs(p) { Object.assign(prefs, p); refreshMusic(); if (!prefs.music && music.el) music.el.volume = 0; },
    cheer(ids) { for (const id of ids) { const a = actors[id]; if (a) { a.cheer = 1.4 + Math.random() * 0.4; burst(id, 18); } } },
    face(id, name) { const a = actors[id]; if (a) setFace(a, name); },
    resume() { if (audioCtx) audioCtx.resume(); },
  };
  setTimeout(resize, 0);
})();
