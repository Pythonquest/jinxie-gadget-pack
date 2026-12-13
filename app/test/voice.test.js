// Recorded voices only: no generic/text-to-speech voice anywhere, and every fixed line has a clip name.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { LINES, CUES, BANTER } = require('../src/lines');
const { WATCH_LINES } = require('../src/watch');
const { CAST } = require('../cast/cast');
const P = require('../src/phrases');
const { plan, mapHook } = require('../src/events');

// 1. No speech synthesis in any code the app runs.
const dirs = ['src', 'renderer', 'cast'];
for (const d of dirs) {
  for (const f of fs.readdirSync(path.join(__dirname, '..', d)).filter((x) => /\.(m?js|html)$/.test(x))) {
    const src = fs.readFileSync(path.join(__dirname, '..', d, f), 'utf8');
    assert(!/speechSynthesis|SpeechSynthesisUtterance|robotVoice/.test(src), `${d}/${f} still has a generic voice`);
  }
}
// 2. Every character has a chime for when no clip fits.
for (const [id, c] of Object.entries(CAST)) assert(c.chime && c.chime.notes.length, `${id} has no chime`);

// 3. Every fixed line has a clip name (nothing is left for a voice to read out).
const all = [];
for (const t of Object.values(LINES)) for (const l of Object.values(t)) all.push(...l);
for (const t of Object.values(CUES)) for (const l of Object.values(t)) all.push(...l);
for (const l of Object.values(BANTER)) all.push(...l);
for (const t of Object.values(WATCH_LINES)) for (const l of Object.values(t)) all.push(...l);
for (const e of all) assert(e.clip && /^[a-z0-9_]+$/.test(e.clip), `no clip for "${e.line}"`);

// 4. No made-up hand-off for a lead without a recorded one.
for (let i = 0; i < 50; i++) {
  const r = plan('error', {}, { lead: 'hexie', display: 'cameo' }, () => 0);
  assert(!r.cue || r.cue.clip, 'cue without a recording');
}

// 5. Fill-in pieces.
assert.equal(P.appSlug('Microsoft Outlook'), 'outlook');
assert.equal(P.appSlug('Microsoft Teams'), 'teams');
assert.equal(P.appSlug('Phone Link'), 'phonelink');
assert.equal(P.appSlug('Firefox'), null);
assert.deepEqual(P.notificationTail('jinxie', ['Outlook']), ['jinxie_from_outlook']);
assert.deepEqual(P.notificationTail('bates', ['Outlook', 'Outlook']), ['bates_count_2', 'bates_from_outlook']);
assert.deepEqual(P.notificationTail('bates', ['Outlook', 'Slack', 'Teams']), ['bates_count_3']);
assert.deepEqual(P.notificationTail('bates', Array(9).fill('Firefox')), ['bates_count_many']);
assert.deepEqual(P.notificationTail('bates', ['Firefox']), []);
assert.equal(P.waitingClip('gideon', 0), null);
assert.equal(P.waitingClip('gideon', 1), 'gideon_waiting_1');
assert.equal(P.waitingClip('gideon', 12), 'gideon_waiting_many');
assert.equal(P.buildClip('neuro', 'All 42 tests pass and the build is green.'), 'neuro_buildpassed');
assert.equal(P.buildClip('neuro', 'The build failed with 3 errors.'), 'neuro_buildfailed');
assert.equal(P.buildClip('neuro', 'I renamed the file.'), null);
const done = mapHook({ hook_event_name: 'Stop', last_assistant_message: 'Done. The test suite passed.' }, {});
assert.deepEqual(done.then, [`${done.character}_buildpassed`]);

// 6. Every clip the app can ask for is listed for recording, with text.
const fill = P.fillLines();
const names = new Set(fill.map((x) => x[0]));
assert.equal(names.size, fill.length);
for (const [, , text] of fill) assert(text && !/\{/.test(text));
// 7. Clip identifiers must resolve to actual recordings in the source tree.
for (const clip of new Set([...all.map((line) => line.clip), ...names])) {
  const file = path.join(__dirname, '..', 'voice', clip + '.mp3');
  assert(fs.existsSync(file) && fs.statSync(file).size > 0, `missing or empty recording: ${clip}`);
}
console.log(`voice tests passed (${all.length} fixed lines, ${fill.length} fill-in pieces)`);
