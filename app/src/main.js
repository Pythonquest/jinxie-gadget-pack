// Pack Shack, the Gadget Pack's desktop companions: Electron main process.
// - Transparent, frameless, always-on-top window that floats on the desktop.
// - Local HTTP server on 127.0.0.1 that Claude Code HTTP hooks POST to.
// - Tray icon with Voice (always / critical only / never) / Tool-error chatter / Quit.
// - Options dialog (options/): every tray setting on themed tabs, kept in step with the tray both ways.

const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, shell, dialog, globalShortcut } = require('electron');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { mapHook, react: plainReact, greeting } = require('./events');
const { CAST, GROUPS, PACK_ORDER, whoHandles } = require('../cast/cast');
const { PackLog, recapText, briefingText, dayKey } = require('./pack-log');
const { startSystemEvents } = require('./system-events');
const { Feed, toastAction } = require('./feed');
const { Asks } = require('./asks');
const { parseToast, appName } = require('./toast-xml');
const winApps = require('./win-apps');
const { classify } = require('./spam-check');
const { BeeWatcher, findReportDir, isReportDir } = require('./bee-sync');
const { alarmHours, BEE_ALARMS } = require('./bee-alarm');
const { detectBee } = require('./bee-detect');
const claudeHooks = require('./claude-hooks');
const { Banners } = require('./banners');
const { setPersonalLines } = require('./lines');
const { SPEECH_MODES, isCritical, speaks, speaksOnWatch, migrateSpeech } = require('./speech');
const { triage, needsCalm, debriefDue, debriefText, winsText, watchReaction, DEBRIEF_SCHEDULES, FOCUS_LENGTHS } = require('./watch');
const { waitingClip, notificationTail } = require('./phrases');
const { heldSummary } = require('./game-mode');
const { SPLASH_MODES, splashWanted } = require('./splash');
const { storyWanted, storyMuted } = require('./story');
const { forgetProgressFile, forgetStoryFile } = require('./forget');
const RING = require('../renderer/ring');
const OPTIONS = require('./options');

// Same settings folder whether Pack Shack runs from source (npm start) or from the installer. The folder (and the
// 'Jinxie' Run entry below) keep the names from before the app was called Pack Shack, so updates carry everything over.
app.setPath('userData', path.join(app.getPath('appData'), 'jinxie-desktop-pet'));

// Lines recorded for one person (e.g. a welcome-back by name) are used only when their clip is on disk.
// The installer leaves those clips out, so everyone else hears the general lines.
setPersonalLines((clip) => fs.existsSync(path.join(__dirname, '..', 'voice', clip + '.mp3')));

// Pop-up banners of other apps, hidden only if the person says yes (installer or tray menu).
const banners = new Banners(app.getPath('userData'));

// Installer and uninstaller commands; each does its job and exits without starting the Pack:
//   --disconnect-claude  take the hooks back out of Claude Code's settings
//   --banners-off        hide other apps' pop-up banners (the installer asks first)
//   --banners-on         put them back the way they were (the uninstaller asks first)
//   --forget-progress    clear mini-game progress and the lead's last screen position (the uninstaller asks first)
//   --new-install        play the story intro on the next start (the installer, unless it's updating)
const CLI_ONLY = ['--disconnect-claude', '--banners-off', '--banners-on', '--forget-progress', '--new-install'].some((f) => process.argv.includes(f));
if (process.argv.includes('--disconnect-claude')) { try { claudeHooks.disconnect(); } catch {} }
if (process.argv.includes('--banners-off')) { try { banners.hide(); } catch (e) { console.error(e.message); } }
if (process.argv.includes('--banners-on')) { try { banners.show(); } catch (e) { console.error(e.message); } }
if (process.argv.includes('--forget-progress')) {
  try { forgetProgressFile(path.join(app.getPath('userData'), 'jinxie-settings.json')); } catch (e) { console.error(e.message); }
}
if (process.argv.includes('--new-install')) {
  try { forgetStoryFile(path.join(app.getPath('userData'), 'jinxie-settings.json')); } catch (e) { console.error(e.message); }
}

// Let Jinxie speak without needing a click first.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// 2D portraits are the default look; set JINXIE_MODE=3d to use the Blender model instead.
const MODE = (process.env.JINXIE_MODE || (fs.existsSync(path.join(__dirname, '..', 'portraits', 'portraits.js')) ? '2d' : '3d')).toLowerCase();

const PORT = Number(process.env.JINXIE_PORT || 47800);
// Window width depends on the display mode: lead only, lead + one guest, or the whole Pack in a row.
const WIDTHS = { lead: 420, cameo: 780, pack: 1400 };
// Never wider than the screen it is on, so nobody at the ends of the row is pushed off the edge.
// Outside Full Pack mode the window widens so every character with a notification queue fits beside the lead.
const GUEST_W = 330;
function queueGuests() {
  const lead = CAST[settings.lead] ? settings.lead : 'jinxie';
  return feed.owners().filter((id) => id !== lead && CAST[id]);
}
const winW = () => {
  let w = WIDTHS[settings.display] || WIDTHS.cameo;
  if (settings.display !== 'pack') {
    // in cameo mode leave room for one more guest who drops in to speak
    const g = queueGuests().length + (settings.display === 'cameo' ? 1 : 0);
    if (queueGuests().length) w = Math.max(w, WIDTHS.lead + GUEST_W * g);
  }
  try {
    const b = win && !win.isDestroyed() ? win.getBounds() : null;
    const wa = (b ? screen.getDisplayMatching(b) : screen.getPrimaryDisplay()).workArea;
    return Math.min(w, wa.width);
  } catch { return w; }
};
const WIN_H = 760; // top 200px holds the notification links, the Pack lives in the bottom 560px
const SETTINGS_FILE = path.join(app.getPath('userData'), 'jinxie-settings.json');

let win = null;
let tray = null;
// Claude Code's open permission requests (src/asks.js); each has a card with Allow and Deny in the feed.
const asks = new Asks((key, why) => feed.settleAsk(key, why === 'expired'));
const feed = new Feed((list) => {
  asks.keepOnly(new Set(list.map((x) => x.ask && x.ask.key))); // a dismissed card leaves the question to Claude Code
  sendHeldCount();
  checkAllClear();
  if (!win || win.isDestroyed()) return;
  fitWindow();
  win.webContents.send('jinxie:feed', list);
}, path.join(app.getPath('userData'), 'jinxie-queues.json'));

// Resize to fit the characters that have queues, keeping the bottom-right corner in place.
function fitWindow() {
  if (!win || win.isDestroyed()) return;
  const b = win.getBounds(), w = winW();
  if (b.width === w) return;
  win.setBounds({ x: Math.round(b.x + b.width - w), y: b.y, width: w, height: WIN_H });
  ensureOnScreen();
}
let settings = {
  // How often the Pack speaks out loud: 'always', 'critical' or 'never' (src/speech.js). Replaces "Mute voice".
  speech: 'always', toolErrors: false, systemEvents: true, appNotifications: true, claudeAppToasts: true, spamWarnings: true,
  // Show what other apps' notifications say (title and message), not just which app sent them.
  // (Replaces the old notificationTitles setting, which was off by default.)
  notificationText: true, x: null, y: null,
  // Gadget Pack
  lead: 'jinxie', display: 'cameo', hidden: [], roles: {}, handoffs: true, banter: true,
  quietHours: 'off', dailyBriefing: true, lastBriefing: 0,
  // Bee AI sync: 'auto' = on only when Bee AI is found on this PC (see src/bee-detect.js)
  beeSyncMode: 'auto', beeSyncDir: null, beeQuietRuns: true, beeToastSeen: false,
  // The alarm for a sync that stops or keeps failing (src/bee-alarm.js), and what it remembers between starts
  beeAlarm: '3h', beeHealth: null,
  // Claude Code connection: offered once on first run
  offeredClaudeHooks: false,
  // Allow and Deny buttons for Claude Code's permission requests (src/asks.js). They need two more hooks than
  // versions before 1.16.0 added, so an existing connection gets those once.
  desktopAnswers: true, answerHooksAdded: false,
  // The Pack on watch (src/watch.js): one member takes the watch, only what needs you speaks up,
  // the rest waits for a debrief at the times you pick.
  watchOn: true, watcher: 'gideon', debriefEvery: '2h', lastDebrief: 0, doneCanWait: false,
  calmFriend: true, winsAtSignOff: true, lastWins: 0,
  focusStart: 0, focusUntil: 0,
  // Start-up splash (splash/): 'always', 'manual' (not when starting with Windows) or 'off'. See src/splash.js.
  splash: 'always',
  // Story intro (intro/): plays by itself once per install, then only from the menu. See src/story.js.
  storySeen: false,
  // Mini-games (games/): sound switches and progress. Notifications are held while a game is open.
  games: { music: true, voices: true, sfx: true, volume: 0.8, solved: {}, hackLevel: 1, hackBest: {}, eyejacks: 0, eyejackSeen: false, doorBest: null, doorPlays: 0,
    tuneBest: null, tunePlays: 0, tuneLast: 0, tuneWeeks: 0 },
  // Quick-start gadget ring beside the lead (renderer/ring.js): kept open when pinned; the hotkey opens it.
  ringPinned: false, ringHotkey: true,
};
const packLog = new PackLog(path.join(app.getPath('userData'), 'pack-log'));

