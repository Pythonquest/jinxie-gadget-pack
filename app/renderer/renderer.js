// Jinxie renderer: three.js scene, procedural + clip animation, effects, speech.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const api = window.jinxie || { onReact() {}, hover() {}, drag() {}, dragEnd() {} };

// ---------- scene ----------
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
camera.position.set(0, 1.5, 6.5); // framed low so the speech bubble sits above his ears
camera.lookAt(0, 1.4, 0);

scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x2a1030, 1.1));
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(2, 3, 4);
scene.add(key);
const rim = new THREE.DirectionalLight(0xff4fd8, 1.4);
rim.position.set(-3, 2, -2);
scene.add(rim);
const fill = new THREE.PointLight(0x3cf0ff, 0.8, 6);
fill.position.set(1.5, 0.8, 2);
scene.add(fill);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- Jinxie ----------
const root = new THREE.Group();        // procedural motion is applied here
scene.add(root);
let rig = {};                           // named parts: head, armR, armL, earL, earR, core, eyes[]
let mixer = null;
let clips = {};
let currentAction = null;
let pickMeshes = [];

const PALETTE = {
  fur: 0x3a3a44, mask: 0xf2f2f2, hair: 0xff9ccf, hairTip: 0xff4fa8,
  jacket: 0x121218, trim: 0xff2fd0, cyan: 0x3cf0ff, core: 0xff2d55,
  eye: 0xff3fd2, metal: 0x8a8f9c, goggles: 0x0c0c10,
};

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...opts });
}
function glow(color, intensity = 2) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.3 });
}

