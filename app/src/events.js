// Maps Claude Code hook payloads and app events to what the Gadget Pack does.
// A reaction: { kind, character, mood, anim, line, bubble, clip, cue?, banter? }
//   character - who speaks (see cast/cast.js: whoHandles)
//   mood      - drives effects (happy, alert, error, sleepy)
//   anim      - body animation (wave, celebrate, alarmed, sleepy)
//   line      - what they say; clip - key of a cached voice clip in app/voice/<clip>.mp3
//   cue       - optional hand-off line the lead says first: { character, line, clip }
//   banter    - optional quip from a guest afterwards: { character, line, clip }

const { CAST, whoHandles } = require('../cast/cast');
const { LINES, CUES, BANTER, usable } = require('./lines');
const { buildClip } = require('./phrases');
const { describe } = require('./asks');

const MOODS = {
  question: ['alert', 'wave'], permission: ['alert', 'wave'], done: ['happy', 'celebrate'], idle: ['sleepy', 'sleepy'],
  error: ['error', 'alarmed'], toolError: ['error', 'alarmed'], rateLimit: ['error', 'alarmed'], hello: ['happy', 'wave'],
  sleep: ['sleepy', 'sleepy'], wake: ['happy', 'wave'], lock: ['happy', 'wave'], unlock: ['happy', 'celebrate'],
  onBattery: ['alert', 'wave'], onAC: ['happy', 'celebrate'], batteryLow: ['alert', 'alarmed'],
  batteryCritical: ['error', 'alarmed'], offline: ['error', 'alarmed'], online: ['happy', 'celebrate'],
  displayAdded: ['happy', 'wave'], displayRemoved: ['alert', 'wave'], notification: ['alert', 'wave'],
  phishing: ['error', 'alarmed'], marketing: ['happy', 'wave'], recap: ['alert', 'wave'], briefing: ['alert', 'wave'],
  beeSync: ['happy', 'celebrate'], beeSyncError: ['error', 'alarmed'],
  beeSyncStopped: ['error', 'alarmed'], beeSyncFailing: ['error', 'alarmed'],
};

// No hand-off cue before these (they need to land fast).
const NO_CUE = new Set(['phishing', 'batteryCritical', 'error', 'question', 'permission', 'beeSyncStopped', 'beeSyncFailing']);

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function lineFor(id, kind) {
  const own = usable(LINES[id] && LINES[id][kind]);
  if (own && own.length) return pick(own);
  return pick(usable(LINES.jinxie[kind] || LINES.jinxie.hello)); // should not happen: every member has every kind
}

// cast = { lead, display, hidden, roles, handoffs, banter } (all optional); rnd is for tests.
function plan(kind, extra = {}, cast = {}, rnd = Math.random) {
  if (!MOODS[kind]) kind = 'notification';
  const character = whoHandles(kind, cast);
  const lead = CAST[cast.lead] ? cast.lead : 'jinxie';
  const [mood, anim] = MOODS[kind];
  const r = { kind, character, mood, anim, ...lineFor(character, kind), ...extra };
  const guestsShown = cast.display !== 'lead';
  // Hand-off: about a third of the time the lead cues the guest in.
  if (guestsShown && character !== lead && cast.handoffs !== false && !NO_CUE.has(kind) && rnd() < 0.35) {
    // Only recorded hand-offs: a lead without one for this guest just lets them step in.
    if (CUES[lead] && CUES[lead][character]) r.cue = { character: lead, ...pick(CUES[lead][character]) };
  }
  // Banter: about one finished job in ten gets a quip from a visible guest.
  if (guestsShown && kind === 'done' && cast.banter !== false && rnd() < 0.1) {
    const hidden = cast.hidden || [];
    const guests = Object.keys(BANTER).filter((id) => id !== character && !hidden.includes(id) && CAST[id]);
    if (guests.length) { const g = pick(guests); r.banter = { character: g, ...pick(BANTER[g]) }; }
  }
  return r;
}

// The lead's signature greeting when the Pack first appears after start-up: always the lead's own hello,
// whoever normally handles greetings.
function greeting(cast = {}, rnd = Math.random) {
  const lead = CAST[cast.lead] ? cast.lead : 'jinxie';
  return plan('hello', { character: lead, ...lineFor(lead, 'hello'), startup: true }, cast, rnd);
}

// Old name, used across the app: react(kind, extra, cast)
const react = (kind, extra = {}, cast = {}) => plan(kind, extra, cast);

function firstSentence(text, max = 160) {
  if (!text) return '';
  const clean = String(text)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const m = clean.match(/^(.+?[.!?])(\s|$)/);
  let s = m ? m[1] : clean;
  if (s.length > max) s = s.slice(0, max - 1).trimEnd() + '…';
  return s;
}

// payload = JSON body Claude Code POSTs for an HTTP hook.
// Returns a reaction, or null when Jinxie should stay quiet.
function mapHook(payload, opts = {}) {
  if (!payload || typeof payload !== 'object') return null;
  const react = (kind, extra) => plan(kind, extra, opts.cast);
  const ev = payload.hook_event_name;
  const project = payload.cwd ? String(payload.cwd).split(/[\\/]/).filter(Boolean).pop() : '';
  const tag = project ? `[${project}] ` : '';

  switch (ev) {
    case 'Notification': {
      const type = payload.notification_type || '';
      const msg = payload.message || '';
      if (type === 'idle_prompt') return react('idle', { bubble: tag + firstSentence(msg) });
      if (type === 'permission_prompt') return react('permission', { bubble: tag + firstSentence(msg, 220) });
      if (/^auth_|^quota_|plugin_notification|elicitation_complete|elicitation_response|agent_completed/.test(type)) {
        if (type === 'agent_completed') return react('done', { bubble: tag + firstSentence(msg) });
        return null;
      }
      // agent_needs_input, elicitation_dialog, elicitation_url_dialog, unknown types
      if (/permission/i.test(msg)) return react('permission', { bubble: tag + firstSentence(msg, 220) });
      return react('question', { bubble: tag + firstSentence(msg, 220) });
    }
    case 'PermissionRequest':
      return react('permission', { bubble: `${tag}Claude wants to ${describe(payload.tool_name, payload.tool_input).verb}.` });
    case 'Stop': {
      if (payload.stop_hook_active) return null;
      const r = react('done', { bubble: tag + firstSentence(payload.last_assistant_message) });
      // "...and the build passed" in their own voice, when the last message says so
      const b = buildClip(r.character, payload.last_assistant_message);
      if (b) r.then = [b];
      return r;
    }
    case 'StopFailure': {
      const err = String(payload.error_type || payload.error || payload.matcher || '');
      if (/rate/i.test(err)) return react('rateLimit', { bubble: tag + err });
      const r = react('error', { bubble: tag + (err ? `Error: ${err}` : 'The turn ended with an error.') });
      const b = buildClip(r.character, err);
      if (b) r.then = [b];
      return r;
    }
    case 'PostToolUseFailure': {
      if (!opts.toolErrors) return null;
      return react('toolError', { bubble: tag + `${payload.tool_name || 'A tool'} failed.` });
    }
    default:
      return null;
  }
}

module.exports = { mapHook, react, plan, greeting, firstSentence, LINES, MOODS };
