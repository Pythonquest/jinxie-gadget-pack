// The Pack on watch: one member takes the watch so you don't have to.
// Every event is sorted into one of three piles before anyone speaks:
//   now     - needs you now: speaks up right away (Claude questions, errors, phishing...)
//   later   - can wait: goes in the queue quietly and into the next debrief
//   handled - the gang's got it: logged only, counted in the debrief ("the Pack handled 12 things")
// Plain logic only (no Electron), so it can be tested.

const { CAST } = require('../cast/cast');

const NOW = new Set(['question', 'permission', 'error', 'rateLimit', 'phishing', 'batteryCritical', 'done']);
const LATER = new Set(['idle', 'notification', 'batteryLow', 'offline', 'beeSyncError']);
// The Bee sync alarm needs you now, except in a focus mission, where it waits.
const NOW_UNLESS_FOCUS = new Set(['beeSyncStopped', 'beeSyncFailing']);
// everything else (toolError, marketing, sleep, wake, lock, unlock, power and screen changes, online, beeSync)
// is handled by the Pack.

// A notification whose text says it is urgent gets through anyway.
const URGENT = /\b(urgent|asap|emergency|immediately|right away|time.?sensitive|action required|security alert|verification code|2fa|one.?time (pass)?code)\b/i;

// ctx = { focus: in a focus mission, doneCanWait: finished jobs wait for the debrief, text: notification text }
function triage(kind, ctx = {}) {
  if (kind === 'notification' && ctx.text && URGENT.test(String(ctx.text))) return 'now';
  if (kind === 'done') return ctx.focus || ctx.doneCanWait ? 'later' : 'now';
  if (NOW_UNLESS_FOCUS.has(kind)) return ctx.focus ? 'later' : 'now';
  if (NOW.has(kind)) return 'now';
  if (LATER.has(kind)) return 'later';
  return 'handled';
}

// Bates steps in first when one of these lands, or when things pile up.
const ROUGH = new Set(['error', 'rateLimit', 'batteryCritical']);
const PILEUP = 3;                    // this many "needs you" items...
const PILEUP_WINDOW = 10 * 60e3;     // ...within ten minutes
const CALM_COOLDOWN = 15 * 60e3;     // and at most once every fifteen minutes
function needsCalm(kind, recentNow = [], lastCalm = 0, t = Date.now()) {
  if (t - lastCalm < CALM_COOLDOWN) return false;
  if (ROUGH.has(kind)) return true;
  return recentNow.filter((x) => t - x < PILEUP_WINDOW).length >= PILEUP;
}

// When scheduled debriefs happen. Hours are local time.
const DEBRIEF_SCHEDULES = {
  hourly: { label: 'Every hour', hours: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21] },
  '2h': { label: 'Every two hours', hours: [8, 10, 12, 14, 16, 18, 20] },
  set: { label: 'Four times a day (9, noon, 3, 6)', hours: [9, 12, 15, 18] },
  ask: { label: 'Only when I ask', hours: [] },
};
// The latest debrief slot at or before `t` (ms), or 0.
function lastSlot(schedule, t = Date.now()) {
  const s = DEBRIEF_SCHEDULES[schedule];
  if (!s || !s.hours.length) return 0;
  const d = new Date(t);
  for (let back = 0; back < 2; back++) {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
    for (const h of [...s.hours].sort((a, b) => b - a)) {
      const slot = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h).getTime();
      if (slot <= t) return slot;
    }
  }
  return 0;
}
// Is a debrief due? Only within an hour of its slot, so a PC that slept all night doesn't debrief at 3 AM.
function debriefDue(schedule, lastDebrief, t = Date.now()) {
  const slot = lastSlot(schedule, t);
  return !!slot && slot > (lastDebrief || 0) && t - slot < 60 * 60e3;
}

function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }

const LATER_LABELS = {
  done: ['job done', 'jobs done'],
  idle: ['Claude reminder', 'Claude reminders'],
  batteryLow: ['low-battery warning', 'low-battery warnings'],
  offline: ['network drop', 'network drops'],
  beeSyncError: ['Bee sync error', 'Bee sync errors'],
  beeSyncStopped: ['Bee sync alarm', 'Bee sync alarms'],
  beeSyncFailing: ['Bee sync alarm', 'Bee sync alarms'],
};

// What came in since the last debrief. entries = pack-log entries; pending = "needs you" items still waiting.
// Returns null when there is nothing to report.
function debriefText(entries, pending = 0, when = 'While you were heads-down') {
  const later = entries.filter((e) => e.triage === 'later');
  const handled = entries.filter((e) => e.triage === 'handled').length;
  const parts = [];
  const notes = later.filter((e) => e.kind === 'notification');
  if (notes.length) {
    const by = {};
    for (const e of notes) if (e.source) by[e.source] = (by[e.source] || 0) + 1;
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, n]) => `${a} ${n}`);
    parts.push(plural(notes.length, 'app notification', 'app notifications') + (top.length ? ` (${top.join(', ')})` : ''));
  }
  const counts = {};
  for (const e of later) if (e.kind !== 'notification') counts[e.kind] = (counts[e.kind] || 0) + 1;
  for (const [kind, n] of Object.entries(counts)) {
    const [one, many] = LATER_LABELS[kind] || ['other thing', 'other things'];
    parts.push(plural(n, one, many));
  }
  if (!parts.length && !handled && !pending) return null;
  let text = parts.length ? `${when}: ${parts.join(', ')}.` : `${when}: nothing that needs a look.`;
  if (handled) text += ` The Pack handled ${plural(handled, 'other thing', 'other things')}.`;
  text += pending ? ` ${plural(pending, 'thing still needs you', 'things still need you')}.` : ' Nothing needs you right now.';
  return text;
}