// What the event planner needs to know about the cast.
function castSettings() {
  return { lead: settings.lead, display: settings.display, hidden: settings.hidden, roles: settings.roles, handoffs: settings.handoffs, banter: settings.banter };
}
const react = (kind, extra = {}) => plainReact(kind, extra, castSettings());
// Each notification goes in the queue of the character whose job it is (even in lead-only mode).
function queueOwner(r) { return whoHandles(r.kind, { ...castSettings(), display: 'pack' }); }
function feedAdd(r, action, source, ctx = {}) { packLog.add(r, ctx.logSource || source, { project: ctx.project }); return feed.add(r, action, source, queueOwner(r)); }
// A card for another app's notification: its title and message (when text is on), and where it came from.
// keepTitle: keep the reaction's own line as the card's title (warnings), with the message under it.
function toastCard(r, n, keepTitle = false) {
  if (!settings.notificationText || !n.title) return r;
  if (keepTitle) return { ...r, body: [n.title, n.body].filter(Boolean).join('\n') };
  return { ...r, cardTitle: n.title, body: n.body };
}
const toastSource = (n) => (n.attribution && settings.notificationText ? `${n.app} · ${n.attribution}` : n.app);

// ---------- the Pack on watch ----------
const focusActive = () => settings.focusUntil > Date.now();
const watchOn = () => !!settings.watchOn || focusActive();
// A member who can step up: hidden members (or unknown ids) hand the job to the lead.
function member(id) {
  const lead = CAST[settings.lead] ? settings.lead : 'jinxie';
  return CAST[id] && (id === lead || !(settings.hidden || []).includes(id)) ? id : lead;
}
const watcher = () => member(settings.watcher);
const projectOf = (cwd) => (cwd ? String(cwd).split(/[\\/]/).filter(Boolean).pop() : '');

// Every event comes through here. With nobody on watch it goes straight to you, as before.
// On watch, it is sorted first: "needs you now" speaks up; "can wait" goes in the queue for the next
// debrief; "handled" is only logged. With Voice on "Always speak" the last two are still said as they
// land (except during a focus mission); on "Only for critical events" they stay quiet. ctx = { project, text } (text is only read, never shown).
const recentNow = [];
let lastCalm = 0;
function deliver(r, action = null, source = '', ctx = {}) {
  if (!r) return null;
  if (isCritical(r.kind, ctx.text)) r = { ...r, critical: true }; // e.g. an urgent notification: spoken even on "critical only"
  const card = ctx.card || r; // what the queue shows (may carry the notification's own title and text)
  if (!watchOn()) { feedAdd(card, action, source, ctx); sendReaction(r); return 'now'; }
  const t = triage(r.kind, { focus: focusActive(), doneCanWait: settings.doneCanWait, text: ctx.text });
  packLog.add(r, ctx.logSource || source, { triage: t, project: ctx.project });
  // a finished job speaks up, but its card isn't marked as needing you
  if (t !== 'handled') feed.add({ ...card, triage: t === 'now' && r.kind === 'done' ? null : t }, action, source, queueOwner(r));
  if (t !== 'now') {
    // "Always speak": what the watch holds back is still said as it lands (it stays in the queue and
    // the debrief too). Other apps' notifications go through the usual batch (ctx.speakLater).
    if (speaksOnWatch(settings.speech, t, focusActive())) {
      if (ctx.speakLater) ctx.speakLater(); else sendReaction(r);
    }
    return t;
  }
  const out = { ...r };
  if (focusActive()) { delete out.cue; delete out.banter; } // no chit-chat during a focus mission
  const now = Date.now();
  if (r.kind !== 'done') { recentNow.push(now); if (recentNow.length > 10) recentNow.shift(); }
  // Bates steps in first with something grounding when a rough one lands or things pile up.
  if (settings.calmFriend && member('bates') === 'bates' && needsCalm(r.kind, recentNow, lastCalm, now)) {
    lastCalm = now;
    const c = watchReaction('calm', 'bates');
    out.pre = { character: 'bates', kind: 'calm', line: c.line, clip: c.clip };
    delete out.cue;
  }
  sendReaction(out);
  return t;
}

// When the last thing that needed you is dealt with, whoever is on watch says so.
let lastNeeds = 0;
function checkAllClear() {
  const n = feed.needsYou().length;
  if (lastNeeds > 0 && n === 0 && watchOn() && !playing()) {
    setTimeout(() => { if (!feed.needsYou().length) sayAllClear(); }, 1500);
  }
  lastNeeds = n;
}
function sayAllClear(bubble = 'Nothing needs you right now. The Pack has the rest.') {
  sendReaction(watchReaction('allClear', watcher(), { bubble }));
}
// "Anything need me?": either what's waiting, or a clear all-clear so you can trust the quiet.
function sayStatus() {
  const items = feed.needsYou();
  if (!items.length) return sayAllClear();
  const r = watchReaction('debrief', watcher());
  const text = `${items.length} thing${items.length === 1 ? ' needs' : 's need'} you: ${items.slice(0, 3).map((x) => x.title).join(' · ')}`;
  sendReaction({ ...r, kind: 'debrief', mood: 'alert', bubble: text, then: [waitingClip(r.character, items.length)].filter(Boolean) });
}
// A made-up-on-the-spot summary: the member says their recorded opener (plus any recorded
// fill-in pieces in `then`), and the bubble carries the details. Nothing is read by a generic voice.
// Debriefs and wins play only the opener: their details are shown as text, never read aloud.
function sayWithText(r, text, then = []) {
  sendReaction({ ...r, bubble: text, then: then.filter(Boolean) });
}
// A debrief of what came in since the last one (or since `since`).
function sayDebrief({ auto = false, since = 0, when = 'Since the last debrief' } = {}) {
  const from = Math.max(since || settings.lastDebrief || 0, Date.now() - 24 * 3600e3);
  const text = debriefText(packLog.since(from), feed.needsYou().length, when);
  settings.lastDebrief = Date.now(); saveSettings();
  if (!text) { if (!auto) sayAllClear('Nothing new since the last debrief, and nothing needs you.'); return; }
  const r = watchReaction('debrief', watcher());
  sayWithText(r, text);
}
// Neuro's wins log: what got done today.
function sayWins() {
  settings.lastWins = Date.now(); saveSettings();
  sayWithText(watchReaction('wins', member('neuro')), winsText(packLog.read()));
}
function announceWatch() {
  if (!watchOn()) return;
  const name = CAST[watcher()].name;
  sendReaction(watchReaction('onWatch', watcher(), { bubble: `${name} is on watch. Only what needs you will speak up; the rest waits for the debrief.` }));
}

// Focus missions: Hexie announces it, the Pack keeps everything but "needs you now" quiet, and cheers at the end.
function startMission(min) {
  settings.focusStart = Date.now(); settings.focusUntil = Date.now() + min * 60e3; saveSettings();
  const who = CAST[watcher()].name;
  sendReaction(watchReaction('missionStart', member('hexie'), { bubble: `${min}-minute focus mission. ${who} is on watch; only what needs you gets through.` }));
  refreshMenu(); updateTooltip();
}
function endMission(early = false) {
  if (!settings.focusUntil) return;
  const start = settings.focusStart || Date.now();
  const overdue = Date.now() - settings.focusUntil;
  const mins = Math.max(1, Math.round((Math.min(Date.now(), settings.focusUntil) - start) / 60e3));
  settings.focusUntil = 0; saveSettings(); refreshMenu(); updateTooltip();
  // ended long ago while the Pack was closed: just tidy up
  if (!early && overdue > 30 * 60e3) return;
  if (!early || mins >= 10) packLog.add({ kind: 'missionEnd', character: member('hexie') }, 'Focus mission');
  sendReaction(watchReaction('missionEnd', member('hexie'), { bubble: `Focus mission ${early ? 'wrapped' : 'complete'}: ${mins} minute${mins === 1 ? '' : 's'}.` }));
  sayDebrief({ since: start, when: 'During the mission' });
}
function updateTooltip() {
  if (!tray) return;
  let tip = 'Pack Shack';
  if (focusActive()) tip += ` · Focus mission: ${Math.ceil((settings.focusUntil - Date.now()) / 60e3)} min left`;
  else if (settings.watchOn) tip += ` · ${CAST[watcher()].name} on watch`;
  tray.setToolTip(tip);
}
// Once a minute: end a finished mission, give a scheduled debrief, keep the tooltip current.
function watchTick() {
  if (playing()) return; // debriefs and mission ends wait until the game is closed
  if (settings.focusUntil && Date.now() >= settings.focusUntil) endMission(false);
  if (settings.watchOn && !focusActive() && debriefDue(settings.debriefEvery, settings.lastDebrief)) sayDebrief({ auto: true });
  updateTooltip();
}
// Stepping away and coming back: wins at sign-off after 5 PM, and a debrief when you're back.
let awaySince = 0;
function onAwayBack(kind) {
  if (kind === 'lock' || kind === 'sleep') {
    awaySince = Date.now();
    if (kind === 'lock' && settings.winsAtSignOff && new Date().getHours() >= 17
      && !(settings.lastWins && dayKey(settings.lastWins) === dayKey())) sayWins();
  }
  if ((kind === 'wake' || kind === 'unlock') && awaySince) {
    const away = Date.now() - awaySince; awaySince = 0;
    if (watchOn() && away >= 10 * 60e3) setTimeout(() => sayDebrief({ auto: true, since: Date.now() - away, when: 'While you were away' }), 4000);
  }
}
function watchMenu() {
  const ids = Object.keys(CAST);
  return [
    { label: 'Keep watch (sort what can wait into queues and debriefs)', type: 'checkbox', checked: settings.watchOn,
      click: (m) => { settings.watchOn = m.checked; saveSettings(); refreshMenu(); updateTooltip(); if (m.checked) announceWatch(); } },
    { label: 'Who’s on watch', submenu: ids.map((id) => ({
      label: CAST[id].name, type: 'radio', checked: settings.watcher === id,
      click: () => { settings.watcher = id; saveSettings(); refreshMenu(); updateTooltip(); announceWatch(); },
    })) },
    { label: 'Debriefs', submenu: Object.entries(DEBRIEF_SCHEDULES).map(([v, def]) => ({
      label: def.label, type: 'radio', checked: settings.debriefEvery === v,
      click: () => { settings.debriefEvery = v; saveSettings(); refreshMenu(); },
    })) },
    { label: 'Finished Claude jobs can wait for the debrief', type: 'checkbox', checked: settings.doneCanWait, click: toggle('doneCanWait') },
    { label: 'Bates steps in when things get rough', type: 'checkbox', checked: settings.calmFriend, click: toggle('calmFriend') },
    { label: 'Neuro reads back the day’s wins when you lock up after 5 PM', type: 'checkbox', checked: settings.winsAtSignOff, click: toggle('winsAtSignOff') },
  ];
}
function missionMenu() {
  if (focusActive()) {
    const left = Math.ceil((settings.focusUntil - Date.now()) / 60e3);
    return [
      { label: `Mission on: ${left} min left`, enabled: false },
      { label: 'End the mission now', click: () => endMission(true) },
    ];
  }
  return FOCUS_LENGTHS.map((m) => ({ label: `${m} minutes`, click: () => startMission(m) }));
}

