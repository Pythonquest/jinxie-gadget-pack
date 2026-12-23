// Story intro: plays by itself once, respects the Voice setting, and its film is complete and packaged.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { storyWanted, storyMuted } = require('../src/story');
const { SPLASH_MODES } = require('../src/splash');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

// once, and only when you open the app yourself
assert.equal(storyWanted({ splash: 'always', storySeen: false }, []), true);
assert.equal(storyWanted({ splash: 'manual' }, []), true, 'settings from before the story intro existed');
assert.equal(storyWanted({ splash: 'always', storySeen: true }, []), false);
assert.equal(storyWanted({ splash: 'always' }, ['--at-login']), false);
assert.equal(storyWanted({ splash: 'always' }, ['--no-splash']), false);
assert.equal(storyWanted({ splash: 'off' }, []), false);

// sound
assert.equal(storyMuted({ speech: 'always', quiet: false, asked: false }), false);
assert.equal(storyMuted({ speech: 'critical', quiet: false, asked: false }), true);
assert.equal(storyMuted({ speech: 'critical', quiet: false, asked: true }), false);
assert.equal(storyMuted({ speech: 'never', quiet: false, asked: true }), true);
assert.equal(storyMuted({ speech: 'always', quiet: true, asked: true }), true);

// the first start shows the story or the splash, never both; the two have different names in the menu
const main = read('src/main.js');
assert(/if \(storyWanted\(settings, process\.argv\)\) await showStory\(false\);\s*else if \(splashWanted\(/.test(main));
assert(main.includes("label: 'Play the story intro'") && main.includes("label: 'Start-up intro'"));
assert(!Object.values(SPLASH_MODES).some((l) => /story/i.test(l)));
assert(read('options/options.js').includes("button('Play the story intro', 'playStory'"));

// the film: an MP4 that can start before it's fully read (index first), with picture and sound
const mp4 = fs.readFileSync(path.join(root, 'intro/story.mp4'));
assert.equal(mp4.toString('latin1', 4, 8), 'ftyp');
const moov = mp4.indexOf('moov'), mdat = mp4.indexOf('mdat');
assert(moov > 0 && moov < mdat, 'index first');
assert(mp4.includes('avc1') && mp4.includes('mp4a'), 'H.264 and AAC');
assert(mp4.length < 40e6, 'keeps the installer a reasonable size');

// the installer takes the player and the film along, but not the tools that made them
const { files } = require('../package.json').build;
assert(files.includes('intro/*'));
assert(!files.includes('intro/**/*'));
for (const f of ['story.html', 'story.css', 'story.js']) assert(fs.existsSync(path.join(root, 'intro', f)), f);

// recorded voices only: every line is in the list with its character's own ElevenLabs voice
assert(!/speechSynthesis/.test(read('intro/story.js')));
const { CAST } = require('../cast/cast');
const rows = read('intro/make/lines.tsv').split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t'));
assert(rows.length >= 20);
for (const [clip, who, voice, text] of rows) { assert.equal(voice, CAST[who].voiceId, clip); assert(text, clip); }
for (const who of Object.keys(CAST)) assert(rows.some((r) => r[1] === who), `${who} speaks`);
console.log('story tests passed');
