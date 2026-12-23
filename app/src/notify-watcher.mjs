// Watches Windows' notification database for new toast notifications and prints
// one JSON line per toast: {"handler": "<app ID>", "xml": "<toast XML>"}.
// Runs as a child of the app on Electron's own Node (ELECTRON_RUN_AS_NODE), which has node:sqlite.
// Read-only: it copies the database to a temp folder and reads the copy.
//
// Usage: node notify-watcher.mjs   (Node 22.13+ or the Pack Shack app)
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

// The toast's XML as text; the app reads the title, message and link out of it (src/toast-xml.js).
function payloadXml(payload) {
  if (!payload) return '';
  const xml = typeof payload === 'string' ? payload : Buffer.from(payload).toString('utf8');
  return xml.slice(0, 32000);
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
    process.stdout.write(JSON.stringify({ handler: r.handler || '', xml: payloadXml(r.payload) }) + '\n');
  }
}, 4000);

process.on('exit', () => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch {} });
process.stdin.on('end', () => process.exit(0)); // quit when the app quits
process.stdin.resume();