// Quiet hours: the Pack still shows up, but nobody speaks out loud.
const QUIET = OPTIONS.QUIET_HOURS;
function inQuietHours(d = new Date()) {
  const q = QUIET[settings.quietHours];
  if (!q) return false;
  const h = d.getHours();
  return q[0] > q[1] ? (h >= q[0] || h < q[1]) : (h >= q[0] && h < q[1]);
}

// Start with Windows: a Run entry for this user that launches Electron with this app folder.
// Windows (not settings.json) holds the truth, so the menu tick always matches what will happen.
const LOGIN_ARGS = () => (app.isPackaged ? ['--at-login'] : [app.getAppPath(), '--at-login']);
function startsWithWindows() {
  try {
    // On Windows openAtLogin can read false even when the entry exists, so check these instead.
    const s = app.getLoginItemSettings({ path: process.execPath, args: LOGIN_ARGS() });
    return !!(s.executableWillLaunchAtLogin || (s.launchItems || []).some((i) => i.name === 'Jinxie' && i.enabled));
  } catch { return false; }
}
function setStartWithWindows(on) {
  try { app.setLoginItemSettings({ openAtLogin: !!on, path: process.execPath, args: LOGIN_ARGS(), name: 'Jinxie' }); } catch {}
}

function loadSettings() {
  const defaults = settings.games;
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) }; } catch {}
  settings.games = { ...defaults, ...(settings.games || {}) };
  migrateSpeech(settings); // the old Mute voice checkbox becomes Never speak
}
function saveSettings() {
  try { fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2)); } catch {}
}

// If the saved position is off every screen (e.g. a monitor was unplugged), move him back.
function ensureOnScreen() {
  if (!win || win.isDestroyed()) return;
  const [x, y] = win.getPosition();
  const visible = screen.getAllDisplays().some(({ workArea: a }) =>
    x + winW() > a.x + 40 && x < a.x + a.width - 40 && y + WIN_H > a.y + 40 && y < a.y + a.height - 40);
  if (!visible) {
    const wa = screen.getPrimaryDisplay().workArea;
    win.setPosition(wa.x + wa.width - winW() - 40, wa.y + wa.height - WIN_H);
    settings.x = settings.y = null; saveSettings();
  }
  else {
    // keep the whole window on its screen (the window got taller when the link list was added)
    const wa = screen.getDisplayMatching({ x, y, width: winW(), height: WIN_H }).workArea;
    const nx = Math.min(Math.max(x, wa.x), wa.x + wa.width - winW());
    const ny = Math.min(Math.max(y, wa.y), wa.y + wa.height - WIN_H);
    if (nx !== x || ny !== y) { win.setPosition(nx, ny); settings.x = nx; settings.y = ny; saveSettings(); }
  }
}

function createWindow() {
  const wa = screen.getPrimaryDisplay().workArea;
  const x = settings.x ?? wa.x + wa.width - winW() - 40;
  const y = settings.y ?? wa.y + wa.height - WIN_H;
  win = new BrowserWindow({
    width: winW(),
    height: WIN_H,
    x, y,
    transparent: true,
    frame: false,
    resizable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // Jinxie speaks without ever being clicked, so audio must not wait for a user gesture.
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true);
  ensureOnScreen();
  // Click-through by default; the renderer turns it off while the mouse is over Jinxie.
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, '..', 'renderer', MODE === '2d' ? 'index2d.html' : 'index.html'));
  win.webContents.on('did-finish-load', () => {
    sendConfig();
    // the lead floats in and says their signature greeting (after the splash, if it played)
    sendReaction(greeting(castSettings()));
    announceWatch();
  });
}

// ---------- start-up splash ----------
// A short neon title card with a music intro, then Jinxie: "The Gadget Pack has got your back!" and a giggle.
// Resolves when it ends (or is skipped); the Pack's window opens after that.
let splashWin = null, startingUp = true;
function showSplash() {
  return new Promise((resolve) => {
    if (splashWin && !splashWin.isDestroyed()) { splashWin.focus(); return resolve(false); }
    const wa = screen.getPrimaryDisplay().workArea;
    const w = Math.min(980, wa.width - 40), h = Math.round((w - 20) / 3) + 64 + 20;
    splashWin = new BrowserWindow({
      width: w, height: h,
      x: Math.round(wa.x + (wa.width - w) / 2), y: Math.round(wa.y + (wa.height - h) / 2),
      frame: false, transparent: true, resizable: false, movable: false, hasShadow: false,
      skipTaskbar: false, alwaysOnTop: true, show: false, title: 'Pack Shack',
      backgroundColor: '#00000000', icon: path.join(__dirname, '..', 'assets', 'jinxie.ico'),
      webPreferences: {
        preload: path.join(__dirname, 'splash-preload.js'),
        contextIsolation: true, nodeIntegration: false,
        autoplayPolicy: 'no-user-gesture-required',
      },
    });
    const sound = !splashSilent();
    const end = () => {
      if (splashWin && !splashWin.isDestroyed()) splashWin.destroy();
      splashWin = null;
      resolve(sound);
    };
    splashWin.once('ready-to-show', () => { splashWin.show(); splashWin.focus(); });
    splashWin.on('closed', () => { if (splashWin) { splashWin = null; resolve(sound); } });
    splashWin.webContents.once('render-process-gone', end);
    splashWin.webContents.once('did-fail-load', end);
    ipcMain.removeAllListeners('splash:done');
    ipcMain.once('splash:done', end);
    splashWin.loadFile(path.join(__dirname, '..', 'splash', 'splash.html'));
  });
}
// Never speak or quiet hours: the card with no sound. Only for critical events: the music, but Jinxie's line is shown, not spoken.
const splashSilent = () => settings.speech === 'never' || inQuietHours();
ipcMain.handle('splash:config', () => ({ silent: splashSilent(), voice: settings.speech === 'always' }));

// ---------- story intro ----------
// The cut scene about Robotown and the Pack. Plays once by itself on the first start after installing (instead of the splash),
// and from the menu or Options whenever you ask. Resolves when it ends or is skipped.
let storyWin = null, storyAsked = false;
const storyPlaying = () => !!(storyWin && !storyWin.isDestroyed());
function showStory(asked = true) {
  return new Promise((resolve) => {
    if (storyPlaying()) { storyWin.focus(); return resolve(); }
    storyAsked = asked;
    if (!settings.storySeen) { settings.storySeen = true; saveSettings(); }
    const wa = screen.getPrimaryDisplay().workArea;
    const w = Math.round(Math.min(1280, wa.width * 0.85, (wa.height * 0.85 * 16) / 9)), h = Math.round((w * 9) / 16);
    const sw = storyWin = new BrowserWindow({
      width: w, height: h,
      x: Math.round(wa.x + (wa.width - w) / 2), y: Math.round(wa.y + (wa.height - h) / 2),
      frame: false, resizable: false, maximizable: false, fullscreenable: false, show: false,
      title: 'Pack Shack: the story intro', backgroundColor: '#000000', icon: path.join(__dirname, '..', 'assets', 'jinxie.ico'),
      webPreferences: {
        preload: path.join(__dirname, 'story-preload.js'),
        contextIsolation: true, nodeIntegration: false,
        autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false,
      },
    });
    const end = () => { if (!sw.isDestroyed()) sw.destroy(); };
    sw.once('ready-to-show', () => { sw.show(); sw.moveTop(); sw.focus(); });
    sw.on('closed', () => { if (storyWin === sw) storyWin = null; resolve(); });
    sw.webContents.once('render-process-gone', end);
    sw.webContents.once('did-fail-load', end);
    ipcMain.removeAllListeners('story:done');
    ipcMain.once('story:done', end);
    sw.loadFile(path.join(__dirname, '..', 'intro', 'story.html'));
  });
}
ipcMain.handle('story:config', () => ({ muted: storyMuted({ speech: settings.speech, quiet: inQuietHours(), asked: storyAsked }) }));

function sendReaction(r) {
  if (!r || !win || win.isDestroyed()) return;
  if (playing()) return; // game time: nothing speaks; the cards wait in the queues (see src/game-mode.js)
  // not spoken (Voice setting or quiet hours): still shows, with the bubble and a silent lip-sync
  win.webContents.send('jinxie:react', { ...r, muted: !speaks(settings.speech, r) || inQuietHours() || storyPlaying() });
}

// The window's view of the cast settings (who is lead, display mode, who is hidden).
function sendConfig() {
  if (!win || win.isDestroyed()) return;
  fitWindow();
  win.webContents.send('pack:config', { lead: settings.lead, display: settings.display, hidden: settings.hidden,
    ringPinned: !!settings.ringPinned, ringHotkey: settings.ringHotkey ? RING.HOTKEY_LABEL : '' });
}

