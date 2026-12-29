// Clears saved mini-game progress and the lead's last screen position from the settings file.
// The uninstaller runs this ("Pack Shack.exe" --forget-progress) only when the person keeps their settings but ticks the box
// to clear these. If they don't keep them, the uninstaller deletes the whole settings folder instead.
// Everything else (voice, lead, watch, sound switches and volume of the games...) is left alone.
const fs = require('fs');

// What counts as game progress inside settings.games; the sound switches and volume are preferences.
const PROGRESS_KEYS = ['solved', 'hackLevel', 'hackBest', 'eyejacks', 'eyejackSeen', 'doorBest', 'doorPlays',
  'tuneBest', 'tunePlays', 'tuneLast', 'tuneWeeks'];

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

// Returns the settings object without the record that the story intro was seen, so it plays again on the next start.
// The installer runs this ("Pack Shack.exe" --new-install) on a fresh install, which includes a reinstall after an
// uninstall that kept the settings, but not on an update.
function forgetStory(settings) {
  const s = { ...(settings || {}) };
  delete s.storySeen;
  return s;
}

// Rewrites the settings file in place. Returns true when it changed something.
function rewrite(file, change) {
  let before;
  try { before = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return false; } // no file, nothing saved
  const after = change(before);
  if (JSON.stringify(after) === JSON.stringify(before)) return false;
  fs.writeFileSync(file, JSON.stringify(after, null, 2));
  return true;
}

const forgetProgressFile = (file) => rewrite(file, forgetProgress);
const forgetStoryFile = (file) => rewrite(file, forgetStory);

module.exports = { forgetProgress, forgetProgressFile, forgetStory, forgetStoryFile, PROGRESS_KEYS };
