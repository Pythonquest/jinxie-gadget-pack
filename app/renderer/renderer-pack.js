// The Gadget Pack 2D renderer: several animated portrait characters on one transparent canvas.
// Built from Jinxie's original renderer (renderer2d.js, kept for reference): floating bob, breathing,
// ear sway (shear warp above the hair line), chest-core glow, expression cross-fades, anime mouth flaps,
// sparkles and error glitch. New here: a cast of actors, entrances and exits, hand-off cues, banter,
// Full Pack mode, a hologram look for Bates. Only recorded clips are spoken; otherwise a character chimes.

const api = window.jinxie || { onReact() {}, hover() {}, drag() {}, dragEnd() {} };
const PACK = window.GADGET_PACK;
const { CAST, PACK_ORDER } = PACK;
const PORTRAITS = window.CAST_PORTRAITS || {};
if (window.JINXIE_PORTRAITS) PORTRAITS.jinxie = window.JINXIE_PORTRAITS;

let config = { lead: 'jinxie', display: 'cameo', hidden: [], ...(window.PACK_CONFIG || {}) };
const MOOD_GLOW = { alert: [60, 240, 255], error: [255, 50, 50], sleepy: [150, 120, 255] };
const SLOT = 420; // width of one character's space in lead / cameo modes

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const off = document.createElement('canvas'); // for hologram and reveal effects
const octx = off.getContext('2d');
let W = 0, H = 0, DPR = 1;
let feedItems = []; // notification queues: [{ id, character, kind, mood, title, source, time, canOpen }]
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = canvas.clientWidth || window.innerWidth; H = canvas.clientHeight || window.innerHeight;
  canvas.width = off.width = W * DPR; canvas.height = off.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  octx.setTransform(DPR, 0, 0, DPR, 0, 0);
  layoutUi();
}
window.addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);

function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const ease = (k) => 1 - Math.pow(1 - k, 3);

// ---------- actors ----------
const actors = {};
for (const id of Object.keys(CAST)) {
  actors[id] = {
    id, def: CAST[id], portraits: {}, current: null, previous: null, fadeT: 1,
    mood: 'happy', anim: 'idle', animT: 0, idleTimer: Math.random() * 10, idleIdx: 0,
    state: id === config.lead ? 'on' : 'off', stT: 0, x: null, performing: false,
    amp: 0, mouthState: 0, mouthHold: 0, rect: null, land: 0, waiters: [],
  };
}

// The portrait sheets were cut from grids, so some art stops in a hard straight line
// at the cell edge (sides and bottom). When a character bobs, hops or stands in a
// narrow slot those straight edges look like the picture is cropped. Fade any edge
// where the art runs into the cut so it melts away instead.
function softenEdges(img, sides = true) {
  const { width: w, height: h, data: d } = img;
  let x0 = w, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return;
  // An edge counts as cut when a run of the outermost few columns/rows is solid art.
  const solid = (c0, dir) => { let n = 0; for (let y = 0; y < h; y++) for (let k = 0; k < 3; k++) if (d[(y * w + c0 + dir * k) * 4 + 3] > 128) { n++; break; } return n > 12; };
  const solidRow = (r0) => { let n = 0; for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) if (d[((r0 - k) * w + x) * 4 + 3] > 128) { n++; break; } return n > 12; };
  const fadeL = sides && solid(x0, 1) ? 40 : 0, fadeR = sides && solid(x1, -1) ? 40 : 0, fadeB = solidRow(y1) ? 56 : 0;
  if (!fadeL && !fadeR && !fadeB) return;
  for (let y = 0; y <= y1; y++) {
    const kb = fadeB ? Math.min(1, (y1 - y) / fadeB) : 1;
    for (let x = x0; x <= x1; x++) {
      const kl = fadeL ? Math.min(1, (x - x0) / fadeL) : 1;
      const kr = fadeR ? Math.min(1, (x1 - x) / fadeR) : 1;
      const k = Math.min(kb, kl, kr);
      if (k < 1) { const i = (y * w + x) * 4 + 3; d[i] = d[i] * k * k * (3 - 2 * k); }
    }
  }
}

async function loadActor(a) {
  const base = a.def.portraits;
  const meta = PORTRAITS[a.id] || {};
  await Promise.all(Object.entries(meta).map(([name, m]) => new Promise((ok) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const cx = c.getContext('2d'); cx.drawImage(img, 0, 0);
      const data = cx.getImageData(0, 0, img.width, img.height);
      softenEdges(data, a.def.edges !== 'bottom'); // 'bottom': sides were rounded off in the art
      cx.putImageData(data, 0, 0);
      a.portraits[name] = { img: c, m, alpha: data.data, w: img.width, h: img.height };
      if (m.mouth && m.mouth.patch) {
        const pi = new Image();
        pi.onload = () => { a.portraits[name].mouthPatch = pi; };
        pi.src = base + m.mouth.patch;
      }
      ok();
    };
    img.onerror = () => ok();
    img.src = base + m.file;
  })));
  a.current = (a.def.idle || []).find((n) => a.portraits[n]) || Object.keys(a.portraits)[0] || null;
}
const ready = (a) => a && a.current && a.portraits[a.current];

function setExpression(a, name) {
  if (!a.portraits[name] || name === a.current) return;
  a.previous = a.current; a.current = name; a.fadeT = 0;
}
function express(a, kind) {
  const list = (a.def.expressions[kind] || a.def.expressions.hello || []).filter((n) => a.portraits[n]);
  if (list.length) setExpression(a, pick(list));
}

// ---------- layout ----------
function leadId() { return actors[config.lead] && ready(actors[config.lead]) ? config.lead : 'jinxie'; }
// Characters with a notification queue stay on screen until their queue is empty.
function hasQueue(id) { return feedItems.some((it) => it.character === id); }
function packMembers() {
  const lead = leadId();
  return PACK_ORDER.filter((id) => ready(actors[id]) && (id === lead || hasQueue(id) || !(config.hidden || []).includes(id)));
}
// Outside Full Pack: guests with queues (and whoever is performing) stand left of the lead, in Pack order.
function guestRow() {
  const lead = leadId();
  return PACK_ORDER.filter((id) => id !== lead && ready(actors[id]) && (hasQueue(id) || actors[id].performing));
}
function slotOf(a) {
  // A guest on the way out keeps the spot it left from. Without this it drops out of the
  // guest row the moment its queue empties and snaps onto the lead's spot, so it looks
  // like it hides behind the lead before vanishing.
  if (a.state === 'out' && a.exitSlot) return a.exitSlot;
  const lead = leadId();
  if (config.display === 'pack') {
    const list = packMembers();
    const i = Math.max(0, list.indexOf(a.id));
    const w = W / Math.max(1, list.length);
    return { x: w * (i + 0.5), w };
  }
  const row = guestRow();
  if (!row.length) return config.display === 'lead' ? { x: W / 2, w: SLOT } : { x: W - SLOT / 2, w: SLOT };
  // the lead keeps up to 420px on the right; guests share the rest
  const leadW = Math.min(SLOT, W / (row.length + 1));
  if (a.id === lead) return { x: W - leadW / 2, w: leadW };
  const gw = Math.min(360, (W - leadW) / row.length);
  const i = row.indexOf(a.id);
  if (i < 0) return { x: Math.min(200, W / 2), w: gw };
  const start = W - leadW - gw * row.length; // pack guests against the lead
  return { x: start + gw * (i + 0.5), w: gw };
}
// Everyone shares one base scale so heights (and head sizes) compare fairly;
// a guest only shrinks further if it would overflow its slot.
function scaleOf(a) {
  const { w } = slotOf(a);
  const ref = config.display === 'pack' ? w : SLOT;
  const base = Math.min((ref - 20) / 320, (H - 150) / 320, 1.3);
  return Math.min(base * (a.def.heightScale || 1), (w - 20) / 320);
}
function wantShown(a) {
  if (!ready(a)) return false;
  if (a.id === leadId()) return true;
  if (hasQueue(a.id)) return true;
  if (config.display === 'pack') return packMembers().includes(a.id);
  return a.performing;
}
// Each character's queue sits above that character.
function layoutUi() {
  const feedEl = document.getElementById('feed');
  if (!feedEl || !W) return;
  for (const q of feedEl.querySelectorAll('.queue')) {
    const a = actors[q.dataset.who];
    if (!a) continue;
    const { x, w: sw } = slotOf(a);
    const w = Math.max(160, Math.min(380, sw - 12, W - 12));
    q.style.width = w + 'px';
    q.style.left = Math.round(Math.min(Math.max(x - w / 2, 6), W - w - 6)) + 'px';
  }
}

