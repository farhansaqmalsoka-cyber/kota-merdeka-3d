// ============================================================================
// KOTA MERDEKA 3D - COMPLETE ALL-IN-ONE ENGINE (VEHICLE COLLISION + COPS + 10 MISSIONS)
// ============================================================================

// === 1. PROCEDURAL AUDIO ENGINE ===
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let bgmTimer = null, engineOsc = null, engineGain = null, rainNode = null, rainGain = null;

function ensureAudio() {
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playTone(freq, type, duration, vol = 0.08, slideTo = null) {
  ensureAudio();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(); osc.stop(audioCtx.currentTime + duration);
}

function playNoise(duration, vol = 0.08, filterType = 'bandpass', freq = 1200) {
  ensureAudio();
  const len = Math.floor(audioCtx.sampleRate * duration);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = audioCtx.createBufferSource(); src.buffer = buf;
  const flt = audioCtx.createBiquadFilter(); flt.type = filterType; flt.frequency.value = freq;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(vol, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  src.connect(flt); flt.connect(g); g.connect(audioCtx.destination);
  src.start();
}

function playKick() { playTone(135, 'sine', 0.16, 0.13, 38); }
function playHiHat() { playNoise(0.04, 0.03, 'highpass', 7000); }
function playThunder() { playNoise(1.6, 0.22, 'lowpass', 180); }
function playTurboBlowOff() { playNoise(0.26, 0.07, 'bandpass', 3200); }
function playBackfirePop() { playNoise(0.12, 0.16, 'lowpass', 650); }
function playTeloletHorn() {
  [523, 659, 587, 659, 784, 659].forEach((f, idx) => {
    setTimeout(() => playTone(f, 'sawtooth', 0.14, 0.09), idx * 140);
  });
}

function updateRainAudio(isRaining) {
  ensureAudio();
  if (!rainNode) {
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    rainNode = audioCtx.createBufferSource();
    rainNode.buffer = buf; rainNode.loop = true;
    const flt = audioCtx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 950;
    rainGain = audioCtx.createGain(); rainGain.gain.value = 0.0001;
    rainNode.connect(flt); flt.connect(rainGain); rainGain.connect(audioCtx.destination);
    rainNode.start();
  }
  rainGain.gain.setTargetAtTime(isRaining ? 0.045 : 0.0001, audioCtx.currentTime, 0.4);
}

function startRadioStation(idx) {
  if (bgmTimer) clearInterval(bgmTimer);
  const names = ['VICE SYNTHWAVE FM', 'LOS SANTOS CHILL', 'MERDEKA NIGHT DRIVE', 'BERITA KOTA LIVE', 'RADIO OFF'];
  const label = names[idx % names.length];
  const rBox = document.getElementById('radio-box');
  if (rBox) rBox.textContent = `RADIO [R]: ${label}`;
  if (label === 'RADIO OFF') return;

  const patterns = [
    [110, 110, 130.8, 146.8, 164.8, 146.8, 130.8, 98],
    [82.4, 82.4, 110, 98, 123.5, 110, 98, 73.4],
    [130.8, 164.8, 196, 164.8, 146.8, 174.6, 220, 196],
    [98, 110, 98, 130.8, 98, 110, 146.8, 130.8]
  ];
  const bass = patterns[idx % patterns.length];
  let step = 0;
  bgmTimer = setInterval(() => {
    if (state.dead || state.paused || state.menuOpen || state.mapOpen || state.photoMode) return;
    if (step % 2 === 0) playKick(); else playHiHat();
    playTone(bass[step % bass.length], idx === 0 ? 'sawtooth' : 'triangle', 0.22, 0.028);
    if (step % 4 === 0) playTone(bass[step % bass.length] * 2, 'sine', 0.34, 0.018);
    step++;
  }, 240);
}

function updateEngineSound(vehicle) {
  if (!vehicle || state.dead || state.paused || state.photoMode || state.menuOpen) {
    if (engineGain) engineGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
    return;
  }
  ensureAudio();
  if (!engineOsc) {
    engineOsc = audioCtx.createOscillator();
    engineGain = audioCtx.createGain();
    engineGain.gain.value = 0.001;
    engineOsc.connect(engineGain); engineGain.connect(audioCtx.destination);
    engineOsc.start();
  }
  const ud = vehicle.userData;
  if (ud.type === 'heli' || ud.type === 'plane') {
    engineOsc.type = 'triangle';
    engineOsc.frequency.setTargetAtTime(44 + Math.sin(Date.now() * 0.05) * 16, audioCtx.currentTime, 0.04);
    engineGain.gain.setTargetAtTime(0.055, audioCtx.currentTime, 0.05);
  } else if (ud.type === 'boat') {
    engineOsc.type = 'sawtooth';
    const spd = Math.min(1.5, Math.abs(ud.speed));
    engineOsc.frequency.setTargetAtTime(42 + spd * 65, audioCtx.currentTime, 0.05);
    engineGain.gain.setTargetAtTime(0.03 + spd * 0.04, audioCtx.currentTime, 0.05);
  } else {
    engineOsc.type = ud.type === 'bike' ? 'square' : 'sawtooth';
    const spd = Math.min(1.6, Math.abs(ud.speed));
    engineOsc.frequency.setTargetAtTime((ud.type === 'bike' ? 68 : ud.type === 'truck' || ud.type === 'tow' ? 36 : 48) + spd * 105, audioCtx.currentTime, 0.05);
    engineGain.gain.setTargetAtTime(0.024 + spd * 0.036, audioCtx.currentTime, 0.05);
  }
}

// === 2. RENDERER, SCENE, SKY SHADER, CLOUDS & DYNAMIC WEATHER ===
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1e293b, 0.0018);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1150);

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {
    topColor: { value: new THREE.Color(0x0369a1) },
    bottomColor: { value: new THREE.Color(0xfb923c) },
    offset: { value: 25 },
    exponent: { value: 0.55 }
  },
  vertexShader: `varying vec3 vWorldPosition; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPosition = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `uniform vec3 topColor; uniform vec3 bottomColor; uniform float offset; uniform float exponent; varying vec3 vWorldPosition; void main() { float h = normalize(vWorldPosition + offset).y; gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0); }`
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat));

const celestialOrb = new THREE.Mesh(new THREE.SphereGeometry(18, 20, 20), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
celestialOrb.position.set(180, 240, -300);
scene.add(celestialOrb);

const clouds = [];
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9, transparent: true, opacity: 0.85 });
for (let i = 0; i < 28; i++) {
  const cg = new THREE.Group();
  for (let p = 0; p < 4; p++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(4.5 + Math.random() * 4.5, 10, 10), cloudMat);
    puff.position.set((p - 1.5) * 4.8, Math.random() * 1.6, (Math.random() - 0.5) * 3.2);
    puff.scale.set(1.5, 0.65, 1.1);
    cg.add(puff);
  }
  cg.position.set((Math.random() - 0.5) * 750, 105 + Math.random() * 40, (Math.random() - 0.5) * 750);
  scene.add(cg); clouds.push(cg);
}

const rainCount = 1200;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(rainCount * 3);
for (let i = 0; i < rainCount * 3; i += 3) {
  rainPos[i] = (Math.random() - 0.5) * 140;
  rainPos[i + 1] = Math.random() * 55;
  rainPos[i + 2] = (Math.random() - 0.5) * 140;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainPoints = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.25, transparent: true, opacity: 0.65 }));
rainPoints.visible = false;
scene.add(rainPoints);

// === 3. LIGHTING ===
const hemiLight = new THREE.HemisphereLight(0xfef3c7, 0x334155, 1.15);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffedd5, 1.85);
sunLight.position.set(150, 200, 110);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
const d = 180;
Object.assign(sunLight.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 10, far: 520 });
scene.add(sunLight);

const cityFollowLight = new THREE.PointLight(0x93c5fd, 1.6, 150);
scene.add(cityFollowLight);

// === 4. ALL BIOMES ===
function createAsphaltTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181b22'; ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 24000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }
  ctx.fillStyle = '#64748b'; ctx.fillRect(150, 150, 724, 724);
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 8; ctx.strokeRect(150, 150, 724, 724);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(506, 0, 4, 140); ctx.fillRect(514, 0, 4, 140);
  ctx.fillRect(506, 884, 4, 140); ctx.fillRect(514, 884, 4, 140);
  ctx.fillRect(0, 506, 140, 4); ctx.fillRect(0, 514, 140, 4);
  ctx.fillRect(884, 506, 140, 4); ctx.fillRect(884, 514, 140, 4);

  ctx.fillStyle = '#f1f5f9';
  for (let i = 18; i < 135; i += 24) {
    ctx.fillRect(i, 122, 13, 26); ctx.fillRect(885 + (i - 18), 122, 13, 26);
    ctx.fillRect(122, i, 26, 13); ctx.fillRect(122, 885 + (i - 18), 26, 13);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(14, 14);
  return tex;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(770, 770),
  new THREE.MeshStandardMaterial({ map: createAsphaltTexture(), roughness: 0.85 })
);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
scene.add(ground);

// River & Suspension Bridges
const riverMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 820),
  new THREE.MeshPhysicalMaterial({ color: 0x0369a1, roughness: 0.12, metalness: 0.65, clearcoat: 1 })
);
riverMesh.rotation.x = -Math.PI / 2; riverMesh.position.set(165, 0.03, 0);
scene.add(riverMesh);

[0, -165, 165].forEach(bz => {
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(28, 0.6, 14), new THREE.MeshStandardMaterial({ color: 0x475569 }));
  bridge.position.set(165, 0.4, bz);
  const towerL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 12, 0.8), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
  towerL.position.set(154, 6, bz - 6);
  const towerR = towerL.clone(); towerR.position.set(176, 6, bz - 6);
  scene.add(bridge, towerL, towerR);
});

// Beach & Ocean
const beach = new THREE.Mesh(new THREE.PlaneGeometry(1100, 95), new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 }));
beach.rotation.x = -Math.PI / 2; beach.position.set(0, -0.05, 430);
scene.add(beach);

const ocean = new THREE.Mesh(
  new THREE.PlaneGeometry(1400, 600),
  new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.15, metalness: 0.6, clearcoat: 1.0, transparent: true, opacity: 0.88 })
);
ocean.rotation.x = -Math.PI / 2; ocean.position.set(0, -0.35, 760);
scene.add(ocean);

// East Airport Runway
const runway = new THREE.Mesh(new THREE.BoxGeometry(36, 0.15, 320), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }));
runway.position.set(445, 0.05, 0); runway.receiveShadow = true;
scene.add(runway);
for (let rz = -140; rz <= 140; rz += 24) {
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 12), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  stripe.rotation.x = -Math.PI / 2; stripe.position.set(445, 0.14, rz);
  scene.add(stripe);
}

// North Mountain & Tunnel
const mtnMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.9 });
const mtnLeft = new THREE.Mesh(new THREE.ConeGeometry(75, 95, 7), mtnMat); mtnLeft.position.set(-65, 45, -455);
const mtnRight = new THREE.Mesh(new THREE.ConeGeometry(80, 105, 7), mtnMat); mtnRight.position.set(65, 50, -455);
const tunnelArch = new THREE.Mesh(new THREE.BoxGeometry(32, 16, 65), new THREE.MeshStandardMaterial({ color: 0x334155 }));
tunnelArch.position.set(0, 16, -455);
scene.add(mtnLeft, mtnRight, tunnelArch);

// West Container Port
const portPad = new THREE.Mesh(new THREE.BoxGeometry(90, 0.2, 260), new THREE.MeshStandardMaterial({ color: 0x334155 }));
portPad.position.set(-440, 0.05, 0);
scene.add(portPad);
const containerCols = [0xdc2626, 0x2563eb, 0x16a34a, 0xd97706];
for (let ci = 0; ci < 12; ci++) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 9.5), new THREE.MeshStandardMaterial({ color: containerCols[ci % 4] }));
  box.position.set(-430 - (ci % 3) * 8, 1.7 + Math.floor(ci / 6) * 3.2, -90 + (ci % 6) * 32);
  scene.add(box);
}

// Puddles
const puddleMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.05, clearcoat: 1.0, transparent: true, opacity: 0.72 });
const puddles = [];
[[-22, 22], [35, -35], [-45, -22], [65, 22], [0, 82], [-82, 0]].forEach(([px, pz]) => {
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24), puddleMat);
  puddle.rotation.x = -Math.PI / 2; puddle.position.set(px, 0.02, pz);
  puddle.scale.set(1.4, 0.85, 1); scene.add(puddle); puddles.push(puddle);
});

// Flyover & Stunt Ramp
const flyoverGroup = new THREE.Group();
const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
const deckFlat = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 90), deckMat);
deckFlat.position.set(27.5, 7.5, 0); deckFlat.castShadow = deckFlat.receiveShadow = true;
[-6.7, 6.7].forEach(rx => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 90), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
  rail.position.set(27.5 + rx, 8.2, 0); flyoverGroup.add(rail);
});
const rampNorth = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 42), deckMat); rampNorth.position.set(27.5, 3.75, -65); rampNorth.rotation.x = 0.18;
const rampSouth = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 42), deckMat); rampSouth.position.set(27.5, 3.75, 65); rampSouth.rotation.x = -0.18;
flyoverGroup.add(deckFlat, rampNorth, rampSouth);
[-35, 0, 35].forEach(pz => {
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 7.5, 12), deckMat);
  pillar.position.set(27.5, 3.75, pz); flyoverGroup.add(pillar);
});
scene.add(flyoverGroup);

const stuntRamp = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.5, 14), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
stuntRamp.position.set(-22, 1.6, -28); stuntRamp.rotation.x = 0.24;
scene.add(stuntRamp);

function isInWater(x, z) {
  if (z > 475) return true;
  if (Math.abs(x - 165) < 11 && Math.abs(z) > 7 && Math.abs(z - 165) > 7 && Math.abs(z + 165) > 7) return true;
  return false;
}

function getGroundHeight(x, z) {
  if (isInWater(x, z)) return -0.35;
  if (Math.abs(x - 165) < 13 && (Math.abs(z) <= 7 || Math.abs(z - 165) <= 7 || Math.abs(z + 165) <= 7)) return 0.7;
  if (Math.abs(x - 27.5) < 6.8) {
    if (Math.abs(z) <= 45) return 7.9;
    if (z < -45 && z >= -85) return Math.max(0, 7.9 * (1 - (-45 - z) / 40));
    if (z > 45 && z <= 85) return Math.max(0, 7.9 * (1 - (z - 45) / 40));
  }
  if (Math.abs(x + 22) < 3.8 && z <= -21 && z >= -35) return Math.max(0, 3.3 * (1 - (z + 21) / -14));
  return 0;
}

// === 5. FOUNTAIN, PIGEONS, UTILITY WIRES, BILLBOARDS, TRAFFIC LIGHTS & PROPS ===
const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.0, 0.9, 28), new THREE.MeshStandardMaterial({ color: 0x64748b }));
fountainBase.position.set(-22, 0.45, 22);
const fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 0.75, 28), new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.1, clearcoat: 1 }));
fountainWater.position.set(-22, 0.52, 22);
const fountainPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 2.6, 16), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
fountainPillar.position.set(-22, 1.5, 22);
scene.add(fountainBase, fountainWater, fountainPillar);

const pigeons = [];
for (let i = 0; i < 12; i++) {
  const bird = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 5), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }));
  bird.rotation.x = Math.PI / 2;
  bird.position.set(-22 + (Math.random() - 0.5) * 14, 0.25, 22 + (Math.random() - 0.5) * 14);
  bird.userData = { flying: false, vy: 0, vx: (Math.random() - 0.5) * 0.2, vz: (Math.random() - 0.5) * 0.2 };
  scene.add(bird); pigeons.push(bird);
}

const colliders = [], propsList = [], atmLocations = [], palmLeaves = [], streetBulbs = [], trafficLights = [], digitalBillboards = [];

function createDynamicBillboardTex(text, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = fg; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = fg; ctx.font = 'bold 38px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(text, 256, 95);
  return new THREE.CanvasTexture(c);
}
const adTextures = [
  createDynamicBillboardTex('KOPI MERDEKA 24 JAM', '#090d16', '#38bdf8'),
  createDynamicBillboardTex('DEALER SUPERCAR PRO', '#1e1b4b', '#facc15'),
  createDynamicBillboardTex('AMMU-NATION DISKON 50%', '#450a0a', '#f87171'),
  createDynamicBillboardTex('GARUDA AIRWAYS EXPO', '#064e3b', '#4ade80')
];

function createFacadeTex(baseHex, litHex) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const ctx = c.getContext('2d'); ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 256, 512);
  for (let y = 14; y < 495; y += 24) for (let x = 12; x < 244; x += 28) {
    const r = Math.random();
    ctx.fillStyle = r > 0.55 ? litHex : r > 0.22 ? '#1e293b' : '#090d16';
    ctx.fillRect(x, y, 20, 16);
  }
  return new THREE.CanvasTexture(c);
}
const tex1 = createFacadeTex('#0f172a', '#fef08a');
const tex2 = createFacadeTex('#1e1b4b', '#38bdf8');

function createPalm(x, z) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 6.4, 10), new THREE.MeshStandardMaterial({ color: 0x5c4033 }));
  trunk.position.y = 3.2; trunk.castShadow = true;
  const crown = new THREE.Group(); crown.position.y = 6.4;
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, side: THREE.DoubleSide });
  for (let a = 0; a < 7; a++) {
    const ang = (a / 7) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.1, 5), leafMat);
    leaf.position.set(Math.cos(ang) * 1.2, 0, Math.sin(ang) * 1.2);
    leaf.rotation.z = Math.cos(ang) * 1.1; leaf.rotation.x = Math.sin(ang) * 1.1;
    crown.add(leaf);
  }
  g.add(trunk, crown); g.position.set(x, 0, z); scene.add(g); palmLeaves.push(crown);
}

function createLushTree(x, z) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 3.4, 8), new THREE.MeshStandardMaterial({ color: 0x451a03 }));
  trunk.position.y = 1.7;
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), canopyMat); c1.position.y = 4.2; c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 1), canopyMat); c2.position.set(0.9, 3.6, 0.6);
  g.add(trunk, c1, c2); g.position.set(x, 0, z); scene.add(g);
}

function createStreetLight(x, z, rotY = 0) {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.25 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 6.2, 8), poleMat); pole.position.y = 3.1;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.8), poleMat); arm.position.set(0, 6.1, 0.8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.55), bulbMat); bulb.position.set(0, 6.02, 1.5);
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 55, 4), new THREE.MeshBasicMaterial({ color: 0x090d16 }));
  wire.rotation.x = Math.PI / 2; wire.position.set(0, 5.8, 27.5);
  g.add(pole, arm, bulb, wire); g.position.set(x, 0, z); g.rotation.y = rotY;
  scene.add(g); streetBulbs.push(bulbMat);
}

function createTrafficSignal(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.8, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  pole.position.y = 2.4;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.1, 0.36), new THREE.MeshStandardMaterial({ color: 0x090d16 }));
  box.position.y = 4.5;
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 })); red.position.set(0, 4.8, 0.19);
  const yel = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0x334155 })); yel.position.set(0, 4.5, 0.19);
  const grn = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e })); grn.position.set(0, 4.2, 0.19);
  g.add(pole, box, red, yel, grn); g.position.set(x, 0, z);
  scene.add(g); trafficLights.push({ red, yel, grn, pos: new THREE.Vector3(x, 0, z) });
}

function createStreetProp(type, x, z) {
  let mesh;
  if (type === 'hydrant') {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.85, 10), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 }));
    mesh.position.set(x, 0.42, z);
  } else if (type === 'bin') {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.95, 10), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 }));
    mesh.position.set(x, 0.48, z);
  } else if (type === 'atm') {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.7, 0.65), new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x052e16 }));
    mesh.position.set(x, 0.85, z); atmLocations.push(new THREE.Vector3(x, 0, z));
  }
  mesh.castShadow = true; mesh.userData = { type, broken: false };
  scene.add(mesh); if (type !== 'atm') propsList.push(mesh);
}

for (let gx = -5; gx <= 5; gx++) {
  for (let gz = -5; gz <= 5; gz++) {
    const cx = gx * 55, cz = gz * 55;
    if (Math.abs(cx - 165) < 16) continue;
    createPalm(cx - 18, cz + 18);
    if ((gx + gz) % 2 === 0) createLushTree(cx + 18, cz - 18);
    createStreetLight(cx + 16.5, cz - 16.5, 0);
    if (Math.abs(gx) <= 2 && Math.abs(gz) <= 2 && (gx !== 0 || gz !== 0)) createTrafficSignal(cx - 15.5, cz + 15.5);
    createStreetProp('hydrant', cx + 17.5, cz + 17.5);
    createStreetProp('bin', cx - 17.5, cz - 17.5);
    if ((gx + gz) % 3 === 0 && !(Math.abs(gx) <= 2 && Math.abs(gz) <= 1)) createStreetProp('atm', cx, cz + 14.5);

    if ((gz === 0 && Math.abs(gx) <= 2) || (gx === 0 && Math.abs(gz) <= 1)) continue;
    const w = 26, d = 26, h = 24 + Math.random() * 64;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: (gx + gz) % 2 === 0 ? tex1 : tex2, roughness: 0.25, metalness: 0.5 })
    );
    mesh.position.set(cx, h / 2, cz);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);

    if ((gx + gz) % 3 === 0) {
      const bbMat = new THREE.MeshBasicMaterial({ map: adTextures[Math.abs(gx + gz) % adTextures.length] });
      const billboard = new THREE.Mesh(new THREE.BoxGeometry(11, 3.4, 0.4), bbMat);
      billboard.position.set(cx, 12, cz + d / 2 + 0.3);
      scene.add(billboard); digitalBillboards.push(bbMat);
    }
    colliders.push({ x: cx, z: cz, hw: w / 2 + 0.8, hd: d / 2 + 0.8 });
  }
}

// === 6. INTERACTIVE ZONES ===
function createZone(x, z, colorHex, title) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.6, 36), new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15,23,42,0.9)'; ctx.fillRect(16, 16, 480, 96);
  ctx.strokeStyle = '#' + colorHex.toString(16).padStart(6, '0'); ctx.lineWidth = 8; ctx.strokeRect(16, 16, 480, 96);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(title, 256, 76);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
  sprite.position.y = 4.4; sprite.scale.set(7.8, 1.95, 1);
  g.add(ring, sprite); g.position.set(x, 0, z); scene.add(g);
  return g;
}

const garageZone = createZone(55, 0, 0xc084fc, 'BENGKEL & CUCI MOBIL [B]');
const gunShopZone = createZone(-55, 0, 0xf97316, 'TOKO SENJATA [B]');
const safehouseZone = createZone(110, 0, 0x4ade80, 'SAFEHOUSE & BISNIS [B]');
const restoZone = createZone(-110, 0, 0x22d3ee, 'RESTORAN (+MAKAN/HP) [B]');
const boutiqueZone = createZone(0, 55, 0xf472b6, 'BUTIK & BARBERSHOP [B]');
const gasStationZone = createZone(0, -55, 0xfacc15, 'SPBU ISI BENSIN [B]');
const blackMarketZone = createZone(-435, 65, 0xef4444, 'BLACK MARKET PELABUHAN [B]');
const gymZone = createZone(55, 55, 0x38bdf8, 'GYM & BILLIARD CLUB [B]');

// === 7. REALISTIC HUMAN CHARACTER (PLAYER, CITIZENS, COPS, ENEMIES) ===
function createHumanCharacter(shirtColor, pantsColor = 0x1e293b, options = {}) {
  const { isPlayer = false, isFemale = false, isCop = false, skinHex = 0xd99b66, hairHex = 0x14110f } = options;
  const char = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.48 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.52 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.8 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });

  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })
  );
  contactShadow.rotation.x = -Math.PI / 2; contactShadow.position.y = 0.02;
  char.add(contactShadow);

  const rootPivot = new THREE.Group();
  char.add(rootPivot);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.22, 16), pantsMat);
  pelvis.position.y = 0.96; pelvis.scale.set(1.18, 1, 0.78); pelvis.castShadow = true;

  const spinePivot = new THREE.Group();
  spinePivot.position.y = 1.05;
  rootPivot.add(pelvis, spinePivot);

  const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.185, 0.36, 16), shirtMat);
  abdomen.position.y = 0.18; abdomen.scale.set(isFemale ? 1.05 : 1.16, 1, 0.74); abdomen.castShadow = true;

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(isFemale ? 0.24 : 0.28, 0.22, 0.38, 16), shirtMat);
  chest.position.y = 0.52; chest.scale.set(isFemale ? 1.12 : 1.24, 1, 0.78); chest.castShadow = true;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.095, 0.16, 14), skinMat);
  neck.position.y = 0.77;

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.99;

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.185, 24, 24), skinMat);
  cranium.scale.set(0.88, 1.12, 0.96); cranium.castShadow = true;

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.09, 0.13, 16), skinMat);
  jaw.position.set(0, -0.1, -0.02);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.075, 8), skinMat);
  nose.position.set(0, -0.01, -0.18); nose.rotation.x = -0.35;

  const eyeWhiteGeo = new THREE.SphereGeometry(0.024, 10, 10);
  const eyePupilGeo = new THREE.SphereGeometry(0.013, 8, 8);
  const browGeo = new THREE.BoxGeometry(0.055, 0.014, 0.018);
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });

  [-0.062, 0.062].forEach(ex => {
    const ew = new THREE.Mesh(eyeWhiteGeo, whiteMat); ew.position.set(ex, 0.025, -0.158);
    const ep = new THREE.Mesh(eyePupilGeo, darkMat); ep.position.set(ex, 0.025, -0.175);
    const brow = new THREE.Mesh(browGeo, hairMat); brow.position.set(ex, 0.058, -0.165);
    headGroup.add(ew, ep, brow);
  });

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.012, 0.015), new THREE.MeshBasicMaterial({ color: 0x7f1d1d }));
  mouth.position.set(0, -0.085, -0.16);

  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.196, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairTop.position.set(0, 0.02, 0.015); hairTop.rotation.x = 0.25; hairTop.scale.set(0.92, 1.08, 1.0);
  headGroup.add(hairTop);

  if (isPlayer) {
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.052, 0.06), new THREE.MeshStandardMaterial({ color: 0x020617, metalness: 0.9, roughness: 0.1 }));
    shades.position.set(0, 0.028, -0.175);
    headGroup.add(shades);
  }
  if (isCop) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.1, 16), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
    cap.position.set(0, 0.18, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.12), new THREE.MeshStandardMaterial({ color: 0x090d16 }));
    visor.position.set(0, 0.14, -0.18);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.02), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    badge.position.set(-0.11, 0.58, -0.21);
    spinePivot.add(badge);
    headGroup.add(cap, visor);
  }
  headGroup.add(cranium, jaw, nose, mouth);

  function buildArm(sideSign) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sideSign * (isFemale ? 0.28 : 0.33), 0.64, 0);
    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 12), shirtMat);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.066, 0.34, 12), shirtMat);
    upperArm.position.y = -0.17; upperArm.castShadow = true;

    const elbowPivot = new THREE.Group();
    elbowPivot.position.y = -0.34;
    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 10), skinMat);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.32, 12), skinMat);
    forearm.position.y = -0.16; forearm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.095, 0.085), skinMat);
    hand.position.y = -0.34;

    elbowPivot.add(elbowBall, forearm, hand);
    shoulderPivot.add(shoulderBall, upperArm, elbowPivot);
    return { up: shoulderPivot, lo: elbowPivot };
  }

  const lArm = buildArm(-1);
  const rArm = buildArm(1);
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.28), new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.85, roughness: 0.2 }));
  gun.position.set(0, -0.36, -0.12);
  rArm.lo.add(gun);

  const parachute = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide })
  );
  parachute.position.set(0, 3.4, 0); parachute.visible = false;
  char.add(parachute);

  spinePivot.add(abdomen, chest, neck, headGroup, lArm.up, rArm.up);

  function buildLeg(sideSign) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(sideSign * 0.125, 0.88, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.085, 0.42, 14), pantsMat);
    thigh.position.y = -0.21; thigh.castShadow = true;

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.42;
    const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 12), pantsMat);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.064, 0.4, 14), pantsMat);
    calf.position.y = -0.2; calf.castShadow = true;

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.42, -0.04);
    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.085, 0.26), shoeMat); shoeUpper.position.y = 0.02;
    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.032, 0.27), soleMat); shoeSole.position.y = -0.025;
    shoeGroup.add(shoeUpper, shoeSole);

    kneePivot.add(kneeBall, calf, shoeGroup);
    hipPivot.add(thigh, kneePivot);
    return { up: hipPivot, lo: kneePivot };
  }

  const lLeg = buildLeg(-1);
  const rLeg = buildLeg(1);
  rootPivot.add(lLeg.up, rLeg.up);

  char.userData = { rootPivot, spinePivot, head: headGroup, hairMat, shirtMat, pantsMat, lArm, rArm, lLeg, rLeg, gun, parachute };
  return char;
}

const player = createHumanCharacter(0x0284c7, 0x0f172a, { isPlayer: true });
player.position.set(0, 0, 6);
scene.add(player);

const navArrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 4), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
navArrow.rotation.x = Math.PI / 2;
scene.add(navArrow);

// === 8. DETAILED VEHICLES (FIRETRUCK, SWAT, AMBULANCE, POLICE, SUPERCAR, BIKE, HELI, BOAT, PLANE) ===
const vehicles = [];
const allSolidVehicles = [];

function createVehicle(type, color, x, z) {
  const v = new THREE.Group();
  const bodyRoll = new THREE.Group();
  v.add(bodyRoll);

  const paintMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.72, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.08 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.5 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x060911, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.15 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });

  const wheels = [];
  let rotor = null, tailRotor = null, frontFork = null, headSpot = null, tailBar = null, sirens = null, propeller = null;

  if (type === 'fire') {
    // Detailed Firetruck (Not boxy!): Front Cab, Slanted Windshield, Equipment Compartments, Roof Ladder, Water Cannon, Chrome Bumper
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.45, 6.4), carbonMat); chassis.position.y = 0.65;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.85, 2.2), paintMat); cab.position.set(0, 1.65, -2.05); cab.castShadow = true;
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.85, 0.15), glassMat); cabGlass.position.set(0, 1.95, -3.14); cabGlass.rotation.x = -0.14;
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.36, 0.45), chromeMat); frontBumper.position.set(0, 0.65, -3.28);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 0.1), chromeMat); grille.position.set(0, 1.15, -3.16);

    const rearTank = new THREE.Mesh(new THREE.BoxGeometry(2.52, 1.65, 4.0), paintMat); rearTank.position.set(0, 1.58, 1.15); rearTank.castShadow = true;
    [-1.28, 1.28].forEach(sx => {
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 3.2), chromeMat);
      shutter.position.set(sx, 1.48, 1.15); bodyRoll.add(shutter);
    });

    // Extending Roof Ladder
    const ladderGroup = new THREE.Group();
    ladderGroup.position.set(0, 2.52, 0.9);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 4.6), chromeMat); railL.position.x = -0.42;
    const railR = railL.clone(); railR.position.x = 0.42;
    ladderGroup.add(railL, railR);
    for (let rz = -2.0; rz <= 2.0; rz += 0.45) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.84, 6), chromeMat);
      rung.rotation.z = Math.PI / 2; rung.position.z = rz; ladderGroup.add(rung);
    }

    // Roof Water Cannon
    const cannonBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.35, 12), chromeMat); cannonBase.position.set(0, 2.6, -1.3);
    const cannonNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.75, 10), chromeMat); cannonNozzle.rotation.x = Math.PI / 2.4; cannonNozzle.position.set(0, 2.82, -1.55);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.1), new THREE.MeshBasicMaterial({ color: 0xfef08a })); hlL.position.set(-0.92, 1.0, -3.16);
    const hlR = hlL.clone(); hlR.position.x = 0.92;
    tailBar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.1), new THREE.MeshBasicMaterial({ color: 0xff0000 })); tailBar.position.set(0, 0.95, 3.16);

    const sR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.3), new THREE.MeshBasicMaterial({ color: 0xff0000 })); sR.position.set(-0.6, 2.68, -2.5);
    const sB = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.3), new THREE.MeshBasicMaterial({ color: 0xffffff })); sB.position.set(0.6, 2.68, -2.5);
    sirens = [sR, sB];

    bodyRoll.add(chassis, cab, cabGlass, frontBumper, grille, rearTank, ladderGroup, cannonBase, cannonNozzle, hlL, hlR, tailBar, sR, sB);

    const tGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.38, 18); tGeo.rotateZ(Math.PI / 2);
    const rGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.4, 12); rGeo.rotateZ(Math.PI / 2);
    [[-1.28, 0.55, -2.1], [1.28, 0.55, -2.1], [-1.28, 0.55, 1.1], [1.28, 0.55, 1.1], [-1.28, 0.55, 2.4], [1.28, 0.55, 2.4]].forEach(p => {
      const wg = new THREE.Group(); wg.add(new THREE.Mesh(tGeo, tireMat), new THREE.Mesh(rGeo, chromeMat));
      wg.position.set(...p); v.add(wg); wheels.push(wg);
    });
  } else if (type === 'swat') {
    // Detailed Armored SWAT Truck
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.35, 5.6), paintMat); hull.position.y = 1.15; hull.castShadow = true;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 1.4), paintMat); hood.position.set(0, 1.15, -2.6); hood.rotation.x = 0.15;
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.12), glassMat); cabGlass.position.set(0, 1.65, -1.92);
    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 0.25), carbonMat); bullBar.position.set(0, 0.85, -3.35);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.35, 12), carbonMat); turret.position.set(0, 1.95, 0.2);
    const sR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: 0xff0000 })); sR.position.set(-0.5, 1.92, -1.2);
    const sB = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: 0x0088ff })); sB.position.set(0.5, 1.92, -1.2);
    sirens = [sR, sB];
    bodyRoll.add(hull, hood, cabGlass, bullBar, turret, sR, sB);

    const tGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.4, 18); tGeo.rotateZ(Math.PI / 2);
    [[-1.28, 0.56, -1.9], [1.28, 0.56, -1.9], [-1.28, 0.56, 1.7], [1.28, 0.56, 1.7]].forEach(p => {
      const wg = new THREE.Mesh(tGeo, tireMat); wg.position.set(...p); v.add(wg); wheels.push(wg);
    });
  } else if (type === 'ambulance') {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.4, 1.9), paintMat); cab.position.set(0, 1.2, -1.7);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.65, 0.12), glassMat); cabGlass.position.set(0, 1.55, -2.65); cabGlass.rotation.x = -0.18;
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.85, 3.6), paintMat); box.position.set(0, 1.48, 0.95); box.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.49, 0.28, 3.64), new THREE.MeshBasicMaterial({ color: 0xdc2626 })); stripe.position.set(0, 1.35, 0.95);
    const sR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: 0xff0000 })); sR.position.set(-0.5, 2.48, -0.7);
    const sB = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: 0xffffff })); sB.position.set(0.5, 2.48, -0.7);
    sirens = [sR, sB];
    bodyRoll.add(cab, cabGlass, box, stripe, sR, sB);

    const tGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 18); tGeo.rotateZ(Math.PI / 2);
    [[-1.18, 0.46, -1.7], [1.18, 0.46, -1.7], [-1.18, 0.46, 1.6], [1.18, 0.46, 1.6]].forEach(p => {
      const wg = new THREE.Mesh(tGeo, tireMat); wg.position.set(...p); v.add(wg); wheels.push(wg);
    });
  } else if (type === 'truck' || type === 'tow') {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.2, 2.4), paintMat); cab.position.set(0, 1.4, -1.6);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.8, 0.12), glassMat); cabGlass.position.set(0, 1.85, -2.81);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.5, type === 'truck' ? 2.4 : 0.45, 4.4), type === 'truck' ? chromeMat : carbonMat);
    bed.position.set(0, type === 'truck' ? 1.55 : 0.65, 1.8);
    bodyRoll.add(cab, cabGlass, bed);
    if (type === 'tow') {
      const crane = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 2.8), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
      crane.position.set(0, 1.4, 3.2); crane.rotation.x = 0.45; bodyRoll.add(crane);
    }
    const tGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.38, 18); tGeo.rotateZ(Math.PI / 2);
    [[-1.25, 0.55, -1.8], [1.25, 0.55, -1.8], [-1.25, 0.55, 1.2], [1.25, 0.55, 1.2], [-1.25, 0.55, 2.8], [1.25, 0.55, 2.8]].forEach(p => {
      const wg = new THREE.Mesh(tGeo, tireMat); wg.position.set(...p); v.add(wg); wheels.push(wg);
    });
  } else if (type === 'car' || type === 'police' || type === 'traffic') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.48, 4.75), paintMat);
    chassis.position.y = 0.56; chassis.castShadow = true;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.22, 1.55), paintMat);
    hood.position.set(0, 0.84, -1.48); hood.rotation.x = 0.1;
    const cabinGeo = new THREE.CylinderGeometry(1.12, 1.5, 0.62, 4); cabinGeo.rotateY(Math.PI / 4);
    const cabin = new THREE.Mesh(cabinGeo, glassMat);
    cabin.scale.set(1.15, 1, 1.48); cabin.position.set(0, 1.14, 0.08);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.07, 1.45), type === 'police' ? chromeMat : paintMat);
    roof.position.set(0, 1.45, 0.12);
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.1, 4.86), carbonMat);
    splitter.position.y = 0.32;
    bodyRoll.add(chassis, hood, cabin, roof, splitter);

    if (type === 'car') {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.07, 0.34), carbonMat);
      wing.position.set(0, 1.24, 2.18);
      [-0.7, 0.7].forEach(sx => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.18), carbonMat);
        strut.position.set(sx, 1.05, 2.18); bodyRoll.add(strut);
      });
      bodyRoll.add(wing);
    }

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    hlL.position.set(-0.75, 0.7, -2.38);
    const hlR = hlL.clone(); hlR.position.x = 0.75;
    tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.13, 0.08), new THREE.MeshBasicMaterial({ color: 0x991b1b }));
    tailBar.position.set(0, 0.78, 2.38);
    bodyRoll.add(hlL, hlR, tailBar);

    if (type !== 'traffic') {
      headSpot = new THREE.SpotLight(0xfffbeb, 2.8, 65, Math.PI / 4.5, 0.4);
      headSpot.position.set(0, 0.95, -2.3); headSpot.target.position.set(0, 0, -16);
      v.add(headSpot, headSpot.target);
    }

    const tireGeo = new THREE.CylinderGeometry(0.43, 0.43, 0.32, 20); tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.34, 12); rimGeo.rotateZ(Math.PI / 2);
    [[-1.12, 0.43, -1.45], [1.12, 0.43, -1.45], [-1.12, 0.43, 1.45], [1.12, 0.43, 1.45]].forEach(p => {
      const wg = new THREE.Group();
      wg.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, chromeMat));
      wg.position.set(...p); v.add(wg); wheels.push(wg);
    });

    if (type === 'police') {
      const doorStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 2.2), chromeMat); doorStripeL.position.set(-1.12, 0.62, 0.1);
      const doorStripeR = doorStripeL.clone(); doorStripeR.position.x = 1.12;
      const sR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
      sR.position.set(-0.38, 1.55, 0.1);
      const sB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0x0088ff }));
      sB.position.set(0.38, 1.55, 0.1);
      bodyRoll.add(doorStripeL, doorStripeR, sR, sB); sirens = [sR, sB];
    }
  } else if (type === 'bike') {
    const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.65), carbonMat); engineBlock.position.set(0, 0.56, 0.05);
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.95), paintMat); fairing.position.set(0, 0.78, -0.35); fairing.rotation.x = 0.15;
    const tank = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), paintMat); tank.scale.set(0.85, 0.72, 1.45); tank.position.set(0, 0.96, -0.1);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.68), carbonMat); seat.position.set(0, 0.88, 0.48);
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.74, 8), chromeMat); handlebar.rotation.z = Math.PI / 2; handlebar.position.set(0, 1.02, -0.52);
    bodyRoll.add(engineBlock, fairing, tank, seat, handlebar);

    frontFork = new THREE.Group(); frontFork.position.set(0, 0.85, -0.62);
    [-0.12, 0.12].forEach(fx => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.78, 8), chromeMat);
      tube.position.set(fx, -0.25, -0.14); tube.rotation.x = -0.35; frontFork.add(tube);
    });
    bodyRoll.add(frontFork);

    const wGeo = new THREE.CylinderGeometry(0.41, 0.41, 0.2, 18); wGeo.rotateZ(Math.PI / 2);
    const rGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.22, 12); rGeo.rotateZ(Math.PI / 2);
    [[0, 0.41, -0.88], [0, 0.41, 0.86]].forEach(p => {
      const wg = new THREE.Group(); wg.add(new THREE.Mesh(wGeo, tireMat), new THREE.Mesh(rGeo, chromeMat));
      wg.position.set(...p); v.add(wg); wheels.push(wg);
    });
  } else if (type === 'heli') {
    const fuselage = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 18), paintMat);
    fuselage.scale.set(0.95, 0.92, 1.75); fuselage.position.set(0, 1.45, -0.2);
    const cockpitGlass = new THREE.Mesh(new THREE.SphereGeometry(1.06, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), glassMat);
    cockpitGlass.rotation.x = -Math.PI / 2.2; cockpitGlass.scale.set(0.92, 1.15, 0.88); cockpitGlass.position.set(0, 1.48, -1.05);
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 3.8, 12), paintMat);
    tailBoom.rotation.x = Math.PI / 2; tailBoom.position.set(0, 1.55, 2.6);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.65), paintMat); tailFin.position.set(0, 1.85, 4.35);
    [-0.85, 0.85].forEach(sx => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.4, 10), carbonMat);
      skid.rotation.x = Math.PI / 2; skid.position.set(sx, 0.14, -0.2);
      bodyRoll.add(skid);
    });
    rotor = new THREE.Group(); rotor.position.set(0, 2.68, -0.15);
    rotor.add(new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.04, 0.28), carbonMat), new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 7.8), carbonMat));
    tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.16), chromeMat); tailRotor.position.set(0.18, 1.85, 4.38);
    bodyRoll.add(fuselage, cockpitGlass, tailBoom, tailFin, rotor, tailRotor);
  } else if (type === 'boat') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 6.2), paintMat); hull.position.y = 0.45;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.7, 2.2, 4), paintMat); bow.rotation.x = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.position.set(0, 0.45, -4.1);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.12), glassMat); windshield.position.set(0, 0.98, -0.8); windshield.rotation.x = -0.45;
    bodyRoll.add(hull, bow, windshield);
  } else if (type === 'plane') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 8.5, 16), paintMat); body.rotation.x = Math.PI / 2; body.position.y = 1.4;
    const wings = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.14, 1.8), paintMat); wings.position.set(0, 1.55, -0.6);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 1.1), paintMat); tail.position.set(0, 1.5, 3.6);
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 1.2), paintMat); vTail.position.set(0, 2.2, 3.6);
    propeller = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.06), carbonMat); propeller.position.set(0, 1.4, -4.35);
    bodyRoll.add(body, wings, tail, vTail, propeller);
  }

  v.position.set(x, type === 'boat' ? -0.25 : 0, z);
  const colRadius = type === 'bike' ? 1.1 : (type === 'truck' || type === 'tow' || type === 'fire' || type === 'swat') ? 2.7 : 2.1;
  v.userData = { type, baseColor: color, wheels, bodyRoll, paintMat, rotor, tailRotor, propeller, frontFork, headSpot, tailBar, sirens, speed: 0, heading: 0, drift: 0, fuel: 100, hp: 100, dirt: 0, flatTire: false, towedCar: null, colRadius };
  scene.add(v);
  allSolidVehicles.push(v);
  if (type !== 'police' && type !== 'ambulance' && type !== 'swat' && type !== 'fire') vehicles.push(v);
  return v;
}

const mainCar = createVehicle('car', 0xdc2626, 5.5, -2);
createVehicle('bike', 0xfacc15, -6.5, -4);
createVehicle('heli', 0x0284c7, 0, -18);
createVehicle('tow', 0xf97316, 48, 8);
createVehicle('truck', 0x2563eb, -420, -25);
createVehicle('boat', 0xf8fafc, 0, 505);
createVehicle('plane', 0xef4444, 445, -90);

const policeCar = createVehicle('police', 0x090d16, -110, -110);
const swatTruck = createVehicle('swat', 0x1e293b, -150, 150);
const ambulance = createVehicle('ambulance', 0xf8fafc, 120, 120);
const fireTruck = createVehicle('fire', 0xdc2626, -120, 120);
let ambulanceTarget = null, fireTargetPos = null;

// Police Officers who exit the patrol car during chases!
const copOfficers = [];
for (let c = 0; c < 2; c++) {
  const cop = createHumanCharacter(0x1e3a8a, 0x0f172a, { isCop: true });
  cop.visible = false;
  cop.userData = { ...cop.userData, active: false, hp: 2, step: 0, shootTimer: 0 };
  scene.add(cop); copOfficers.push(cop);
}

// 10 AI Traffic Cars across the city
const trafficCars = [];
[
  [0x3b82f6, -55, -22, 0], [0x10b981, 55, 22, Math.PI], [0xf59e0b, -22, 55, Math.PI / 2],
  [0xa855f7, 22, -55, -Math.PI / 2], [0x090d16, 0, -110, 0], [0xec4899, 110, -22, Math.PI],
  [0x14b8a6, -110, 22, 0], [0xeab308, -22, -110, Math.PI / 2], [0x6366f1, 22, 110, -Math.PI / 2],
  [0xef4444, 55, -55, 0]
].forEach(([col, tx, tz, hd]) => {
  const tc = createVehicle('traffic', col, tx, tz);
  tc.rotation.y = hd; tc.userData.heading = hd; tc.userData.aiSpeed = 0.24;
  trafficCars.push(tc);
});

// === 9. DENSE CITY POPULATION (48 PEDESTRIANS), STRAYS, PICKPOCKETS, GANGS, PACKAGES ===
const npcs = [], gangAllies = [];
const skinTones = [0xf1c27d, 0xd99b66, 0x8d5524, 0xe0ac69];
const hairTones = [0x14110f, 0x3b2314, 0x713f12, 0x1e293b];
const shirtTones = [0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x3b82f6, 0xef4444, 0x06b6d4, 0xf97316];
for (let i = 0; i < 48; i++) {
  const n = createHumanCharacter(
    shirtTones[i % shirtTones.length],
    i % 2 === 0 ? 0x1e293b : 0x334155,
    { isFemale: i % 2 === 1, skinHex: skinTones[i % skinTones.length], hairHex: hairTones[i % hairTones.length] }
  );
  n.position.set((Math.random() - 0.5) * 320, 0, (Math.random() - 0.5) * 320);
  n.userData = { ...n.userData, angle: Math.random() * 6.28, alive: true, step: Math.random() * 6, knockVel: new THREE.Vector3(), panic: 0, isPickpocket: i % 8 === 0 };
  scene.add(n); npcs.push(n);
}

const strays = [];
for (let i = 0; i < 6; i++) {
  const pet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.58), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xd97706 : 0x334155 }));
  pet.position.set((Math.random() - 0.5) * 200, 0.16, (Math.random() - 0.5) * 200);
  pet.userData = { angle: Math.random() * 6.28 };
  scene.add(pet); strays.push(pet);
}

const gangEnemies = [], lootDrops = [], hiddenPackages = [];
function spawnLoot(pos) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.55), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
  m.position.set(pos.x, 0.35, pos.z); scene.add(m); lootDrops.push(m);
}

[[27.5, 8.5, 0], [-22, 0.5, 22], [0, 0.5, 430], [445, 0.5, 80], [-435, 0.5, 40]].forEach(([hx, hy, hz]) => {
  const pkg = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  pkg.position.set(hx, hy + 0.6, hz); scene.add(pkg); hiddenPackages.push(pkg);
});

// === 10. BANNERS & 10 VARIED MISSIONS ===
const bannerEl = document.createElement('div');
bannerEl.style.cssText = `
  position: fixed; top: 22%; left: 50%; transform: translate(-50%, -50%);
  font-size: 1.85rem; font-weight: 900; color: #facc15; text-shadow: 0 4px 16px rgba(0,0,0,0.9);
  letter-spacing: 2px; pointer-events: none; z-index: 30; opacity: 0; transition: opacity 0.35s; text-align: center;
