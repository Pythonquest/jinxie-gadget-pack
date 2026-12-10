// Hiding other apps' pop-up banners: parse, plan, back up, restore. Uses a fake registry.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Banners, parseQuery, planOff, KEY } = require('../src/banners');

const H = 'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings';
const sample = [
  H,
  '    NOC_GLOBAL_SETTING_TOASTS_ENABLED    REG_DWORD    0x1',
  '', `${H}\\MSTeams_8wekyb3d8bbwe!MSTeams`, '    Enabled    REG_DWORD    0x1', '',
  `${H}\\Microsoft.Windows.Explorer`, '    ShowBanner    REG_DWORD    0x0', '',
  `${H}\\Discord`, '    ShowBanner    REG_DWORD    0x1', '    ShowInActionCenter    REG_DWORD    0x1', '',
  `${H}\\Windows.SystemToast.StartupApp`, '    Enabled    REG_DWORD    0x0', '',
  `${H}\\Discord\\Deeper`, '    ShowBanner    REG_DWORD    0x1', '',
].join('\r\n');

const apps = parseQuery(sample);
assert.deepStrictEqual(Object.keys(apps).sort(), ['Discord', 'MSTeams_8wekyb3d8bbwe!MSTeams', 'Microsoft.Windows.Explorer', 'Windows.SystemToast.StartupApp'].sort());
assert.equal(apps.Discord.ShowBanner, 1);
assert.deepStrictEqual(planOff(apps).map((p) => [p.app, p.before]),
  [['MSTeams_8wekyb3d8bbwe!MSTeams', null], ['Discord', 1], ['Windows.SystemToast.StartupApp', null]]);

// fake reg.exe
function fakeReg(state) {
  const calls = [];
  const reg = (args) => {
    calls.push(args);
    const [cmd, key] = args;
    const app = key.startsWith(KEY + '\\') ? key.slice(KEY.length + 1) : null;
    if (cmd === 'export') { fs.writeFileSync(args[2], 'REGEDIT4'); return ''; }
    if (cmd === 'query') {
      return [H, ...Object.entries(state).flatMap(([a, v]) => ['', `${H}\\${a}`, ...Object.entries(v).map(([n, d]) => `    ${n}    REG_DWORD    0x${d.toString(16)}`)])].join('\r\n');
    }
    if (cmd === 'add') { state[app][args[3]] = Number(args[7]); return ''; }
    if (cmd === 'delete') { delete state[app][args[3]]; return ''; }
    throw new Error('unexpected ' + cmd);
  };
  reg.calls = calls;
  return reg;
}

const state = { Discord: { ShowBanner: 1, ShowInActionCenter: 1 }, Teams: { Enabled: 1 }, Explorer: { ShowBanner: 0 }, Off: { Enabled: 0 } };
const original = JSON.parse(JSON.stringify(state));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jinxie-banners-'));
const reg = fakeReg(state);
const b = new Banners(dir, reg);
assert.equal(b.isHidden(), false);
const r = b.hide();
assert.equal(r.changed, 3); assert.equal(r.already, 1);
assert.ok(fs.existsSync(r.regBackup), 'full .reg backup saved');
assert.equal(reg.calls[0][0], 'export', 'backup comes before any change');
assert.ok(b.isHidden());
for (const a of Object.keys(state)) assert.equal(state[a].ShowBanner, 0);
// nothing else touched: notifications stay enabled and in the notification center
assert.equal(state.Discord.ShowInActionCenter, 1); assert.equal(state.Teams.Enabled, 1); assert.equal(state.Off.Enabled, 0);
assert.ok(reg.calls.every((c) => c[0] !== 'add' || c[3] === 'ShowBanner'));
// running it again does not lose the original values
state.NewApp = {};
b.hide();
assert.equal(b.show(), 4);
assert.deepStrictEqual(state, { ...original, NewApp: {} });
assert.equal(b.isHidden(), false);
assert.equal(b.show(), 0, 'restoring twice is harmless');

console.log('banner tests passed');
