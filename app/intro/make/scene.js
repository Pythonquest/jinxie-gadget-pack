// The intro cutscene, shot by shot. draw(t) paints the frame at t seconds; nothing is random between runs.
/* global TL */
let L = {};            // the lines, by id (start, end, words, env)
const TEAM = ['jinxie', 'hexie', 'neuro', 'bates', 'gideon'];
const NAMES = { jinxie: 'JINXIE', hexie: 'HEXIE', neuro: 'NEURO', bates: 'BATES', gideon: 'GIDEON' };

// ---------- dialogue ----------
/** The part of a line that has been spoken by time t. */
function spoken(line, t) {
  const at = t - line.start;
  let out = '';
  line.words.forEach(([w, s], i) => {
    const next = line.words[i + 1] ? line.words[i + 1][1] : s + 0.35;
    const n = Math.ceil(w.length * clamp((at - s) / Math.max(0.05, Math.min(next - s, w.length * 0.05))));
    if (at >= s) out += (i ? ' ' : '') + w.slice(0, n);
  });
  return out;
}
/** Word wrap decided on the whole line, so words never jump rows while they are typed. */
function rowsOf(line, max) {
  const rows = [[]]; let n = 0;
  line.words.forEach(([w]) => { if (n + w.length > max && rows[rows.length - 1].length) { rows.push([]); n = 0; } rows[rows.length - 1].push(w); n += w.length + 1; });
  return rows.map((r) => r.join(' '));
}
function typed(line, t, x, y, { k = 2, max = 40, color = '#ffffff', align = 'left', step = 20 } = {}) {
  let left = spoken(line, t).length;
  for (const row of rowsOf(line, max)) {
    if (left <= 0) break;
    const s = row.slice(0, left);
    text(s, align === 'center' ? x - textW(row, k) / 2 : x, y, { k, color, shadow: '#000000' });
    left -= row.length + 1; y += step;
  }
}
const BOX_Y = 270;
function dialog(id, t, expr, { face = true, lead = 0.35 } = {}) {
  const line = L[id], who = line.who, c = COLOR[who];
  const k = easeOut(prog(t, line.start - lead, 0.22));
  if (k <= 0) return;
  const h = 80 * k, y = BOX_Y + (80 - h) / 2;
  panel(face ? 100 : 20, y, face ? 520 : 600, h, c);
  if (face) panel(16, y - 6 * k, 88, h + 6 * k, c, '#1a1236');
  if (k < 1) return;
  if (face) {
    g.save(); g.beginPath(); g.rect(19, BOX_Y - 3, 82, 80); g.clip();
    rect(19, BOX_Y - 3, 82, 80, rgba(c, 0.22));
    if (who === 'bates') g.globalAlpha = 0.82 + 0.12 * Math.sin(t * 31);
    const m = mouthAt(line.env, line.start, t);
    portrait(who, expr, who === 'bates' ? 61 : 60, BOX_Y + 78 + (m ? -1 : 0), who === 'bates' ? 82 : 100, m);
    g.globalAlpha = 1;
    scan(19, BOX_Y - 3, 82, 80, 0.12);
    g.restore();
  }
  const x = face ? 118 : 38;
  const nw = textW(NAMES[who], 2);
  rect(x - 6, BOX_Y - 11, nw + 14, 26, INK); rect(x - 4, BOX_Y - 9, nw + 10, 22, c);
  text(NAMES[who], x + 1, BOX_Y - 5, { k: 2, color: INK });
  typed(line, t, x, BOX_Y + 25, { max: face ? 40 : 46, step: 21 });
  if (t > line.end - 0.1 && Math.floor(t * 6) % 2) text('▼', 598, BOX_Y + 60, { k: 2, color: c });
}
function letterbox(k) { rect(0, 0, W, 30 * k, '#000'); rect(0, H - 60 * k, W, 60 * k, '#000'); }
/** The opening narration: words from..to of Bates's line, under the picture. */
function narrate(t, from, to) {
  typed({ ...L.world, words: L.world.words.slice(from, to) }, t, W / 2, 308, { max: 46, align: 'center', color: '#ffd6f4', step: 21 });
}