`;
document.body.appendChild(bannerEl);
let bannerTimeout;
function showBanner(msg, color = '#facc15') {
  bannerEl.textContent = msg; bannerEl.style.color = color; bannerEl.style.opacity = '1';
  clearTimeout(bannerTimeout); bannerTimeout = setTimeout(() => (bannerEl.style.opacity = '0'), 2400);
}

const missions = [
  { title: 'MISI 1: KURIR KILAT', desc: 'Antar paket rahasia ke titik biru sebelum waktu habis!', reward: 300000, time: 65, type: 'delivery' },
  { title: 'MISI 2: BASMI GENG MERAH', desc: 'Kalahkan 4 anggota geng merah di zona biru!', reward: 500000, time: 80, type: 'gang', count: 4 },
  { title: 'MISI 3: LOLOS KEJARAN SWAT', desc: 'Kabur dengan bintang ★4 ke titik aman biru!', reward: 750000, time: 75, type: 'escape' },
  { title: 'MISI 4: OJEK / TAKSI VIP', desc: 'Antar penumpang VIP ke bandara timur!', reward: 450000, time: 80, type: 'airport' },
  { title: 'MISI 5: BANK HEIST ESCAPE', desc: 'Kabur dari kejaran polisi ke pelabuhan barat!', reward: 1000000, time: 90, type: 'port' },
  { title: 'MISI 6: PERANG GENG BESAR', desc: 'Tumpas 6 bos geng bersenjata di distrik selatan!', reward: 850000, time: 95, type: 'gang', count: 6 },
  { title: 'MISI 7: PATROLI PANTAI', desc: 'Kirim suplai darurat ke tepi Pantai Selatan!', reward: 400000, time: 75, type: 'beach' },
  { title: 'MISI 8: OPERASI TEROWONGAN', desc: 'Antar koper berlian ke Terowongan Gunung Utara!', reward: 650000, time: 85, type: 'mountain' },
  { title: 'MISI 9: ELIMINASI BOS MAFIA', desc: 'Lumpuhkan 3 pengawal elit mafia di pusat kota!', reward: 700000, time: 80, type: 'gang', count: 3 },
  { title: 'MISI 10: RAJA DRIFT & KECEPATAN', desc: 'Kumpulkan skor drift atau capai titik finis kilat!', reward: 600000, time: 70, type: 'delivery' }
];
let missionIdx = 0, missionTimer = 65;

const targetRing = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.24, 16, 36), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
targetRing.rotation.x = Math.PI / 2; scene.add(targetRing);

function startMission() {
  const m = missions[missionIdx % missions.length];
  missionTimer = m.time;
  let tx = (Math.floor(Math.random() * 7) - 3) * 55 || 55;
  let tz = (Math.floor(Math.random() * 7) - 3) * 55 || 55;

  if (m.type === 'airport') { tx = 435; tz = -60; }
  else if (m.type === 'port') { tx = -425; tz = 40; state.wanted = 3; updateHUD(); }
  else if (m.type === 'beach') { tx = 0; tz = 415; }
  else if (m.type === 'mountain') { tx = 0; tz = -415; }

  targetRing.position.set(tx, 0.3, tz);

  gangEnemies.forEach(g => scene.remove(g)); gangEnemies.length = 0;
  if (m.type === 'gang') {
    const cnt = m.count || 4;
    for (let i = 0; i < cnt; i++) {
      const e = createHumanCharacter(0xdc2626, 0x090d16, { skinHex: 0x8d5524 });
      e.position.set(tx + (Math.random() - 0.5) * 16, 0, tz + (Math.random() - 0.5) * 16);
      e.userData = { ...e.userData, hp: 2, alive: true };
      scene.add(e); gangEnemies.push(e);
    }
  } else if (m.type === 'escape') {
    state.wanted = 4; updateHUD();
  }
  document.getElementById('mission-text').innerHTML = `<b>${m.title} (+Rp ${m.reward.toLocaleString('id-ID')})</b><br>${m.desc}<br><span style="color:#facc15">Waktu: <b id="m-timer">${missionTimer}</b> dtk</span>`;
}

// === 11. STATE & HUD ===
let state = {
  money: 1000000, health: 100, armor: 100, stamina: 100, hunger: 100, muscle: 1, wanted: 0,
  activeVehicle: null, vy: 0, grounded: true,
  engineLevel: 1, hasNitro: false, hasArmorCar: false, weapon: 'pistol', ammo: Infinity,
  waypoint: null, paused: false, mapOpen: false, menuOpen: true, photoMode: false,
  camYaw: 0, camPitch: 0.2, camMode: 0, camSens: 0.003, shake: 0,
  driftScore: 0, wantedCooldown: 0, atmCooldown: 0, meleeStep: 0,
  walkCycle: 0, idleCycle: 0, footstepTick: 0, gameTime: 16.5, dead: false, radioIdx: 0, audioStarted: false,
  weather: 'clear', businesses: 0, stockPrice: 12000, stockOwned: 0, packagesFound: 0, trafficGreen: true, bestDrift: 0
};

const weaponsData = {
  fist: { name: 'TANGAN KOSONG', icon: '👊', rate: 300, dmg: 1, pellets: 1 },
  pistol: { name: 'PISTOL 9MM', icon: '🔫', rate: 260, dmg: 1, pellets: 1 },
  smg: { name: 'MICRO SMG', icon: '🔥', rate: 105, dmg: 1, pellets: 1 },
  shotgun: { name: 'COMBAT SHOTGUN', icon: '💥', rate: 520, dmg: 1, pellets: 5 },
  sniper: { name: 'RAILGUN LASER', icon: '⚡', rate: 380, dmg: 3, pellets: 1 }
};

function updateHUD() {
  document.getElementById('money').textContent = state.money.toLocaleString('id-ID');
  document.getElementById('health-bar').style.width = Math.max(0, state.health) + '%';
  document.getElementById('armor-bar').style.width = Math.max(0, state.armor) + '%';
  document.getElementById('stamina-bar').style.width = Math.max(0, state.stamina) + '%';
  document.getElementById('wanted').textContent = '★'.repeat(state.wanted) + '☆'.repeat(5 - state.wanted);
  const w = weaponsData[state.weapon];
  document.getElementById('weapon-icon').textContent = w.icon;
  document.getElementById('weapon-name').textContent = w.name;
  document.getElementById('ammo-count').textContent = state.ammo === Infinity ? '∞' : `${state.ammo} PELURU`;
}

// === 12. MODALS: PHONE, SHOPS, BLACK MARKET, GYM ===
const shopOverlay = document.createElement('div');
shopOverlay.className = 'modal-overlay';
document.body.appendChild(shopOverlay);

function closeAllModals() {
  shopOverlay.style.display = 'none';
  document.getElementById('fullmap-modal').style.display = 'none';
  document.getElementById('pause-modal').style.display = 'none';
  state.menuOpen = state.mapOpen = state.paused = false;
  if (window.innerWidth > 768) canvas.requestPointerLock();
}

function openPhoneMenu() {
  state.menuOpen = true; document.exitPointerLock(); shopOverlay.style.display = 'flex';
  shopOverlay.innerHTML = `<div class="modal-card" style="border-color:#38bdf8; width:350px; border-radius:26px;">
    <h2 style="color:#38bdf8">📱 iFRUIT SMARTPHONE</h2>
    <p style="font-size:0.8rem; color:#94a3b8">Saldo: Rp ${state.money.toLocaleString('id-ID')} | Lapar: ${Math.round(state.hunger)}% | Otot Lv.${state.muscle}</p>
    <p style="font-size:0.8rem; color:#4ade80">Saham: ${state.stockOwned} lbr (Rp ${state.stockPrice.toLocaleString('id-ID')}) | Rekor Drift: Rp ${state.bestDrift.toLocaleString('id-ID')}</p>
    <button class="primary-btn" onclick="callMechanic()">🚗 Panggil Mekanik Antar & Cuci Mobil (Rp 25.000)</button>
    <button class="primary-btn" onclick="recruitGangMember()">🤝 Rekrut Anggota Geng Pribadi (${gangAllies.length}/3 - Rp 40.000)</button>
    <button class="primary-btn" onclick="callTaxiFastTravel()">🚕 Taksi Cepat Pantai / Bandara (Rp 30.000)</button>
    <button class="primary-btn" onclick="tradeStock(true)">📈 Beli 10 Saham Kota (Rp ${(state.stockPrice * 10).toLocaleString('id-ID')})</button>
    <button class="primary-btn" onclick="tradeStock(false)">💰 Jual Semua Saham (${state.stockOwned} lbr)</button>
    <button class="primary-btn" onclick="toggleWeatherPhone()">⛈️ Ubah Cuaca (${state.weather.toUpperCase()})</button>
    <button class="primary-btn" onclick="clearWantedPhone()">👮 Suap Polisi Hapus Wanted (Rp 100.000)</button>
    <button class="secondary-btn" onclick="closeAllModals()">Tutup HP [ESC]</button>
  </div>`;
}

window.recruitGangMember = () => {
  if (gangAllies.length < 3 && state.money >= 40000) {
    state.money -= 40000;
    const ally = createHumanCharacter(0x16a34a, 0x0f172a);
    ally.position.set(player.position.x + 2, 0, player.position.z + 2);
    scene.add(ally); gangAllies.push(ally);
    updateHUD(); closeAllModals(); showBanner(`ANGGOTA GENG DIREKRUT (${gangAllies.length}/3)!`, '#4ade80');
  }
};
window.callMechanic = () => {
  if (state.money >= 25000) {
    state.money -= 25000;
    mainCar.position.set(player.position.x + 3.5, getGroundHeight(player.position.x + 3.5, player.position.z), player.position.z);
    mainCar.userData.fuel = 100; mainCar.userData.hp = 100; mainCar.userData.dirt = 0; mainCar.userData.flatTire = false;
    mainCar.userData.paintMat.color.setHex(mainCar.userData.baseColor);
    updateHUD(); closeAllModals(); showBanner('MOBIL DIANTAR & BERSIH KILAP!', '#38bdf8');
  }
};
window.callTaxiFastTravel = () => {
  if (state.money >= 30000) {
    state.money -= 30000;
    const dest = player.position.z > 200 ? new THREE.Vector3(435, 0, -80) : new THREE.Vector3(0, 0, 420);
    player.position.copy(dest); state.activeVehicle = null; player.visible = true;
    updateHUD(); closeAllModals(); showBanner('SAMPAI TUJUAN TAKSI VIP!', '#facc15');
  }
};
window.tradeStock = (buy) => {
  if (buy && state.money >= state.stockPrice * 10) {
    state.money -= state.stockPrice * 10; state.stockOwned += 10;
  } else if (!buy && state.stockOwned > 0) {
    state.money += state.stockOwned * state.stockPrice; state.stockOwned = 0;
  }
  updateHUD(); openPhoneMenu();
};
window.toggleWeatherPhone = () => {
  const modes = ['clear', 'rain', 'storm'];
  state.weather = modes[(modes.indexOf(state.weather) + 1) % modes.length];
  rainPoints.visible = state.weather !== 'clear';
  updateRainAudio(state.weather !== 'clear');
  if (state.weather === 'storm') playThunder();
  openPhoneMenu();
};
window.clearWantedPhone = () => {
  if (state.money >= 100000 && state.wanted > 0) {
    state.money -= 100000; state.wanted = 0;
    copOfficers.forEach(c => { c.visible = false; c.userData.active = false; });
    updateHUD(); closeAllModals(); showBanner('WANTED DIHAPUS!', '#4ade80');
  }
};

function openZoneMenu(type) {
  state.menuOpen = true; document.exitPointerLock(); shopOverlay.style.display = 'flex';
  if (type === 'garage') {
    shopOverlay.innerHTML = `<div class="modal-card" style="border-color:#c084fc">
      <h2 style="color:#c084fc">BENGKEL & CAR WASH</h2>
      <p>Mesin Lv.${state.engineLevel} | Nitro: ${state.hasNitro ? 'AKTIF' : 'BELUM'} | Kotoran Mobil: ${Math.round((state.activeVehicle || mainCar).userData.dirt)}%</p>
      <button class="primary-btn" onclick="upgradeCar('engine')">Upgrade Mesin + Turbo Backfire Lv.${state.engineLevel + 1} (Rp 150.000)</button>
      <button class="primary-btn" onclick="upgradeCar('nitro')">Pasang Nitro Turbo (Rp 200.000)</button>
      <button class="primary-btn" onclick="upgradeCar('armor')">Bodi Anti-Peluru & Ban Anti-Kempis (Rp 250.000)</button>
      <button class="primary-btn" onclick="upgradeCar('repair')">Car Wash Cuci Mobil, Perbaiki & Isi Bensin (Rp 50.000)</button>
      <button class="primary-btn" onclick="paintActiveCar(0x2563eb)">Cat Biru Metalik (Rp 50.000)</button>
      <button class="secondary-btn" onclick="closeAllModals()">Tutup [ESC]</button>
    </div>`;
  } else if (type === 'boutique') {
    shopOverlay.innerHTML = `<div class="modal-card" style="border-color:#f472b6">
      <h2 style="color:#f472b6">BUTIK & BARBERSHOP</h2>
      <button class="primary-btn" onclick="changeOutfit(0x111827, 0x0f172a, 0x14110f)">Setelan Jas Hitam Eksekutif (Rp 40.000)</button>
      <button class="primary-btn" onclick="changeOutfit(0xdc2626, 0x1e293b, 0xfacc15)">Jaket Merah + Rambut Pirang (Rp 40.000)</button>
      <button class="primary-btn" onclick="changeOutfit(0x16a34a, 0x0f172a, 0x14110f)">Jaket Hijau Grove Street (Rp 40.000)</button>
      <button class="secondary-btn" onclick="closeAllModals()">Tutup [ESC]</button>
    </div>`;
  } else if (type === 'safehouse') {
    shopOverlay.innerHTML = `<div class="modal-card" style="border-color:#4ade80">
      <h2 style="color:#4ade80">SAFEHOUSE & PROPERTI BISNIS</h2>
      <p>Properti Dimiliki: ${state.businesses} (Profit: Rp ${(state.businesses * 25000).toLocaleString('id-ID')}/15dtk)</p>
      <button class="primary-btn" onclick="buyBusiness()">🏢 Beli Saham Properti Ruko (Rp 350.000)</button>
      <button class="primary-btn" onclick="saveAndHeal()">💾 Simpan Game & Pulihkan Darah (Gratis)</button>
      <button class="secondary-btn" onclick="closeAllModals()">Tutup [ESC]</button>
    </div>`;
  } else if (type === 'gym') {
    shopOverlay.innerHTML = `<div class="modal-card" style="border-color:#38bdf8">
      <h2 style="color:#38bdf8">GYM & BILLIARD CLUB</h2>
      <p>Level Otot & Kekuatan Pukulan: Lv.${state.muscle}</p>
      <button class="primary-btn" onclick="trainGym()">🏋️ Angkat Beban Naikkan Level Otot (Rp 30.000)</button>
      <button class="primary-btn" onclick="playBilliard()">🎱 Main Biliar Taruhan Meja (Rp 50.000)</button>
      <button class="secondary-btn" onclick="closeAllModals()">Tutup [ESC]</button>
    </div>`;
  } else if (type === 'blackmarket') {
    shopOverlay.innerHTML = `<div class="modal-card" style="border-color:#ef4444">
      <h2 style="color:#ef4444">☠️ BLACK MARKET PELABUHAN</h2>
      <button class="primary-btn" onclick="buyGun('sniper', 250000, 99)">Railgun Laser Diskon Gelap (Rp 250.000)</button>
      <button class="primary-btn" onclick="buyGun('armor', 60000, 0)">Rompi Anti-Peluru Militer (Rp 60.000)</button>
      <button class="secondary-btn" onclick="closeAllModals()">Tutup [ESC]</button>
    </div>`;
  } else {
    shopOverlay.innerHTML = `<div class="modal-card" style="border-color:#f97316">
      <h2 style="color:#f97316">AMMU-NATION</h2>
      <button class="primary-btn" onclick="buyGun('smg', 200000, 180)">Beli Micro SMG + 180 Peluru (Rp 200.000)</button>
      <button class="primary-btn" onclick="buyGun('shotgun', 350000, 60)">Beli Shotgun + 60 Peluru (Rp 350.000)</button>
      <button class="primary-btn" onclick="buyGun('sniper', 450000, 40)">Beli Railgun + 40 Peluru (Rp 450.000)</button>
      <button class="primary-btn" onclick="buyGun('armor', 100000, 0)">Full Health & Armor (Rp 100.000)</button>
      <button class="secondary-btn" onclick="closeAllModals()">Tutup [ESC]</button>
    </div>`;
  }
}

window.trainGym = () => {
  if (state.money >= 30000) {
    state.money -= 30000; state.muscle++; state.stamina = 100;
    player.scale.set(1 + state.muscle * 0.04, 1, 1 + state.muscle * 0.04);
    updateHUD(); closeAllModals(); showBanner(`OTOT NAIK KE LEVEL ${state.muscle}!`, '#38bdf8');
  }
};
window.playBilliard = () => {
  if (state.money >= 50000) {
    const win = Math.random() > 0.45;
    state.money += win ? 100000 : -50000;
    updateHUD(); closeAllModals();
    showBanner(win ? 'MENANG BILLIARD +Rp 100.000!' : 'KALAH BILLIARD -Rp 50.000', win ? '#4ade80' : '#ef4444');
  }
};
window.buyBusiness = () => {
  if (state.money >= 350000) { state.money -= 350000; state.businesses++; updateHUD(); openZoneMenu('safehouse'); }
};
window.saveAndHeal = () => {
  localStorage.setItem('km3d_save', JSON.stringify({ money: state.money, engine: state.engineLevel, businesses: state.businesses }));
  state.health = 100; state.hunger = 100; updateHUD(); closeAllModals(); showBanner('GAME TERSIMPAN & DARAH PENUH!', '#4ade80');
};
window.upgradeCar = (kind) => {
  const v = state.activeVehicle || mainCar;
  if (kind === 'engine' && state.money >= 150000) { state.money -= 150000; state.engineLevel++; }
  if (kind === 'nitro' && state.money >= 200000) { state.money -= 200000; state.hasNitro = true; }
  if (kind === 'armor' && state.money >= 250000) { state.money -= 250000; state.hasArmorCar = true; v.userData.flatTire = false; }
  if (kind === 'repair' && state.money >= 50000) {
    state.money -= 50000; v.userData.hp = 100; v.userData.fuel = 100; v.userData.dirt = 0; v.userData.flatTire = false;
    v.userData.paintMat.color.setHex(v.userData.baseColor);
  }
  updateHUD(); openZoneMenu('garage');
};
window.paintActiveCar = (hex) => {
  if (state.money >= 50000) {
    state.money -= 50000;
    const v = state.activeVehicle || mainCar;
    v.userData.baseColor = hex; v.userData.paintMat.color.setHex(hex); updateHUD();
  }
};
window.changeOutfit = (shirtHex, pantsHex, hairHex) => {
  if (state.money >= 40000) {
    state.money -= 40000; player.userData.shirtMat.color.setHex(shirtHex); player.userData.pantsMat.color.setHex(pantsHex);
    if (hairHex) player.userData.hairMat.color.setHex(hairHex);
    updateHUD(); closeAllModals(); showBanner('PENAMPILAN BARU!', '#f472b6');
  }
};
window.buyGun = (w, cost, ammo) => {
  if (state.money < cost) return;
  state.money -= cost;
  if (w === 'armor') { state.health = 100; state.armor = 100; } else { state.weapon = w; state.ammo = ammo; }
  updateHUD(); openZoneMenu('gun');
};
window.closeAllModals = closeAllModals;

// === 13. FULL MAP ===
const fullMapCanvas = document.getElementById('fullmap-canvas');
const fmCtx = fullMapCanvas.getContext('2d');
function renderFullMap() {
  fmCtx.fillStyle = '#090d16'; fmCtx.fillRect(0, 0, 440, 440);
  fmCtx.fillStyle = '#0369a1'; fmCtx.fillRect(0, 395, 440, 45);
  fmCtx.fillRect(285, 0, 10, 440);
  fmCtx.fillStyle = '#334155'; fmCtx.fillRect(405, 130, 20, 180);
  fmCtx.strokeStyle = '#1e293b';
  for (let i = 0; i <= 440; i += 32) {
    fmCtx.beginPath(); fmCtx.moveTo(i, 0); fmCtx.lineTo(i, 440); fmCtx.stroke();
    fmCtx.beginPath(); fmCtx.moveTo(0, i); fmCtx.lineTo(440, i); fmCtx.stroke();
  }
  const dot = (wx, wz, col, r = 6) => {
    fmCtx.fillStyle = col; fmCtx.beginPath(); fmCtx.arc(220 + wx * 0.42, 220 + wz * 0.42, r, 0, 6.28); fmCtx.fill();
  };
  dot(55, 0, '#c084fc', 6); dot(-55, 0, '#f97316', 6); dot(110, 0, '#4ade80', 6); dot(-110, 0, '#22d3ee', 6);
  dot(0, 55, '#f472b6', 6); dot(0, -55, '#facc15', 6); dot(55, 55, '#38bdf8', 5); dot(-435, 65, '#ef4444', 6);
  dot(targetRing.position.x, targetRing.position.z, '#38bdf8', 7);
  if (state.waypoint) dot(state.waypoint.x, state.waypoint.z, '#facc15', 7);
  const p = state.activeVehicle ? state.activeVehicle.position : player.position;
  dot(p.x, p.z, '#ffffff', 6);
}

fullMapCanvas.addEventListener('click', (e) => {
  const rect = fullMapCanvas.getBoundingClientRect();
  state.waypoint = new THREE.Vector3((e.clientX - rect.left - 220) / 0.42, 0, (e.clientY - rect.top - 220) / 0.42);
  renderFullMap();
});
document.getElementById('radar-wrap').addEventListener('click', () => {
  if (document.getElementById('main-menu-screen')) return;
  state.mapOpen = true; document.exitPointerLock(); document.getElementById('fullmap-modal').style.display = 'flex'; renderFullMap();
});
document.getElementById('gfx-quality').addEventListener('change', (e) => (renderer.shadowMap.enabled = e.target.value === 'high'));
document.getElementById('cam-sens').addEventListener('input', (e) => (state.camSens = Number(e.target.value) * 0.001));
document.getElementById('resume-btn').addEventListener('click', closeAllModals);
document.getElementById('reset-pos-btn').addEventListener('click', () => {
  player.position.set(0, 0, 6); state.activeVehicle = null; player.visible = true; closeAllModals();
});

// === 14. MOBILE VIRTUAL JOYSTICK ===
if (window.innerWidth <= 900 || 'ontouchstart' in window) {
  const touchHud = document.createElement('div');
  touchHud.style.cssText = 'position:fixed; bottom:18px; left:18px; right:18px; display:flex; justify-content:space-between; pointer-events:none; z-index:25;';
  touchHud.innerHTML = `
    <div style="display:grid; grid-template-columns:repeat(3,48px); gap:6px; pointer-events:auto;">
      <div></div><button id="t-up" style="height:48px;border-radius:12px;background:rgba(15,23,42,0.75);color:#fff;border:1px solid #38bdf8;">▲</button><div></div>
      <button id="t-left" style="height:48px;border-radius:12px;background:rgba(15,23,42,0.75);color:#fff;border:1px solid #38bdf8;">◀</button>
      <button id="t-down" style="height:48px;border-radius:12px;background:rgba(15,23,42,0.75);color:#fff;border:1px solid #38bdf8;">▼</button>
      <button id="t-right" style="height:48px;border-radius:12px;background:rgba(15,23,42,0.75);color:#fff;border:1px solid #38bdf8;">▶</button>
    </div>
    <div style="display:flex; gap:8px; align-items:flex-end; pointer-events:auto;">
      <button id="t-shoot" style="width:56px;height:56px;border-radius:50%;background:#ef4444;color:#fff;border:none;font-weight:bold;">🔫</button>
      <button id="t-car" style="width:56px;height:56px;border-radius:50%;background:#38bdf8;color:#0f172a;border:none;font-weight:bold;">🚗</button>
      <button id="t-jump" style="width:56px;height:56px;border-radius:50%;background:#facc15;color:#0f172a;border:none;font-weight:bold;">⬆</button>
    </div>`;
  document.body.appendChild(touchHud);
  const bindHold = (id, code) => {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', (e) => { e.preventDefault(); keys[code] = true; });
    el.addEventListener('touchend', (e) => { e.preventDefault(); keys[code] = false; });
  };
  bindHold('t-up', 'KeyW'); bindHold('t-down', 'KeyS'); bindHold('t-left', 'KeyA'); bindHold('t-right', 'KeyD'); bindHold('t-jump', 'Space');
  document.getElementById('t-car').addEventListener('touchstart', (e) => { e.preventDefault(); toggleVehicle(); });
  document.getElementById('t-shoot').addEventListener('touchstart', (e) => { e.preventDefault(); shoot(); });
}

// === 15. PARTICLES, SKID MARKS, VEHICLE-TO-VEHICLE COLLISION, SHOOTING & CONTROLS ===
const keys = {};
let lastShot = 0, mouseDown = false, wasAccelerating = false;
const bullets = [], particles = [], skidMarks = [];

function spawnParticle(pos, col, size, vel, life = 24) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(size, 6, 6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.78 }));
  s.position.copy(pos); s.userData = { vel, life }; scene.add(s); particles.push(s);
}

function addSkidMark(pos, heading) {
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.75), new THREE.MeshBasicMaterial({ color: 0x090d16, transparent: true, opacity: 0.65 }));
  mark.rotation.x = -Math.PI / 2; mark.rotation.z = heading;
  mark.position.set(pos.x, pos.y + 0.03, pos.z);
  scene.add(mark); skidMarks.push(mark);
  if (skidMarks.length > 180) scene.remove(skidMarks.shift());
}

// Vehicle-to-Vehicle Physical Collision & Bounce Solver
function resolveVehicleCollisions(movingVeh) {
  if (movingVeh.position.y > 4) return;
  const rA = movingVeh.userData.colRadius || 2.0;

  for (const other of allSolidVehicles) {
    if (other === movingVeh || other.position.y > 4) continue;
    if (movingVeh.userData.towedCar === other) continue;

    const rB = other.userData.colRadius || 2.0;
    const dx = movingVeh.position.x - other.position.x;
    const dz = movingVeh.position.z - other.position.z;
    const dist = Math.hypot(dx, dz);
    const minDist = rA + rB;

    if (dist > 0.001 && dist < minDist) {
      const overlap = minDist - dist;
      const nx = dx / dist;
      const nz = dz / dist;

      // Separate both vehicles so they never pass through each other
      movingVeh.position.x += nx * overlap * 0.6;
      movingVeh.position.z += nz * overlap * 0.6;
      other.position.x -= nx * overlap * 0.4;
      other.position.z -= nz * overlap * 0.4;

      const impactSpd = Math.abs(movingVeh.userData.speed || movingVeh.userData.aiSpeed || 0);
      if (impactSpd > 0.15) {
        // Transfer momentum / knockback to other car
        other.position.x -= nx * Math.min(1.4, impactSpd * 1.3);
        other.position.z -= nz * Math.min(1.4, impactSpd * 1.3);
        if (other.userData.aiSpeed) other.userData.aiSpeed = 0.05;

        if (state.activeVehicle === movingVeh) {
          state.shake = Math.min(0.32, impactSpd * 0.28);
          movingVeh.userData.speed *= 0.45;
          if (!state.hasArmorCar && impactSpd > 0.4) {
            movingVeh.userData.hp = Math.max(10, movingVeh.userData.hp - Math.round(impactSpd * 10));
            if (movingVeh.userData.hp < 35) movingVeh.userData.flatTire = true;
          }
          playTone(85, 'sawtooth', 0.22, 0.16, 40);
          for (let sp = 0; sp < 4; sp++) {
            spawnParticle(
              new THREE.Vector3((movingVeh.position.x + other.position.x) / 2, 0.8, (movingVeh.position.z + other.position.z) / 2),
              0xfacc15, 0.16, new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.12, (Math.random() - 0.5) * 0.25), 14
            );
          }
        }
      }
    }
  }
}

function shoot() {
  if (state.dead || state.activeVehicle || state.menuOpen || state.paused || state.mapOpen || state.photoMode) return;
  const w = weaponsData[state.weapon];
  if (Date.now() - lastShot < w.rate) return;
  lastShot = Date.now();
  player.rotation.y = state.camYaw;

  if (state.weapon === 'fist') {
    state.meleeStep = (state.meleeStep + 1) % 3;
    playTone(150 + state.meleeStep * 40, 'triangle', 0.12, 0.12, 60);
    if (state.meleeStep === 0) player.userData.rArm.up.rotation.x = Math.PI / 1.8;
    else if (state.meleeStep === 1) player.userData.lArm.up.rotation.x = Math.PI / 1.8;
    else player.userData.rLeg.up.rotation.x = Math.PI / 2.1;

    npcs.forEach(n => {
      if (n.userData.alive && n.position.distanceTo(player.position) < 2.4) {
        n.userData.alive = false; n.rotation.x = 1.57;
        n.userData.knockVel.set(-Math.sin(state.camYaw) * (0.35 + state.muscle * 0.1), 0, -Math.cos(state.camYaw) * (0.35 + state.muscle * 0.1));
        spawnLoot(n.position); showBanner('KNOCKOUT COMBO!', '#facc15');
      }
    });
    return;
  }

  state.shake = 0.14;
  if (state.ammo !== Infinity) {
    state.ammo--; if (state.ammo <= 0) { state.weapon = 'pistol'; state.ammo = Infinity; }
    updateHUD();
  }
  playTone(state.weapon === 'sniper' ? 920 : 540, 'square', 0.09, 0.09, 140);
  player.userData.rArm.up.rotation.x = Math.PI / 2.2;

  const muzzlePos = player.position.clone().add(new THREE.Vector3(-Math.sin(state.camYaw) * 0.8, 1.5, -Math.cos(state.camYaw) * 0.8));
  spawnParticle(muzzlePos, 0xfef08a, 0.22, new THREE.Vector3(0, 0.02, 0), 4);
  npcs.forEach(n => { if (n.userData.alive && n.position.distanceTo(player.position) < 28) n.userData.panic = 140; });

  for (let i = 0; i < w.pellets; i++) {
    const spread = w.pellets > 1 ? (i - 2) * 0.08 : 0;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    b.position.copy(muzzlePos);
    const dir = new THREE.Vector3(-Math.sin(state.camYaw + spread), 0, -Math.cos(state.camYaw + spread)).normalize();
    b.userData = { vel: dir.multiplyScalar(3.2), life: 55, dmg: w.dmg };
    scene.add(b); bullets.push(b);
  }
}

function toggleVehicle() {
  if (state.activeVehicle) {
    player.visible = true;
    player.position.copy(state.activeVehicle.position).add(new THREE.Vector3(2.8, 0, 0));
    if (player.position.y > 10) player.userData.parachute.visible = true;
    state.camYaw = state.activeVehicle.userData.heading;
    state.activeVehicle = null;
    playTone(180, 'sine', 0.15, 0.08);
  } else {
    for (const v of vehicles) {
      if (player.position.distanceTo(v.position) < 5.2) {
        state.activeVehicle = v;
        v.userData.heading = v.rotation.y;
        state.camYaw = v.rotation.y;
        player.visible = false; player.userData.parachute.visible = false;
        playTone(140, 'sawtooth', 0.35, 0.1, 260);
        break;
      }
    }
  }
}

window.addEventListener('keydown', (e) => {
  if (document.getElementById('main-menu-screen')) return;
  if (!state.audioStarted) { state.audioStarted = true; startRadioStation(0); }
  keys[e.code] = true;
  if (e.code === 'Escape') {
    if (state.photoMode) { state.photoMode = false; showBanner('PHOTO MODE OFF', '#38bdf8'); }
    else if (state.menuOpen || state.mapOpen || state.paused) closeAllModals();
    else { state.paused = true; document.exitPointerLock(); document.getElementById('pause-modal').style.display = 'flex'; }
  }
  if (e.code === 'KeyV') {
    state.photoMode = !state.photoMode;
    showBanner(state.photoMode ? '📸 PHOTO MODE AKTIF (WASD GERAK KAMERA, ESC KELUAR)' : 'PHOTO MODE NONAKTIF', '#f472b6');
  }
  if (e.code === 'Digit1') { state.weapon = 'fist'; state.ammo = Infinity; player.userData.gun.visible = false; updateHUD(); }
  if (e.code === 'Digit2') { state.weapon = 'pistol'; state.ammo = Infinity; player.userData.gun.visible = true; updateHUD(); }
  if (e.code === 'KeyP' && !state.dead && !state.menuOpen) openPhoneMenu();
  if (e.code === 'KeyM' && !state.menuOpen && !state.paused) {
    if (state.mapOpen) closeAllModals();
    else { state.mapOpen = true; document.exitPointerLock(); document.getElementById('fullmap-modal').style.display = 'flex'; renderFullMap(); }
  }
  if (e.code === 'KeyC' && !state.dead) {
    state.camMode = (state.camMode + 1) % 4;
    showBanner(['KAMERA: DEKAT', 'KAMERA: JAUH', 'KAMERA: COCKPIT FIRST-PERSON', 'KAMERA: KLASIK ATAS'][state.camMode], '#38bdf8');
  }
  if (e.code === 'KeyH' && state.activeVehicle) {
    if (state.activeVehicle.userData.type === 'truck' || state.activeVehicle.userData.type === 'tow') playTeloletHorn();
    else playTone(320, 'sawtooth', 0.28, 0.14);
  }
  if (e.code === 'KeyT' && state.activeVehicle && state.activeVehicle.userData.type === 'tow') {
    const tow = state.activeVehicle;
    if (tow.userData.towedCar) {
      tow.userData.towedCar = null; showBanner('MOBIL DEREK DILEPAS', '#facc15');
    } else {
      const target = vehicles.find(c => c !== tow && c.position.distanceTo(tow.position) < 9);
      if (target) { tow.userData.towedCar = target; showBanner('MOBIL BERHASIL DIKAIT DEREK!', '#4ade80'); }
    }
  }
  if (e.code === 'KeyL' && state.activeVehicle && state.activeVehicle.userData.headSpot) {
    const sp = state.activeVehicle.userData.headSpot; sp.intensity = sp.intensity > 0 ? 0 : 2.8;
  }
  if (e.code === 'KeyF' && !state.dead && !state.menuOpen) toggleVehicle();
  if (e.code === 'Space' && !state.activeVehicle && state.grounded && state.stamina >= 15) {
    state.vy = 0.24; state.grounded = false; state.stamina -= 15; playTone(190, 'sine', 0.14, 0.08, 320);
  }
  if (e.code === 'KeyB' && !state.dead) {
    const p = state.activeVehicle ? state.activeVehicle.position : player.position;
    if (p.distanceTo(garageZone.position) < 7) openZoneMenu('garage');
    else if (p.distanceTo(gunShopZone.position) < 7) openZoneMenu('gun');
    else if (p.distanceTo(boutiqueZone.position) < 7) openZoneMenu('boutique');
    else if (p.distanceTo(safehouseZone.position) < 7) openZoneMenu('safehouse');
    else if (p.distanceTo(gymZone.position) < 7) openZoneMenu('gym');
    else if (p.distanceTo(blackMarketZone.position) < 7) openZoneMenu('blackmarket');
    else if (p.distanceTo(gasStationZone.position) < 7 && state.activeVehicle && state.money >= 20000) {
      state.money -= 20000; state.activeVehicle.userData.fuel = 100; updateHUD(); showBanner('TANGKI BENSIN PENUH!', '#facc15');
    } else if (p.distanceTo(restoZone.position) < 7 && state.money >= 25000) {
      state.money -= 25000; state.health = 100; state.hunger = 100; updateHUD(); showBanner('KENYANG & DARAH PENUH!', '#22d3ee');
    } else {
      for (const atm of atmLocations) {
        if (p.distanceTo(atm) < 5 && state.atmCooldown <= 0) {
          state.money += 150000; state.atmCooldown = 25; updateHUD(); showBanner('TARIK TUNAI ATM +Rp 150.000', '#4ade80'); break;
        }
      }
    }
  }
  if (e.code === 'KeyR') { state.radioIdx++; startRadioStation(state.radioIdx); }
});
window.addEventListener('keyup', (e) => (keys[e.code] = false));
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) {
    state.camYaw -= e.movementX * state.camSens;
    state.camPitch = Math.max(-0.5, Math.min(1.1, state.camPitch + e.movementY * state.camSens));
  }
});
canvas.addEventListener('mousedown', (e) => {
  if (document.getElementById('main-menu-screen')) return;
  if (!state.audioStarted) { state.audioStarted = true; startRadioStation(0); }
  if (state.menuOpen || state.mapOpen || state.paused) return;
  if (document.pointerLockElement !== canvas) { canvas.requestPointerLock(); return; }
  if (e.button === 0) { mouseDown = true; shoot(); }
});
window.addEventListener('mouseup', () => (mouseDown = false));

document.getElementById('respawn-btn').addEventListener('click', () => {
  state.money = Math.max(0, state.money - 100000); state.health = 100; state.armor = 100; state.hunger = 100; state.wanted = 0; state.dead = false;
  copOfficers.forEach(c => { c.visible = false; c.userData.active = false; });
  player.position.set(0, 0, 6); player.visible = true; state.activeVehicle = null;
  document.getElementById('wasted-screen').style.display = 'none'; updateHUD();
});

// === 16. COLLISION, RADAR & TIMERS ===
function resolveCollision(desired, radius) {
  const res = desired.clone();
  res.x = Math.max(-480, Math.min(480, res.x));
  res.z = Math.max(-480, Math.min(560, res.z));
  for (const b of colliders) {
    const minX = b.x - b.hw - radius, maxX = b.x + b.hw + radius;
    const minZ = b.z - b.hd - radius, maxZ = b.z + b.hd + radius;
    if (res.x > minX && res.x < maxX && res.z > minZ && res.z < maxZ) {
      const pL = Math.abs(res.x - minX), pR = Math.abs(maxX - res.x), pT = Math.abs(res.z - minZ), pB = Math.abs(maxZ - res.z);
      const m = Math.min(pL, pR, pT, pB);
      if (m === pL) res.x = minX; else if (m === pR) res.x = maxX; else if (m === pT) res.z = minZ; else res.z = maxZ;
    }
  }
  return res;
}

const radarCtx = document.getElementById('radar').getContext('2d');
function drawRadar(pos, navTarget) {
  radarCtx.fillStyle = '#090d16'; radarCtx.fillRect(0, 0, 150, 150);
  const s = 0.35, cx = 75, cy = 75;
  radarCtx.strokeStyle = '#38bdf8'; radarCtx.lineWidth = 2; radarCtx.setLineDash([4, 4]);
  radarCtx.beginPath(); radarCtx.moveTo(cx, cy); radarCtx.lineTo(cx + (navTarget.x - pos.x) * s, cy + (navTarget.z - pos.z) * s); radarCtx.stroke();
  radarCtx.setLineDash([]);

  const mark = (wx, wz, col, r = 4) => { radarCtx.fillStyle = col; radarCtx.beginPath(); radarCtx.arc(cx + (wx - pos.x) * s, cy + (wz - pos.z) * s, r, 0, 6.28); radarCtx.fill(); };
  mark(55, 0, '#c084fc'); mark(-55, 0, '#f97316'); mark(110, 0, '#4ade80'); mark(-110, 0, '#22d3ee');
  mark(0, 55, '#f472b6'); mark(0, -55, '#facc15'); mark(55, 55, '#38bdf8');
  mark(targetRing.position.x, targetRing.position.z, '#38bdf8', 5);
  if (state.waypoint) mark(state.waypoint.x, state.waypoint.z, '#facc15', 5);
  if (state.wanted > 0) mark(policeCar.position.x, policeCar.position.z, Date.now() % 350 < 175 ? '#ef4444' : '#3b82f6', 4.5);
  mark(pos.x, pos.z, '#ffffff', 4);
}

startMission();
let tickSec = 0, adIdx = 0;
setInterval(() => {
  if (state.dead || state.paused || state.menuOpen || state.mapOpen || state.photoMode) return;
  tickSec++;
  if (state.atmCooldown > 0) state.atmCooldown--;

  state.hunger = Math.max(0, state.hunger - 0.35);
  if (state.hunger <= 0 && tickSec % 3 === 0) {
    state.health = Math.max(10, state.health - 1); updateHUD();
  }

  if (tickSec % 6 === 0) {
    adIdx++;
    digitalBillboards.forEach((mat, i) => (mat.map = adTextures[(adIdx + i) % adTextures.length]));
  }

  state.stockPrice = Math.max(4000, Math.round(state.stockPrice + (Math.random() - 0.48) * 900));
  if (tickSec % 15 === 0 && state.businesses > 0) {
    const income = state.businesses * 25000;
    state.money += income; updateHUD();
    showBanner(`PROFIT PROPERTI +Rp ${income.toLocaleString('id-ID')}`, '#4ade80');
  }

  if (tickSec % 8 === 0) {
    state.trafficGreen = !state.trafficGreen;
    trafficLights.forEach(tl => {
      tl.red.material.color.setHex(state.trafficGreen ? 0x334155 : 0xef4444);
      tl.grn.material.color.setHex(state.trafficGreen ? 0x22c55e : 0x334155);
    });
  }

  if (state.wanted > 0 && state.wantedCooldown > 0) {
    state.wantedCooldown--;
    if (state.wantedCooldown === 0) {
      state.wanted = Math.max(0, state.wanted - 1); updateHUD();
      if (state.wanted === 0) {
        copOfficers.forEach(c => { c.visible = false; c.userData.active = false; });
        showBanner('BERHASIL LOLOS DARI POLISI!', '#4ade80');
      }
    }
  }
  missionTimer--;
  const el = document.getElementById('m-timer');
  if (el) el.textContent = Math.max(0, missionTimer);
  if (missionTimer <= 0) startMission();
}, 1000);

// === 17. MAIN ANIMATION LOOP ===
let etleCooldown = 0;
function animate() {
  requestAnimationFrame(animate);

  if (document.getElementById('main-menu-screen')) {
    const t = Date.now() * 0.00035;
    camera.position.set(Math.sin(t) * 28, 13, Math.cos(t) * 28);
    camera.lookAt(0, 2, 0);
    renderer.render(scene, camera);
    return;
  }

  if (state.dead || state.paused || state.menuOpen || state.mapOpen) return;

  if (state.photoMode) {
    if (keys['KeyW']) { camera.position.x -= Math.sin(state.camYaw) * 0.4; camera.position.z -= Math.cos(state.camYaw) * 0.4; }
    if (keys['KeyS']) { camera.position.x += Math.sin(state.camYaw) * 0.4; camera.position.z += Math.cos(state.camYaw) * 0.4; }
    if (keys['Space']) camera.position.y += 0.3;
    if (keys['ControlLeft']) camera.position.y = Math.max(0.5, camera.position.y - 0.3);
    camera.lookAt(camera.position.x - Math.sin(state.camYaw) * 10, camera.position.y - state.camPitch * 8, camera.position.z - Math.cos(state.camYaw) * 10);
    renderer.render(scene, camera);
    return;
  }

  if (mouseDown && state.weapon === 'smg') shoot();
  if (etleCooldown > 0) etleCooldown--;

  updateEngineSound(state.activeVehicle);

  state.gameTime = (state.gameTime + 0.001) % 24;
  const hrs = Math.floor(state.gameTime), mins = Math.floor((state.gameTime % 1) * 60);
  document.getElementById('clock').textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const night = hrs >= 19 || hrs <= 5;
  const stormy = state.weather !== 'clear';

  skyMat.uniforms.topColor.value.setHex(stormy ? 0x1e293b : night ? 0x0f172a : 0x0369a1);
  skyMat.uniforms.bottomColor.value.setHex(stormy ? 0x334155 : night ? 0x1e293b : 0xfb923c);
  scene.fog.color.setHex(stormy ? 0x1e293b : night ? 0x111827 : 0x334155);
  sunLight.intensity = stormy ? 0.65 : night ? 0.55 : 1.75;
  cityFollowLight.intensity = night || stormy ? 1.7 : 0.4;
  celestialOrb.material.color.setHex(night ? 0xe2e8f0 : 0xfef08a);
  streetBulbs.forEach(b => b.color.setHex(night || stormy ? 0xfef08a : 0x64748b));

  const activePos = state.activeVehicle ? state.activeVehicle.position : player.position;

  if (stormy) {
    const posArr = rainPoints.geometry.attributes.position.array;
    for (let i = 0; i < posArr.length; i += 3) {
      posArr[i + 1] -= 0.95;
      if (posArr[i + 1] < 0) {
        posArr[i] = activePos.x + (Math.random() - 0.5) * 140;
        posArr[i + 1] = 52;
        posArr[i + 2] = activePos.z + (Math.random() - 0.5) * 140;
      }
    }
    rainPoints.geometry.attributes.position.needsUpdate = true;
    if (state.weather === 'storm' && Math.random() < 0.004) {
      sunLight.intensity = 6.5; playThunder();
    }
  }

  pigeons.forEach(b => {
    if (!b.userData.flying && b.position.distanceTo(activePos) < 8) {
      b.userData.flying = true; b.userData.vy = 0.14 + Math.random() * 0.08;
    }
    if (b.userData.flying) {
      b.position.x += b.userData.vx; b.position.y += b.userData.vy; b.position.z += b.userData.vz;
      if (b.position.y > 45) { b.userData.flying = false; b.position.set(-22 + (Math.random() - 0.5) * 14, 0.25, 22 + (Math.random() - 0.5) * 14); }
    }
  });

  ocean.position.y = -0.35 + Math.sin(Date.now() * 0.002) * 0.12;
  clouds.forEach(c => { c.position.x += 0.035; if (c.position.x > 420) c.position.x = -420; });
  const wind = Math.sin(Date.now() * 0.002) * (stormy ? 0.12 : 0.05);
  palmLeaves.forEach(c => (c.rotation.z = wind));

  if (Math.random() < 0.45) {
    spawnParticle(new THREE.Vector3(-22, 2.7, 22), 0x7dd3fc, 0.14, new THREE.Vector3((Math.random() - 0.5) * 0.12, 0.12, (Math.random() - 0.5) * 0.12), 22);
  }

  targetRing.rotation.z += 0.04;
  const speedo = document.getElementById('speedo-box');

  // Traffic AI + Vehicle Collision
  const illegalRaceTime = hrs === 22 || hrs === 23;
  trafficCars.forEach(tc => {
    if (state.activeVehicle === tc) return;
    if (tc.userData.aiSpeed < 0.24) tc.userData.aiSpeed += 0.003; // Recover speed after being bumped
    const stopAtRed = !illegalRaceTime && !state.trafficGreen && trafficLights.some(tl => tl.pos.distanceTo(tc.position) < 16);
    if (stopAtRed) return;
    const nextT = tc.position.clone();
    const spd = illegalRaceTime ? 0.52 : tc.userData.aiSpeed;
    nextT.x -= Math.sin(tc.userData.heading) * spd;
    nextT.z -= Math.cos(tc.userData.heading) * spd;
    const resT = resolveCollision(nextT, 1.8);
    if (resT.distanceTo(nextT) > 0.05 || Math.abs(resT.x) > 260 || Math.abs(resT.z) > 260) {
      tc.userData.heading += Math.PI / 2; tc.rotation.y = tc.userData.heading;
    } else {
      tc.position.copy(resT); tc.userData.wheels.forEach(w => (w.rotation.x -= 0.18));
      resolveVehicleCollisions(tc);
    }
  });

  if (state.activeVehicle) {
    const v = state.activeVehicle, ud = v.userData;
    speedo.style.display = 'block';
    const hasFuel = ud.fuel > 0;
    const nitroOn = state.hasNitro && keys['ShiftLeft'] && hasFuel;
    const boost = hasFuel ? (state.engineLevel - 1) * 0.2 + (nitroOn ? 0.45 : 0) : 0;
    const maxSpd = hasFuel ? (ud.type === 'plane' ? 1.85 : ud.type === 'bike' ? 1.28 : 1.15) + boost : 0.25;

    if (!state.trafficGreen && Math.abs(ud.speed) > 0.55 && etleCooldown <= 0 && trafficLights.some(tl => tl.pos.distanceTo(v.position) < 9)) {
      etleCooldown = 300;
      state.money = Math.max(0, state.money - 25000); updateHUD();
      showBanner('📸 TILANG ETLE TEROBOS LAMPU MERAH -Rp 25.000', '#ef4444');
    }

    if (keys['KeyW']) {
      ud.speed = Math.min(ud.speed + 0.036, maxSpd); ud.fuel = Math.max(0, ud.fuel - 0.015);
      ud.dirt = Math.min(100, ud.dirt + 0.02);
      if (ud.dirt > 60) ud.paintMat.color.lerp(new THREE.Color(0x57534e), 0.005);
      wasAccelerating = true;
    } else {
      if (wasAccelerating && state.engineLevel > 1 && ud.speed > 0.65) {
        playTurboBlowOff(); playBackfirePop();
        spawnParticle(v.position.clone().add(new THREE.Vector3(Math.sin(ud.heading) * 2.4, 0.45, Math.cos(ud.heading) * 2.4)), 0xf97316, 0.26, new THREE.Vector3(0, 0.02, 0), 6);
      }
      wasAccelerating = false;
      if (keys['KeyS']) ud.speed = Math.max(ud.speed - 0.036, -0.45);
      else ud.speed *= 0.96;
    }

    if (nitroOn && ud.speed > 0.5) {
      spawnParticle(v.position.clone().add(new THREE.Vector3(Math.sin(ud.heading) * 2.4, 0.45, Math.cos(ud.heading) * 2.4)), 0x38bdf8, 0.22, new THREE.Vector3(0, 0.03, 0), 8);
    }
    if (ud.tailBar) ud.tailBar.material.color.setHex(keys['KeyS'] || keys['Space'] ? 0xff0000 : 0x7f1d1d);
    if (ud.hp < 45) {
      fireTargetPos = v.position.clone();
      if (Math.random() < 0.35) spawnParticle(v.position.clone().add(new THREE.Vector3(0, 1.1, -1.5)), 0x1e293b, 0.28, new THREE.Vector3(0, 0.12, 0), 28);
    }

    if ((stormy || puddles.some(pd => pd.position.distanceTo(v.position) < 4)) && Math.abs(ud.speed) > 0.3 && Math.random() < 0.4) {
      spawnParticle(v.position.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xbae6fd, 0.18, new THREE.Vector3((Math.random() - 0.5) * 0.14, 0.1, (Math.random() - 0.5) * 0.14), 14);
    }

    const drifting = keys['Space'] && ud.type !== 'heli' && ud.type !== 'plane' && Math.abs(ud.speed) > 0.4;
    let steer = 0;
    if (Math.abs(ud.speed) > 0.02 || ud.type === 'heli') {
      const dir = ud.speed >= 0 ? 1 : -1;
      const pull = ud.flatTire ? 0.014 : 0;
      if (keys['KeyA']) { ud.heading += ((drifting ? 0.062 : 0.038) + pull) * dir; steer = 1; }
      if (keys['KeyD']) { ud.heading -= ((drifting ? 0.062 : 0.038) - pull) * dir; steer = -1; }
    }

    if (ud.frontFork) ud.frontFork.rotation.y = steer * 0.28;
    if ((ud.type === 'car' || ud.type === 'traffic') && ud.wheels.length >= 2) {
      ud.wheels[0].rotation.y = steer * 0.28; ud.wheels[1].rotation.y = steer * 0.28;
    }

    let diff = ud.heading - state.camYaw;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    state.camYaw += diff * 0.07;

    ud.drift += ((drifting ? steer * 0.38 : 0) - ud.drift) * 0.15;
    v.rotation.y = ud.heading + ud.drift;
    ud.bodyRoll.rotation.z = -steer * (ud.type === 'bike' || ud.type === 'plane' ? 0.34 : 0.08);
    ud.wheels.forEach(w => (w.rotation.x -= ud.speed * 0.85));

    if (drifting && steer !== 0) {
      addSkidMark(v.position, ud.heading);
      spawnParticle(v.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xe2e8f0, 0.24, new THREE.Vector3((Math.random() - 0.5) * 0.08, 0.06, (Math.random() - 0.5) * 0.08));
      if (Math.random() < 0.25) playTone(165, 'sawtooth', 0.09, 0.03);
      state.driftScore += 15;
    } else if (state.driftScore > 200) {
      const bonus = Math.floor(state.driftScore * 50); state.money += bonus;
      if (bonus > state.bestDrift) state.bestDrift = bonus;
      updateHUD(); showBanner(`DRIFT COMBO +Rp ${bonus.toLocaleString('id-ID')}`, '#38bdf8'); state.driftScore = 0;
    } else state.driftScore = 0;

    if (ud.type === 'heli') {
      ud.rotor.rotation.y += 0.52;
      if (ud.tailRotor) ud.tailRotor.rotation.x += 0.65;
      ud.bodyRoll.rotation.x = -ud.speed * 0.16;
      if (keys['Space']) v.position.y = Math.min(65, v.position.y + 0.35);
      else if (keys['ControlLeft']) v.position.y = Math.max(0, v.position.y - 0.35);
    } else if (ud.type === 'plane') {
      if (ud.propeller) ud.propeller.rotation.z += 0.65;
      if (ud.speed > 0.7 && keys['Space']) v.position.y = Math.min(75, v.position.y + 0.32);
      else if (v.position.y > 0 && (keys['ControlLeft'] || ud.speed < 0.6)) v.position.y = Math.max(0, v.position.y - 0.22);
    }

    const next = v.position.clone();
    next.x -= Math.sin(ud.heading) * ud.speed;
    next.z -= Math.cos(ud.heading) * ud.speed;

    if (ud.type === 'boat') {
      if (isInWater(next.x, next.z)) {
        next.y = -0.25 + Math.sin(Date.now() * 0.004) * 0.08;
        v.position.copy(next);
      }
    } else {
      const resolved = v.position.y > 9 ? next : resolveCollision(next, 1.8);
      if (resolved.distanceTo(next) > 0.08 && Math.abs(ud.speed) > 0.45) {
        state.shake = 0.24;
        if (!state.hasArmorCar) {
          ud.hp = Math.max(10, ud.hp - 12);
          if (ud.hp < 35) ud.flatTire = true;
        }
        ud.speed *= 0.6; playTone(95, 'sawtooth', 0.22, 0.14);
      }
      if ((ud.type !== 'heli' && ud.type !== 'plane') || v.position.y <= 9) {
        resolved.y = getGroundHeight(resolved.x, resolved.z);
      }
      v.position.copy(resolved);
      resolveVehicleCollisions(v);
    }

    if (ud.type === 'tow' && ud.towedCar) {
      const targetPos = v.position.clone().add(new THREE.Vector3(Math.sin(ud.heading) * 6.5, 0, Math.cos(ud.heading) * 6.5));
      ud.towedCar.position.lerp(targetPos, 0.2);
      ud.towedCar.rotation.y = ud.heading;
    }

    player.position.copy(v.position);
    speedo.textContent = `${Math.round(Math.abs(ud.speed) * 145)} KM/H | FUEL ${Math.round(ud.fuel)}% | HP ${Math.round(ud.hp)}%`;
  } else {
    speedo.style.display = 'none';
    const move = new THREE.Vector3();
    if (keys['KeyW']) move.z -= 1; if (keys['KeyS']) move.z += 1;
    if (keys['KeyA']) move.x -= 1; if (keys['KeyD']) move.x += 1;

    const inWater = isInWater(player.position.x, player.position.z);
    if (move.length() > 0) {
      const sprint = keys['ShiftLeft'] && state.stamina > 2;
      state.stamina = sprint ? Math.max(0, state.stamina - 0.35) : Math.min(100, state.stamina + 0.2);

      move.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), state.camYaw);
      const nextP = resolveCollision(player.position.clone().addScaledVector(move, inWater ? 0.16 : sprint ? 0.38 : 0.22), 0.65);
      player.position.x = nextP.x; player.position.z = nextP.z;

      const targetYaw = Math.atan2(-move.x, -move.z);
      let rotDiff = targetYaw - player.rotation.y;
      while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
      while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
      player.rotation.y += rotDiff * 0.22;

      if (keys['KeyA']) state.camYaw += 0.018;
      if (keys['KeyD']) state.camYaw -= 0.018;

      state.walkCycle += sprint ? 0.36 : 0.23;
      const sw = Math.sin(state.walkCycle);
      const amp = sprint ? 0.88 : 0.56;

      if (inWater) {
        player.userData.spinePivot.rotation.x = -1.25;
        player.userData.lArm.up.rotation.x = Math.cos(state.walkCycle) * 1.4;
        player.userData.rArm.up.rotation.x = -Math.cos(state.walkCycle) * 1.4;
      } else {
        player.userData.lLeg.up.rotation.x = sw * amp;
        player.userData.lLeg.lo.rotation.x = Math.max(0, -sw) * (sprint ? 1.15 : 0.72);
        player.userData.rLeg.up.rotation.x = -sw * amp;
        player.userData.rLeg.lo.rotation.x = Math.max(0, sw) * (sprint ? 1.15 : 0.72);

        player.userData.lArm.up.rotation.x = -sw * amp * 0.78;
        player.userData.lArm.lo.rotation.x = sprint ? 0.85 : 0.35 + Math.max(0, sw) * 0.25;
        player.userData.rArm.up.rotation.x = sw * amp * 0.72;
        player.userData.rArm.lo.rotation.x = sprint ? 0.85 : 0.35 + Math.max(0, -sw) * 0.25;

        player.userData.spinePivot.rotation.y = -sw * 0.12;
        player.userData.spinePivot.rotation.x = sprint ? -0.18 : -0.05;
        player.userData.rootPivot.position.y = Math.abs(Math.cos(state.walkCycle)) * 0.065;
        player.userData.head.rotation.y = rotDiff * 0.35;
      }

      state.footstepTick++;
      if (state.footstepTick % (sprint ? 11 : 17) === 0 && state.grounded && !inWater) {
        playTone(95 + Math.random() * 25, 'triangle', 0.05, 0.04, 45);
      }
    } else {
      state.idleCycle += 0.04;
      state.stamina = Math.min(100, state.stamina + 0.25);
      player.userData.rootPivot.position.y = Math.sin(state.idleCycle) * 0.018;
      player.userData.spinePivot.rotation.x *= 0.85;
      player.userData.spinePivot.rotation.y *= 0.85;
      player.userData.head.rotation.y = Math.sin(state.idleCycle * 0.5) * 0.16;

      player.userData.lLeg.up.rotation.x *= 0.8; player.userData.lLeg.lo.rotation.x *= 0.8;
      player.userData.rLeg.up.rotation.x *= 0.8; player.userData.rLeg.lo.rotation.x *= 0.8;
      player.userData.lArm.up.rotation.x *= 0.8; player.userData.lArm.lo.rotation.x *= 0.8;
      player.userData.rArm.up.rotation.x *= 0.8; player.userData.rArm.lo.rotation.x *= 0.8;
    }

    const groundH = getGroundHeight(player.position.x, player.position.z);
    if (!state.grounded || player.position.y > groundH) {
      player.position.y += state.vy;
      state.vy -= player.userData.parachute.visible ? 0.0025 : 0.014;
      if (player.position.y <= groundH) {
        player.position.y = groundH; state.grounded = true; state.vy = 0;
        player.userData.parachute.visible = false;
      }
    } else player.position.y = inWater ? -1.15 : groundH;
    updateHUD();
  }

  gangAllies.forEach((ally, idx) => {
    ally.visible = !state.activeVehicle;
    if (state.activeVehicle) {
      ally.position.copy(state.activeVehicle.position);
      return;
    }
    const followPos = player.position.clone().add(new THREE.Vector3((idx - 1) * 1.8, 0, 2.2));
    const toF = followPos.sub(ally.position);
    if (toF.length() > 1.2) {
      toF.normalize(); ally.position.addScaledVector(toF, 0.24); ally.rotation.y = Math.atan2(-toF.x, -toF.z);
    }
    gangEnemies.forEach(ge => {
      if (ge.userData.alive && ge.position.distanceTo(ally.position) < 22 && Math.random() < 0.02) {
        ge.userData.hp--;
        if (ge.userData.hp <= 0) { ge.userData.alive = false; ge.rotation.x = 1.57; spawnLoot(ge.position); }
      }
    });
  });

  if (fireTargetPos) {
    const toFire = fireTargetPos.clone().sub(fireTruck.position);
    if (toFire.length() > 8) {
      toFire.normalize(); fireTruck.position.addScaledVector(toFire, 0.32); fireTruck.rotation.y = Math.atan2(-toFire.x, -toFire.z);
      resolveVehicleCollisions(fireTruck);
    } else {
      spawnParticle(fireTruck.position.clone().add(new THREE.Vector3(0, 2.6, 0)), 0x38bdf8, 0.32, toFire.normalize().multiplyScalar(0.38), 18);
      if (Math.random() < 0.03) fireTargetPos = null;
    }
  }

  strays.forEach(pet => {
    pet.position.x += Math.sin(pet.userData.angle) * 0.05; pet.position.z += Math.cos(pet.userData.angle) * 0.05;
    pet.rotation.y = pet.userData.angle;
    if (Math.random() < 0.02) pet.userData.angle += (Math.random() - 0.5) * 2;
  });

  npcs.forEach(n => {
    if (!n.userData.alive) {
      if (n.userData.knockVel.length() > 0.01) { n.position.add(n.userData.knockVel); n.userData.knockVel.multiplyScalar(0.85); }
      return;
    }
    const spd = n.userData.panic > 0 || n.userData.isPickpocket ? 0.15 : 0.06;
    if (n.userData.panic > 0) n.userData.panic--;
    n.position.x += Math.sin(n.userData.angle) * spd;
    n.position.z += Math.cos(n.userData.angle) * spd;
    n.rotation.y = n.userData.angle;
    n.userData.step += n.userData.panic > 0 ? 0.3 : 0.16;
    const nSw = Math.sin(n.userData.step);
    n.userData.lLeg.up.rotation.x = nSw * 0.48; n.userData.lLeg.lo.rotation.x = Math.max(0, -nSw) * 0.65;
    n.userData.rLeg.up.rotation.x = -nSw * 0.48; n.userData.rLeg.lo.rotation.x = Math.max(0, nSw) * 0.65;
    n.userData.lArm.up.rotation.x = -nSw * 0.35; n.userData.rArm.up.rotation.x = nSw * 0.35;
    if (Math.random() < 0.01) n.userData.angle += (Math.random() - 0.5) * 2;

    if (state.activeVehicle && Math.abs(state.activeVehicle.userData.speed) > 0.25 && state.activeVehicle.position.distanceTo(n.position) < 2.5) {
      n.userData.alive = false; n.rotation.x = Math.PI / 2;
      n.userData.knockVel.set(-Math.sin(state.activeVehicle.userData.heading) * 0.48, 0, -Math.cos(state.activeVehicle.userData.heading) * 0.48);
      if (n.userData.isPickpocket) {
        state.money += 120000; showBanner('PENCOPET TERTANGKAP! IMBALAN +Rp 120.000', '#4ade80');
      } else {
        state.wanted = Math.min(5, state.wanted + 1); state.wantedCooldown = 14;
      }
      ambulanceTarget = n; spawnLoot(n.position); updateHUD();
    }
  });

  if (ambulanceTarget && !ambulanceTarget.userData.alive) {
    const toInjured = ambulanceTarget.position.clone().sub(ambulance.position);
    if (toInjured.length() > 4.5) {
      toInjured.normalize(); ambulance.position.addScaledVector(toInjured, 0.35); ambulance.rotation.y = Math.atan2(-toInjured.x, -toInjured.z);
      resolveVehicleCollisions(ambulance);
    } else { ambulanceTarget.userData.alive = true; ambulanceTarget.rotation.x = 0; ambulanceTarget = null; }
  }

  for (let i = hiddenPackages.length - 1; i >= 0; i--) {
    const hp = hiddenPackages[i]; hp.rotation.y += 0.04;
    if (activePos.distanceTo(hp.position) < 3.2) {
      state.packagesFound++; state.money += 250000; updateHUD();
      showBanner(`PAKET RAHASIA (${state.packagesFound}/5) +Rp 250.000!`, '#facc15');
      scene.remove(hp); hiddenPackages.splice(i, 1);
    }
  }

  propsList.forEach(prop => {
    if (!prop.userData.broken && activePos.distanceTo(prop.position) < 2.2) {
      prop.userData.broken = true; prop.rotation.z = Math.PI / 2;
      if (prop.userData.type === 'hydrant') {
        state.health = Math.min(100, state.health + 15); updateHUD(); showBanner('HIDRAN PECAH! +15 HP', '#38bdf8');
      }
    }
  });

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; b.position.add(b.userData.vel); b.userData.life--;
    gangEnemies.forEach(g => {
      if (g.userData.alive && b.position.distanceTo(g.position.clone().add(new THREE.Vector3(0, 1.3, 0))) < 1.4) {
        g.userData.hp -= b.userData.dmg; b.userData.life = 0;
        if (g.userData.hp <= 0) { g.userData.alive = false; g.rotation.x = 1.57; spawnLoot(g.position); }
      }
    });
    copOfficers.forEach(cop => {
      if (cop.userData.active && b.position.distanceTo(cop.position.clone().add(new THREE.Vector3(0, 1.3, 0))) < 1.4) {
        cop.userData.hp -= b.userData.dmg; b.userData.life = 0;
        if (cop.userData.hp <= 0) {
          cop.userData.active = false; cop.visible = false;
          state.wanted = Math.min(5, state.wanted + 1); state.wantedCooldown = 16; updateHUD();
        }
      }
    });
    npcs.forEach(n => {
      if (n.userData.alive && b.position.distanceTo(n.position.clone().add(new THREE.Vector3(0, 1.3, 0))) < 1.3) {
        n.userData.alive = false; n.rotation.x = 1.57;
        if (n.userData.isPickpocket) {
          state.money += 120000; showBanner('PENCOPET DILUMPUHKAN +Rp 120.000!', '#4ade80');
        } else {
          state.wanted = Math.min(5, state.wanted + 1); state.wantedCooldown = 14;
        }
        ambulanceTarget = n; spawnLoot(n.position); updateHUD();
      }
    });
    if (b.userData.life <= 0) { scene.remove(b); bullets.splice(i, 1); }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.position.add(p.userData.vel); p.scale.multiplyScalar(1.03); p.userData.life--;
    if (p.userData.life <= 0) { scene.remove(p); particles.splice(i, 1); }
  }

  cityFollowLight.position.set(activePos.x, 30, activePos.z);

  for (let i = lootDrops.length - 1; i >= 0; i--) {
    const l = lootDrops[i]; l.rotation.y += 0.05;
    if (activePos.distanceTo(l.position) < 2.5) {
      state.money += 75000; playTone(720, 'sine', 0.15); updateHUD(); showBanner('+Rp 75.000', '#4ade80');
      scene.remove(l); lootDrops.splice(i, 1);
    }
  }

  const btn = document.getElementById('action-zone-btn');
  if (activePos.distanceTo(garageZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'BENGKEL [B]'; btn.onclick = () => openZoneMenu('garage'); }
  else if (activePos.distanceTo(gunShopZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'TOKO SENJATA [B]'; btn.onclick = () => openZoneMenu('gun'); }
  else if (activePos.distanceTo(boutiqueZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'BUTIK BAJU [B]'; btn.onclick = () => openZoneMenu('boutique'); }
  else if (activePos.distanceTo(safehouseZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'SAFEHOUSE [B]'; btn.onclick = () => openZoneMenu('safehouse'); }
  else if (activePos.distanceTo(gymZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'GYM & BILLIARD [B]'; btn.onclick = () => openZoneMenu('gym'); }
  else if (activePos.distanceTo(blackMarketZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'BLACK MARKET [B]'; btn.onclick = () => openZoneMenu('blackmarket'); }
  else if (activePos.distanceTo(gasStationZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'ISI BENSIN [B]'; }
  else if (activePos.distanceTo(restoZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'MAKAN (+HP) [B]'; }
  else if (atmLocations.some(a => activePos.distanceTo(a) < 5)) { btn.style.display = 'block'; btn.textContent = 'TARIK ATM [B]'; }
  else btn.style.display = 'none';

  // Police + SWAT Pursuit + Cops Exiting Patrol Car on Foot!
  if (state.wanted > 0) {
    const chasers = state.wanted >= 3 ? [policeCar, swatTruck] : [policeCar];
    chasers.forEach((ch, idx) => {
      if (ch.userData.sirens) {
        const flash = Date.now() % 300 < 150;
        ch.userData.sirens[0].visible = flash; ch.userData.sirens[1].visible = !flash;
      }
      const toP = activePos.clone().sub(ch.position);
      const distToP = toP.length();
      if (distToP > 11 + idx * 3) {
        toP.normalize();
        ch.position.copy(resolveCollision(ch.position.clone().addScaledVector(toP, 0.36 + state.wanted * 0.045), 1.8));
        ch.rotation.y = Math.atan2(-toP.x, -toP.z);
        resolveVehicleCollisions(ch);
      } else {
        // Police officers step out of the patrol car when close to the player!
        copOfficers.forEach((cop, cIdx) => {
          if (!cop.userData.active) {
            cop.userData.active = true; cop.visible = true; cop.userData.hp = 2;
            cop.position.copy(policeCar.position).add(new THREE.Vector3(cIdx === 0 ? -2.2 : 2.2, 0, 0));
          }
        });
      }
    });

    copOfficers.forEach(cop => {
      if (!cop.userData.active) return;
      const toPlayer = activePos.clone().sub(cop.position);
      const dCop = toPlayer.length();
      if (dCop > 3.2 && dCop < 55) {
        toPlayer.normalize();
        cop.position.addScaledVector(toPlayer, 0.21);
        cop.rotation.y = Math.atan2(-toPlayer.x, -toPlayer.z);
        cop.userData.step += 0.28;
        const cSw = Math.sin(cop.userData.step);
        cop.userData.lLeg.up.rotation.x = cSw * 0.65;
        cop.userData.rLeg.up.rotation.x = -cSw * 0.65;
        cop.userData.rArm.up.rotation.x = Math.PI / 2.2;
      }
      cop.userData.shootTimer++;
      if (dCop < 26 && cop.userData.shootTimer % 75 === 0) {
        playTone(460, 'square', 0.07, 0.06, 120);
        if (state.armor > 0) state.armor = Math.max(0, state.armor - 4);
        else state.health -= 4;
        state.wantedCooldown = 15; updateHUD();
        if (state.health <= 0) { state.dead = true; document.getElementById('wasted-screen').style.display = 'flex'; }
      }
    });

    if (Date.now() % 600 < 20) playTone(Date.now() % 1200 < 600 ? 640 : 480, 'sine', 0.25, 0.04);
  }

  const navTarget = state.waypoint || targetRing.position;
  navArrow.position.set(activePos.x, activePos.y + 3.1, activePos.z);
  navArrow.lookAt(navTarget.x, navArrow.position.y, navTarget.z);
  if (state.waypoint && activePos.distanceTo(state.waypoint) < 5) state.waypoint = null;

  const curM = missions[missionIdx % missions.length];
  if (activePos.distanceTo(targetRing.position) < 4.5 && (curM.type !== 'gang' || gangEnemies.every(g => !g.userData.alive))) {
    state.money += curM.reward;
    if (curM.type === 'escape' || curM.type === 'port') {
      state.wanted = 0;
      copOfficers.forEach(c => { c.visible = false; c.userData.active = false; });
    }
    missionIdx++; playTone(660, 'sine', 0.25); updateHUD();
    showBanner(`MISI SELESAI! +Rp ${curM.reward.toLocaleString('id-ID')}`, '#4ade80');
    startMission();
  }

  const shakeOffset = state.shake > 0 ? new THREE.Vector3((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake, 0) : new THREE.Vector3();
  state.shake *= 0.85;

  if (state.camMode === 2) {
    player.visible = false;
    const eyeH = state.activeVehicle ? 1.35 : 2.02;
    camera.position.set(activePos.x, activePos.y + eyeH, activePos.z);
    camera.lookAt(activePos.x - Math.sin(state.camYaw) * 20, activePos.y + eyeH, activePos.z - Math.cos(state.camYaw) * 20);
  } else {
    if (!state.activeVehicle) player.visible = true;
    const camSettings = [
      { dist: state.activeVehicle ? 10.5 : 6.2, height: state.activeVehicle ? 4.0 : 2.9 },
      { dist: state.activeVehicle ? 16.5 : 10.5, height: state.activeVehicle ? 6.5 : 4.8 },
      null,
      { dist: 4.5, height: 26.0 }
    ][state.camMode];

    camera.position.lerp(
      new THREE.Vector3(
        activePos.x + Math.sin(state.camYaw) * camSettings.dist,
        activePos.y + camSettings.height,
        activePos.z + Math.cos(state.camYaw) * camSettings.dist
      ).add(shakeOffset),
      0.16
    );
    camera.lookAt(activePos.x, activePos.y + 1.5, activePos.z);
  }

  drawRadar(activePos, navTarget);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateHUD();
animate();

// === 18. CINEMATIC MAIN MENU ===
(function initMainMenu() {
  state.menuOpen = true;
  document.exitPointerLock();

  const savedData = localStorage.getItem('km3d_save');
  let selectedShirt = 0x0284c7;
  let selectedStarter = 'car';

  const menuScreen = document.createElement('div');
  menuScreen.id = 'main-menu-screen';
  menuScreen.style.cssText = `
    position: fixed; inset: 0; z-index: 100;
    background: radial-gradient(circle at center, rgba(15,23,42,0.45) 0%, rgba(2,6,23,0.9) 100%);
    backdrop-filter: blur(5px);
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    font-family: system-ui, -apple-system, sans-serif; color: #f8fafc; text-align: center; padding: 20px;
  `;

  menuScreen.innerHTML = `
    <div style="max-width: 440px; width: 100%; background: rgba(15,23,42,0.88); border: 2px solid #38bdf8; border-radius: 20px; padding: 28px 24px; box-shadow: 0 20px 50px rgba(0,0,0,0.8);">
      <div style="font-size: 0.78rem; letter-spacing: 3px; color: #38bdf8; font-weight: 800; margin-bottom: 6px;">OPEN WORLD 3D SANDBOX</div>
      <h1 style="margin: 0 0 8px; font-size: 2.1rem; font-weight: 900; letter-spacing: 1px; background: linear-gradient(90deg, #facc15, #f97316); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">
        KOTA MERDEKA 3D
      </h1>
      <p style="margin: 0 0 20px; font-size: 0.85rem; color: #94a3b8;">Jelajahi kota, selesaikan 10 misi, balapan liar, atau bangun kerajaan bisnismu.</p>

      <div style="text-align: left; margin-bottom: 14px;">
        <label style="font-size: 0.78rem; color: #cbd5e1; font-weight: 700;">PILIH WARNA OUTFIT AWAL:</label>
        <div style="display: flex; gap: 8px; margin-top: 6px;">
          <button type="button" class="mm-outfit" data-col="0x0284c7" style="flex:1; padding:8px; border-radius:10px; border:2px solid #facc15; background:#0284c7; color:#fff; font-weight:700; cursor:pointer;">Biru</button>
          <button type="button" class="mm-outfit" data-col="0xdc2626" style="flex:1; padding:8px; border-radius:10px; border:2px solid transparent; background:#dc2626; color:#fff; font-weight:700; cursor:pointer;">Merah</button>
          <button type="button" class="mm-outfit" data-col="0x111827" style="flex:1; padding:8px; border-radius:10px; border:2px solid transparent; background:#111827; color:#fff; font-weight:700; cursor:pointer;">Hitam</button>
        </div>
      </div>

      <div style="text-align: left; margin-bottom: 20px;">
        <label style="font-size: 0.78rem; color: #cbd5e1; font-weight: 700;">KENDARAAN STARTER:</label>
        <div style="display: flex; gap: 8px; margin-top: 6px;">
          <button type="button" class="mm-veh" data-veh="car" style="flex:1; padding:8px; border-radius:10px; border:2px solid #38bdf8; background:#1e293b; color:#fff; font-weight:700; cursor:pointer;">🏎️ Supercar</button>
          <button type="button" class="mm-veh" data-veh="bike" style="flex:1; padding:8px; border-radius:10px; border:2px solid transparent; background:#1e293b; color:#fff; font-weight:700; cursor:pointer;">🏍️ Motor</button>
          <button type="button" class="mm-veh" data-veh="heli" style="flex:1; padding:8px; border-radius:10px; border:2px solid transparent; background:#1e293b; color:#fff; font-weight:700; cursor:pointer;">🚁 Heli</button>
        </div>
      </div>

      <button id="mm-start-btn" style="width:100%; padding:14px; border-radius:12px; border:none; background:linear-gradient(90deg, #22c55e, #16a34a); color:#fff; font-size:1.05rem; font-weight:900; letter-spacing:1px; cursor:pointer; margin-bottom:10px;">
        ▶ MULAI GAME BARU
      </button>

      ${savedData ? `<button id="mm-load-btn" style="width:100%; padding:12px; border-radius:12px; border:1px solid #38bdf8; background:#0f172a; color:#38bdf8; font-size:0.95rem; font-weight:800; cursor:pointer; margin-bottom:10px;">
        💾 LANJUTKAN SAVE GAME
      </button>` : ''}

      <button id="mm-help-btn" style="width:100%; padding:10px; border-radius:12px; border:1px solid #475569; background:transparent; color:#cbd5e1; font-size:0.85rem; font-weight:700; cursor:pointer;">
        🎮 LIHAT KONTROL TOMBOL
      </button>

      <div id="mm-help-box" style="display:none; margin-top:12px; text-align:left; font-size:0.78rem; color:#cbd5e1; background:#090d16; padding:12px; border-radius:10px; line-height:1.6;">
        <b>WASD</b>: Jalan / Kemudi &nbsp;|&nbsp; <b>Shift</b>: Lari / Nitro<br>
        <b>F</b>: Naik / Turun Kendaraan &nbsp;|&nbsp; <b>Spasi</b>: Lompat / Drift / Terbang<br>
        <b>Klik Kiri</b>: Tembak / Tinju &nbsp;|&nbsp; <b>P</b>: Buka HP iFruit<br>
        <b>B</b>: Masuk Toko / Bengkel / ATM &nbsp;|&nbsp; <b>V</b>: Photo Mode
      </div>
    </div>
  `;

  document.body.appendChild(menuScreen);

  menuScreen.querySelectorAll('.mm-outfit').forEach(btn => {
    btn.addEventListener('click', () => {
      menuScreen.querySelectorAll('.mm-outfit').forEach(b => (b.style.borderColor = 'transparent'));
      btn.style.borderColor = '#facc15';
      selectedShirt = Number(btn.dataset.col);
      player.userData.shirtMat.color.setHex(selectedShirt);
    });
  });

  menuScreen.querySelectorAll('.mm-veh').forEach(btn => {
    btn.addEventListener('click', () => {
      menuScreen.querySelectorAll('.mm-veh').forEach(b => (b.style.borderColor = 'transparent'));
      btn.style.borderColor = '#38bdf8';
      selectedStarter = btn.dataset.veh;
    });
  });

  document.getElementById('mm-help-btn').addEventListener('click', () => {
    const hb = document.getElementById('mm-help-box');
    hb.style.display = hb.style.display === 'none' ? 'block' : 'none';
  });

  function launchGame(loadSave = false) {
    if (loadSave && savedData) {
      const parsed = JSON.parse(savedData);
      state.money = parsed.money ?? 1000000;
      state.engineLevel = parsed.engine ?? 1;
      state.businesses = parsed.businesses ?? 0;
    }
    const starterVeh = vehicles.find(v => v.userData.type === selectedStarter);
    if (starterVeh) {
      starterVeh.position.set(5.5, 0, -2);
    }
    updateHUD();
    menuScreen.remove();
    state.menuOpen = false;
    if (!state.audioStarted) {
      state.audioStarted = true;
      startRadioStation(0);
    }
    if (window.innerWidth > 768) canvas.requestPointerLock();
    showBanner('SELAMAT DATANG DI KOTA MERDEKA!', '#facc15');
  }

  document.getElementById('mm-start-btn').addEventListener('click', () => launchGame(false));
  if (savedData) {
    document.getElementById('mm-load-btn').addEventListener('click', () => launchGame(true));
  }
  // ============================================================================
// PATCH V2 INTERNAL: BANGUNAN LAYANAN, FIX MOTOR, AMBULANS, & ANTI-MOONWALK
// ============================================================================
(function() {
  if (typeof scene === 'undefined') return;

  function makeSign(t1, t2, bg, fg) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, 500, 148);
    ctx.fillStyle = fg; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(t1, 256, 70);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(t2, 256, 120);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) });
  }

  // Ambil daftar zona yang sudah ada di game.js (cek semua nama variabel zona)
  const allZones = (typeof zones !== 'undefined' ? zones : [])
    .concat(typeof serviceZones !== 'undefined' ? serviceZones : [])
    .concat(typeof locations !== 'undefined' ? locations : []);

  // Jika array zona tidak ditemukan, cari objek ring bercahaya di scene
  const targetPoints = [];
  if (allZones.length > 0) {
    allZones.forEach(z => targetPoints.push({
      x: z.x ?? z.pos?.x ?? 0,
      z: z.z ?? z.pos?.z ?? 0,
      label: (z.name || z.title || z.type || z.id || '').toLowerCase()
    }));
  } else {
    scene.traverse((obj) => {
      if (obj.geometry && obj.geometry.type === 'RingGeometry') {
        const hex = obj.material?.color?.getHex?.() || 0;
        let label = 'spbu';
        if (hex === 0xff0000 || hex === 0xef4444 || hex === 0xdc2626) label = 'rs';
        else if (hex === 0x3b82f6 || hex === 0x2563eb || hex === 0x0000ff) label = 'polisi';
        else if (hex === 0xf59e0b || hex === 0xeab308 || hex === 0xffff00) label = 'bengkel';
        else if (hex === 0xa855f7 || hex === 0x9333ea || hex === 0x800080) label = 'senjata';
        targetPoints.push({ x: obj.position.x, z: obj.position.z, label });
      }
    });
  }

  targetPoints.forEach((pt) => {
    const g = new THREE.Group();
    g.position.set(pt.x, 0, pt.z);

    if (pt.label.includes('spbu') || pt.label.includes('bensin') || pt.label.includes('gas')) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(15, 1, 10), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
      roof.position.set(0, 5.2, 0);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(9, 1.7, 0.3), makeSign('SPBU PERTAMINA', 'ISI BENSIN [E]', '#dc2626', '#fff'));
      sign.position.set(0, 5.4, 5.2);
      g.add(roof, sign);
      [[-5.5, -3.5], [5.5, -3.5], [-5.5, 3.5], [5.5, 3.5]].forEach(([px, pz]) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 5, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        p.position.set(px, 2.5, pz); g.add(p);
      });
      [-2.8, 2.8].forEach((dx) => {
        const pump = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.8), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
        pump.position.set(dx, 1, 0); g.add(pump);
      });
    } else if (pt.label.includes('rs') || pt.label.includes('rumah') || pt.label.includes('hosp')) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(20, 13, 14), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      b.position.set(0, 6.5, -10);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(11, 1.8, 0.3), makeSign('RUMAH SAKIT', 'UGD 24 JAM', '#fff', '#dc2626'));
      sign.position.set(0, 5, -2.8);
      g.add(b, sign);
    } else if (pt.label.includes('pol') || pt.label.includes('cop')) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(18, 10, 13), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
      b.position.set(0, 5, -9.5);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(11, 1.8, 0.3), makeSign('POLRES MERDEKA', 'MARKAS POLISI', '#1d4ed8', '#facc15'));
      sign.position.set(0, 7, -2.8);
      g.add(b, sign);
    } else if (pt.label.includes('bengkel') || pt.label.includes('rep') || pt.label.includes('cat')) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(15, 6, 11), new THREE.MeshStandardMaterial({ color: 0x334155 }));
      b.position.set(0, 3, -8.5);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(10, 1.7, 0.3), makeSign('PAY & SPRAY', 'BENGKEL MOBIL', '#f59e0b', '#0f172a'));
      sign.position.set(0, 5.2, -2.8);
      g.add(b, sign);
    } else {
      const b = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 11), new THREE.MeshStandardMaterial({ color: 0x1c1917 }));
      b.position.set(0, 3, -8.5);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(10, 1.7, 0.3), makeSign('AMMU-NATION', 'TOKO SENJATA', '#991b1b', '#facc15'));
      sign.position.set(0, 5.2, -2.8);
      g.add(b, sign);
    }
    scene.add(g);
  });

  // Anti-Moonwalk & Fix Karakter Naik Motor di setiap frame
  const prevPositions = new WeakMap();
  function patchLoop() {
    scene.traverse((obj) => {
      if (obj.isGroup && obj.children.length >= 4 && obj.position.y < 1.5 && obj !== scene) {
        const prev = prevPositions.get(obj);
        if (prev) {
          const dx = obj.position.x - prev.x;
          const dz = obj.position.z - prev.z;
          if (dx * dx + dz * dz > 0.0004) {
            obj.rotation.y = Math.atan2(dx, dz);
          }
        }
        prevPositions.set(obj, { x: obj.position.x, z: obj.position.z });
      }
    });

    if (typeof player !== 'undefined' && player && player.mesh) {
      const v = player.vehicle || player.currentVehicle || player.inVehicle;
      if (v && v.mesh) {
        player.mesh.visible = true;
        player.mesh.position.set(v.mesh.position.x, v.mesh.position.y + 0.55, v.mesh.position.z);
        player.mesh.rotation.y = v.mesh.rotation.y;
      }
    }
    requestAnimationFrame(patchLoop);
  }
  requestAnimationFrame(patchLoop);
})();
  // ============================================================================
// FIX SENJATA BELIAN (SHOTGUN DLL) BISA DIPAKAI & DI-SCROLL
// ============================================================================
(function() {
  if (typeof player === 'undefined') return;

  // Pastikan daftar senjata pemain terhubung dengan senjata yang dibeli
  const weaponCatalog = [
    { id: 'fist', name: 'TANGAN KOSONG', ammo: '∞', damage: 15, rate: 400 },
    { id: 'pistol', name: 'PISTOL 9MM', ammo: '∞', damage: 30, rate: 280 },
    { id: 'shotgun', name: 'SHOTGUN', ammo: 60, damage: 85, rate: 750 },
    { id: 'smg', name: 'MICRO SMG', ammo: 180, damage: 22, rate: 100 },
    { id: 'rifle', name: 'AK-47 RIFLE', ammo: 150, damage: 45, rate: 140 }
  ];

  let activeIdx = 1;

  function getOwnedList() {
    if (Array.isArray(player.weapons) && player.weapons.length > 0) return player.weapons;
    if (Array.isArray(player.inventory) && player.inventory.length > 0) return player.inventory;
    // Jika pembelian tersimpan sebagai flag boolean atau ammo
    const list = ['fist', 'pistol'];
    if (player.hasShotgun || (player.ammo && player.ammo.shotgun > 0)) list.push('shotgun');
    if (player.hasSmg || (player.ammo && player.ammo.smg > 0)) list.push('smg');
    if (player.hasRifle || (player.ammo && player.ammo.rifle > 0)) list.push('rifle');
    return list;
  }

  function equipByIndex(idx) {
    const owned = getOwnedList();
    if (!owned.length) return;
    activeIdx = ((idx % owned.length) + owned.length) % owned.length;
    const chosen = owned[activeIdx];
    const wId = typeof chosen === 'string' ? chosen : (chosen.id || chosen.name || 'pistol').toLowerCase();
    const spec = weaponCatalog.find(w => wId.includes(w.id)) || weaponCatalog[1];

    player.currentWeapon = spec.id;
    player.weapon = spec.id;

    // Update tampilan nama senjata di HUD kanan atas
    document.querySelectorAll('div, span').forEach(el => {
      if (el.children.length === 0 && /PISTOL|TANGAN|SHOTGUN|SMG|AK-47/i.test(el.textContent)) {
        el.textContent = spec.name;
      }
    });

    // Tampilkan visual laras senjata di tangan karakter
    if (player.weaponMesh) {
      player.weaponMesh.visible = spec.id !== 'fist';
      player.weaponMesh.scale.set(
        spec.id === 'shotgun' ? 1.4 : 1,
        spec.id === 'shotgun' ? 1.3 : 1,
        spec.id === 'shotgun' ? 2.2 : 1
      );
    }
  }

  // Dengarkan tombol angka 1-5, Q, atau Scroll Mouse untuk ganti ke Shotgun
  window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '5') {
      equipByIndex(parseInt(e.key, 10) - 1);
    } else if (e.key.toLowerCase() === 'q') {
      equipByIndex(activeIdx + 1);
    }
  });

  window.addEventListener('wheel', (e) => {
    equipByIndex(activeIdx + (e.deltaY > 0 ? 1 : -1));
  });
})();
  // ============================================================================
// BANGUNAN 3D UNTUK SEMUA ZONA LAYANAN (BENGKEL, TOKO SENJATA, BUTIK, DLL)
// ============================================================================
(function() {
  if (typeof scene === 'undefined') return;

  function makeBoard(title, sub, bg, fg) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, 500, 148);
    ctx.fillStyle = fg; ctx.font = 'bold 40px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(title, 256, 70);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(sub, 256, 120);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) });
  }

  function addZoneBuilding(zoneObj, w, h, d, wallColor, doorColor, title, sub, bg, fg) {
    if (!zoneObj || !zoneObj.position) return;
    const g = new THREE.Group();
    g.position.set(zoneObj.position.x, 0, zoneObj.position.z - (d / 2 + 4.5));

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: wallColor })
    );
    body.position.y = h / 2;
    g.add(body);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(5, w * 0.4), Math.min(3.8, h * 0.65), 0.35),
      new THREE.MeshStandardMaterial({ color: doorColor })
    );
    door.position.set(0, Math.min(1.9, h * 0.325), d / 2 + 0.1);
    g.add(door);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(10, w * 0.8), 1.6, 0.3),
      makeBoard(title, sub, bg, fg)
    );
    board.position.set(0, h - 1.1, d / 2 + 0.2);
    g.add(board);

    scene.add(g);
  }

  if (typeof garageZone !== 'undefined')
    addZoneBuilding(garageZone, 16, 6.5, 11, 0x334155, 0xf59e0b, 'BENGKEL PAY & SPRAY', 'PERBAIKI & CAT [B]', '#f59e0b', '#0f172a');

  if (typeof gunShopZone !== 'undefined')
    addZoneBuilding(gunShopZone, 14, 6, 10, 0x1c1917, 0x991b1b, 'AMMU-NATION', 'TOKO SENJATA [B]', '#991b1b', '#facc15');

  if (typeof boutiqueZone !== 'undefined')
    addZoneBuilding(boutiqueZone, 14, 6.5, 10, 0xfdf2f8, 0xdb2777, 'BUTIK MERDEKA', 'GANTI BAJU & GAYA [B]', '#db2777', '#ffffff');

  if (typeof safehouseZone !== 'undefined')
    addZoneBuilding(safehouseZone, 16, 7.5, 12, 0xe2e8f0, 0x1e40af, 'SAFEHOUSE PEMAIN', 'ISTIRAHAT & SIMPAN [B]', '#1e40af', '#ffffff');

  if (typeof gymZone !== 'undefined')
    addZoneBuilding(gymZone, 16, 6.5, 11, 0x1e293b, 0x16a34a, 'GYM & BILLIARD', 'LATIHAN OTOT [B]', '#16a34a', '#ffffff');

  if (typeof blackMarketZone !== 'undefined')
    addZoneBuilding(blackMarketZone, 13, 5.5, 9, 0x09090b, 0x7e22ce, 'BLACK MARKET', 'BARANG ILEGAL [B]', '#581c87', '#facc15');

  if (typeof hospitalZone !== 'undefined')
    addZoneBuilding(hospitalZone, 20, 13, 14, 0xf8fafc, 0xdc2626, 'RUMAH SAKIT KOTA', 'UGD & PERAWATAN 24 JAM', '#ffffff', '#dc2626');
})();
  // ============================================================================
// MISI KHUSUS: SNIPER ASSASSINATION (TEROPONG SCOPE + KETUA GENG KRIMINAL)
// ============================================================================
(function initSniperMission() {
  if (typeof scene === 'undefined' || typeof camera === 'undefined') return;

  // 1. OVERLAY TEROPONG SNIPER (CROSSHAIR + ZOOM + TAHAN NAPAS)
  const scopeOverlay = document.createElement('div');
  scopeOverlay.id = 'sniperScopeOverlay';
  scopeOverlay.style.cssText = `
    position: fixed; inset: 0; pointer-events: none; z-index: 9998;
    display: none;
    background: radial-gradient(circle at center, transparent 26%, rgba(0,0,0,0.96) 34%);
  `;
  scopeOverlay.innerHTML = `
    <div style="position:absolute; top:50%; left:0; right:0; height:1px; background:rgba(239,68,68,0.75);"></div>
    <div style="position:absolute; left:50%; top:0; bottom:0; width:1px; background:rgba(239,68,68,0.75);"></div>
    <div style="position:absolute; top:50%; left:50%; width:10px; height:10px; margin:-5px 0 0 -5px; border:2px solid #ef4444; border-radius:50%;"></div>
    <div id="scopeHudInfo" style="position:absolute; bottom:18%; left:50%; transform:translateX(-50%); color:#4ade80; font-family:monospace; font-size:13px; background:rgba(0,0,0,0.65); padding:4px 10px; border-radius:4px;">
      ZOOM 4x | [SHIFT] TAHAN NAPAS | [KLIK KIRI] TEMBAK
    </div>
  `;
  document.body.appendChild(scopeOverlay);

  // Banner Alur Cerita Misi di Layar Atas
  const missionBanner = document.createElement('div');
  missionBanner.style.cssText = `
    position: fixed; top: 68px; left: 50%; transform: translateX(-50%);
    background: rgba(15, 23, 42, 0.9); border: 1px solid #facc15; color: #fef08a;
    padding: 8px 16px; border-radius: 6px; font-family: sans-serif; font-size: 13px;
    font-weight: bold; z-index: 9997; display: none; text-align: center;
    box-shadow: 0 4px 14px rgba(0,0,0,0.5);
  `;
  document.body.appendChild(missionBanner);

  function showStoryMsg(text, duration = 5500) {
    missionBanner.textContent = text;
    missionBanner.style.display = 'block';
    clearTimeout(missionBanner._t);
    if (duration > 0) {
      missionBanner._t = setTimeout(() => { missionBanner.style.display = 'none'; }, duration);
    }
  }

  // 2. TITIK MULAI MISI SNIPER DI KOTA (LINGKARAN KUNING BERCAHAYA)
  const startSpot = new THREE.Vector3(35, 0.1, 35);
  const startRing = new THREE.Mesh(
    new THREE.RingGeometry(1.6, 2.2, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  startRing.rotation.x = -Math.PI / 2;
  startRing.position.copy(startSpot);
  scene.add(startRing);

  // 3. STATE MISI SNIPER & KELOMPOK GENG KRIMINAL
  const sniperState = {
    active: false,
    stage: 'idle', // idle -> infiltrate -> eliminate -> escape
    hasSniper: false,
    ammo: 10,
    isScoped: false,
    holdBreath: false,
    defaultFov: camera.fov || 60,
    boss: null,
    guards: [],
    escapePoint: new THREE.Vector3(-45, 0.1, 45),
    escapeRing: null
  };

  function buildGangMember(x, z, isBoss) {
    const g = new THREE.Group();
    const coat = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.15, 0.4),
      new THREE.MeshStandardMaterial({ color: isBoss ? 0x991b1b : 0x18181b })
    );
    coat.position.y = 0.95;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xf1c27d })
    );
    head.position.y = 1.72;
    g.add(coat, head);

    if (isBoss) {
      // Topi Fedora Emas Ketua Geng agar mudah dikenali lewat teropong
      const hat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, 0.18, 12),
        new THREE.MeshStandardMaterial({ color: 0xfacc15 })
      );
      hat.position.y = 1.94;
      g.add(hat);
    }

    g.position.set(x, 0, z);
    scene.add(g);
    return {
      mesh: g,
      hp: isBoss ? 100 : 75,
      isBoss,
      alerted: false,
      dead: false
    };
  }

  function startSniperContract() {
    if (sniperState.active) return;
    sniperState.active = true;
    sniperState.stage = 'eliminate';
    sniperState.hasSniper = true;
    sniperState.ammo = 10;
    startRing.visible = false;

    if (typeof player !== 'undefined' && player) {
      player.currentWeapon = 'sniper';
      player.weapon = 'sniper';
    }

    // Munculkan Ketua Geng (Topi Emas) + 4 Pengawal di Distrik Utara (x: 40, z: -75)
    sniperState.boss = buildGangMember(40, -75, true);
    sniperState.guards = [
      buildGangMember(37, -73, false),
      buildGangMember(43, -73, false),
      buildGangMember(37, -77, false),
      buildGangMember(43, -77, false)
    ];

    showStoryMsg('KONTRAK SNIPER: Ketua Geng (Topi Emas) berada di Utara (X:40, Z:-75). Tekan [KLIK KANAN / Z] untuk Teropong!', 0);
  }

  function toggleScope(forceState) {
    if (!sniperState.hasSniper) return;
    sniperState.isScoped = typeof forceState === 'boolean' ? forceState : !sniperState.isScoped;
    scopeOverlay.style.display = sniperState.isScoped ? 'block' : 'none';
    camera.fov = sniperState.isScoped ? 16 : sniperState.defaultFov;
    camera.updateProjectionMatrix();
    if (typeof player !== 'undefined' && player && player.mesh) {
      player.mesh.visible = !sniperState.isScoped;
    }
  }

  function fireSniperShot() {
    if (!sniperState.hasSniper || sniperState.ammo <= 0) return;
    sniperState.ammo--;

    // Suara dentuman senapan sniper
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(32, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.36);
    } catch (e) {}

    // Raycast tepat ke tengah layar teropong
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    const targets = [];
    if (sniperState.boss && !sniperState.boss.dead) targets.push(sniperState.boss);
    sniperState.guards.forEach(g => { if (!g.dead) targets.push(g); });

    let hitSomeone = false;
    for (const t of targets) {
      const hits = ray.intersectObjects(t.mesh.children, true);
      if (hits.length > 0) {
        hitSomeone = true;
        t.hp -= 120; // Satu tembakan sniper mematikan
        if (t.hp <= 0) {
          t.dead = true;
          t.mesh.rotation.x = Math.PI / 2;
          t.mesh.position.y = 0.2;
          if (t.isBoss) {
            toggleScope(false);
            sniperState.stage = 'escape';
            sniperState.escapeRing = new THREE.Mesh(
              new THREE.RingGeometry(1.8, 2.5, 24),
              new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide })
            );
            sniperState.escapeRing.rotation.x = -Math.PI / 2;
            sniperState.escapeRing.position.copy(sniperState.escapePoint);
            scene.add(sniperState.escapeRing);
            showStoryMsg('TARGET TEWAS! Kabur ke Titik Hijau Aman (X:-45, Z:45) untuk ambil bayaran $25.000!', 0);
          }
        }
        break;
      }
    }

    // Jika meleset atau menembak pengawal, seluruh geng panik
    if (sniperState.boss && !sniperState.boss.dead) {
      sniperState.boss.alerted = true;
      sniperState.guards.forEach(g => (g.alerted = true));
      if (!hitSomeone) {
        showStoryMsg('TEMBAKAN MELESET! Ketua Geng panik & mulai lari, cepat habisi sebelum kabur!', 4000);
      }
    }
  }

  // 4. KONTROL TOMBOL & MOUSE SNIPER
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'm' && !sniperState.active) startSniperContract();
    if (k === 'z' && sniperState.hasSniper) toggleScope();
    if (e.key === 'Shift') sniperState.holdBreath = true;
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'Shift') sniperState.holdBreath = false;
  });

  window.addEventListener('mousedown', (e) => {
    if (!sniperState.hasSniper) return;
    if (e.button === 2) {
      e.preventDefault();
      toggleScope();
    } else if (e.button === 0 && sniperState.isScoped) {
      fireSniperShot();
    }
  });

  window.addEventListener('contextmenu', (e) => {
    if (sniperState.hasSniper) e.preventDefault();
  });

  // 5. UPDATE LOOP MISI SNIPER
  function sniperLoop() {
    if (typeof player !== 'undefined' && player && player.mesh) {
      // Cek pemain masuk lingkaran kuning mulai misi
      if (!sniperState.active && player.mesh.position.distanceTo(startSpot) < 2.8) {
        startSniperContract();
      }

      // Efek goyangan napas saat memakai teropong (berkurang jika tekan Shift)
      if (sniperState.isScoped) {
        const sway = sniperState.holdBreath ? 0.0002 : 0.0022;
        const t = performance.now() * 0.003;
        camera.rotation.y += Math.sin(t) * sway;
        camera.rotation.x += Math.cos(t * 1.3) * sway;

        const infoEl = document.getElementById('scopeHudInfo');
        if (infoEl && sniperState.boss) {
          const dist = Math.round(player.mesh.position.distanceTo(sniperState.boss.mesh.position));
          infoEl.textContent = `JARAK TARGET: ${dist}m | PELURU: ${sniperState.ammo} | ${sniperState.holdBreath ? 'NAPAS DITAHAN (STABIL)' : '[SHIFT] TAHAN NAPAS'}`;
        }
      }

      // Gerakan Ketua Geng & Pengawal jika panik
      if (sniperState.stage === 'eliminate' && sniperState.boss && !sniperState.boss.dead && sniperState.boss.alerted) {
        sniperState.boss.mesh.position.z -= 0.08;
        sniperState.guards.forEach((g) => {
          if (!g.dead) {
            const dir = new THREE.Vector3().subVectors(player.mesh.position, g.mesh.position).normalize();
            g.mesh.position.addScaledVector(dir, 0.05);
          }
        });
      }

      // Cek pemain sampai ke titik kabur hijau
      if (sniperState.stage === 'escape' && player.mesh.position.distanceTo(sniperState.escapePoint) < 3.2) {
        sniperState.stage = 'idle';
        sniperState.active = false;
        if (sniperState.escapeRing) scene.remove(sniperState.escapeRing);
        if (typeof player.money === 'number') player.money += 25000;
        showStoryMsg('MISI SNIPER SELESAI! Kontrak tuntas, kamu menerima bayaran +$25.000!', 6000);
      }
    }
    requestAnimationFrame(sniperLoop);
  }
  requestAnimationFrame(sniperLoop);
})();
  // ============================================================================
// GEDUNG MARKAS SNIPER (MASUK INTERIOR + LAPTOP INTELIJEN + RAK SENJATA)
// ============================================================================
(function initSniperHideoutBuilding() {
  if (typeof scene === 'undefined' || typeof camera === 'undefined') return;

  // Lokasi gedung pengintai tepat menghadap distrik utara (X: 35, Z: -20)
  const bX = 35;
  const bZ = -20;
  const hideout = new THREE.Group();
  hideout.position.set(bX, 0, bZ);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25 });

  // Lantai Bawah & Lantai 2 (Tinggi 4.5m biar sudut tembak sniper enak)
  const floor1 = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 10), floorMat);
  floor1.position.y = 0.15;
  const floor2 = new THREE.Mesh(new THREE.BoxGeometry(12, 0.35, 10), floorMat);
  floor2.position.y = 4.5;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.4, 10.6), wallMat);
  roof.position.y = 8.8;
  hideout.add(floor1, floor2, roof);

  // Dinding Kiri & Kanan
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.8, 10), wallMat);
  leftWall.position.set(-5.8, 4.4, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.8, 10), wallMat);
  rightWall.position.set(5.8, 4.4, 0);
  hideout.add(leftWall, rightWall);

  // Dinding Selatan (Pintu Masuk Lebar di Tengah)
  const backLeft = new THREE.Mesh(new THREE.BoxGeometry(4.2, 8.8, 0.4), wallMat);
  backLeft.position.set(-3.9, 4.4, 4.8);
  const backRight = new THREE.Mesh(new THREE.BoxGeometry(4.2, 8.8, 0.4), wallMat);
  backRight.position.set(3.9, 4.4, 4.8);
  const backTop = new THREE.Mesh(new THREE.BoxGeometry(3.6, 5.2, 0.4), wallMat);
  backTop.position.set(0, 6.2, 4.8);
  hideout.add(backLeft, backRight, backTop);

  // Dinding Utara (Menghadap Target: Lantai 2 pakai Jendela Pengintai Besar)
  const frontBottom = new THREE.Mesh(new THREE.BoxGeometry(12, 5.4, 0.4), wallMat);
  frontBottom.position.set(0, 2.7, -4.8);
  const sniperWindow = new THREE.Mesh(new THREE.BoxGeometry(11.2, 3.2, 0.15), glassMat);
  sniperWindow.position.set(0, 7.0, -4.8);
  hideout.add(frontBottom, sniperWindow);

  // Tangga Jalan Naik dari Lantai 1 ke Lantai 2 (Sisi Kiri Dalam)
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 6.8), new THREE.MeshStandardMaterial({ color: 0x475569 }));
  ramp.position.set(-4.2, 2.3, 0.5);
  ramp.rotation.x = Math.atan2(4.5, 6.2);
  hideout.add(ramp);

  // Papan Nama Gedung di Atas Pintu Masuk
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512; signCanvas.height = 128;
  const sCtx = signCanvas.getContext('2d');
  sCtx.fillStyle = '#0f172a'; sCtx.fillRect(0, 0, 512, 128);
  sCtx.strokeStyle = '#facc15'; sCtx.lineWidth = 6; sCtx.strokeRect(4, 4, 504, 120);
  sCtx.fillStyle = '#facc15'; sCtx.font = 'bold 34px sans-serif'; sCtx.textAlign = 'center';
  sCtx.fillText('SAFEHOUSE & POS SNIPER', 256, 56);
  sCtx.fillStyle = '#e2e8f0'; sCtx.font = '22px sans-serif';
  sCtx.fillText('MASUK LEWAT PINTU SELATAN', 256, 98);
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 1.3, 0.25),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signCanvas) })
  );
  signBoard.position.set(0, 4.4, 5.1);
  hideout.add(signBoard);

  // --- FASILITAS LANTAI 2 (MEJA LAPTOP INTELIJEN, RAK SNIPER, KOTAK P3K) ---
  // 1. Meja Kerja + Laptop Menyala
  const desk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 1.4), new THREE.MeshStandardMaterial({ color: 0x78350f }));
  desk.position.set(2.2, 5.1, -2.5);
  const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.55), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
  laptopBase.position.set(2.2, 5.6, -2.5);
  const laptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.52, 0.06), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  laptopScreen.position.set(2.2, 5.86, -2.75);
  laptopScreen.rotation.x = 0.2;
  hideout.add(desk, laptopBase, laptopScreen);

  // 2. Rak Senjata Sniper
  const rack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 0.7), new THREE.MeshStandardMaterial({ color: 0x27272a }));
  rack.position.set(-1.5, 5.55, -3.6);
  const rifleProp = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
  rifleProp.position.set(-1.5, 5.8, -3.2);
  hideout.add(rack, rifleProp);

  // 3. Kotak P3K & Sofa Istirahat
  const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 1.1), new THREE.MeshStandardMaterial({ color: 0x991b1b }));
  sofa.position.set(3.2, 5.05, 2.5);
  const medkit = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.5), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  medkit.position.set(3.2, 5.7, 2.5);
  hideout.add(sofa, medkit);

  scene.add(hideout);

  // HUD Interaksi Fasilitas dalam Gedung
  const interactHint = document.createElement('div');
  interactHint.style.cssText = `
    position: fixed; bottom: 115px; left: 50%; transform: translateX(-50%);
    background: rgba(15, 23, 42, 0.92); color: #38bdf8; border: 1px solid #38bdf8;
    padding: 7px 14px; border-radius: 6px; font-family: sans-serif; font-size: 13px;
    font-weight: bold; z-index: 9996; display: none;
  `;
  document.body.appendChild(interactHint);

  let activeFacility = null;

  // Koordinat dunia fasilitas di lantai 2
  const laptopWorldPos = new THREE.Vector3(bX + 2.2, 4.65, bZ - 2.5);
  const rackWorldPos = new THREE.Vector3(bX - 1.5, 4.65, bZ - 3.6);
  const medkitWorldPos = new THREE.Vector3(bX + 3.2, 4.65, bZ + 2.5);

  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'e' || !activeFacility) return;

    if (activeFacility === 'laptop') {
      interactHint.textContent = 'INTELIJEN: Target Boss Naga Hitam terdeteksi di Utara (X:40, Z:-75)! Tekan [M] lalu [KLIK KANAN / Z] di jendela!';
      // Trigger misi sniper otomatis jika belum aktif
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
    } else if (activeFacility === 'rack') {
      if (typeof player !== 'undefined' && player) {
        player.currentWeapon = 'sniper';
        player.weapon = 'sniper';
      }
      interactHint.textContent = 'SENJATA DIAMBIL: Sniper Rifle + Teropong 4x siap dipakai dari jendela depan!';
    } else if (activeFacility === 'medkit') {
      if (typeof player !== 'undefined' && player && typeof player.hp === 'number') {
        player.hp = player.maxHp || 100;
      }
      interactHint.textContent = 'MEDKIT DIGUNAKAN: Darah pulih 100%!';
    }
  });

  function hideoutLoop() {
    if (typeof player !== 'undefined' && player && player.mesh) {
      const p = player.mesh.position;
      const inX = Math.abs(p.x - bX) < 5.4;
      const inZ = Math.abs(p.z - bZ) < 4.5;

      // Naik-turun tangga otomatis ke lantai 2 saat berjalan di area tangga kiri
      if (inX && inZ && p.x < bX - 2.8) {
        const progress = Math.max(0, Math.min(1, (3.6 - (p.z - bZ)) / 6.6));
        p.y = progress * 4.65;
      } else if (!inX || !inZ) {
        if (p.y > 0.1 && p.y <= 4.8) p.y = 0;
      }

      // Cek jarak ke fasilitas di lantai 2
      if (p.y > 3.8 && inX && inZ) {
        if (p.distanceTo(laptopWorldPos) < 2.2) {
          activeFacility = 'laptop';
          interactHint.textContent = 'Tekan [E] untuk Akses Laptop Intelijen & Lacak Target Sniper';
          interactHint.style.display = 'block';
        } else if (p.distanceTo(rackWorldPos) < 2.2) {
          activeFacility = 'rack';
          interactHint.textContent = 'Tekan [E] untuk Ambil Senjata Sniper Rifle';
          interactHint.style.display = 'block';
        } else if (p.distanceTo(medkitWorldPos) < 2.2) {
          activeFacility = 'medkit';
          interactHint.textContent = 'Tekan [E] untuk Gunakan Kotak P3K (Full HP)';
          interactHint.style.display = 'block';
        } else {
          activeFacility = null;
          interactHint.style.display = 'none';
        }
      } else {
        activeFacility = null;
        interactHint.style.display = 'none';
      }
    }
    requestAnimationFrame(hideoutLoop);
  }
  requestAnimationFrame(hideoutLoop);
})();
  // ============================================================================
// MAIN MENU (START), TOMBOL PAUSE, & BUKU PANDUAN KONTROL LENGKAP
// ============================================================================
(function initMenuPauseAndGuideBook() {
  // 1. OVERLAY MAIN MENU (LAYAR AWAL START GAME)
  const mainMenu = document.createElement('div');
  mainMenu.id = 'kotaMerdekaMainMenu';
  mainMenu.style.cssText = `
    position: fixed; inset: 0; z-index: 10050;
    background: linear-gradient(135deg, rgba(15,23,42,0.96), rgba(30,41,59,0.94));
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    color: #f8fafc; font-family: sans-serif; text-align: center; padding: 20px;
  `;
  mainMenu.innerHTML = `
    <div style="font-size: 13px; letter-spacing: 3px; color: #facc15; font-weight: bold; margin-bottom: 6px;">OPEN WORLD ACTION 3D</div>
    <h1 style="font-size: 38px; margin: 0 0 8px; color: #ffffff; text-shadow: 0 4px 16px rgba(0,0,0,0.6);">KOTA MERDEKA 3D</h1>
    <p style="max-width: 440px; font-size: 13px; color: #cbd5e1; margin: 0 0 24px; line-height: 1.5;">
      Jelajahi kota bebas, kendarai mobil & motor, jalankan kontrak Sniper jarak jauh, dan kuasai jalanan!
    </p>
    <div style="display: flex; flex-direction: column; gap: 12px; width: 240px;">
      <button id="btnStartMainGame" style="padding: 13px 20px; font-size: 15px; font-weight: bold; border: none; border-radius: 8px; background: #22c55e; color: #052e16; cursor: pointer; box-shadow: 0 4px 14px rgba(34,197,94,0.4);">
        ▶ START GAME
      </button>
      <button id="btnOpenGuideFromMenu" style="padding: 11px 20px; font-size: 14px; font-weight: bold; border: 1px solid #38bdf8; border-radius: 8px; background: rgba(15,23,42,0.8); color: #38bdf8; cursor: pointer;">
        📖 BUKU PANDUAN KONTROL
      </button>
    </div>
  `;
  document.body.appendChild(mainMenu);

  // 2. TOMBOL PAUSE & BUKU PANDUAN DI POJOK KIRI ATAS SAAT BERMAIN
  const topControlBar = document.createElement('div');
  topControlBar.style.cssText = `
    position: fixed; top: 12px; left: 12px; z-index: 10020;
    display: flex; gap: 8px; font-family: sans-serif;
  `;
  topControlBar.innerHTML = `
    <button id="btnPauseGame" style="padding: 7px 12px; font-size: 12px; font-weight: bold; border: 1px solid #facc15; border-radius: 6px; background: rgba(15,23,42,0.88); color: #facc15; cursor: pointer;">
      ⏸ PAUSE [P]
    </button>
    <button id="btnGuideQuick" style="padding: 7px 12px; font-size: 12px; font-weight: bold; border: 1px solid #38bdf8; border-radius: 6px; background: rgba(15,23,42,0.88); color: #38bdf8; cursor: pointer;">
      📖 PANDUAN [H]
    </button>
  `;
  document.body.appendChild(topControlBar);

  // 3. OVERLAY MENU PAUSE
  const pauseOverlay = document.createElement('div');
  pauseOverlay.id = 'kotaMerdekaPauseMenu';
  pauseOverlay.style.cssText = `
    position: fixed; inset: 0; z-index: 10040;
    background: rgba(2, 6, 23, 0.85); backdrop-filter: blur(4px);
    display: none; flex-direction: column; align-items: center; justify-content: center;
    color: #f8fafc; font-family: sans-serif; text-align: center;
  `;
  pauseOverlay.innerHTML = `
    <h2 style="font-size: 30px; margin: 0 0 6px; color: #facc15;">⏸ GAME DIJEDA (PAUSE)</h2>
    <p style="font-size: 13px; color: #94a3b8; margin: 0 0 22px;">Pilih opsi di bawah untuk melanjutkan permainan</p>
    <div style="display: flex; flex-direction: column; gap: 11px; width: 250px;">
      <button id="btnResumeGame" style="padding: 12px; font-size: 14px; font-weight: bold; border: none; border-radius: 8px; background: #22c55e; color: #052e16; cursor: pointer;">
        ▶ LANJUTKAN MAIN [P]
      </button>
      <button id="btnGuideFromPause" style="padding: 11px; font-size: 14px; font-weight: bold; border: 1px solid #38bdf8; border-radius: 8px; background: #0f172a; color: #38bdf8; cursor: pointer;">
        📖 BUKA BUKU PANDUAN
      </button>
      <button id="btnBackToMainMenu" style="padding: 11px; font-size: 14px; font-weight: bold; border: 1px solid #ef4444; border-radius: 8px; background: #450a0a; color: #fecaca; cursor: pointer;">
        🏠 KEMBALI KE MAIN MENU
      </button>
    </div>
  `;
  document.body.appendChild(pauseOverlay);

  // 4. MODAL BUKU PANDUAN KONTROL LENGKAP
  const guideModal = document.createElement('div');
  guideModal.id = 'kotaMerdekaGuideModal';
  guideModal.style.cssText = `
    position: fixed; inset: 0; z-index: 10060;
    background: rgba(2, 6, 23, 0.92);
    display: none; align-items: center; justify-content: center;
    padding: 16px; font-family: sans-serif; color: #f1f5f9;
  `;
  guideModal.innerHTML = `
    <div style="background: #0f172a; border: 1px solid #38bdf8; border-radius: 12px; max-width: 560px; width: 100%; max-height: 85vh; overflow-y: auto; padding: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.7);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 10px; margin-bottom: 14px;">
        <h3 style="margin: 0; color: #38bdf8; font-size: 18px;">📖 BUKU PANDUAN KONTROL KOTA MERDEKA 3D</h3>
        <button id="btnCloseGuide" style="background: #ef4444; color: #fff; border: none; border-radius: 6px; padding: 5px 10px; font-weight: bold; cursor: pointer;">✕ TUTUP</button>
      </div>

      <div style="display: grid; gap: 12px; font-size: 13px; line-height: 1.55;">
        <div style="background: #1e293b; padding: 10px 12px; border-radius: 8px;">
          <div style="color: #facc15; font-weight: bold; margin-bottom: 4px;">🏃 GERAKAN KARAKTER</div>
          <div>• <b>W / A / S / D</b> atau <b>Panah</b> : Jalan Maju, Kiri, Mundur, Kanan</div>
          <div>• <b>Shift (Tahan)</b> : Lari Cepat (Sprint)</div>
          <div>• <b>Spasi</b> : Lompat</div>
        </div>

        <div style="background: #1e293b; padding: 10px 12px; border-radius: 8px;">
          <div style="color: #4ade80; font-weight: bold; margin-bottom: 4px;">🚗 KENDARAAN (MOBIL & MOTOR)</div>
          <div>• <b>F</b> atau <b>Enter</b> : Naik / Turun Kendaraan</div>
          <div>• <b>W / S</b> : Gas Maju & Rem / Mundur</div>
          <div>• <b>A / D</b> : Belok Kiri & Kanan</div>
          <div>• <b>E</b> (di lingkaran SPBU) : Isi Bensin Kendaraan</div>
        </div>

        <div style="background: #1e293b; padding: 10px 12px; border-radius: 8px;">
          <div style="color: #f87171; font-weight: bold; margin-bottom: 4px;">🔫 SENJATA & PERTEMPURAN</div>
          <div>• <b>Klik Kiri Mouse</b> : Tembak / Pukul</div>
          <div>• <b>1 - 5</b> / <b>Q</b> / <b>Scroll Mouse</b> : Ganti Senjata (Tangan, Pistol, Shotgun, SMG, Rifle)</div>
          <div>• <b>R</b> : Isi Ulang Peluru (Reload)</div>
        </div>

        <div style="background: #1e293b; padding: 10px 12px; border-radius: 8px;">
          <div style="color: #c084fc; font-weight: bold; margin-bottom: 4px;">🎯 MISI SNIPER & MARKAS PENGINTAI (X:35, Z:-20)</div>
          <div>• <b>E</b> (di dalam Gedung Markas Lantai 2) : Akses <b>Laptop Intelijen</b>, ambil <b>Sniper Rifle</b> di rak, atau pakai <b>Kotak P3K</b></div>
          <div>• <b>M</b> : Mulai Kontrak Misi Sniper</div>
          <div>• <b>Klik Kanan</b> atau <b>Z</b> : Buka / Tutup Teropong Sniper (Zoom 4x)</div>
          <div>• <b>Shift</b> (saat meneropong) : Tahan Napas agar bidikan diam stabil</div>
        </div>

        <div style="background: #1e293b; padding: 10px 12px; border-radius: 8px;">
          <div style="color: #38bdf8; font-weight: bold; margin-bottom: 4px;">🏪 TOKO, LAYANAN & SISTEM</div>
          <div>• <b>B</b> (di zona Bengkel, Toko Senjata, Butik, Gym, Black Market) : Buka Menu Layanan</div>
          <div>• <b>P</b> : Pause / Lanjutkan Permainan</div>
          <div>• <b>H</b> : Buka / Tutup Buku Panduan ini</div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(guideModal);

  // 5. LOGIKA STATUS PAUSE & NAVIGASI MENU
  window.isGamePaused = true; // Mulai dalam keadaan di Main Menu

  function setPaused(state) {
    window.isGamePaused = state;
    pauseOverlay.style.display = state && mainMenu.style.display === 'none' ? 'flex' : 'none';
  }

  document.getElementById('btnStartMainGame').onclick = () => {
    mainMenu.style.display = 'none';
    setPaused(false);
  };

  document.getElementById('btnPauseGame').onclick = () => {
    if (mainMenu.style.display !== 'none') return;
    setPaused(!window.isGamePaused);
  };

  document.getElementById('btnResumeGame').onclick = () => setPaused(false);

  document.getElementById('btnBackToMainMenu').onclick = () => {
    pauseOverlay.style.display = 'none';
    guideModal.style.display = 'none';
    mainMenu.style.display = 'flex';
    window.isGamePaused = true;
  };

  function toggleGuide(force) {
    const show = typeof force === 'boolean' ? force : guideModal.style.display === 'none';
    guideModal.style.display = show ? 'flex' : 'none';
  }

  document.getElementById('btnOpenGuideFromMenu').onclick = () => toggleGuide(true);
  document.getElementById('btnGuideQuick').onclick = () => {
    if (mainMenu.style.display === 'none') setPaused(true);
    toggleGuide(true);
  };
  document.getElementById('btnGuideFromPause').onclick = () => toggleGuide(true);
  document.getElementById('btnCloseGuide').onclick = () => toggleGuide(false);

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'p' && mainMenu.style.display === 'none') {
      if (guideModal.style.display !== 'none') {
        toggleGuide(false);
      } else {
        setPaused(!window.isGamePaused);
      }
    } else if (k === 'h') {
      if (guideModal.style.display === 'none') {
        if (mainMenu.style.display === 'none') setPaused(true);
        toggleGuide(true);
      } else {
        toggleGuide(false);
      }
    }
  });
})();
  // ============================================================================
