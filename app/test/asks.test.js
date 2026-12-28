// Answering Claude Code's permission requests from the desktop (src/asks.js), and the hooks and cards behind it.
const assert = require('assert');
const { EventEmitter } = require('events');
const fs = require('fs'), os = require('os'), path = require('path');
const { Asks, describe, HOLD_MS, MAX_DETAIL } = require('../src/asks');
const { Feed } = require('../src/feed');
const { mapHook } = require('../src/events');
const hooks = require('../src/claude-hooks');

class Res extends EventEmitter {
  writeHead(s) { this.status = s; }
  end(b) { this.body = JSON.parse(b); this.writableEnded = true; this.emit('close'); }
  hangUp() { this.destroyed = true; this.emit('close'); }
}
const req = (over = {}) => ({ hook_event_name: 'PermissionRequest', session_id: 's1', cwd: 'C:\\code\\shop', tool_name: 'Bash', tool_input: { command: 'npm test', description: 'Run the tests' }, ...over });
const behavior = (res) => res.body.hookSpecificOutput && res.body.hookSpecificOutput.decision.behavior;
let done = [];
const make = (ms) => { done = []; return new Asks((key, why) => done.push([key, why]), ms); };

// ---- answers ----
let asks = make(), res = new Res();
let ask = asks.hold(req(), res);
assert.strictEqual(res.body, undefined, 'waits for a click');
assert.strictEqual(asks.answer(ask.key, 'yes'), false, 'only true or false is an answer');
assert.strictEqual(asks.answer('nope', true), false);
assert.strictEqual(res.body, undefined);
assert.strictEqual(asks.answer(ask.key, true), true);
assert.deepStrictEqual(res.body, { hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior: 'allow' } } });
assert.strictEqual(asks.answer(ask.key, false), false, 'answered once');
assert.deepStrictEqual(done, [], 'the click settles its own card');
res = new Res(); ask = asks.hold(req(), res); asks.answer(ask.key, false);
assert.strictEqual(behavior(res), 'deny');
assert(res.body.hookSpecificOutput.decision.message);

// ---- everything short of a click decides nothing ----
res = new Res(); ask = asks.hold(req(), res); asks.keepOnly(new Set([ask.key]));
assert.strictEqual(res.body, undefined);
asks.keepOnly(new Set()); // dismissed
assert.deepStrictEqual(res.body, {});
res = new Res(); asks.hold(req(), res); asks.releaseAll(); // quitting
assert.deepStrictEqual(res.body, {});
for (const tool_name of ['AskUserQuestion', 'ExitPlanMode']) {
  res = new Res();
  assert.strictEqual(asks.hold(req({ tool_name }), res), null);
  assert.deepStrictEqual(res.body, {}, `${tool_name} stays in Claude Code`);
}

// ---- answered in Claude Code instead ----
asks = make(); res = new Res(); ask = asks.hold(req(), res); res.hangUp();
assert.deepStrictEqual(done, [[ask.key, 'elsewhere']], 'denied there: it hangs up');
assert.strictEqual(asks.answer(ask.key, true), false);
asks = make(); res = new Res(); ask = asks.hold(req(), res);
asks.sawEvent(req({ hook_event_name: 'PostToolUse', session_id: 's2' }));
asks.sawEvent(req({ hook_event_name: 'PostToolUse', tool_input: { command: 'ls' } }));
asks.sawEvent(req({ hook_event_name: 'PostToolUse', agent_id: 'a1' }));
assert.deepStrictEqual(done, [], 'another session, command or subagent');
asks.sawEvent(req({ hook_event_name: 'PostToolUse', tool_use_id: 't' }));
assert.deepStrictEqual(done, [[ask.key, 'elsewhere']], 'allowed there: the tool ran');
assert.deepStrictEqual(res.body, {});
asks = make(); const main = asks.hold(req(), new Res()); asks.hold(req({ agent_id: 'a1' }), new Res());
asks.sawEvent({ hook_event_name: 'Stop', session_id: 's1' });
assert.deepStrictEqual(done, [[main.key, 'elsewhere']], 'a subagent can still be waiting after the turn ends');
asks.releaseAll();