// ---------- entrances and exits ----------
const ENTRANCE_DUR = { float: 0.6, project: 1.0, hop: 0.85, stomp: 0.5, slide: 0.6 };
function entranceDur(a) { return ENTRANCE_DUR[a.def.entrance] || 0.6; }
// Waits until an actor is fully on screen (state 'on') or fully gone ('off').
function until(a, state) {
  if (a.state === state || (state === 'on' && !ready(a))) return Promise.resolve();
  return new Promise((ok) => { a.waiters.push({ state, ok }); setTimeout(ok, 3000); });
}
function settle(a) {
  a.waiters = a.waiters.filter((w) => { if (w.state === a.state) { w.ok(); return false; } return true; });
}
let shake = 0;
function updatePresence(a, dt) {
  const want = wantShown(a);
  const dur = entranceDur(a);
  if (want && (a.state === 'off' || a.state === 'out')) {
    // re-enter from wherever an exit got to
    const k = a.state === 'out' ? 1 - Math.min(1, a.stT / dur) : 0;
    a.state = 'in'; a.stT = k * dur;
    if (a.def.entrance === 'project') burstAt(a, 'project', 30);
  } else if (!want && (a.state === 'on' || a.state === 'in')) {
    const k = a.state === 'in' ? Math.min(1, a.stT / dur) : 1;
    a.state = 'out'; a.stT = (1 - k) * dur;
  }
  if (a.state === 'in' || a.state === 'out') {
    a.stT += dt;
    if (a.stT >= dur) {
      if (a.state === 'in') {
        a.state = 'on';
        a.x = slotOf(a).x;
        if (a.def.entrance === 'stomp') { shake = 0.35; a.land = 1; burstAt(a, 'dust', 26); }
        if (a.def.entrance === 'hop') a.land = 1;
      } else a.state = 'off';
      settle(a);
    }
  }
}
// Where an actor is drawn while entering or exiting: offsets, alpha, rotation, reveal.
function entranceFx(a) {
  const dur = entranceDur(a);
  let k = 1;
  if (a.state === 'in') k = Math.min(1, a.stT / dur);
  else if (a.state === 'out') k = 1 - Math.min(1, a.stT / dur);
  else if (a.state === 'off') k = 0;
  const fx = { dx: 0, dy: 0, alpha: 1, rot: 0, reveal: 1 };
  if (k >= 1) return fx;
  const sx = slotOf(a).x;
  const startX = -200; // off the left edge
  switch (a.def.entrance) {
    case 'project':
      fx.alpha = k * (0.6 + 0.4 * Math.random()); fx.reveal = ease(k); break;
    case 'hop':
      fx.dx = (startX - sx) * (1 - k); fx.dy = -Math.abs(Math.sin(k * Math.PI * 2)) * 70 * (1 - k * 0.4); break;
    case 'stomp':
      fx.dy = -560 * (1 - k * k); break;
    case 'slide':
      fx.dx = (startX - sx) * (1 - ease(k)); fx.rot = -0.22 * (1 - ease(k)); break;
    default:
      fx.dy = 60 * (1 - ease(k)); fx.alpha = k;
  }
  return fx;
}

// ---------- sparkles ----------
const sparks = [];
function sparkColors(a, kind) {
  const c = a ? a.def.color : '#ff4fd8';
  return {
    happy: [c, '#3cf0ff', '#ffe94a'], alert: ['#3cf0ff', '#ffffff', c], error: ['#ff3b3b', '#ff9a3b'], sleepy: ['#9a8cff'],
    project: [c, '#ffffff', '#ff4fd8'], dust: ['#9a8f86', '#c9bdb2', '#6f6760'], notes: ['#7dff3c', '#c04dff', '#ffffff'],
  }[kind] || [c];
}
function burstAt(a, kind, n = 40) {
  const cols = sparkColors(a, kind);
  const s = scaleOf(a);
  const cx = (a.x ?? slotOf(a).x), cy = H - 320 * s * (kind === 'dust' ? 0.02 : 0.55);
  for (let i = 0; i < n; i++) {
    const ang = kind === 'dust' ? Math.PI + Math.random() * Math.PI : Math.random() * Math.PI * 2;
    const v = kind === 'project' ? 30 + Math.random() * 60 : 60 + Math.random() * 160;
    sparks.push({
      x: cx + Math.cos(ang) * (kind === 'project' ? 90 * Math.random() : 40), y: cy + Math.sin(ang) * 40,
      vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - (kind === 'dust' ? 40 : 120), life: 1,
      size: kind === 'project' ? 2.5 : 2 + Math.random() * 3.5, color: cols[i % cols.length],
      square: kind === 'project', note: kind === 'notes' ? pick(['♪', '♫', '♬']) : null,
      grav: kind === 'project' ? -30 : 220,
    });
  }
}
function drawSparks(dt) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.life -= dt * 0.9; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.life <= 0) { sparks.splice(i, 1); continue; }
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color; ctx.shadowBlur = 8;
    if (p.note) { ctx.font = `${Math.round(16 + p.size * 3)}px sans-serif`; ctx.fillText(p.note, p.x, p.y); }
    else if (p.square) ctx.fillRect(p.x, p.y, p.size, p.size);
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * p.life + 0.5, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