// AUTO-TUTUP TEROPONG SNIPER SAAT TEKAN ESC / BUKA HP / PAUSE / GANTI SENJATA
// ============================================================================
(function fixSniperScopeExit() {
  function forceCloseScope() {
    const ov = document.getElementById('sniperScopeOverlay');
    if (ov && ov.style.display !== 'none') {
      ov.style.display = 'none';
      if (typeof camera !== 'undefined') {
        camera.fov = 60;
        camera.updateProjectionMatrix();
      }
      if (typeof player !== 'undefined' && player && player.mesh) {
        player.mesh.visible = true;
      }
    }
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'escape' || k === 'x' || k === 'p' || k === 'h' || k === 'q' || (k >= '1' && k <= '5')) {
      forceCloseScope();
    }
  });

  // Tutup teropong otomatis jika layar HP iFruit sedang terbuka
  setInterval(() => {
    const bodyText = document.body.innerText || '';
    if (bodyText.includes('Tutup HP [ESC]')) {
      forceCloseScope();
    }
  }, 300);
})();
  // ============================================================================
// FIX JEMBATAN: ANTI-TENGGELAM & SMOOTH NAIK-TURUN DEK JEMBATAN
// ============================================================================
(function fixBridgeSurfacePhysics() {
  if (typeof scene === 'undefined') return;

  const downRay = new THREE.Raycaster();
  const downDir = new THREE.Vector3(0, -1, 0);
  const bridgeMeshes = [];

  // Kumpulkan semua objek jembatan atau jalan menanjak di kota
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const name = (obj.name || '').toLowerCase();
    const pos = obj.position;
    // Deteksi mesh jembatan berdasarkan nama atau posisi di atas sungai/jalan tinggi
    if (
      name.includes('bridge') ||
      name.includes('jembatan') ||
      (pos.y > 0.4 && pos.y < 12 && obj.geometry.type === 'BoxGeometry')
    ) {
      bridgeMeshes.push(obj);
    }
  });

  function getGroundHeightAt(x, z, currentY) {
    if (bridgeMeshes.length === 0) return 0;
    downRay.set(new THREE.Vector3(x, Math.max(currentY + 4, 15), z), downDir);
    const hits = downRay.intersectObjects(bridgeMeshes, false);
    if (hits.length > 0) {
      const topY = hits[0].point.y;
      // Abaikan atap gedung tinggi (> 8m), hanya ambil dek jembatan
      if (topY > 0.1 && topY < 7.5) return topY;
    }
    return 0;
  }

  function bridgeTick() {
    // 1. Sesuaikan ketinggian kendaraan yang sedang dikendarai
    if (typeof player !== 'undefined' && player) {
      const v = player.vehicle || player.currentVehicle || player.inVehicle;
      if (v && v.mesh) {
        const targetY = getGroundHeightAt(v.mesh.position.x, v.mesh.position.z, v.mesh.position.y);
        v.mesh.position.y += (targetY - v.mesh.position.y) * 0.45;
      } else if (player.mesh && player.mesh.position.y < 4.2) {
        // 2. Sesuaikan ketinggian karakter saat jalan kaki di jembatan
        const targetY = getGroundHeightAt(player.mesh.position.x, player.mesh.position.z, player.mesh.position.y);
        if (targetY > 0 || player.mesh.position.y > 0) {
          player.mesh.position.y += (targetY - player.mesh.position.y) * 0.45;
        }
      }
    }
    requestAnimationFrame(bridgeTick);
  }

  requestAnimationFrame(bridgeTick);
})();
  // ============================================================================
