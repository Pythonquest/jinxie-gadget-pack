// The uninstaller's "delete game progress and the lead's screen position" choice (src/forget.js).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { forgetProgress, forgetProgressFile } = require('../src/forget');

const saved = {
  speech: 'critical', lead: 'hexie', x: 1200, y: 300, splash: 'off',
  games: { music: false, voices: true, sfx: true, volume: 0.4, solved: { '0001': true, '0003': true }, hackLevel: 7, hackBest: { 3: 12 }, eyejacks: 9, eyejackSeen: true },
};
const out = forgetProgress(saved);
// position and progress go
assert.ok(!('x' in out) && !('y' in out));
assert.deepStrictEqual(out.games, { music: false, voices: true, sfx: true, volume: 0.4 });
// everything else stays, and the input isn't changed
assert.strictEqual(out.speech, 'critical');
assert.strictEqual(out.lead, 'hexie');
assert.strictEqual(out.splash, 'off');
assert.strictEqual(saved.x, 1200);
assert.strictEqual(saved.games.hackLevel, 7);
// no games section at all
assert.deepStrictEqual(forgetProgress({ speech: 'always', x: null, y: null }), { speech: 'always' });

// the file version
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jinxie-forget-'));
const file = path.join(dir, 'jinxie-settings.json');
assert.strictEqual(forgetProgressFile(file), false); // no settings yet: nothing to do, no file made
assert.ok(!fs.existsSync(file));
fs.writeFileSync(file, JSON.stringify(saved));
assert.strictEqual(forgetProgressFile(file), true);
assert.deepStrictEqual(JSON.parse(fs.readFileSync(file, 'utf8')), out);
assert.strictEqual(forgetProgressFile(file), false); // already clean
fs.writeFileSync(file, '{ broken');
assert.strictEqual(forgetProgressFile(file), false); // unreadable file is left alone
assert.strictEqual(fs.readFileSync(file, 'utf8'), '{ broken');

// a fresh start after clearing: the app's defaults fill progress back in (see loadSettings in main.js)
const defaults = { music: true, voices: true, sfx: true, volume: 0.8, solved: {}, hackLevel: 1, hackBest: {}, eyejacks: 0, eyejackSeen: false };
assert.deepStrictEqual({ ...defaults, ...out.games }, { ...defaults, music: false, volume: 0.4 });

// the uninstaller offers it, unticked, and passes the flag the app knows
const nsi = fs.readFileSync(path.join(__dirname, '..', 'build', 'pack-shack.nsi'), 'utf8');
assert.ok(/UninstPage custom un\.ForgetPage un\.ForgetLeave/.test(nsi));
assert.ok(/StrCpy \$ForgetProgress \$\{BST_UNCHECKED\}/.test(nsi));
assert.ok(nsi.includes('--forget-progress'));
assert.ok(fs.readFileSync(path.join(__dirname, '..', 'src', 'main.js'), 'utf8').includes("'--forget-progress'"));
console.log('forget tests passed');