// ---------- 1. the planet and the city ----------
/** The planet from the comic's first page, cut out of its sky. */
function disc() {
  if (!bigCache.has('disc')) {
    const R = 129, c = document.createElement('canvas'); c.width = c.height = Math.round(R * 2.4);
    const x = c.getContext('2d'), m = c.width / 2;
    x.drawImage(IMG.planet, m - 224, m - 218);
    const f = x.createRadialGradient(m, m, R * 0.97, m, m, R * 1.1); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalCompositeOperation = 'destination-in'; x.fillStyle = f; x.fillRect(0, 0, c.width, c.height);
    bigCache.set('disc', c);
  }
  return bigCache.get('disc');
}
function sPlanet(t) {
  fill('#020108');
  cover('planet', 2.6, 1, 1); tint('#0a0620', 0.45); stars(t, 14, 110);
  const cut = L.world.start + 4, rush = easeIn(prog(t, cut - 1, 1));
  const r = 98 + t * 3 + rush * 420, cx = lerp(200, 320, rush), cy = lerp(158, 170, rush);
  g.drawImage(disc(), Math.round(cx - r * 1.2), Math.round(cy - r * 1.2), Math.round(r * 2.4), Math.round(r * 2.4));
  const word = (s, y, at) => { const n = Math.floor((t - at) * 22); if (n > 0) text(s.slice(0, n), 345, y, { k: 2, color: '#6dff8f', shadow: '#02210c' }); };
  if (t < cut - 0.6) { word('PLANET ANIMUS', 196, 0.7); word('THE MAJORIS EXPANSE', 218, 1.4); }
  letterbox(1);
  narrate(t, 0, 7);
  fill('#000', 1 - prog(t, 0.1, 1.2));
}
function flyer(t, at, y, dir, s, c) {
  const x = dir > 0 ? (t - at) * 120 * s - 40 : W + 40 - (t - at) * 120 * s;
  if (x < -60 || x > W + 60) return;
  rect(x - 10 * s, y, 20 * s, 5 * s, '#1b1838'); rect(x - 5 * s, y - 3 * s, 10 * s, 3 * s, '#3a3566');
  rect(x + dir * 9 * s, y + s, 2 * s, 2 * s, '#fff2a8'); rect(x - dir * 30 * s, y + 2 * s, 20 * s, s, c, 0.6);
}
function city(t, t0, z = 1.35) {
  const p = clamp((t - t0) / 11);
  cover('hub', z, lerp(0.25, 1, p), 0.12);
}
function sCity(t) {
  const t0 = L.world.start + 4;
  city(t, t0);
  flyer(t, t0 + 0.2, 70, 1, 1.4, '#3cf0ff'); flyer(t, t0 + 1.4, 110, -1, 1, '#ff4fd8'); flyer(t, t0 + 3, 54, -1, 1.7, '#ffd23c'); flyer(t, t0 + 5, 96, 1, 1.2, '#7dff3c');
  if (t < L.case.start - 0.3) { const o = easeOut(prog(t, t0 + 0.2, 0.25)); rect(0, 38, 356 * o, 50, INK, 0.8); rect(0, 38, 5 * o, 50, '#6dff8f'); }
  const word = (s, y, at) => { const n = Math.floor((t - at) * 22); if (n > 0 && t < L.case.start - 0.3) text(s.slice(0, n), 18, y, { k: 2, color: '#6dff8f', shadow: '#02210c' }); };
  word('ROBOTOWN', 44, t0 + 0.4); word('BUILT BY ROBOTS, FOR ROBOTS', 66, t0 + 0.9);
  letterbox(1);
  narrate(t, 7);
  flash(t, t0, 0.3);
}
function sCase(t) {
  const s = L.case.start, reveal = s + 4.15, eyes = s + 2.75;
  city(t, L.world.start + 4);
  const lit = t >= reveal;
  if (!lit) tint('#3a1a5c', 0.55 * prog(t, s - 0.6, 0.8));
  const k = easeOut(prog(t, s - 0.6, 0.9));
  const x = lerp(760, 470, k), top = lerp(40, 34, prog(t, s, 5));
  figure('jinxie', x, top, 470, lit ? {} : { shape: '#12082a' });
  if (!lit) figure('jinxie', x, top, 470, { alpha: 0.12 });
  if (t >= eyes && t < reveal) {       // a strip across the screen: just the eyes
    const o = easeOut(prog(t, eyes, 0.18)), hh = 88 * o, y = 128 - hh / 2;
    g.save(); g.beginPath(); g.rect(0, y, W, hh); g.clip();
    fill('#2a0b3e'); bands(t, '#ff4fd8', 0.3, 60, 26, 420);
    portrait('jinxie', 'determined', lerp(420, 320, easeOut(prog(t, eyes, 0.5))) - (t - eyes) * 10, 128 + 330, 640);
    g.restore();
    rect(0, y - 3, W, 3, '#ffffff'); rect(0, y + hh, W, 3, '#ffffff'); rect(0, y - 5, W, 2, '#ff4fd8'); rect(0, y + hh + 3, W, 2, '#ff4fd8');
  }
  letterbox(1 - easeOut(prog(t, s - 0.45, 0.3)));
  dialog('case', t, lit ? 'determined' : t < eyes ? 'sly' : 'smug');
  flash(t, reveal, 0.35);
}