// PETA KOTA AKURAT (FULL MAP INTERAKTIF + GPS WAYPOINT + RADAR LOKASI)
// ============================================================================
(function initAccurateCityMap() {
  if (typeof scene === 'undefined') return;

  // 1. TOMBOL BUKA PETA KOTA DI POJOK KIRI ATAS
  const mapBtn = document.createElement('button');
  mapBtn.textContent = '🗺️ PETA [N]';
  mapBtn.style.cssText = `
    position: fixed; top: 12px; left: 215px; z-index: 10020;
    padding: 7px 12px; font-size: 12px; font-weight: bold;
    border: 1px solid #22c55e; border-radius: 6px;
    background: rgba(15,23,42,0.88); color: #4ade80; cursor: pointer;
    font-family: sans-serif;
  `;
  document.body.appendChild(mapBtn);

  // 2. MODAL PETA KOTA LAYAR PENUH
  const mapModal = document.createElement('div');
  mapModal.id = 'fullCityMapModal';
  mapModal.style.cssText = `
    position: fixed; inset: 0; z-index: 10055;
    background: rgba(2, 6, 23, 0.92); backdrop-filter: blur(4px);
    display: none; flex-direction: column; align-items: center; justify-content: center;
    font-family: sans-serif; color: #f8fafc; padding: 16px;
  `;
  mapModal.innerHTML = `
    <div style="background: #0f172a; border: 2px solid #22c55e; border-radius: 12px; padding: 14px; max-width: 620px; width: 100%; box-shadow: 0 12px 32px rgba(0,0,0,0.75);">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
        <div>
          <div style="font-size: 16px; font-weight: bold; color: #4ade80;">🗺️ PETA NAVIGASI KOTA MERDEKA 3D</div>
          <div style="font-size: 11px; color: #94a3b8;">Klik lokasi mana saja di peta untuk memasang Penunjuk Arah GPS</div>
        </div>
        <div style="display: flex; gap: 6px;">
          <button id="btnClearWaypoint" style="background: #334155; color: #f8fafc; border: none; border-radius: 6px; padding: 6px 10px; font-size: 12px; cursor: pointer;">Hapus Pin</button>
          <button id="btnCloseCityMap" style="background: #ef4444; color: #fff; border: none; border-radius: 6px; padding: 6px 10px; font-weight: bold; font-size: 12px; cursor: pointer;">✕ TUTUP [N]</button>
        </div>
      </div>
      <canvas id="accurateMapCanvas" width="560" height="560" style="width: 100%; max-width: 560px; height: auto; aspect-ratio: 1/1; background: #1e293b; border-radius: 8px; border: 1px solid #475569; cursor: crosshair; display: block; margin: 0 auto;"></canvas>
      <div style="display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin-top: 10px; font-size: 11px; color: #cbd5e1;">
        <span>🟢 Posisi Kamu</span>
        <span>🟡 Pin GPS Tujuan</span>
        <span>🔴 Rumah Sakit</span>
        <span>🔵 Polres / SPBU</span>
        <span>🟠 Bengkel</span>
        <span>🟣 Toko Senjata</span>
        <span>⭐ Pos Sniper (X:35, Z:-20)</span>
      </div>
    </div>
  `;
  document.body.appendChild(mapModal);

  const canvas = document.getElementById('accurateMapCanvas');
  const ctx = canvas.getContext('2d');
  const WORLD_RADIUS = 160; // Jangkauan peta -160 s/d +160
  let gpsWaypoint = null;

  // 3. KUMPULKAN DATA LOKASI & GEOMETRI JALAN DARI SCENE SECARA OTOMATIS
  const mapPois = [
    { name: 'POS SNIPER', x: 35, z: -20, color: '#facc15', icon: '★' },
    { name: 'TARGET GENG', x: 40, z: -75, color: '#ef4444', icon: '☠' }
  ];

  const knownVars = [
    { v: typeof gasStationZone !== 'undefined' ? gasStationZone : null, name: 'SPBU', color: '#38bdf8', icon: '⛽' },
    { v: typeof hospitalZone !== 'undefined' ? hospitalZone : null, name: 'RS KOTA', color: '#f87171', icon: '✚' },
    { v: typeof garageZone !== 'undefined' ? garageZone : null, name: 'BENGKEL', color: '#fb923c', icon: '🔧' },
    { v: typeof gunShopZone !== 'undefined' ? gunShopZone : null, name: 'SENJATA', color: '#c084fc', icon: '🔫' },
    { v: typeof boutiqueZone !== 'undefined' ? boutiqueZone : null, name: 'BUTIK', color: '#f472b6', icon: '👕' },
    { v: typeof safehouseZone !== 'undefined' ? safehouseZone : null, name: 'SAFEHOUSE', color: '#60a5fa', icon: '🏠' },
    { v: typeof gymZone !== 'undefined' ? gymZone : null, name: 'GYM', color: '#4ade80', icon: '💪' },
    { v: typeof blackMarketZone !== 'undefined' ? blackMarketZone : null, name: 'BLACK MKT', color: '#a855f7', icon: '🕶' }
  ];

  knownVars.forEach((item) => {
    if (item.v && item.v.position) {
      mapPois.push({ name: item.name, x: item.v.position.x, z: item.v.position.z, color: item.color, icon: item.icon });
    }
  });

  // Pindai jalan, sungai, jembatan, dan gedung dari scene
  const staticBlocks = [];
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || !obj.geometry.parameters) return;
    const p = obj.geometry.parameters;
    if (!p.width || !p.depth) return;
    const col = obj.material?.color?.getHex?.() || 0;
    const wp = new THREE.Vector3();
    obj.getWorldPosition(wp);
    if (Math.abs(wp.x) > WORLD_RADIUS + 20 || Math.abs(wp.z) > WORLD_RADIUS + 20) return;

    let kind = null;
    if (col === 0x0284c7 || col === 0x0ea5e9 || col === 0x1d4ed8 || (obj.name || '').toLowerCase().includes('river')) {
      kind = 'water';
    } else if (p.height && p.height < 0.6 && (p.width > 12 || p.depth > 12)) {
      kind = 'road';
    } else if (p.height && p.height >= 4 && p.width >= 4 && p.depth >= 4) {
      kind = 'building';
    }

    if (kind) {
      staticBlocks.push({ x: wp.x, z: wp.z, w: p.width, d: p.depth, kind });
    }
  });

  function worldToCanvas(wx, wz) {
    const cx = ((wx + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * canvas.width;
    const cz = ((wz + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * canvas.height;
    return { x: cx, y: cz };
  }

  function canvasToWorld(cx, cz) {
    const wx = (cx / canvas.width) * (WORLD_RADIUS * 2) - WORLD_RADIUS;
    const wz = (cz / canvas.height) * (WORLD_RADIUS * 2) - WORLD_RADIUS;
    return { x: Math.round(wx), z: Math.round(wz) };
  }

  function renderFullMap() {
    ctx.fillStyle = '#14532d'; // Area hijau kota
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Gambar grid koordinat
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let g = -150; g <= 150; g += 50) {
      const p1 = worldToCanvas(g, -WORLD_RADIUS);
      const p2 = worldToCanvas(g, WORLD_RADIUS);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();

      const p3 = worldToCanvas(-WORLD_RADIUS, g);
      const p4 = worldToCanvas(WORLD_RADIUS, g);
      ctx.beginPath(); ctx.moveTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y); ctx.stroke();
    }

    // Gambar sungai, jalan raya, dan blok gedung
    ['water', 'road', 'building'].forEach((layer) => {
      staticBlocks.forEach((b) => {
        if (b.kind !== layer) return;
        const topLeft = worldToCanvas(b.x - b.w / 2, b.z - b.d / 2);
        const wPx = (b.w / (WORLD_RADIUS * 2)) * canvas.width;
        const dPx = (b.d / (WORLD_RADIUS * 2)) * canvas.height;
        ctx.fillStyle = layer === 'water' ? '#0284c7' : layer === 'road' ? '#334155' : '#64748b';
        ctx.fillRect(topLeft.x, topLeft.y, Math.max(2, wPx), Math.max(2, dPx));
      });
    });

    // Gambar semua titik penting (POI) + Label Nama
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    mapPois.forEach((poi) => {
      const pt = worldToCanvas(poi.x, poi.z);
      ctx.fillStyle = poi.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.fillText(poi.name, pt.x, pt.y - 10);
    });

    // Gambar GPS Waypoint jika pemain sudah klik lokasi tujuan
    if (gpsWaypoint) {
      const wpPt = worldToCanvas(gpsWaypoint.x, gpsWaypoint.z);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(wpPt.x, wpPt.y, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillText(`TUJUAN (${gpsWaypoint.x}, ${gpsWaypoint.z})`, wpPt.x, wpPt.y + 22);
    }

    // Gambar posisi pemain & arah hadap secara real-time
    if (typeof player !== 'undefined' && player && player.mesh) {
      const plPt = worldToCanvas(player.mesh.position.x, player.mesh.position.z);
      if (gpsWaypoint) {
        const wpPt = worldToCanvas(gpsWaypoint.x, gpsWaypoint.z);
        ctx.strokeStyle = '#facc15';
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(plPt.x, plPt.y);
        ctx.lineTo(wpPt.x, wpPt.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.save();
      ctx.translate(plPt.x, plPt.y);
      ctx.rotate(-player.mesh.rotation.y);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, 8);
      ctx.lineTo(0, 4);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // 4. PENUNJUK ARAH GPS (3D BEAM DI DUNIA + KOMPAS JARAK DI LAYAR)
  const gpsBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 40, 12),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45 })
  );
  gpsBeam.visible = false;
  scene.add(gpsBeam);

  const gpsHud = document.createElement('div');
  gpsHud.style.cssText = `
    position: fixed; top: 48px; left: 12px; z-index: 10019;
    background: rgba(15,23,42,0.88); border: 1px solid #facc15; color: #fef08a;
    padding: 5px 10px; border-radius: 6px; font-family: sans-serif; font-size: 12px;
    font-weight: bold; display: none;
  `;
  document.body.appendChild(gpsHud);

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cz = (e.clientY - rect.top) * scaleY;
    gpsWaypoint = canvasToWorld(cx, cz);
    gpsBeam.position.set(gpsWaypoint.x, 20, gpsWaypoint.z);
    gpsBeam.visible = true;
    renderFullMap();
  });

  document.getElementById('btnClearWaypoint').onclick = () => {
    gpsWaypoint = null;
    gpsBeam.visible = false;
    gpsHud.style.display = 'none';
    renderFullMap();
  };

  function toggleCityMap(force) {
    const show = typeof force === 'boolean' ? force : mapModal.style.display === 'none';
    mapModal.style.display = show ? 'flex' : 'none';
    if (show) renderFullMap();
  }

  mapBtn.onclick = () => toggleCityMap();
  document.getElementById('btnCloseCityMap').onclick = () => toggleCityMap(false);

  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'n') toggleCityMap();
  });

  // Update GPS jarak & status peta tiap frame
  function mapTick() {
    if (mapModal.style.display !== 'none') renderFullMap();

    if (gpsWaypoint && typeof player !== 'undefined' && player && player.mesh) {
      const dist = Math.round(
        Math.hypot(gpsWaypoint.x - player.mesh.position.x, gpsWaypoint.z - player.mesh.position.z)
      );
      if (dist <= 4) {
        gpsWaypoint = null;
        gpsBeam.visible = false;
        gpsHud.style.display = 'none';
      } else {
        gpsHud.style.display = 'block';
        gpsHud.textContent = `📍 GPS TUJUAN (${gpsWaypoint.x}, ${gpsWaypoint.z}) — Jarak: ${dist}m`;
      }
    }
    requestAnimationFrame(mapTick);
  }
  requestAnimationFrame(mapTick);
})();
  // ============================================================================
