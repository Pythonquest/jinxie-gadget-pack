const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { triage, needsCalm, debriefDue, lastSlot, debriefText, winsText, watchReaction, WATCH_LINES } = require('../src/watch');
const { CAST } = require('../cast/cast');
const { Feed } = require('../src/feed');
const { PackLog } = require('../src/pack-log');

// triage: what needs you now, what can wait, what the Pack handles
for (const k of ['question', 'permission', 'error', 'rateLimit', 'phishing', 'batteryCritical']) assert.equal(triage(k), 'now', k);
for (const k of ['idle', 'notification', 'batteryLow', 'offline', 'beeSyncError']) assert.equal(triage(k), 'later', k);
for (const k of ['toolError', 'marketing', 'sleep', 'wake', 'lock', 'unlock', 'onBattery', 'onAC', 'online', 'displayAdded', 'beeSync']) assert.equal(triage(k), 'handled', k);
for (const k of ['beeSyncStopped', 'beeSyncFailing']) { assert.equal(triage(k), 'now', k); assert.equal(triage(k, { focus: true }), 'later', k); }
assert.equal(triage('done'), 'now');
assert.equal(triage('done', { focus: true }), 'later');
assert.equal(triage('done', { doneCanWait: true }), 'later');
assert.equal(triage('question', { focus: true }), 'now', 'Claude questions still get through a focus mission');
assert.equal(triage('notification', { text: 'URGENT: server down' }), 'now');
assert.equal(triage('notification', { text: 'Your verification code is 123456' }), 'now');
assert.equal(triage('notification', { text: 'New comment on your post' }), 'later');

// Bates steps in on rough ones and pile-ups, not too often
const t = 1e12;
assert.ok(needsCalm('error', [], 0, t));
assert.ok(!needsCalm('error', [], t - 60e3, t), 'cooldown');
assert.ok(!needsCalm('question', [t - 1000], 0, t));
assert.ok(needsCalm('question', [t - 3e5, t - 1000, t], 0, t), 'three in ten minutes');
assert.ok(!needsCalm('question', [t - 20 * 60e3, t - 1000, t], 0, t));

// debrief schedule (local time)
const at = (h, m = 0) => new Date(2026, 11, 12, h, m).getTime();
assert.equal(lastSlot('2h', at(11, 30)), at(10));
assert.equal(lastSlot('set', at(8)), new Date(2026, 11, 11, 18).getTime());
assert.equal(lastSlot('ask', at(11)), 0);
assert.ok(debriefDue('2h', at(9), at(10, 1)));
assert.ok(!debriefDue('2h', at(10, 0, 30), at(10, 5)), 'already given');
assert.ok(!debriefDue('2h', at(9), at(11, 5)), 'more than an hour late (asleep): skip');
assert.ok(!debriefDue('ask', 0, at(12)));

// debrief text
assert.equal(debriefText([], 0), null, 'nothing to say: stay quiet');
const entries = [
  { kind: 'notification', source: 'Outlook', triage: 'later' }, { kind: 'notification', source: 'Outlook', triage: 'later' },
  { kind: 'notification', source: 'Teams', triage: 'later' }, { kind: 'done', triage: 'later' },
  { kind: 'offline', triage: 'later' }, { kind: 'marketing', triage: 'handled' }, { kind: 'toolError', triage: 'handled' },
  { kind: 'question', triage: 'now' },
];
let d = debriefText(entries, 1, 'While you were heads-down');
assert.ok(d.startsWith('While you were heads-down: 3 app notifications (Outlook 2, Teams 1), 1 job done, 1 network drop.'), d);
assert.ok(d.includes('The Pack handled 2 other things.'), d);
assert.ok(d.endsWith('1 thing still needs you.'), d);
d = debriefText([{ kind: 'lock', triage: 'handled' }], 0);
assert.ok(d.includes('nothing that needs a look') && d.endsWith('Nothing needs you right now.'), d);

// wins
assert.ok(/No wins/.test(winsText([])));
const w = winsText([{ kind: 'done', project: 'blog' }, { kind: 'done', project: 'jinxie' }, { kind: 'done', project: 'blog' },
  { kind: 'missionEnd' }, { kind: 'beeSync', triage: 'handled' }]);
assert.ok(w.startsWith('Wins today: 3 jobs done (blog, jinxie), 1 focus mission, 1 Bee sync.'), w);
assert.ok(w.includes('handled 1 thing'), w);

// every member has every watch line, with a clip name for a future recording
for (const id of Object.keys(CAST)) {
  for (const k of Object.keys(WATCH_LINES.jinxie)) {
    assert.ok(WATCH_LINES[id][k] && WATCH_LINES[id][k].length, `${id} has no ${k} line`);
    const r = watchReaction(k, id, {}, () => 0);
    assert.equal(r.character, id); assert.ok(r.line && /^[a-z]+_[a-z]+_\d$/.test(r.clip), r.clip);
    assert.ok(CAST[id].expressions[k] && CAST[id].expressions[k].length, `${id} has no ${k} face`);
  }
}
assert.equal(watchReaction('allClear', 'nobody').character, 'jinxie');

// feed keeps the triage mark; needsYou lists only "now" items
const feed = new Feed();
feed.add({ kind: 'question', bubble: 'Which file?', triage: 'now' }, null, 'Claude Code', 'jinxie');
feed.add({ kind: 'notification', bubble: 'Outlook', triage: 'later' }, null, 'Outlook', 'bates');
feed.add({ kind: 'done', bubble: 'Tests pass', triage: null }, null, 'Claude Code', 'jinxie');
assert.equal(feed.needsYou().length, 1);
assert.equal(feed.list().find((x) => x.kind === 'question').triage, 'now');
assert.ok(!feed.list().find((x) => x.kind === 'done').triage);
assert.equal(feed.add({ kind: 'allClear', line: 'All clear' }), null, 'watch chatter never goes in a queue');

// pack log keeps triage and project (never message text)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'packlog-'));
const log = new PackLog(dir);
log.add({ kind: 'done', character: 'jinxie', bubble: 'secret text' }, 'Claude Code', { triage: 'now', project: 'blog' });
const [e] = log.read();
assert.equal(e.triage, 'now'); assert.equal(e.project, 'blog'); assert.ok(!JSON.stringify(e).includes('secret'));
fs.rmSync(dir, { recursive: true, force: true });

console.log('watch tests passed');
