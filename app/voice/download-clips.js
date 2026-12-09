// Downloads pre-generated Jinxie voice clips into this folder.
//   node voice/download-clips.js                       -> clips.tsv, skips clips you already have
//   node voice/download-clips.js clips-fix.tsv --force -> re-downloads (replaces) the clips listed
// Links expire a few hours after generation.
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2);
const force = args.includes('--force');
const list = args.find((a) => !a.startsWith('--')) || 'clips.tsv';
const lines = fs.readFileSync(path.resolve(__dirname, list), 'utf8').trim().split(/\r?\n/);
(async () => {
  for (const l of lines) {
    const [name, url] = l.split('\t');
    if (!url || !/^[a-z0-9_]+$/i.test(name)) continue;
    const file = path.join(__dirname, name + '.mp3');
    if (!force && fs.existsSync(file)) continue; // already have it
    const res = await fetch(url);
    if (!res.ok) { console.error('FAILED', name, res.status); continue; }
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    console.log('saved', name + '.mp3');
  }
})();