// Placeholder built from primitives with comic (not chibi) proportions, about 6.5 heads tall.
function buildPlaceholder() {
  const g = new THREE.Group();
  const add = (geo, m, pos, parent = g, rot) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(...pos);
    if (rot) mesh.rotation.set(...rot);
    parent.add(mesh);
    return mesh;
  };

  // legs
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.075, 0.62, 6, 12), mat(PALETTE.jacket), [s * 0.1, 0.42, 0]);
    add(new THREE.TorusGeometry(0.078, 0.012, 6, 20), glow(PALETTE.trim, 1.5), [s * 0.1, 0.5, 0], g, [Math.PI / 2, 0, 0]);
    add(new THREE.TorusGeometry(0.078, 0.012, 6, 20), glow(PALETTE.trim, 1.5), [s * 0.1, 0.32, 0], g, [Math.PI / 2, 0, 0]);
    add(new THREE.BoxGeometry(0.13, 0.07, 0.22), mat(0x1b1b22), [s * 0.1, 0.04, 0.04]);
  }
  // hips + torso
  add(new THREE.CapsuleGeometry(0.15, 0.12, 6, 16), mat(PALETTE.jacket), [0, 0.86, 0]);
  const torso = add(new THREE.CapsuleGeometry(0.17, 0.36, 8, 16), mat(PALETTE.fur), [0, 1.17, 0]);
  torso.scale.set(1, 1, 0.75);
  // chest panel: white plate, cyan bars, glowing core
  add(new THREE.BoxGeometry(0.17, 0.4, 0.02), mat(PALETTE.mask), [0, 1.17, 0.125]);
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.15, 0.035, 0.025), glow(PALETTE.cyan, 2), [0, 1.1 - i * 0.07, 0.13]);
  const core = add(new THREE.SphereGeometry(0.045, 20, 16), glow(PALETTE.core, 3), [0, 1.27, 0.135]);
  core.name = 'Core';
  // open jacket with neon trim
  for (const s of [-1, 1]) {
    const lapel = add(new THREE.BoxGeometry(0.12, 0.5, 0.05), mat(PALETTE.jacket), [s * 0.15, 1.17, 0.1], g, [0, 0, s * 0.05]);
    add(new THREE.BoxGeometry(0.012, 0.48, 0.055), glow(PALETTE.trim, 2), [-s * 0.055, 0, 0.005], lapel);
  }
  add(new THREE.CapsuleGeometry(0.2, 0.08, 6, 16), mat(PALETTE.jacket), [0, 1.42, -0.01]).scale.set(1.05, 0.6, 0.75);
  // neck + collar
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 12), mat(PALETTE.fur), [0, 1.53, 0]);
  add(new THREE.TorusGeometry(0.06, 0.012, 8, 20), mat(0x050505, { metalness: 0.6 }), [0, 1.52, 0], g, [Math.PI / 2, 0, 0]);

  // arms (pivot at shoulder)
  const makeArm = (s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.24, 1.42, 0);
    g.add(pivot);
    add(new THREE.CapsuleGeometry(0.055, 0.28, 6, 12), mat(PALETTE.jacket), [0, -0.18, 0], pivot);
    add(new THREE.TorusGeometry(0.058, 0.01, 6, 16), glow(PALETTE.cyan, 1.5), [0, -0.2, 0], pivot, [Math.PI / 2, 0, 0]);
    const fore = new THREE.Group();
    fore.position.set(0, -0.36, 0);
    pivot.add(fore);
    // right forearm is robotic, like the comics
    const foreMat = s > 0 ? mat(PALETTE.metal, { metalness: 0.8, roughness: 0.3 }) : mat(PALETTE.jacket);
    add(new THREE.CapsuleGeometry(0.045, 0.24, 6, 12), foreMat, [0, -0.14, 0], fore);
    add(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 14), mat(0x111111, { metalness: 0.5 }), [0, -0.05, 0], fore); // studded band
    add(new THREE.SphereGeometry(0.055, 12, 10), s > 0 ? foreMat : mat(PALETTE.fur), [0, -0.32, 0.01], fore).scale.set(0.9, 1.1, 0.6);
    pivot.rotation.z = s * 0.12;
    return { pivot, fore };
  };
  const armR = makeArm(1), armL = makeArm(-1);

  // head
  const head = new THREE.Group();
  head.position.set(0, 1.74, 0);
  g.add(head);
  add(new THREE.SphereGeometry(0.17, 28, 22), mat(PALETTE.fur), [0, 0, 0], head).scale.set(1, 1.05, 0.95);
  const muzzle = add(new THREE.SphereGeometry(0.12, 24, 18), mat(PALETTE.mask), [0, -0.05, 0.09], head);
  muzzle.scale.set(1.05, 0.85, 0.75);
  add(new THREE.SphereGeometry(0.018, 10, 8), mat(0x0a0a0a), [0, -0.02, 0.18], head); // nose
  const mouth = add(new THREE.BoxGeometry(0.06, 0.012, 0.01), mat(0x200010), [0, -0.085, 0.165], head);
  mouth.name = 'Mouth';
  const eyes = [];
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.042, 16, 12), mat(0x141414), [s * 0.065, 0.025, 0.135], head).scale.set(1, 1.1, 0.5);
    const iris = add(new THREE.SphereGeometry(0.03, 16, 12), glow(PALETTE.eye, 2.2), [s * 0.065, 0.025, 0.152], head);
    iris.scale.set(1, 1.15, 0.45);
    add(new THREE.SphereGeometry(0.009, 8, 6), glow(0xffffff, 3), [s * 0.058, 0.038, 0.165], head);
    eyes.push(iris);
  }
  // tall pointed ears
  const ears = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.08, 0.13, -0.02);
    pivot.rotation.z = -s * 0.22;
    head.add(pivot);
    const ear = add(new THREE.ConeGeometry(0.06, 0.42, 4, 1), mat(0x24242b), [0, 0.21, 0], pivot);
    ear.scale.set(1, 1, 0.45);
    add(new THREE.ConeGeometry(0.035, 0.3, 4, 1), mat(0x4a4a55), [0, 0.18, 0.018], pivot).scale.set(1, 1, 0.3);
    ears.push(pivot);
  }
  // goggles on the forehead
  const gog = add(new THREE.BoxGeometry(0.3, 0.07, 0.09), mat(PALETTE.goggles, { metalness: 0.6 }), [0, 0.12, 0.08], head);
  gog.rotation.x = -0.35;
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 16), glow(PALETTE.trim, 1.2), [s * 0.07, 0.13, 0.13], head, [Math.PI / 2 - 0.35, 0, 0]);
  // spiky pink hair with a side fringe
  const hairM = mat(PALETTE.hair, { roughness: 0.7 }), tipM = mat(PALETTE.hairTip, { roughness: 0.7 });
  const spikes = [
    [0, 0.12, 0.05, -0.6, 0, 0], [-0.08, 0.1, 0.08, -0.9, 0, 0.5], [0.08, 0.1, 0.08, -0.9, 0, -0.5],
    [-0.12, 0.03, 0.1, -1.4, 0, 0.9], [0.13, 0.02, 0.1, -1.5, 0, -1.0], [-0.04, 0.06, 0.15, -2.2, 0, 0.3],
    [0.05, 0.04, 0.16, -2.4, 0, -0.2], [0, 0.14, -0.06, 0.4, 0, 0], [-0.15, -0.03, 0, -1.6, 0, 1.4],
    [0.15, -0.03, 0, -1.6, 0, -1.4], [-0.1, 0.12, -0.04, 0.2, 0, 0.6], [0.1, 0.12, -0.04, 0.2, 0, -0.6],
  ];
  spikes.forEach(([x, y, z, rx, ry, rz], i) => {
    add(new THREE.ConeGeometry(0.05, 0.17, 5), i % 3 === 0 ? tipM : hairM, [x, y, z], head, [rx, ry, rz]);
  });
  add(new THREE.SphereGeometry(0.175, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45), hairM, [0, 0.02, 0], head);

  g.traverse((o) => { if (o.isMesh) pickMeshes.push(o); });
  rig = { head, armR: armR.pivot, armL: armL.pivot, foreR: armR.fore, earL: ears[0], earR: ears[1], core, eyes, mouth };
  return g;
}

