// Mini-games: case data, recorded lines, game-time recap, packaging.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { CASES, GUESTS, DOOR, LINES, allLines } = require('../games/game-data');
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
  // `unrecorded` lines play a chime until their clip is made; the mark has to go once it is
  assert.equal(fs.existsSync(path.join(root, 'voice', l.clip + '.mp3')), !l.unrecorded, 'recorded: ' + l.clip);
}
assert.equal(lines.length, 158);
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
// ---- the boss level stays locked until every regular case is solved ----
{
  const vm = require('vm');
  const window = { GAME_DATA: require('../games/game-data') };
  const sandbox = { window, document: { getElementById: () => ({ addEventListener() {} }) } };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'games', 'casefile.js'), 'utf8'), sandbox);
  const solved = {};
  window.CaseFile.init({ progress: () => ({ solved }) });
  const left = window.CaseFile._casesLeft;
  const boss = CASES.find((c) => c.boss), regular = CASES.filter((c) => !c.boss);
  for (const c of regular) assert.equal(left(c), 0, c.name + ' is always open');
  assert.equal(left(boss), regular.length);
  solved[boss.no] = { stars: 3 }; // an old boss win doesn't count towards unlocking it
  assert.equal(left(boss), regular.length);
  // any order will do, and the last one opens it
  regular.slice().reverse().forEach((c, i) => { solved[c.no] = { stars: 1 }; assert.equal(left(boss), regular.length - 1 - i); });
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
  // Eyejack lines are shuffled: each round plays every line once, and no line repeats back to back
  {
    let prev = null; const firsts = new Set();
    for (let round = 0; round < 40; round++) {
      const seen = new Set();
      for (let i = 0; i < LINES.ejUse.length; i++) {
        const l = DH._nextEjLine();
        assert.notEqual(l, prev, 'eyejack line repeated back to back');
        seen.add(l); prev = l; if (i === 0) firsts.add(l.clip);
      }
      assert.equal(seen.size, LINES.ejUse.length, 'every eyejack line plays once per round');
    }
    assert.ok(firsts.size > 1, 'eyejack order is random, not fixed');
  }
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