// KUNCI SNIPER: HANYA AKTIF SETELAH SAMPAI TITIK MISI / LAPTOP INTELIJEN
// ============================================================================
(function lockSniperUntilMissionActive() {
  let missionUnlocked = false;
  const startSpot = new THREE.Vector3(35, 0.1, 35);
  const laptopSpot = new THREE.Vector3(37.2, 4.65, -22.5);

  // Blokir teropong & tembakan sniper jika misi belum diambil
  window.addEventListener('mousedown', (e) => {
    if (!missionUnlocked && typeof player !== 'undefined' && player && player.weapon === 'sniper') {
      e.stopImmediatePropagation();
      const ov = document.getElementById('sniperScopeOverlay');
      if (ov) ov.style.display = 'none';
    }
  }, true);

  window.addEventListener('keydown', (e) => {
    if (!missionUnlocked && e.key.toLowerCase() === 'z') {
      e.stopImmediatePropagation();
      const ov = document.getElementById('sniperScopeOverlay');
      if (ov) ov.style.display = 'none';
    }
  }, true);

  setInterval(() => {
    if (typeof player === 'undefined' || !player || !player.mesh) return;

    // Buka kunci hanya jika pemain sudah menginjak titik misi kuning atau memakai Laptop Intelijen
    if (!missionUnlocked) {
      const atStartRing = player.mesh.position.distanceTo(startSpot) < 3.0;
      const atLaptop = player.mesh.position.distanceTo(laptopSpot) < 2.2;
      if (atStartRing || atLaptop) {
        missionUnlocked = true;
      } else if (player.weapon === 'sniper' || player.currentWeapon === 'sniper') {
        player.weapon = 'pistol';
        player.currentWeapon = 'pistol';
        const ov = document.getElementById('sniperScopeOverlay');
        if (ov) ov.style.display = 'none';
      }
    }
  }, 150);
})();
  // ============================================================================
