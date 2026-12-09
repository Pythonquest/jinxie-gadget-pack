const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { CAST, GROUPS, whoHandles } = require('../cast/cast');
const { plan, mapHook } = require('../src/events');
const { LINES } = require('../src/lines');
const { recapText, briefingText } = require('../src/pack-log');

// default roles
assert.equal(whoHandles('question'), 'jinxie');
assert.equal(whoHandles('done'), 'jinxie');
assert.equal(whoHandles('phishing'), 'hexie');
assert.equal(whoHandles('permission'), 'hexie');
assert.equal(whoHandles('notification'), 'bates');
assert.equal(whoHandles('batteryLow'), 'gideon');
assert.equal(whoHandles('rateLimit'), 'gideon');
assert.equal(whoHandles('offline'), 'neuro');
assert.equal(whoHandles('error'), 'neuro');
// lead-only mode, hidden members and custom roles
assert.equal(whoHandles('phishing', { display: 'lead' }), 'jinxie');
assert.equal(whoHandles('phishing', { hidden: ['hexie'] }), 'jinxie');
assert.equal(whoHandles('phishing', { hidden: ['hexie'], lead: 'bates' }), 'bates');
assert.equal(whoHandles('done', { roles: { done: 'gideon' } }), 'gideon');

// every member has a line for every kind any group can send them
const kinds = new Set(Object.values(GROUPS).flatMap((g) => g.kinds));
for (const id of Object.keys(CAST)) for (const k of kinds) assert.ok(LINES[id][k] && LINES[id][k].length, `${id} has no ${k} line`);
// and every expression they name exists as a portrait
for (const [id, c] of Object.entries(CAST)) {
  const dir = path.join(__dirname, '..', id === 'jinxie' ? 'portraits' : `cast/${id}`);
  const names = Object.keys(JSON.parse(fs.readFileSync(path.join(dir, 'portraits.json'), 'utf8')));
  for (const list of [...Object.values(c.expressions), c.idle]) for (const n of list) assert.ok(names.includes(n), `${id} missing portrait ${n}`);
}

// plan: who speaks, cue and banter
let r = plan('phishing', {}, {}, () => 0);
assert.equal(r.character, 'hexie'); assert.ok(!r.cue, 'no cue before phishing');
r = plan('notification', {}, {}, () => 0);
assert.equal(r.character, 'bates'); assert.equal(r.cue.character, 'jinxie'); assert.equal(r.cue.clip, 'cue_bates_1');
assert.ok(!plan('notification', {}, { handoffs: false }, () => 0).cue);
assert.ok(!plan('notification', {}, { display: 'lead' }, () => 0).cue);
r = plan('done', {}, {}, () => 0.05);
assert.equal(r.character, 'jinxie'); assert.ok(r.banter && r.banter.character !== 'jinxie');
assert.ok(!plan('done', {}, { banter: false }, () => 0.05).banter);
assert.ok(!plan('done', {}, {}, () => 0.5).banter);
r = plan('offline', {}, {}, () => 0.9);
assert.equal(r.character, 'neuro'); assert.ok(/^neuro_offline_\d$/.test(r.clip));
// Claude Code hooks go to the right member
assert.equal(mapHook({ hook_event_name: 'Notification', notification_type: 'permission_prompt', message: 'x' }).character, 'hexie');
assert.equal(mapHook({ hook_event_name: 'StopFailure', error_type: 'rate_limit' }).character, 'gideon');
assert.equal(mapHook({ hook_event_name: 'StopFailure', error_type: 'server_error' }, { cast: { lead: 'jinxie', hidden: ['neuro'] } }).character, 'jinxie');

// recap and briefing text
assert.ok(/2 jobs done, 1 error/.test(recapText([{ kind: 'done' }, { kind: 'done' }, { kind: 'error' }]).line));
assert.ok(/Quiet day/.test(recapText([]).line));
const b = briefingText([{ kind: 'notification', source: 'Outlook' }, { kind: 'notification', source: 'Outlook' }, { kind: 'notification', source: 'Teams' }, { kind: 'phishing' }], 'today');
assert.ok(/3 notifications today, mostly from Outlook \(2\), Teams \(1\)\. Hexie stopped 1 phishing attempt\./.test(b.line), b.line);
console.log('cast tests passed');