// Switch display mode: resize the window, keeping its bottom-right corner where it was.
function setDisplay(mode) {
  if (!WIDTHS[mode] || !win || win.isDestroyed()) { settings.display = mode; return; }
  const [x, y] = win.getPosition();
  const right = x + winW();
  settings.display = mode;
  win.setBounds({ x: Math.round(right - winW()), y, width: winW(), height: WIN_H });
  ensureOnScreen();
  [settings.x, settings.y] = win.getPosition();
  saveSettings(); sendConfig(); refreshMenu();
}

// A new lead: the old one steps out, the new one makes their entrance and says their signature greeting.
function setLead(id) {
  if (!CAST[id]) return;
  const changed = settings.lead !== id;
  settings.lead = id;
  settings.hidden = settings.hidden.filter((h) => h !== id);
  saveSettings(); sendConfig(); refreshMenu(); updateTooltip();
  if (changed) sendReaction(greeting(castSettings()));
}

// ---------- quick-start gadget ring ----------
// Four icons beside the lead: Play with the Pack, choose the lead, Bates's briefing, Neuro's recap.
function ringAction(msg) {
  if (!RING.validAction(msg, Object.keys(CAST))) return;
  if (msg.action === 'play') return openGame('hub');
  if (msg.action === 'lead') return setLead(msg.id);
  if (msg.action === 'options') return openOptions();
  if (playing()) return;
  if (msg.action === 'briefing') return sayBriefing(false);
  if (msg.action === 'recap') return sayRecap();
}
ipcMain.on('ring:action', (_e, msg) => ringAction(msg));
ipcMain.on('ring:pin', (_e, on) => { settings.ringPinned = !!on; saveSettings(); sendConfig(); refreshMenu(); });
function openRing() {
  if (!win || win.isDestroyed() || playing()) return;
  ensureOnScreen(); win.showInactive(); win.moveTop();
  win.webContents.send('ring:open');
}
function setRingHotkey() {
  try { globalShortcut.unregister(RING.HOTKEY); } catch {}
  if (!settings.ringHotkey) return;
  try { if (!globalShortcut.register(RING.HOTKEY, openRing)) console.error('Ring hotkey is taken by another app:', RING.HOTKEY_LABEL); } catch {}
}
function ringMenu() {
  return [
    { label: 'Open the ring now', click: openRing },
    { label: 'Keep the ring open (pin)', type: 'checkbox', checked: !!settings.ringPinned,
      click: (m) => { settings.ringPinned = m.checked; saveSettings(); sendConfig(); refreshMenu(); } },
    { label: `Open it with ${RING.HOTKEY_LABEL}`, type: 'checkbox', checked: !!settings.ringHotkey,
      click: (m) => { settings.ringHotkey = m.checked; saveSettings(); setRingHotkey(); sendConfig(); refreshMenu(); } },
  ];
}

// Neuro's recap of today, and Bates's briefing on other apps' notifications.
function sayRecap() {
  const t = recapText(packLog.read());
  sendReaction(react('recap', t));
}
function sayBriefing(auto = false) {
  const since = settings.lastBriefing && Date.now() - settings.lastBriefing < 36 * 3600e3
    ? settings.lastBriefing : Date.now() - 24 * 3600e3;
  const t = briefingText(packLog.since(since), auto ? 'since your last briefing' : 'in the last day');
  settings.lastBriefing = Date.now(); saveSettings();
  if (auto && /^No new/.test(t.line)) return;
  sendReaction(react('briefing', t));
}
// First wake or unlock of the day (after 6 AM): Bates gives the briefing on her own.
function maybeDailyBriefing() {
  if (settings.watchOn || playing()) return; // the watch's debriefs take over from the daily briefing
  if (!settings.dailyBriefing || new Date().getHours() < 6) return;
  if (settings.lastBriefing && dayKey(settings.lastBriefing) === dayKey()) return;
  setTimeout(() => sayBriefing(true), 9000);
}

// ---------- Bee AI sync ----------
// Watches the Bee capture task's run report (see src/bee-sync.js).
const BEE_ALARM_KINDS = ['beeSyncStopped', 'beeSyncFailing'];
let beeWatcher = null;
let bee = { found: false, reasons: [] };
const beeEnabled = () => settings.beeSyncMode === 'on' || (settings.beeSyncMode !== 'off' && bee.found);
// Look for Bee again (at start, every 30 minutes, and when a Bee notification shows up).
function checkBee() {
  const was = beeEnabled();
  bee = detectBee({ toastSeen: settings.beeToastSeen });
  if (beeEnabled() !== was || (beeEnabled() && !beeWatcher)) startBeeWatcher();
  refreshMenu();
}
function beeDir() {
  if (settings.beeSyncDir && isReportDir(settings.beeSyncDir)) return settings.beeSyncDir;
  return findReportDir();
}
function startBeeWatcher() {
  if (beeWatcher) { beeWatcher.stop(); beeWatcher = null; }
  if (!beeEnabled()) return;
  const dir = beeDir();
  if (!dir) return;
  beeWatcher = new BeeWatcher(dir, (ev, d) => {
    // one alarm card at a time
    if (BEE_ALARM_KINDS.includes(ev.kind)) feed.removeKinds(BEE_ALARM_KINDS);
    deliver(react(ev.kind, { bubble: ev.text }), { type: 'folder', path: d }, 'Bee sync');
  }, {
    quiet: settings.beeQuietRuns, alarmHours: alarmHours(settings.beeAlarm), health: settings.beeHealth,
    onHealth: (h) => {
      settings.beeHealth = { ...h }; saveSettings();
      if (!h.alarm) feed.removeKinds(BEE_ALARM_KINDS); // the trouble is over
    },
    // the task may have moved to a new folder (unless you chose the folder yourself)
    relocate: () => beeDir(), onMoved: () => { startBeeWatcher(); refreshMenu(); },
  });
}
function setBeeAlarm(v) {
  settings.beeAlarm = v; saveSettings();
  if (v === 'off') feed.removeKinds(BEE_ALARM_KINDS);
  startBeeWatcher(); refreshMenu();
}
// Pick which member speaks for the Bee AI sync. Same setting as Gadget Pack > Who handles what > Bee AI sync.
function beeReporterMenu() {
  const def = GROUPS.bee;
  const current = settings.roles.bee || def.owner;
  // (choosing a hidden member brings them back: see applyOption)
  const pick = (id) => () => applyOption('roles.bee', id);
  const items = Object.keys(CAST).map((id) => ({
    label: `${CAST[id].name}${def.owner === id ? '  (default)' : ''}`, type: 'radio',
    checked: current === id, click: pick(id),
  }));
  if (settings.display === 'lead' && current !== settings.lead) {
    items.push({ type: 'separator' },
      { label: `Lead only display is on, so ${CAST[settings.lead].name} reports for now`, enabled: false });
  }
  return items;
}
function beeMenu() {
  const dir = beeWatcher ? beeWatcher.dir : null;
  const setMode = (m) => () => { settings.beeSyncMode = m; saveSettings(); startBeeWatcher(); refreshMenu(); };
  const status = bee.found ? `Bee AI found (${bee.reasons.join(', ')})` : 'Bee AI not found on this PC';
  return [
    { label: status, enabled: false },
    { label: 'Automatic (on when Bee AI is found)', type: 'radio', checked: settings.beeSyncMode === 'auto', click: setMode('auto') },
    { label: 'Always on', type: 'radio', checked: settings.beeSyncMode === 'on', click: setMode('on') },
    { label: 'Off', type: 'radio', checked: settings.beeSyncMode === 'off', click: setMode('off') },
    { label: 'Look for Bee AI again', click: () => checkBee() },
    { type: 'separator' },
    { label: 'Who reports the Bee sync', submenu: beeReporterMenu() },
    { type: 'separator' },
    { label: 'Also tell me when a run finds nothing new', type: 'checkbox', checked: !settings.beeQuietRuns,
      click: (m) => { settings.beeQuietRuns = !m.checked; saveSettings(); startBeeWatcher(); refreshMenu(); } },
    { label: 'Sound the alarm if the sync stops', submenu: Object.entries(BEE_ALARMS).map(([v, label]) => ({
      label, type: 'radio', checked: settings.beeAlarm === v, click: () => setBeeAlarm(v),
    })) },
    { label: !beeEnabled() ? 'Bee AI sync is off' : dir ? `Watching: ${dir}` : 'No Bee sync run report found yet', enabled: false },
    { label: 'Choose the Bee sync outputs folder…', click: chooseBeeDir },
    { label: 'Open the Bee sync outputs folder', enabled: !!dir, click: () => dir && shell.openPath(dir) },
  ];
}

async function chooseBeeDir() {
  const p = dialogParent();
  const opts = { title: 'Choose the Bee sync outputs folder', properties: ['openDirectory'] };
  const res = await (p ? dialog.showOpenDialog(p, opts) : dialog.showOpenDialog(opts));
  if (res.canceled || !res.filePaths[0]) return;
  const d = res.filePaths[0];
  if (!isReportDir(d)) {
    msgBox({ type: 'warning', message: 'That folder has no bee-capture-last-run.json in it.', detail: 'Pick the outputs folder where the Bee sync saves its run report.' });
    return;
  }
  settings.beeSyncDir = d; saveSettings(); checkBee(); startBeeWatcher(); refreshMenu();
}