// ZONA PARKIR KENDARAAN & LANDASAN HELIPAD KHUSUS (ANTI-TUMPUK DI ATAS MOBIL)
// ============================================================================
(function initParkingAndHelipadZones() {
  if (typeof scene === 'undefined') return;

  // 1. BUAT LANDASAN HELIPAD KHUSUS DI (X: -55, Z: -55)
  const heliPos = new THREE.Vector3(-55, 0.08, -55);
  const helipadGroup = new THREE.Group();
  helipadGroup.position.copy(heliPos);

  const padCanvas = document.createElement('canvas');
  padCanvas.width = 512; padCanvas.height = 512;
  const pCtx = padCanvas.getContext('2d');
  pCtx.fillStyle = '#1e293b';
  pCtx.fillRect(0, 0, 512, 512);
  pCtx.strokeStyle = '#facc15';
  pCtx.lineWidth = 18;
  pCtx.beginPath();
  pCtx.arc(256, 256, 210, 0, Math.PI * 2);
  pCtx.stroke();
  pCtx.fillStyle = '#facc15';
  pCtx.font = 'bold 240px sans-serif';
  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';
  pCtx.fillText('H', 256, 268);

  const helipadMesh = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.16, 16),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(padCanvas) })
  );
  helipadGroup.add(helipadMesh);
  scene.add(helipadGroup);

  // 2. BUAT AREA PARKIR MOBIL & MOTOR BERMARKA DI (X: -25, Z: 55)
  const parkCenter = new THREE.Vector3(-25, 0.06, 55);
  const parkingGroup = new THREE.Group();
  parkingGroup.position.copy(parkCenter);

  const asphalt = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.12, 14),
    new THREE.MeshStandardMaterial({ color: 0x1e293b })
  );
  parkingGroup.add(asphalt);

  // 6 Slot Parkir Rapi
  const parkingSlots = [];
  for (let i = 0; i < 6; i++) {
    const slotX = -10 + i * 4;
    const line = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.15, 7.5),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    line.position.set(slotX - 2, 0.02, 1.5);
    parkingGroup.add(line);

    parkingSlots.push(new THREE.Vector3(parkCenter.x + slotX, 0, parkCenter.z + 1.5));
  }

  // Papan Tanda Parkir
  const signC = document.createElement('canvas');
  signC.width = 512; signC.height = 128;
  const sCtx = signC.getContext('2d');
  sCtx.fillStyle = '#1d4ed8'; sCtx.fillRect(0, 0, 512, 128);
  sCtx.strokeStyle = '#ffffff'; sCtx.lineWidth = 8; sCtx.strokeRect(6, 6, 500, 116);
  sCtx.fillStyle = '#ffffff'; sCtx.font = 'bold 42px sans-serif'; sCtx.textAlign = 'center';
  sCtx.fillText('AREA PARKIR KENDARAAN', 256, 76);
  const parkSign = new THREE.Mesh(
    new THREE.BoxGeometry(8, 1.5, 0.3),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signC) })
  );
  parkSign.position.set(0, 3.2, -6.5);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
  );
  pole.position.set(0, 1.6, -6.5);
  parkingGroup.add(parkSign, pole);
  scene.add(parkingGroup);

  // 3. RAPKAN POSISI HELIKOPTER & KENDARAAN TERPARKIR AGAR TIDAK TUMPUK
  setTimeout(() => {
    const allVehicles = [];
    if (typeof vehicles !== 'undefined' && Array.isArray(vehicles)) allVehicles.push(...vehicles);
    if (typeof cars !== 'undefined' && Array.isArray(cars)) allVehicles.push(...cars);

    let slotIdx = 0;
    let heliIdx = 0;

    allVehicles.forEach((v) => {
      if (!v || !v.mesh) return;
      const vType = (v.type || v.name || v.kind || '').toLowerCase();
      const isHeli = v.isHelicopter || vType.includes('heli') || vType.includes('chopper');

      if (isHeli) {
        // Pindahkan helikopter ke landasan Helipad khusus (bukan di atas mobil)
        v.mesh.position.set(heliPos.x + heliIdx * 10, 0.2, heliPos.z);
        v.mesh.rotation.set(0, 0, 0);
        heliIdx++;
      } else if (!v.isTraffic && !v.isPolice && slotIdx < parkingSlots.length) {
        // Tata kendaraan pemain/parkir ke petak parkir masing-masing
        const s = parkingSlots[slotIdx++];
        v.mesh.position.set(s.x, 0, s.z);
        v.mesh.rotation.set(0, 0, 0);
      }
    });

    // Pastikan juga jika helikopter disimpan di variabel tersendiri (misal helicopter / heli)
    if (typeof helicopter !== 'undefined' && helicopter && helicopter.mesh) {
      helicopter.mesh.position.set(heliPos.x, 0.2, heliPos.z);
    }
  }, 500);

  // 4. CEGAH HELIKOPTER MENDARAT / TERSANGKUT DI ATAS ATAP MOBIL SAAT TERBANG
  function antiHeliStackLoop() {
    if (typeof helicopter !== 'undefined' && helicopter && helicopter.mesh && helicopter.mesh.position.y < 2.2) {
      const allCars = (typeof vehicles !== 'undefined' ? vehicles : []).concat(typeof cars !== 'undefined' ? cars : []);
      allCars.forEach((c) => {
        if (!c || !c.mesh || c === helicopter) return;
        const dx = helicopter.mesh.position.x - c.mesh.position.x;
        const dz = helicopter.mesh.position.z - c.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 4.5 && helicopter.mesh.position.y > 0.5) {
          // Dorong lembut ke samping agar tidak bertengger di atas kap mobil
          helicopter.mesh.position.x += (dx / (dist || 1)) * 0.25;
          helicopter.mesh.position.z += (dz / (dist || 1)) * 0.25;
        }
      });
    }
    requestAnimationFrame(antiHeliStackLoop);
  }
  requestAnimationFrame(antiHeliStackLoop);
})();
  // ============================================================================
