// The uninstaller's "delete game progress and the lead's screen position" choice (src/forget.js).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { forgetProgress, forgetProgressFile, forgetStoryFile } = require('../src/forget');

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

// the uninstaller deletes everything saved unless the person ticks the box to keep it; then it also offers this,
// unticked, and passes the flag the app knows
const nsi = fs.readFileSync(path.join(__dirname, '..', 'build', 'pack-shack.nsi'), 'utf8');
assert.ok(/UninstPage custom un\.SettingsPage un\.SettingsLeave/.test(nsi));
assert.ok(/StrCpy \$KeepSettings \$\{BST_UNCHECKED\}\s+StrCpy \$ForgetProgress \$\{BST_UNCHECKED\}/.test(nsi));
const uninstall = nsi.slice(nsi.indexOf('Section "Uninstall"'));
assert.ok(/\$\{If\} \$KeepSettings != \$\{BST_CHECKED\}\s+Call un\.DeleteSettings/.test(uninstall));
// after the last time the uninstaller runs the app, which could write there again
assert.ok(uninstall.indexOf('Call un.DeleteSettings') > uninstall.indexOf('--banners-on'));
assert.ok(nsi.includes('--forget-progress'));
assert.ok(fs.readFileSync(path.join(__dirname, '..', 'src', 'main.js'), 'utf8').includes("'--forget-progress'"));

// a reinstall plays the story intro again and keeps every other setting
const { storyWanted } = require('../src/story');
const kept = { speech: 'critical', lead: 'hexie', splash: 'manual', storySeen: true, games: { solved: { '0001': true } } };
fs.writeFileSync(file, JSON.stringify(kept));
assert.strictEqual(storyWanted(kept, []), false);
assert.strictEqual(forgetStoryFile(file), true);
const fresh = JSON.parse(fs.readFileSync(file, 'utf8'));
assert.strictEqual(storyWanted(fresh, []), true);
assert.deepStrictEqual({ ...fresh, storySeen: true }, kept);
assert.strictEqual(forgetStoryFile(file), false); // never seen: nothing to do
// only the installer asks for it, and only when nothing is installed yet (checked before it writes its own Apps entry)
const install = nsi.slice(nsi.indexOf('Section "Pack Shack"'), nsi.indexOf('Section "Uninstall"'));
assert.ok(/\$\{If\} \$NewInstall == "1"\s+ExecWait '"\$INSTDIR\\\$\{EXE\}" --new-install'\s+\$\{EndIf\}/.test(install));
assert.ok(install.indexOf('ReadRegStr $0 HKCU "${UNINSTKEY}" "UninstallString"') < install.indexOf('WriteRegStr HKCU "${UNINSTKEY}"'));
assert.ok(fs.readFileSync(path.join(__dirname, '..', 'src', 'main.js'), 'utf8').includes("'--new-install'].some"));
console.log('forget tests passed');
