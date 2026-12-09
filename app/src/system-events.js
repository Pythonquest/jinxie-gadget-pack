// Windows events Jinxie reacts to: sleep/wake, lock/unlock, power source,
// battery level (reported by the preload), network up/down, screens added/removed.
// Each event calls emit(kind, bubble). Cooldowns keep him from chattering.

const { powerMonitor, screen, net, ipcMain } = require('electron');

function startSystemEvents(emit, isEnabled) {
  const started = Date.now();
  const last = {};
  const COOLDOWN = 60 * 1000;

  function say(kind, bubble = '') {
    if (!isEnabled()) return;
    if (Date.now() - started < 8000) return; // ignore the burst while starting up
    const now = Date.now();
    if (last[kind] && now - last[kind] < COOLDOWN) return;
    last[kind] = now;
    emit(kind, bubble);
  }

  // ---- sleep / wake / lock / unlock ----
  let resumedAt = 0;
  powerMonitor.on('suspend', () => say('sleep', 'PC is going to sleep'));
  powerMonitor.on('resume', () => { resumedAt = Date.now(); say('wake', 'PC woke up'); });
  powerMonitor.on('lock-screen', () => say('lock', 'Screen locked'));
  powerMonitor.on('unlock-screen', () => {
    if (Date.now() - resumedAt < 30000) return; // wake already said hi
    say('unlock', 'Screen unlocked');
  });

  // ---- power source ----
  powerMonitor.on('on-battery', () => say('onBattery', 'Running on battery'));
  powerMonitor.on('on-ac', () => { batteryWarned = 100; say('onAC', 'Plugged in'); });

  // ---- battery level (sent by the preload, which can read navigator.getBattery) ----
  let batteryWarned = 100; // lowest threshold already announced since last charge
  ipcMain.on('jinxie:battery', (_e, b) => {
    if (!b || typeof b.level !== 'number') return;
    const pct = Math.round(b.level * 100);
    if (b.charging) { if (pct > 25) batteryWarned = 100; return; }
    if (pct <= 10 && batteryWarned > 10) { batteryWarned = 10; last.batteryCritical = 0; say('batteryCritical', `Battery at ${pct}%`); }
    else if (pct <= 20 && batteryWarned > 20) { batteryWarned = 20; say('batteryLow', `Battery at ${pct}%`); }
  });

  // ---- network ----
  let online = net.isOnline();
  let flips = 0;
  setInterval(() => {
    const now = net.isOnline();
    if (now === online) { flips = 0; return; }
    // require two checks in a row so a blip doesn't trigger him
    if (++flips < 2) return;
    flips = 0; online = now;
    say(now ? 'online' : 'offline', now ? 'Internet connection is back' : 'Internet connection lost');
  }, 5000);

  // ---- screens ----
  screen.on('display-added', () => say('displayAdded', 'A display was connected'));
  screen.on('display-removed', () => say('displayRemoved', 'A display was disconnected'));
}

module.exports = { startSystemEvents };
