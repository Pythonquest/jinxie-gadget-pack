// Mini-games: case data, recorded lines, game-time recap, packaging.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { CASES, LINES, allLines } = require('../games/game-data');
const { heldSummary } = require('../src/game-mode');
const { CAST } = require('../cast/cast');

const ids = new Set(Object.keys(CAST));
const root = path.join(__dirname, '..');

// ---- cases: "Robotown Case File XXXX:Name", a culprit among three suspects, four clues ----
assert.ok(CASES.length >= 5);
const nos = new Set();
for (const c of CASES) {
  assert.match(c.no, /^\d{4}$/, c.name);
  assert.ok(!nos.has(c.no), 'case numbers are unique'); nos.add(c.no);
  assert.ok(c.name && c.name.length > 3);
  assert.equal(c.suspects.length, 3, c.name);
  assert.ok(c.suspects.some((s) => s.id === c.culprit), c.name + " culprit is a suspect");
  assert.equal(c.clues.length, 4, c.name);
  for (const s of c.suspects) assert.ok(fs.existsSync(path.join(root, 'games', 'assets', 'art', s.art + '.png')), s.art);
}

// ---- every line: a real Pack member, a portrait face, a unique clip that is on disk ----
const lines = allLines();
const clips = new Set();
for (const l of lines) {
  assert.ok(ids.has(l.who), `${l.clip} speaker ${l.who}`);
  assert.match(l.clip, /^[a-z0-9_]+$/);
  assert.ok(!clips.has(l.clip), 'duplicate clip ' + l.clip); clips.add(l.clip);
  assert.ok(l.text && l.text.length < 200, l.clip);
  assert.ok(fs.existsSync(path.join(root, 'voice', l.clip + '.mp3')), 'recorded: ' + l.clip);
}
assert.equal(lines.length, 65);
// every Pack member opens game time with their own line
assert.deepStrictEqual(LINES.hubHello.map((l) => l.who).concat(LINES.hubPaused.who).sort(), ['bates', 'gideon', 'hexie', 'jinxie', 'neuro']);
for (const k of ['hubHello', 'hubBye', 'cfWrong', 'cfRight', 'dhStart', 'dhClear']) assert.ok(Array.isArray(LINES[k]) && LINES[k].length >= 2, k);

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
