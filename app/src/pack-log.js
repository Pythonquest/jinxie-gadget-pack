// Neuro's session log: every reaction the Pack gives is written to a small daily file,
// so Neuro can give a recap and Bates a briefing. Kept on this PC only, in the app's data folder.
// Each line: {"t": ms, "kind": "...", "who": "neuro", "source": "Outlook", "triage": "later", "project": "my-repo"}
// (no message text; triage and project only when known).

const fs = require('fs');
const path = require('path');

function dayKey(t = Date.now()) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

class PackLog {
  constructor(dir) {
    this.dir = dir;
    try { fs.mkdirSync(dir, { recursive: true }); } catch {}
  }

  file(t) { return path.join(this.dir, `${dayKey(t)}.jsonl`); }

  add(r, source = '', extra = {}) {
    if (!r || !r.kind) return;
    const entry = { t: Date.now(), kind: r.kind, who: r.character || 'jinxie', source: String(source || '').slice(0, 80) };
    if (extra.triage) entry.triage = extra.triage;
    if (extra.project) entry.project = String(extra.project).slice(0, 60);
    try { fs.appendFileSync(this.file(entry.t), JSON.stringify(entry) + '\n'); } catch {}
  }

  read(t = Date.now()) {
    try {
      return fs.readFileSync(this.file(t), 'utf8').split('\n').filter(Boolean).map((l) => {
        try { return JSON.parse(l); } catch { return null; }
      }).filter(Boolean);
    } catch { return []; }
  }

  // Entries from `since` (ms) up to now, across days.
  since(since) {
    const out = [];
    for (let t = since; t <= Date.now() + 864e5; t += 864e5) {
      for (const e of this.read(t)) if (e.t >= since) out.push(e);
      if (dayKey(t) === dayKey()) break;
    }
    return out;
  }
}

function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }

// Neuro's recap of today's Claude work and alerts.
function recapText(entries) {
  const c = {};
  for (const e of entries) c[e.kind] = (c[e.kind] || 0) + 1;
  const parts = [];
  if (c.done) parts.push(plural(c.done, 'job done', 'jobs done'));
  if (c.question || c.idle) parts.push(plural((c.question || 0) + (c.idle || 0), 'question', 'questions'));
  if (c.permission) parts.push(plural(c.permission, 'permission prompt', 'permission prompts'));
  const errs = (c.error || 0) + (c.toolError || 0);
  if (errs) parts.push(plural(errs, 'error', 'errors'));
  if (c.rateLimit) parts.push(plural(c.rateLimit, 'rate limit', 'rate limits'));
  if (c.notification) parts.push(plural(c.notification, 'notification', 'notifications'));
  if (c.phishing) parts.push(plural(c.phishing, 'phishing warning', 'phishing warnings'));
  if (c.offline) parts.push(plural(c.offline, 'network drop', 'network drops'));
  if (!parts.length) return { line: 'Quiet day so far, my bros. Nothing in the log yet.', bubble: 'Nothing logged today.' };
  return { line: `Recap time, my bros: ${parts.join(', ')}.`, bubble: `Today: ${parts.join(' · ')}` };
}

// Bates's briefing on other apps' notifications since `sinceLabel`.
function briefingText(entries, sinceLabel = 'today') {
  const notes = entries.filter((e) => e.kind === 'notification');
  const phish = entries.filter((e) => e.kind === 'phishing').length;
  const ads = entries.filter((e) => e.kind === 'marketing').length;
  if (!notes.length && !phish && !ads) return { line: `No new transmissions ${sinceLabel}.`, bubble: `No notifications ${sinceLabel}.` };
  const by = {};
  for (const e of notes) if (e.source) by[e.source] = (by[e.source] || 0) + 1;
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, n]) => `${a} (${n})`);
  let line = `Briefing. ${plural(notes.length, 'notification', 'notifications')} ${sinceLabel}`;
  if (top.length) line += `, mostly from ${top.join(', ')}`;
  line += '.';
  if (phish) line += ` Hexie stopped ${plural(phish, 'phishing attempt', 'phishing attempts')}.`;
  if (ads) line += ` ${plural(ads, 'was an advertisement', 'were advertisements')}.`;
  return { line, bubble: line.replace(/^Briefing\. /, '') };
}

module.exports = { PackLog, recapText, briefingText, dayKey };
