// Jinxie 2D renderer: animated portraits drawn on a canvas.
// Portraits live in ../portraits/ with portraits.json (top, hairTop, core per image).
// Animation: floating bob, breathing, ear sway (shear warp above the hair line),
// chest-core glow pulse, expression pops, talking bounce, sparkles, error glitch.

const api = window.jinxie || { onReact() {}, hover() {}, drag() {}, dragEnd() {} };
const BASE = window.JINXIE_PORTRAIT_BASE || '../portraits/';

const EXPRESSIONS = {
  hello: ['grin', 'wink_thumbsup'],
  question: ['thinking', 'surprised'],
  permission: ['oh', 'hologram'],
  done: ['wink_thumbsup', 'laughing', 'cheering'],
  idle: ['calm'],
  error: ['worried', 'sheepish'],
  toolError: ['determined', 'sheepish'],
  rateLimit: ['worried'],
  click: ['tongue', 'laughing', 'wink_thumbsup'],
  sleep: ['calm'],
  wake: ['grin', 'cheering'],
  lock: ['wink_thumbsup', 'smug'],
  unlock: ['laughing', 'grin'],
  onBattery: ['surprised', 'oh'],
  onAC: ['wink_thumbsup', 'grin'],
  batteryLow: ['worried', 'oh'],
  batteryCritical: ['worried'],
  offline: ['sheepish', 'worried'],
  online: ['cheering', 'laughing'],
  displayAdded: ['surprised', 'grin'],
  displayRemoved: ['sheepish'],
  notification: ['hologram', 'oh'],
  phishing: ['determined', 'worried'],
  marketing: ['smug', 'sly'],
};
const IDLE_ROTATION = ['calm', 'grin', 'sly', 'smug', 'calm', 'tongue'];
const MOOD_GLOW = { happy: [255, 70, 150], alert: [60, 240, 255], error: [255, 50, 50], sleepy: [150, 120, 255] };

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = canvas.clientWidth || window.innerWidth; H = canvas.clientHeight || window.innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
resize();

// ---------- assets ----------
const portraits = {};
let meta = {};
async function loadPortraits() {
  meta = window.JINXIE_PORTRAITS || await (await fetch(BASE + 'portraits.json')).json();
  await Promise.all(Object.entries(meta).map(([name, m]) => new Promise((ok) => {
    const img = new Image();
    img.onload = () => {
      // keep a copy of the pixels for hit testing
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const cx = c.getContext('2d'); cx.drawImage(img, 0, 0);
      portraits[name] = { img, m, alpha: cx.getImageData(0, 0, img.width, img.height).data, w: img.width, h: img.height };
      if (m.mouth && m.mouth.patch) {
        // skin patch that hides the drawn mouth while the animated one is shown
        const pi = new Image();
        pi.onload = () => { portraits[name].mouthPatch = pi; };
        pi.src = BASE + m.mouth.patch;
      }
      ok();
    };
    img.onerror = () => ok();
    img.src = BASE + m.file;
  })));
}

// ---------- state ----------
let current = 'grin', previous = null, fadeT = 1;
let mood = 'happy', anim = 'idle', animT = 0, glitch = 0, talkingAmp = 0;
let idleTimer = 0, idleIdx = 0;
const SCALE = () => Math.min((W - 20) / 320, (H - 150) / 320, 1.3);

function setExpression(name) {
  if (!portraits[name] || name === current) return;
  previous = current; current = name; fadeT = 0;
}
function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

