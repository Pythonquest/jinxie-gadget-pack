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

const fs = require('fs');
const path = require('path');
const os = require('os');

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
  const errors = Array.isArray(rep.errors) ? rep.errors : [];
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
  // onEvent({ kind, text }, dir) for each new run worth mentioning, or a lost connection
  constructor(dir, onEvent, { interval = 15000, quiet = true } = {}) {
    this.dir = dir;
    this.onEvent = onEvent;
    this.quiet = quiet;
    const rep = readJson(path.join(dir, REPORT));
    const st = readJson(path.join(dir, STATUS));
    this.lastRun = rep ? String(rep.checkedAt || '') : '';
    this.lastStatus = st ? String(st.status || '') : '';
    this.timer = setInterval(() => this.check(), interval);
    if (this.timer.unref) this.timer.unref();
  }
  // Look for a new run report or a change in Bee's connection. Returns what was reported.
  check() {
    const said = [];
    const rep = readJson(path.join(this.dir, REPORT));
    if (rep && rep.checkedAt && String(rep.checkedAt) !== this.lastRun) {
      this.lastRun = String(rep.checkedAt);
      const ev = describeRun(rep, { quiet: this.quiet });
      if (ev) said.push(ev);
    }
    const st = readJson(path.join(this.dir, STATUS));
    const status = st ? String(st.status || '') : '';
    if (status && status !== this.lastStatus) {
      if (status !== 'connected') said.push({ kind: 'beeSyncError', text: `Bee is ${status}. The sync can't reach it.` });
      this.lastStatus = status;
    }
    for (const ev of said) this.onEvent(ev, this.dir);
    return said;
  }
  stop() { clearInterval(this.timer); }
}

module.exports = { BeeWatcher, findReportDir, isReportDir, describeRun, REPORT, STATUS };