// ---------- drawing one portrait ----------
// Rows above the hair line are shifted sideways (shear) to sway the ears without gaps.
function drawPortrait(c, p, s, sway, alpha, squashY) {
  if (!p) return;
  const { img, m, w, h } = p;
  const pivot = m.hairTop;
  const top = Math.max(0, m.top - 2);
  c.save();
  c.globalAlpha = alpha;
  c.scale(s, s * squashY);
  c.drawImage(img, 0, pivot, w, h - pivot, -w / 2, -h + pivot, w, h - pivot);
  const step = 2;
  for (let r = pivot - step; r >= top; r -= step) {
    const k = (pivot - r) / Math.max(1, pivot - top);
    const o = sway * k * k * 14;
    c.drawImage(img, 0, r, w, step + 0.6, -w / 2 + o, -h + r, w, step + 0.6);
  }
  c.restore();
}

// Anime mouth flaps for any portrait with a mouth box and a mouth-closed patch.
// Characters can tune size/colours with def.mouth = { scale, max, fill, tongue, line }.
function updateMouth(a, dt, amp, speaking) {
  a.mouthHold -= dt;
  if (a.mouthHold > 0) return;
  const target = !speaking ? 0 : amp > 0.42 ? 2 : amp > 0.13 ? 1 : 0;
  if (target !== a.mouthState) { a.mouthState = target; a.mouthHold = 0.07; }
}
function mouthPath(c, Wm, Hh) {
  c.beginPath();
  c.moveTo(-Wm / 2, 0);
  c.quadraticCurveTo(0, -Hh * 0.18, Wm / 2, 0);
  c.bezierCurveTo(Wm * 0.42, Hh * 1.05, -Wm * 0.42, Hh * 1.05, -Wm / 2, 0);
  c.closePath();
}
function drawMouth(c, a, p, s, squashY, alpha) {
  if (!p || !a.mouthState || !p.m.mouth || !p.mouthPatch) return;
  const mo = p.m.mouth;
  c.save();
  c.globalAlpha = alpha;
  c.scale(s, s * squashY);
  c.drawImage(p.mouthPatch, mo.px - p.w / 2, mo.py - p.h);
  const md = a.def.mouth || {}, mx = md.max || 22, k = md.scale || 1;
  const base = mo.open ? Math.max(10, Math.min(mx, mo.w * k)) : Math.max(12, Math.min(mx, mo.w * 0.85 * k));
  const Wm = a.mouthState === 2 ? base : base * 0.82;
  const Hh = a.mouthState === 2 ? Wm * 0.72 : Wm * 0.38;
  c.translate(mo.x - p.w / 2, mo.y - p.h - Hh * 0.3);
  c.rotate(mo.angle || 0);
  mouthPath(c, Wm, Hh);
  c.fillStyle = md.fill || '#4a1526'; c.fill();
  c.save(); c.clip();
  c.fillStyle = md.tongue || '#e8708c';
  c.beginPath(); c.ellipse(0, Hh * 0.92, Wm * 0.3, Hh * 0.42, 0, 0, Math.PI * 2); c.fill();
  if (a.mouthState === 2) { c.fillStyle = 'rgba(255,246,248,0.92)'; c.fillRect(-Wm / 2, -Hh * 0.2, Wm, Hh * 0.2); }
  c.restore();
  c.lineWidth = 1.1; c.lineJoin = 'round'; c.strokeStyle = md.line || '#2a0d16';
  mouthPath(c, Wm, Hh); c.stroke();
  c.restore();
}

function drawCoreGlow(c, a, p, s, t, squashY) {
  if (!p || !p.m.core) return;
  const [cx, cy] = p.m.core;
  const gx = (cx - p.w / 2) * s, gy = (cy - p.h) * s * squashY;
  const speed = a.mood === 'error' ? 12 : a.mood === 'alert' ? 6 : 2.5;
  const pulse = 0.55 + 0.45 * Math.sin(t * speed) + a.land * 0.6;
  const [r, g, b] = MOOD_GLOW[a.mood] || hexRgb(a.def.color);
  const rad = (14 + pulse * 10) * s;
  c.save();
  c.globalCompositeOperation = 'lighter';
  const grd = c.createRadialGradient(gx, gy, 0, gx, gy, rad);
  grd.addColorStop(0, `rgba(255,255,255,${Math.min(1, 0.55 * pulse)})`);
  grd.addColorStop(0.35, `rgba(${r},${g},${b},${Math.min(1, 0.6 * pulse)})`);
  grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
  c.fillStyle = grd;
  c.beginPath(); c.arc(gx, gy, rad, 0, Math.PI * 2); c.fill();
  c.restore();
}

