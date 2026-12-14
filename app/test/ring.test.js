// Quick-start gadget ring: the four gadgets, what the main process accepts, and the layouts.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const RING = require('../renderer/ring');
const { CAST, PACK_ORDER } = require('../cast/cast');
const root = path.join(__dirname, '..');
const ids = Object.keys(CAST);

assert.deepStrictEqual(RING.ACTIONS, ['play', 'lead', 'briefing', 'recap', 'options']);
assert.strictEqual(RING.GADGETS.find((g) => g.id === 'briefing').member, 'bates');
assert.strictEqual(RING.GADGETS.find((g) => g.id === 'recap').member, 'neuro');
for (const g of RING.GADGETS) if (g.member) assert(CAST[g.member], g.member);

// only known actions, and a lead swap only to a real member
assert(RING.validAction({ action: 'play' }, ids));
assert(RING.validAction({ action: 'recap' }, ids));
assert(RING.validAction({ action: 'options' }, ids));
assert(RING.validAction({ action: 'lead', id: 'gideon' }, ids));
assert(!RING.validAction({ action: 'lead', id: 'nobody' }, ids));
assert(!RING.validAction({ action: 'lead' }, ids));
assert(!RING.validAction({ action: 'quit' }, ids));
assert(!RING.validAction(null, ids));

// the arc stays on the stage and fans out on the side with room
for (const [W, hx] of [[420, 210], [780, 570], [1400, 1190], [1400, 120], [420, 380]]) {
  const head = { x: hx, y: 300 };
  const pts = RING.arcLayout(head, 170, W, 560);
  assert.strictEqual(pts.length, RING.GADGETS.length);
  for (const p of pts) assert(p.x >= 23 && p.x <= W - 23 && p.y >= 23 && p.y <= 537, JSON.stringify({ W, hx, p }));
  if (hx - 170 >= 27) assert(pts.every((p) => p.x <= hx), 'opens to the left when there is room');
  else if (W - hx > hx) assert(pts.every((p) => p.x >= hx), 'opens to the right near the left edge');
  // distinct spots
  assert.strictEqual(new Set(pts.map((p) => p.x + ',' + p.y)).size, RING.GADGETS.length);
}

// the lead-picker wheel fits even in the narrow lead-only window
for (const W of [420, 780, 1400]) {
  const L = RING.wheelLayout({ x: W - 40, y: 40 }, PACK_ORDER.length, W, 560);
  assert.strictEqual(L.spots.length, 5);
  for (const s of L.spots) assert(s.x - 35 >= 0 && s.x + 35 <= W && s.y - 35 >= 0 && s.y + 35 <= 560, JSON.stringify({ W, s }));
}

// wiring: the window loads ring.js before the renderer; main handles the actions and the hotkey
const html = fs.readFileSync(path.join(root, 'renderer', 'index2d.html'), 'utf8');
assert(html.indexOf('ring.js') > 0 && html.indexOf('ring.js') < html.indexOf('renderer-pack.js'));
assert(html.includes('id="ring"'));
const main = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
for (const s of ["ipcMain.on('ring:action'", "ipcMain.on('ring:pin'", 'globalShortcut.register(RING.HOTKEY', 'function setLead(', 'sendReaction(greeting(castSettings()))'])
  assert(main.includes(s), s);
const pre = fs.readFileSync(path.join(root, 'src', 'preload.js'), 'utf8');
for (const s of ['ringAction', 'ringPin', 'onRingOpen']) assert(pre.includes(s), s);
// every member has a recorded hello clip for the greeting after a swap
for (const id of ids) assert(fs.existsSync(path.join(root, 'voice', (id === 'jinxie' ? '' : id + '_') + 'hello_1.mp3')), id);

console.log('ring tests passed');
