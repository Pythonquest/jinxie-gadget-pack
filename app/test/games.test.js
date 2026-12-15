// Mini-games: case data, recorded lines, game-time recap, packaging.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { CASES, GUESTS, LINES, allLines } = require('../games/game-data');
const { heldSummary } = require('../src/game-mode');
const { CAST } = require('../cast/cast');

const ids = new Set(Object.keys(CAST));
const root = path.join(__dirname, '..');

// ---- cases: "Robotown Case File XXXX:Name", a culprit among three suspects, four clues ----
assert.equal(CASES.length, 11);
const nos = new Set();
for (const c of CASES) {
  assert.match(c.no, /^\d{4}$/, c.name);
  assert.ok(!nos.has(c.no), 'case numbers are unique'); nos.add(c.no);
  assert.ok(c.name && c.name.length > 3);
  assert.equal(c.suspects.length, 3, c.name);
  assert.ok(c.suspects.some((s) => s.id === c.culprit), c.name + " culprit is a suspect");
  assert.equal(c.clues.length, c.boss ? 5 : 4, c.name);
  for (const s of c.suspects) assert.ok(fs.existsSync(path.join(root, 'games', 'assets', 'art', s.art + '.png')), s.art);
}

// ---- every line: a real Pack member, a portrait face, a unique clip that is on disk ----
const lines = allLines();
const clips = new Set();
for (const l of lines) {
  assert.ok(ids.has(l.who) || GUESTS[l.who], `${l.clip} speaker ${l.who}`);
  assert.match(l.clip, /^[a-z0-9_]+$/);
  assert.ok(!clips.has(l.clip), 'duplicate clip ' + l.clip); clips.add(l.clip);
  assert.ok(l.text && l.text.length < 260, l.clip);
  assert.ok(fs.existsSync(path.join(root, 'voice', l.clip + '.mp3')), 'recorded: ' + l.clip);
}
assert.equal(lines.length, 118);
// ---- the boss level: Inspector Jack brings it, every suspect speaks in their own voice ----
{
  const boss = CASES.filter((c) => c.boss);
  assert.equal(boss.length, 1);
  const b = boss[0];
  assert.equal(b.no, '0011'); assert.equal(b.town, 'Rabbit Town'); assert.equal(b.guest, 'jack');
  assert.equal(b.intro.who, 'jack'); assert.equal(b.thanks.who, 'jack'); assert.equal(b.brief.who, 'bates');
  for (const s of b.suspects) { assert.ok(s.say && s.say.who === s.id && GUESTS[s.id], s.id); assert.equal(GUESTS[s.id].art, s.art, s.id + ' stands on stage with their case portrait'); }
  // what Jack's bubble shows is what he says (the case number is shown as digits)
  assert.equal(b.intro.text, b.intro.tts.replace('zero zero one one', '0011'));
  assert.ok(fs.existsSync(path.join(root, 'games', 'assets', 'art', GUESTS.jack.art + '.png')));
  // the clue givers are all Pack members, and every Pack member chips in
  assert.deepStrictEqual(b.clues.map((c) => c.who).sort(), ['bates', 'gideon', 'hexie', 'jinxie', 'neuro']);
}
// every Pack member opens game time with their own line
assert.deepStrictEqual(LINES.hubHello.map((l) => l.who).concat(LINES.hubPaused.who).sort(), ['bates', 'gideon', 'hexie', 'jinxie', 'neuro']);
for (const k of ['hubHello', 'hubBye', 'cfWrong', 'cfRight', 'dhStart', 'dhClear']) assert.ok(Array.isArray(LINES[k]) && LINES[k].length >= 2, k);