function drawGlitch() {
  for (let i = 0; i < 4; i++) {
    const sy = Math.random() * H, sh = 4 + Math.random() * 16, dx = (Math.random() - 0.5) * 24;
    try { ctx.drawImage(canvas, 0, sy * DPR, W * DPR, sh * DPR, dx, sy, W, sh); } catch {}
  }
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,0,80,0.12)' : 'rgba(0,240,255,0.12)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ---------- one actor per frame ----------
function drawActor(a, t, dt) {
  if (a.state === 'off' || !ready(a)) { a.rect = null; return; }
  a.animT += dt;
  a.fadeT = Math.min(1, a.fadeT + dt * 6);
  a.land = Math.max(0, a.land - dt * 3);
  const speaking = talk.actor === a;
  const raw = speaking ? readAmp() : 0;
  a.amp += (raw - a.amp) * 0.4;
  updateMouth(a, dt, raw, speaking && (talk.active));

  if (!a.performing && a.anim === 'idle') {
    a.idleTimer += dt;
    if (a.idleTimer > 18) { a.idleTimer = Math.random() * 4; a.idleIdx = (a.idleIdx + 1) % a.def.idle.length; setExpression(a, a.def.idle[a.idleIdx]); }
  }

  const slot = slotOf(a);
  if (a.x == null) a.x = slot.x;
  if (a.state === 'on') a.x += (slot.x - a.x) * Math.min(1, dt * 6); else a.x = slot.x;
  if (a.state === 'on' || a.state === 'in') a.exitSlot = { x: a.x, w: slot.w };
  const s = scaleOf(a);
  const fx = entranceFx(a);
  // Keep the whole picture inside the window (the canvas is 320 wide, plus room for sway).
  const half = 160 * s + 6;
  if (a.state === 'on' && W >= half * 2) a.x = Math.min(Math.max(a.x, half), W - half);
  const ph = a.id.length * 1.3; // each member bobs on its own rhythm
  let x = a.x + fx.dx, y = H - 10 + fx.dy; // 10px up so the idle bob never dips below the window
  let bob = Math.sin(t * (a.anim === 'sleepy' ? 0.9 : 1.8) + ph) * (a.def.hologram ? 7 : 5);
  let breathe = 1 + Math.sin(t * 2.2 + ph) * 0.006;
  const sw = a.def.sway ?? 1;
  let sway = (Math.sin(t * 1.7 + ph) * 0.25 + Math.sin(t * 4.3) * 0.08) * sw;
  let tilt = Math.sin(t * 0.6 + ph) * 0.015 + fx.rot;
  let squash = 1 - a.land * 0.06;

  if (a.anim === 'wave') {
    const k = Math.max(0, 1 - a.animT / 1.2);
    bob -= Math.abs(Math.sin(a.animT * 9)) * 14 * k;
    sway += Math.sin(a.animT * 14) * 0.9 * k * sw;
  } else if (a.anim === 'celebrate') {
    const k = Math.max(0, 1 - a.animT / 2.2);
    bob -= Math.abs(Math.sin(a.animT * 8)) * 28 * k;
    squash *= 1 + Math.sin(a.animT * 16) * 0.04 * k;
    sway += Math.sin(a.animT * 18) * 1.1 * k * sw;
    tilt += Math.sin(a.animT * 8) * 0.05 * k;
    if (a.animT > 2.4) a.anim = 'idle';
  } else if (a.anim === 'alarmed') {
    const k = Math.max(0, 1 - a.animT / 1.2);
    x += Math.sin(a.animT * 60) * 6 * k;
    sway = -0.9 * Math.min(1, a.animT * 4) * sw;
    bob -= 10 * k;
  } else if (a.anim === 'sleepy') {
    tilt += 0.06;
    sway = (0.4 + Math.sin(t * 0.8) * 0.15) * sw;
    breathe = 1 + Math.sin(t * 1.1) * 0.012;
  }
  bob -= a.amp * 6;
  sway += a.amp * Math.sin(t * 22) * 0.5 * sw;
  const pop = a.fadeT < 1 ? 1 + Math.sin(a.fadeT * Math.PI) * 0.035 : 1;
  const sc = s * pop;
  a.rect = { x, y: y + bob, s: sc };

  // Holograms and reveals draw to the side canvas first, then get their effects.
  const fancy = a.def.hologram || fx.reveal < 1;
  const c = fancy ? octx : ctx;
  if (fancy) octx.clearRect(0, 0, W, H);
  c.save();
  c.translate(x, y + bob);
  c.rotate(tilt);
  const sq = breathe * squash;
  const cross = a.previous && a.fadeT < 1;
  if (cross) drawPortrait(c, a.portraits[a.previous], sc, sway, 1 - a.fadeT, sq);
  drawPortrait(c, a.portraits[a.current], sc, sway, cross ? a.fadeT : 1, sq);
  drawMouth(c, a, a.portraits[a.current], sc, sq, cross ? a.fadeT : 1);
  drawCoreGlow(c, a, a.portraits[a.current], sc, t, sq);
  c.restore();

  if (fancy) {
    const top = y + bob - 320 * sc;
    if (fx.reveal < 1) { // materialise from the bottom up
      octx.save();
      octx.globalCompositeOperation = 'destination-out';
      octx.fillRect(0, 0, W, top + 320 * sc * (1 - fx.reveal));
      octx.restore();
    }
    if (a.def.hologram) {
      octx.save();
      octx.globalCompositeOperation = 'destination-out';
      octx.fillStyle = 'rgba(0,0,0,0.35)';
      const off0 = (t * 30) % 4;
      for (let ly = Math.floor(top) + off0; ly < H; ly += 4) octx.fillRect(x - 200, ly, 400, 1.4);
      octx.restore();
    }
    ctx.save();
    let alpha = fx.alpha;
    if (a.def.hologram) alpha *= 0.86 * (Math.random() < 0.03 ? 0.55 : 1);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(off, 0, 0, W * DPR, H * DPR, 0, 0, W, H);
    ctx.restore();
  }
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
// Who is talking and how: 'audio' (recorded clip), 'fake' (silent lip-sync when muted)
const talk = { actor: null, active: false, mode: null, fake: null };

function readAmp() {
  if (!talk.active) return 0;
  if (talk.mode === 'fake' && talk.fake) {
    const f = talk.fake;
    let k = (performance.now() - f.start) / f.dur;
    if (k >= 1) { if (!f.loop) return 0; k %= 1; }
    const ch = f.text[Math.floor(k * f.text.length)] || ' ';
    if (/[aeiouy]/i.test(ch)) return 0.75 + Math.random() * 0.25;
    if (/[.,!?…]/.test(ch)) return 0;
    return /\s/.test(ch) ? 0.05 : 0.3;
  }
  if (talk.mode !== 'audio' || !analyser) return 0;
  analyser.getByteTimeDomainData(ampBuf);
  let s = 0;
  for (let i = 0; i < ampBuf.length; i++) { const v = (ampBuf[i] - 128) / 128; s += v * v; }
  return Math.min(1, Math.sqrt(s / ampBuf.length) * 6);
}

function fakeTalk(a, text, loop = false) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  talk.actor = a; talk.active = true; talk.mode = 'fake';
  talk.fake = { start: performance.now(), dur: Math.min(6000, 400 + clean.length * 58), text: clean || ' ', loop };
  return talk.fake.dur;
}
function stopTalk() { talk.active = false; talk.mode = null; talk.fake = null; talk.actor = null; }

function mouthText(a, text) {
  return new Promise((resolve) => {
    const dur = fakeTalk(a, text);
    setTimeout(() => { stopTalk(); resolve(); }, dur);
  });
}

// Only recorded clips are ever spoken, in each character's own voice. There is no generic or
// text-to-speech voice anywhere. When no clip fits (or a clip isn't on disk yet), the character
// plays their own short chime with a gesture, and the bubble carries the words.
function chime(a) {
  const c = a.def.chime;
  if (!audioCtx || !c) return Promise.resolve();
  try {
    audioCtx.resume();
    const t0 = audioCtx.currentTime + 0.02;
    const peak = c.gain || 0.12;
    c.notes.forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = c.wave || 'sine';
      o.frequency.value = f;
      const t = t0 + i * c.step;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + c.len);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t); o.stop(t + c.len + 0.05);
    });
    return wait(Math.round((c.notes.length - 1) * c.step * 1000 + c.len * 1000));
  } catch { return Promise.resolve(); }
}

// Play one recorded clip; resolves true when it played, false when it isn't on disk.
function playClip(a, clip) {
  return new Promise((resolve) => {
    const audio = new Audio(`../voice/${clip}.mp3`);
    let done = false;
    const finish = (ok) => { if (!done) { done = true; stopTalk(); resolve(ok); } };
    audio.addEventListener('error', () => finish(false));
    audio.addEventListener('ended', () => finish(true));
    audio.addEventListener('canplaythrough', () => {
      try { if (audioCtx) audioCtx.createMediaElementSource(audio).connect(analyser); } catch {}
      if (audioCtx) audioCtx.resume();
      talk.actor = a; talk.active = true; talk.mode = 'audio';
      audio.play().catch(() => finish(false));
    }, { once: true });
    setTimeout(() => finish(true), 15000);
  });
}

// clips = the main line's clip plus any recorded fill-in pieces ("Two new ones!", "From Outlook!").
async function speak(a, clips, muted, text) {
  const list = (Array.isArray(clips) ? clips : [clips]).filter(Boolean);
  if (muted) return mouthText(a, text);
  let played = false;
  for (const clip of list) {
    if (await playClip(a, clip)) played = true;
    else if (clip === list[0]) break; // main line missing: don't play the pieces on their own
  }
  if (!played) await chime(a);
}