function adoptGltf(gltf) {
  const model = gltf.scene;
  model.traverse((o) => { if (o.isMesh) pickMeshes.push(o); });
  const find = (...names) => {
    // GLTFLoader strips dots from node names ("Eye.L" becomes "EyeL")
    for (const n of names) { const o = model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n)); if (o) return o; }
    return null;
  };
  rig = {
    head: find('Head', 'head'),
    armR: find('UpperArm.R', 'Arm.R'), armL: find('UpperArm.L', 'Arm.L'),
    foreR: find('ForeArm.R'),
    earL: find('Ear.L'), earR: find('Ear.R'),
    core: find('Core'), mouth: find('Mouth'),
    eyes: ['Eye.L', 'Eye.R'].map((n) => find(n)).filter(Boolean),
    morphMesh: null,
  };
  model.traverse((o) => { if (o.isMesh && o.morphTargetDictionary && 'MouthOpen' in o.morphTargetDictionary) rig.morphMesh = o; });
  if (gltf.animations?.length) {
    mixer = new THREE.AnimationMixer(model);
    for (const c of gltf.animations) clips[c.name.toLowerCase()] = c;
    playClip('idle');
  }
  return model;
}

function playClip(name, once = false) {
  if (!mixer) return false;
  const clip = clips[name];
  if (!clip) return false;
  const action = mixer.clipAction(clip);
  action.reset();
  action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
  action.clampWhenFinished = once;
  if (currentAction && currentAction !== action) currentAction.crossFadeTo(action, 0.3, false);
  action.play();
  currentAction = action;
  if (once) {
    const back = (e) => { if (e.action === action) { mixer.removeEventListener('finished', back); playClip('idle'); } };
    mixer.addEventListener('finished', back);
  }
  return true;
}

new GLTFLoader().load(
  '../models/jinxie.glb',
  (gltf) => root.add(adoptGltf(gltf)),
  undefined,
  (err) => { console.warn('jinxie.glb not loaded, using the placeholder:', err?.message || err); root.add(buildPlaceholder()); },
);

