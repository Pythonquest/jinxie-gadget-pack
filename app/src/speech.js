// How often the Pack speaks out loud (tray menu "Voice"):
//   always   - every notification and event is spoken
//   critical - only things that need you now are spoken; everything else still shows
//              (portrait, speech bubble, silent lip-sync, queue card) but makes no sound
//   never    - nothing is spoken; the Pack still shows everything
// Quiet hours still silence everything, whatever this is set to.
// Plain logic only (no Electron), so it can be tested.

const { URGENT } = require('./watch');

const SPEECH_MODES = { always: 'Always speak', critical: 'Only for critical events', never: 'Never speak' };

// Critical: Claude Code is stuck until you answer (question, permission) or has failed (error),
// a notification looks like phishing, the battery is about to die, or a notification says it is urgent
// (security alert, verification code, action required...).
const CRITICAL = new Set(['question', 'permission', 'error', 'phishing', 'batteryCritical']);

function isCritical(kind, text = '') {
  if (CRITICAL.has(kind)) return true;
  return kind === 'notification' && !!text && URGENT.test(String(text));
}

// Should this reaction be spoken? r.critical marks one the caller already knows is urgent.
function speaks(mode, r = {}) {
  if (mode === 'never') return false;
  if (mode === 'critical') return !!r.critical || isCritical(r.kind);
  return true;
}

// The Pack on watch sorts what it can hold back ("can wait" and "handled", see src/watch.js) into the
// queues and the debrief. With "Always speak" those still get said out loud as they land (the watch
// keeps sorting and debriefing); a focus mission is the one time they wait quietly, because you asked
// for quiet. "Only for critical events" and "Never speak" keep the watch's quiet as before.
function speaksOnWatch(mode, triage, focus = false) {
  if (triage === 'now') return mode !== 'never';
  return mode === 'always' && !focus;
}

// Settings from before 1.6.0 had a "Mute voice" checkbox (muted: true/false).
function migrateSpeech(s) {
  if (!SPEECH_MODES[s.speech]) s.speech = s.muted ? 'never' : 'always';
  delete s.muted;
  return s;
}

module.exports = { SPEECH_MODES, CRITICAL, isCritical, speaks, speaksOnWatch, migrateSpeech };