function showBubble(a, mood, line, sub) {
  const w = Math.min(380, W - 28);
  const x = (a.x ?? slotOf(a).x);
  const left = Math.min(Math.max(x - w / 2, 14), W - w - 14);
  bubble.style.left = Math.round(left) + 'px';
  bubble.style.width = w + 'px';
  bubble.style.right = 'auto';
  bubble.style.setProperty('--tail', Math.round(Math.min(Math.max(x - left - 10, 20), w - 40)) + 'px');
  bubble.style.setProperty('--who', a.def.color);
  bubble.className = mood === 'error' ? 'error' : mood === 'alert' ? 'alert' : '';
  bubble.dataset.who = a.def.name;
  lineEl.textContent = line || '';
  subEl.textContent = sub || '';
}
function hideBubble() { bubble.className = 'hidden'; }
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// One spoken beat: expression, effects, bubble, voice, then a short hold.
async function beat(a, { kind, mood, anim, line, clip, then, bubble: sub }, muted) {
  a.mood = mood || 'happy'; a.anim = anim || 'wave'; a.animT = 0;
  express(a, kind);
  burstAt(a, a.id === 'neuro' && mood !== 'error' ? 'notes' : mood, mood === 'sleepy' ? 8 : 45);
  if (mood === 'error') glitch = 1.0;
  showBubble(a, mood, line, sub);
  const start = performance.now();
  await speak(a, [clip, ...(then || [])], muted, line);
  const minShow = 2200 + ((line || '').length + (sub || '').length) * 30;
  const left = minShow - (performance.now() - start);
  if (left > 0) await wait(left);
}
function rest(a) {
  if (a.anim !== 'sleepy') { a.anim = 'idle'; a.mood = 'happy'; a.idleTimer = 0; }
}

// ---------- reactions ----------
const queue = [];
let busy = false, glitch = 0;
api.onReact((r) => { queue.push(r); if (!busy) next(); });

function actorFor(id) { const a = actors[id]; return ready(a) ? a : actors[leadId()]; }
async function enter(a) {
  if (a.id === leadId()) { await until(a, 'on'); return; } // a new lead finishes their entrance first
  a.performing = true;
  await until(a, 'on');
}
async function leave(a, nextR) {
  if (a.id === leadId() || config.display === 'pack' || hasQueue(a.id)) { a.performing = false; return; }
  // stay on if the next queued reaction is theirs too
  if (nextR && actorFor(nextR.character) === a && !nextR.cue) return;
  a.performing = false;
  await until(a, 'off');
}

async function next() {
  const r = queue.shift();
  if (!r) { busy = false; return; }
  busy = true;
  const lead = actors[leadId()];
  const a = actorFor(r.character);
  try {
    if (r.cue && a !== lead) {
      await beat(lead, { kind: 'cue', mood: 'alert', anim: 'wave', line: r.cue.line, clip: r.cue.clip }, r.muted);
      rest(lead);
    }
    // A calming word first (Bates, when something rough lands or things pile up).
    if (r.pre) {
      const p = actorFor(r.pre.character);
      await enter(p);
      await beat(p, { kind: r.pre.kind || 'calm', mood: 'happy', anim: 'wave', line: r.pre.line, clip: r.pre.clip }, r.muted);
      rest(p);
      if (p !== a) { hideBubble(); await leave(p, r); }
    }
    await enter(a);
    await beat(a, r, r.muted);
    if (r.banter) {
      const b = actorFor(r.banter.character);
      if (b !== a) {
        if (a !== lead && config.display === 'cameo') { hideBubble(); await leave(a, null); }
        await enter(b);
        await beat(b, { kind: 'banter', mood: 'happy', anim: 'celebrate', line: r.banter.line, clip: r.banter.clip }, r.muted);
        hideBubble(); rest(b);
        await leave(b, queue[0]);
      }
    }
    hideBubble();
    rest(a);
    await leave(a, queue[0]);
  } catch (e) { console.error(e); hideBubble(); }
  setTimeout(next, 400);
}

// ---------- config from the main process ----------
function staggerPack() {
  // the rest of the Pack arrives one by one
  packMembers().filter((id) => id !== leadId()).forEach((id, i) => {
    const a = actors[id];
    if (a.state === 'off') a.stT = -0.3 - i * 0.4;
  });
}
let loaded = false;
function applyConfig(c) {
  const before = config.display;
  config = { ...config, ...c };
  ringConfig();
  if (loaded && before !== 'pack' && config.display === 'pack') staggerPack();
  layoutUi();
}
if (api.onConfig) api.onConfig(applyConfig);

// ---------- notification links ----------
const feedEl = document.getElementById('feed');
const NO_LINK = new Set(['hello', 'click', 'sleep', 'wake', 'lock', 'unlock', 'recap', 'briefing',
  'onWatch', 'debrief', 'allClear', 'missionStart', 'missionEnd', 'wins', 'calm']);