// ---------- effects ----------
// sparkles
const SPARKS = 160;
const sparkGeo = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARKS * 3);
const sparkCol = new Float32Array(SPARKS * 3);
const sparkVel = new Float32Array(SPARKS * 3);
const sparkLife = new Float32Array(SPARKS);
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
const sparkTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
  size: 0.07, map: sparkTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
}));
scene.add(sparks);
const COLORS = {
  happy: [new THREE.Color(0xff4fd8), new THREE.Color(0x3cf0ff), new THREE.Color(0xffe94a)],
  alert: [new THREE.Color(0x3cf0ff), new THREE.Color(0xffffff)],
  error: [new THREE.Color(0xff3b3b), new THREE.Color(0xff9a3b)],
  sleepy: [new THREE.Color(0x9a8cff)],
};
function burst(mood, n = 60) {
  const cols = COLORS[mood] || COLORS.happy;
  let made = 0;
  for (let i = 0; i < SPARKS && made < n; i++) {
    if (sparkLife[i] > 0) continue;
    const a = Math.random() * Math.PI * 2, u = Math.random() * 0.6 + 0.4;
    sparkPos.set([Math.cos(a) * 0.25, 1.2 + Math.random() * 0.6, Math.sin(a) * 0.25], i * 3);
    sparkVel.set([Math.cos(a) * u, 0.6 + Math.random() * 1.2, Math.sin(a) * u * 0.5], i * 3);
    const c = cols[i % cols.length];
    sparkCol.set([c.r, c.g, c.b], i * 3);
    sparkLife[i] = 1;
    made++;
  }
}
function updateSparks(dt) {
  for (let i = 0; i < SPARKS; i++) {
    if (sparkLife[i] <= 0) { sparkPos[i * 3 + 1] = -99; continue; }
    sparkLife[i] -= dt * 0.8;
    sparkVel[i * 3 + 1] -= dt * 1.2;
    for (let k = 0; k < 3; k++) sparkPos[i * 3 + k] += sparkVel[i * 3 + k] * dt;
    const f = Math.max(sparkLife[i], 0);
    sparkCol[i * 3] *= 0.995; sparkCol[i * 3 + 1] *= 0.995; sparkCol[i * 3 + 2] *= 0.995;
    if (f === 0) sparkPos[i * 3 + 1] = -99;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkGeo.attributes.color.needsUpdate = true;
}

// ghost AI sidekick orb (from the comics), appears on questions and errors
const ghost = new THREE.Group();
const ghostBody = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 18),
  new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2e8ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.85 }));
ghostBody.scale.set(1, 1.15, 0.9);
ghost.add(ghostBody);
for (const s of [-1, 1]) {
  const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), glow(0xff1030, 3));
  e.position.set(s * 0.05, 0.03, 0.12);
  ghost.add(e);
}
const ghostAura = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: 0xff9cf0, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
ghostAura.scale.set(0.7, 0.7, 1);
ghost.add(ghostAura);
ghost.visible = false;
scene.add(ghost);
let ghostTimer = 0;

// ---------- speech ----------
const bubble = document.getElementById('bubble');
const lineEl = document.getElementById('line');
const subEl = document.getElementById('sub');
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
const analyser = audioCtx.createAnalyser();
analyser.fftSize = 512;
analyser.connect(audioCtx.destination);
const ampBuf = new Uint8Array(analyser.fftSize);
let talking = false;

function speak(clip, muted) {
  return new Promise((resolve) => {
    if (muted || !clip) return resolve(0);
    const audio = new Audio(`../voice/${clip}.mp3`);
    let done = false;
    const finish = () => { if (!done) { done = true; talking = false; resolve(); } };
    audio.addEventListener('error', finish);
    audio.addEventListener('ended', finish);
    audio.addEventListener('canplaythrough', () => {
      try { audioCtx.createMediaElementSource(audio).connect(analyser); } catch {}
      audioCtx.resume();
      talking = true;
      audio.play().catch(finish);
    }, { once: true });
    setTimeout(finish, 15000);
  });
}
function mouthAmp() {
  if (!talking) return 0;
  analyser.getByteTimeDomainData(ampBuf);
  let s = 0;
  for (let i = 0; i < ampBuf.length; i++) { const v = (ampBuf[i] - 128) / 128; s += v * v; }
  return Math.min(1, Math.sqrt(s / ampBuf.length) * 6);
}

