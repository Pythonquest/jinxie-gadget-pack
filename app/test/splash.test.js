// Start-up splash: when it shows, and that its files are all there and packaged.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { SPLASH_MODES, splashWanted } = require('../src/splash');
const root = path.join(__dirname, '..');

assert.deepStrictEqual(Object.keys(SPLASH_MODES), ['always', 'manual', 'off']);
assert.equal(splashWanted('always', []), true);
assert.equal(splashWanted('always', ['--at-login']), true);
assert.equal(splashWanted('manual', []), true);
assert.equal(splashWanted('manual', ['--at-login']), false);
assert.equal(splashWanted('off', []), false);
assert.equal(splashWanted('always', ['--no-splash']), false);

// files the splash plays and shows
for (const f of ['splash/splash.html', 'splash/splash.js', 'splash/splash.css', 'splash/splash-art.jpg', 'splash/intro.mp3', 'voice/splash_jinxie.mp3']) {
  assert(fs.existsSync(path.join(root, f)), `missing ${f}`);
}
// and the installer takes them along
const files = require('../package.json').build.files;
assert(files.includes('splash/**/*'));
assert(files.includes('voice/*.mp3'));
// recorded voice only: the splash never reads text out loud
const js = fs.readFileSync(path.join(root, 'splash/splash.js'), 'utf8');
assert(!/speechSynthesis/.test(js));
console.log('splash tests passed');
