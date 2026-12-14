// Voice setting (always / critical only / never) and the lead's start-up greeting.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { SPEECH_MODES, isCritical, speaks, migrateSpeech } = require('../src/speech');
const { greeting, LINES } = require('../src/events');
const root = path.join(__dirname, '..');

assert.deepStrictEqual(Object.keys(SPEECH_MODES), ['always', 'critical', 'never']);

// what counts as critical
for (const k of ['question', 'permission', 'error', 'phishing', 'batteryCritical']) assert(isCritical(k), k);
for (const k of ['done', 'idle', 'toolError', 'rateLimit', 'notification', 'marketing', 'hello', 'lock', 'batteryLow', 'offline'])
  assert(!isCritical(k), k);
assert(isCritical('notification', 'Security alert: new sign-in'));
assert(isCritical('notification', 'Your verification code is 123456'));
assert(!isCritical('notification', 'Lunch at noon?'));
assert(!isCritical('done', 'urgent')); // only notifications are judged by their text

// who speaks under each mode
assert(speaks('always', { kind: 'done' }));
assert(speaks('always', { kind: 'hello' }));
assert(speaks('critical', { kind: 'question' }));
assert(!speaks('critical', { kind: 'done' }));
assert(!speaks('critical', { kind: 'hello' }));
assert(speaks('critical', { kind: 'notification', critical: true }));
assert(!speaks('never', { kind: 'question' }));
assert(!speaks('never', { kind: 'phishing', critical: true }));

// the old Mute voice checkbox carries over
assert.deepStrictEqual(migrateSpeech({ muted: true }), { speech: 'never' });
assert.deepStrictEqual(migrateSpeech({ muted: false }), { speech: 'always' });
assert.deepStrictEqual(migrateSpeech({}), { speech: 'always' });
assert.deepStrictEqual(migrateSpeech({ speech: 'critical', muted: true }), { speech: 'critical' });
assert.deepStrictEqual(migrateSpeech({ speech: 'bogus' }), { speech: 'always' });

// start-up greeting: always the lead, with their own recorded hello, in every display mode
for (const lead of ['jinxie', 'bates', 'hexie', 'gideon', 'neuro']) {
  for (const display of ['lead', 'cameo', 'pack']) {
    const r = greeting({ lead, display }, () => 0);
    assert.equal(r.kind, 'hello');
    assert.equal(r.character, lead, `${lead}/${display}`);
    assert(!r.cue && !r.banter);
    const own = LINES[lead].hello.map((l) => l.line);
    assert(own.includes(r.line), `${lead} says their own hello`);
    assert(r.clip, `${lead} hello has a clip`);
    assert(fs.existsSync(path.join(root, 'voice', r.clip + '.mp3')), `missing voice/${r.clip}.mp3`);
  }
}
assert.equal(greeting({ lead: 'nobody' }).character, 'jinxie');

// the tray has the three-way Voice menu, not Mute voice
const main = fs.readFileSync(path.join(root, 'src/main.js'), 'utf8');
assert(!/label: 'Mute voice'/.test(main));
assert(!/settings\.muted/.test(main));
assert(/sendReaction\(greeting\(castSettings\(\)\)\)/.test(main));
console.log('speech tests passed');

// On watch: "Always speak" still speaks what the watch holds back (Bates's notifications, Hexie's ad
// warnings, Neuro's network drops...), except during a focus mission. Other modes keep the watch quiet.
{
  const { speaksOnWatch } = require('../src/speech');
  const { triage } = require('../src/watch');
  const { whoHandles } = require('../cast/cast');
  for (const t of ['later', 'handled']) {
    assert(speaksOnWatch('always', t), t);
    assert(!speaksOnWatch('always', t, true), t + ' focus');
    assert(!speaksOnWatch('critical', t), t + ' critical');
    assert(!speaksOnWatch('never', t), t + ' never');
  }
  assert(speaksOnWatch('always', 'now', true));
  assert(speaksOnWatch('critical', 'now'));
  assert(!speaksOnWatch('never', 'now'));
  // every member gets spoken work on watch with "Always speak"
  const kinds = ['notification', 'marketing', 'offline', 'online', 'beeSync', 'idle', 'lock', 'wake', 'batteryLow', 'question', 'error'];
  const voiced = new Set(kinds.filter((k) => speaksOnWatch('always', triage(k))).map((k) => whoHandles(k, {})));
  for (const id of ['jinxie', 'bates', 'hexie', 'gideon', 'neuro']) assert(voiced.has(id), id + ' speaks on watch');
}
console.log('speech on watch ok');
