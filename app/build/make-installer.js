// Wraps dist/win-unpacked (made by electron-builder) into dist/Pack-Shack-Setup-<version>.exe with NSIS.
// Needs NSIS (https://nsis.sourceforge.io) on Windows, or "apt install nsis" on Linux.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const { version } = require(path.join(root, 'package.json'));
const appDir = path.join(root, 'dist', 'win-unpacked');
if (!fs.existsSync(path.join(appDir, 'Pack Shack.exe'))) { console.error('Run "npx electron-builder --win dir --x64" first.'); process.exit(1); }
const sizeKb = (function du(p) {
  const s = fs.statSync(p);
  return s.isDirectory() ? fs.readdirSync(p).reduce((a, f) => a + du(path.join(p, f)), 0) : Math.ceil(s.size / 1024);
})(appDir);
const candidates = ['makensis', 'C:\\Program Files (x86)\\NSIS\\makensis.exe', 'C:\\Program Files\\NSIS\\makensis.exe'];
const makensis = candidates.find((c) => !c.includes('\\') || fs.existsSync(c));
const out = path.join(root, 'dist', `Pack-Shack-Setup-${version}.exe`);
// the app's top-level files, so an update can clear them out of the folder a version called Jinxie used
const fileList = path.join(root, 'dist', 'old-files.nsh');
fs.writeFileSync(fileList, fs.readdirSync(appDir).filter((f) => f !== 'Pack Shack.exe' && fs.statSync(path.join(appDir, f)).isFile())
  .map((f) => `    Delete "$OldInstall\\${f}"\n`).join(''));
const flag = process.platform === 'win32' ? '/' : '-';
execFileSync(makensis, [`${flag}V2`, `${flag}DVERSION=${version}`, `${flag}DAPPDIR=${appDir}`,
  `${flag}DICON=${path.join(root, 'assets', 'jinxie.ico')}`, `${flag}DOUTFILE=${out}`, `${flag}DSIZEKB=${sizeKb}`, `${flag}DFILELIST=${fileList}`, `${flag}DART=${path.join(__dirname, 'art')}`,
  path.join(__dirname, 'pack-shack.nsi')], { stdio: 'inherit' });
console.log('Installer:', out);