// ---------- answering Claude Code from the desktop ----------
// Only while there is a window to click in; the 3D look has no cards.
const canAskHere = () => settings.desktopAnswers && MODE === '2d' && !!win && !win.isDestroyed();
function askPermission(payload, res) {
  const ask = asks.hold(payload, res);
  if (!ask) return; // left to Claude Code, whose own notification follows
  const r = mapHook(payload, { cast: castSettings() });
  const project = projectOf(payload.cwd);
  deliver(r, null, project ? `Claude Code · ${project}` : 'Claude Code',
    { project, logSource: 'Claude Code', card: { ...r, cardTitle: ask.title, ask: { key: ask.key, detail: ask.detail, cut: ask.cut } } });
}
ipcMain.on('jinxie:ask-answer', (e, msg) => {
  if (!win || win.isDestroyed() || e.sender !== win.webContents || !msg) return;
  asks.answer(msg.key, msg.allow);
  feed.settleAsk(msg.key);
});
function setDesktopAnswers(on) {
  settings.desktopAnswers = on; saveSettings();
  if (on) addAnswerHooks();
  else for (const x of feed.items.filter((i) => i.ask)) { asks.release(x.ask.key); feed.settleAsk(x.ask.key, true); }
  refreshMenu();
}
// Adds the answer hooks to a connection that was made without them.
function addAnswerHooks() {
  if (!claudeHooks.isConnected() || claudeHooks.canAnswer()) return;
  try { claudeHooks.connect(PORT); } catch (e) { console.error('Could not update the Claude Code hooks:', e.message); }
}
function updateHooksOnce() {
  if (settings.answerHooksAdded) return;
  settings.answerHooksAdded = true; saveSettings();
  if (settings.desktopAnswers) addAnswerHooks();
}

function startServer() {
  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, name: 'jinxie' }));
    }
    if (req.method !== 'POST') { res.writeHead(404); return res.end(); }
    let body = '';
    let tooBig = false; // e.g. a tool's huge output: read to the end but not kept
    req.on('data', (c) => { if (tooBig) return; body += c; if (body.length > 2e6) { tooBig = true; body = ''; } });
    req.on('end', () => {
      let payload = null;
      try { payload = JSON.parse(body); } catch {}
      // A permission request waits for Allow or Deny. (Claude Code never sends an Origin; a web page would.)
      if (payload && payload.hook_event_name === 'PermissionRequest' && !req.url.startsWith('/say')) {
        if (!canAskHere() || req.headers.origin) return asks.pass(payload, res);
        return askPermission(payload, res);
      }
      // Everything else is answered fast with an empty 2xx so Claude Code is never blocked.
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{}');
      if (!payload) return;
      if (req.url.startsWith('/say')) {
        // Manual test: POST /say {"kind":"done","bubble":"text"}
        return deliver(react(payload.kind || 'hello', { bubble: payload.bubble || '' }), null, 'Test', { text: payload.bubble });
      }
      asks.sawEvent(payload);
      if (asks.isRepeat(payload)) return;
      // On watch, tool errors are always logged (handled) so the debrief can count them.
      const r = mapHook(payload, { toolErrors: settings.toolErrors || watchOn(), cast: castSettings() });
      deliver(r, payload.cwd ? { type: 'folder', path: String(payload.cwd) } : null, 'Claude Code', { project: projectOf(payload.cwd) });
    });
  });
  server.on('error', (e) => console.error('Pack Shack hook server error:', e.message));
  server.listen(PORT, '127.0.0.1', () => console.log(`Pack Shack listening on http://127.0.0.1:${PORT}`));
}

// One menu for both the tray icon and right-clicking any member of the Pack.
function toggle(key, after) {
  return (m) => { settings[key] = m.checked; saveSettings(); if (after) after(); refreshMenu(); };
}
function packMenu() {
  const ids = Object.keys(CAST);
  const set = (fn) => () => { fn(); saveSettings(); sendConfig(); refreshMenu(); };
  return [
    { label: 'Display', submenu: [
      { label: 'Lead + guests pop in', type: 'radio', checked: settings.display === 'cameo', click: () => setDisplay('cameo') },
      { label: 'Full Pack (all five on screen)', type: 'radio', checked: settings.display === 'pack', click: () => setDisplay('pack') },
      { label: 'Lead only', type: 'radio', checked: settings.display === 'lead', click: () => setDisplay('lead') },
    ] },
    { label: 'Lead character', submenu: ids.map((id) => ({
      label: CAST[id].name, type: 'radio', checked: settings.lead === id,
      click: () => setLead(id),
    })) },
    { label: 'Show members', submenu: ids.map((id) => ({
      label: `${CAST[id].name} (${CAST[id].role})`, type: 'checkbox', checked: !settings.hidden.includes(id),
      enabled: id !== settings.lead,
      click: set(() => {
        settings.hidden = settings.hidden.includes(id) ? settings.hidden.filter((h) => h !== id) : [...settings.hidden, id];
      }),
    })) },
    { label: 'Who handles what', submenu: Object.entries(GROUPS).map(([g, def]) => ({
      label: def.label, submenu: ids.map((id) => ({
        label: CAST[id].name + (def.owner === id ? '  (default)' : ''), type: 'radio',
        checked: (settings.roles[g] || def.owner) === id,
        click: set(() => { settings.roles = { ...settings.roles, [g]: id }; if (id === def.owner) delete settings.roles[g]; }),
      })),
    })) },
    { label: 'Hand-offs between members', type: 'checkbox', checked: settings.handoffs, click: toggle('handoffs') },
    { label: 'Banter after finished jobs', type: 'checkbox', checked: settings.banter, click: toggle('banter') },
    { label: 'Quiet hours (no voice)', submenu: Object.entries(OPTIONS.QUIET_LABELS).map(([v, label]) => ({ label, type: 'radio', checked: settings.quietHours === v,
      click: () => { settings.quietHours = v; saveSettings(); refreshMenu(); } })) },
  ];
}

function buildMenu() {
  return Menu.buildFromTemplate([
    { label: 'Say hi', click: () => sendReaction(react('hello')) },
    { label: 'Neuro’s recap of today', click: () => sayRecap() },
    { label: 'Bates’s briefing', click: () => sayBriefing(false) },
    { type: 'separator' },
    { label: 'Anything need me?', click: () => sayStatus() },
    { label: 'Debrief now', click: () => sayDebrief() },
    { label: focusActive() ? 'Focus mission (on)' : 'Start a focus mission', submenu: missionMenu() },
    { label: 'Neuro’s wins today', click: () => sayWins() },
    { type: 'separator' },
    { label: playing() ? 'Play with the Pack (playing)' : 'Play with the Pack', submenu: gamesMenu() },
    { label: 'Quick-start ring', submenu: ringMenu() },
    { label: 'Pack on watch', submenu: watchMenu() },
    { type: 'separator' },
    { label: 'Open the Pack’s log folder', click: () => shell.openPath(packLog.dir) },
    { type: 'separator' },
    { label: 'Options…', click: () => openOptions() },
    { label: 'Gadget Pack', submenu: packMenu() },
    { label: 'Connected to Claude Code', type: 'checkbox', checked: claudeHooks.isConnected(),
      click: (m) => setClaudeHooks(m.checked) },
    { label: 'Answer Claude’s permission requests from the desktop', type: 'checkbox', checked: !!settings.desktopAnswers,
      enabled: claudeHooks.isConnected(), click: (m) => setDesktopAnswers(m.checked) },
    { label: 'Hide other apps’ pop-up banners', type: 'checkbox', checked: banners.isHidden(),
      visible: process.platform === 'win32', click: (m) => setBannersHidden(m.checked) },
    { label: 'Start with Windows', type: 'checkbox', checked: startsWithWindows(),
      click: (m) => { setStartWithWindows(m.checked); refreshMenu(); } },
    { label: 'Start-up intro', submenu: [
      ...Object.entries(SPLASH_MODES).map(([v, label]) => ({ label, type: 'radio', checked: settings.splash === v,
        click: () => { settings.splash = v; saveSettings(); refreshMenu(); } })),
      { type: 'separator' },
      { label: 'Play the intro now', click: () => { if (!playing() && !storyPlaying()) showSplash(); } },
    ] },
    { label: 'Play the story intro', enabled: !playing(), click: () => { if (!playing()) showStory(); } },
    { label: 'Voice', submenu: Object.entries(SPEECH_MODES).map(([v, label]) => ({ label, type: 'radio',
      checked: settings.speech === v, click: () => { settings.speech = v; saveSettings(); refreshMenu(); } })) },
    { label: 'React to tool errors', type: 'checkbox', checked: settings.toolErrors, click: toggle('toolErrors') },
    { label: 'React to Windows events', type: 'checkbox', checked: settings.systemEvents, click: toggle('systemEvents') },
    { label: 'Daily briefing from Bates', type: 'checkbox', checked: settings.dailyBriefing, click: toggle('dailyBriefing') },
    { label: 'React to Claude app alerts', type: 'checkbox', checked: settings.claudeAppToasts, click: toggle('claudeAppToasts', startNotifyWatcher) },
    { label: 'React to app notifications', type: 'checkbox', checked: settings.appNotifications, click: toggle('appNotifications', startNotifyWatcher) },
    { label: 'Warn about marketing and phishing', type: 'checkbox', checked: settings.spamWarnings, click: toggle('spamWarnings', startNotifyWatcher) },
    { label: 'Show what notifications say', type: 'checkbox', checked: settings.notificationText,
      click: toggle('notificationText') },
    { label: beeEnabled() ? 'Bee AI sync' : 'Bee AI sync (off)', submenu: beeMenu() },
    { label: 'Clear notification links', click: () => feed.clear() },
    { label: 'Reset position', click: resetPosition },
    { type: 'separator' },
    { label: 'Quit Pack Shack', click: () => app.quit() },
  ]);
}

function resetPosition() {
  if (!win || win.isDestroyed()) return;
  const wa = screen.getPrimaryDisplay().workArea;
  win.setPosition(wa.x + wa.width - winW() - 40, wa.y + wa.height - WIN_H);
  settings.x = settings.y = null; saveSettings();
}

