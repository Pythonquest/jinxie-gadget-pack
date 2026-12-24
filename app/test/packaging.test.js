// Bee AI detection, the Claude Code connection, and personal lines.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { detectBee, hasBeeServer } = require('../src/bee-detect');
const hooks = require('../src/claude-hooks');
const { usable, setPersonalLines, LINES } = require('../src/lines');

// Release metadata must agree before packaging.
const manifest = require('../package.json');
const lock = require('../package-lock.json');
assert.strictEqual(lock.version, manifest.version);
assert.strictEqual(lock.packages[''].version, manifest.version);

assert.strictEqual(lock.name, manifest.name);

// The app is called Pack Shack, but updates from the versions called Jinxie must find the same settings,
// Apps entry and Start with Windows entry.
const nsi = fs.readFileSync(path.join(__dirname, '..', 'build', 'pack-shack.nsi'), 'utf8');
const mainJs = fs.readFileSync(path.join(__dirname, '..', 'src', 'main.js'), 'utf8');
assert.strictEqual(manifest.build.productName, 'Pack Shack');
assert(nsi.includes(`!define EXE "${manifest.build.win.executableName}.exe"`));
assert(nsi.includes('CurrentVersion\\Uninstall\\Jinxie"'), 'same Apps entry');
assert(mainJs.includes("'jinxie-desktop-pet'") && nsi.includes('!define DATADIR "$APPDATA\\jinxie-desktop-pet"'), 'same settings folder');
assert(mainJs.includes("name: 'Jinxie'") && nsi.includes('"${RUNKEY}" "Jinxie"'), 'same Start with Windows entry');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'jinxie-test-'));
const put = (f, txt) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, txt); };

// ---- Bee detection ----
let home = tmp();
const env = (h) => ({ APPDATA: path.join(h, 'AppData', 'Roaming'), PATH: '' });
assert.deepStrictEqual(detectBee({ home, env: env(home) }), { found: false, reasons: [] });
assert.equal(detectBee({ home, env: env(home), toastSeen: true }).reasons[0], 'Bee notifications');
// not fooled by look-alike names
assert.ok(!hasBeeServer({ beeper: { command: 'npx', args: ['beeper-mcp'] }, github: { command: 'gh' } }));
assert.ok(hasBeeServer({ bee: { command: 'bee', args: ['mcp', 'serve'] } }));
assert.ok(hasBeeServer({ memories: { command: 'npx', args: ['-y', '@beeai/cli', 'mcp', 'serve'] } }));
// Claude Code
put(path.join(home, '.claude.json'), JSON.stringify({ projects: { 'C:/x': { mcpServers: { bee: { command: 'bee', args: ['mcp', 'serve'] } } } } }));
assert.deepStrictEqual(detectBee({ home, env: env(home) }).reasons, ['Bee MCP in Claude Code']);
// Codex
home = tmp();
put(path.join(home, '.codex', 'config.toml'), '[mcp_servers.bee]\ncommand = "bee"\nargs = ["mcp", "serve"]\n');
assert.deepStrictEqual(detectBee({ home, env: { ...env(home), CODEX_HOME: '' } }).reasons, ['Bee MCP in Codex']);
// Claude Desktop
home = tmp();
put(path.join(home, 'AppData', 'Roaming', 'Claude', 'claude_desktop_config.json'), JSON.stringify({ mcpServers: { 'bee-computer': { command: 'bee' } } }));
assert.deepStrictEqual(detectBee({ home, env: env(home) }).reasons, ['Bee MCP in Claude Desktop']);
// CLI installed with npm -g
home = tmp();
fs.mkdirSync(path.join(home, 'AppData', 'Roaming', 'npm', 'node_modules', '@beeai', 'cli'), { recursive: true });
assert.deepStrictEqual(detectBee({ home, env: env(home) }).reasons, ['Bee CLI']);
// a Bee capture run report
home = tmp();
put(path.join(home, 'Documents', 'Codex', '2026-12-05', 'run-one-read-only-bee-mcp', 'outputs', 'bee-capture-last-run.json'), '{}');
assert.deepStrictEqual(detectBee({ home, env: env(home) }).reasons, ['Bee sync reports']);

// ---- Claude Code hooks ----
home = tmp();
assert.equal(hooks.isConnected(home), false);
hooks.connect(47800, home);
assert.equal(hooks.isConnected(home), true);
const file = hooks.settingsFile(home);
let cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
cfg.model = 'opus'; cfg.hooks.Stop.push({ hooks: [{ type: 'command', command: 'echo hi' }] });
fs.writeFileSync(file, JSON.stringify(cfg));
hooks.connect(47800, home); // twice: no duplicates
cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
assert.equal(cfg.hooks.Notification.length, 1);
hooks.disconnect(home);
cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
assert.equal(hooks.isConnected(home), false);
assert.equal(cfg.model, 'opus');
assert.deepStrictEqual(cfg.hooks, { Stop: [{ hooks: [{ type: 'command', command: 'echo hi' }] }] });
assert.ok(fs.existsSync(file + '.jinxie-backup'));
// a broken settings file is never overwritten
fs.writeFileSync(file, '{ oops');
assert.throws(() => hooks.connect(47800, home));
assert.equal(fs.readFileSync(file, 'utf8'), '{ oops');

// ---- personal lines ----
setPersonalLines(() => false);
assert.ok(usable(LINES.jinxie.unlock).every((l) => !/Robert/.test(l.line)), 'no name without the clip');
assert.ok(usable(LINES.bates.unlock).every((l) => !/Robert/.test(l.line)));
assert.equal(usable(LINES.jinxie.done).length, LINES.jinxie.done.length);
setPersonalLines((c) => c === 'unlock_1');
assert.deepStrictEqual(usable(LINES.jinxie.unlock).map((l) => l.clip), ['unlock_1']);
setPersonalLines(() => false);

console.log('packaging tests passed');