// ---------- reactions ----------
let mood = 'happy';
let anim = 'idle';
let animT = 0;
let glitch = 0;
const queue = [];
let busy = false;

api.onReact((r) => { queue.push(r); if (!busy) next(); });

async function next() {
  const r = queue.shift();
  if (!r) { busy = false; return; }
  busy = true;
  mood = r.mood; anim = r.anim; animT = 0;
  playClip(r.anim, r.anim !== 'sleepy');
  burst(r.mood, r.mood === 'sleepy' ? 15 : 70);
  if (r.mood === 'error') glitch = 1.2;
  if (r.mood === 'alert' || r.mood === 'error') { ghost.visible = true; ghostTimer = 8; }
  bubble.className = r.mood === 'error' ? 'error' : r.mood === 'alert' ? 'alert' : '';
  lineEl.textContent = r.line;
  subEl.textContent = r.bubble || '';
  const start = performance.now();
  await speak(r.clip, r.muted);
  const minShow = 3500 + (r.line.length + (r.bubble || '').length) * 35;
  const left = minShow - (performance.now() - start);
  if (left > 0) await new Promise((ok) => setTimeout(ok, left));
  bubble.className = 'hidden';
  if (r.anim !== 'sleepy') { anim = 'idle'; mood = 'happy'; }
  setTimeout(next, 400);
}

// ---------- interaction: hover, drag, click ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let over = false, dragging = false, moved = 0, lastX = 0, lastY = 0;
function hitTest(e) {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(pickMeshes, false).length > 0;
}
window.addEventListener('mousemove', (e) => {
  if (dragging) {
    api.drag(e.screenX - lastX, e.screenY - lastY);
    moved += Math.abs(e.screenX - lastX) + Math.abs(e.screenY - lastY);
    lastX = e.screenX; lastY = e.screenY;
    return;
  }
  const hit = hitTest(e);
  if (hit !== over) { over = hit; api.hover(over); document.body.style.cursor = over ? 'grab' : 'default'; }
});
window.addEventListener('mousedown', (e) => {
  if (!over) return;
  dragging = true; moved = 0; lastX = e.screenX; lastY = e.screenY;
  document.body.style.cursor = 'grabbing';
});
window.addEventListener('mouseup', () => {
  if (!dragging) return;
  dragging = false;
  document.body.style.cursor = over ? 'grab' : 'default';
  api.dragEnd();
  if (moved < 4) { // a click, not a drag: giggle hop
    anim = 'celebrate'; animT = 0; playClip('celebrate', true); burst('happy', 30);
    bubble.className = 'hidden';
  }
});

