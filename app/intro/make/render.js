// Intro cutscene, step 2: draws every frame and hands them to ffmpeg.
//   npx electron intro/make/render.js <work folder> <out.mp4>                  the whole video, with sound
//   npx electron intro/make/render.js <work folder> <folder> --stills=1,2.5    single frames as PNG, for checking
// <work folder> holds timeline.json and mix.wav from timeline.py. Needs ffmpeg on the PATH.
const { app, BrowserWindow, ipcMain } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(process.argv.findIndex((a) => a.endsWith('render.js')) + 1);
const [work, out] = args.filter((a) => !a.startsWith('--')).map((a) => path.resolve(a));
const stills = (args.find((a) => a.startsWith('--stills=')) || '').slice(9);
const tl = JSON.parse(fs.readFileSync(path.join(work, 'timeline.json'), 'utf8'));
app.setPath('userData', path.join(work, 'electron-profile'));   // never the real app's settings
const RAW = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '640x360', '-r', String(tl.fps), '-i', '-'];

function ffmpeg(a) {
  const p = spawn('ffmpeg', ['-y', '-v', 'error', ...a], { stdio: ['pipe', 'inherit', 'inherit'] });
  return { p, done: new Promise((ok, no) => p.on('close', (c) => (c ? no(new Error('ffmpeg ' + c)) : ok()))) };
}
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 660, height: 400, webPreferences: { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false } });
  ipcMain.on('fail', (e, m) => { console.error(m); app.exit(1); });
  w.webContents.on('console-message', (e) => { if (e.level === 'error') console.error(e.message); });
  await w.loadFile(path.join(__dirname, 'scene.html'));
  const ready = new Promise((ok) => ipcMain.once('ready', ok));
  w.webContents.send('setup', tl);
  await ready;
  const frame = (n) => new Promise((ok) => { ipcMain.once('pixels', (e, k, buf) => ok(Buffer.from(buf))); w.webContents.send('frame', n); });
  if (stills) {
    fs.mkdirSync(out, { recursive: true });
    for (const t of stills.split(',')) {
      const f = ffmpeg([...RAW, '-frames:v', '1', path.join(out, `t${t}.png`)]);
      f.p.stdin.end(await frame(Math.round(t * tl.fps)));
      await f.done;
    }
  } else {
    const f = ffmpeg([...RAW, '-i', path.join(work, 'mix.wav'), '-vf', 'scale=1920:1080:flags=neighbor,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-tune', 'animation',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out]);
    const N = Math.round(tl.total * tl.fps);
    for (let n = 0; n < N; n++) {
      if (!f.p.stdin.write(await frame(n))) await new Promise((ok) => f.p.stdin.once('drain', ok));
      if (n % 300 === 0) console.log(`${n}/${N}`);
    }
    f.p.stdin.end();
    await f.done;
  }
  app.exit(0);
}).catch((e) => { console.error(e); app.exit(1); });