const localFeed = !api.onFeed;
let localId = 1;
function ago(t) {
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} hr ago` : `${Math.floor(h / 24)} d ago`;
}
// Allow and Deny on Claude Code's permission requests. The buttons ignore clicks for a moment whenever cards
// appear or move, so a click meant for something else never lands on them.
const ARM_MS = 700;
let armedAt = 0, cardsShown = '';
function askControls(it) {
  const box = document.createElement('div'); box.className = 'ask';
  const detail = document.createElement('pre'); detail.className = 'detail'; detail.textContent = it.ask.detail;
  detail.dataset.key = it.ask.key; detail.tabIndex = 0;
  box.append(detail);
  const note = document.createElement('span'); note.className = 'meta note';
  if (it.ask.cut) note.textContent = 'Too long to show in full. To allow it, answer in Claude Code.';
  box.append(note);
  const row = document.createElement('div'); row.className = 'answers';
  const button = (label, allow) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = allow ? 'allow' : 'deny'; b.textContent = label;
    b.addEventListener('click', () => {
      if (Date.now() < armedAt) return;
      for (const x of row.children) x.disabled = true;
      api.answerAsk(it.ask.key, allow);
    });
    return b;
  };
  if (!it.ask.cut) row.append(button('Allow', true));
  row.append(button('Deny', false));
  if (Date.now() < armedAt) { row.classList.add('arming'); setTimeout(() => row.classList.remove('arming'), armedAt - Date.now()); }
  box.append(row);
  return box;
}
function renderFeed() {
  if (!feedEl) return;
  const cards = feedItems.map((it) => `${it.id}${it.ask ? 'a' : ''}`).join();
  const before = new Set(cardsShown.split(','));
  const newAsk = new Set(feedItems.filter((it) => it.ask && !before.has(`${it.id}a`)).map((it) => it.character));
  if (cards !== cardsShown) { cardsShown = cards; armedAt = Date.now() + ARM_MS; }
  const read = {}; // how far each request has been read
  for (const d of feedEl.querySelectorAll('.detail')) read[d.dataset.key] = d.scrollTop;
  // keep each list's scroll position when re-rendering
  const scroll = {};
  for (const q of feedEl.querySelectorAll('.queue')) scroll[q.dataset.who] = q.querySelector('.list').scrollTop;
  feedEl.textContent = '';
  const owners = PACK_ORDER.filter((id) => hasQueue(id) && actors[id]);
  for (const id of owners) {
    const def = actors[id].def;
    const items = feedItems.filter((it) => it.character === id);
    const q = document.createElement('div');
    q.className = 'queue'; q.dataset.who = id;
    q.style.setProperty('--who', def.color);
    const head = document.createElement('div');
    head.className = 'head';
    const name = document.createElement('b'); name.className = 'who'; name.textContent = def.name;
    const count = document.createElement('span');
    const urgent = items.filter((it) => it.triage === 'now').length;
    count.textContent = `${items.length} notification${items.length === 1 ? '' : 's'}` + (urgent ? ` · ${urgent} need${urgent === 1 ? 's' : ''} you` : '');
    const clear = document.createElement('button');
    clear.type = 'button'; clear.textContent = 'Clear';
    clear.title = `Dismiss all of ${def.name}'s notifications`;
    clear.addEventListener('click', () => {
      if (localFeed) { feedItems = feedItems.filter((f) => f.character !== id); renderFeed(); } else api.clearLinks(id);
    });
    head.append(name, count, clear);
    const list = document.createElement('div');
    list.className = 'list';
    for (const it of [...items].reverse()) {
      const card = document.createElement('div');
      card.className = 'card ' + (it.mood || '') + (it.kind === 'phishing' || it.kind === 'marketing' ? ' ' + it.kind : '')
        + (it.triage === 'now' ? ' now' : it.triage === 'later' ? ' later' : '');
      const txt = document.createElement('div');
      txt.className = 'txt' + (it.canOpen ? '' : ' static');
      if (it.canOpen) { txt.setAttribute('role', 'link'); txt.tabIndex = 0; txt.title = it.title + ' (open)'; }
      else txt.title = it.title;
      const title = document.createElement('span'); title.className = 'title';
      title.textContent = (it.kind === 'phishing' ? '⚠️ ' : it.kind === 'marketing' ? '🛍️ ' : '') + it.title;
      const meta = document.createElement('span'); meta.className = 'meta';
      meta.textContent = [it.source, ago(it.time)].filter(Boolean).join(' · ');
      const body = document.createElement('span'); body.className = 'body'; body.textContent = it.body || '';
      if (it.body) txt.title = it.title + '\n' + it.body + (it.canOpen ? '\n(click to open)' : '');
      txt.append(title, ...(it.body ? [body] : []), meta);
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.title = 'Dismiss';
      x.setAttribute('aria-label', 'Dismiss');
      const removeLocal = () => { feedItems = feedItems.filter((f) => f.id !== it.id); renderFeed(); };
      if (it.canOpen) {
        const open = () => { if (localFeed) removeLocal(); else api.openLink(it.id); };
        txt.addEventListener('click', open);
        txt.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
      }
      x.addEventListener('click', () => { if (localFeed) removeLocal(); else api.dismissLink(it.id); });
      if (it.ask) { card.classList.add('asking'); txt.append(askControls(it)); x.title = 'Answer in Claude Code instead'; x.setAttribute('aria-label', x.title); }
      card.append(txt, x);
      list.append(card);
    }
    q.append(head, list);
    feedEl.append(q);
    list.scrollTop = id in scroll && !newAsk.has(id) ? scroll[id] : list.scrollHeight; // a new request scrolls into view
    for (const d of list.querySelectorAll('.detail')) d.scrollTop = read[d.dataset.key] || 0;
  }
  layoutUi();
  // (after the queues have their width) say so when part of a request is out of sight
  for (const d of feedEl.querySelectorAll('.detail')) {
    if (d.scrollHeight > d.clientHeight + 2 && !d.nextSibling.textContent) d.nextSibling.textContent = '↕ There’s more: scroll to read it all.';
  }
}
if (!localFeed) api.onFeed((list) => { feedItems = list || []; renderFeed(); });
setInterval(renderFeed, 30000);
function localFeedAdd(r) {
  if (!localFeed || !r || NO_LINK.has(r.kind)) return;
  feedItems.unshift({ id: localId++, kind: r.kind, mood: r.mood, title: r.bubble || r.line, source: r.source || '', time: Date.now(), character: r.character || leadId(), canOpen: true });
  renderFeed();
}
const overUi = (el) => !!(el && el.closest && el.closest('#feed .card, #feed .head, #ring .hot'));

// ---------- hit test, hover, drag, click ----------
function hitActor(mx, my) {
  for (const a of Object.values(actors)) {
    const p = a.portraits[a.current];
    if (!p || !a.rect || a.state === 'off') continue;
    const { x, y, s } = a.rect;
    const px = Math.floor((mx - x) / s + p.w / 2), py = Math.floor((my - y) / s + p.h);
    if (px < 0 || py < 0 || px >= p.w || py >= p.h) continue;
    if (p.alpha[(py * p.w + px) * 4 + 3] > 40) return a;
  }
  return null;
}
let over = false, overActor = null, dragging = false, moved = 0, lastX = 0, lastY = 0;
window.addEventListener('mousemove', (e) => {
  if (dragging) {
    api.drag(e.screenX - lastX, e.screenY - lastY);
    moved += Math.abs(e.screenX - lastX) + Math.abs(e.screenY - lastY);
    lastX = e.screenX; lastY = e.screenY;
    return;
  }
  const rc = canvas.getBoundingClientRect();
  overActor = hitActor(e.clientX - rc.left, e.clientY - rc.top);
  ringHover(overActor, e.target);
  const hit = overUi(e.target) || !!overActor;
  if (hit !== over) { over = hit; api.hover(over); document.body.style.cursor = over ? 'grab' : 'default'; }
});
window.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || !over || overUi(e.target)) return;
  dragging = true; moved = 0; lastX = e.screenX; lastY = e.screenY;
  document.body.style.cursor = 'grabbing';
});
window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (over && !overUi(e.target) && api.contextMenu) api.contextMenu();
});
window.addEventListener('mouseup', () => {
  if (!dragging) return;
  dragging = false;
  document.body.style.cursor = over ? 'grab' : 'default';
  api.dragEnd();
  if (moved < 4 && overActor) { // click: that member giggles
    const a = overActor;
    express(a, 'click');
    a.anim = 'celebrate'; a.animT = 0; burstAt(a, a.id === 'neuro' ? 'notes' : 'happy', 25);
    a.idleTimer = -6;
  }
});