// ---------- sparkles ----------
const sparks = [];
const SPARK_COLORS = { happy: ['#ff4fd8', '#3cf0ff', '#ffe94a'], alert: ['#3cf0ff', '#ffffff'], error: ['#ff3b3b', '#ff9a3b'], sleepy: ['#9a8cff'] };
function burst(kind, n = 40) {
  const cols = SPARK_COLORS[kind] || SPARK_COLORS.happy;
  const s = SCALE();
  const cx = W / 2, cy = H - 320 * s * 0.55;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 160;
    sparks.push({ x: cx + Math.cos(a) * 40, y: cy + Math.sin(a) * 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120,
      life: 1, size: 2 + Math.random() * 3.5, color: cols[i % cols.length] });
  }
}
function drawSparks(dt) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.life -= dt * 0.9; p.vy += 220 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.life <= 0) { sparks.splice(i, 1); continue; }
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * p.life + 0.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------- portrait drawing ----------
// Rows above the hair line are shifted sideways (shear) to sway the ears without gaps.
function drawPortrait(p, x, y, s, sway, alpha, squashY) {
  if (!p) return;
  const { img, m, w, h } = p;
  const pivot = m.hairTop;
  const top = Math.max(0, m.top - 2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(s, s * squashY);
  // lower part: drawn as one piece
  ctx.drawImage(img, 0, pivot, w, h - pivot, -w / 2, -h + pivot, w, h - pivot);
  // upper part (ears + top of hair): 2px strips with a growing offset
  const step = 2;
  for (let r = pivot - step; r >= top; r -= step) {
    const k = (pivot - r) / Math.max(1, pivot - top);
    const off = sway * k * k * 14;
    ctx.drawImage(img, 0, r, w, step + 0.6, -w / 2 + off, -h + r, w, step + 0.6);
  }
  ctx.restore();
}

// ---------- anime mouth flaps ----------
// Three states: 0 = the mouth drawn in the portrait, 1 = half open, 2 = wide open.
// While he talks, the state follows the voice loudness, changing at most ~14 times a second
// for the snappy look of anime lip flaps.
let mouthState = 0, mouthHold = 0;
function updateMouth(dt, amp, speaking) {
  mouthHold -= dt;
  if (mouthHold > 0) return;
  const target = !speaking ? 0 : amp > 0.42 ? 2 : amp > 0.13 ? 1 : 0;
  if (target !== mouthState) { mouthState = target; mouthHold = 0.07; }
}
function mouthPath(W, Hh) {
  ctx.beginPath();
  ctx.moveTo(-W / 2, 0);
  ctx.quadraticCurveTo(0, -Hh * 0.18, W / 2, 0);
  ctx.bezierCurveTo(W * 0.42, Hh * 1.05, -W * 0.42, Hh * 1.05, -W / 2, 0);
  ctx.closePath();
}
function drawMouth(p, s, squashY, alpha) {
  if (!p || !mouthState || !p.m.mouth || !p.mouthPatch) return;
  const mo = p.m.mouth;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.scale(s, s * squashY);
  // hide the painted mouth
  ctx.drawImage(p.mouthPatch, mo.px - p.w / 2, mo.py - p.h);
  // draw the animated one
  const base = mo.open ? Math.max(10, Math.min(22, mo.w)) : Math.max(12, Math.min(22, mo.w * 0.85));
  const W = mouthState === 2 ? base : base * 0.82;
  const Hh = mouthState === 2 ? W * 0.72 : W * 0.38;
  ctx.translate(mo.x - p.w / 2, mo.y - p.h - Hh * 0.3);
  ctx.rotate(mo.angle || 0);
  mouthPath(W, Hh);
  ctx.fillStyle = '#4a1526';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#e8708c'; // tongue
  ctx.beginPath(); ctx.ellipse(0, Hh * 0.92, W * 0.3, Hh * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  if (mouthState === 2) { // a hint of upper teeth
    ctx.fillStyle = 'rgba(255,246,248,0.92)';
    ctx.fillRect(-W / 2, -Hh * 0.2, W, Hh * 0.2);
  }
  ctx.restore();
  ctx.lineWidth = 1.1;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#2a0d16';
  mouthPath(W, Hh);
  ctx.stroke();
  ctx.restore();
}

function drawCoreGlow(p, x, y, s, t, squashY) {
  if (!p || !p.m.core) return;
  const [cx, cy] = p.m.core;
  const gx = x + (cx - p.w / 2) * s, gy = y + (cy - p.h) * s * squashY;
  const speed = mood === 'error' ? 12 : mood === 'alert' ? 6 : 2.5;
  const pulse = 0.55 + 0.45 * Math.sin(t * speed);
  const [r, g, b] = MOOD_GLOW[mood] || MOOD_GLOW.happy;
  const rad = (14 + pulse * 10) * s;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const grd = ctx.createRadialGradient(gx, gy, 0, gx, gy, rad);
  grd.addColorStop(0, `rgba(255,255,255,${0.55 * pulse})`);
  grd.addColorStop(0.35, `rgba(${r},${g},${b},${0.6 * pulse})`);
  grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(gx, gy, rad, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawGlitch(x, y, s) {
  // a few horizontal slices displaced with a colour tint
  const n = 4;
  for (let i = 0; i < n; i++) {
    const sy = Math.random() * H, sh = 4 + Math.random() * 16, dx = (Math.random() - 0.5) * 24;
    try { ctx.drawImage(canvas, 0, sy * DPR, W * DPR, sh * DPR, dx, sy, W, sh); } catch {}
  }
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,0,80,0.12)' : 'rgba(0,240,255,0.12)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ---------- speech ----------
const bubble = document.getElementById('bubble');
const lineEl = document.getElementById('line');
const subEl = document.getElementById('sub');
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const audioCtx = AudioCtx ? new AudioCtx() : null;
const analyser = audioCtx ? audioCtx.createAnalyser() : null;
if (analyser) { analyser.fftSize = 512; analyser.connect(audioCtx.destination); }
const ampBuf = new Uint8Array(512);
let talking = false;

// When there's no audio (muted, missing clip, browser preview) he still mouths the line,
// using the vowels in the text as a stand-in for loudness.
let fakeTalk = null;
function mouthText(text) {
  return new Promise((resolve) => {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return resolve();
    fakeTalk = { start: performance.now(), dur: Math.min(6000, 400 + clean.length * 58), text: clean, resolve };
  });
}
function fakeAmp() {
  if (!fakeTalk) return 0;
  const k = (performance.now() - fakeTalk.start) / fakeTalk.dur;
  if (k >= 1) { const r = fakeTalk.resolve; fakeTalk = null; r(); return 0; }
  const ch = fakeTalk.text[Math.floor(k * fakeTalk.text.length)] || ' ';
  if (/[aeiouy]/i.test(ch)) return 0.75 + Math.random() * 0.25;
  if (/[.,!?\u2026]/.test(ch)) return 0;
  return /\s/.test(ch) ? 0.05 : 0.3;
}

function speak(clip, muted, text) {
  return new Promise((resolve) => {
    if (muted || !clip) return mouthText(text).then(resolve);
    const audio = new Audio(`../voice/${clip}.mp3`);
    let done = false;
    const finish = () => { if (!done) { done = true; talking = false; resolve(); } };
    audio.addEventListener('error', () => { if (!done) { done = true; talking = false; mouthText(text).then(resolve); } });
    audio.addEventListener('ended', finish);
    audio.addEventListener('canplaythrough', () => {
      try { if (audioCtx) audioCtx.createMediaElementSource(audio).connect(analyser); } catch {}
      if (audioCtx) audioCtx.resume();
      talking = true;
      audio.play().catch(finish);
    }, { once: true });
    setTimeout(finish, 15000);
  });
}
function readAmp() {
  if (fakeTalk) return fakeAmp();
  if (!talking || !analyser) return 0;
  analyser.getByteTimeDomainData(ampBuf);
  let s = 0;
  for (let i = 0; i < ampBuf.length; i++) { const v = (ampBuf[i] - 128) / 128; s += v * v; }
  return Math.min(1, Math.sqrt(s / ampBuf.length) * 6);
}

// ---------- reactions ----------
const queue = [];
let busy = false;
api.onReact((r) => { queue.push(r); if (!busy) next(); });

async function next() {
  const r = queue.shift();
  if (!r) { busy = false; return; }
  busy = true;
  mood = r.mood || 'happy'; anim = r.anim || 'wave'; animT = 0;
  setExpression(pick(EXPRESSIONS[r.kind] || EXPRESSIONS.hello));
  burst(mood, mood === 'sleepy' ? 8 : 45);
  if (mood === 'error') glitch = 1.0;
  bubble.className = mood === 'error' ? 'error' : mood === 'alert' ? 'alert' : '';
  lineEl.textContent = r.line || '';
  subEl.textContent = r.bubble || '';
  const start = performance.now();
  await speak(r.clip, r.muted, r.line);
  const minShow = 3500 + ((r.line || '').length + (r.bubble || '').length) * 35;
  const left = minShow - (performance.now() - start);
  if (left > 0) await new Promise((ok) => setTimeout(ok, left));
  bubble.className = 'hidden';
  if (anim !== 'sleepy') { anim = 'idle'; mood = 'happy'; idleTimer = 0; }
  setTimeout(next, 400);
}

// ---------- hit test, hover, drag, click ----------
let lastRect = null;
// ---------- notification links ----------
// In the app the list lives in the main process (it knows what each link opens).
// In the browser preview there is no main process, so a local list stands in.
const feedEl = document.getElementById('feed');
let feedItems = [];
const NO_LINK = new Set(['hello', 'click', 'sleep', 'wake', 'lock', 'unlock']);
const localFeed = !api.onFeed;
let localId = 1;
function ago(t) {
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} hr ago` : `${Math.floor(h / 24)} d ago`;
}
function renderFeed() {
  if (!feedEl) return;
  feedEl.textContent = '';
  if (!feedItems.length) return;
  const head = document.createElement('div');
  head.className = 'head';
  const count = document.createElement('span');
  count.textContent = `${feedItems.length} notification${feedItems.length === 1 ? '' : 's'}`;
  const clear = document.createElement('button');
  clear.type = 'button'; clear.textContent = 'Clear all';
  clear.addEventListener('click', () => { if (localFeed) { feedItems = []; renderFeed(); } else api.clearLinks(); });
  head.append(count, clear);
  const list = document.createElement('div');
  list.className = 'list';
  // oldest at the top, newest right above Jinxie's head
  for (const it of [...feedItems].reverse()) {
    const card = document.createElement('div');
    card.className = 'card ' + (it.mood || '') + (it.kind === 'phishing' || it.kind === 'marketing' ? ' ' + it.kind : '');
    const txt = document.createElement('div');
    txt.className = 'txt' + (it.canOpen ? '' : ' static');
    if (it.canOpen) { txt.setAttribute('role', 'link'); txt.tabIndex = 0; txt.title = 'Open'; }
    const title = document.createElement('span'); title.className = 'title'; title.textContent = (it.kind === 'phishing' ? '\u26a0\ufe0f ' : it.kind === 'marketing' ? '\ud83d\udecd\ufe0f ' : '') + it.title;
    const meta = document.createElement('span'); meta.className = 'meta';
    meta.textContent = [it.source, ago(it.time)].filter(Boolean).join(' \u00b7 ');
    const body = document.createElement('span'); body.className = 'body'; body.textContent = it.body || '';
    if (it.body) txt.title = (it.canOpen ? 'Open: ' : '') + it.title + '\n' + it.body;
    txt.append(title, ...(it.body ? [body] : []), meta);
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'x'; x.textContent = '\u00d7'; x.title = 'Dismiss';
    x.setAttribute('aria-label', 'Dismiss');
    const removeLocal = () => { feedItems = feedItems.filter((f) => f.id !== it.id); renderFeed(); };
    if (it.canOpen) {
      const open = () => { if (localFeed) removeLocal(); else api.openLink(it.id); };
      txt.addEventListener('click', open);
      txt.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
    }
    x.addEventListener('click', () => { if (localFeed) removeLocal(); else api.dismissLink(it.id); });
    card.append(txt, x);
    list.append(card);
  }
  feedEl.append(head, list);
  list.scrollTop = list.scrollHeight;
}
if (!localFeed) api.onFeed((list) => { feedItems = list || []; renderFeed(); });
setInterval(renderFeed, 30000);
function localFeedAdd(r) {
  if (!localFeed || !r || NO_LINK.has(r.kind)) return;
  feedItems.unshift({ id: localId++, kind: r.kind, mood: r.mood, title: r.bubble || r.line, source: r.source || '', time: Date.now(), canOpen: true });
  feedItems = feedItems.slice(0, 30);
  renderFeed();
}
const overUi = (el) => !!(el && el.closest && el.closest('#feed .card, #feed .head'));

function hitTest(mx, my) {
  const p = portraits[current];
  if (!p || !lastRect) return false;
  const { x, y, s } = lastRect;
  const px = Math.floor((mx - x) / s + p.w / 2), py = Math.floor((my - y) / s + p.h);
  if (px < 0 || py < 0 || px >= p.w || py >= p.h) return false;
  return p.alpha[(py * p.w + px) * 4 + 3] > 40;
}
let over = false, dragging = false, moved = 0, lastX = 0, lastY = 0;
window.addEventListener('mousemove', (e) => {
  if (dragging) {
    api.drag(e.screenX - lastX, e.screenY - lastY);
    moved += Math.abs(e.screenX - lastX) + Math.abs(e.screenY - lastY);
    lastX = e.screenX; lastY = e.screenY;
    return;
  }
  const rc = canvas.getBoundingClientRect();
  const hit = overUi(e.target) || hitTest(e.clientX - rc.left, e.clientY - rc.top);
  if (hit !== over) { over = hit; api.hover(over); document.body.style.cursor = over ? 'grab' : 'default'; }
});
window.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || !over || overUi(e.target)) return; // left button drags; right button opens the menu
  dragging = true; moved = 0; lastX = e.screenX; lastY = e.screenY;
  document.body.style.cursor = 'grabbing';
});
// Right-click on Jinxie opens the same menu as his tray icon.
window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (over && !overUi(e.target) && api.contextMenu) api.contextMenu();
});
window.addEventListener('mouseup', () => {
  if (!dragging) return;
  dragging = false;
  document.body.style.cursor = over ? 'grab' : 'default';
  api.dragEnd();
  if (moved < 4) { // click: giggle
    setExpression(pick(EXPRESSIONS.click));
    anim = 'celebrate'; animT = 0; burst('happy', 25);
    idleTimer = -6;
  }
});

// ---------- loop ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  const t = now / 1000;
  animT += dt;
  fadeT = Math.min(1, fadeT + dt * 6);
  const rawAmp = readAmp();
  talkingAmp += (rawAmp - talkingAmp) * 0.4;
  updateMouth(dt, rawAmp, talking || !!fakeTalk);

  // idle expression rotation
  if (!busy && anim === 'idle') {
    idleTimer += dt;
    if (idleTimer > 18) { idleTimer = 0; idleIdx = (idleIdx + 1) % IDLE_ROTATION.length; setExpression(IDLE_ROTATION[idleIdx]); }
  }

  const s = SCALE();
  let x = W / 2, y = H - 4;
  let bob = Math.sin(t * (anim === 'sleepy' ? 0.9 : 1.8)) * 5;
  let breathe = 1 + Math.sin(t * 2.2) * 0.006;
  let sway = Math.sin(t * 1.7) * 0.25 + Math.sin(t * 4.3) * 0.08;
  let tilt = Math.sin(t * 0.6) * 0.015;
  let squash = 1;

  if (anim === 'wave') {
    const k = Math.max(0, 1 - animT / 1.2);
    bob -= Math.abs(Math.sin(animT * 9)) * 14 * k;
    sway += Math.sin(animT * 14) * 0.9 * k;
  } else if (anim === 'celebrate') {
    const k = Math.max(0, 1 - animT / 2.2);
    bob -= Math.abs(Math.sin(animT * 8)) * 28 * k;
    squash = 1 + Math.sin(animT * 16) * 0.04 * k;
    sway += Math.sin(animT * 18) * 1.1 * k;
    tilt += Math.sin(animT * 8) * 0.05 * k;
    if (animT > 2.4) anim = 'idle';
  } else if (anim === 'alarmed') {
    const k = Math.max(0, 1 - animT / 1.2);
    x += Math.sin(animT * 60) * 6 * k;
    sway = -0.9 * Math.min(1, animT * 4); // ears flatten back
    bob -= 10 * k;
  } else if (anim === 'sleepy') {
    tilt += 0.06;
    sway = 0.4 + Math.sin(t * 0.8) * 0.15; // droopy ears
    breathe = 1 + Math.sin(t * 1.1) * 0.012;
  }
  // talking: bouncy head and ears with the voice
  bob -= talkingAmp * 6;
  sway += talkingAmp * Math.sin(t * 22) * 0.5;
  const pop = fadeT < 1 ? 1 + Math.sin(fadeT * Math.PI) * 0.035 : 1;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(tilt);
  const sc = s * pop;
  lastRect = { x: x, y: y + bob, s: sc };
  if (previous && fadeT < 1) drawPortrait(portraits[previous], 0, 0, sc, sway, 1 - fadeT, breathe * squash);
  drawPortrait(portraits[current], 0, 0, sc, sway, previous && fadeT < 1 ? fadeT : 1, breathe * squash);
  drawMouth(portraits[current], sc, breathe * squash, previous && fadeT < 1 ? fadeT : 1);
  drawCoreGlow(portraits[current], 0, 0, sc, t, breathe * squash);
  ctx.restore();

  if (glitch > 0) { glitch -= dt; if (Math.random() < 0.6) drawGlitch(); }
  drawSparks(dt);
  if (anim === 'sleepy' && Math.random() < dt * 1.2) burst('sleepy', 1);
  requestAnimationFrame(frame);
}

loadPortraits().then(() => {
  if (!portraits[current]) current = Object.keys(portraits)[0];
  requestAnimationFrame(frame);
});

// For previews and quick tests: jinxieTest({kind:'done', mood:'happy', anim:'celebrate', line:'Hi'})
window.jinxieTest = (r) => {
  const full = { kind: 'hello', mood: 'happy', anim: 'wave', line: 'Hiya!', ...r };
  localFeedAdd(full);
  queue.push(full); if (!busy) next();
};
window.jinxieSetExpression = setExpression;
window.jinxieExpressions = () => Object.keys(portraits);
