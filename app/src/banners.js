// Hide other apps' pop-up banners (toasts) so the Gadget Pack can announce them instead.
// Opt-in only: the installer and the tray menu ask first.
//
// For every app under HKCU\...\Notifications\Settings this sets ShowBanner = 0. It never touches
// "Enabled" (notifications on/off), "ShowInActionCenter" (kept in the notification center, which
// is where Jinxie reads them) or Do Not Disturb. Before changing anything it saves:
//   banner-backup.json  each changed app's previous ShowBanner value (or that it had none), used to undo
//   banner-backup-<time>.reg  a full export of the key, for undoing by hand (double-click it)
// Apps that register for notifications later keep their banners until this is run again.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings';
const BACKUP = 'banner-backup.json';

function runReg(args) {
  return execFileSync('reg.exe', args, { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
}

// Output of `reg query <KEY> /s` -> { appId: { ShowBanner: 0, Enabled: 1, ... } } (DWORD values only)
function parseQuery(out, key = KEY) {
  const apps = {};
  const prefix = key.replace(/^HKCU\\/i, 'HKEY_CURRENT_USER\\').toLowerCase() + '\\';
  let cur = null;
  for (const raw of String(out).split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    if (!line) continue;
    if (/^HKEY_/i.test(line)) {
      const rest = line.toLowerCase().startsWith(prefix) ? line.slice(prefix.length) : null;
      // only the apps themselves, not deeper subkeys
      cur = rest && !rest.includes('\\') ? (apps[rest] = apps[rest] || {}) : null;
      continue;
    }
    const m = cur && line.match(/^\s+(\S.*?)\s{2,}REG_DWORD\s+0x([0-9a-f]+)$/i);
    if (m) cur[m[1]] = parseInt(m[2], 16);
  }
  return apps;
}

// Which apps change, and what to remember for undo: [{ app, before }] (before: number, or null = no value)
function planOff(apps) {
  return Object.entries(apps)
    .filter(([, v]) => v.ShowBanner !== 0)
    .map(([app, v]) => ({ app, before: typeof v.ShowBanner === 'number' ? v.ShowBanner : null }));
}

class Banners {
  constructor(dir, reg = runReg) { this.dir = dir; this.reg = reg; }
  get backupFile() { return path.join(this.dir, BACKUP); }
  isHidden() { return fs.existsSync(this.backupFile); }
  readApps() { return parseQuery(this.reg(['query', KEY, '/s'])); }

  // Returns { changed, already, regBackup }.
  hide() {
    if (process.platform !== 'win32' && this.reg === runReg) throw new Error('Only on Windows');
    fs.mkdirSync(this.dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
    const regBackup = path.join(this.dir, `banner-backup-${stamp}.reg`);
    this.reg(['export', KEY, regBackup, '/y']);
    const apps = this.readApps();
    const plan = planOff(apps);
    // keep what an earlier run saved, so undo still goes back to the original values
    const old = this.isHidden() ? JSON.parse(fs.readFileSync(this.backupFile, 'utf8')) : { apps: [] };
    const known = new Set(old.apps.map((a) => a.app));
    const record = { savedAt: new Date().toISOString(), regBackup, apps: [...old.apps, ...plan.filter((p) => !known.has(p.app))] };
    // write the undo record before changing anything
    fs.writeFileSync(this.backupFile, JSON.stringify(record, null, 2));
    for (const { app } of plan) this.reg(['add', `${KEY}\\${app}`, '/v', 'ShowBanner', '/t', 'REG_DWORD', '/d', '0', '/f']);
    return { changed: plan.length, already: Object.keys(apps).length - plan.length, regBackup };
  }

  // Puts each changed app's banner setting back. Returns how many were restored.
  show() {
    if (!this.isHidden()) return 0;
    const record = JSON.parse(fs.readFileSync(this.backupFile, 'utf8'));
    let n = 0;
    for (const { app, before } of record.apps || []) {
      if (!app || app.includes('\\')) continue;
      try {
        if (before === null) this.reg(['delete', `${KEY}\\${app}`, '/v', 'ShowBanner', '/f']);
        else this.reg(['add', `${KEY}\\${app}`, '/v', 'ShowBanner', '/t', 'REG_DWORD', '/d', String(before), '/f']);
        n++;
      } catch { /* the app's key may be gone (uninstalled); nothing to restore */ }
    }
    fs.renameSync(this.backupFile, this.backupFile.replace(/\.json$/, `-restored-${Date.now()}.json`));
    return n;
  }
}

module.exports = { Banners, parseQuery, planOff, KEY };