// ---------- 2. the call ----------
function sAlert(t) {
  const s = L.alert.start, a = s - 0.95;
  const [sx, sy] = shake(t, a, 0.4, 5);
  g.save(); g.translate(sx, sy);
  cover('casefile', 1.08 + (t - a) * 0.01, 0.6, 0.4);
  g.restore();
  const pulse = 0.5 + 0.5 * Math.cos((t - a) * Math.PI * 2 / 0.64);
  tint('#ff1f4b', 0.35 + 0.4 * pulse);
  const band = (y, dir) => {
    rect(0, y, W, 26, '#1a0008', 0.85); rect(0, y, W, 2, '#ff3b5c'); rect(0, y + 24, W, 2, '#ff3b5c');
    const o = ((t - a) * 150 * dir) % 156;
    for (let x = -312 + o; x < W + 160; x += 156) text('ALERT ///', x, y + 6, { k: 2, color: '#ff5c78' });
  };
  band(20, 1); band(228, -1);
  if (t > s + 0.9) {     // the signal, on a hologram screen
    const k = easeOut(prog(t, s + 0.9, 0.25)), w = 300 * k;
    panel(W / 2 - w / 2, 62, w, 150, '#ff5c78', '#20030f', 0.85);
    if (k >= 1) {
      g.strokeStyle = '#ffb3c1'; g.lineWidth = 2; g.beginPath();
      for (let x = 0; x < 276; x += 2) { const amp = 34 * Math.abs(Math.sin(x * 0.03 + t * 2)) * (0.4 + rnd(Math.floor(x / 6) + Math.floor(t * 12)) * 0.6); const y = 132 + Math.sin(x * 0.45 + t * 26) * amp; if (x) g.lineTo(184 + x - 2, y); else g.moveTo(182, y); }
      g.stroke();
      text('ENCRYPTED SIGNAL', W / 2, 76, { k: 2, color: '#ffffff', align: 'center' });
      text(Array.from({ length: 24 }, (_, i) => '0123456789ABCDEF'[Math.floor(rnd(i + Math.floor(t * 14) * 31) * 16)]).join(''), W / 2, 188, { k: 1, color: '#ff8fa3', align: 'center' });
    }
  }
  dialog('alert', t, 'attentive', { lead: 0.2 });
  flash(t, a, 0.2, '#ff3355');
}
function sRoll(t) {
  const s = L.rollcall.start;
  fill('#3b0a4a'); bands(t, '#ff4fd8', 0.35, 110, 55, 500); speedLines(t, '#ffd6f4', 330, 130);
  const [sx, sy] = shake(t, s + 0.05, 0.35, 7);
  const m = mouthAt(L.rollcall.env, s, t);
  const k = easeOut(prog(t, s - 0.2, 0.25));
  portrait('jinxie', t < s + 1.25 ? 'determined' : 'grin', 320 + sx, 330 + sy + (1 - k) * 200, 340 + 12 * prog(t, s, 3.4), m);
  dialog('rollcall', t, 'grin', { face: false, lead: 0.1 });
  if (t > L.rollcall.end) rect(0, 0, W * easeIn(prog(t, L.rollcall.end, 0.12)), H, '#ffffff');
  flash(t, s - 0.2, 0.25);
}

// ---------- 3. roll call: one card each ----------
const CARD = {
  jinxie: { bg: 'deltahack', z: [1.1, .5, .2], h: 480, top: 18, x: 150, role: 'LEAD DETECTIVE', tags: ['MASTER HACKER', 'CYBER-SLEUTH'], tint: '#7a2a9c', expr: ['wink_thumbsup', 'grin'], swap: 3.2 },
  hexie: { bg: 'doorcheck', z: [1.15, .75, .3], h: 470, top: 26, x: 156, role: 'THE BOUNCER', tags: ['GUARDS THE DOOR', 'PROTECTIVE SISTER'], tint: '#2a6f9c', expr: ['grin', 'determined'], swap: 2.1 },
  neuro: { bg: 'hub', z: [1.5, 1, .35], h: 440, top: 26, x: 160, role: 'THE SCOUT', tags: ['DEEJAY', 'RECORDS EVERYTHING'], tint: '#2c7a3c', expr: ['cool', 'grin'], swap: 3.3 },
  bates: { bg: 'casefile', z: [1.2, .9, .4], h: 262, top: 12, x: 152, role: 'DISPATCHER', tags: ['HOLOGRAM', 'EVIDENCE + NETWORKS'], tint: '#8a3a86', expr: ['calm', 'explaining'], swap: 2.3 },
  gideon: { bg: 'hub', z: [1.7, .7, .5], h: 520, top: 14, x: 160, role: 'THE MUSCLE', tags: ['CYBORG', 'THE NEW GUY'], tint: '#5a3a9c', expr: ['shy', 'determined'], swap: 3.6 },
};
function sCard(who, t) {
  const c = COLOR[who], d = CARD[who], line = L[who], t0 = line.start - 1, hit = t0 + 0.55;
  const [sx, sy] = shake(t, hit, 0.35, 8);
  g.save(); g.translate(sx, sy);
  cover(d.bg, d.z[0] + (t - t0) * 0.012, d.z[1], d.z[2]);
  tint(d.tint, 0.75); tint('#0b0618', 0.35);
  if (who === 'neuro') {            // the deejay gets his lights
    for (let i = 0; i < 26; i++) { const h = 20 + 120 * Math.abs(Math.sin(t * (5 + rnd(i) * 5) + i)); for (let y = 0; y < h; y += 8) rect(i * 25, H - 92 - y, 20, 5, y > 90 ? '#ff4fd8' : '#7dff3c', 0.4); }
  }
  // slanted colour slab behind the figure
  const k = easeOut(prog(t, t0 + 0.35, 0.25));
  g.fillStyle = rgba(c, 0.5); g.beginPath(); g.moveTo(lerp(-320, 60, k), 0); g.lineTo(lerp(-120, 290, k), 0); g.lineTo(lerp(-240, 200, k), H); g.lineTo(lerp(-440, -30, k), H); g.fill();
  g.save(); g.clip(); bands(t, '#ffffff', 0.16, 46, 14, 120); g.restore();
  // the name plate
  const n = prog(t, hit, 0.12);
  if (n > 0) {
    g.fillStyle = 'rgba(5,3,15,0.78)'; const pw = easeOut(prog(t, hit, 0.2));
    g.beginPath(); g.moveTo(W, 70); g.lineTo(lerp(W, 296, pw), 70); g.lineTo(lerp(W, 270, pw), 150); g.lineTo(W, 150); g.fill();
    rect(lerp(W, 296, pw), 68, W, 3, c); rect(lerp(W, 270, pw), 150, W, 3, c);
    big(NAMES[who], 462, 72, { size: 66, bottom: c, scale: lerp(2.6, 1, easeOut(n)), align: 'center' });
  }
  const type = (s, x, y, at, color, kk = 2) => { const m = Math.floor((t - at) * 34); if (m > 0) text(s.slice(0, m), x, y, { k: kk, color, shadow: '#000000' }); };
  type(d.role, 300, 164, hit + 0.25, '#ffffff');
  d.tags.forEach((s, i) => {
    const o = easeOut(prog(t, line.start + 0.7 + i * 0.35, 0.2)); if (o <= 0) return;
    const x = lerp(W, 300, o), y = 192 + i * 26; rect(x - 4, y - 4, textW(s, 2) + 26, 22, INK, 0.85); rect(x - 4, y - 4, 5, 22, c); text(s, x + 10, y, { k: 2, color: c });
  });
  // the character
  const bob = who === 'bates' ? Math.sin(t * 2.4) * 4 : 0;
  beamIn(who, prog(t, t0 + 0.02, 0.75), d.x + (t - t0) * 2, d.top + bob, d.h, c, { alpha: who === 'bates' ? 0.88 + 0.12 * Math.sin(t * 27) : 1 });
  g.restore();
  dialog(who, t, d.expr[t < line.start + d.swap ? 0 : 1], { lead: 0.2 });
  flash(t, t0, 0.14); flash(t, hit, 0.12, c, 0.3);
}

