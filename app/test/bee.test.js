const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { BeeWatcher, findReportDir, describeRun, REPORT, STATUS } = require('../src/bee-sync');
const { whoHandles } = require('../cast/cast');
const { plan } = require('../src/events');

assert.equal(whoHandles('beeSync'), 'neuro');
assert.equal(whoHandles('beeSyncError', { roles: { bee: 'bates' } }), 'bates');
assert.equal(plan('beeSyncError', {}, {}, () => 1).mood, 'error');

// a report like the real one (skip reasons are never shown)
const run = (o = {}) => ({ checkedAt: '2026-12-07T16:50:29Z', createdVerified: 0, duplicatesVerified: 99,
  deferred: [{ sourceId: 'c1', reason: 'CAPTURING' }], skipped: [{ sourceId: 'x', reason: 'private reason' }], errors: [], notes: 'n', ...o });
assert.equal(describeRun(run()), null, 'nothing new is quiet by default');
assert.deepStrictEqual(describeRun(run(), { quiet: false }), { kind: 'beeSync', text: 'Bee sync ran: nothing new' });
assert.deepStrictEqual(describeRun(run({ createdVerified: 3 })), { kind: 'beeSync', text: 'Bee sync saved 3 new entries to Notion, 1 still in progress' });
assert.equal(describeRun(run({ createdVerified: 1, deferred: [] })).text, 'Bee sync saved 1 new entry to Notion');
const e = describeRun(run({ errors: [{ message: 'Notion API 401 unauthorized' }, 'x'] }));
assert.equal(e.kind, 'beeSyncError'); assert.equal(e.text, 'Bee sync hit 2 errors: Notion API 401 unauthorized');
assert.ok(!JSON.stringify(describeRun(run({ createdVerified: 2 }))).includes('private'));

// finds the newest Codex outputs folder with a run report
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'bee-'));
assert.equal(findReportDir(home), null);
const mk = (day, task) => { const d = path.join(home, 'Documents', 'Codex', day, task, 'outputs'); fs.mkdirSync(d, { recursive: true }); return d; };
const old = mk('2026-12-01', 'run-one-read-only-bee-mcp');
fs.writeFileSync(path.join(old, REPORT), JSON.stringify(run())); fs.utimesSync(path.join(old, REPORT), 1e9, 1e9);
const dir = mk('2026-12-05', 'run-one-read-only-bee-mcp');
fs.writeFileSync(path.join(dir, REPORT), '﻿' + JSON.stringify(run()));
fs.writeFileSync(path.join(dir, STATUS), JSON.stringify({ status: 'connected' }));
mk('2026-12-06', 'something-else');
assert.equal(findReportDir(home), dir);

// watcher: silent at start, then reports each new run once
const got = [];
const w = new BeeWatcher(dir, (ev) => got.push(ev.text), { interval: 60000 });
assert.deepStrictEqual(w.check(), []);
fs.writeFileSync(path.join(dir, REPORT), JSON.stringify(run({ checkedAt: '2026-12-07T18:00:00Z', createdVerified: 2, deferred: [] })));
w.check(); w.check();
fs.writeFileSync(path.join(dir, STATUS), JSON.stringify({ status: 'disconnected' }));
w.check(); w.check();
fs.writeFileSync(path.join(dir, REPORT), '{ half-written');
w.check();
w.stop();
assert.deepStrictEqual(got, ['Bee sync saved 2 new entries to Notion', "Bee is disconnected. The sync can't reach it."]);
fs.rmSync(home, { recursive: true, force: true });
console.log('bee tests passed');

// Anyone can be picked to report the Bee sync, so every member needs a recorded clip for both Bee kinds.
{
  const { CAST } = require('../cast/cast');
  const voiceDir = path.join(__dirname, '..', 'voice');
  for (const id of Object.keys(CAST)) {
    assert.equal(whoHandles('beeSync', { roles: { bee: id } }), id);
    for (const k of ['beesync', 'beesyncerror', 'beesyncstopped', 'beesyncfailing']) {
      assert.ok(fs.existsSync(path.join(voiceDir, `${id}_${k}_1.mp3`)), `${id} has a ${k} clip`);
    }
  }
  // a hidden reporter falls back to the lead; the menu un-hides whoever is picked
  assert.equal(whoHandles('beeSync', { roles: { bee: 'hexie' }, hidden: ['hexie'] }), 'jinxie');
  assert.equal(whoHandles('beeSync', { roles: { bee: 'hexie' }, display: 'lead', lead: 'bates' }), 'bates');
}
console.log('bee reporter ok');
