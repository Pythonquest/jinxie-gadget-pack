// Bee AI sync: reacts to Bee capture runs (a Codex task that reads Bee through its
// read-only MCP and files useful items into Notion).
//
// Each run writes, in its outputs folder:
//   bee-capture-last-run.json  { checkedAt, coverageThrough, createdVerified, duplicatesVerified,
//                                deferred: [], skipped: [], errors: [], notes }
//   bee-capture-checkpoint.txt (how far it has read)
//   bee-local-status.json      { checkedAt, status: 'connected' | ... }
// We poll those files; when a new run report appears we say what it did.
// Only counts and error text are shown: the reasons for skipped items stay out of the Pack.

// The alarm (src/bee-alarm.js) speaks up when runs stop coming or keep failing to save.

const fs = require('fs');
const path = require('path');
const os = require('os');
const { BeeAlarm, errorsOf } = require('./bee-alarm');

const REPORT = 'bee-capture-last-run.json';
const STATUS = 'bee-local-status.json';

function isReportDir(dir) {
  try { return fs.statSync(path.join(dir, REPORT)).isFile(); } catch { return false; }
}

// Codex keeps each task in Documents\Codex\<date>\<task>\outputs; use the newest run report.
function findReportDir(home = os.homedir()) {
  const roots = [path.join(home, 'Documents', 'Codex'), path.join(home, 'OneDrive', 'Documents', 'Codex')];
  let best = null, bestT = 0;
  for (const root of roots) {
    let days = [];
    try { days = fs.readdirSync(root); } catch { continue; }
    for (const d of days) {
      let tasks = [];
      try { tasks = fs.readdirSync(path.join(root, d)); } catch { continue; }
      for (const t of tasks) {
        const dir = path.join(root, d, t, 'outputs');
        try {
          const m = fs.statSync(path.join(dir, REPORT)).mtimeMs;
          if (m > bestT) { best = dir; bestT = m; }
        } catch {}
      }
    }
  }
  return best;
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch { return null; }
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const errText = (e) => (typeof e === 'string' ? e : (e && (e.message || e.reason || e.error)) || JSON.stringify(e)).toString();

// What a run report means for the Pack: { kind, text } or null (nothing worth saying).
function describeRun(rep, { quiet = true } = {}) {
  if (!rep || typeof rep !== 'object') return null;
  const errors = errorsOf(rep);
  const created = Number(rep.createdVerified) || 0;
  const deferred = Array.isArray(rep.deferred) ? rep.deferred.length : 0;
  if (errors.length) {
    const first = errText(errors[0]).replace(/\s+/g, ' ').slice(0, 140);
    return { kind: 'beeSyncError', text: `Bee sync hit ${plural(errors.length, 'error')}: ${first}` };
  }
  if (created > 0) {
    const extra = deferred ? `, ${deferred} still in progress` : '';
    return { kind: 'beeSync', text: `Bee sync saved ${created === 1 ? '1 new entry' : `${created} new entries`} to Notion${extra}` };
  }
  if (quiet) return null;
  return { kind: 'beeSync', text: 'Bee sync ran: nothing new' };
}

class BeeWatcher {
  // onEvent({ kind, text }, dir) for each new run worth mentioning, a lost connection, or an alarm.
  // alarmHours: how long without a run before the alarm (0 = no alarm). health: the alarm's saved state;
  // onHealth(state) is called when it changes. relocate(): the folder the newest report is in now, checked
  // before saying the sync stopped; onMoved() is called instead of the alarm when that is another folder.
  constructor(dir, onEvent, { interval = 15000, quiet = true, alarmHours = 0, health = null, onHealth, relocate, onMoved, now = Date.now() } = {}) {
    this.dir = dir;
    this.onEvent = onEvent;
    this.quiet = quiet;
    const rep = readJson(path.join(dir, REPORT));
    const st = readJson(path.join(dir, STATUS));
    this.lastRun = rep ? String(rep.checkedAt || '') : '';
    this.onHealth = onHealth || (() => {});
    this.relocate = relocate || (() => null);
    this.onMoved = onMoved || (() => {});
    this.alarm = new BeeAlarm(health && health.dir === dir ? health : { dir }, { hours: alarmHours, now });
    // a run that finished while the Pack was closed still counts
    this.cameBack = rep ? this.alarm.run(rep, this.reportTime(), now).recovered : false;
    if (JSON.stringify(this.alarm.state) !== JSON.stringify(health)) this.onHealth(this.alarm.state);
    this.lastStatus = st ? String(st.status || '') : '';
    this.timer = setInterval(() => this.check(), interval);
    if (this.timer.unref) this.timer.unref();
  }
  reportTime() {
    try { return fs.statSync(path.join(this.dir, REPORT)).mtimeMs; } catch { return 0; }
  }
  // Look for a new run report, a change in Bee's connection, or a sync in trouble. Returns what was reported.
  check(now = Date.now()) {
    const said = [];
    const before = JSON.stringify(this.alarm.state);
    if (this.cameBack) { this.cameBack = false; said.push({ kind: 'beeSync', text: 'The Bee sync is working again.' }); }
    const rep = readJson(path.join(this.dir, REPORT));
    if (rep && rep.checkedAt && String(rep.checkedAt) !== this.lastRun) {
      this.lastRun = String(rep.checkedAt);
      const { recovered } = this.alarm.run(rep, this.reportTime(), now);
      const ev = describeRun(rep, { quiet: this.quiet && !recovered });
      if (ev) said.push(recovered ? { ...ev, text: `The Bee sync is working again. ${ev.text}` } : ev);
    }
    const st = readJson(path.join(this.dir, STATUS));
    const status = st ? String(st.status || '') : '';
    if (status && status !== this.lastStatus) {
      if (status !== 'connected') said.push({ kind: 'beeSyncError', text: `Bee is ${status}. The sync can't reach it.` });
      this.lastStatus = status;
    }
    const trouble = this.alarm.due(now);
    if (trouble && trouble.kind === 'beeSyncStopped') {
      const dir = this.relocate();
      if (dir && dir !== this.dir) { this.onMoved(dir); return said; }
    }
    if (trouble) {
      this.alarm.raised(trouble, now);
      // the alarm already says the run failed
      const i = trouble.kind === 'beeSyncFailing' ? said.findIndex((e) => e.kind === 'beeSyncError') : -1;
      if (i >= 0) said.splice(i, 1);
      said.push(trouble);
    }
    if (JSON.stringify(this.alarm.state) !== before) this.onHealth(this.alarm.state);
    for (const ev of said) this.onEvent(ev, this.dir);
    return said;
  }
  stop() { clearInterval(this.timer); }
}

module.exports = { BeeWatcher, findReportDir, isReportDir, describeRun, REPORT, STATUS };