// ---------- 4. into the desktop ----------
function room(t) { cover('casefile', 1.1, 0.5 + 0.1 * Math.sin(t * 0.3), 0.3); tint('#c04ad8', 0.18, 'screen'); }
function lineup(t, k = 1) {
  [['neuro', 92, 300, 60], ['gideon', 205, 340, 28], ['hexie', 440, 300, 62], ['jinxie', 320, 330, 44]].forEach(([w, x, h, top], i) => figure(w, x, top + Math.round(Math.sin(t * 2.2 + i) * 1.2), h * k));
  figure('bates', 556, 62 + Math.sin(t * 2.4) * 4, 178 * k, { alpha: 0.9 + 0.1 * Math.sin(t * 27) });
}
function desktop(t) {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1a1150'); gr.addColorStop(0.62, '#6a2a8c'); gr.addColorStop(0.63, '#1b0f3c'); gr.addColorStop(1, '#0d0824');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ff8ac0'; g.beginPath(); g.arc(320, 226, 74, Math.PI, 0); g.fill();
  for (let i = 0; i < 6; i++) rect(240, 176 + i * 9, 160, 2 + i * 0.6, '#5c2783');
  g.strokeStyle = '#b04ae0'; g.lineWidth = 1; g.globalAlpha = 0.5;
  for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(320 + i * 22, 227); g.lineTo(320 + i * 95, H); g.stroke(); }
  for (let i = 0; i < 7; i++) { const y = 227 + ((i + (t * 0.6) % 1) ** 2) * 3; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.globalAlpha = 1;
}
function win(x, y, w, h, title, c = '#6a5ac0', bg = '#14102e') {
  rect(x + 4, y + 4, w, h, '#000000', 0.4); rect(x, y, w, h, bg); frame(x, y, w, h, c, 1); rect(x, y, w, 16, c);
  text(title, x + 6, y + 5, { color: '#ffffff' });
  ['#ffffff', '#ffffff', '#ff5c78'].forEach((b, i) => rect(x + w - 32 + i * 10, y + 5, 6, 6, b));
}
function sShack(t) {
  const s = L.shack.start, jump = s + 2.35;
  if (t < jump) {
    room(t); tint('#0b0618', 0.2);
    g.save(); g.translate(0, (1 - easeOut(prog(t, s - 0.6, 0.35))) * 60); lineup(t); g.restore();
    const k = easeOut(prog(t, s + 0.85, 0.3));       // the sign from the comic
    if (k > 0) { const y = lerp(-60, 16, k) + (k >= 1 ? Math.sin((t - s) * 9) * 2 * Math.exp(-(t - s - 1.1) * 3) : 0); panel(190, y, 260, 48, '#ff4fd8', '#8a16b8', 1); text('THE PACK SHACK', 320, y + 9, { k: 2, color: '#fff23c', shadow: '#3a0552', align: 'center' }); text('Enigmas Solved Within', 320, y + 31, { color: '#fff23c', align: 'center' }); }
  } else {
    desktop(t);
    const k = easeOut(prog(t, jump, 0.45)), x = lerp(0, 150, k), y = lerp(0, 30, k), z = lerp(1, 0.53, k);
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, W * z, H * z - 4); g.clip(); g.scale(z, z); room(t); tint('#0b0618', 0.2); g.restore();
    frame(x - 2, y - 2, W * z + 4, H * z + 2, '#ff4fd8', 2);
    if (k > 0.9) { rect(x - 2, y - 16, W * z + 4, 15, '#ff4fd8'); text('PACK SHACK', x + 6, y - 12, { color: '#ffffff' }); }
    // everyone hops out onto the desktop
    [['neuro', 60], ['gideon', 140], ['jinxie', 330], ['hexie', 500], ['bates', 582]].forEach(([w, tx], i) => {
      const j = easeInOut(prog(t, jump + 0.35 + i * 0.09, 0.5)), h = w === 'bates' ? 118 : { neuro: 180, gideon: 208, jinxie: 196, hexie: 184 }[w];
      if (j <= 0) return;
      const cx = lerp(330, tx, j), base = lerp(190, w === 'bates' ? 196 : 264, j) - Math.sin(j * Math.PI) * 60;
      figure(w, cx, base - h * lerp(0.4, 1, j), h * lerp(0.4, 1, j), { alpha: w === 'bates' ? 0.9 : 1 });
    });
  }
  dialog('shack', t, t < jump ? 'grin' : 'cheering');
  flash(t, s - 0.65, 0.2); flash(t, jump, 0.25);
}