// UPGRADE PETA V2: NAMA WILAYAH JAKARTA, GRID KOORDINAT JELAS & DAFTAR GPS
// ============================================================================
(function upgradeJakartaMapUI() {
  if (typeof scene === 'undefined') return;

  // Hapus modal peta lama jika ada agar diganti dengan versi Jakarta yang lebih jelas
  const oldModal = document.getElementById('fullCityMapModal');
  if (oldModal) oldModal.remove();

  const WORLD_RADIUS = 160;
  let gpsWaypoint = null;

  // 1. PEMBAGIAN 5 WILAYAH JAKARTA DI PETA
  const jakartaDistricts = [
    { name: 'JAKARTA PUSAT', sub: 'Thamrin - Sudirman', x: 0, z: 0, color: 'rgba(250, 204, 21, 0.14)' },
    { name: 'JAKARTA UTARA', sub: 'Tanjung Priok - Ancol', x: 55, z: -85, color: 'rgba(239, 68, 68, 0.14)' },
    { name: 'JAKARTA BARAT', sub: 'Grogol - Kota Tua', x: -85, z: -65, color: 'rgba(56, 189, 248, 0.14)' },
    { name: 'JAKARTA SELATAN', sub: 'Blok M - Kemang', x: -65, z: 85, color: 'rgba(244, 114, 182, 0.14)' },
    { name: 'JAKARTA TIMUR', sub: 'Cawang - Pulogadung', x: 85, z: 75, color: 'rgba(74, 222, 128, 0.14)' }
  ];

  // 2. DAFTAR LOKASI PENTING LENGKAP DENGAN NAMA DAERAH JAKARTA & KOORDINAT
  const locationsList = [
    { name: 'Pos Sniper (Tanjung Priok)', short: 'POS SNIPER', x: 35, z: -20, color: '#facc15' },
    { name: 'Markas Geng (Pelabuhan Utara)', short: 'TARGET GENG', x: 40, z: -75, color: '#ef4444' },
    { name: 'Helipad (Grogol Barat)', short: 'HELIPAD [H]', x: -55, z: -55, color: '#fde047' },
    { name: 'Parkir Utama (Blok M Selatan)', short: 'PARKIR [P]', x: -25, z: 55, color: '#60a5fa' },
    { name: 'Titik Kabur (Kemang Selatan)', short: 'SAFE ESCAPE', x: -45, z: 45, color: '#22c55e' }
  ];

  // Ambil koordinat zona bawaan game jika tersedia
  const extraZones = [
    { z: typeof gasStationZone !== 'undefined' ? gasStationZone : null, name: 'SPBU Pertamina (Thamrin)', short: 'SPBU', color: '#38bdf8' },
    { z: typeof hospitalZone !== 'undefined' ? hospitalZone : null, name: 'RSUD Pusat (Cempaka Putih)', short: 'RS KOTA', color: '#f87171' },
    { z: typeof garageZone !== 'undefined' ? garageZone : null, name: 'Bengkel Pay & Spray (Cawang)', short: 'BENGKEL', color: '#fb923c' },
    { z: typeof gunShopZone !== 'undefined' ? gunShopZone : null, name: 'Ammu-Nation (Senen)', short: 'SENJATA', color: '#c084fc' },
    { z: typeof boutiqueZone !== 'undefined' ? boutiqueZone : null, name: 'Butik Fashion (Kemang)', short: 'BUTIK', color: '#f472b6' },
    { z: typeof safehouseZone !== 'undefined' ? safehouseZone : null, name: 'Safehouse (Menteng)', short: 'SAFEHOUSE', color: '#93c5fd' },
    { z: typeof gymZone !== 'undefined' ? gymZone : null, name: 'Gym & Billiard (Kuningan)', short: 'GYM', color: '#4ade80' },
    { z: typeof blackMarketZone !== 'undefined' ? blackMarketZone : null, name: 'Black Market (Kota Tua)', short: 'BLACK MKT', color: '#a855f7' }
  ];

  extraZones.forEach((item) => {
    if (item.z && item.z.position) {
      locationsList.push({
        name: item.name,
        short: item.short,
        x: Math.round(item.z.position.x),
        z: Math.round(item.z.position.z),
        color: item.color
      });
    }
  });

  function getDistrictName(x, z) {
    let best = jakartaDistricts[0];
    let minD = Infinity;
    jakartaDistricts.forEach((d) => {
      const dist = Math.hypot(x - d.x, z - d.z);
      if (dist < minD) { minD = dist; best = d; }
    });
    return best.name;
  }

  // 3. MODAL PETA JAKARTA + PANEL DAFTAR LOKASI
  const modal = document.createElement('div');
  modal.id = 'fullCityMapModal';
  modal.style.cssText = `
    position: fixed; inset: 0; z-index: 10055;
    background: rgba(2, 6, 23, 0.94); backdrop-filter: blur(5px);
    display: none; align-items: center; justify-content: center;
    font-family: sans-serif; color: #f8fafc; padding: 14px;
  `;

  modal.innerHTML = `
    <div style="background: #0f172a; border: 2px solid #22c55e; border-radius: 12px; padding: 14px; max-width: 820px; width: 100%; max-height: 92vh; overflow-y: auto; box-shadow: 0 12px 35px rgba(0,0,0,0.8);">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 10px; margin-bottom: 12px;">
        <div>
          <div style="font-size: 16px; font-weight: bold; color: #4ade80;">🗺️ PETA WILAYAH DKI JAKARTA — KOTA MERDEKA 3D</div>
          <div id="mapPlayerCoordBar" style="font-size: 12px; color: #facc15; margin-top: 2px;">Posisi Kamu: JAKARTA PUSAT (X: 0, Z: 0)</div>
        </div>
        <div style="display: flex; gap: 6px;">
          <button id="btnClearJktPin" style="background: #334155; color: #f8fafc; border: none; border-radius: 6px; padding: 6px 10px; font-size: 12px; cursor: pointer;">Hapus Pin</button>
          <button id="btnCloseJktMap" style="background: #ef4444; color: #fff; border: none; border-radius: 6px; padding: 6px 11px; font-weight: bold; font-size: 12px; cursor: pointer;">✕ TUTUP [N]</button>
        </div>
      </div>

      <div style="display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-start;">
        <canvas id="jktMapCanvas" width="520" height="520" style="width: 100%; max-width: 500px; aspect-ratio: 1/1; background: #0b1324; border-radius: 8px; border: 1px solid #475569; cursor: crosshair;"></canvas>

        <div style="flex: 1; min-width: 230px; background: #1e293b; border-radius: 8px; padding: 10px; max-height: 500px; overflow-y: auto;">
          <div style="font-size: 12px; font-weight: bold; color: #38bdf8; margin-bottom: 8px; border-bottom: 1px solid #334155; padding-bottom: 6px;">
            📍 KLIK TUJUAN GPS CEPAT:
          </div>
          <div id="jktLocationButtons" style="display: flex; flex-direction: column; gap: 6px;"></div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const canvas = document.getElementById('jktMapCanvas');
  const ctx = canvas.getContext('2d');
  const btnContainer = document.getElementById('jktLocationButtons');

  // Pilar Cahaya GPS di Dunia 3D
  const gpsPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 45, 12),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.5 })
  );
  gpsPillar.visible = false;
  scene.add(gpsPillar);

  const gpsBanner = document.createElement('div');
  gpsBanner.style.cssText = `
    position: fixed; top: 48px; left: 12px; z-index: 10021;
    background: rgba(15,23,42,0.92); border: 1px solid #facc15; color: #fef08a;
    padding: 6px 11px; border-radius: 6px; font-family: sans-serif; font-size: 12px;
    font-weight: bold; display: none;
  `;
  document.body.appendChild(gpsBanner);

  function setGpsTarget(x, z, label) {
    gpsWaypoint = { x, z, label };
    gpsPillar.position.set(x, 22, z);
    gpsPillar.visible = true;
    drawJakartaMap();
  }

  // Isi tombol lokasi cepat di samping peta
  locationsList.forEach((loc) => {
    const b = document.createElement('button');
    b.style.cssText = `
      text-align: left; background: #0f172a; border: 1px solid #334155; color: #f1f5f9;
      padding: 7px 9px; border-radius: 6px; cursor: pointer; font-size: 12px;
      display: flex; justify-content: space-between; align-items: center;
    `;
    b.innerHTML = `
      <span><b style="color:${loc.color};">●</b> ${loc.name}</span>
      <span style="font-family:monospace; font-size:11px; color:#94a3b8;">(${loc.x},${loc.z})</span>
    `;
    b.onclick = () => setGpsTarget(loc.x, loc.z, loc.name);
    btnContainer.appendChild(b);
  });

  function worldToCanvas(wx, wz) {
    return {
      x: ((wx + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * canvas.width,
      y: ((wz + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * canvas.height
    };
  }

  function canvasToWorld(cx, cz) {
    return {
      x: Math.round((cx / canvas.width) * (WORLD_RADIUS * 2) - WORLD_RADIUS),
      z: Math.round((cz / canvas.height) * (WORLD_RADIUS * 2) - WORLD_RADIUS)
    };
  }

  function drawJakartaMap() {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 1. Gambar Zona Wilayah Jakarta
    jakartaDistricts.forEach((d) => {
      const pt = worldToCanvas(d.x, d.z);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 105, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.name, pt.x, pt.y - 4);
      ctx.font = '10px sans-serif';
      ctx.fillText(d.sub, pt.x, pt.y + 10);
    });

    // 2. Gambar Grid Koordinat Jelas + Angka Sumbu X & Z
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.lineWidth = 1;

    for (let g = -120; g <= 120; g += 40) {
      const pTop = worldToCanvas(g, -WORLD_RADIUS);
      const pBot = worldToCanvas(g, WORLD_RADIUS);
      ctx.beginPath(); ctx.moveTo(pTop.x, pTop.y); ctx.lineTo(pBot.x, pBot.y); ctx.stroke();
      ctx.fillText(`X:${g}`, pTop.x, 12);

      const pLeft = worldToCanvas(-WORLD_RADIUS, g);
      const pRight = worldToCanvas(WORLD_RADIUS, g);
      ctx.beginPath(); ctx.moveTo(pLeft.x, pLeft.y); ctx.lineTo(pRight.x, pRight.y); ctx.stroke();
      ctx.fillText(`Z:${g}`, 22, pLeft.y - 3);
    }

    // 3. Gambar Titik Lokasi + Koordinat Jelas
    locationsList.forEach((loc) => {
      const pt = worldToCanvas(loc.x, loc.z);
      ctx.fillStyle = loc.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${loc.short} (${loc.x},${loc.z})`, pt.x, pt.y - 9);
    });

    // 4. Gambar Garis & Pin GPS Tujuan
    if (gpsWaypoint) {
      const wp = worldToCanvas(gpsWaypoint.x, gpsWaypoint.z);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`PIN (${gpsWaypoint.x}, ${gpsWaypoint.z})`, wp.x, wp.y + 21);
    }

    // 5. Gambar Posisi Pemain & Update Status Wilayah
    if (typeof player !== 'undefined' && player && player.mesh) {
      const px = Math.round(player.mesh.position.x);
      const pz = Math.round(player.mesh.position.z);
      const district = getDistrictName(px, pz);
      const bar = document.getElementById('mapPlayerCoordBar');
      if (bar) bar.textContent = `Posisi Kamu: ${district} — Koordinat (X: ${px}, Z: ${pz})`;

      const pl = worldToCanvas(px, pz);
      if (gpsWaypoint) {
        const wp = worldToCanvas(gpsWaypoint.x, gpsWaypoint.z);
        ctx.strokeStyle = '#facc15';
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(pl.x, pl.y); ctx.lineTo(wp.x, wp.y); ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.save();
      ctx.translate(pl.x, pl.y);
      ctx.rotate(-player.mesh.rotation.y);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const cz = (e.clientY - rect.top) * (canvas.height / rect.height);
    const w = canvasToWorld(cx, cz);
    setGpsTarget(w.x, w.z, `${getDistrictName(w.x, w.z)}`);
  });

  document.getElementById('btnClearJktPin').onclick = () => {
    gpsWaypoint = null;
    gpsPillar.visible = false;
    gpsBanner.style.display = 'none';
    drawJakartaMap();
  };

  document.getElementById('btnCloseJktMap').onclick = () => { modal.style.display = 'none'; };

  // Hubungkan tombol PETA [N] & tombol N ke peta Jakarta yang baru
  document.querySelectorAll('button').forEach((btn) => {
    if (btn.textContent && btn.textContent.includes('PETA [N]')) {
      btn.onclick = () => {
        modal.style.display = modal.style.display === 'none' ? 'flex' : 'none';
        if (modal.style.display === 'flex') drawJakartaMap();
      };
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'n') {
      e.stopImmediatePropagation();
      modal.style.display = modal.style.display === 'none' ? 'flex' : 'none';
      if (modal.style.display === 'flex') drawJakartaMap();
    }
  }, true);

  // HUD Pojok Kiri Atas: Tampilkan Nama Wilayah Jakarta & Koordinat Real-Time
  const districtHud = document.createElement('div');
  districtHud.style.cssText = `
    position: fixed; bottom: 14px; left: 14px; z-index: 10018;
    background: rgba(15,23,42,0.88); border: 1px solid #38bdf8; color: #e0f2fe;
    padding: 6px 11px; border-radius: 6px; font-family: sans-serif; font-size: 12px;
  `;
  document.body.appendChild(districtHud);

  function jktMapTick() {
    if (typeof player !== 'undefined' && player && player.mesh) {
      const px = Math.round(player.mesh.position.x);
      const pz = Math.round(player.mesh.position.z);
      const area = getDistrictName(px, pz);
      districtHud.innerHTML = `🏙️ <b>${area}</b> <span style="font-family:monospace; color:#facc15;">(X:${px}, Z:${pz})</span>`;

      if (gpsWaypoint) {
        const dist = Math.round(Math.hypot(gpsWaypoint.x - px, gpsWaypoint.z - pz));
        if (dist <= 4) {
          gpsWaypoint = null;
          gpsPillar.visible = false;
          gpsBanner.style.display = 'none';
        } else {
          gpsBanner.style.display = 'block';
          gpsBanner.textContent = `📍 GPS → ${gpsWaypoint.label} (${gpsWaypoint.x}, ${gpsWaypoint.z}) | Jarak: ${dist}m`;
        }
      }
    }
    if (modal.style.display === 'flex') drawJakartaMap();
    requestAnimationFrame(jktMapTick);
  }
  requestAnimationFrame(jktMapTick);
})();
  // ============================================================================
// LANDMARK IKONIK JAKARTA PUSAT: TUGU MONAS REALISTIK + LAPANGAN MERDEKA
// ============================================================================
(function buildRealisticMonas() {
  if (typeof scene === 'undefined') return;

  const monasGroup = new THREE.Group();
  monasGroup.name = 'TuguMonasJakarta';
  monasGroup.position.set(0, 0, 0); // Tepat di pusat Jakarta Pusat (X: 0, Z: 0)

  const marbleWhite = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.1
  });
  const graniteGray = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.7
  });
  const darkStone = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.8
  });
  const pureGold = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.85
  });

  // 1. ALUN-ALUN & PELATARAN LAPANGAN MERDEKA
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(18, 19, 0.25, 32),
    graniteGray
  );
  plaza.position.y = 0.125;
  monasGroup.add(plaza);

  // Undakan Tangga Cawan Bawah
  const baseStep1 = new THREE.Mesh(new THREE.BoxGeometry(14, 0.7, 14), darkStone);
  baseStep1.position.y = 0.55;
  const baseStep2 = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.7, 11.5), graniteGray);
  baseStep2.position.y = 1.15;
  monasGroup.add(baseStep1, baseStep2);

  // 2. CAWAN MONAS (BENTUK LIMAS TERBALIK IKONIK)
  const goblet = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 3.6, 4.2, 4),
    marbleWhite
  );
  goblet.rotation.y = Math.PI / 4;
  goblet.position.y = 3.5;
  monasGroup.add(goblet);

  // Bibir Pelataran Cawan & Pagar Emas
  const gobletRim = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.45, 10.6), darkStone);
  gobletRim.position.y = 5.7;
  const gobletRail = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.35, 10.8), pureGold);
  gobletRail.position.y = 6.1;
  monasGroup.add(gobletRim, gobletRail);

  // 3. TUGU OBELISK MENJULANG TINGGI (MERUNCING REALISTIS)
  const obelisk = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 2.35, 21, 4),
    marbleWhite
  );
  obelisk.rotation.y = Math.PI / 4;
  obelisk.position.y = 16.2;
  monasGroup.add(obelisk);

  // Pelataran Puncak (Top Viewing Deck)
  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.55, 2.5), darkStone);
  topDeck.position.y = 26.9;
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.35, 2.65), pureGold);
  topRail.position.y = 27.35;
  monasGroup.add(topDeck, topRail);

  // Dudukan Lidah Api
  const flamePedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.9, 1.3, 12),
    marbleWhite
  );
  flamePedestal.position.y = 28.0;
  monasGroup.add(flamePedestal);

  // 4. LIDAH API KEMERDEKAAN BERLAPIS EMAS (3 LAPIS API BERGELOMBANG)
  const flameGroup = new THREE.Group();
  flameGroup.position.y = 29.8;

  const flameCore = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.2, 12), pureGold);
  const flameSide1 = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 10), pureGold);
  flameSide1.position.set(0.35, -0.3, 0.2);
  flameSide1.rotation.z = -0.25;
  const flameSide2 = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.0, 10), pureGold);
  flameSide2.position.set(-0.35, -0.35, -0.2);
  flameSide2.rotation.z = 0.25;

  flameGroup.add(flameCore, flameSide1, flameSide2);
  monasGroup.add(flameGroup);

  // Cahaya Kilau Emas dari Puncak Monas
  const goldLight = new THREE.PointLight(0xfacc15, 1.6, 45);
  goldLight.position.set(0, 30.5, 0);
  monasGroup.add(goldLight);

  // 5. KOLAM AIR MANCUR & 4 LAMPU SOROT TAMAN DI SEKELILING MONAS
  const fountain = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.4, 0.45, 24),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.2 })
  );
  fountain.position.set(0, 0.25, 14.5);
  monasGroup.add(fountain);

  [[-12, -12], [12, -12], [-12, 12], [12, 12]].forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 4.2, 8),
      darkStone
    );
    pole.position.set(lx, 2.1, lz);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    lamp.position.set(lx, 4.3, lz);
    monasGroup.add(pole, lamp);
  });

  // Papan Monumen Nasional di Depan Pelataran
  const signC = document.createElement('canvas');
  signC.width = 512; signC.height = 128;
  const sCtx = signC.getContext('2d');
  sCtx.fillStyle = '#0f172a'; sCtx.fillRect(0, 0, 512, 128);
  sCtx.strokeStyle = '#facc15'; sCtx.lineWidth = 8; sCtx.strokeRect(6, 6, 500, 116);
  sCtx.fillStyle = '#facc15'; sCtx.font = 'bold 38px sans-serif'; sCtx.textAlign = 'center';
  sCtx.fillText('MONUMEN NASIONAL (MONAS)', 256, 56);
  sCtx.fillStyle = '#f8fafc'; sCtx.font = '22px sans-serif';
  sCtx.fillText('JAKARTA PUSAT — LAPANGAN MERDEKA', 256, 98);

  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 1.4, 0.3),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signC) })
  );
  plaque.position.set(0, 1.4, 18.2);
  monasGroup.add(plaque);

  scene.add(monasGroup);

  // Animasi kilau & rotasi halus lidah api emas Monas
  function animateMonasFlame() {
    flameGroup.rotation.y += 0.012;
    goldLight.intensity = 1.4 + Math.sin(performance.now() * 0.004) * 0.35;
    requestAnimationFrame(animateMonasFlame);
  }
  requestAnimationFrame(animateMonasFlame);
})();
  // ============================================================================
// FIX COLLISION: ANTI-TEMBUS TEMBOK GEDUNG, MONAS, KENDARAAN & OBJEK PADAT
// ============================================================================
(function initSolidCollisionSystem() {
  if (typeof scene === 'undefined') return;

  const solidMeshes = [];
  const raycaster = new THREE.Raycaster();
  const checkDirs = [
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(0.707, 0, 0.707),
    new THREE.Vector3(-0.707, 0, 0.707),
    new THREE.Vector3(0.707, 0, -0.707),
    new THREE.Vector3(-0.707, 0, -0.707)
  ];

  // Kumpulkan semua tembok, gedung, monas, dan objek padat setelah semua bangunan dimuat
  setTimeout(() => {
    scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.geometry.parameters) return;
      const p = obj.geometry.parameters;
      const name = (obj.name || '').toLowerCase();

      // Abaikan tanah, jalan raya datar, sungai, kaca jendela sniper, dan karakter/peluru
      if (obj.material && obj.material.transparent && obj.material.opacity < 0.6) return;
      if (name.includes('ground') || name.includes('road') || name.includes('river')) return;
      if (p.height !== undefined && p.height <= 0.45 && (p.width > 10 || p.depth > 10)) return;

      // Masukkan tembok gedung, tiang, cawan Monas, rak, dan meja sebagai penghalang padat
      if ((p.height && p.height >= 0.7) || (p.radiusTop && p.height >= 0.7)) {
        solidMeshes.push(obj);
      }
    });
  }, 800);

  let lastSafePos = null;

  function collisionLoop() {
    if (typeof player !== 'undefined' && player && player.mesh) {
      const p = player.mesh.position;

      // Jangan jalankan tabrakan jalan kaki saat pemain sedang mengendarai mobil/helikopter
      const isDriving = Boolean(player.vehicle || player.currentVehicle || player.inVehicle);
      if (isDriving) {
        lastSafePos = p.clone();
        requestAnimationFrame(collisionLoop);
        return;
      }

      if (!lastSafePos) lastSafePos = p.clone();

      const playerRadius = 0.55;
      // Cek dari ketinggian pinggang & dada karakter (agar pintu/kolong tetap bisa dilewati)
      const origins = [
        new THREE.Vector3(p.x, p.y + 0.65, p.z),
        new THREE.Vector3(p.x, p.y + 1.35, p.z)
      ];

      let blocked = false;

      for (const origin of origins) {
        for (const dir of checkDirs) {
          raycaster.set(origin, dir);
          raycaster.far = playerRadius;
          const hits = raycaster.intersectObjects(solidMeshes, false);

          if (hits.length > 0) {
            const hit = hits[0];
            // Abaikan mesh milik karakter sendiri
            if (player.mesh.children.includes(hit.object)) continue;

            // Dorong karakter keluar menjauhi permukaan tembok secara halus
            const pushBack = playerRadius - hit.distance + 0.03;
            p.x -= dir.x * pushBack;
            p.z -= dir.z * pushBack;
            blocked = true;
          }
        }
      }

      // Cek tabrakan karakter dengan bodi mobil/helikopter yang terparkir
      const vehicleLists = (typeof vehicles !== 'undefined' && Array.isArray(vehicles) ? vehicles : [])
        .concat(typeof cars !== 'undefined' && Array.isArray(cars) ? cars : []);

      for (const v of vehicleLists) {
        if (!v || !v.mesh) continue;
        const dx = p.x - v.mesh.position.x;
        const dz = p.z - v.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        const minVehDist = 1.85;
        if (dist > 0.01 && dist < minVehDist && Math.abs(p.y - v.mesh.position.y) < 1.8) {
          const push = minVehDist - dist;
          p.x += (dx / dist) * push;
          p.z += (dz / dist) * push;
        }
      }

      if (!blocked) {
        lastSafePos.copy(p);
      }
    }
    requestAnimationFrame(collisionLoop);
  }

  requestAnimationFrame(collisionLoop);
})();
  // ============================================================================
