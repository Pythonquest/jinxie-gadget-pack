// Options dialog: the state it draws, the changes the main process accepts, and the wiring to the tray.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const O = require('../src/options');
const { CAST, GROUPS } = require('../cast/cast');
const { SPEECH_MODES } = require('../src/speech');
const root = path.join(__dirname, '..');
const ids = Object.keys(CAST);

// a tab per category, each glowing in a real member's colour
assert.deepStrictEqual(O.TABS.map((t) => t.id), ['voice', 'pack', 'roles', 'watch', 'notifications', 'bee', 'gadgets', 'system']);
for (const t of O.TABS) assert(CAST[t.who], t.who);

// clean values pass, anything else is refused
assert.deepStrictEqual(O.cleanOption('speech', 'critical'), { key: 'speech', value: 'critical' });
assert.strictEqual(O.cleanOption('speech', 'loud'), null);
assert.strictEqual(O.cleanOption('speech', 'toString'), null);
assert.deepStrictEqual(O.cleanOption('quietHours', '22-7'), { key: 'quietHours', value: '22-7' });
assert.strictEqual(O.cleanOption('quietHours', '1-2'), null);
assert.deepStrictEqual(O.cleanOption('display', 'pack'), { key: 'display', value: 'pack' });
assert.deepStrictEqual(O.cleanOption('lead', 'neuro'), { key: 'lead', value: 'neuro' });
assert.strictEqual(O.cleanOption('lead', 'nobody'), null);
assert.deepStrictEqual(O.cleanOption('watcher', 'bates'), { key: 'watcher', value: 'bates' });
assert.deepStrictEqual(O.cleanOption('debriefEvery', 'ask'), { key: 'debriefEvery', value: 'ask' });
assert.deepStrictEqual(O.cleanOption('beeSyncMode', 'off'), { key: 'beeSyncMode', value: 'off' });
assert.deepStrictEqual(O.cleanOption('beeAlarm', 'off'), { key: 'beeAlarm', value: 'off' });
assert.strictEqual(O.cleanOption('beeAlarm', '1h'), null);
assert.deepStrictEqual(O.cleanOption('watchOn', false), { key: 'watchOn', value: false });
assert.strictEqual(O.cleanOption('watchOn', 'yes'), null);
assert.deepStrictEqual(O.cleanOption('claudeConnected', true), { key: 'claudeConnected', value: true });
assert.deepStrictEqual(O.cleanOption('shown.hexie', false), { key: 'shown.hexie', value: false });
assert.strictEqual(O.cleanOption('shown.nobody', false), null);
assert.deepStrictEqual(O.cleanOption('roles.bee', 'bates'), { key: 'roles.bee', value: 'bates' });
assert.strictEqual(O.cleanOption('roles.bee', 'nobody'), null);
assert.strictEqual(O.cleanOption('roles.__proto__', 'bates'), null);
assert.deepStrictEqual(O.cleanOption('games.volume', 1.7), { key: 'games.volume', value: 1 });
assert.deepStrictEqual(O.cleanOption('games.volume', 0.456), { key: 'games.volume', value: 0.46 });
assert.strictEqual(O.cleanOption('games.volume', '0.5'), null);
assert.deepStrictEqual(O.cleanOption('games.music', false), { key: 'games.music', value: false });
assert.strictEqual(O.cleanOption('games.solved', {}), null); // game progress isn't a setting
for (const k of ['x', 'y', 'lastDebrief', 'focusUntil', 'offeredClaudeHooks', 'storySeen', 'beeSyncDir', 'games', 'hidden', 'roles', '', null])
  assert.strictEqual(O.cleanOption(k, true), null, String(k));

assert(O.validAction('playIntro') && O.validAction('playStory') && O.validAction('focus25') && O.validAction('beeChooseDir'));
assert(!O.validAction('quit') && !O.validAction(null));

// state: every value the panels read, from settings plus live facts
const settings = {
  speech: 'always', quietHours: 'off', splash: 'always', display: 'cameo', lead: 'hexie', watcher: 'gideon', debriefEvery: '2h',
  beeSyncMode: 'auto', beeQuietRuns: true, hidden: ['bates', 'hexie'], roles: { bee: 'bates', power: 'nobody' },
  games: { music: false, voices: true, sfx: true, volume: 0.3 }, watchOn: true, toolErrors: false,
};
const st = O.optionsState(settings, { startWithWindows: true, bee: { found: true, reasons: ['Bee CLI'], enabled: true, watching: 'C:\\bee' }, platform: 'win32' });
assert.strictEqual(st.values.lead, 'hexie');
assert.strictEqual(st.values['shown.hexie'], true, 'the lead is always shown');
assert.strictEqual(st.values['shown.bates'], false);
assert.strictEqual(st.values['shown.neuro'], true);
assert.strictEqual(st.values['roles.bee'], 'bates');
assert.strictEqual(st.values['roles.power'], GROUPS.power.owner, 'unknown member falls back to the default');
assert.strictEqual(st.values.beeTellEmpty, false);
assert.strictEqual(st.values['games.music'], false);
assert.strictEqual(st.values['games.volume'], 0.3);
assert.strictEqual(st.values.startWithWindows, true);
assert.strictEqual(st.values.claudeConnected, false);
assert.strictEqual(st.values.watchOn, true);
assert.deepStrictEqual(st.cast.map((c) => c.id), ids);
assert.strictEqual(st.cast[0].id, 'jinxie');
assert.deepStrictEqual(st.choices.speech.map((c) => c.value), Object.keys(SPEECH_MODES));
assert.strictEqual(st.groups.length, Object.keys(GROUPS).length);
assert.strictEqual(st.bee.watching, 'Watching: C:\\bee');
assert(st.windows);
assert.strictEqual(O.optionsState({ ...settings, display: 'lead' }).bee.leadStandsIn, 'Hexie');
// every value the state offers is one the main process accepts back
for (const [k, v] of Object.entries(st.values)) assert(O.cleanOption(k, v), k);
for (const [k, list] of Object.entries(st.choices)) for (const c of list) assert(O.cleanOption(k, c.value), `${k}=${c.value}`);

// wiring: the window, its preload, the tray item and the ring gadget
const html = fs.readFileSync(path.join(root, 'options', 'options.html'), 'utf8');
assert(html.includes('options.css') && html.includes('options.js') && html.includes('Content-Security-Policy'));
const ui = fs.readFileSync(path.join(root, 'options', 'options.js'), 'utf8');
for (const t of O.TABS) assert(new RegExp(`\\b${t.id}: \\(\\) =>`).test(ui), `panel for ${t.id}`);
for (const a of O.ACTIONS.filter((a) => !/^focus/.test(a))) assert(ui.includes(`'${a}'`), `button for ${a}`);
const main = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
for (const s of ["label: 'Options…'", "ipcMain.handle('options:state'", "ipcMain.on('options:set'", "ipcMain.on('options:action'",
  'function applyOption(', 'pushOptions();', "msg.action === 'options'", 'options-preload.js'])
  assert(main.includes(s), s);
assert(/function refreshMenu\(\) \{[^}]*pushOptions\(\)/.test(main), 'tray changes reach the dialog');
const pre = fs.readFileSync(path.join(root, 'src', 'options-preload.js'), 'utf8');
for (const s of ['options:state', 'options:set', 'options:action', 'onState']) assert(pre.includes(s), s);
const pkg = require('../package.json');
assert(pkg.build.files.includes('options/**/*'), 'the installer ships the dialog');

console.log('options tests passed');