// ---------- 5. what they do ----------
const FEATURES = [
  { who: 'jinxie', title: 'CLAUDE CODE ALERTS', expr: ['hologram', 'cheering'], swap: 3.4 },
  { who: 'bates', title: 'SORTED NOTIFICATIONS', expr: ['attentive', 'explaining'], swap: 1.9 },
  { who: 'hexie', title: 'PHISHING WARNINGS', expr: ['serious', 'determined'], swap: 1.0 },
  { who: 'gideon', title: 'FOCUS MISSIONS', expr: ['calm', 'content'], swap: 2.5 },
  { who: 'neuro', title: 'DAILY WINS + GAMES', expr: ['grin', 'laughing'], swap: 2.2 },
];
function sSelect(i, t, from) {        // the stage-select screen
  const f = FEATURES[i], pick = L['f_' + f.who].start - 0.5;
  fill('#0c0830'); g.globalAlpha = 0.5; g.strokeStyle = '#3a2f9c'; g.lineWidth = 1;
  for (let x = -((t * 24) % 32); x < W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = (t * 24) % 32; y < H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.globalAlpha = 1;
  big('MEET YOUR CREW', 320, 26, { size: 36, bottom: '#3cf0ff', align: 'center' });
  FEATURES.forEach((q, n) => {
    const x = 18 + n * 122, y = 110, on = n === i && t >= pick, c = COLOR[q.who];
    const o = i ? 1 : easeOut(prog(t, from + n * 0.07, 0.25)); if (o <= 0) return;
    const yy = y + (1 - o) * 240;
    panel(x, yy, 114, 126, on && Math.floor(t * 6) % 2 ? '#ffffff' : c, '#1a1246');
    g.save(); g.beginPath(); g.rect(x + 4, yy + 4, 106, 100); g.clip(); rect(x + 4, yy + 4, 106, 118, rgba(c, 0.25)); portrait(q.who, on ? q.expr[1] : q.expr[0], x + 57, yy + (q.who === 'bates' ? 104 : 112), q.who === 'bates' ? 104 : 122); g.restore();
    rect(x + 3, yy + 103, 108, 20, INK, 0.9); text(NAMES[q.who], x + 57, yy + 106, { k: 2, color: c, align: 'center' });
    if (n < i) { text('✓', x + 92, yy + 10, { k: 2, color: '#ffffff', shadow: '#000' }); }
    if (!on && t >= pick) rect(x, yy, 114, 126, '#0c0830', 0.55);
    if (on) { frame(x - 5, yy - 5, 124, 136, '#fff23c', 3); }
  });
  text(t >= pick ? f.title : 'WHAT CAN THEY DO FOR YOU?', 320, 276, { k: 2, color: t >= pick ? '#fff23c' : '#c9c0ff', shadow: '#000', align: 'center' });
  if (i === 0) flash(t, from, 0.2);
}
function header(i, t, t0) {
  const f = FEATURES[i], c = COLOR[f.who], k = easeOut(prog(t, t0, 0.25)), w = textW(f.title, 2) + 74;
  g.fillStyle = INK; g.beginPath(); g.moveTo(-10, 12); g.lineTo(lerp(-w, w, k) + 12, 12); g.lineTo(lerp(-w, w, k) - 4, 40); g.lineTo(-10, 40); g.fill();
  rect(0, 38, lerp(0, w, k) - 4, 3, c);
  text('0' + (i + 1), lerp(-w, 14, k), 19, { k: 2, color: c }); text(f.title, lerp(-w, 50, k), 19, { k: 2, color: '#ffffff' });
}
function card(x, y, w, c, title, body, k = 2) {
  panel(x, y, w, body ? 54 : 28, c, '#191338', 1);
  rect(x + 10, y + 10, k * 5, k * 5, c); text(title, x + (k > 1 ? 28 : 24), y + 10, { k, color: '#ffffff' });
  if (body) text(body, x + 28, y + 31, { k, color: '#c9c0ff' });
}
function fJinxie(t, s) {
  win(24, 56, 372, 196, 'Claude Code', '#5a4fb0', '#0b0a18');
  const rows = [['> build me a time machine', 0, '#ffffff'], ['  Reading 12 files...', 0.3, '#8f8ab8'], ['  Editing flux.js', 0.6, '#8f8ab8'], ['? Allow running the tests?', 1.0, '#fff23c'], ['> yes', 1.9, '#ffffff'], ['  142 tests passed', 2.3, '#7dff3c'], ['✓ Done.', 2.7, '#7dff3c']];
  rows.forEach(([r, at, c], i) => { const n = Math.floor((t - s - at + 0.1) * 60); if (n > 0) text(r.slice(0, n), 34, 84 + i * 22, { k: 2, color: c }); });
  figure('jinxie', 520, 50 + Math.sin(t * 2.5) * 2, 420);
  const pop = (at, off, y, c, a, b) => { const k = t < s + at || t > s + off ? 0 : overshoot(prog(t, s + at, 0.22)); if (k > 0) card(lerp(460, 116, k), y, 304, c, a, b); };
  pop(1.15, 2.2, 186, '#fff23c', 'CLAUDE NEEDS AN ANSWER', 'Can I run the tests?');
  pop(2.75, 99, 96, '#7dff3c', 'JOB FINISHED', 'Your build is ready!');
  if (t > s + 3.5) for (let i = 0; i < 3; i++) { const r = ((t - s - 3.5) * 1.6 + i / 3) % 1; g.strokeStyle = rgba('#ff4fd8', 1 - r); g.lineWidth = 3; g.beginPath(); g.arc(520, 118, 40 + r * 90, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(520, 118, 40 + r * 90, Math.PI - 0.9, Math.PI + 0.9); g.stroke(); }
}
function fBates(t, s) {
  panel(24, 58, 176, 194, '#ff5c78', '#1d0a20', 0.9); text('NEEDS YOU NOW', 112, 65, { k: 2, color: '#ff8fa3', align: 'center' });
  panel(430, 58, 186, 194, '#3cf0ff', '#0a1830', 0.9); text('NEXT DEBRIEF', 523, 65, { k: 2, color: '#9fefff', align: 'center' });
  figure('bates_explain', 316, 92 + Math.sin(t * 2.4) * 3, 172, { alpha: 0.88 + 0.12 * Math.sin(t * 27) });
  const items = [['Mom: call me!', 0], ['50% off socks', 1], ['Meeting in 5 min', 0], ['App updated', 1], ['New follower', 1], ['Weekly digest', 1]];
  const cnt = [0, 0];
  items.forEach(([title, side], i) => {
    const at = s + 0.35 + i * 0.6 - 0.45, k = prog(t, at, 0.75), slot = cnt[side]++;
    if (k <= 0) return;
    const tx = side ? 438 : 32, ty = 88 + slot * 40, w = side ? 170 : 160;
    const x = k < 0.5 ? 236 : lerp(236, tx, easeInOut((k - 0.5) * 2)), y = k < 0.5 ? lerp(-40, 62, easeOut(k * 2)) : lerp(62, ty, easeInOut((k - 0.5) * 2));
    card(x, y, w, side ? '#3cf0ff' : '#ff5c78', title, null, 1);
  });
}
function fHexie(t, s) {
  win(24, 56, 390, 196, 'Mail', '#5a4fb0', '#f1eefc');
  rect(36, 82, 366, 30, '#dcd4f7'); text('From: Totally Real Bank', 44, 86, { color: '#3a2f6c' }); text('totally-real@b4nk.zz', 44, 99, { color: '#8a80b8' });
  text('YOU WON A YACHT!!!', 219, 126, { k: 2, color: '#c0186c', align: 'center' });
  text('Just confirm your password to claim it.', 219, 152, { color: '#3a2f6c', align: 'center' });
  rect(144, 172, 150, 30, '#e0246c'); rect(144, 199, 150, 3, '#8c0c40'); text('CLAIM NOW', 219, 180, { k: 2, color: '#ffffff', align: 'center' });
  const hit = s + 1.35, [sx, sy] = shake(t, hit, 0.4, 7), stop = easeInOut(prog(t, s - 0.1, 1.3));
  g.save(); g.translate(sx, sy);
  const x = lerp(700, 505, easeOut(prog(t, hit - 0.18, 0.2)));
  if (t > hit) {
    rect(24, 56, 390, 196, '#ff1f4b', 0.22);
    g.save(); g.translate(219, 158); g.rotate(-0.16); g.translate(-219, -158); const k = lerp(2.4, 1, easeOut(prog(t, hit, 0.13)));
    big('PHISHY!', 219, 118, { size: 64, top: '#fff23c', bottom: '#ff5c3c', scale: k, align: 'center' }); g.restore();
  }
  figure('hexie', x, 46, 420);
  g.restore();
  cursor(lerp(390, t > hit ? 330 : 236, stop) + (t > hit ? easeOut(prog(t, hit, 0.25)) * 34 : 0), lerp(246, 190, stop) + (t > hit ? easeOut(prog(t, hit, 0.25)) * 34 : 0));
  if (t > s + 2.6) { const k = overshoot(prog(t, s + 2.6, 0.22)); card(lerp(-320, 36, k), 196, 304, '#3cf0ff', 'BLOCKED BY THE BOUNCER', "Don't click that one!"); }
}
function fGideon(t, s) {
  const k = clamp((t - s) / 3.9), left = Math.round(lerp(1500, 0, easeInOut(k)));
  panel(24, 58, 236, 194, '#b07cff', '#140d30', 0.92); text('FOCUS MISSION', 142, 72, { k: 2, color: '#d9c2ff', align: 'center' });
  g.lineWidth = 9; g.strokeStyle = '#33246b'; g.beginPath(); g.arc(142, 160, 58, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#b07cff'; g.beginPath(); g.arc(142, 160, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * easeInOut(k)); g.stroke();
  text(`${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`, 143, 150, { k: 3, color: '#ffffff', align: 'center' });
  text(left ? 'STAY ON TARGET' : 'MISSION COMPLETE', 142, 232, { color: '#7dff3c', align: 'center' });
  // notifications bounce off him
  for (let i = 0; i < 5; i++) {
    const a = s + 0.7 + i * 0.42, j = prog(t, a, 0.7); if (j <= 0 || j >= 1) continue;
    const y0 = 76 + (i * 53) % 130, x = j < 0.5 ? lerp(700, 512, j * 2) : lerp(512, 720, (j - 0.5) * 2), y = j < 0.5 ? y0 : y0 - Math.sin((j - 0.5) * Math.PI) * 60;
    g.save(); g.translate(x, y); g.rotate(j < 0.5 ? 0 : (j - 0.5) * 3); panel(-30, -11, 60, 22, '#8a80b8', '#241b48', 1); rect(-22, -4, 8, 8, '#ff5c78'); rect(-10, -3, 30, 2, '#ffffff'); rect(-10, 2, 22, 2, '#c9c0ff'); g.restore();
    if (Math.abs(j - 0.5) < 0.12) { g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(380, 160, 134, -0.9, 0.9); g.stroke(); }
  }
  g.strokeStyle = rgba('#b07cff', 0.45 + 0.2 * Math.sin(t * 8)); g.lineWidth = 4; g.beginPath(); g.arc(380, 160, 134, -1.1, 1.1); g.stroke();
  figure('gideon', 380, 44, 460);
  if (t > s + 2.6) { const o = easeOut(prog(t, s + 2.6, 0.25)), x = lerp(660, 506, o); panel(x, 196, 110, 52, '#7dff3c', '#0d1f14', 0.95); text('BATTERY 82%', x + 55, 204, { color: '#ffffff', align: 'center' }); frame(x + 18, 218, 68, 20, '#ffffff', 2); rect(x + 86, 223, 4, 10, '#ffffff'); for (let i = 0; i < 5; i++) if (t > s + 2.8 + i * 0.09) rect(x + 22 + i * 12, 222, 9, 12, '#7dff3c'); }
}
function fNeuro(t, s) {
  const play = s + 2.95;
  for (let i = 0; i < 26; i++) { const h = 14 + 80 * Math.abs(Math.sin(t * (5 + rnd(i) * 5) + i)); for (let y = 0; y < h; y += 8) rect(i * 25, BOX_Y - 8 - y, 20, 5, '#7dff3c', 0.22); }
  if (t < play) {
    panel(24, 56, 350, 196, '#7dff3c', '#0d1f14', 0.93); text("TODAY'S WINS", 199, 68, { k: 2, color: '#7dff3c', align: 'center' });
    [['Jobs finished', 9], ['Questions answered', 14], ['Scams dodged', 3], ['Focus missions', 2]].forEach(([r, n], i) => { const at = s + 0.4 + i * 0.4, k = easeOut(prog(t, at, 0.4)); if (k <= 0) return; text('✓', 40, 98 + i * 36, { k: 2, color: '#fff23c' }); text(r, 62, 98 + i * 36, { k: 2, color: '#ffffff' }); text(Math.round(n * k), 356, 98 + i * 36, { k: 2, color: '#fff23c', align: 'right' }); });
  } else {
    [['casefile', 'CASE FILE', '#ff4fd8'], ['deltahack', 'DELTA HACK', '#3cf0ff'], ['doorcheck', 'DOOR CHECK', '#ffd23c']].forEach(([im, name, c], i) => {
      const k = overshoot(prog(t, play + i * 0.09, 0.22)); if (k <= 0) return; const x = 24 + i * 130, y = lerp(280, 104, k);
      panel(x, y, 120, 98, c, '#0b0618', 1); g.drawImage(IMG[im], x + 5, y + 5, 110, 62); text(name, x + 60, y + 78, { color: '#ffffff', align: 'center' });
    });
    big('GAME TIME!', 210, 48, { size: 34, bottom: '#7dff3c', scale: lerp(2, 1, easeOut(prog(t, play, 0.12))), align: 'center' });
  }
  figure('neuro', 522, 40 + Math.abs(Math.sin(t * 8.8)) * -4, 420);
  flash(t, play, 0.15, '#7dff3c');
}
const DEMO = [fJinxie, fBates, fHexie, fGideon, fNeuro];
function sFeature(i, t, t0) {
  const f = FEATURES[i], line = L['f_' + f.who];
  desktop(t); tint('#0b0618', 0.35); bands(t, COLOR[f.who], 0.1, 120, 50, 60);
  DEMO[i](t, line.start);
  header(i, t, t0);
  dialog('f_' + f.who, t, f.expr[t < line.start + f.swap ? 0 : 1], { lead: 0.1 });
  flash(t, t0, 0.15, COLOR[f.who]);
}

// ---------- 6. over to you ----------
function sStart(t, t0) {
  const s = L.start.start, click = s + 0.75;
  desktop(t); figure('jinxie', 250, 44, 440);
  const items = ['Say hi', 'Debrief now', 'Start a focus mission', 'Play with the Pack', 'Play the story intro', 'Options...'];
  const k = easeOut(prog(t, click, 0.15)), mx = 330, my = 66;
  if (k > 0) {
    const h = (items.length * 26 + 14) * k; rect(mx + 5, my + 5, 280, h, '#000', 0.45); rect(mx, my, 280, h, '#191338'); frame(mx, my, 280, h, '#ff4fd8', 2);
    if (k >= 1) { const hot = Math.min(items.length - 1, Math.floor(Math.max(0, t - click - 0.35) / 0.24)); items.forEach((r, i) => { if (i === hot) rect(mx + 4, my + 6 + i * 26, 272, 24, '#ff4fd8'); text(r, mx + 16, my + 11 + i * 26, { k: 2, color: i === hot ? '#ffffff' : '#d8d0ff' }); }); }
    const j = Math.min(items.length - 1, Math.max(0, t - click - 0.35) / 0.24); cursor(mx + 230 * easeOut(prog(t, click + 0.15, 0.3)) - 14, my - 2 + Math.max(0, Math.floor(j)) * 26 * prog(t, click + 0.3, 0.1) + 14);
  } else cursor(lerp(560, mx - 14, easeInOut(prog(t, t0, click - t0 - 0.1))), lerp(230, my + 12, easeInOut(prog(t, t0, click - t0 - 0.1))));
  if (t > click - 0.05 && t < click + 0.3) { const r = prog(t, click - 0.05, 0.35); g.strokeStyle = rgba('#ffffff', 1 - r); g.lineWidth = 3; g.beginPath(); g.arc(mx - 12, my + 14, 6 + r * 34, 0, Math.PI * 2); g.stroke(); }
  dialog('start', t, t < s + 2.2 ? 'grin' : 'wink_thumbsup', { lead: 0.2 });
  flash(t, t0, 0.18);
}

// ---------- 7. all together ----------
function sFinale(t, t0) {
  const s = L.fin.start, hit = s + 1.8;
  if (t < hit) {
    cover('hub', 1.25 + (t - t0) * 0.02, 0.6, 0.2); tint('#5a1a8c', 0.45); speedLines(t, '#ffffff', 320, 150, 26);
    const [sx, sy] = shake(t, t0 + 0.55, 0.3, 5); g.save(); g.translate(sx, sy);
    [['neuro', 78, 300, 62], ['gideon', 198, 372, 24], ['bates', 552, 196, 56], ['hexie', 446, 318, 54], ['jinxie', 322, 372, 34]].forEach(([w, x, h, top], i) => {
      const n = L.fin.envs[w], m = mouthAt(n, s, t);
      beamIn(w, prog(t, t0 + i * 0.05, 0.55), x, top - (m ? 3 : 0) + (w === 'bates' ? Math.sin(t * 2.4) * 4 : 0), h, COLOR[w]);
    });
    g.restore();
    const o = easeOut(prog(t, s - 0.1, 0.2)); rect(0, 300, W, 48 * o, INK, 0.85); rect(0, 298, W, 3 * o, '#ff4fd8'); rect(0, 298 + 48 * o, W, 3 * o, '#3cf0ff');
    if (o >= 1) typed({ ...L.fin, words: L.fin.words.map(([w, a]) => [w.toUpperCase(), a]) }, t, W / 2, 312, { k: 3, max: 60, align: 'center', color: '#ffffff' });
    flash(t, t0, 0.2);
    return;
  }
  // the title card
  const [sx, sy] = shake(t, hit, 0.5, 9);
  fill('#07040f'); stars(t, 20, 90, 9); bands(t, '#5a1a8c', 0.25, 130, 60, 40);
  const z = lerp(1.5, 1, easeOut(prog(t, hit, 0.22))), w = 640 * z, h = w / 3, y = 160 - h / 2;
  g.save(); g.translate(sx, sy); g.drawImage(IMG.title, 320 - w / 2, y, w, h);
  if (z === 1) { const p = prog(t, hit + 0.5, 0.7); if (p > 0 && p < 1) { g.save(); g.beginPath(); g.rect(0, y, W, h); g.clip(); g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(255,255,255,0.45)'; const x = lerp(-160, W + 60, p); g.beginPath(); g.moveTo(x + 70, y); g.lineTo(x + 130, y); g.lineTo(x + 60, y + h); g.lineTo(x, y + h); g.fill(); g.restore(); } }
  rect(0, y - 4, W, 3, '#ff4fd8'); rect(0, y + h + 1, W, 3, '#3cf0ff');
  g.restore();
  text('THE GADGET PACK HAS GOT YOUR BACK!', 320, 292, { k: 3, color: '#ffffff', shadow: '#ff4fd8', align: 'center' });
  flash(t, hit, 0.45);
  fill('#000', prog(t, TL.total - 0.55, 0.45));
}

// ---------- the running order ----------
let SHOTS;
function plan() {
  L = Object.fromEntries(TL.lines.map((l) => [l.id, l]));
  const cityAt = L.world.start + 4;
  SHOTS = [[0, sPlanet], [cityAt, sCity], [L.case.start - 0.6, sCase], [L.alert.start - 0.95, sAlert], [L.rollcall.start - 0.2, sRoll]];
  for (const w of TEAM) SHOTS.push([L[w].start - 1, (t) => sCard(w, t)]);
  SHOTS.push([L.shack.start - 0.65, sShack]);
  let end = L.shack.end + 0.3;
  FEATURES.forEach((f, i) => {
    const from = end, t0 = L['f_' + f.who].start - 0.12;
    SHOTS.push([from, (t) => sSelect(i, t, from)], [t0, (t) => sFeature(i, t, t0)]);
    end = L['f_' + f.who].end + 0.08;
  });
  const st = end, fi = L.fin.start - 0.75;
  SHOTS.push([st, (t) => sStart(t, st)], [fi, (t) => sFinale(t, fi)]);
}
function draw(t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  let shot = SHOTS[0];
  for (const s of SHOTS) if (t >= s[0] - 1e-6) shot = s;
  shot[1](t);
}
