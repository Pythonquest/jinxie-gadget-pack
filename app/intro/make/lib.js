// Drawing helpers for the intro cutscene: everything is drawn at 640x360 and scaled up 3x with hard pixels.
/* global document, Image, FontFace */
const W = 640, H = 360;
const canvas = document.getElementById('c');
const g = canvas.getContext('2d', { willReadFrequently: true });
const INK = '#0b0618';
const COLOR = { jinxie: '#ff4fd8', bates: '#ff8ae6', hexie: '#3cf0ff', gideon: '#b07cff', neuro: '#7dff3c' };

// ---------- time ----------
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const prog = (t, a, d) => clamp((t - a) / d);
const easeOut = (k) => 1 - (1 - k) ** 3;
const easeIn = (k) => k * k * k;
const easeInOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const overshoot = (k) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------- the 5x7 pixel font (space to z; each byte is a column, lowest bit at the top) ----------
const GLYPHS = ('0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0008070300 001C224100 0041221C00 '
  + '2A1C7F1C2A 08083E0808 0080703000 0808080808 0000606000 2010080402 3E5149453E 00427F4000 7249494946 2141494D33 '
  + '1814127F10 2745454539 3C4A494931 4121110907 3649494936 464949291E 0000140000 0040340000 0008142241 1414141414 '
  + '0041221408 0201590906 3E415D594E 7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173 '
  + '7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E '
  + '7F09192946 2649494932 03017F0103 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6159494D43 007F414141 '
  + '0204081020 004141417F 0402010204 4040404040 0003070800 2054547840 7F28444438 3844444428 384444287F 3854545418 '
  + '00087E0902 18A4A49C78 7F08040478 00447D4000 2040403D00 7F10284400 00417F4000 7C04780478 7C08040478 3844444438 '
  + 'FC18242418 18242418FC 7C08040408 4854545424 04043F4424 3C4040207C 1C2040201C 3C4030403C 4428102844 4C9090907C '
  + '4464544C44').split(' ');
const EXTRA = { '♥': '0E1F3E1F0E', '✓': '1020100804', '▶': '7F3E1C0800', '▼': '040C1C0C04' };
function glyph(ch) {
  if (EXTRA[ch]) return EXTRA[ch];
  if (ch === '’') ch = "'";
  return GLYPHS[ch.charCodeAt(0) - 32] || GLYPHS[31];
}
const textW = (s, k = 1) => s.length * 6 * k - k;
function text(s, x, y, { k = 1, color = '#fff', shadow = null, align = 'left' } = {}) {
  s = String(s);
  if (align === 'center') x -= textW(s, k) / 2;
  if (align === 'right') x -= textW(s, k);
  x = Math.round(x); y = Math.round(y);
  const draw = (dx, dy, c) => {
    g.fillStyle = c;
    for (let i = 0; i < s.length; i++) {
      const code = glyph(s[i]);
      for (let col = 0; col < 5; col++) {
        const bits = parseInt(code.substr(col * 2, 2), 16);
        for (let row = 0; row < 8; row++) {
          if (bits & (1 << row)) g.fillRect(x + dx + (i * 6 + col) * k, y + dy + row * k, k, k);
        }
      }
    }
  };
  if (shadow) draw(k, k, shadow);
  draw(0, 0, color);
}

