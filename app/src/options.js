// The Options dialog (options/): one place for every setting that the tray menu holds.
// Plain data and checks only (no Electron), so the main process, the dialog and the tests share it.
//   optionsState(settings, live)  what the dialog shows: current values plus the choices for each control
//   cleanOption(key, value, ids)  the setting the dialog asked to change, checked and tidied, or null
//   validAction(name)             the buttons the dialog may press (play the intro, reset position...)
// The main process applies a change the same way the tray menu does, then sends the new state back,
// so the tray and the dialog always agree whichever one changed a setting.

const { SPEECH_MODES } = require('./speech');
const { SPLASH_MODES } = require('./splash');
const { DEBRIEF_SCHEDULES, FOCUS_LENGTHS } = require('./watch');
const { BEE_ALARMS } = require('./bee-alarm');
const { CAST, GROUPS } = require('../cast/cast');

// Quiet hours: the Pack still shows up, but nobody speaks out loud. [from, to] in hours.
const QUIET_HOURS = { off: null, '21-6': [21, 6], '22-7': [22, 7], '23-8': [23, 8] };
const QUIET_LABELS = { off: 'Off', '21-6': '9 PM to 6 AM', '22-7': '10 PM to 7 AM', '23-8': '11 PM to 8 AM' };
const DISPLAY_MODES = {
  cameo: 'Lead + guests pop in',
  pack: 'Full Pack (all five on screen)',
  lead: 'Lead only',
};
const BEE_MODES = { auto: 'Automatic (on when Bee AI is found)', on: 'Always on', off: 'Off' };

// The tabs, in order. `who` is the member whose colour the tab glows in.
const TABS = [
  { id: 'voice', label: 'Voice & sound', who: 'jinxie' },
  { id: 'pack', label: 'The Pack', who: 'bates' },
  { id: 'roles', label: 'Who handles what', who: 'gideon' },
  { id: 'watch', label: 'On watch', who: 'gideon' },
  { id: 'notifications', label: 'Notifications', who: 'hexie' },
  { id: 'bee', label: 'Bee AI sync', who: 'neuro' },
  { id: 'gadgets', label: 'Games & gadgets', who: 'hexie' },
  { id: 'system', label: 'Claude Code & PC', who: 'neuro' },
];

// Plain on/off settings kept in settings.json under the same name.
const BOOL_KEYS = ['toolErrors', 'systemEvents', 'dailyBriefing', 'claudeAppToasts', 'appNotifications', 'spamWarnings',
  'desktopAnswers', 'notificationText', 'handoffs', 'banter', 'watchOn', 'doneCanWait', 'calmFriend', 'winsAtSignOff', 'ringPinned', 'ringHotkey'];
// On/off settings the main process keeps somewhere else (Windows, Claude Code's settings) or stores inverted.
const LIVE_BOOL_KEYS = ['startWithWindows', 'claudeConnected', 'bannersHidden', 'beeTellEmpty'];
const GAME_BOOL_KEYS = ['music', 'voices', 'sfx'];

const ACTIONS = ['playIntro', 'playStory', 'sayHi', 'debriefNow', 'endMission', 'focus25', 'focus50', 'focus90',
  'beeLookAgain', 'beeChooseDir', 'beeOpenDir', 'openLog', 'resetPosition', 'clearLinks', 'openRing', 'openGames'];

function cleanOption(key, value, ids = Object.keys(CAST)) {
  if (typeof key !== 'string') return null;
  const oneOf = (obj) => (typeof value === 'string' && Object.prototype.hasOwnProperty.call(obj, value) ? { key, value } : null);
  const bool = () => (typeof value === 'boolean' ? { key, value } : null);
  if (BOOL_KEYS.includes(key) || LIVE_BOOL_KEYS.includes(key)) return bool();
  switch (key) {
    case 'speech': return oneOf(SPEECH_MODES);
    case 'splash': return oneOf(SPLASH_MODES);
    case 'quietHours': return oneOf(QUIET_HOURS);
    case 'display': return oneOf(DISPLAY_MODES);
    case 'debriefEvery': return oneOf(DEBRIEF_SCHEDULES);
    case 'beeSyncMode': return oneOf(BEE_MODES);
    case 'beeAlarm': return oneOf(BEE_ALARMS);
    case 'lead': case 'watcher': return ids.includes(value) ? { key, value } : null;
    case 'games.volume': {
      const n = Number(value);
      return typeof value === 'number' && Number.isFinite(n) ? { key, value: Math.round(Math.min(1, Math.max(0, n)) * 100) / 100 } : null;
    }
    default: break;
  }
  const [head, tail] = key.split('.');
  if (head === 'games' && GAME_BOOL_KEYS.includes(tail) && key === `games.${tail}`) return bool();
  if (head === 'shown' && ids.includes(tail) && key === `shown.${tail}`) return bool();
  if (head === 'roles' && Object.prototype.hasOwnProperty.call(GROUPS, tail) && key === `roles.${tail}`) {
    return ids.includes(value) ? { key, value } : null;
  }
  return null;
}

