// The Bee sync alarm: a sync that stops, one that keeps failing, and when it stays quiet.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { BeeAlarm, runFailed, alarmHours, BEE_ALARMS } = require('../src/bee-alarm');
const { BeeWatcher, REPORT } = require('../src/bee-sync');
const { Feed } = require('../src/feed');

const MIN = 60e3, HOUR = 60 * MIN;
const T0 = Date.parse('2026-12-24T15:47:00Z');
const iso = (t) => new Date(t).toISOString();
const good = (t, o = {}) => ({ checkedAt: iso(t), coverageThrough: iso(t - 2 * MIN), createdVerified: 0, errors: [], ...o });
const bad = (t, since = T0) => ({ checkedAt: iso(t), coverageThrough: iso(since), createdVerified: 0, errors: [] });
// look every minute from a to b, like the watcher; returns what sounded and when
function watch(al, a, b) {
  const out = [];
  for (let t = a; t <= b; t += MIN) { const ev = al.due(t); if (ev) { al.raised(ev, t); out.push([ev.kind, t]); } }
  return out;
}

assert.deepStrictEqual(Object.keys(BEE_ALARMS).map(alarmHours), [3, 6, 12, 24, 0]);

// what counts as a failed run
assert(!runFailed(good(T0)), 'nothing new is not a failure');
assert(runFailed(good(T0, { errors: ['Notion 401'] })));
assert(!runFailed(good(T0, { errors: ['one item'], createdVerified: 4 })), 'it did save');
assert(runFailed(bad(T0 + 2 * HOUR)), 'withheld its writes: coverage never moved');
assert(!runFailed({ checkedAt: iso(T0), createdVerified: 0 }), 'older reports without coverage');

// stopped: once at 3 hours, again a day later, not after every look
let al = new BeeAlarm({}, { now: T0 });
al.run(good(T0), T0, T0);
let said = watch(al, T0, T0 + 28 * HOUR);
assert.deepStrictEqual(said, [['beeSyncStopped', T0 + 3 * HOUR], ['beeSyncStopped', T0 + 27 * HOUR]]);
assert(al.run(good(T0 + 29 * HOUR), 0, T0 + 29 * HOUR).recovered);
assert.deepStrictEqual(watch(al, T0 + 29 * HOUR, T0 + 30 * HOUR), []);

// a healthy hourly sync never sets it off
al = new BeeAlarm({}, { now: T0 });
for (let h = 0; h < 48; h++) { al.run(good(T0 + h * HOUR), 0, T0 + h * HOUR); assert.deepStrictEqual(watch(al, T0 + h * HOUR, T0 + h * HOUR + 59 * MIN), []); }

// the PC slept all night: 90 minutes to catch up, then the alarm
al = new BeeAlarm({}, { now: T0 }); al.run(good(T0), T0, T0); al.due(T0);
const up = T0 + 10 * HOUR;
assert.deepStrictEqual(watch(al, up, up + 89 * MIN), []);
assert.deepStrictEqual(watch(al, up + 90 * MIN, up + 2 * HOUR), [['beeSyncStopped', up + 90 * MIN]]);

// a restart keeps the count and doesn't repeat the alarm
let st = JSON.parse(JSON.stringify(al.state));
assert.deepStrictEqual(watch(new BeeAlarm(st, { now: up + 3 * HOUR }), up + 3 * HOUR, up + 6 * HOUR), []);

// failing: the third failed run in a row
al = new BeeAlarm({}, { now: T0 }); al.run(good(T0), 0, T0);
for (const h of [2, 3]) { al.run(bad(T0 + h * HOUR), 0, T0 + h * HOUR); assert.equal(al.due(T0 + h * HOUR), null); }
al.run(bad(T0 + 3 * HOUR), 0, T0 + 3 * HOUR); assert.equal(al.due(T0 + 3 * HOUR), null, 'the same report twice counts once');
al = new BeeAlarm(JSON.parse(JSON.stringify(al.state)), { now: T0 + 4 * HOUR });
al.run(bad(T0 + 4 * HOUR), 0, T0 + 4 * HOUR);
assert.equal(al.due(T0 + 4 * HOUR).kind, 'beeSyncFailing');
assert(/3 runs in a row\. Last good run: /.test(al.due(T0 + 4 * HOUR).text));
// opened after a day of failures: the first report is enough
al = new BeeAlarm({}, { now: T0 + 25 * HOUR }); al.run(bad(T0 + 25 * HOUR), 0, T0 + 25 * HOUR);
assert.equal(al.due(T0 + 25 * HOUR).kind, 'beeSyncFailing');
// off
al = new BeeAlarm({}, { hours: 0, now: T0 }); al.run(good(T0), T0, T0);
assert.deepStrictEqual(watch(al, T0, T0 + 30 * HOUR), []);

// through the watcher, with real files
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-alarm-'));
const write = (rep, t) => { fs.writeFileSync(path.join(dir, REPORT), JSON.stringify(rep)); fs.utimesSync(path.join(dir, REPORT), t / 1000, t / 1000); };
let saved = null, moved = 0, elsewhere = null;
const start = (now) => new BeeWatcher(dir, () => {}, { interval: 1e6, alarmHours: 3, health: saved, now,
  onHealth: (h) => { saved = { ...h }; }, relocate: () => elsewhere || dir, onMoved: () => { moved++; } });
write(good(T0), T0);
let w = start(T0);
const look = (a, b) => { const out = []; for (let t = a; t <= b; t += MIN) out.push(...w.check(t)); return out; };
elsewhere = '/another/outputs';
assert.deepStrictEqual(look(T0, T0 + 3 * HOUR), []); assert.equal(moved, 1, 'the task moved: follow it, no false alarm');
elsewhere = null;
assert.deepStrictEqual(look(T0 + 3 * HOUR, T0 + 4 * HOUR).map((e) => e.kind), ['beeSyncStopped']);
assert.equal(saved.alarm, 'beeSyncStopped');
w.stop();
// it recovers while the Pack is closed: said at the next start
write(good(T0 + 5 * HOUR), T0 + 5 * HOUR);
w = start(T0 + 5 * HOUR);
assert.equal(saved.alarm, '');
assert.deepStrictEqual(w.check(T0 + 5 * HOUR), [{ kind: 'beeSync', text: 'The Bee sync is working again.' }]);
// three errored runs: two errors, then the alarm in place of the third
const kinds = [];
for (const h of [6, 7, 8]) { const t = T0 + h * HOUR; write(good(t, { errors: ['Notion said no'] }), t); kinds.push(...look(t, t + MIN).map((e) => e.kind)); }
assert.deepStrictEqual(kinds, ['beeSyncError', 'beeSyncError', 'beeSyncFailing']);
write(good(T0 + 9 * HOUR, { createdVerified: 2 }), T0 + 9 * HOUR);
assert.deepStrictEqual(look(T0 + 9 * HOUR, T0 + 9 * HOUR).map((e) => e.text), ['The Bee sync is working again. Bee sync saved 2 new entries to Notion']);
w.stop();
fs.rmSync(dir, { recursive: true, force: true });

// cards that no longer apply leave the queue
const f = new Feed();
f.add({ kind: 'beeSyncStopped', bubble: 'x', character: 'neuro' }); f.add({ kind: 'error', bubble: 'y', character: 'neuro' });
f.removeKinds(['beeSyncStopped', 'beeSyncFailing']);
assert.deepStrictEqual(f.items.map((x) => x.kind), ['error']);
console.log('bee alarm tests passed');