// ---------- big italic lettering (the app's title font), with hard edges, a gradient and an outline ----------
const tmp = document.createElement('canvas');
const tg = tmp.getContext('2d', { willReadFrequently: true });
const bigCache = new Map();
function bigSprite(s, size, top, bottom, edge) {
  const key = [s, size, top, bottom, edge].join('|');
  if (bigCache.has(key)) return bigCache.get(key);
  tg.font = `${size}px Exo2`;
  const w = Math.ceil(tg.measureText(s).width) + 24, h = Math.ceil(size * 1.3) + 12;
  tmp.width = w; tmp.height = h;
  tg.font = `${size}px Exo2`; tg.textBaseline = 'alphabetic'; tg.lineJoin = 'miter'; tg.miterLimit = 3;
  const hard = () => { const d = tg.getImageData(0, 0, w, h); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0; tg.putImageData(d, 0, 0); };
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const og = out.getContext('2d');
  tg.strokeStyle = edge; tg.lineWidth = Math.max(4, size / 9); tg.strokeText(s, 10, size + 3); tg.fillStyle = edge; tg.fillText(s, 10, size + 3); hard();
  og.drawImage(tmp, 2, 3); og.drawImage(tmp, 0, 0);
  tg.clearRect(0, 0, w, h);
  const gr = tg.createLinearGradient(0, size * 0.25, 0, size + 3);
  gr.addColorStop(0, top); gr.addColorStop(0.5, top); gr.addColorStop(0.52, bottom); gr.addColorStop(1, bottom);
  tg.fillStyle = gr; tg.fillText(s, 10, size + 3); hard();
  og.drawImage(tmp, 0, 0);
  bigCache.set(key, out);
  return out;
}
function big(s, x, y, { size = 48, top = '#ffffff', bottom = '#ff8ae6', edge = INK, scale = 1, align = 'left' } = {}) {
  const im = bigSprite(s, size, top, bottom, edge);
  const w = im.width * scale, h = im.height * scale;
  if (align === 'center') x -= w / 2;
  if (align === 'right') x -= w;
  g.imageSmoothingEnabled = false;
  g.drawImage(im, Math.round(x), Math.round(y - (h - im.height) / 2), Math.round(w), Math.round(h));
  g.imageSmoothingEnabled = true;
}

