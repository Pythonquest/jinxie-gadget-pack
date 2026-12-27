// Claude Code's permission requests, answered from the desktop (Allow / Deny on Hexie's card).
// Claude Code POSTs a PermissionRequest hook and waits for the reply, while its own prompt stays open in the
// terminal: whichever is answered first counts. An empty reply ({}) decides nothing, so the prompt just stays open.
// That is also what happens when Pack Shack is closed, quits, or takes too long: nothing is ever allowed without a click.
// Plain logic only (no Electron), so it can be tested.

const { randomUUID } = require('crypto');

// Hand the question back to Claude Code after this long, a little before the hook's own timeout (claude-hooks.js).
// `claude -p` has no prompt of its own, so there it is how long an unanswered request holds up the run.
const HOLD_MS = 590 * 1000;
// Longer requests can't be shown whole, so they can only be allowed in Claude Code.
const MAX_DETAIL = 20000;
// These want more than a yes or no (an answer to pick, a plan to read), so they stay in Claude Code.
const NOT_YES_NO = new Set(['AskUserQuestion', 'ExitPlanMode']);

const DENY_MESSAGE = 'The user denied this from the Pack Shack desktop app. Don\'t retry it or work around it; carry on without it, or stop and ask what they\'d like instead.';

const baseName = (p) => String(p || '').split(/[\\/]/).filter(Boolean).pop() || 'a file';

// Characters that would hide or reorder part of a command are spelled out, so the card shows what will really run.
function showHidden(s) {
  return String(s).replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e007f}]/gu,
    (c) => `<U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}>`);
}

// What Claude wants to do: { title, verb, detail, cut }. verb completes "Claude wants to ...".
function describe(tool, input) {
  const name = String(tool || 'a tool');
  const i = input && typeof input === 'object' ? input : {};
  let title, verb, lines, shown;
  if ((name === 'Bash' || name === 'PowerShell') && typeof i.command === 'string') {
    title = 'Run a command'; verb = 'run a command';
    lines = [i.command]; shown = ['command', 'description', 'timeout'];
  } else if (name === 'Write' && typeof i.content === 'string') {
    title = `Write ${baseName(i.file_path)}`; verb = `write ${baseName(i.file_path)}`;
    lines = [i.file_path, '', i.content]; shown = ['file_path', 'content'];
  } else if (name === 'Edit' && typeof i.new_string === 'string') {
    const mark = (sign, s) => String(s || '').split('\n').map((l) => `${sign} ${l}`).join('\n');
    title = `Edit ${baseName(i.file_path)}`; verb = `edit ${baseName(i.file_path)}`;
    lines = [i.file_path, '', mark('-', i.old_string), mark('+', i.new_string)]; shown = ['file_path', 'old_string', 'new_string'];
    if (!i.replace_all) shown.push('replace_all');
  } else if (name === 'WebFetch' && typeof i.url === 'string') {
    title = 'Open a web page'; verb = 'open a web page';
    lines = [i.url]; shown = ['url', 'prompt'];
  } else {
    const mcp = /^mcp__(.+?)__(.+)$/.exec(name);
    title = mcp ? `Use ${mcp[2]} (${mcp[1]})` : `Use ${name}`; verb = title.replace(/^Use/, 'use');
    lines = []; shown = [];
  }
  // anything else in the request changes what happens (e.g. running outside the sandbox), so it is listed too
  for (const [k, v] of Object.entries(i)) {
    if (!shown.includes(k)) lines.push(`${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
  }
  const detail = showHidden(lines.join('\n'));
  return { title: showHidden(title), verb: showHidden(verb), detail: detail.slice(0, MAX_DETAIL), cut: detail.length > MAX_DETAIL };
}

function reply(res, obj) {
  if (res.writableEnded || res.destroyed) return;
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
}
const decision = (d) => ({ hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: d } });
const sameRequest = (e, p) => e.session === p.session_id && e.agent === (p.agent_id || '') && e.tool === p.tool_name
  && e.input === JSON.stringify(p.tool_input);

class Asks {
  // onDone(key, why): the card is no longer a question. why: 'elsewhere' (answered in Claude Code, or Claude is gone)
  // or 'expired' (still open in Claude Code, but too old to answer from here).
  constructor(onDone, holdMs = HOLD_MS) {
    this.onDone = onDone || (() => {});
    this.holdMs = holdMs;
    this.open = new Map();
    this.passed = new Set(); // sessions whose latest question was left to Claude Code
  }

  // Keep a PermissionRequest open and return what its card shows ({ key, title, verb, detail, cut }),
  // or null when it can't be answered with a yes or no here (already replied to).
  hold(payload, res) {
    if (NOT_YES_NO.has(payload.tool_name)) { this.pass(payload, res); return null; }
    const key = randomUUID();
    const entry = { res, session: payload.session_id, agent: payload.agent_id || '', tool: payload.tool_name, input: JSON.stringify(payload.tool_input) };
    entry.timer = setTimeout(() => { this.release(key); this.onDone(key, 'expired'); }, this.holdMs);
    this.open.set(key, entry);
    // Claude Code hangs up when it is denied there, or closed
    res.on('close', () => { if (this.forget(key)) this.onDone(key, 'elsewhere'); });
    return { key, ...describe(payload.tool_name, payload.tool_input) };
  }

  // Leave the question to Claude Code.
  pass(payload, res) {
    if (payload.session_id) this.passed.add(payload.session_id);
    reply(res, {});
  }

  forget(key) {
    const e = this.open.get(key);
    if (!e) return null;
    clearTimeout(e.timer);
    this.open.delete(key);
    return e;
  }

  // Allow or Deny was clicked. False when the request is already settled.
  answer(key, allow) {
    if (typeof allow !== 'boolean') return false;
    const e = this.forget(key);
    if (!e || e.res.destroyed) return false;
    reply(e.res, decision(allow ? { behavior: 'allow' } : { behavior: 'deny', message: DENY_MESSAGE }));
    return true;
  }

  // No answer from here: the prompt stays open in Claude Code.
  release(key) {
    const e = this.forget(key);
    if (e) reply(e.res, {});
  }
  releaseAll() { for (const key of [...this.open.keys()]) this.release(key); }
  // Cards that were dismissed or cleared.
  keepOnly(keys) { for (const key of [...this.open.keys()]) if (!keys.has(key)) this.release(key); }

  // Claude Code doesn't hang up when a request is allowed there, so later events from the same session tell:
  // the tool ran, or the turn ended (which says nothing about a subagent that is still waiting).
  sawEvent(p) {
    const ev = p.hook_event_name;
    for (const [key, e] of [...this.open]) {
      const settled = ev === 'PostToolUse' || ev === 'PostToolUseFailure' ? sameRequest(e, p)
        : (ev === 'Stop' || ev === 'StopFailure') && e.session === p.session_id && !e.agent;
      if (settled) { this.release(key); this.onDone(key, 'elsewhere'); if (ev.startsWith('PostToolUse')) break; }
    }
  }

  // Claude Code also sends a "needs your permission" notification a few seconds later: not news if the card is up.
  isRepeat(p) {
    if (p.hook_event_name !== 'Notification' || p.notification_type !== 'permission_prompt') return false;
    if (this.passed.delete(p.session_id)) return false;
    return [...this.open.values()].some((e) => e.session === p.session_id);
  }
}

module.exports = { Asks, describe, HOLD_MS, MAX_DETAIL, DENY_MESSAGE };