// ---------- quick-start gadget ring ----------
// Hover over the lead (or press the hotkey) and four neon gadgets fan out in an arc beside them,
// like gadgets popping out of a utility belt. They fold away when the mouse leaves, unless pinned.
// Hovering a gadget brings its owner peeking in; the lead picker opens a wheel of the Pack's faces.
const RING = window.GADGET_RING;
const ringEl = document.getElementById('ring');
const ICONS = {
  // game cartridge
  cartridge: '<svg viewBox="0 0 24 24"><path d="M4 3.5h16v13h-2v4H6v-4H4z"/><rect x="7" y="6" width="10" height="6.5" rx="1"/><path d="M9.5 9.2h1.6M10.3 8.4v1.6M14.2 9.2h.01M8 18.5h1M11.5 18.5h1M15 18.5h1"/></svg>',
  // a ring of faces
  wheel: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5" stroke-dasharray="3 2.2"/><circle cx="12" cy="4.5" r="2.2"/><circle cx="19.1" cy="9.7" r="2.2"/><circle cx="16.4" cy="18.1" r="2.2"/><circle cx="7.6" cy="18.1" r="2.2"/><circle cx="4.9" cy="9.7" r="2.2"/></svg>',
  // Bates's notepad
  notepad: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="1.5"/><path d="M8 2.5v3M12 2.5v3M16 2.5v3M8 10h8M8 13.5h8M8 17h5"/></svg>',
  // Neuro's headphones
  headphones: '<svg viewBox="0 0 24 24"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="7" rx="1.6"/><rect x="16.5" y="14" width="4.5" height="7" rx="1.6"/></svg>',
  // the Options dialog
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.8M12 18.7v2.8M2.5 12h2.8M18.7 12h2.8M5.3 5.3l2 2M16.7 16.7l2 2M5.3 18.7l2-2M16.7 7.3l2-2"/><circle cx="12" cy="12" r="6.4"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 6 3 3H7l3-3z"/><path d="M12 12v9"/></svg>',
};
let ring = null; // { buttons: [{ g, el }], pin, peek, wheel }
let ringOpen = false, ringTimer = null, hotUntil = 0, wheelOpen = false;
const faces = {}; // id -> data URL of a face crop, for peeks and the wheel

function faceOf(a) {
  if (faces[a.id]) return faces[a.id];
  const name = (a.def.expressions.hello || []).find((n) => a.portraits[n]) || a.current;
  const p = a.portraits[name];
  if (!p) return '';
  const mo = p.m.mouth || { x: p.w / 2, y: p.h * 0.55 };
  const size = Math.round(Math.min(p.w, p.h) * 0.5);
  const sx = Math.round(Math.min(Math.max(mo.x - size / 2, 0), p.w - size));
  const sy = Math.round(Math.min(Math.max(mo.y - size * 0.62, 0), p.h - size));
  const c = document.createElement('canvas'); c.width = c.height = 128;
  c.getContext('2d').drawImage(p.img, sx, sy, size, size, 0, 0, 128, 128);
  faces[a.id] = c.toDataURL('image/png');
  return faces[a.id];
}

function buildRing() {
  if (!ringEl || !RING) return;
  ringEl.textContent = '';
  const buttons = RING.GADGETS.map((g, i) => {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'gadget hot'; el.dataset.id = g.id;
    el.style.setProperty('--i', i);
    const m = g.member && actors[g.member];
    if (m) el.style.setProperty('--who', m.def.color);
    el.innerHTML = ICONS[g.icon];
    el.setAttribute('aria-label', g.label);
    el.addEventListener('click', () => useGadget(g));
    el.addEventListener('mouseenter', () => showPeek(g, el));
    el.addEventListener('mouseleave', hidePeek);
    ringEl.append(el);
    return { g, el };
  });
  const pin = document.createElement('button');
  pin.type = 'button'; pin.className = 'pin hot'; pin.innerHTML = ICONS.pin;
  pin.addEventListener('click', () => {
    config.ringPinned = !config.ringPinned;
    if (api.ringPin) api.ringPin(config.ringPinned);
    ringConfig();
  });
  const peek = document.createElement('div');
  peek.className = 'peek';
  peek.innerHTML = '<img alt=""><span class="name"></span><span class="what"></span>';
  const wheel = document.createElement('div');
  wheel.className = 'wheel';
  ringEl.append(pin, peek, wheel);
  ring = { buttons, pin, peek, wheel };
  ringConfig();
}

function ringConfig() {
  if (!ring) return;
  ring.pin.classList.toggle('on', !!config.ringPinned);
  ring.pin.title = config.ringPinned ? 'Unpin: fold the gadgets away when the mouse leaves' : 'Pin: keep the gadgets open';
  const hk = config.ringHotkey ? ` (${config.ringHotkey} opens the ring)` : '';
  for (const { g, el } of ring.buttons) {
    const who = g.id === 'lead' ? `Current lead: ${actors[leadId()].def.name}` : '';
    el.title = [g.label, who].filter(Boolean).join(' · ') + hk;
  }
  if (config.ringPinned) setRing(true);
  else if (!hotUntil && !overActor && !wheelOpen) scheduleFold(600);
}

function setRing(open) {
  if (!ringEl) return;
  clearTimeout(ringTimer); ringTimer = null;
  if (open === ringOpen) return;
  ringOpen = open;
  ringEl.classList.toggle('folded', !open);
  if (open) { const lead = actors[leadId()]; burstAt(lead, 'alert', 14); }
  else { hidePeek(); closeWheel(); }
}
function scheduleFold(ms = 900) {
  if (config.ringPinned || ringTimer || !ringOpen) return;
  ringTimer = setTimeout(() => { ringTimer = null; if (!config.ringPinned && Date.now() >= hotUntil) setRing(false); }, ms);
}
// Called on every mouse move: open over the lead or the ring itself, fold a little after leaving.
function ringHover(actor, target) {
  if (!ring) return;
  const onRing = !!(target && target.closest && target.closest('#ring .hot'));
  const onLead = actor && actor.id === leadId() && actor.state === 'on';
  if (onRing || onLead) { hotUntil = 0; setRing(true); return; }
  if (Date.now() < hotUntil) return;
  scheduleFold(wheelOpen ? 1600 : 900);
}
// The hotkey: open the ring for a few seconds, long enough to reach it with the mouse.
function hotOpen() {
  hotUntil = Date.now() + 6000;
  setRing(true);
  setTimeout(() => { if (Date.now() >= hotUntil) { hotUntil = 0; ringHover(null, null); } }, 6100);
}
if (api.onRingOpen) api.onRingOpen(hotOpen);

function useGadget(g) {
  hidePeek();
  if (g.id === 'lead') { if (wheelOpen) closeWheel(); else openWheel(); return; }
  const a = g.member && actors[g.member];
  if (a) burstAt(actors[leadId()], 'happy', 18);
  if (api.ringAction) api.ringAction(g.id);
  else if (g.id === 'briefing' || g.id === 'recap') window.packTest({ kind: g.id, character: g.member, line: g.label });
  if (!config.ringPinned) setTimeout(() => setRing(false), 250);
}

// The owner of a gadget peeks in from behind it, with their name and what the gadget does.
function showPeek(g, el) {
  if (!ring || wheelOpen) return;
  const a = g.member && actors[g.member];
  const pk = ring.peek;
  pk.querySelector('img').src = a ? faceOf(a) : faceOf(actors[leadId()]);
  pk.querySelector('.name').textContent = a ? a.def.name : g.id === 'lead' ? 'Pick a lead' : g.label;
  pk.querySelector('.what').textContent = g.id === 'lead' ? `Now: ${actors[leadId()].def.name}` : g.id === 'options' ? 'Every setting, one place' : g.label;
  pk.style.setProperty('--who', a ? a.def.color : actors[leadId()].def.color);
  const bx = parseFloat(el.style.left), by = parseFloat(el.style.top);
  // on the far side of the gadget from the lead, so the peek never covers the lead's face
  const head = ringHead(actors[leadId()]);
  const outLeft = bx <= head.x ? bx - 30 - 150 >= 4 : bx + 30 + 150 > W - 4;
  pk.classList.toggle('right', !outLeft);
  pk.style.left = Math.round(outLeft ? bx - 30 - 150 : bx + 30) + 'px';
  pk.style.top = Math.round(by - 24) + 'px';
  pk.classList.add('show');
}
function hidePeek() { if (ring) ring.peek.classList.remove('show'); }