// ---------- pictures ----------
const IMG = {};
function load(name, src) {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => { IMG[name] = i; ok(); }; i.onerror = () => no(new Error('missing ' + src)); i.src = src; });
}
/** Fill the screen with a picture: zoom 1 just covers it; fx, fy (0 to 1) pick the part you see. */
function cover(name, zoom = 1, fx = 0.5, fy = 0.5) {
  const im = IMG[name], s = Math.max(W / im.width, H / im.height) * zoom;
  const w = im.width * s, h = im.height * s;
  g.drawImage(im, (W - w) * fx, (H - h) * fy, w, h);
}
function fill(c, a = 1) { g.globalAlpha = a; g.fillStyle = c; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
function tint(c, a, mode = 'multiply') { g.save(); g.globalCompositeOperation = mode; fill(c, a); g.restore(); }

/** A full-body figure: cx = middle, top = top edge, h = height. shape = one flat colour (silhouette or beam). */
function figure(who, cx, top, h, { shape = null, alpha = 1, flip = false, from = 0, to = 1 } = {}) {
  const im = IMG[who], w = im.width * (h / im.height);
  let src = im;
  if (shape) {
    const key = who + shape;
    if (!bigCache.has(key)) {
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = shape; x.fillRect(0, 0, c.width, c.height);
      bigCache.set(key, c);
    }
    src = bigCache.get(key);
  }
  g.save(); g.globalAlpha *= alpha;
  if (flip) { g.translate(Math.round(cx) * 2, 0); g.scale(-1, 1); }
  g.drawImage(src, 0, im.height * from, im.width, im.height * (to - from), Math.round(cx - w / 2), Math.round(top + h * from), Math.round(w), Math.round(h * (to - from)));
  g.restore();
}

// ---------- talking portraits (same mouth shapes as the app) ----------
let CAST, PORTRAITS;
function portrait(who, expr, cx, bottom, size, mouth = 0, alpha = 1) {
  const m = PORTRAITS[who][expr], im = IMG[`${who}/${expr}`], s = size / 320;
  g.save(); g.globalAlpha *= alpha;
  g.translate(Math.round(cx), Math.round(bottom)); g.scale(s, s);
  g.drawImage(im, -160, -320, 320, 320);
  if (mouth && m.mouth) {
    const mo = m.mouth, md = CAST[who].mouth || {};
    g.drawImage(IMG[`${who}/${expr}/mouth`], mo.px - 160, mo.py - 320);
    const mx = md.max || 22, k = md.scale || 1;
    const base = mo.open ? Math.max(10, Math.min(mx, mo.w * k)) : Math.max(12, Math.min(mx, mo.w * 0.85 * k));
    const Wm = (mouth === 2 ? base : base * 0.82) * 1.12, Hh = mouth === 2 ? Wm * 0.72 : Wm * 0.38;
    g.translate(mo.x - 160, mo.y - 320 - Hh * 0.3); g.rotate(mo.angle || 0);
    const path = () => { g.beginPath(); g.moveTo(-Wm / 2, 0); g.quadraticCurveTo(0, -Hh * 0.18, Wm / 2, 0); g.bezierCurveTo(Wm * 0.42, Hh * 1.05, -Wm * 0.42, Hh * 1.05, -Wm / 2, 0); g.closePath(); };
    path(); g.fillStyle = md.fill || '#4a1526'; g.fill();
    g.save(); g.clip(); g.fillStyle = md.tongue || '#e8708c'; g.beginPath(); g.ellipse(0, Hh * 0.92, Wm * 0.3, Hh * 0.42, 0, 0, Math.PI * 2); g.fill();
    if (mouth === 2) { g.fillStyle = 'rgba(255,246,248,0.92)'; g.fillRect(-Wm / 2, -Hh * 0.2, Wm, Hh * 0.35); }
    g.restore();
    g.lineWidth = 2; g.strokeStyle = md.line || '#2a0d16'; path(); g.stroke();
  }
  g.restore();
}
/** Mouth shape (0 closed, 1 half, 2 open) for a voice envelope, held for at least two frames. */
function mouthAt(env, start, t) {
  const n = Math.floor((t - start) * 30);
  if (n < 0 || n >= env.length) return 0;
  let state = 0, since = 9;
  for (let i = 0; i <= n; i++) {
    const want = env[i] > 0.42 ? 2 : env[i] > 0.13 ? 1 : 0;
    if (want !== state && since >= 2) { state = want; since = 0; } else since++;
  }
  return state;
}

// ---------- boxes, light and effects ----------
function rect(x, y, w, h, c, a = 1) { g.globalAlpha = a; g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); g.globalAlpha = 1; }
function frame(x, y, w, h, c, t = 2) { rect(x, y, w, t, c); rect(x, y + h - t, w, t, c); rect(x, y, t, h, c); rect(x + w - t, y, t, h, c); }
/** A panel with cut corners and a lit edge, like an old console menu. */
function panel(x, y, w, h, c, bg = '#0d0a22', a = 0.92) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const p = (i, k) => { g.beginPath(); g.moveTo(x + i + k, y + i); g.lineTo(x + w - i, y + i); g.lineTo(x + w - i, y + h - i - k); g.lineTo(x + w - i - k, y + h - i); g.lineTo(x + i, y + h - i); g.lineTo(x + i, y + i + k); g.closePath(); };
  g.globalAlpha = 1; g.fillStyle = INK; p(-2, 9); g.fill();
  g.fillStyle = c; p(0, 8); g.fill();
  g.globalAlpha = 1; g.fillStyle = '#05030f'; p(2, 7); g.fill();
  g.globalAlpha = a; g.fillStyle = bg; p(3, 7); g.fill(); g.globalAlpha = 1;
}
function scan(x, y, w, h, a = 0.14) { g.globalAlpha = a; g.fillStyle = '#000'; for (let r = Math.round(y); r < y + h; r += 2) g.fillRect(Math.round(x), r, Math.round(w), 1); g.globalAlpha = 1; }
// (kept well short of full white, and never more than three a second)
function flash(t, at, d = 0.25, c = '#ffffff', a = 0.6) { const k = prog(t, at, d); if (t >= at && k < 1) fill(c, a * (1 - k)); }
function shake(t, at, d = 0.3, amp = 6) { const k = prog(t, at, d); if (t < at || k >= 1) return [0, 0]; const a = amp * (1 - k), n = Math.floor(t * 30); return [Math.round((rnd(n) - 0.5) * 2 * a), Math.round((rnd(n + 50) - 0.5) * 2 * a)]; }
function stars(t, speed, n = 130, seed = 0, dir = -1) {
  for (let i = 0; i < n; i++) {
    const z = 0.2 + rnd(i + seed) * 0.8;
    let x = (rnd(i * 3 + seed) * W + dir * t * speed * z) % W; if (x < 0) x += W;
    const y = rnd(i * 7 + seed) * H, tw = 0.5 + 0.5 * Math.sin(t * 3 + i);
    rect(x, y, z > 0.85 ? 2 : 1, z > 0.85 ? 2 : 1, z > 0.7 ? '#ffffff' : '#9fb4ff', z * (0.5 + tw * 0.5));
  }
}
/** Lines rushing towards the middle, for close-ups. */
function speedLines(t, c, cx = W / 2, cy = H / 2, n = 60) {
  g.fillStyle = c;
  const f = Math.floor(t * 15);
  for (let i = 0; i < n; i++) {
    const a = rnd(i + f * 13) * Math.PI * 2, r0 = 130 + rnd(i * 5 + f) * 130, wd = 0.006 + rnd(i * 9 + f) * 0.018;
    g.globalAlpha = 0.25 + rnd(i + f) * 0.55;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.7);
    g.lineTo(cx + Math.cos(a - wd) * 620, cy + Math.sin(a - wd) * 620); g.lineTo(cx + Math.cos(a + wd) * 620, cy + Math.sin(a + wd) * 620); g.fill();
  }
  g.globalAlpha = 1;
}
/** Slanted bands sliding sideways. */
function bands(t, c, a = 0.25, gap = 90, wd = 40, speed = 160) {
  g.globalAlpha = a; g.fillStyle = c;
  const o = (t * speed) % gap;
  for (let x = -H - gap + o; x < W + gap; x += gap) { g.beginPath(); g.moveTo(x + H * 0.5, 0); g.lineTo(x + H * 0.5 + wd, 0); g.lineTo(x + wd, H); g.lineTo(x, H); g.fill(); }
  g.globalAlpha = 1;
}
/** Beam-in: a column of light drops, then the figure fills in from the feet up. k runs 0 to 1. */
function beamIn(who, k, cx, top, h, c, opts = {}) {
  if (k <= 0) return;
  if (k < 0.45) {
    const y = lerp(-H, top + h, easeIn(k / 0.45)), wd = 26;
    rect(cx - wd / 2, y - 260, wd, 260, c, 0.55); rect(cx - wd / 4, y - 300, wd / 2, 300, '#ffffff', 0.95);
    return;
  }
  const j = (k - 0.45) / 0.55, w = IMG[who].width * (h / IMG[who].height);
  if (j < 1) {
    figure(who, cx, top, h, { shape: '#ffffff', from: 1 - easeOut(Math.min(1, j * 1.6)), to: 1, alpha: 1 - j * 0.4 });
    if (j > 0.4) figure(who, cx, top, h, { ...opts, from: 1 - (j - 0.4) / 0.6, to: 1 });
    for (let i = 0; i < 16; i++) rect(cx + (rnd(i + 5) - 0.5) * w * 1.3, top + h * rnd(i) - j * 90, 2, 6 + rnd(i * 3) * 14, i % 2 ? c : '#ffffff', 1 - j);
    rect(cx - w * 0.5 * (1 - j) - 4, 0, w * (1 - j) + 8, H, c, 0.45 * (1 - j));
  } else figure(who, cx, top, h, opts);
}
function cursor(x, y, k = 2) {
  const rows = ['X', 'XX', 'XoX', 'XooX', 'XoooX', 'XooooX', 'XoooooX', 'XooooXXX', 'XooXoX', 'XoX XoX', 'XX  XoX', '     X'];
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== ' ') rect(x + i * k, y + j * k, k, k, ch === 'X' ? '#0b0618' : '#ffffff'); }));
}

// ---------- the last pass: fewer colours, like a 32-bit console (no dither: it would triple the file size) ----------
function consoleColours() {
  const p = g.getImageData(0, 0, W, H).data;
  for (let i = 0; i < p.length; i += 4) {
    for (let c = 0; c < 3; c++) { const v = Math.min(63, (p[i + c] + 2) >> 2); p[i + c] = (v << 2) | (v >> 4); }
    p[i + 3] = 255;
  }
  return p;
}