// Neuro's wins log: what got finished today, so the day closes on what got done.
function winsText(entries) {
  const done = entries.filter((e) => e.kind === 'done');
  const missions = entries.filter((e) => e.kind === 'missionEnd').length;
  const bee = entries.filter((e) => e.kind === 'beeSync').length;
  const handled = entries.filter((e) => e.triage === 'handled').length;
  const parts = [];
  if (done.length) {
    const projects = [...new Set(done.map((e) => e.project).filter(Boolean))].slice(0, 4);
    parts.push(plural(done.length, 'job done', 'jobs done') + (projects.length ? ` (${projects.join(', ')})` : ''));
  }
  if (missions) parts.push(plural(missions, 'focus mission', 'focus missions'));
  if (bee) parts.push(plural(bee, 'Bee sync', 'Bee syncs'));
  if (!parts.length) return 'No wins logged yet today. Showing up counts too.';
  let text = `Wins today: ${parts.join(', ')}.`;
  if (handled) text += ` And the Pack handled ${plural(handled, 'thing', 'things')} so you didn't have to.`;
  return text;
}

// Lines for the watch, per member. Fixed lines get clip names <id>_<kind>_<n> (all recorded).
const WATCH_LINES = {
  jinxie: {
    onWatch: ["Jinxie's on watch, pally wally! Y'all focus, I got the door."],
    debrief: ['Debrief time, pally wally!'],
    allClear: ["All clear, really truly! Nothin' needs y'all right now."],
    missionStart: ["Mission's a go! The Pack's got the door, so y'all just do yer thing, neh?"],
    missionEnd: ["Mission complete! Sure as sure, y'all crushed it!"],
    wins: ["Jinxie's case file of wins fer today!"],
    calm: ["Deep breath, pally wally. Nothin's on fire. One thing at a time, neh?"],
  },
  bates: {
    onWatch: ['Bates on watch. You focus. I will tell you only what matters.'],
    debrief: ['Debrief.'],
    allClear: ['All clear. Nothing requires your attention.'],
    missionStart: ['Focus mission started. I will hold all non-urgent transmissions.'],
    missionEnd: ['Mission complete. Well done.'],
    wins: ['Here is what you accomplished today.'],
    calm: [
      "Nothing is on fire. One thing at a time.",
      "Take a breath. The Pack has the rest. Just this one thing.",
      "It's handled. Look at this one, then the next.",
    ],
  },
  hexie: {
    onWatch: ["Hexie's on the door! Nobody bugs you unless it matters."],
    debrief: ["Rundown time!"],
    allClear: ["All clear, boss! Nothin' needs you."],
    missionStart: ["Mission's a go! Heads down, boss. Nobody gets past me."],
    missionEnd: ["Golly, mission complete! You did it!", "Willikers, that's a wrap! Nice work, boss!"],
    wins: ["Here's what you knocked out today!"],
    calm: ["Hey. Breathe. I've got your back. One thing at a time."],
  },
  gideon: {
    onWatch: ["Gideon's got the door. You focus. I'll only knock if it matters."],
    debrief: ['Um, quick debrief.'],
    allClear: ["All clear. Nothing needs you. I checked."],
    missionStart: ["Mission's on. I'll keep the door. You've got this."],
    missionEnd: ["Mission done. That was really good work."],
    wins: ["Here's what you got done today."],
    calm: ["It's okay. Nothing's on fire. One thing at a time."],
  },
  neuro: {
    onWatch: ["Neuro on watch, brah. You vibe, I'll scan."],
    debrief: ["Here's the 411, my bros."],
    allClear: ["All clear, dude. Nothin' needs you. Ride the wave."],
    missionStart: ["Focus mission, let's gooo! I'll keep the noise down, brah."],
    missionEnd: ["Mission complete, my bros! That was fire."],
    wins: ["Wins log, my bros. Check it."],
    calm: ["Whoa, easy, brah. Nothin's on fire. One track at a time."],
  },
};
for (const [id, table] of Object.entries(WATCH_LINES)) {
  for (const [kind, list] of Object.entries(table)) {
    table[kind] = list.map((line, i) => ({ clip: `${id}_${kind.toLowerCase()}_${i + 1}`, line }));
  }
}

const WATCH_MOODS = {
  onWatch: ['happy', 'wave'], debrief: ['alert', 'wave'], allClear: ['happy', 'celebrate'],
  missionStart: ['alert', 'wave'], missionEnd: ['happy', 'celebrate'], wins: ['happy', 'celebrate'],
  calm: ['happy', 'wave'],
};

function pick(list, rnd = Math.random) { return list[Math.floor(rnd() * list.length)]; }

// A reaction for one of the watch's own events, spoken by `who` (falls back to Jinxie's lines).
function watchReaction(kind, who, extra = {}, rnd = Math.random) {
  const id = CAST[who] ? who : 'jinxie';
  const table = WATCH_LINES[id] || WATCH_LINES.jinxie;
  const [mood, anim] = WATCH_MOODS[kind] || ['happy', 'wave'];
  return { kind, character: id, mood, anim, ...pick(table[kind] || WATCH_LINES.jinxie[kind], rnd), ...extra };
}

const FOCUS_LENGTHS = [25, 50, 90];

module.exports = {
  triage, needsCalm, debriefDue, lastSlot, debriefText, winsText, watchReaction,
  WATCH_LINES, WATCH_MOODS, DEBRIEF_SCHEDULES, FOCUS_LENGTHS, URGENT,
};