// Claude Code sends its questions, finished jobs and errors to the Pack through hooks.
function setClaudeHooks(on) {
  try {
    const file = on ? claudeHooks.connect(PORT) : claudeHooks.disconnect();
    if (on) msgBox({ type: 'info', message: 'Connected to Claude Code.',
      detail: `The Gadget Pack will speak up when Claude Code asks a question, finishes or hits an error, and you can allow or deny its permission requests from the desktop. Claude Code sessions that are already open pick this up the next time they start.\n\nSettings file: ${file}` });
  } catch (e) {
    msgBox({ type: 'warning', message: 'Could not change Claude Code\'s settings.',
      detail: `${e.message}\n\nIf settings.json has a typo in it, fix it and try again.` });
  }
  refreshMenu();
}
// Hide or restore other apps' pop-up banners. Always asks before hiding them.
async function setBannersHidden(on) {
  try {
    if (on) {
      const res = await msgBox({
        type: 'question', buttons: ['Hide banners', 'Cancel'], defaultId: 0, cancelId: 1,
        message: 'Hide other apps’ pop-up banners?',
        detail: 'Windows will stop popping up banners for your apps, and the Gadget Pack will tell you about them instead. Notifications stay on and still collect in the notification center. Do Not Disturb is not changed.\n\nYour current settings are backed up first, and you can turn banners back on from this menu or when you uninstall Pack Shack. The change shows fully after you sign out and back in.',
      });
      if (res.response !== 0) return refreshMenu();
      const r = banners.hide();
      msgBox({ type: 'info', message: `Pop-up banners hidden for ${r.changed} app${r.changed === 1 ? '' : 's'}.`,
        detail: `Backup: ${r.regBackup}\n\nSign out and back in for every app to pick it up.` });
    } else {
      const n = banners.show();
      msgBox({ type: 'info', message: 'Pop-up banners are back the way they were.',
        detail: `${n} app${n === 1 ? '' : 's'} restored. Sign out and back in for every app to pick it up.` });
    }
  } catch (e) {
    msgBox({ type: 'warning', message: 'Could not change the banner settings.', detail: e.message });
  }
  refreshMenu();
}

// First run: offer to connect Claude Code (once), if Claude Code is set up on this PC.
async function offerClaudeHooks() {
  if (settings.offeredClaudeHooks) return;
  settings.offeredClaudeHooks = true; saveSettings();
  if (claudeHooks.isConnected()) return;
  const res = await msgBox({
    type: 'question', buttons: ['Connect', 'Not now'], defaultId: 0, cancelId: 1,
    message: 'Connect Pack Shack to Claude Code?',
    detail: 'Jinxie and the Gadget Pack can tell you when Claude Code needs an answer, finishes a job or hits an error. This adds a few hooks to Claude Code\'s settings (a backup is kept). You can change this any time from the tray menu.',
  });
  if (res.response === 0) setClaudeHooks(true);
}

// Keeps the tray's menu in step with the settings (checkmarks), whichever menu changed them.
function refreshMenu() {
  if (tray) tray.setContextMenu(buildMenu());
  pushOptions();
}

function buildTray() {
  const iconPath = path.join(__dirname, '..', 'assets', 'tray.png');
  const icon = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip('Pack Shack');
  refreshMenu();
}

// Right-click on Jinxie: the same menu, popped up where the mouse is.
ipcMain.on('jinxie:context-menu', () => {
  if (win && !win.isDestroyed()) buildMenu().popup({ window: win });
});

// ---------- other apps' notifications ----------
// A small Node child process reads new toasts from Windows' notification database.
// Each card shows the app, the title and the message; the tray option "Show what notifications say"
// turns the text off (then only the app's name is shown).
let notifyProc = null;
let notifyBatch = [];
let notifyTimer = null;
let lastNotifyAt = 0;

function flushNotifications() {
  notifyTimer = null;
  if (!notifyBatch.length) return;
  const batch = notifyBatch; notifyBatch = [];
  lastNotifyAt = Date.now();
  const apps = [...new Set(batch.map((n) => n.app))];
  let bubble;
  if (batch.length === 1) {
    const n = batch[0];
    bubble = settings.notificationText && n.title ? `${n.app}: ${n.title}` : `New notification from ${n.app}`;
  } else {
    bubble = `${batch.length} new notifications from ${apps.join(', ')}`;
  }
  const r = react('notification', { bubble });
  r.then = notificationTail(r.character, batch.map((n) => n.app)); // "Two new ones!" "From Outlook!"
  sendReaction(r);
}

// Toasts from the Claude apps (desktop app, Claude Code desktop, the claude.ai web app in a browser)
// get Jinxie's Claude reactions instead of a generic "notification". The title is read only to
// pick the reaction; it is shown only when "Show what notifications say" is on.
function claudeKind(title) {
  const t = String(title || '');
  if (/error|fail|could ?n.t|went wrong|problem|crash/i.test(t)) return 'error';
  if (/permission|approve|allow|confirm/i.test(t)) return 'permission';
  if (/\b(finished|completed?|done|ready)\b/i.test(t) && !/\?/.test(t)) return 'done';
  if (/\?|question|needs? (your )?(input|answer|reply)|waiting for you|\basks?\b|decide|choose/i.test(t)) return 'question';
  return 'done';
}

function onNotification(n) {
  if (!n || !n.app) return;
  const fromClaude = /claude/i.test(n.app) || /^claude\b/i.test(n.title || '');
  if (fromClaude) {
    if (!settings.claudeAppToasts) return;
    const kind = claudeKind(n.title);
    const shown = settings.notificationText && n.title ? n.title : {
      done: 'Claude finished something', error: 'Claude hit an error',
      permission: 'Claude needs your permission', question: 'Claude needs your answer',
    }[kind];
    const r = react(kind, { bubble: `[Claude] ${shown}` });
    return deliver(r, toastAction(n) || { type: 'url', url: 'claude://' }, 'Claude app', { card: toastCard(r, n) });
  }
  // The Bee app's own notifications go in the Bee AI sync queue.
  const fromBee = /^bee$/i.test(String(n.app).trim());
  if (fromBee && !settings.beeToastSeen) { settings.beeToastSeen = true; saveSettings(); checkBee(); }
  if (fromBee && beeEnabled()) {
    const r = react('beeSync', { bubble: settings.notificationText && n.title ? `Bee: ${n.title}` : 'New notification from Bee' });
    return deliver(r, toastAction(n), toastSource(n), { card: toastCard(r, n), logSource: n.app });
  }
  // Marketing or phishing? Warn right away (not batched), and never follow a suspicious toast's own link.
  const verdict = settings.spamWarnings ? classify(n) : null;
  if (verdict) {
    const label = verdict === 'phishing' ? 'looks like phishing. Don\'t click links in it.' : 'looks like marketing.';
    const what = settings.notificationText && n.title ? `"${n.title}" from ${n.app}` : `A notification from ${n.app}`;
    const r = react(verdict, { bubble: `${what} ${label}` });
    // A flagged card shows the text too (so you can see why), but opening it only opens the app.
    return deliver(r, n.handler ? { type: 'app', handler: String(n.handler) } : null, toastSource(n),
      { card: toastCard(r, n, true), logSource: n.app });
  }
  if (!settings.appNotifications) return;
  const shownOne = settings.notificationText && n.title ? `${n.app}: ${n.title}` : `New notification from ${n.app}`;
  // On watch: Bates's queue gets it quietly, unless it says it's urgent.
  if (watchOn()) {
    const r = react('notification', { bubble: shownOne });
    r.then = notificationTail(r.character, [n.app]);
    return deliver(r, toastAction(n), toastSource(n),
      { card: toastCard(r, n), logSource: n.app, text: [n.title, n.body].filter(Boolean).join(' '), speakLater: () => batchNotification(n) });
  }
  feedAdd(toastCard({ kind: 'notification', mood: 'alert', bubble: shownOne }, n), toastAction(n), toastSource(n));
  batchNotification(n);
}

// Speak a notification with the ones that arrive around it ("Three new ones! From Outlook!").
function batchNotification(n) {
  notifyBatch.push(n);
  if (notifyTimer) return;
  // gather toasts that arrive together, and speak at most every 20 seconds
  const wait = Math.max(2500, 20000 - (Date.now() - lastNotifyAt));
  notifyTimer = setTimeout(flushNotifications, wait);
}

// The watcher sends the app ID and the toast's XML; turn that into { app, title, body, text, launch, args, ... }.
// App names come from Windows (Start menu names), loaded in the background and refreshed now and then.
let appNames = new Map();
let appNamesAt = 0;
function refreshAppNames(force = false) {
  if (process.platform !== 'win32') return;
  if (!force && Date.now() - appNamesAt < 5 * 60 * 1000) return;
  appNamesAt = Date.now();
  winApps.appNames().then((m) => { if (m.size) appNames = m; }).catch(() => {});
}
function readToast(msg) {
  const handler = String(msg.handler || '');
  if (handler && !appNames.has(handler.toLowerCase())) refreshAppNames(); // a new app: look its name up for next time
  const t = parseToast(msg.xml);
  return { app: appName(handler, appNames), handler, title: t.title, body: t.body, attribution: t.attribution,
    text: t.text, launch: t.url, args: t.launch };
}

// Close stdin so the watcher exits cleanly and deletes its temp copy; force-kill only as a fallback.
function stopNotifyProc() {
  const p = notifyProc; notifyProc = null;
  try { p.stdin.end(); } catch {}
  setTimeout(() => { try { if (p.exitCode === null) p.kill(); } catch {} }, 2000);
}

