// Game time: while a mini-game is open, nothing is spoken or shown on the desktop.
// Notifications still land in each character's queue and in the Pack's log, so nothing is lost.
// When the game window closes, whoever is on watch sums up what came in while you played.

const LABELS = {
  question: ['Claude question', 'Claude questions'],
  permission: ['permission request', 'permission requests'],
  idle: ['Claude reminder', 'Claude reminders'],
  done: ['finished Claude job', 'finished Claude jobs'],
  error: ['error', 'errors'],
  toolError: ['tool error', 'tool errors'],
  rateLimit: ['rate-limit warning', 'rate-limit warnings'],
  phishing: ['phishing warning', 'phishing warnings'],
  marketing: ['marketing message', 'marketing messages'],
  batteryLow: ['low-battery warning', 'low-battery warnings'],
  batteryCritical: ['battery alarm', 'battery alarms'],
  offline: ['network drop', 'network drops'],
  beeSync: ['Bee sync update', 'Bee sync updates'],
  beeSyncError: ['Bee sync error', 'Bee sync errors'],
  beeSyncStopped: ['Bee sync alarm', 'Bee sync alarms'],
  beeSyncFailing: ['Bee sync alarm', 'Bee sync alarms'],
};
// Things that only describe the PC coming and going; not worth a mention after a game.
const QUIET_KINDS = new Set(['hello', 'click', 'sleep', 'wake', 'lock', 'unlock', 'online', 'onAC', 'onBattery',
  'displayAdded', 'displayRemoved', 'onWatch', 'debrief', 'allClear', 'missionStart', 'missionEnd', 'wins', 'calm']);

function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }

// entries = Pack-log entries since the game started; pending = items still marked "needs you".
// Returns { count, text } (count 0 and text null when nothing came in).
function heldSummary(entries, pending = 0) {
  const kept = (entries || []).filter((e) => e && e.triage !== 'handled' && !QUIET_KINDS.has(e.kind));
  if (!kept.length) return { count: 0, text: null };
  const parts = [];
  const notes = kept.filter((e) => e.kind === 'notification');
  if (notes.length) {
    const by = {};
    for (const e of notes) if (e.source) by[e.source] = (by[e.source] || 0) + 1;
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, n]) => `${a} ${n}`);
    parts.push(plural(notes.length, 'app notification', 'app notifications') + (top.length ? ` (${top.join(', ')})` : ''));
  }
  const counts = {};
  for (const e of kept) if (e.kind !== 'notification') counts[e.kind] = (counts[e.kind] || 0) + 1;
  for (const [kind, n] of Object.entries(counts)) {
    const [one, many] = LABELS[kind] || ['other alert', 'other alerts'];
    parts.push(plural(n, one, many));
  }
  let text = `While you played: ${parts.join(', ')}.`;
  text += pending ? ` ${plural(pending, 'thing needs', 'things need')} you.` : ' Nothing urgent.';
  return { count: kept.length, text };
}

module.exports = { heldSummary };