// SISTEM ALUR CERITA UTAMA: MISI 1 SAMPAI MISI 10 OTOMATIS (TAMAT GAME)
// ============================================================================
(function initTenStoryMissions() {
  if (typeof scene === 'undefined') return;

  // 1. UI PANEL MISI UTAMA DI ATAS LAYAR
  const storyHud = document.createElement('div');
  storyHud.id = 'storyMissionHud';
  storyHud.style.cssText = `
    position: fixed; top: 12px; right: 12px; z-index: 10025;
    width: 310px; background: rgba(15, 23, 42, 0.92);
    border: 2px solid #facc15; border-radius: 10px; padding: 10px 12px;
    color: #f8fafc; font-family: sans-serif; box-shadow: 0 6px 20px rgba(0,0,0,0.6);
  `;
  storyHud.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
      <span id="storyActBadge" style="font-size:10px; font-weight:bold; color:#0f172a; background:#facc15; padding:2px 6px; border-radius:4px;">MISI 1 / 10</span>
      <span id="storyRewardText" style="font-size:11px; color:#4ade80; font-weight:bold;">Hadiah: $1.500</span>
    </div>
    <div id="storyTitleText" style="font-size:14px; font-weight:bold; color:#ffffff; margin-bottom:3px;">Memuat Misi...</div>
    <div id="storyObjText" style="font-size:12px; color:#cbd5e1; line-height:1.4; margin-bottom:6px;">Menyiapkan koordinat...</div>
    <div id="storyDistText" style="font-size:11px; font-family:monospace; color:#38bdf8;">📍 Jarak Tujuan: -- m</div>
  `;
  document.body.appendChild(storyHud);

  // Dialog Pop-up Cerita di Bawah Tengah Layar
  const dialogueBox = document.createElement('div');
  dialogueBox.style.cssText = `
    position: fixed; bottom: 58px; left: 50%; transform: translateX(-50%);
    max-width: 540px; width: 90%; background: rgba(2, 6, 23, 0.94);
    border-left: 4px solid #facc15; border-radius: 6px; padding: 10px 14px;
    color: #f8fafc; font-family: sans-serif; font-size: 13px; line-height: 1.45;
    z-index: 10026; display: none; box-shadow: 0 8px 24px rgba(0,0,0,0.75);
  `;
  document.body.appendChild(dialogueBox);

  function showDialogue(speaker, text, time = 6500) {
    dialogueBox.innerHTML = `<div style="color:#facc15; font-weight:bold; font-size:11px; margin-bottom:2px;">${speaker}</div><div>"${text}"</div>`;
    dialogueBox.style.display = 'block';
    clearTimeout(dialogueBox._timer);
    dialogueBox._timer = setTimeout(() => { dialogueBox.style.display = 'none'; }, time);
  }

  // 2. PENANDA TUJUAN MISI 3D (PILAR CAHAYA & CINCIN EMAS)
  const missionBeacon = new THREE.Group();
  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 55, 16),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.35 })
  );
  beaconBeam.position.y = 27.5;
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(2.0, 2.8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.y = 0.15;
  missionBeacon.add(beaconBeam, beaconRing);
  scene.add(missionBeacon);

  // 3. DAFTAR LENGKAP 10 MISI CERITA KOTA MERDEKA
  const missions = [
    {
      num: 1,
      title: '1. Langkah Pertama di Monas',
      act: 'BABAK I: AWAL DENDAM',
      speaker: 'BANG JEK (INFORMAN)',
      dialogue: 'Selamat datang kembali di Jakarta, Raka. Temui aku di pelataran Tugu Monas Pusat, aku punya info soal Geng Naga Hitam.',
      obj: 'Pergi ke Tugu Monas Jakarta Pusat (X: 0, Z: 16) untuk menemui Bang Jek.',
      x: 0, z: 16, reward: 1500, type: 'reach'
    },
    {
      num: 2,
      title: '2. Siapkan Kendaraan di Blok M',
      act: 'BABAK I: AWAL DENDAM',
      speaker: 'RAKA "BAYANGAN"',
      dialogue: 'Jakarta terlalu luas untuk jalan kaki. Aku harus ambil kendaraan di Parkir Blok M Selatan.',
      obj: 'Menuju Area Parkir Kendaraan Blok M (X: -25, Z: 55) dan naik kendaraan.',
      x: -25, z: 55, reward: 2500, type: 'reach'
    },
    {
      num: 3,
      title: '3. Isi Amunisi di Senen',
      act: 'BABAK II: PERSENJATAAN',
      speaker: 'BANG JEK (RADIO)',
      dialogue: 'Anak buah Naga Hitam mulai mencium kedatanganmu. Beli senjata di Ammu-Nation sebelum bergerak ke utara!',
      obj: 'Datangi Toko Senjata Ammu-Nation dan perlengkapi dirimu.',
      x: typeof gunShopZone !== 'undefined' && gunShopZone?.position ? gunShopZone.position.x : -40,
      z: typeof gunShopZone !== 'undefined' && gunShopZone?.position ? gunShopZone.position.z : 10,
      reward: 3500, type: 'reach'
    },
    {
      num: 4,
      title: '4. Sabotase Bengkel Cawang',
      act: 'BABAK II: PERSENJATAAN',
      speaker: 'RAKA "BAYANGAN"',
      dialogue: 'Mereka menyembunyikan mobil kurir uang di dekat Bengkel Cawang. Saatnya bikin kacau jalur mereka.',
      obj: 'Pergi ke zona Bengkel Pay & Spray dan amankan area.',
      x: typeof garageZone !== 'undefined' && garageZone?.position ? garageZone.position.x : 45,
      z: typeof garageZone !== 'undefined' && garageZone?.position ? garageZone.position.z : 30,
      reward: 5000, type: 'reach'
    },
    {
      num: 5,
      title: '5. Penyergapan Kota Tua',
      act: 'BABAK III: DUNIA BAWAH',
      speaker: 'BOS BLACK MARKET',
      dialogue: 'Kalau mau tahu lokasi Boss Hendra, habisi dulu 3 preman Naga Hitam yang menjaga gudang gelapku!',
      obj: 'Eliminasi 3 Penjaga Geng Naga Hitam di (X: -65, Z: -20)!',
      x: -65, z: -20, reward: 7500, type: 'kill', enemyCount: 3
    },
    {
      num: 6,
      title: '6. Kuasai Helipad Grogol',
      act: 'BABAK III: DUNIA BAWAH',
      speaker: 'RAKA "BAYANGAN"',
      dialogue: 'Data dari Kota Tua mengarah ke pelabuhan utara. Aku perlu pantauan udara dari Helipad Grogol Barat.',
      obj: 'Menuju Landasan Helipad [H] di Grogol Barat (X: -55, Z: -55).',
      x: -55, z: -55, reward: 10000, type: 'reach'
    },
    {
      num: 7,
      title: '7. Menyusup ke Pos Pengintai',
      act: 'BABAK IV: OPERASI SNIPER',
      speaker: 'BANG JEK (RADIO)',
      dialogue: 'Boss Hendra akan rapat malam ini di Tanjung Priok! Masuk ke Gedung Pos Sniper (X:35, Z:-20) dan naik ke Lantai 2.',
      obj: 'Masuk Gedung Pos Sniper (X: 35, Z: -20) & dekati Laptop Intelijen di Lantai 2.',
      x: 35, z: -20, reward: 12000, type: 'reach'
    },
    {
      num: 8,
      title: '8. Satu Peluru di Tanjung Priok',
      act: 'BABAK IV: OPERASI SNIPER',
      speaker: 'RAKA "BAYANGAN"',
      dialogue: 'Boss Hendra bertopi emas terlihat di utara (X:40, Z:-75). Tekan [M], buka teropong [Klik Kanan/Z], tahan [Shift], dan tembak!',
      obj: 'Habisi Ketua Geng Boss Hendra (Topi Emas) di Utara (X: 40, Z: -75)!',
      x: 40, z: -75, reward: 25000, type: 'boss_sniper'
    },
    {
      num: 9,
      title: '9. Lolos ke Zona Aman Kemang',
      act: 'BABAK V: SERANGAN BALIK',
      speaker: 'BANG JEK (RADIO)',
      dialogue: 'Kerja bagus Raka! Seluruh pasukan sisa Naga Hitam mengamuk mencarimu. Kabur dulu ke Titik Aman Kemang!',
      obj: 'Melarikan diri ke Titik Aman Kemang Selatan (X: -45, Z: 45).',
      x: -45, z: 45, reward: 15000, type: 'reach'
    },
    {
      num: 10,
      title: '10. Pertempuran Terakhir Monas',
      act: 'BABAK V: FINALE KOTA MERDEKA',
      speaker: 'WAKIL BOSS NAGA HITAM',
      dialogue: 'Kau membunuh Boss Hendra! Pasukan kami mengepung Tugu Monas sekarang—datanglah jika berani mati!',
      obj: 'MISI TERAKHIR: Habisi 5 Pasukan Elit Geng di pelataran Tugu Monas (X: 0, Z: 15)!',
      x: 0, z: 15, reward: 50000, type: 'kill', enemyCount: 5
    }
  ];

  let currentIdx = 0;
  let activeEnemies = [];
  let gameCompleted = false;

  function spawnMissionEnemies(cx, cz, count, isFinalBossWave) {
    activeEnemies.forEach(e => scene.remove(e.mesh));
    activeEnemies = [];

    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 1.2, 0.45),
        new THREE.MeshStandardMaterial({ color: isFinalBossWave && i === 0 ? 0xdc2626 : 0x18181b })
      );
      body.position.y = 0.95;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xf1c27d })
      );
      head.position.y = 1.75;
      g.add(body, head);

      const angle = (i / count) * Math.PI * 2;
      g.position.set(cx + Math.cos(angle) * 5, 0, cz + Math.sin(angle) * 5);
      scene.add(g);
      activeEnemies.push({ mesh: g, hp: isFinalBossWave && i === 0 ? 150 : 80, dead: false });
    }
  }

  function loadMission(idx) {
    if (idx >= missions.length) {
      gameCompleted = true;
      missionBeacon.visible = false;
      showEndingCredits();
      return;
    }

    currentIdx = idx;
    const m = missions[idx];
    document.getElementById('storyActBadge').textContent = `MISI ${m.num} / 10`;
    document.getElementById('storyRewardText').textContent = `Hadiah: $${m.reward.toLocaleString()}`;
    document.getElementById('storyTitleText').textContent = m.title;
    document.getElementById('storyObjText').textContent = m.obj;

    missionBeacon.visible = true;
    missionBeacon.position.set(m.x, 0, m.z);
    showDialogue(m.speaker, m.dialogue, 7500);

    if (m.type === 'kill') {
      spawnMissionEnemies(m.x, m.z, m.enemyCount || 3, m.num === 10);
    } else if (m.type === 'boss_sniper') {
      spawnMissionEnemies(m.x, m.z, 1, true);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
    }
  }

  function completeCurrentMission() {
    const m = missions[currentIdx];
    if (typeof player !== 'undefined' && player && typeof player.money === 'number') {
      player.money += m.reward;
    }
    showDialogue('MISI SELESAI!', `${m.title} tuntas! Kamu mendapat +$${m.reward.toLocaleString()}. Melanjutkan ke misi berikutnya...`, 4500);
    setTimeout(() => loadMission(currentIdx + 1), 2200);
  }

  window.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || activeEnemies.length === 0 || typeof camera === 'undefined') return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(0, 0), camera);

    for (const enemy of activeEnemies) {
      if (enemy.dead) continue;
      const hits = ray.intersectObjects(enemy.mesh.children, true);
      if (hits.length > 0) {
        enemy.hp -= 60;
        if (enemy.hp <= 0) {
          enemy.dead = true;
          enemy.mesh.rotation.x = Math.PI / 2;
          enemy.mesh.position.y = 0.2;
        }
        break;
      }
    }
  });

  function showEndingCredits() {
    const endScreen = document.createElement('div');
    endScreen.style.cssText = `
      position: fixed; inset: 0; z-index: 10070;
      background: linear-gradient(135deg, rgba(2,6,23,0.96), rgba(15,23,42,0.96));
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      color: #f8fafc; font-family: sans-serif; text-align: center; padding: 24px;
    `;
    endScreen.innerHTML = `
      <div style="font-size: 13px; letter-spacing: 3px; color: #facc15; font-weight: bold;">TAMAT — 100% STORY COMPLETED</div>
      <h1 style="font-size: 36px; margin: 10px 0; color: #4ade80;">🏆 PENGUASA KOTA MERDEKA</h1>
      <p style="max-width: 480px; font-size: 14px; color: #cbd5e1; line-height: 1.6; margin-bottom: 22px;">
        Geng Naga Hitam telah hancur dari pelabuhan Tanjung Priok hingga pelataran Tugu Monas.
        Raka "Bayangan" berhasil menuntaskan dendamnya dan mengembalikan kedamaian di Jakarta!
      </p>
      <button id="btnFreeRoamAfterEnd" style="padding: 12px 24px; font-size: 15px; font-weight: bold; border: none; border-radius: 8px; background: #facc15; color: #0f172a; cursor: pointer;">
        🌆 LANJUT JELAJAH BEBAS (FREE ROAM)
      </button>
    `;
    document.body.appendChild(endScreen);
    document.getElementById('btnFreeRoamAfterEnd').onclick = () => {
      endScreen.remove();
      storyHud.style.display = 'none';
    };
  }

  loadMission(0);

  function storyLoop() {
    if (!gameCompleted && typeof player !== 'undefined' && player && player.mesh) {
      const m = missions[currentIdx];
      const px = player.mesh.position.x;
      const pz = player.mesh.position.z;
      const dist = Math.round(Math.hypot(m.x - px, m.z - pz));

      const distEl = document.getElementById('storyDistText');
      if (distEl) distEl.textContent = `📍 Jarak ke Tujuan: ${dist} meter (${m.x}, ${m.z})`;

      beaconRing.rotation.z += 0.03;

      if (m.type === 'reach' && dist <= 4.5) {
        completeCurrentMission();
      } else if (m.type === 'kill' || m.type === 'boss_sniper') {
        const alive = activeEnemies.filter(e => !e.dead);
        alive.forEach((enemy) => {
          const d = enemy.mesh.position.distanceTo(player.mesh.position);
          if (d < 35 && d > 2.2) {
            const dir = new THREE.Vector3().subVectors(player.mesh.position, enemy.mesh.position).normalize();
            enemy.mesh.position.addScaledVector(dir, 0.035);
          }
        });

        if (alive.length === 0) {
          completeCurrentMission();
        }
      }
    }
    requestAnimationFrame(storyLoop);
  }
  requestAnimationFrame(storyLoop);
})();

// ============================================================================
// LAYAR PROLOG LATAR BELAKANG KARAKTER UTAMA (RAKA "BAYANGAN")
// ============================================================================
(function initCharacterBackstoryPrologue() {
  const startBtn = document.getElementById('btnStartMainGame');
  if (!startBtn) return;

  const prologueOverlay = document.createElement('div');
  prologueOverlay.style.cssText = `
    position: fixed; inset: 0; z-index: 10052;
    background: rgba(2, 6, 23, 0.96);
    display: none; flex-direction: column; align-items: center; justify-content: center;
    color: #f8fafc; font-family: sans-serif; text-align: center; padding: 24px;
  `;
  prologueOverlay.innerHTML = `
    <div style="max-width: 540px; background: #0f172a; border: 1px solid #facc15; border-radius: 12px; padding: 24px; box-shadow: 0 12px 32px rgba(0,0,0,0.8);">
      <div style="font-size: 12px; letter-spacing: 2px; color: #facc15; font-weight: bold; margin-bottom: 6px;">PROLOG CERITA — KOTA MERDEKA</div>
      <h2 style="margin: 0 0 12px; font-size: 24px; color: #ffffff;">RAKA "BAYANGAN"</h2>
      <p style="font-size: 14px; color: #cbd5e1; line-height: 1.65; margin: 0 0 16px; text-align: left;">
        Mantan penembak jitu pasukan khusus yang kembali ke <b>Jakarta</b> setelah adiknya dijebak dan hartanya dirampas oleh sindikat penguasa pelabuhan, <b>Geng Naga Hitam</b> pimpinan <b>Boss Hendra Wijaya</b>.<br><br>
        Berbekal modal pas-pasan dan informasi dari kontak lamanya di dekat <b>Tugu Monas</b>, Raka memulai pembalasan dari jalanan ibu kota hingga ke jantung markas sindikat di Tanjung Priok.
      </p>
      <button id="btnEnterJakartaCity" style="width: 100%; padding: 12px; font-size: 15px; font-weight: bold; border: none; border-radius: 8px; background: #22c55e; color: #052e16; cursor: pointer;">
        🏙️ MASUK KE KOTA JAKARTA (MULAI MISI 1)
      </button>
    </div>
  `;
  document.body.appendChild(prologueOverlay);

  startBtn.addEventListener('click', () => {
    prologueOverlay.style.display = 'flex';
    window.isGamePaused = true;
  });

  document.getElementById('btnEnterJakartaCity').onclick = () => {
    prologueOverlay.style.display = 'none';
    window.isGamePaused = false;
  };
})();
  // ============================================================================
// SISTEM NAVIGASI ALA GOOGLE MAPS (RUTE BIRU, JARAK REAL-TIME & PANAH ARAH)
// ============================================================================
(function initGoogleMapsStyleNav() {
  if (typeof scene === 'undefined' || typeof camera === 'undefined') return;

  // 1. PANEL NAVIGASI ALA GOOGLE MAPS DI ATAS TENGAH LAYAR
  const gmapBar = document.createElement('div');
  gmapBar.id = 'googleMapsNavBar';
  gmapBar.style.cssText = `
    position: fixed; top: 12px; left: 50%; transform: translateX(-50%); z-index: 10030;
    background: #0f5132; border: 2px solid #22c55e; border-radius: 12px;
    padding: 8px 14px; color: #ffffff; font-family: sans-serif;
    display: flex; align-items: center; gap: 12px;
    box-shadow: 0 6px 20px rgba(0,0,0,0.65); min-width: 290px;
  `;
  gmapBar.innerHTML = `
    <div id="gmapTurnArrow" style="font-size: 26px; font-weight: bold; background: #16a34a; width: 40px; height: 40px; border-radius: 8px; display: flex; align-items: center; justify-content: center;">
      ⬆️
    </div>
    <div style="flex: 1;">
      <div id="gmapDirectionText" style="font-size: 13px; font-weight: bold; color: #ffffff;">Lurus ke Tujuan Misi</div>
      <div id="gmapDistEta" style="font-size: 12px; color: #bbf7d0; font-family: monospace;">Jarak: 0 m • Estimasi 1 mnt</div>
    </div>
  `;
  document.body.appendChild(gmapBar);

  // 2. GARIS RUTE BIRU ALA GOOGLE MAPS DI JALANAN 3D + PIN MERAH TUJUAN
  const routeMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.85 });
  const routeDots = [];
  for (let i = 0; i < 45; i++) {
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 1.4), routeMat);
    dot.position.y = 0.09;
    scene.add(dot);
    routeDots.push(dot);
  }

  // Pin Merah Khas Google Maps di Titik Tujuan
  const pinGroup = new THREE.Group();
  const pinHead = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  pinHead.position.y = 4.2;
  const pinNeedle = new THREE.Mesh(
    new THREE.ConeGeometry(0.9, 2.4, 12),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  pinNeedle.rotation.x = Math.PI;
  pinNeedle.position.y = 2.4;
  pinGroup.add(pinHead, pinNeedle);
  scene.add(pinGroup);

  // Fungsi deteksi posisi karakter secara akurat (mendukung semua struktur player/camera)
  function getAccuratePlayerPos() {
    if (typeof player !== 'undefined' && player) {
      if (player.mesh && player.mesh.position) return player.mesh.position;
      if (player.position) return player.position;
      if (player.group && player.group.position) return player.group.position;
    }
    // Fallback dari posisi kamera dikurangi offset kamera belakang
    return new THREE.Vector3(camera.position.x, 0, camera.position.z - 6);
  }

  // Ambil koordinat tujuan aktif dari panel Misi 1-10 atau Pin GPS Peta
  function getActiveDestination() {
    const objEl = document.getElementById('storyObjText');
    if (objEl && objEl.textContent) {
      const match = objEl.textContent.match(/\(X:\s*(-?\d+),\s*Z:\s*(-?\d+)\)/i);
      if (match) {
        return {
          x: parseFloat(match[1]),
          z: parseFloat(match[2]),
          label: document.getElementById('storyTitleText')?.textContent || 'Tujuan Misi'
        };
      }
    }
    return { x: 0, z: 16, label: 'Tugu Monas Jakarta Pusat' };
  }

  function updateGoogleMapsNav() {
    const pPos = getAccuratePlayerPos();
    const dest = getActiveDestination();

    const dx = dest.x - pPos.x;
    const dz = dest.z - pPos.z;
    const dist = Math.round(Math.hypot(dx, dz));

    // Perbarui tulisan jarak yang tadinya "-- m" menjadi angka meter asli
    const distEl = document.getElementById('storyDistText');
    if (distEl) {
      distEl.textContent = `📍 Jarak Tujuan: ${dist} meter (${dest.x}, ${dest.z})`;
    }

    // Perbarui panel hijau Google Maps di atas layar
    const etaSec = Math.max(1, Math.round(dist / 8));
    document.getElementById('gmapDistEta').textContent = `${dist} m • ±${etaSec} dtk ke ${dest.label}`;

    // Hitung sudut hadap pemain/kamera terhadap tujuan untuk panah belok kiri/kanan
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    const camAngle = Math.atan2(forward.x, forward.z);
    const targetAngle = Math.atan2(dx, dz);
    let diff = targetAngle - camAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const arrowEl = document.getElementById('gmapTurnArrow');
    const dirTextEl = document.getElementById('gmapDirectionText');

    if (dist <= 5) {
      arrowEl.textContent = '🏁';
      dirTextEl.textContent = 'Anda Telah Tiba di Tujuan!';
    } else if (Math.abs(diff) < 0.35) {
      arrowEl.textContent = '⬆️';
      dirTextEl.textContent = `Lurus terus menuju ${dest.label}`;
    } else if (diff > 0 && diff < 2.2) {
      arrowEl.textContent = '⬅️';
      dirTextEl.textContent = `Belok Kiri menuju ${dest.label}`;
    } else if (diff < 0 && diff > -2.2) {
      arrowEl.textContent = '➡️';
      dirTextEl.textContent = `Belok Kanan menuju ${dest.label}`;
    } else {
      arrowEl.textContent = '🔄';
      dirTextEl.textContent = `Putar Balik ke arah ${dest.label}`;
    }

    // Gambar jejak garis rute biru di atas aspal dari pemain ke tujuan
    pinGroup.position.set(dest.x, 0, dest.z);
    pinHead.rotation.y += 0.04;

    const steps = routeDots.length;
    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / (steps + 1);
      const rx = pPos.x + dx * t;
      const rz = pPos.z + dz * t;
      routeDots[i].position.set(rx, 0.12, rz);
      routeDots[i].rotation.y = targetAngle;
      routeDots[i].visible = dist > 5;
    }

    requestAnimationFrame(updateGoogleMapsNav);
  }

  requestAnimationFrame(updateGoogleMapsNav);
})();
  // ============================================================================
// KONTROL LAYAR SENTUH HP (ANALOG VIRTUAL + TOMBOL AKSI MOBILE)
// ============================================================================
(function initMobileTouchControls() {
  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900;
  if (!isTouchDevice) return;

  function fireKey(key, code, type) {
    window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true }));
  }

  function fireMouse(button, type) {
    window.dispatchEvent(new MouseEvent(type, { button, bubbles: true }));
  }

  const mobileHud = document.createElement('div');
  mobileHud.id = 'mobileTouchHud';
  mobileHud.style.cssText = `
    position: fixed; inset: 0; pointer-events: none; z-index: 10035;
    user-select: none; -webkit-user-select: none; touch-action: none;
  `;

  // 1. JOYSTICK ANALOG KIRI BAWAH (GERAK / SETIR W-A-S-D)
  const joyBase = document.createElement('div');
  joyBase.style.cssText = `
    position: absolute; bottom: 26px; left: 26px; width: 116px; height: 116px;
    border-radius: 50%; background: rgba(15, 23, 42, 0.55);
    border: 2px solid rgba(255, 255, 255, 0.35); pointer-events: auto;
  `;
  const joyStick = document.createElement('div');
  joyStick.style.cssText = `
    position: absolute; top: 33px; left: 33px; width: 50px; height: 50px;
    border-radius: 50%; background: rgba(250, 204, 21, 0.85);
    box-shadow: 0 2px 10px rgba(0,0,0,0.5);
  `;
  joyBase.appendChild(joyStick);
  mobileHud.appendChild(joyBase);

  const activeDirs = { w: false, a: false, s: false, d: false };
  function setDir(k, code, state) {
    if (activeDirs[k] !== state) {
      activeDirs[k] = state;
      fireKey(k, code, state ? 'keydown' : 'keyup');
    }
  }

  let joyTouchId = null;
  joyBase.addEventListener('touchstart', (e) => {
    e.preventDefault();
    joyTouchId = e.changedTouches[0].identifier;
  }, { passive: false });

  joyBase.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier !== joyTouchId) continue;
      const rect = joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = t.clientX - cx;
      let dy = t.clientY - cy;
      const maxR = 40;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      joyStick.style.transform = `translate(${dx}px, ${dy}px)`;

      setDir('w', 'KeyW', dy < -12);
      setDir('s', 'KeyS', dy > 12);
      setDir('a', 'KeyA', dx < -12);
      setDir('d', 'KeyD', dx > 12);
    }
  }, { passive: false });

  function resetJoy() {
    joyTouchId = null;
    joyStick.style.transform = 'translate(0px, 0px)';
    setDir('w', 'KeyW', false);
    setDir('s', 'KeyS', false);
    setDir('a', 'KeyA', false);
    setDir('d', 'KeyD', false);
  }
  joyBase.addEventListener('touchend', resetJoy);
  joyBase.addEventListener('touchcancel', resetJoy);

  // 2. PANEL TOMBOL AKSI KANAN BAWAH
  const actionBox = document.createElement('div');
  actionBox.style.cssText = `
    position: absolute; bottom: 22px; right: 20px; pointer-events: auto;
    display: grid; grid-template-columns: repeat(3, 56px); gap: 9px;
    font-family: sans-serif;
  `;

  function makeTouchBtn(label, bg, onDown, onUp) {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = `
      width: 56px; height: 56px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.45);
      background: ${bg}; color: #ffffff; font-weight: bold; font-size: 11px;
      display: flex; align-items: center; justify-content: center; text-align: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.5);
    `;
    b.addEventListener('touchstart', (e) => { e.preventDefault(); onDown(); }, { passive: false });
    b.addEventListener('touchend', (e) => { e.preventDefault(); if (onUp) onUp(); }, { passive: false });
    return b;
  }

  // Baris Atas: Teropong Sniper, Naik Mobil, Interaksi E
  actionBox.appendChild(makeTouchBtn('🔭\nZOOM', 'rgba(126,34,206,0.85)', () => fireKey('z', 'KeyZ', 'keydown')));
  actionBox.appendChild(makeTouchBtn('🚗\nNAIK', 'rgba(29,78,216,0.85)', () => fireKey('f', 'KeyF', 'keydown'), () => fireKey('f', 'KeyF', 'keyup')));
  actionBox.appendChild(makeTouchBtn('✋\nAKSI', 'rgba(14,116,144,0.85)', () => fireKey('e', 'KeyE', 'keydown'), () => fireKey('e', 'KeyE', 'keyup')));

  // Baris Bawah: Lari/Tahan Napas, Ganti Senjata, Tembak
  actionBox.appendChild(makeTouchBtn('🏃\nLARI', 'rgba(217,119,6,0.85)', () => fireKey('Shift', 'ShiftLeft', 'keydown'), () => fireKey('Shift', 'ShiftLeft', 'keyup')));
  actionBox.appendChild(makeTouchBtn('🔫\nGANTI', 'rgba(51,65,85,0.88)', () => fireKey('q', 'KeyQ', 'keydown')));
  actionBox.appendChild(makeTouchBtn('🔥\nTEMBAK', 'rgba(220,38,38,0.92)', () => fireMouse(0, 'mousedown'), () => fireMouse(0, 'mouseup')));

  mobileHud.appendChild(actionBox);
  document.body.appendChild(mobileHud);
})();
  // ============================================================================
// KONTROL GESER JARI UNTUK PUTAR KAMERA 3D DI HP (TOUCH DRAG CAMERA LOOK)
// ============================================================================
(function initMobileTouchCameraLook() {
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900;
  if (!isTouch || typeof camera === 'undefined') return;

  let lookTouchId = null;
  let lastX = 0;
  let lastY = 0;
  let yaw = 0;
  let pitch = 0;

  // Dengarkan sentuhan di area layar (selain tombol & analog)
  window.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      // Abaikan jika menyentuh area analog kiri bawah atau panel tombol kanan bawah
      if (t.target && t.target.closest && (t.target.closest('button') || t.target.closest('#mobileTouchHud'))) {
        continue;
      }
      if (lookTouchId === null) {
        lookTouchId = t.identifier;
        lastX = t.clientX;
        lastY = t.clientY;
      }
    }
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (lookTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== lookTouchId) continue;

      const dx = t.clientX - lastX;
      const dy = t.clientY - lastY;
      lastX = t.clientX;
      lastY = t.clientY;

      // Sensitivitas lebih halus otomatis saat teropong sniper aktif
      const ov = document.getElementById('sniperScopeOverlay');
      const isScoped = ov && ov.style.display !== 'none';
      const sens = isScoped ? 0.0014 : 0.0045;

      yaw -= dx * sens;
      pitch = Math.max(-0.65, Math.min(0.65, pitch - dy * sens));

      // Putar arah hadap pemain & kamera
      if (typeof player !== 'undefined' && player && player.mesh && !isScoped) {
        player.mesh.rotation.y = yaw;
      }
      camera.rotation.order = 'YXZ';
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;

      // Simulasikan mousemove agar sistem kamera bawaan ikut merespons
      window.dispatchEvent(new MouseEvent('mousemove', {
        movementX: dx * 1.5,
        movementY: dy * 1.5,
        bubbles: true
      }));
    }
  }, { passive: true });

  function endLook(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouchId) {
        lookTouchId = null;
      }
    }
  }

  window.addEventListener('touchend', endLook, { passive: true });
  window.addEventListener('touchcancel', endLook, { passive: true });
})();
  // ============================================================================
// TOMBOL RESET SUDUT PANDANG KAMERA 3D (SANGAT MEMBANTU SAAT MAIN DI HP)
// ============================================================================
(function initCameraResetButton() {
  if (typeof camera === 'undefined') return;

  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900;
  if (!isTouch) return;

  const resetBtn = document.createElement('button');
  resetBtn.id = 'btnResetCamera3D';
  resetBtn.textContent = '🎯 RESET KAMERA';
  resetBtn.style.cssText = `
    position: fixed; top: 56px; right: 12px; z-index: 10036;
    padding: 8px 12px; font-size: 11px; font-weight: bold;
    border: 1.5px solid #38bdf8; border-radius: 8px;
    background: rgba(15, 23, 42, 0.88); color: #e0f2fe;
    box-shadow: 0 4px 12px rgba(0,0,0,0.5); cursor: pointer;
    font-family: sans-serif; user-select: none; -webkit-user-select: none;
  `;

  function performCameraReset() {
    // Tutup teropong sniper jika sedang terbuka
    const scopeOv = document.getElementById('sniperScopeOverlay');
    if (scopeOv && scopeOv.style.display !== 'none') {
      scopeOv.style.display = 'none';
    }

    // Kembalikan FOV kamera normal
    camera.fov = 60;
    camera.updateProjectionMatrix();

    // Samakan arah rotasi kamera dengan arah hadap karakter
    let forwardYaw = 0;
    if (typeof player !== 'undefined' && player && player.mesh) {
      forwardYaw = player.mesh.rotation.y || 0;
      player.mesh.rotation.y = forwardYaw;
    }

    camera.rotation.order = 'YXZ';
    camera.rotation.y = forwardYaw;
    camera.rotation.x = 0;
    camera.rotation.z = 0;

    // Kirim sinyal mousemove netral agar sistem kontrol kamera bawaan ikut tersinkron
    window.dispatchEvent(new MouseEvent('mousemove', {
      movementX: 0,
      movementY: 0,
      bubbles: true
    }));
  }

  resetBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    performCameraReset();
  }, { passive: false });

  resetBtn.addEventListener('click', performCameraReset);

  // Pintasan keyboard opsional [R] jika diuji di laptop
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'r') {
      performCameraReset();
    }
  });

  document.body.appendChild(resetBtn);
})();
  // ============================================================================
// KONTROL HP FULL (ANALOG + GESER KAMERA + RESET KAMERA + TOMBOL AKSI)
// ============================================================================
(function initFullMobilePlayability() {
  if (typeof camera === 'undefined') return;

  const shouldShowByDefault =
    ('ontouchstart' in window) ||
    (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
    window.innerWidth <= 1024;

  // Tombol kecil untuk memunculkan/menyembunyikan kontrol HP kapan saja
  const toggleMobileBtn = document.createElement('button');
  toggleMobileBtn.id = 'btnToggleMobilePad';
  toggleMobileBtn.textContent = shouldShowByDefault ? '📱 PAD: ON' : '📱 PAD: OFF';
  toggleMobileBtn.style.cssText = `
    position: fixed; top: 12px; left: 315px; z-index: 10045;
    padding: 6px 10px; font-size: 11px; font-weight: bold;
    border: 1px solid #4ade80; border-radius: 6px;
    background: rgba(15, 23, 42, 0.9); color: #4ade80;
    cursor: pointer; font-family: sans-serif;
  `;
  document.body.appendChild(toggleMobileBtn);

  const padRoot = document.createElement('div');
  padRoot.id = 'mobileFullPadRoot';
  padRoot.style.cssText = `
    position: fixed; inset: 0; pointer-events: none; z-index: 10040;
    display: ${shouldShowByDefault ? 'block' : 'none'};
    user-select: none; -webkit-user-select: none; touch-action: none;
    font-family: sans-serif;
  `;

  function getPlayerObj() {
    if (typeof player !== 'undefined' && player) return player;
    if (typeof window.player !== 'undefined' && window.player) return window.player;
    return null;
  }

  function getActiveVehicle(p) {
    if (!p) return null;
    return p.vehicle || p.currentVehicle || p.inVehicle || null;
  }

  function emitKey(key, code, type) {
    const ev = new KeyboardEvent(type, { key, code, keyCode: 0, bubbles: true, cancelable: true });
    window.dispatchEvent(ev);
    document.dispatchEvent(ev);
  }

  function emitMouse(button, type) {
    const ev = new MouseEvent(type, {
      button,
      buttons: type === 'mousedown' ? (button === 0 ? 1 : 2) : 0,
      clientX: window.innerWidth * 0.5,
      clientY: window.innerHeight * 0.5,
      bubbles: true,
      cancelable: true
    });
    window.dispatchEvent(ev);
    if (typeof renderer !== 'undefined' && renderer && renderer.domElement) {
      renderer.domElement.dispatchEvent(ev);
    }
  }

  // 1. ANALOG JOYSTICK KIRI BAWAH (JALAN & NYETIR)
  const joyZone = document.createElement('div');
  joyZone.style.cssText = `
    position: absolute; bottom: 24px; left: 24px; width: 120px; height: 120px;
    border-radius: 50%; background: rgba(15, 23, 42, 0.62);
    border: 2px solid rgba(250, 204, 21, 0.75); pointer-events: auto;
  `;
  const joyKnob = document.createElement('div');
  joyKnob.style.cssText = `
    position: absolute; top: 34px; left: 34px; width: 52px; height: 52px;
    border-radius: 50%; background: rgba(250, 204, 21, 0.92);
    box-shadow: 0 3px 10px rgba(0,0,0,0.55);
  `;
  joyZone.appendChild(joyKnob);
  padRoot.appendChild(joyZone);

  let joyVec = { x: 0, y: 0 }; // x: kiri(-1)/kanan(1), y: maju(-1)/mundur(1)
  let joyId = null;
  const keyState = { w: false, a: false, s: false, d: false };

  function syncKey(k, code, active) {
    if (keyState[k] !== active) {
      keyState[k] = active;
      emitKey(k, code, active ? 'keydown' : 'keyup');
    }
  }

  function updateJoystick(clientX, clientY) {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const maxR = 42;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    joyVec.x = dx / maxR;
    joyVec.y = dy / maxR;

    syncKey('w', 'KeyW', joyVec.y < -0.25);
    syncKey('s', 'KeyS', joyVec.y > 0.25);
    syncKey('a', 'KeyA', joyVec.x < -0.25);
    syncKey('d', 'KeyD', joyVec.x > 0.25);
  }

  function releaseJoystick() {
    joyId = null;
    joyVec.x = 0;
    joyVec.y = 0;
    joyKnob.style.transform = 'translate(0px, 0px)';
    syncKey('w', 'KeyW', false);
    syncKey('s', 'KeyS', false);
    syncKey('a', 'KeyA', false);
    syncKey('d', 'KeyD', false);
  }

  joyZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const t = e.changedTouches[0];
    joyId = t.identifier;
    updateJoystick(t.clientX, t.clientY);
  }, { passive: false });

  joyZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    e.stopPropagation();
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) updateJoystick(t.clientX, t.clientY);
    }
  }, { passive: false });

  joyZone.addEventListener('touchend', (e) => { e.preventDefault(); releaseJoystick(); }, { passive: false });
  joyZone.addEventListener('touchcancel', releaseJoystick);

  // 2. GESER LAYAR SENTUH UNTUK PUTAR KAMERA 3D
  let camTouchId = null;
  let lastCamX = 0;
  let lastCamY = 0;
  let camYaw = 0;
  let camPitch = 0;
  let sprintActive = false;

  function applyCameraReset() {
    const scopeOv = document.getElementById('sniperScopeOverlay');
    if (scopeOv && scopeOv.style.display !== 'none') {
      scopeOv.style.display = 'none';
    }
    camera.fov = 60;
    camera.updateProjectionMatrix();

    const p = getPlayerObj();
    camYaw = (p && p.mesh) ? (p.mesh.rotation.y || 0) : 0;
    camPitch = 0;
    if (p && p.mesh) p.mesh.rotation.y = camYaw;

    camera.rotation.order = 'YXZ';
    camera.rotation.y = camYaw;
    camera.rotation.x = 0;
    camera.rotation.z = 0;
  }

  window.addEventListener('touchstart', (e) => {
    if (padRoot.style.display === 'none') return;
    for (const t of e.changedTouches) {
      const target = t.target;
      if (target && target.closest && (target.closest('button') || target.closest('#mobileFullPadRoot .pad-ctrl'))) {
        continue;
      }
      if (camTouchId === null) {
        camTouchId = t.identifier;
        lastCamX = t.clientX;
        lastCamY = t.clientY;
      }
    }
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (padRoot.style.display === 'none' || camTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== camTouchId) continue;
      const dx = t.clientX - lastCamX;
      const dy = t.clientY - lastCamY;
      lastCamX = t.clientX;
      lastCamY = t.clientY;

      const scopeOv = document.getElementById('sniperScopeOverlay');
      const isScoped = scopeOv && scopeOv.style.display !== 'none';
      const sens = isScoped ? 0.0018 : 0.005;

      camYaw -= dx * sens;
      camPitch = Math.max(-0.65, Math.min(0.65, camPitch - dy * sens));

      const p = getPlayerObj();
      if (p && p.mesh && !isScoped) {
        p.mesh.rotation.y = camYaw;
      }

      camera.rotation.order = 'YXZ';
      camera.rotation.y = camYaw;
      camera.rotation.x = camPitch;

      window.dispatchEvent(new MouseEvent('mousemove', {
        movementX: dx * 1.6,
        movementY: dy * 1.6,
        bubbles: true
      }));
    }
  }, { passive: true });

  function clearCamTouch(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === camTouchId) camTouchId = null;
    }
  }
  window.addEventListener('touchend', clearCamTouch, { passive: true });
  window.addEventListener('touchcancel', clearCamTouch, { passive: true });

  // 3. TOMBOL RESET KAMERA DI KANAN ATAS
  const resetCamBtn = document.createElement('button');
  resetCamBtn.className = 'pad-ctrl';
  resetCamBtn.textContent = '🎯 RESET KAMERA';
  resetCamBtn.style.cssText = `
    position: absolute; top: 118px; right: 14px; pointer-events: auto;
    padding: 8px 11px; font-size: 11px; font-weight: bold;
    border: 1.5px solid #38bdf8; border-radius: 8px;
    background: rgba(15, 23, 42, 0.9); color: #e0f2fe;
    box-shadow: 0 4px 12px rgba(0,0,0,0.5); cursor: pointer;
  `;
  resetCamBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    applyCameraReset();
  }, { passive: false });
  resetCamBtn.addEventListener('click', applyCameraReset);
  padRoot.appendChild(resetCamBtn);

  // 4. TOMBOL AKSI KANAN BAWAH
  const btnGrid = document.createElement('div');
  btnGrid.className = 'pad-ctrl';
  btnGrid.style.cssText = `
    position: absolute; bottom: 20px; right: 18px; pointer-events: auto;
    display: grid; grid-template-columns: repeat(3, 56px); gap: 8px;
  `;

  function makePadButton(label, bgColor, onPress, onRelease) {
    const b = document.createElement('button');
    b.innerHTML = label;
    b.style.cssText = `
      width: 56px; height: 56px; border-radius: 50%;
      border: 2px solid rgba(255,255,255,0.45);
      background: ${bgColor}; color: #ffffff;
      font-weight: bold; font-size: 11px; line-height: 1.15;
      display: flex; align-items: center; justify-content: center; text-align: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.55); cursor: pointer;
    `;
    b.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (onPress) onPress();
    }, { passive: false });
    b.addEventListener('touchend', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (onRelease) onRelease();
    }, { passive: false });
    b.addEventListener('click', () => {
      if (onPress) onPress();
      if (onRelease) setTimeout(onRelease, 120);
    });
    return b;
  }

  btnGrid.appendChild(makePadButton('🔭<br>ZOOM', 'rgba(126,34,206,0.88)', () => {
    emitKey('z', 'KeyZ', 'keydown');
    emitMouse(2, 'mousedown');
  }));

  btnGrid.appendChild(makePadButton('🚗<br>NAIK', 'rgba(29,78,216,0.88)', () => {
    emitKey('f', 'KeyF', 'keydown');
  }, () => {
    emitKey('f', 'KeyF', 'keyup');
  }));

  btnGrid.appendChild(makePadButton('✋<br>AKSI', 'rgba(14,116,144,0.88)', () => {
    emitKey('e', 'KeyE', 'keydown');
  }, () => {
    emitKey('e', 'KeyE', 'keyup');
  }));

  btnGrid.appendChild(makePadButton('🏃<br>LARI', 'rgba(217,119,6,0.88)', () => {
    sprintActive = true;
    emitKey('Shift', 'ShiftLeft', 'keydown');
  }, () => {
    sprintActive = false;
    emitKey('Shift', 'ShiftLeft', 'keyup');
  }));

  btnGrid.appendChild(makePadButton('🔫<br>GANTI', 'rgba(51,65,85,0.9)', () => {
    emitKey('q', 'KeyQ', 'keydown');
  }));

  btnGrid.appendChild(makePadButton('🔥<br>TEMBAK', 'rgba(220,38,38,0.94)', () => {
    emitMouse(0, 'mousedown');
  }, () => {
    emitMouse(0, 'mouseup');
  }));

  padRoot.appendChild(btnGrid);
  document.body.appendChild(padRoot);

  toggleMobileBtn.addEventListener('click', () => {
    const nextVisible = padRoot.style.display === 'none';
    padRoot.style.display = nextVisible ? 'block' : 'none';
    toggleMobileBtn.textContent = nextVisible ? '📱 PAD: ON' : '📱 PAD: OFF';
  });

  // 5. LOOP GERAK HALUS JIKA ANALOG DIGERAKKAN
  function mobileMotionLoop() {
    if (padRoot.style.display !== 'none' && !window.isGamePaused) {
      const mag = Math.hypot(joyVec.x, joyVec.y);
      if (mag > 0.08) {
        const p = getPlayerObj();
        const veh = getActiveVehicle(p);
        const speed = sprintActive ? 0.24 : 0.14;

        if (veh && veh.mesh) {
          veh.mesh.rotation.y -= joyVec.x * 0.035;
          const forwardDrive = -joyVec.y * speed * 1.8;
          veh.mesh.position.x += Math.sin(veh.mesh.rotation.y) * forwardDrive;
          veh.mesh.position.z += Math.cos(veh.mesh.rotation.y) * forwardDrive;
        } else if (p && p.mesh) {
          const moveAngle = camYaw + Math.atan2(joyVec.x, -joyVec.y);
          p.mesh.rotation.y = moveAngle;
          p.mesh.position.x += Math.sin(moveAngle) * speed * Math.min(1, mag);
          p.mesh.position.z += Math.cos(moveAngle) * speed * Math.min(1, mag);
        }
      }
    }
    requestAnimationFrame(mobileMotionLoop);
  }
  requestAnimationFrame(mobileMotionLoop);
})();
})();
