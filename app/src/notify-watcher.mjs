// Watches Windows' notification database for new toast notifications and prints
// one JSON line per toast: {"app": "...", "title": "..."}.
// Runs as a child of the app on Electron's own Node (ELECTRON_RUN_AS_NODE), which has node:sqlite.
// Read-only: it copies the database to a temp folder and reads the copy.
//
// Usage: node notify-watcher.mjs   (Node 22.13+ or the Jinxie app)
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SRC = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'Windows', 'Notifications', 'wpndatabase.db');
// Remove copies left behind by an earlier run that was killed before it could clean up.
for (const d of fs.readdirSync(os.tmpdir())) {
  if (d.startsWith('jinxie-wpn-')) { try { fs.rmSync(path.join(os.tmpdir(), d), { recursive: true, force: true }); } catch {} }
}
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'jinxie-wpn-'));
const COPY = path.join(TMP, 'wpn.db');

function snapshot() {
  for (const ext of ['', '-wal']) {
    const from = SRC + ext, to = COPY + ext;
    try { fs.copyFileSync(from, to); } catch { try { fs.rmSync(to, { force: true }); } catch {} }
  }
  return new DatabaseSync(COPY, { readOnly: false });
}

// The copy only exists for the moment it is read, then it is deleted.
function query(sql, ...args) {
  const db = snapshot();
  try { return db.prepare(sql).all(...args); } finally {
    db.close();
    for (const ext of ['', '-wal', '-shm', '-journal']) { try { fs.rmSync(COPY + ext, { force: true }); } catch {} }
  }
}

// "MSTeams_8wekyb3d8bbwe!MSTeams" -> "MSTeams"; "Microsoft.Office.OUTLOOK.EXE.15" -> "Outlook";
// "C:\\...\\Discord.exe" -> "Discord"; "Microsoft.Windows.Explorer" -> "Windows"
function appName(id) {
  if (!id) return 'An app';
  let s = String(id);
  if (s.includes('!')) s = s.split('!').pop();
  s = s.split(/[\\/]/).pop();
  s = s.replace(/_[a-z0-9]{13}$/i, '').replace(/\.exe(\.\d+)?$/i, '').replace(/\.\d+$/, '');
  const parts = s.split('.').filter((p) => p && !/^(microsoft|windows|com|app|desktop|exe|systemtoast)$/i.test(p));
  let name = parts.length ? parts[parts.length - 1] : (/windows/i.test(id) ? 'Windows' : s);
  const FRIENDLY = { outlook: 'Outlook', msteams: 'Teams', explorer: 'Windows', windowsterminal: 'Terminal' };
  if (FRIENDLY[name.toLowerCase()]) return FRIENDLY[name.toLowerCase()];
  if (/^[A-Z0-9]+$/.test(name) && name.length > 4) name = name[0] + name.slice(1).toLowerCase();
  return name.replace(/([a-z])([A-Z])/g, '$1 $2');
}

// All the toast's text lines, for the spam/phishing check in the app (never shown unless titles are on).
function allText(payload) {
  if (!payload) return '';
  const xml = Buffer.from(payload).toString('utf8');
  const parts = [...xml.matchAll(/<text[^>]*>([^<]{1,500})<\/text>/gi)].map((m) => m[1]);
  return parts.join(' \n ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").slice(0, 2000);
}

function firstText(payload) {
  if (!payload) return '';
  const xml = Buffer.isBuffer(payload) || payload instanceof Uint8Array ? Buffer.from(payload).toString('utf8') : String(payload);
  const m = xml.match(/<text[^>]*>([^<]{1,200})<\/text>/i);
  return m ? m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim() : '';
}

// The toast's own link (e.g. the exact chat or email), when it opens through a URL.
function launchUrl(payload) {
  if (!payload) return '';
  const xml = Buffer.from(payload).toString('utf8');
  const tag = xml.match(/<toast\b[^>]*>/i);
  if (!tag) return '';
  const launch = (tag[0].match(/\blaunch="([^"]{1,2000})"/i) || [])[1] || '';
  const decoded = launch.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  return /^[a-z][a-z0-9+.-]*:/i.test(decoded) ? decoded : '';
}

const SQL = `SELECT n.Id AS id, n.Type AS type, n.Payload AS payload, h.PrimaryId AS handler
  FROM Notification n LEFT JOIN NotificationHandler h ON h.RecordId = n.HandlerId
  WHERE n.Id > ? ORDER BY n.Id`;

let lastId = 0;
try {
  lastId = query('SELECT IFNULL(MAX(Id), 0) AS m FROM Notification')[0].m;
  process.stdout.write(JSON.stringify({ ready: true }) + '\n');
} catch (e) {
  process.stdout.write(JSON.stringify({ error: String(e.message || e) }) + '\n');
  process.exit(1);
}

setInterval(() => {
  let rows = [];
  try { rows = query(SQL, lastId); } catch { return; }
  for (const r of rows) {
    lastId = Math.max(lastId, Number(r.id));
    if (String(r.type).toLowerCase() !== 'toast') continue;
    if (/jinxie|electron/i.test(String(r.handler))) continue;
    process.stdout.write(JSON.stringify({ app: appName(r.handler), title: firstText(r.payload), text: allText(r.payload),
      handler: r.handler || '', launch: launchUrl(r.payload) }) + '\n');
  }
}, 4000);

process.on('exit', () => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch {} });
process.stdin.on('end', () => process.exit(0)); // quit when the app quits
process.stdin.resume();