const validAction = (name) => typeof name === 'string' && ACTIONS.includes(name);

const choices = (obj, label = (v) => v) => Object.entries(obj).map(([value, v]) => ({ value, label: label(v) }));

// Everything the dialog draws. `live` carries what isn't in settings.json:
// { startWithWindows, claudeConnected, bannersHidden, bee: { found, reasons, enabled, watching, chosenDir },
//   focus: { active, minutesLeft }, faces: { id: relative path }, version, platform, hotkey, playing }
function optionsState(s, live = {}) {
  const lead = CAST[s.lead] ? s.lead : 'jinxie';
  const hidden = s.hidden || [];
  const roles = s.roles || {};
  const games = s.games || {};
  const values = {
    speech: s.speech, quietHours: s.quietHours, splash: s.splash, display: s.display, lead,
    watcher: CAST[s.watcher] ? s.watcher : 'gideon', debriefEvery: s.debriefEvery, beeSyncMode: s.beeSyncMode,
    beeTellEmpty: !s.beeQuietRuns, beeAlarm: BEE_ALARMS[s.beeAlarm] ? s.beeAlarm : '3h',
    startWithWindows: !!live.startWithWindows, claudeConnected: !!live.claudeConnected, bannersHidden: !!live.bannersHidden,
    'games.music': games.music !== false, 'games.voices': games.voices !== false, 'games.sfx': games.sfx !== false,
    'games.volume': typeof games.volume === 'number' ? games.volume : 0.8,
  };
  for (const k of BOOL_KEYS) values[k] = !!s[k];
  for (const id of Object.keys(CAST)) values[`shown.${id}`] = id === lead || !hidden.includes(id);
  for (const [g, def] of Object.entries(GROUPS)) values[`roles.${g}`] = CAST[roles[g]] ? roles[g] : def.owner;

  const bee = live.bee || {};
  return {
    values,
    tabs: TABS.map((t) => ({ ...t, color: CAST[t.who].color })),
    cast: Object.keys(CAST).map((id) => ({ id, name: CAST[id].name, role: CAST[id].role, color: CAST[id].color, face: (live.faces || {})[id] || '' })),
    groups: Object.entries(GROUPS).map(([id, def]) => ({ id, label: def.label, owner: def.owner })),
    choices: {
      speech: choices(SPEECH_MODES), splash: choices(SPLASH_MODES), quietHours: choices(QUIET_LABELS),
      display: choices(DISPLAY_MODES), debriefEvery: choices(DEBRIEF_SCHEDULES, (d) => d.label), beeSyncMode: choices(BEE_MODES),
      beeAlarm: choices(BEE_ALARMS),
    },
    focusLengths: FOCUS_LENGTHS,
    focus: { active: !!(live.focus && live.focus.active), minutesLeft: (live.focus && live.focus.minutesLeft) || 0 },
    bee: {
      status: bee.found ? `Bee AI found (${(bee.reasons || []).join(', ')})` : 'Bee AI not found on this PC',
      enabled: !!bee.enabled,
      watching: !bee.enabled ? 'Bee AI sync is off' : bee.watching ? `Watching: ${bee.watching}` : 'No Bee sync run report found yet',
      canOpen: !!bee.watching,
      // Lead only display: the lead speaks for everyone, whoever is picked.
      leadStandsIn: s.display === 'lead' && values['roles.bee'] !== lead ? CAST[lead].name : '',
    },
    leadOnly: s.display === 'lead' ? CAST[lead].name : '',
    windows: (live.platform || process.platform) === 'win32',
    hotkey: live.hotkey || 'Ctrl+Alt+J',
    version: live.version || '',
    playing: !!live.playing,
  };
}

module.exports = { TABS, ACTIONS, QUIET_HOURS, QUIET_LABELS, DISPLAY_MODES, BEE_MODES, BOOL_KEYS, LIVE_BOOL_KEYS,
  cleanOption, validAction, optionsState };
