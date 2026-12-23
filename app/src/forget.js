// Clears saved mini-game progress and the lead's last screen position from the settings file.
// The uninstaller runs this ("Pack Shack.exe" --forget-progress) only when the person ticks the box.
// Everything else (voice, lead, watch, sound switches and volume of the games...) is left alone.
const fs = require('fs');

// What counts as game progress inside settings.games; the sound switches and volume are preferences.
const PROGRESS_KEYS = ['solved', 'hackLevel', 'hackBest', 'eyejacks', 'eyejackSeen', 'doorBest', 'doorPlays'];

// Returns the settings object without progress and position (the input is not changed).
function forgetProgress(settings) {
  const s = { ...(settings || {}) };
  delete s.x; delete s.y;
  if (s.games && typeof s.games === 'object') {
    const g = { ...s.games };
    for (const k of PROGRESS_KEYS) delete g[k];
    s.games = g;
  }
  return s;
}

// Rewrites the settings file in place. Returns true when it changed something.
function forgetProgressFile(file) {
  let before;
  try { before = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return false; } // no file, nothing saved
  const after = forgetProgress(before);
  if (JSON.stringify(after) === JSON.stringify(before)) return false;
  fs.writeFileSync(file, JSON.stringify(after, null, 2));
  return true;
}

module.exports = { forgetProgress, forgetProgressFile, PROGRESS_KEYS };