// ---------- animation loop ----------
const clock = new THREE.Clock();
function lerp(a, b, t) { return a + (b - a) * t; }
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  animT += dt;
  if (mixer) mixer.update(dt);

  // base float, always on: Jinxie hovers above the taskbar
  const bobSpeed = anim === 'sleepy' ? 0.8 : 1.8;
  root.position.y = 0.05 + Math.sin(t * bobSpeed) * 0.04;
  root.rotation.y = Math.sin(t * 0.5) * 0.18;
  root.rotation.z = 0;
  root.position.x = 0;

  const procedural = !mixer || !clips[anim];
  const R = rig;
  if (procedural && R.head) {
    let armR = -0.12, armRx = 0, foreR = 0, armL = 0.12, headX = 0, headZ = Math.sin(t * 0.9) * 0.04, ears = Math.sin(t * 2.2) * 0.05;
    if (anim === 'wave') {
      armR = lerp(-0.12, 2.6, Math.min(animT * 4, 1));
      foreR = Math.sin(t * 10) * 0.5;
      headZ = 0.15;
      ears = 0.15;
    } else if (anim === 'celebrate') {
      const k = Math.min(animT * 3, 1);
      armR = lerp(-0.12, 2.8, k); armL = lerp(0.12, -2.8, k);
      root.position.y += Math.abs(Math.sin(animT * 7)) * 0.18 * Math.max(0, 1 - animT / 2.5);
      root.rotation.y += animT < 0.9 ? animT * Math.PI * 2.2 : 0;
      ears = Math.sin(t * 14) * 0.2;
      if (animT > 2.6) anim = 'idle';
    } else if (anim === 'alarmed') {
      root.position.x = Math.sin(t * 50) * 0.02 * Math.max(0, 1 - animT / 1.5);
      armR = 0.9; armL = -0.9; armRx = -0.8;
      ears = -0.35;
      headX = 0.12;
    } else if (anim === 'sleepy') {
      headX = 0.25; headZ = 0.2 + Math.sin(t * 0.8) * 0.05; ears = -0.45;
    }
    R.armR.rotation.z = lerp(R.armR.rotation.z, armR, 0.15);
    R.armR.rotation.x = lerp(R.armR.rotation.x, armRx, 0.15);
    R.armL.rotation.z = lerp(R.armL.rotation.z, armL, 0.15);
    R.armL.rotation.x = lerp(R.armL.rotation.x, armRx, 0.15);
    if (R.foreR) R.foreR.rotation.z = lerp(R.foreR.rotation.z, foreR, 0.2);
    R.head.rotation.x = lerp(R.head.rotation.x, headX, 0.1);
    R.head.rotation.z = lerp(R.head.rotation.z, headZ, 0.1);
    if (R.earL) R.earL.rotation.x = lerp(R.earL.rotation.x, ears, 0.2);
    if (R.earR) R.earR.rotation.x = lerp(R.earR.rotation.x, ears, 0.2);
  }

  // talking: mouth + little head nods
  const amp = mouthAmp();
  if (R.mouth) R.mouth.scale.y = 1 + amp * 5;
  if (R.morphMesh) R.morphMesh.morphTargetInfluences[R.morphMesh.morphTargetDictionary.MouthOpen] = amp;
  if (R.head && talking) R.head.rotation.x += Math.sin(t * 12) * 0.02 * amp;

  // glowing chest core and eyes pulse; colour follows mood
  const pulse = 1.8 + Math.sin(t * (mood === 'error' ? 14 : 3)) * 0.9;
  if (R.core?.material) {
    R.core.material.emissiveIntensity = pulse * 1.4;
    R.core.material.emissive.setHex(mood === 'error' ? 0xff1010 : mood === 'alert' ? 0x3cf0ff : 0xff2d55);
  }
  for (const e of R.eyes || []) if (e.material) {
    e.material.emissiveIntensity = anim === 'sleepy' ? 0.4 : 1.6 + Math.sin(t * 3) * 0.4;
    // blink
    e.scale.y = (Math.sin(t * 0.7) > 0.995 || anim === 'sleepy') ? 0.15 : 1.15;
  }

  // ghost orbit
  if (ghost.visible) {
    ghostTimer -= dt;
    ghost.position.set(Math.cos(t * 1.3) * 0.55, 1.65 + Math.sin(t * 2.1) * 0.08, Math.sin(t * 1.3) * 0.3);
    ghostBody.material.opacity = Math.min(0.85, ghostTimer / 1.5);
    if (ghostTimer <= 0) ghost.visible = false;
  }

  // glitch on errors
  if (glitch > 0) {
    glitch -= dt;
    const j = Math.random() < 0.5 ? (Math.random() - 0.5) * 10 : 0;
    canvas.style.transform = `translateX(${j}px)`;
    canvas.style.filter = Math.random() < 0.3 ? `hue-rotate(${Math.random() * 180}deg) saturate(2)` : 'none';
  } else if (canvas.style.filter !== 'none') {
    canvas.style.transform = ''; canvas.style.filter = 'none';
  }

  updateSparks(dt);
  if (anim === 'sleepy' && Math.random() < dt * 0.8) burst('sleepy', 2);
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

// Expose for quick testing in the dev console: jinxieTest({mood:'happy',anim:'celebrate',line:'Hi'})
window.jinxieTest = (r) => { queue.push({ mood: 'happy', anim: 'wave', line: 'Hiya!', ...r }); if (!busy) next(); };
