// Each character's notification queue (shown above that character until dismissed).
// Each item: { id, kind, mood, title, body, source, time, character, action, triage }
// triage is 'now' for items that need you (see src/watch.js), else 'later' or absent.
// Items are saved to a file, so they survive a restart until dismissed.
// `action` stays in the main process; the window only learns whether an item can be opened.

const fs = require('fs');

const MAX_PER_CHARACTER = 40;

// Reactions that don't get a link (nothing to open or act on).
const NO_LINK = new Set(['hello', 'click', 'sleep', 'wake', 'lock', 'unlock',
  'onWatch', 'debrief', 'allClear', 'missionStart', 'missionEnd', 'wins', 'calm']);

// URL schemes a notification may open. Anything else falls back to opening the app itself.
const SAFE_SCHEMES = new Set([
  'https:', 'http:', 'mailto:', 'ms-settings:', 'claude:', 'msteams:', 'ms-outlook:', 'outlook:', 'outlookmail:',
  'discord:', 'slack:', 'spotify:', 'zoommtg:', 'zoomus:', 'whatsapp:', 'tg:', 'steam:', 'ms-teams:',
]);

const SETTINGS_FOR = {
  onBattery: 'ms-settings:batterysaver',
  onAC: 'ms-settings:batterysaver',
  batteryLow: 'ms-settings:batterysaver',
  batteryCritical: 'ms-settings:batterysaver',
  offline: 'ms-settings:network-status',
  online: 'ms-settings:network-status',
  displayAdded: 'ms-settings:display',
  displayRemoved: 'ms-settings:display',
};

function safeUrl(u) {
  if (!u || typeof u !== 'string') return null;
  try {
    const url = new URL(u.trim());
    return SAFE_SCHEMES.has(url.protocol.toLowerCase()) ? url.toString() : null;
  } catch { return null; }
}

class Feed {
  constructor(onChange, file = null) {
    this.items = [];
    this.nextId = 1;
    this.onChange = onChange || (() => {});
    this.file = file;
    if (file) {
      try {
        const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (Array.isArray(saved.items)) this.items = saved.items.filter((x) => x && x.id && x.title && !x.ask);
        this.nextId = Math.max(1, ...this.items.map((x) => x.id + 1));
      } catch {}
    }
  }

  changed() {
    if (this.file) {
      // an open permission request can't outlive this run, and its command may hold something private
      try { fs.writeFileSync(this.file, JSON.stringify({ items: this.items.filter((x) => !x.ask) }, null, 1)); } catch {}
    }
    this.onChange(this.list());
  }

  // r = reaction ({kind, mood, line, bubble}); action = how to open it (or null)
  // character = whose queue it goes in
  add(r, action = null, source = '', character = null) {
    if (!r || NO_LINK.has(r.kind)) return null;
    if (!action && SETTINGS_FOR[r.kind]) action = { type: 'url', url: SETTINGS_FOR[r.kind] };
    const item = {
      id: this.nextId++,
      kind: r.kind,
      mood: r.mood || 'happy',
      title: r.cardTitle || r.bubble || r.line || r.kind,
      body: String(r.body || '').slice(0, 1200),
      source,
      time: Date.now(),
      character: character || r.character || 'jinxie',
      action,
    };
    if (r.triage) item.triage = r.triage;
    if (r.ask) item.ask = r.ask; // Claude Code is waiting for Allow or Deny (see src/asks.js)
    this.items.unshift(item);
    // keep each queue to a sane length: drop that character's oldest
    const mine = this.items.filter((x) => x.character === item.character);
    if (mine.length > MAX_PER_CHARACTER) {
      const drop = new Set(mine.slice(MAX_PER_CHARACTER));
      this.items = this.items.filter((x) => !drop.has(x));
    }
    this.changed();
    return item;
  }

  take(id) {
    const i = this.items.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const [item] = this.items.splice(i, 1);
    this.changed();
    return item;
  }

  // A permission request that can't be answered here any more: drop its card, or keep it as a plain one.
  settleAsk(key, keep = false) {
    const item = this.items.find((x) => x.ask && x.ask.key === key);
    if (!item) return null;
    if (!keep) return this.take(item.id);
    delete item.ask;
    item.body = 'Still waiting for your answer in Claude Code.';
    this.changed();
    return item;
  }

  // Drop cards that no longer apply, whoever has them.
  removeKinds(kinds) {
    const left = this.items.filter((x) => !kinds.includes(x.kind));
    if (left.length === this.items.length) return;
    this.items = left;
    this.changed();
  }

  // Clear one character's queue, or everything.
  clear(character = null) {
    this.items = character ? this.items.filter((x) => x.character !== character) : [];
    this.changed();
  }

  // Characters that have something waiting.
  owners() { return [...new Set(this.items.map((x) => x.character))]; }

  // Items that still need you (triaged "now").
  needsYou() { return this.items.filter((x) => x.triage === 'now'); }

  // What the window gets: no URLs or paths, just text and whether it opens something.
  list() {
    return this.items.map(({ id, kind, mood, title, body, source, time, character, action, triage, ask }) =>
      ({ id, kind, mood, title, body: body || '', source, time, character, triage, canOpen: !!action, ask }));
  }
}

// Turn a toast from another app into an action: its own deep link when it has a safe one;
// otherwise hand the toast's launch argument back to the app that sent it, the way clicking
// the toast would (see win-apps.js), so it can open that message; otherwise just open the app.
// A launch value that is a link with an unsafe scheme is never passed on.
function toastAction(n) {
  const url = safeUrl(n.launch);
  if (url) return { type: 'url', url };
  if (!n.handler) return null;
  const args = typeof n.args === 'string' ? n.args : '';
  if (args && !n.launch) return { type: 'toast', handler: String(n.handler), launch: args.slice(0, 4000) };
  return { type: 'app', handler: String(n.handler) };
}

module.exports = { Feed, toastAction, safeUrl, NO_LINK };