// The lead picker: the Pack's faces on a wheel; picking one swaps the lead (they make their entrance
// and say their signature greeting).
function openWheel() {
  if (!ring) return;
  const wh = ring.wheel;
  wh.textContent = '';
  const ids = PACK_ORDER.filter((id) => ready(actors[id]));
  const rc = canvas.getBoundingClientRect();
  const lead = actors[leadId()];
  const head = ringHead(lead);
  const L = RING.wheelLayout({ x: head.x, y: head.y }, ids.length, W, H);
  const hub = document.createElement('button');
  hub.type = 'button'; hub.className = 'hub hot'; hub.textContent = '×'; hub.title = 'Close';
  hub.style.left = L.cx + 'px'; hub.style.top = (L.cy + rc.top) + 'px';
  hub.addEventListener('click', closeWheel);
  const halo = document.createElement('div');
  halo.className = 'halo';
  halo.style.left = L.cx + 'px'; halo.style.top = (L.cy + rc.top) + 'px';
  halo.style.width = halo.style.height = (L.r * 2) + 'px';
  wh.append(halo, hub);
  ids.forEach((id, i) => {
    const a = actors[id];
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'face hot' + (id === leadId() ? ' current' : '');
    b.style.setProperty('--who', a.def.color);
    b.style.setProperty('--i', i);
    b.style.left = L.spots[i].x + 'px'; b.style.top = (L.spots[i].y + rc.top) + 'px';
    b.title = id === leadId() ? `${a.def.name} is the lead` : `Make ${a.def.name} the lead`;
    const img = document.createElement('img'); img.src = faceOf(a); img.alt = '';
    const nm = document.createElement('span'); nm.textContent = a.def.name;
    b.append(img, nm);
    b.addEventListener('click', () => pickLead(id));
    wh.append(b);
  });
  wheelOpen = true;
  ringEl.classList.add('picking');
  requestAnimationFrame(() => wh.classList.add('open'));
}
function closeWheel() {
  if (!ring || !wheelOpen) return;
  wheelOpen = false;
  ring.wheel.classList.remove('open');
  ringEl.classList.remove('picking');
  setTimeout(() => { if (!wheelOpen) ring.wheel.textContent = ''; }, 260);
}
function pickLead(id) {
  closeWheel();
  if (!config.ringPinned) setRing(false);
  if (id === leadId()) { const a = actors[id]; express(a, 'click'); a.anim = 'celebrate'; a.animT = 0; return; }
  if (api.ringAction) api.ringAction('lead', id);
  else { // preview without the main process
    applyConfig({ lead: id });
    window.packTest({ kind: 'hello', character: id, line: `${actors[id].def.name} here!` });
  }
}
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeWheel(); if (!config.ringPinned) setRing(false); } });

// Where the lead's head is on the stage (without the bob, so the ring doesn't wobble).
function ringHead(a) {
  const p = a.portraits[a.current];
  const s = scaleOf(a);
  const x = a.x ?? slotOf(a).x;
  const mouthY = p && p.m.mouth ? p.m.mouth.y : 180;
  return { x, y: H - 10 - ((p ? p.h : 320) - mouthY) * s, s };
}
let lastRingKey = '';
function placeRing() {
  if (!ring) return;
  const lead = actors[leadId()];
  if (!ready(lead)) return;
  const head = ringHead(lead);
  const r = Math.round(118 * head.s + 52);
  const pts = RING.arcLayout(head, r, W, H);
  const top = canvas.getBoundingClientRect().top;
  const key = pts.map((q) => q.x + ',' + q.y).join(' ') + '|' + Math.round(head.x) + '|' + top;
  if (key === lastRingKey) return;
  lastRingKey = key;
  ringEl.style.setProperty('--hx', Math.round(head.x) + 'px');
  ringEl.style.setProperty('--hy', Math.round(head.y + top) + 'px');
  ring.buttons.forEach(({ el }, i) => {
    el.style.left = pts[i].x + 'px'; el.style.top = (pts[i].y + top) + 'px';
    el.style.setProperty('--fx', Math.round(head.x - pts[i].x) + 'px');
    el.style.setProperty('--fy', Math.round(head.y - pts[i].y) + 'px');
  });
  // the pin sits just past the last gadget, along the arc
  const a = pts[pts.length - 1], b = pts[pts.length - 2] || a;
  const px = Math.min(Math.max(a.x + (a.x - b.x) * 0.62, 14), W - 14);
  const py = Math.min(Math.max(a.y + (a.y - b.y) * 0.62, 14), H - 14);
  ring.pin.style.left = Math.round(px) + 'px'; ring.pin.style.top = Math.round(py + top) + 'px';
  ring.pin.style.setProperty('--fx', Math.round(head.x - px) + 'px');
  ring.pin.style.setProperty('--fy', Math.round(head.y - py) + 'px');
}
window.packRing = { open: hotOpen, setRing, openWheel, closeWheel };

// ---------- loop ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  const t = now / 1000;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (shake > 0) { shake -= dt; ctx.translate((Math.random() - 0.5) * 10 * shake / 0.35, (Math.random() - 0.5) * 6 * shake / 0.35); }
  // guests behind, lead in front
  const order = Object.values(actors).sort((p, q) => (p.id === leadId()) - (q.id === leadId()));
  for (const a of order) {
    if (a.stT < 0) { a.stT += dt; continue; } // waiting for a staggered entrance
    updatePresence(a, dt);
    drawActor(a, t, dt);
  }
  ctx.restore();
  if (glitch > 0) { glitch -= dt; if (Math.random() < 0.6) drawGlitch(); }
  drawSparks(dt);
  placeRing();
  for (const a of Object.values(actors)) if (a.state !== 'off' && a.anim === 'sleepy' && Math.random() < dt * 1.2) burstAt(a, 'sleepy', 1);
  requestAnimationFrame(frame);
}

resize();
Promise.all(Object.values(actors).map(loadActor)).then(() => {
  for (const a of Object.values(actors)) a.state = a.id === leadId() ? 'on' : 'off';
  loaded = true;
  buildRing();
  if (config.display === 'pack') staggerPack();
  layoutUi();
  requestAnimationFrame(frame);
});

// For previews and quick tests: packTest({kind:'phishing', character:'hexie', line:'Hold it!'})
window.packTest = window.jinxieTest = (r) => {
  const full = { kind: 'hello', character: leadId(), mood: 'happy', anim: 'wave', line: 'Hiya!', ...r };
  localFeedAdd(full);
  queue.push(full); if (!busy) next();
};
window.packConfig = applyConfig;
window.packActors = actors;