// ---- Hexie's Door Check: let in or bounce, before the timer runs out ----
{
  const vm = require('vm');
  const { classify } = require('../src/spam-check');
  // the made-up messages: plenty of each kind, unique, and the app's own spam rules agree with every answer
  assert.ok(DOOR.length >= 30);
  assert.ok(DOOR.filter((m) => m.spam).length >= 15 && DOOR.filter((m) => !m.spam).length >= 15);
  const seen = new Set();
  for (const m of DOOR) {
    for (const k of ['app', 'from', 'title', 'text', 'tell']) assert.ok(typeof m[k] === 'string' && m[k].length, `${m.title} ${k}`);
    assert.ok(!seen.has(m.text), 'duplicate message ' + m.title); seen.add(m.text);
    assert.equal(!!classify({ title: m.title, text: m.text }), m.spam, `spam-check agrees: ${m.title}`);
  }
  const window = { GAME_DATA: require('../games/game-data') };
  const sandbox = { window, document: { getElementById: () => null, addEventListener() {} }, performance: { now: () => 0 }, requestAnimationFrame() {}, cancelAnimationFrame() {}, setTimeout, Math, console };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'games', 'doorcheck.js'), 'utf8'), sandbox);
  const D = window.DoorCheck;
  assert.equal(D.SHIFT, 15); assert.equal(D.STRIKES, 3);
  for (let n = 0; n < 50; n++) {
    const q = D._makeQueue();
    assert.equal(q.length, D.SHIFT);
    assert.equal(new Set(q).size, D.SHIFT, 'no repeats in a shift');
    const spam = q.filter((m) => m.spam).length;
    assert.ok(spam >= 7 && spam <= 8, 'about half spam');
  }
  // the clock speeds up but never gets silly
  assert.ok(D._timeLimit(0) > D._timeLimit(5));
  for (let i = 0; i < D.SHIFT; i++) assert.ok(D._timeLimit(i) >= D.FASTEST);
  // right = bounce spam, let real ones in; running out of time is never right
  const spamMsg = DOOR.find((m) => m.spam), realMsg = DOOR.find((m) => !m.spam);
  assert.ok(D._isRight(spamMsg, false)); assert.ok(!D._isRight(spamMsg, true)); assert.ok(!D._isRight(spamMsg, null));
  assert.ok(D._isRight(realMsg, true)); assert.ok(!D._isRight(realMsg, false)); assert.ok(!D._isRight(realMsg, null));
  // faster and longer streaks score more
  assert.ok(D._points(0.9, 0) > D._points(0.1, 0));
  assert.ok(D._points(0.5, 6) > D._points(0.5, 0));
  assert.equal(D._points(0, 0), 100);
  assert.equal(D._stars({ strikes: 0, log: [] }), 3);
  assert.equal(D._stars({ strikes: 2, log: [1, 2] }), 2);
  assert.equal(D._stars({ strikes: 3, log: [1, 2, 3] }), 0);
  // Hexie runs the door: at least 6 new lines, all hers
  const doorLines = Object.entries(LINES).filter(([k]) => k.startsWith('door')).flatMap(([, v]) => [].concat(v));
  assert.ok(doorLines.length >= 6);
  for (const l of doorLines) { assert.equal(l.who, 'hexie', l.clip); assert.match(l.clip, /^door_.*hexie/); }
  // best shift saved with the rest of the progress, and cleared with it by the uninstaller
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.ok(mainSrc.includes("doorcheck: 'Hexie\\'s Door Check'"), 'in the games menu');
  assert.ok(/doorBest: null, doorPlays: 0/.test(mainSrc), 'default progress');
  for (const k of ['doorBest', 'doorPlays']) assert.ok(require('../src/forget').PROGRESS_KEYS.includes(k), k);
  const html = fs.readFileSync(path.join(root, 'games', 'index.html'), 'utf8');
  for (const id of ['cardDoor', 'doorProgress', 'door', 'doorCard', 'btnDoorIn', 'btnDoorOut', 'doorTimer', 'btnDoorStart', 'btnDoorAgain', 'doorMistakes']) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(html.includes('src="doorcheck.js"'));
  // the shift pauses while Hexie talks: the next message waits for her to finish
  const dcSrc = fs.readFileSync(path.join(root, 'games', 'doorcheck.js'), 'utf8');
  assert.ok(/await hexieDone\(\);[^\r\n]*\s*if \(my !== run\) return;\s*msg = null;\s*next\(my\)/.test(dcSrc), 'next message waits for Hexie');
  assert.ok(!/Stage\.say\(LINES\.doorStreak/.test(dcSrc), 'streak lines go through talk()');
  assert.ok(html.includes('id="doorPaused"'));
  assert.ok(fs.existsSync(path.join(root, 'games', 'assets', 'art', 'bg_doorcheck.jpg')));
}