function startNotifyWatcher() {
  if (process.platform !== 'win32') return;
  if (!settings.appNotifications && !settings.claudeAppToasts && !settings.spamWarnings) {
    if (notifyProc) { stopNotifyProc(); }
    return;
  }
  if (notifyProc) return;
  refreshAppNames(true);
  // In the installed app this file sits outside the app.asar archive, so plain Node can run it.
  const script = path.join(__dirname, 'notify-watcher.mjs').replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
  try {
    // Runs on Electron's own Node (which has node:sqlite), so nobody needs Node installed.
    // (An older Electron without node:sqlite falls back to Node 22+ on PATH.)
    const [maj, min] = process.versions.node.split('.').map(Number);
    const ownNode = maj > 22 || (maj === 22 && min >= 13);
    notifyProc = ownNode
      ? spawn(process.execPath, ['--no-warnings', script], {
        windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } })
      : spawn('node', ['--no-warnings', '--experimental-sqlite', script], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (e) { console.error('Notification watcher failed to start:', e.message); return; }
  let buf = '';
  notifyProc.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.error) console.error('Notification watcher:', msg.error);
        else if ('xml' in msg) onNotification(readToast(msg));
      } catch {}
    }
  });
  notifyProc.stderr.on('data', (d) => console.error('Notification watcher:', String(d).trim()));
  notifyProc.on('error', (e) => { console.error('Notification watcher error :', e.message); notifyProc = null; });
  notifyProc.on('exit', () => { notifyProc = null; });
}

