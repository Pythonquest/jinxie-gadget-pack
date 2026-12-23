// Adds Pack Shack's hooks to %USERPROFILE%\.claude\settings.json without touching other settings.
// Makes a backup first (settings.json.jinxie-backup). Run: node merge-hooks.js
const fs = require('fs'), path = require('path'), os = require('os');
const file = path.join(os.homedir(), '.claude', 'settings.json');
const add = JSON.parse(fs.readFileSync(path.join(__dirname, 'claude-settings-hooks.json'), 'utf8')).hooks;
let cur = {};
if (fs.existsSync(file)) {
  fs.copyFileSync(file, file + '.jinxie-backup');
  cur = JSON.parse(fs.readFileSync(file, 'utf8'));
} else {
  fs.mkdirSync(path.dirname(file), { recursive: true });
}
cur.hooks = cur.hooks || {};
for (const [ev, groups] of Object.entries(add)) {
  const list = cur.hooks[ev] = cur.hooks[ev] || [];
  const already = list.some((g) => (g.hooks || []).some((h) => h.type === 'http' && /127\.0\.0\.1:47800/.test(h.url || '')));
  if (!already) list.push(...groups);
}
fs.writeFileSync(file, JSON.stringify(cur, null, 2));
console.log('Pack Shack hooks added to', file);
