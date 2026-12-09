// Connects Claude Code to the Gadget Pack: adds (or removes) HTTP hooks in
// %USERPROFILE%\.claude\settings.json that POST to the app's local server.
// Other settings are left alone, and a backup (settings.json.jinxie-backup) is saved before each change.

const fs = require('fs');
const path = require('path');
const os = require('os');

const EVENTS = ['Notification', 'Stop', 'StopFailure', 'PostToolUseFailure'];
const settingsFile = (home = os.homedir()) => path.join(home, '.claude', 'settings.json');
const hookUrl = (port) => `http://127.0.0.1:${port}/hook`;
const isOurs = (h) => h && h.type === 'http' && /^http:\/\/127\.0\.0\.1:\d+\/hook$/.test(h.url || '');

function read(file) {
  if (!fs.existsSync(file)) return {};
  const txt = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  return txt.trim() ? JSON.parse(txt) : {}; // throws on a broken file, so we never overwrite it
}
function write(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) fs.copyFileSync(file, file + '.jinxie-backup');
  fs.writeFileSync(file, JSON.stringify(obj, null, 2));
}

function isConnected(home) {
  try {
    const cur = read(settingsFile(home));
    return EVENTS.every((ev) => ((cur.hooks || {})[ev] || []).some((g) => (g.hooks || []).some(isOurs)));
  } catch { return false; }
}

function connect(port = 47800, home) {
  const file = settingsFile(home);
  const cur = read(file);
  cur.hooks = cur.hooks || {};
  for (const ev of EVENTS) {
    const list = cur.hooks[ev] = cur.hooks[ev] || [];
    if (!list.some((g) => (g.hooks || []).some(isOurs))) list.push({ hooks: [{ type: 'http', url: hookUrl(port), timeout: 3 }] });
  }
  write(file, cur);
  return file;
}

function disconnect(home) {
  const file = settingsFile(home);
  const cur = read(file);
  if (!cur.hooks) return file;
  for (const ev of Object.keys(cur.hooks)) {
    const groups = (cur.hooks[ev] || [])
      .map((g) => ({ ...g, hooks: (g.hooks || []).filter((h) => !isOurs(h)) }))
      .filter((g) => g.hooks.length);
    if (groups.length) cur.hooks[ev] = groups; else delete cur.hooks[ev];
  }
  if (!Object.keys(cur.hooks).length) delete cur.hooks;
  write(file, cur);
  return file;
}

module.exports = { connect, disconnect, isConnected, settingsFile };