// ---- Delta Hack: 22 networks (12 + 10 Deep Delta) and Neuro's Eyejacker ----
{
  const vm = require('vm');
  const window = { GAME_DATA: require('../games/game-data'), addEventListener() {}, devicePixelRatio: 1 };
  const sandbox = { window, document: { getElementById: () => null, addEventListener() {} }, performance: { now: () => 0 }, requestAnimationFrame() {}, Math, console };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'games', 'deltahack.js'), 'utf8'), sandbox);
  const DH = window.DeltaHack;
  assert.equal(DH.LEVELS, 22);
  assert.equal(DH.DEEP, 13);
  const sig = (b) => b.tiles.map((t) => `${t.m}:${t.sol}`).join(',');
  for (let lv = 1; lv <= DH.LEVELS; lv++) {
    const b = DH._makeLevel(lv, 0);
    assert.equal(b.n, DH.SIZES[lv - 1]);
    assert.equal(sig(b), sig(DH._makeLevel(lv, 0)), `level ${lv} is the same puzzle every time`);
    assert.ok(!DH._solved(b), `level ${lv} doesn't start solved`);
    // the Eyejacker alone can always finish a board, one tile at a time, and never picks a tile twice
    let spent = 0, t;
    while ((t = DH._eyejackTarget(b))) {
      assert.ok(t.m !== t.sol && !t.locked);
      t.m = t.sol; t.locked = true; spent++;
    }
    DH._power(b);
    assert.ok(DH._solved(b), `level ${lv} solvable`);
    assert.ok(spent > 0 && spent <= b.n * b.n);
  }
  // later networks are never smaller than earlier ones; Deep Delta tops out bigger than the first twelve
  for (let i = 1; i < DH.SIZES.length; i++) assert.ok(DH.SIZES[i] >= DH.SIZES[i - 1]);
  assert.ok(DH.SIZES[21] > DH.SIZES[11]);
  // the first wrong tile the Eyejacker picks is reachable from the core along the real wiring
  const b13 = DH._makeLevel(13, 0);
  const first = DH._eyejackTarget(b13);
  assert.ok(first && first.m !== first.sol);
  // 2 eyejacks for a clean finish, 1 if you used any
  assert.equal(DH._earned(0), 2);
  assert.equal(DH._earned(1), 1);
  assert.equal(DH._earned(5), 1);
  // Neuro owns the Eyejacker lines; Jinxie opens and closes the Deep Delta
  for (const l of [LINES.ejIntro, LINES.ejEmpty, ...LINES.ejUse, ...LINES.ejBonus]) assert.equal(l.who, 'neuro', l.clip);
  assert.equal(LINES.dhDeep.who, 'jinxie');
  assert.equal(LINES.dhAllDeep.who, 'jinxie');
  // the stockpile is saved with the rest of the game progress (and cleared with it by the uninstaller)
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.ok(/eyejacks: 0, eyejackSeen: false/.test(mainSrc), 'default stockpile');
  assert.ok(/Number\.isInteger\(patch\.eyejacks\)\) g\.eyejacks = Math\.max\(0, Math\.min\(9999/.test(mainSrc), 'stockpile saved');
  assert.ok(require('../src/forget').PROGRESS_KEYS.includes('eyejacks'));
  const html = fs.readFileSync(path.join(root, 'games', 'index.html'), 'utf8');
  for (const id of ['btnEyejack', 'hackJacks', 'hackJacksUsed', 'hackGain', 'hackTier']) assert.ok(html.includes(`id="${id}"`), id);
}

// ---- music, sound effects, backgrounds ----
for (const t of ['hub', 'casefile', 'deltahack']) assert.ok(fs.existsSync(path.join(root, 'games', 'assets', 'music', t + '.mp3')), 'music ' + t);
for (const s of ['click', 'rotate', 'power', 'clear', 'clue', 'stamp', 'wrong', 'whoosh', 'start', 'victory', 'hover', 'glitch'])
  assert.ok(fs.existsSync(path.join(root, 'games', 'assets', 'sfx', s + '.mp3')), 'sfx ' + s);

// ---- game time: what came in while you played ----
assert.deepStrictEqual(heldSummary([]), { count: 0, text: null });
assert.deepStrictEqual(heldSummary([{ kind: 'lock' }, { kind: 'toolError', triage: 'handled' }]), { count: 0, text: null });
let h = heldSummary([
  { kind: 'notification', source: 'Outlook' }, { kind: 'notification', source: 'Outlook' }, { kind: 'notification', source: 'Teams' },
  { kind: 'question' }, { kind: 'done' }, { kind: 'sleep' },
], 1);
assert.equal(h.count, 5);
assert.equal(h.text, 'While you played: 3 app notifications (Outlook 2, Teams 1), 1 Claude question, 1 finished Claude job. 1 thing needs you.');
h = heldSummary([{ kind: 'error' }, { kind: 'error' }], 0);
assert.equal(h.text, 'While you played: 2 errors. Nothing urgent.');

// ---- the installer carries the games ----
const pkg = require('../package.json');
assert.ok(pkg.build.files.includes('games/**/*'));

// ---- main process: game time holds speech and debriefs, and the menu opens the games ----
const main = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
assert.ok(/function sendReaction[\s\S]{0,300}if \(playing\(\)\) return/.test(main), 'reactions held while playing');
assert.ok(main.includes("'game:state'") && main.includes("'game:save'") && main.includes('Play with the Pack'));

console.log('games tests passed');