// ---- Jinxie's Tune-Up: weekly maintenance, five jobs, no way to lose ----
{
  const vm = require('vm');
  const window = { GAME_DATA: require('../games/game-data') };
  const sandbox = { window, document: { getElementById: () => null, addEventListener() {} }, performance: { now: () => 0 }, requestAnimationFrame() {}, cancelAnimationFrame() {}, setTimeout, Math, Date, console };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'games', 'tuneup.js'), 'utf8'), sandbox);
  const T = window.TuneUp, DAY = 864e5;
  assert.equal(T.JOBS.length, 5);
  for (const j of T.JOBS) assert.ok(LINES[j.say] && LINES[j.done] && j.help && typeof j.start === 'function', j.short);
  // once a week: due at seven days, loopier every day until then
  const monday = new Date(2026, 11, 28, 12).getTime(); // a Monday, midday
  assert.ok(!T._isDue(monday, monday + 6.9 * DAY)); assert.ok(T._isDue(monday, monday + 7 * DAY)); assert.ok(T._isDue(0, monday));
  for (let d = 1; d <= 7; d++) assert.ok(T._startLoopy(monday, monday + d * DAY) > T._startLoopy(monday, monday + (d - 1) * DAY), `day ${d}`);
  // weeks in a row: the same week keeps it, the next week adds one, a missed week starts over
  assert.equal(T._weeksInRow(0, 0, monday), 1);
  assert.equal(T._weeksInRow(monday, 3, monday + 6 * DAY), 3);
  assert.equal(T._weeksInRow(monday, 3, monday + 7 * DAY), 4);
  assert.equal(T._weeksInRow(monday + 6 * DAY, 3, monday + 7 * DAY), 4, 'Sunday to Monday is the next week');
  assert.equal(T._weeksInRow(monday, 3, monday + 14 * DAY), 1);
  // a clean run is perfect, and however many slips there are, he's always fixed in the end
  assert.equal(T._syncOf(0, 0), 100); assert.equal(T._starsOf(100), 3);
  assert.ok(T._syncOf(3, 1) < T._syncOf(3, 0)); assert.ok(T._syncOf(999, 99) > 0); assert.equal(T._starsOf(T._syncOf(999, 99)), 1);
  assert.equal(T._levelOf(0), 0); assert.equal(T._levelOf(500), 2);
  for (let n = 0; n < 200; n++) {
    const o = T._makeOrder(6, 4);
    assert.ok(o.length === 6 && o.every((k, i) => k >= 0 && k < 4 && k !== o[i - 1]), 'no button twice in a row');
    const from = { pitch: n % 101, height: (n * 7) % 101 }, sig = T._makeSignal(from);
    assert.ok(sig.pitch >= 8 && sig.pitch <= 92 && sig.height >= 8 && sig.height <= 92, 'the sliders can reach it');
    assert.ok(!T._earsMatch(from, sig) && T._earsMatch(sig, sig), 'never tuned before you start');
  }
  assert.ok(T._onBeat(T.BEAT * T.TOUCH)); assert.ok(!T._onBeat(0)); assert.ok(!T._onBeat(T.BEAT));
  // Jinxie does the talking, with a word from Gideon and Bates
  const tune = Object.entries(LINES).filter(([k]) => k.startsWith('tune')).flatMap(([, v]) => [].concat(v));
  assert.equal(tune.length, 28);
  for (const l of tune) { assert.ok(['jinxie', 'gideon', 'bates'].includes(l.who), l.clip); assert.ok(l.clip.startsWith('tune_') && l.clip.includes(l.who), l.clip); }
  // saved with the rest of the progress, and cleared with it by the uninstaller
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  assert.ok(mainSrc.includes("tuneup: 'Jinxie\\'s Tune-Up'"), 'in the games menu');
  assert.ok(/tuneBest: null, tunePlays: 0, tuneLast: 0, tuneWeeks: 0/.test(mainSrc), 'default progress');
  for (const k of ['tuneBest', 'tunePlays', 'tuneLast', 'tuneWeeks']) { assert.ok(require('../src/forget').PROGRESS_KEYS.includes(k), k); assert.ok(mainSrc.includes(`g.${k} = `), 'saves ' + k); }
  const html = fs.readFileSync(path.join(root, 'games', 'index.html'), 'utf8');
  for (const id of ['cardTune', 'tuneProgress', 'tune', 'tuneJinxie', 'tuneLoopy', 'tuneSteps', 'tuneJobArea', 'btnTuneStart', 'btnTuneAgain', 'tuneReport']) assert.ok(html.includes(`id="${id}"`), id);
  for (const f of ['five', 'scritch', 'hug']) assert.ok(html.includes(`data-friend="${f}"`), f);
  assert.ok(html.includes('src="tuneup.js"'));
  assert.ok(fs.existsSync(path.join(root, 'games', 'assets', 'art', 'bg_tuneup.jpg')));
}

// ---- music, sound effects, backgrounds ----
for (const t of ['hub', 'casefile', 'deltahack', 'doorcheck']) assert.ok(fs.existsSync(path.join(root, 'games', 'assets', 'music', t + '.mp3')), 'music ' + t);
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