// ---------- mini-games ----------
// Robotown Case File, Delta Hack, Hexie's Door Check and Jinxie's Tune-Up open in their own window with the whole Pack beside you.
// While it is open, every notification is held: it still goes in its character's queue and the
// Pack's log, but nobody speaks and the desktop Pack steps out of the way. Closing the game brings
// the Pack back, and whoever is on watch sums up what came in while you played.
const GAMES = { casefile: 'Robotown Case File', deltahack: 'Delta Hack', doorcheck: 'Hexie\'s Door Check', tuneup: 'Jinxie\'s Tune-Up' };
let gameWin = null;
let gameStart = 0;
const playing = () => !!(gameWin && !gameWin.isDestroyed());
function heldCount() {
  if (!playing()) return 0;
  return heldSummary(packLog.since(gameStart)).count;
}
function sendHeldCount() {
  if (playing()) gameWin.webContents.send('game:held', heldCount());
}
function gamesMenu() {
  return [
    ...Object.entries(GAMES).map(([id, label]) => ({ label, click: () => openGame(id) })),
    { type: 'separator' },
    { label: 'Game room', click: () => openGame('hub') },
  ];
}
function openGame(which = 'hub') {
  if (playing()) {
    gameWin.webContents.send('game:goto', which);
    if (gameWin.isMinimized()) gameWin.restore();
    gameWin.show(); gameWin.focus();
    return;
  }
  const wa = screen.getPrimaryDisplay().workArea;
  const w = Math.min(1280, wa.width), h = Math.min(860, wa.height);
  gameWin = new BrowserWindow({
    width: w, height: h, minWidth: Math.min(1100, w), minHeight: Math.min(720, h),
    x: Math.round(wa.x + (wa.width - w) / 2), y: Math.round(wa.y + (wa.height - h) / 2),
    frame: false, backgroundColor: '#0b0618', title: 'Play with the Pack', show: false,
    icon: path.join(__dirname, '..', 'assets', 'jinxie.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'game-preload.js'),
      contextIsolation: true, nodeIntegration: false,
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  gameStart = Date.now();
  gameWin.loadFile(path.join(__dirname, '..', 'games', 'index.html'), { query: { game: GAMES[which] ? which : 'hub' } });
  gameWin.once('ready-to-show', () => { gameWin.show(); gameWin.focus(); });
  // The desktop Pack steps aside while you play (it would only sit there quietly anyway).
  if (win && !win.isDestroyed()) win.hide();
  gameWin.on('closed', () => {
    gameWin = null;
    const held = heldSummary(packLog.since(gameStart), feed.needsYou().length);
    gameStart = 0;
    if (win && !win.isDestroyed()) { ensureOnScreen(); win.showInactive(); win.webContents.send('jinxie:feed', feed.list()); }
    refreshMenu(); updateTooltip();
    // Back from the game: a short sum-up of what waited, from whoever is on watch.
    if (held.text) {
      settings.lastDebrief = Date.now(); saveSettings(); // the recap counts as a debrief, so no second one right after
      setTimeout(() => sendReaction(watchReaction('debrief', watcher(), { bubble: held.text })), 1500);
    }
    setTimeout(watchTick, 5000);
  });
  refreshMenu();
}
const gameSettings = () => ({ ...settings.games, muted: settings.speech === 'never' });
ipcMain.handle('game:state', () => ({ settings: gameSettings(), held: heldCount() }));
ipcMain.on('game:save', (_e, patch) => {
  if (!patch || typeof patch !== 'object') return;
  const g = { ...settings.games };
  for (const k of ['music', 'voices', 'sfx']) if (typeof patch[k] === 'boolean') g[k] = patch[k];
  if (typeof patch.volume === 'number') g.volume = Math.min(1, Math.max(0, patch.volume));
  if (patch.solved && typeof patch.solved === 'object') g.solved = { ...g.solved, ...patch.solved };
  if (Number.isInteger(patch.hackLevel)) g.hackLevel = Math.max(1, Math.min(99, patch.hackLevel));
  if (patch.hackBest && typeof patch.hackBest === 'object') g.hackBest = { ...g.hackBest, ...patch.hackBest };
  // Neuro's Eyejacker hints: a stockpile that carries over between sessions
  if (Number.isInteger(patch.eyejacks)) g.eyejacks = Math.max(0, Math.min(9999, patch.eyejacks));
  if (typeof patch.eyejackSeen === 'boolean') g.eyejackSeen = patch.eyejackSeen;
  // Hexie's Door Check: best shift (score, stars 0-3, longest streak) and how many shifts played
  const db = patch.doorBest;
  if (db && typeof db === 'object' && Number.isFinite(db.score)) {
    g.doorBest = { score: Math.max(0, Math.min(1e6, Math.round(db.score))), stars: Math.max(0, Math.min(3, db.stars | 0)), streak: Math.max(0, Math.min(99, db.streak | 0)) };
  }
  if (Number.isInteger(patch.doorPlays)) g.doorPlays = Math.max(0, Math.min(1e6, patch.doorPlays));
  // Jinxie's Tune-Up: best sync (percent, stars 1-3), how many, when the last one was, and weeks in a row
  const tb = patch.tuneBest;
  if (tb && typeof tb === 'object' && Number.isFinite(tb.sync)) {
    g.tuneBest = { sync: Math.max(0, Math.min(100, Math.round(tb.sync))), stars: Math.max(0, Math.min(3, tb.stars | 0)) };
  }
  if (Number.isInteger(patch.tunePlays)) g.tunePlays = Math.max(0, Math.min(1e6, patch.tunePlays));
  if (Number.isFinite(patch.tuneLast)) g.tuneLast = Math.max(0, Math.min(Date.now(), Math.round(patch.tuneLast)));
  if (Number.isInteger(patch.tuneWeeks)) g.tuneWeeks = Math.max(0, Math.min(1e5, patch.tuneWeeks));
  settings.games = g; saveSettings(); pushOptions();
});
ipcMain.on('game:window', (e, what) => {
  if (!playing() || e.sender !== gameWin.webContents) return;
  if (what === 'close') gameWin.close();
  else if (what === 'minimize') gameWin.minimize();
  else if (what === 'maximize') { if (gameWin.isMaximized()) gameWin.unmaximize(); else gameWin.maximize(); }
});

// ---------- Options dialog ----------
// Every tray setting on themed tabs (options/, src/options.js). A change from the dialog goes through
// applyOption, which does what the tray item does; every refreshMenu() then sends the dialog the new
// state, so the tray and the dialog agree whichever one changed a setting.
let optionsWin = null;
const optionsOpen = () => !!(optionsWin && !optionsWin.isDestroyed());
// Dialogs and folder pickers sit on top of the Options window when it has the focus.
function dialogParent() { return optionsOpen() && optionsWin.isFocused() ? optionsWin : null; }
function msgBox(opts) { const p = dialogParent(); return p ? dialog.showMessageBox(p, opts) : dialog.showMessageBox(opts); }

// A face for each member's tile: their first portrait (paths relative to options/options.html).
let faces = null;
function faceFiles() {
  if (faces) return faces;
  faces = {};
  for (const id of Object.keys(CAST)) {
    const dir = id === 'jinxie' ? 'portraits' : path.join('cast', id);
    try {
      const f = fs.readdirSync(path.join(__dirname, '..', dir)).filter((n) => /^\d+_.+\.png$/.test(n) && !n.endsWith('_mouth.png')).sort()[0];
      if (f) faces[id] = `../${dir.replace(/\\/g, '/')}/${f}`;
    } catch {}
  }
  return faces;
}
function currentOptions() {
  return OPTIONS.optionsState(settings, {
    startWithWindows: startsWithWindows(), claudeConnected: claudeHooks.isConnected(), bannersHidden: banners.isHidden(),
    bee: { found: bee.found, reasons: bee.reasons, enabled: beeEnabled(), watching: beeWatcher ? beeWatcher.dir : null },
    focus: { active: focusActive(), minutesLeft: focusActive() ? Math.ceil((settings.focusUntil - Date.now()) / 60e3) : 0 },
    faces: faceFiles(), version: app.getVersion(), platform: process.platform, hotkey: RING.HOTKEY_LABEL, playing: playing(),
  });
}
let pushTimer = null;
function pushOptions() {
  if (!optionsOpen() || pushTimer) return;
  // a few changes in a row (a setting, then the tray refresh) send one update
  pushTimer = setTimeout(() => { pushTimer = null; if (optionsOpen()) optionsWin.webContents.send('options:state', currentOptions()); }, 40);
}

// One setting from the dialog, applied the same way its tray item applies it.
function applyOption(key, value) {
  const c = OPTIONS.cleanOption(key, value, Object.keys(CAST));
  if (!c) return refreshMenu();
  const v = c.value;
  switch (key) {
    case 'display': return setDisplay(v);
    case 'lead': return setLead(v);
    case 'startWithWindows': setStartWithWindows(v); return refreshMenu();
    case 'claudeConnected': return setClaudeHooks(v);
    case 'bannersHidden': return setBannersHidden(v);
    case 'desktopAnswers': return setDesktopAnswers(v);
    case 'beeTellEmpty': settings.beeQuietRuns = !v; saveSettings(); startBeeWatcher(); return refreshMenu();
    case 'beeSyncMode': settings.beeSyncMode = v; saveSettings(); startBeeWatcher(); return refreshMenu();
    case 'beeAlarm': return setBeeAlarm(v);
    case 'ringPinned': settings.ringPinned = v; saveSettings(); sendConfig(); return refreshMenu();
    case 'ringHotkey': settings.ringHotkey = v; saveSettings(); setRingHotkey(); sendConfig(); return refreshMenu();
    case 'watchOn': case 'watcher':
      settings[key] = v; saveSettings(); refreshMenu(); updateTooltip();
      if (key === 'watcher' || v) announceWatch();
      return;
    default: break;
  }
  const [head, tail] = key.split('.');
  if (head === 'shown') {
    if (tail === settings.lead) return refreshMenu(); // the lead is always shown
    settings.hidden = v ? settings.hidden.filter((h) => h !== tail) : [...new Set([...settings.hidden, tail])];
    saveSettings(); sendConfig(); return refreshMenu();
  }
  if (head === 'roles') {
    settings.roles = { ...settings.roles, [tail]: v };
    if (v === GROUPS[tail].owner) delete settings.roles[tail];
    // Choosing a hidden member for the Bee sync brings them back, or the lead would quietly stand in for them.
    if (tail === 'bee' && settings.hidden.includes(v)) settings.hidden = settings.hidden.filter((h) => h !== v);
    saveSettings(); sendConfig(); return refreshMenu();
  }
  if (head === 'games') settings.games = { ...settings.games, [tail]: v };
  else settings[key] = v;
  saveSettings();
  if (['claudeAppToasts', 'appNotifications', 'spamWarnings'].includes(key)) startNotifyWatcher();
  refreshMenu();
}

function optionAction(name) {
  if (!OPTIONS.validAction(name)) return;
  const focus = /^focus(\d+)$/.exec(name);
  if (focus) { if (!focusActive()) startMission(Number(focus[1])); return; }
  switch (name) {
    case 'playIntro': if (!playing() && !storyPlaying()) showSplash(); break;
    case 'playStory': if (!playing()) showStory(); break;
    case 'sayHi': sendReaction(react('hello')); break;
    case 'debriefNow': sayDebrief(); break;
    case 'endMission': endMission(true); break;
    case 'beeLookAgain': checkBee(); break;
    case 'beeChooseDir': chooseBeeDir(); break;
    case 'beeOpenDir': if (beeWatcher) shell.openPath(beeWatcher.dir); break;
    case 'openLog': shell.openPath(packLog.dir); break;
    case 'resetPosition': resetPosition(); break;
    case 'clearLinks': feed.clear(); break;
    case 'openRing': openRing(); break;
    case 'openGames': openGame('hub'); break;
    default: break;
  }
  pushOptions();
}

function openOptions(tab) {
  if (optionsOpen()) {
    if (tab) optionsWin.webContents.send('options:tab', tab);
    if (optionsWin.isMinimized()) optionsWin.restore();
    optionsWin.show(); optionsWin.focus();
    return;
  }
  const wa = screen.getPrimaryDisplay().workArea;
  const w = Math.min(980, wa.width), h = Math.min(700, wa.height);
  optionsWin = new BrowserWindow({
    width: w, height: h, minWidth: Math.min(820, w), minHeight: Math.min(540, h),
    x: Math.round(wa.x + (wa.width - w) / 2), y: Math.round(wa.y + (wa.height - h) / 2),
    frame: false, backgroundColor: '#0b0618', title: 'Pack Shack Options', show: false,
    icon: path.join(__dirname, '..', 'assets', 'jinxie.ico'),
    webPreferences: { preload: path.join(__dirname, 'options-preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  optionsWin.loadFile(path.join(__dirname, '..', 'options', 'options.html'), tab ? { query: { tab } } : {});
  optionsWin.once('ready-to-show', () => { optionsWin.show(); optionsWin.focus(); });
  optionsWin.on('closed', () => { optionsWin = null; });
}
const fromOptions = (e) => optionsOpen() && e.sender === optionsWin.webContents;
ipcMain.handle('options:state', (e) => (fromOptions(e) ? currentOptions() : null));
ipcMain.on('options:set', (e, msg) => { if (fromOptions(e) && msg && typeof msg === 'object') applyOption(msg.key, msg.value); });
ipcMain.on('options:action', (e, name) => { if (fromOptions(e)) optionAction(name); });
ipcMain.on('options:window', (e, what) => {
  if (!fromOptions(e)) return;
  if (what === 'close') optionsWin.close();
  else if (what === 'minimize') optionsWin.minimize();
});

// ---------- notification links ----------
function openAction(a) {
  if (!a) return;
  try {
    if (a.type === 'url') return shell.openExternal(a.url);
    if (a.type === 'folder') return shell.openPath(a.path);
    if (a.type === 'toast') {
      // Open it the way clicking the toast would, so the app can go to that message;
      // if the app doesn't allow that, just open the app.
      return winApps.openToast(a.handler, a.launch).then((how) => {
        if (!how) openAction({ type: 'app', handler: a.handler });
      }).catch(() => openAction({ type: 'app', handler: a.handler }));
    }
    if (a.type === 'app') {
      const h = a.handler;
      // An installed app's ID (e.g. "MSTeams_8wekyb3d8bbwe!MSTeams") opens through the Apps folder;
      // a full .exe path opens directly.
      if (/^[a-z]:\\.*\.exe$/i.test(h)) return shell.openPath(h);
      if (/^[\w.\-!{}]+$/.test(h)) return spawn('explorer.exe', [`shell:AppsFolder\\${h}`], { detached: true, windowsHide: true }).unref();
    }
  } catch (e) { console.error('Could not open link:', e.message); }
}
ipcMain.on('jinxie:feed-open', (_e, id) => openAction((feed.take(Number(id)) || {}).action));
ipcMain.on('jinxie:feed-dismiss', (_e, id) => { feed.take(Number(id)); });
ipcMain.on('jinxie:feed-clear', (_e, who) => feed.clear(typeof who === 'string' && CAST[who] ? who : null));
ipcMain.on('jinxie:feed-ready', () => { if (win && !win.isDestroyed()) win.webContents.send('jinxie:feed', feed.list()); });

ipcMain.on('jinxie:hover', (_e, over) => {
  if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(!over, { forward: true });
});
ipcMain.on('jinxie:drag', (_e, { dx, dy }) => {
  if (!win || win.isDestroyed()) return;
  const [x, y] = win.getPosition();
  win.setPosition(Math.round(x + dx), Math.round(y + dy));
});
ipcMain.on('jinxie:drag-end', () => {
  if (!win || win.isDestroyed()) return;
  [settings.x, settings.y] = win.getPosition();
  saveSettings();
});

if (CLI_ONLY || !app.requestSingleInstanceLock()) {
  app.exit(0);
} else {
  // Opening Pack Shack again (e.g. from the desktop shortcut) while he's already running:
  // bring him back on screen and have him say hi instead of silently doing nothing.
  app.on('second-instance', () => {
    if (playing()) { gameWin.show(); gameWin.focus(); return; }
    if (storyPlaying()) { storyWin.show(); storyWin.focus(); return; }
    if (!win || win.isDestroyed()) return;
    ensureOnScreen();
    win.showInactive();
    win.moveTop();
    sendReaction(react('hello'));
  });
  app.whenReady().then(async () => {
    loadSettings();
    startServer();
    updateHooksOnce();
    // the very first time, the story intro; after that the splash (if it's on). Then the Pack floats in
    if (storyWanted(settings, process.argv)) await showStory(false);
    else if (splashWanted(settings.splash, process.argv)) await showSplash();
    createWindow();
    startingUp = false;
    buildTray();
    setRingHotkey();
    startSystemEvents((kind, bubble) => {
      deliver(react(kind, { bubble }), null, 'Windows');
      onAwayBack(kind);
      if (kind === 'wake' || kind === 'unlock') maybeDailyBriefing();
    }, () => settings.systemEvents);
    // first run of the watch: start counting from now, not from the whole day's log
    if (!settings.lastDebrief) { settings.lastDebrief = Date.now(); saveSettings(); }
    lastNeeds = feed.needsYou().length;
    updateTooltip();
    setInterval(watchTick, 60 * 1000).unref?.();
    setTimeout(watchTick, 5000);
    maybeDailyBriefing();
    startNotifyWatcher();
    checkBee();
    setInterval(checkBee, 30 * 60 * 1000).unref?.();
    setTimeout(offerClaudeHooks, 4000);
  });
  // (not while the splash hands over to the Pack's window at start-up)
  app.on('window-all-closed', () => { if (!startingUp) app.quit(); });
  app.on('will-quit', () => { asks.releaseAll(); try { globalShortcut.unregisterAll(); } catch {} if (notifyProc) stopNotifyProc(); });
}