// ---- Claude Code's own notification about the same request ----
const note = { hook_event_name: 'Notification', notification_type: 'permission_prompt', session_id: 's1' };
asks = make(); assert.strictEqual(asks.isRepeat(note), false);
ask = asks.hold(req(), new Res());
assert.strictEqual(asks.isRepeat(note), true);
assert.strictEqual(asks.isRepeat({ ...note, session_id: 's2' }), false);
asks.hold(req({ tool_name: 'AskUserQuestion' }), new Res());
assert.strictEqual(asks.isRepeat(note), false, 'a question that was left to Claude Code is still announced');
asks.releaseAll();

// ---- what the card shows ----
let d = describe('Bash', { command: 'rm -rf build', description: 'Clean', dangerouslyDisableSandbox: true });
assert.strictEqual(d.title, 'Run a command');
assert.strictEqual(d.detail, 'rm -rf build\ndangerouslyDisableSandbox: true');
assert.strictEqual(describe('Bash', { command: 'echo \u202Etxt\u200B' }).detail, 'echo <U+202E>txt<U+200B>', 'nothing hidden');
d = describe('Edit', { file_path: 'C:\\code\\a.js', old_string: 'a\nb', new_string: 'c', replace_all: true });
assert.strictEqual(d.title, 'Edit a.js');
assert.strictEqual(d.detail, 'C:\\code\\a.js\n\n- a\n- b\n+ c\nreplace_all: true');
assert.strictEqual(describe('Write', { file_path: '/x/n.txt', content: 'hi' }).detail, '/x/n.txt\n\nhi');
assert.strictEqual(describe('mcp__github__merge', { pr: 3 }).title, 'Use merge (github)');
assert.strictEqual(describe('mcp__github__merge', { pr: 3 }).detail, 'pr: 3');
assert.strictEqual(describe('Bash', { command: 'x'.repeat(MAX_DETAIL) }).cut, false);
assert.strictEqual(describe('Bash', { command: 'x'.repeat(MAX_DETAIL + 1) }).cut, true, 'can\'t be allowed unseen');
for (const bad of [null, undefined, 'text', []]) describe('Bash', bad);
const r = mapHook(req());
assert.strictEqual(r.character, 'hexie');
assert.strictEqual(r.kind, 'permission');
assert.strictEqual(r.bubble, '[shop] Claude wants to run a command.');

// ---- the card ----
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'asks-')), 'q.json');
let list = []; const feed = new Feed((l) => { list = l; }, file);
feed.add({ kind: 'permission', cardTitle: 'Run a command', ask: { key: 'k1', detail: 'secret', cut: false } }, null, 'Claude Code', 'hexie');
assert.strictEqual(list[0].ask.key, 'k1');
assert(!fs.readFileSync(file, 'utf8').includes('secret'), 'open requests are not saved');
feed.settleAsk('k1', true);
assert.strictEqual(list[0].ask, undefined); assert(/Claude Code/.test(list[0].body));
feed.add({ kind: 'permission', cardTitle: 'x', ask: { key: 'k2' } }); feed.settleAsk('k2');
assert.strictEqual(list.length, 1); assert.strictEqual(feed.settleAsk('k2'), null);

// ---- hooks ----
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'asks-home-'));
hooks.connect(47800, home);
const sf = hooks.settingsFile(home);
let cfg = JSON.parse(fs.readFileSync(sf, 'utf8'));
assert(cfg.hooks.PermissionRequest[0].hooks[0].timeout * 1000 > HOLD_MS, 'we give the question back before the hook times out');
assert.deepStrictEqual(cfg.hooks, JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'hooks', 'claude-settings-hooks.json'), 'utf8')).hooks, 'the script adds the same hooks');
delete cfg.hooks.PermissionRequest; delete cfg.hooks.PostToolUse; fs.writeFileSync(sf, JSON.stringify(cfg)); // as 1.14.3 left it
assert.strictEqual(hooks.isConnected(home), true); assert.strictEqual(hooks.canAnswer(home), false);
hooks.connect(47800, home); assert.strictEqual(hooks.canAnswer(home), true);
hooks.disconnect(home); assert.strictEqual(JSON.parse(fs.readFileSync(sf, 'utf8')).hooks, undefined);

// ---- too old ----
asks = make(20); res = new Res(); ask = asks.hold(req(), res);
setTimeout(() => {
  assert.deepStrictEqual(res.body, {});
  assert.deepStrictEqual(done, [[ask.key, 'expired']]);
  console.log('asks tests passed');
}, 60);
