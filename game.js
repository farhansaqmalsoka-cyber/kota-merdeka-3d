// === 1. PROCEDURAL AUDIO ENGINE (RADIO FM + ENGINE RPM + HELI ROTOR + SFX) ===
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let bgmTimer = null, engineOsc = null, engineGain = null;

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
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playKick() { playTone(135, 'sine', 0.16, 0.13, 38); }

function playHiHat() {
  ensureAudio();
  const len = audioCtx.sampleRate * 0.04;
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = audioCtx.createBufferSource(); src.buffer = buf;
  const flt = audioCtx.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.value = 7000;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.03, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
  src.connect(flt); flt.connect(g); g.connect(audioCtx.destination);
  src.start();
}

function startRadioStation(idx) {
  if (bgmTimer) clearInterval(bgmTimer);
  const names = ['VICE SYNTHWAVE FM', 'LOS SANTOS CHILL', 'MERDEKA NIGHT DRIVE', 'RADIO OFF'];
  const label = names[idx % names.length];
  const rBox = document.getElementById('radio-box');
  if (rBox) rBox.textContent = `RADIO [R]: ${label}`;
  if (label === 'RADIO OFF') return;

  const patterns = [
    [110, 110, 130.8, 146.8, 164.8, 146.8, 130.8, 98],
    [82.4, 82.4, 110, 98, 123.5, 110, 98, 73.4],
    [130.8, 164.8, 196, 164.8, 146.8, 174.6, 220, 196]
  ];
  const bass = patterns[idx % patterns.length];
  let step = 0;
  bgmTimer = setInterval(() => {
    if (state.dead || state.paused || state.menuOpen || state.mapOpen) return;
    if (step % 2 === 0) playKick(); else playHiHat();
    playTone(bass[step % bass.length], idx === 0 ? 'sawtooth' : 'triangle', 0.22, 0.03);
    if (step % 4 === 0) playTone(bass[step % bass.length] * 2, 'sine', 0.34, 0.02);
    step++;
  }, 240);
}

function updateEngineSound(vehicle) {
  if (!vehicle || state.dead || state.paused) {
    if (engineGain) engineGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
    return;
  }
  ensureAudio();
  if (!engineOsc) {
    engineOsc = audioCtx.createOscillator();
    engineGain = audioCtx.createGain();
    engineGain.gain.value = 0.001;
    engineOsc.connect(engineGain);
    engineGain.connect(audioCtx.destination);
    engineOsc.start();
  }
  const ud = vehicle.userData;
  if (ud.type === 'heli') {
    engineOsc.type = 'triangle';
    engineOsc.frequency.setTargetAtTime(42 + Math.sin(Date.now() * 0.048) * 15, audioCtx.currentTime, 0.04);
    engineGain.gain.setTargetAtTime(0.055, audioCtx.currentTime, 0.05);
  } else {
    engineOsc.type = ud.type === 'bike' ? 'square' : 'sawtooth';
    const spd = Math.min(1.5, Math.abs(ud.speed));
    engineOsc.frequency.setTargetAtTime((ud.type === 'bike' ? 68 : 48) + spd * 98, audioCtx.currentTime, 0.05);
    engineGain.gain.setTargetAtTime(0.024 + spd * 0.036, audioCtx.currentTime, 0.05);
  }
}

// === 2. RENDERER, SCENE & PROCEDURAL ENVIRONMENT REFLECTION ===
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1e293b, 0.0019);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 900);

// === 3. SKY SHADER, SUN/MOON & VOLUMETRIC 3D CLOUDS ===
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
scene.add(new THREE.Mesh(new THREE.SphereGeometry(650, 32, 16), skyMat));

const celestialOrb = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 20), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
celestialOrb.position.set(180, 220, -260);
scene.add(celestialOrb);

const clouds = [];
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9, transparent: true, opacity: 0.85 });
for (let i = 0; i < 24; i++) {
  const cg = new THREE.Group();
  for (let p = 0; p < 4; p++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(4 + Math.random() * 4, 10, 10), cloudMat);
    puff.position.set((p - 1.5) * 4.5, Math.random() * 1.5, (Math.random() - 0.5) * 3);
    puff.scale.set(1.4, 0.65, 1.1);
    cg.add(puff);
  }
  cg.position.set((Math.random() - 0.5) * 600, 95 + Math.random() * 35, (Math.random() - 0.5) * 600);
  scene.add(cg);
  clouds.push(cg);
}

// === 4. LIGHTING ===
const hemiLight = new THREE.HemisphereLight(0xfef3c7, 0x334155, 1.15);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffedd5, 1.85);
sunLight.position.set(140, 180, 100);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
const d = 165;
Object.assign(sunLight.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 10, far: 480 });
scene.add(sunLight);

const cityFollowLight = new THREE.PointLight(0x93c5fd, 1.6, 140);
scene.add(cityFollowLight);

// === 5. ASPHALT, SIDEWALK, REFLECTIVE PUDDLES & FLYOVER ===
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

// Genangan air reflektif di beberapa persimpangan
const puddleMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.05, clearcoat: 1.0, transparent: true, opacity: 0.72 });
[[-22, 22], [35, -35], [-45, -22], [65, 22]].forEach(([px, pz]) => {
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), puddleMat);
  puddle.rotation.x = -Math.PI / 2; puddle.position.set(px, 0.02, pz);
  puddle.scale.set(1.4, 0.85, 1);
  scene.add(puddle);
});

// Flyover + Guardrail Beton
const flyoverGroup = new THREE.Group();
const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
const deckFlat = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 90), deckMat);
deckFlat.position.set(27.5, 7.5, 0); deckFlat.castShadow = deckFlat.receiveShadow = true;
[-6.7, 6.7].forEach(rx => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 90), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
  rail.position.set(27.5 + rx, 8.2, 0);
  flyoverGroup.add(rail);
});
const rampNorth = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 42), deckMat);
rampNorth.position.set(27.5, 3.75, -65); rampNorth.rotation.x = 0.18;
const rampSouth = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 42), deckMat);
rampSouth.position.set(27.5, 3.75, 65); rampSouth.rotation.x = -0.18;
flyoverGroup.add(deckFlat, rampNorth, rampSouth);
[-35, 0, 35].forEach(pz => {
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 7.5, 12), deckMat);
  pillar.position.set(27.5, 3.75, pz);
  flyoverGroup.add(pillar);
});
scene.add(flyoverGroup);

// Stunt Ramp Kuning-Hitam di Alun-alun
const stuntRamp = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.5, 14), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
stuntRamp.position.set(-22, 1.6, -28); stuntRamp.rotation.x = 0.24;
scene.add(stuntRamp);

function getGroundHeight(x, z) {
  if (Math.abs(x - 27.5) < 6.8) {
    if (Math.abs(z) <= 45) return 7.9;
    if (z < -45 && z >= -85) return Math.max(0, 7.9 * (1 - (-45 - z) / 40));
    if (z > 45 && z <= 85) return Math.max(0, 7.9 * (1 - (z - 45) / 40));
  }
  if (Math.abs(x + 22) < 3.8 && z <= -21 && z >= -35) {
    return Math.max(0, 3.3 * (1 - (z + 21) / -14));
  }
  return 0;
}

// === 6. CENTRAL PARK FOUNTAIN, BUILDINGS, BILLBOARDS, STREETLIGHTS & TREES ===
const fountainDrops = [];
const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.0, 0.9, 28), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 }));
fountainBase.position.set(-22, 0.45, 22);
const fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 0.75, 28), new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.1, clearcoat: 1 }));
fountainWater.position.set(-22, 0.52, 22);
const fountainPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 2.6, 16), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
fountainPillar.position.set(-22, 1.5, 22);
scene.add(fountainBase, fountainWater, fountainPillar);

const colliders = [], propsList = [], atmLocations = [], palmLeaves = [], streetBulbs = [];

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
  g.add(trunk, crown); g.position.set(x, 0, z); scene.add(g);
  palmLeaves.push(crown);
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
  g.add(pole, arm, bulb); g.position.set(x, 0, z); g.rotation.y = rotY;
  scene.add(g);
  streetBulbs.push(bulbMat);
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
    mesh.position.set(x, 0.85, z);
    atmLocations.push(new THREE.Vector3(x, 0, z));
  }
  mesh.castShadow = true; mesh.userData = { type, broken: false };
  scene.add(mesh);
  if (type !== 'atm') propsList.push(mesh);
}

const neonColors = [0x38bdf8, 0xf472b6, 0xfacc15, 0x4ade80];
for (let gx = -5; gx <= 5; gx++) {
  for (let gz = -5; gz <= 5; gz++) {
    const cx = gx * 55, cz = gz * 55;
    createPalm(cx - 18, cz + 18);
    if ((gx + gz) % 2 === 0) createLushTree(cx + 18, cz - 18);
    createStreetLight(cx + 16.5, cz - 16.5, Math.PI / 4);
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

    // Papan Reklame Neon 3D & Rooftop Helipad Rim
    if ((gx + gz) % 3 === 0) {
      const neonCol = neonColors[Math.abs(gx + gz) % neonColors.length];
      const billboard = new THREE.Mesh(new THREE.BoxGeometry(10, 3.2, 0.4), new THREE.MeshBasicMaterial({ color: neonCol }));
      billboard.position.set(cx, 12, cz + d / 2 + 0.3);
      scene.add(billboard);
    }
    colliders.push({ x: cx, z: cz, hw: w / 2 + 0.8, hd: d / 2 + 0.8 });
  }
}

// === 7. INTERACTIVE ZONES ===
function createZone(x, z, colorHex, title) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.6, 36), new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15,23,42,0.9)'; ctx.fillRect(16, 16, 480, 96);
  ctx.strokeStyle = '#' + colorHex.toString(16).padStart(6, '0'); ctx.lineWidth = 8; ctx.strokeRect(16, 16, 480, 96);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 32px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(title, 256, 76);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
  sprite.position.y = 4.4; sprite.scale.set(7.6, 1.9, 1);
  g.add(ring, sprite); g.position.set(x, 0, z); scene.add(g);
  return g;
}

const garageZone = createZone(55, 0, 0xc084fc, 'BENGKEL MOBIL [B]');
const gunShopZone = createZone(-55, 0, 0xf97316, 'TOKO SENJATA [B]');
const safehouseZone = createZone(110, 0, 0x4ade80, 'SAFEHOUSE & SAVE [B]');
const restoZone = createZone(-110, 0, 0x22d3ee, 'RESTORAN (+HP) [B]');
const boutiqueZone = createZone(0, 55, 0xf472b6, 'BUTIK BAJU [B]');
const gasStationZone = createZone(0, -55, 0xfacc15, 'SPBU ISI BENSIN [B]');

// === 8. REALISTIC HUMAN CHARACTER (GTA SA ANATOMY & FLUID MOTION) ===
function createHumanCharacter(shirtColor, pantsColor = 0x1e293b, options = {}) {
  const { isPlayer = false, isFemale = false, skinHex = 0xd99b66, hairHex = 0x14110f } = options;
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

  char.userData = { rootPivot, spinePivot, head: headGroup, shirtMat, pantsMat, lArm, rArm, lLeg, rLeg, gun };
  return char;
}

const player = createHumanCharacter(0x0284c7, 0x0f172a, { isPlayer: true });
player.position.set(0, 0, 6);
scene.add(player);

const navArrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 4), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
navArrow.rotation.x = Math.PI / 2;
scene.add(navArrow);

// === 9. REALISTIC 3D VEHICLES (SUPERCAR, SPORT BIKE & 4-BLADE HELICOPTER) ===
const vehicles = [];
function createVehicle(type, color, x, z) {
  const v = new THREE.Group();
  const bodyRoll = new THREE.Group();
  v.add(bodyRoll);

  const paintMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.78, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.06 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.5 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x060911, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.15 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });

  const wheels = [];
  let rotor = null, tailRotor = null, frontFork = null, headSpot = null, tailBar = null, sirens = null;

  if (type === 'car' || type === 'police' || type === 'ambulance' || type === 'traffic') {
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

    if (type === 'car') {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.07, 0.34), carbonMat);
      wing.position.set(0, 1.24, 2.18);
      [-0.7, 0.7].forEach(sx => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.18), carbonMat);
        strut.position.set(sx, 1.05, 2.18); bodyRoll.add(strut);
      });
      bodyRoll.add(wing);
    }

    [-0.58, 0.58].forEach(ex => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.25, 12), chromeMat);
      pipe.rotation.x = Math.PI / 2; pipe.position.set(ex, 0.38, 2.42); bodyRoll.add(pipe);
    });
    [-1.16, 1.16].forEach(mx => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.14), paintMat);
      mirror.position.set(mx, 0.96, -0.65); bodyRoll.add(mirror);
    });

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    hlL.position.set(-0.75, 0.7, -2.38);
    const hlR = hlL.clone(); hlR.position.x = 0.75;

    tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.13, 0.08), new THREE.MeshBasicMaterial({ color: 0x991b1b }));
    tailBar.position.set(0, 0.78, 2.38);

    bodyRoll.add(chassis, hood, cabin, roof, splitter, hlL, hlR, tailBar);

    if (type !== 'traffic') {
      headSpot = new THREE.SpotLight(0xfffbeb, 2.8, 60, Math.PI / 4.5, 0.4);
      headSpot.position.set(0, 0.95, -2.3);
      headSpot.target.position.set(0, 0, -16);
      v.add(headSpot, headSpot.target);
    }

    const tireGeo = new THREE.CylinderGeometry(0.43, 0.43, 0.32, 20); tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.34, 12); rimGeo.rotateZ(Math.PI / 2);
    [[-1.12, 0.43, -1.45], [1.12, 0.43, -1.45], [-1.12, 0.43, 1.45], [1.12, 0.43, 1.45]].forEach(p => {
      const wg = new THREE.Group();
      wg.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, chromeMat));
      wg.position.set(...p); v.add(wg); wheels.push(wg);
    });

    if (type === 'police' || type === 'ambulance') {
      const sR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
      sR.position.set(-0.38, 1.55, 0.1);
      const sB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: type === 'ambulance' ? 0xffffff : 0x0088ff }));
      sB.position.set(0.38, 1.55, 0.1);
      bodyRoll.add(sR, sB); sirens = [sR, sB];
    }
  } else if (type === 'bike') {
    const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.65), carbonMat); engineBlock.position.set(0, 0.56, 0.05);
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.95), paintMat); fairing.position.set(0, 0.78, -0.35); fairing.rotation.x = 0.15; fairing.castShadow = true;
    const tank = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), paintMat); tank.scale.set(0.85, 0.72, 1.45); tank.position.set(0, 0.96, -0.1);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.68), carbonMat); seat.position.set(0, 0.88, 0.48); seat.rotation.x = -0.1;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.05), glassMat); windshield.position.set(0, 1.06, -0.68); windshield.rotation.x = -0.5;
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.74, 8), chromeMat); handlebar.rotation.z = Math.PI / 2; handlebar.position.set(0, 1.02, -0.52);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.75, 10), chromeMat); exhaust.rotation.x = Math.PI / 2 - 0.18; exhaust.position.set(0.24, 0.52, 0.55);
    const headLamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: 0xe0f2fe })); headLamp.position.set(0, 0.84, -0.82);

    bodyRoll.add(engineBlock, fairing, tank, seat, windshield, handlebar, exhaust, headLamp);

    frontFork = new THREE.Group(); frontFork.position.set(0, 0.85, -0.62);
    [-0.12, 0.12].forEach(fx => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.78, 8), chromeMat);
      tube.position.set(fx, -0.25, -0.14); tube.rotation.x = -0.35; frontFork.add(tube);
    });
    bodyRoll.add(frontFork);

    const wGeo = new THREE.CylinderGeometry(0.41, 0.41, 0.2, 18); wGeo.rotateZ(Math.PI / 2);
    const rGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.22, 12); rGeo.rotateZ(Math.PI / 2);
    [[0, 0.41, -0.88], [0, 0.41, 0.86]].forEach(p => {
      const wg = new THREE.Group();
      wg.add(new THREE.Mesh(wGeo, tireMat), new THREE.Mesh(rGeo, chromeMat));
      wg.position.set(...p); v.add(wg); wheels.push(wg);
    });
  } else if (type === 'heli') {
    const fuselage = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 18), paintMat);
    fuselage.scale.set(0.95, 0.92, 1.75); fuselage.position.set(0, 1.45, -0.2); fuselage.castShadow = true;

    const cockpitGlass = new THREE.Mesh(new THREE.SphereGeometry(1.06, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), glassMat);
    cockpitGlass.rotation.x = -Math.PI / 2.2; cockpitGlass.scale.set(0.92, 1.15, 0.88); cockpitGlass.position.set(0, 1.48, -1.05);

    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 3.8, 12), paintMat);
    tailBoom.rotation.x = Math.PI / 2; tailBoom.position.set(0, 1.55, 2.6); tailBoom.castShadow = true;

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.65), paintMat);
    tailFin.position.set(0, 1.85, 4.35); tailFin.rotation.x = -0.25;

    [-0.85, 0.85].forEach(sx => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.4, 10), carbonMat);
      skid.rotation.x = Math.PI / 2; skid.position.set(sx, 0.14, -0.2);
      const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.85, 8), carbonMat);
      leg1.position.set(sx * 0.85, 0.52, -0.9); leg1.rotation.z = sx * 0.25;
      const leg2 = leg1.clone(); leg2.position.z = 0.6;
      bodyRoll.add(skid, leg1, leg2);
    });

    rotor = new THREE.Group(); rotor.position.set(0, 2.68, -0.15);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.42, 12), carbonMat); mast.position.y = -0.18;
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.04, 0.28), carbonMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 7.8), carbonMat);
    rotor.add(mast, blade1, blade2);

    tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.16), chromeMat);
    tailRotor.position.set(0.18, 1.85, 4.38);

    bodyRoll.add(fuselage, cockpitGlass, tailBoom, tailFin, rotor, tailRotor);
  }

  v.position.set(x, 0, z);
  v.userData = { type, wheels, bodyRoll, paintMat, rotor, tailRotor, frontFork, headSpot, tailBar, sirens, speed: 0, heading: 0, drift: 0, fuel: 100, hp: 100 };
  scene.add(v);
  if (type !== 'police' && type !== 'ambulance') vehicles.push(v);
  return v;
}

const mainCar = createVehicle('car', 0xdc2626, 5.5, -2);
createVehicle('bike', 0xfacc15, -6.5, -4);
createVehicle('heli', 0x0284c7, 0, -18);
const policeCar = createVehicle('police', 0x090d16, -110, -110);
const ambulance = createVehicle('ambulance', 0xf8fafc, 120, 120);
let ambulanceTarget = null;

// AI Traffic Cars yang berjalan & bisa dibajak pemain
const trafficCars = [];
[[0x3b82f6, -55, -22, 0], [0x10b981, 55, 22, Math.PI], [0xf59e0b, -22, 55, Math.PI / 2], [0xa855f7, 22, -55, -Math.PI / 2]].forEach(([col, tx, tz, hd]) => {
  const tc = createVehicle('traffic', col, tx, tz);
  tc.rotation.y = hd; tc.userData.heading = hd; tc.userData.aiSpeed = 0.24;
  trafficCars.push(tc);
});

// === 10. PEDESTRIANS, GANG & LOOT ===
const npcs = [];
const skinTones = [0xf1c27d, 0xd99b66, 0x8d5524, 0xe0ac69];
const hairTones = [0x14110f, 0x3b2314, 0x713f12, 0x1e293b];
const shirtTones = [0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x3b82f6, 0xef4444];
for (let i = 0; i < 20; i++) {
  const n = createHumanCharacter(
    shirtTones[i % shirtTones.length],
    i % 2 === 0 ? 0x1e293b : 0x334155,
    { isFemale: i % 2 === 1, skinHex: skinTones[i % skinTones.length], hairHex: hairTones[i % hairTones.length] }
  );
  n.position.set((Math.random() - 0.5) * 280, 0, (Math.random() - 0.5) * 280);
  n.userData = { ...n.userData, angle: Math.random() * 6.28, alive: true, step: Math.random() * 6, knockVel: new THREE.Vector3() };
  scene.add(n); npcs.push(n);
}

const gangEnemies = [], lootDrops = [];
function spawnLoot(pos) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.55), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
  m.position.set(pos.x, 0.35, pos.z); scene.add(m); lootDrops.push(m);
}

// === 11. BANNERS & MISSIONS ===
const bannerEl = document.createElement('div');
bannerEl.style.cssText = `
  position: fixed; top: 22%; left: 50%; transform: translate(-50%, -50%);
  font-size: 1.85rem; font-weight: 900; color: #facc15; text-shadow: 0 4px 16px rgba(0,0,0,0.9);
  letter-spacing: 2px; pointer-events: none; z-index: 30; opacity: 0; transition: opacity 0.35s;
`;
document.body.appendChild(bannerEl);
let bannerTimeout;
function showBanner(msg, color = '#facc15') {
  bannerEl.textContent = msg; bannerEl.style.color = color; bannerEl.style.opacity = '1';
  clearTimeout(bannerTimeout); bannerTimeout = setTimeout(() => (bannerEl.style.opacity = '0'), 2400);
}

const missions = [
  { title: 'MISI 1: KURIR KILAT', desc: 'Antar paket ke titik biru sebelum waktu habis!', reward: 300000, time: 55, type: 'delivery' },
  { title: 'MISI 2: BASMI GENG MERAH', desc: 'Kalahkan geng merah di zona biru & ambil uang jatuh!', reward: 500000, time: 75, type: 'gang' },
  { title: 'MISI 3: LOLOS KEJARAN POLISI', desc: 'Kabur dengan bintang ★3 ke titik aman biru!', reward: 650000, time: 65, type: 'escape' }
];
let missionIdx = 0, missionTimer = 55;

const targetRing = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.24, 16, 36), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
targetRing.rotation.x = Math.PI / 2; scene.add(targetRing);

function startMission() {
  const m = missions[missionIdx % missions.length];
  missionTimer = m.time;
  const tx = (Math.floor(Math.random() * 7) - 3) * 55 || 55;
  const tz = (Math.floor(Math.random() * 7) - 3) * 55 || 55;
  targetRing.position.set(tx, 0.3, tz);

  gangEnemies.forEach(g => scene.remove(g)); gangEnemies.length = 0;
  if (m.type === 'gang') {
    for (let i = 0; i < 4; i++) {
      const e = createHumanCharacter(0xdc2626, 0x090d16, { skinHex: 0x8d5524 });
      e.position.set(tx + (Math.random() - 0.5) * 14, 0, tz + (Math.random() - 0.5) * 14);
      e.userData = { ...e.userData, hp: 2, alive: true };
      scene.add(e); gangEnemies.push(e);
    }
  } else if (m.type === 'escape') {
    state.wanted = 3; updateHUD();
  }
  document.getElementById('mission-text').innerHTML = `<b>${m.title} (+Rp ${m.reward.toLocaleString('id-ID')})</b><br>${m.desc}<br><span style="color:#facc15">Waktu: <b id="m-timer">${missionTimer}</b> dtk</span>`;
}

// === 12. GAME STATE & HUD ===
let state = {
  money: 1000000, health: 100, armor: 100, stamina: 100, wanted: 0,
  activeVehicle: null, vy: 0, grounded: true,
  engineLevel: 1, hasNitro: false, weapon: 'pistol', ammo: Infinity,
  waypoint: null, paused: false, mapOpen: false, menuOpen: false,
  camYaw: 0, camMode: 0, camSens: 0.003, shake: 0,
  driftScore: 0, wantedCooldown: 0, atmCooldown: 0,
  walkCycle: 0, idleCycle: 0, footstepTick: 0, gameTime: 16.5, dead: false, radioIdx: 0, audioStarted: false
};

const weaponsData = {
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

// === 13. MODALS, SHOPS, BOUTIQUE & SMARTPHONE ===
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
  shopOverlay.innerHTML = `<div class="modal-card" style="border-color:#38bdf8; width:310px; border-radius:26px;">
    <h2 style="color:#38bdf8">📱 iFRUIT PHONE</h2>
    <p style="font-size:0.82rem; color:#94a3b8">Saldo: Rp ${state.money.toLocaleString('id-ID')}</p>
    <button class="primary-btn" onclick="callMechanic()">🚗 Panggil Mekanik Antar Mobil (Rp 25.000)</button>
    <button class="primary-btn" onclick="clearWantedPhone()">👮 Suap Polisi Hapus Wanted (Rp 100.000)</button>
    <button class="secondary-btn" onclick="closeAllModals()">Tutup HP [ESC]</button>
  </div>`;
}

window.callMechanic = () => {
  if (state.money >= 25000) {
    state.money -= 25000;
    mainCar.position.set(player.position.x + 3.5, getGroundHeight(player.position.x + 3.5, player.position.z), player.position.z);
    mainCar.userData.fuel = 100; mainCar.userData.hp = 100;
    updateHUD(); closeAllModals(); showBanner('MOBIL DIANTAR KE LOKASIMU!', '#38bdf8');
  }
};
window.clearWantedPhone = () => {
  if (state.money >= 100000 && state.wanted > 0) {
    state.money -= 100000; state.wanted = 0; updateHUD(); closeAllModals();
    showBanner('WANTED DIHAPUS!', '#4ade80');
  }
};

function openZoneMenu(type) {
  state.menuOpen = true; document.exitPointerLock(); shopOverlay.style.display = 'flex';
  if (type === 'garage') {
    shopOverlay.innerHTML = `<div class="modal-card" style="border-color:#c084fc">
      <h2 style="color:#c084fc">BENGKEL MODIFIKASI</h2>
      <p>Mesin Lv.${state.engineLevel} | Nitro: ${state.hasNitro ? 'AKTIF' : 'BELUM'}</p>
      <button class="primary-btn" onclick="upgradeCar('engine')">Upgrade Mesin Lv.${state.engineLevel + 1} (Rp 150.000)</button>
      <button class="primary-btn" onclick="upgradeCar('nitro')">Pasang Nitro Turbo (Rp 200.000)</button>
      <button class="primary-btn" onclick="upgradeCar('repair')">Perbaiki Mesin & Isi Bensin (Rp 50.000)</button>
      <button class="primary-btn" onclick="paintActiveCar(0x2563eb)">Cat Biru Metalik (Rp 50.000)</button>
      <button class="secondary-btn" onclick="closeAllModals()">Tutup [ESC]</button>
    </div>`;
  } else if (type === 'boutique') {
    shopOverlay.innerHTML = `<div class="modal-card" style="border-color:#f472b6">
      <h2 style="color:#f472b6">BUTIK PAKAIAN</h2>
      <button class="primary-btn" onclick="changeOutfit(0x111827, 0x0f172a)">Jaket Hitam Eksekutif (Rp 40.000)</button>
      <button class="primary-btn" onclick="changeOutfit(0xdc2626, 0x1e293b)">Jaket Merah Balap (Rp 40.000)</button>
      <button class="primary-btn" onclick="changeOutfit(0x16a34a, 0x0f172a)">Jaket Hijau Grove Street (Rp 40.000)</button>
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

window.upgradeCar = (kind) => {
  const v = state.activeVehicle || mainCar;
  if (kind === 'engine' && state.money >= 150000) { state.money -= 150000; state.engineLevel++; }
  if (kind === 'nitro' && state.money >= 200000) { state.money -= 200000; state.hasNitro = true; }
  if (kind === 'repair' && state.money >= 50000) { state.money -= 50000; v.userData.hp = 100; v.userData.fuel = 100; }
  updateHUD(); openZoneMenu('garage');
};
window.paintActiveCar = (hex) => {
  if (state.money >= 50000) { state.money -= 50000; (state.activeVehicle || mainCar).userData.paintMat.color.setHex(hex); updateHUD(); }
};
window.changeOutfit = (shirtHex, pantsHex) => {
  if (state.money >= 40000) {
    state.money -= 40000; player.userData.shirtMat.color.setHex(shirtHex); player.userData.pantsMat.color.setHex(pantsHex);
    updateHUD(); closeAllModals(); showBanner('OUTFIT BARU DIPAKAI!', '#f472b6');
  }
};
window.buyGun = (w, cost, ammo) => {
  if (state.money < cost) return;
  state.money -= cost;
  if (w === 'armor') { state.health = 100; state.armor = 100; } else { state.weapon = w; state.ammo = ammo; }
  updateHUD(); openZoneMenu('gun');
};
window.closeAllModals = closeAllModals;

// === 14. FULL MAP ===
const fullMapCanvas = document.getElementById('fullmap-canvas');
const fmCtx = fullMapCanvas.getContext('2d');
function renderFullMap() {
  fmCtx.fillStyle = '#090d16'; fmCtx.fillRect(0, 0, 440, 440);
  fmCtx.strokeStyle = '#1e293b';
  for (let i = 0; i <= 440; i += 32) {
    fmCtx.beginPath(); fmCtx.moveTo(i, 0); fmCtx.lineTo(i, 440); fmCtx.stroke();
    fmCtx.beginPath(); fmCtx.moveTo(0, i); fmCtx.lineTo(440, i); fmCtx.stroke();
  }
  const dot = (wx, wz, col, r = 6) => {
    fmCtx.fillStyle = col; fmCtx.beginPath(); fmCtx.arc(220 + wx * 0.58, 220 + wz * 0.58, r, 0, 6.28); fmCtx.fill();
  };
  dot(55, 0, '#c084fc', 7); dot(-55, 0, '#f97316', 7); dot(110, 0, '#4ade80', 7); dot(-110, 0, '#22d3ee', 7);
  dot(0, 55, '#f472b6', 7); dot(0, -55, '#facc15', 7);
  dot(targetRing.position.x, targetRing.position.z, '#38bdf8', 8);
  if (state.waypoint) dot(state.waypoint.x, state.waypoint.z, '#facc15', 7);
  const p = state.activeVehicle ? state.activeVehicle.position : player.position;
  dot(p.x, p.z, '#ffffff', 6);
}

fullMapCanvas.addEventListener('click', (e) => {
  const rect = fullMapCanvas.getBoundingClientRect();
  state.waypoint = new THREE.Vector3((e.clientX - rect.left - 220) / 0.58, 0, (e.clientY - rect.top - 220) / 0.58);
  renderFullMap();
});
document.getElementById('radar-wrap').addEventListener('click', () => {
  state.mapOpen = true; document.exitPointerLock(); document.getElementById('fullmap-modal').style.display = 'flex'; renderFullMap();
});
document.getElementById('gfx-quality').addEventListener('change', (e) => (renderer.shadowMap.enabled = e.target.value === 'high'));
document.getElementById('cam-sens').addEventListener('input', (e) => (state.camSens = Number(e.target.value) * 0.001));
document.getElementById('resume-btn').addEventListener('click', closeAllModals);
document.getElementById('reset-pos-btn').addEventListener('click', () => {
  player.position.set(0, 0, 6); state.activeVehicle = null; player.visible = true; closeAllModals();
});

// === 15. PARTICLES, SHOOTING & CONTROLS ===
const keys = {};
let lastShot = 0, mouseDown = false;
const bullets = [], particles = [];

function spawnParticle(pos, col, size, vel, life = 24) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(size, 6, 6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.78 }));
  s.position.copy(pos); s.userData = { vel, life }; scene.add(s); particles.push(s);
}

function shoot() {
  if (state.dead || state.activeVehicle || state.menuOpen || state.paused || state.mapOpen) return;
  const w = weaponsData[state.weapon];
  if (Date.now() - lastShot < w.rate) return;
  lastShot = Date.now(); state.shake = 0.14;
  if (state.ammo !== Infinity) {
    state.ammo--; if (state.ammo <= 0) { state.weapon = 'pistol'; state.ammo = Infinity; }
    updateHUD();
  }
  playTone(state.weapon === 'sniper' ? 920 : 540, 'square', 0.09, 0.09, 140);
  player.rotation.y = state.camYaw;
  player.userData.rArm.up.rotation.x = Math.PI / 2.2;

  const muzzlePos = player.position.clone().add(new THREE.Vector3(-Math.sin(state.camYaw) * 0.8, 1.5, -Math.cos(state.camYaw) * 0.8));
  spawnParticle(muzzlePos, 0xfef08a, 0.22, new THREE.Vector3(0, 0.02, 0), 4);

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
    state.camYaw = state.activeVehicle.userData.heading;
    state.activeVehicle = null;
    playTone(180, 'sine', 0.15, 0.08);
  } else {
    for (const v of vehicles) {
      if (player.position.distanceTo(v.position) < 4.8) {
        state.activeVehicle = v;
        v.userData.heading = v.rotation.y;
        state.camYaw = v.rotation.y;
        player.visible = false;
        playTone(140, 'sawtooth', 0.35, 0.1, 260);
        break;
      }
    }
  }
}

window.addEventListener('keydown', (e) => {
  if (!state.audioStarted) { state.audioStarted = true; startRadioStation(0); }
  keys[e.code] = true;
  if (e.code === 'Escape') {
    if (state.menuOpen || state.mapOpen || state.paused) closeAllModals();
    else { state.paused = true; document.exitPointerLock(); document.getElementById('pause-modal').style.display = 'flex'; }
  }
  if (e.code === 'KeyP' && !state.dead && !state.menuOpen) openPhoneMenu();
  if (e.code === 'KeyM' && !state.menuOpen && !state.paused) {
    if (state.mapOpen) closeAllModals();
    else { state.mapOpen = true; document.exitPointerLock(); document.getElementById('fullmap-modal').style.display = 'flex'; renderFullMap(); }
  }
  if (e.code === 'KeyC' && !state.dead) {
    state.camMode = (state.camMode + 1) % 4;
    showBanner(['KAMERA: DEKAT', 'KAMERA: JAUH', 'KAMERA: COCKPIT FIRST-PERSON', 'KAMERA: KLASIK ATAS'][state.camMode], '#38bdf8');
  }
  if (e.code === 'KeyH' && state.activeVehicle) playTone(320, 'sawtooth', 0.28, 0.14);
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
    else if (p.distanceTo(gasStationZone.position) < 7 && state.activeVehicle && state.money >= 20000) {
      state.money -= 20000; state.activeVehicle.userData.fuel = 100; updateHUD(); showBanner('TANGKI BENSIN PENUH!', '#facc15');
    } else if (p.distanceTo(safehouseZone.position) < 7) {
      localStorage.setItem('km3d_save', JSON.stringify({ money: state.money, engine: state.engineLevel }));
      state.health = 100; updateHUD(); showBanner('GAME TERSIMPAN & DARAH PULIH!', '#4ade80');
    } else if (p.distanceTo(restoZone.position) < 7 && state.money >= 25000) {
      state.money -= 25000; state.health = 100; updateHUD(); showBanner('MAKAN ENAK! DARAH PENUH', '#22d3ee');
    } else {
      for (const atm of atmLocations) {
        if (p.distanceTo(atm) < 5 && state.atmCooldown <= 0) {
          state.money += 150000; state.atmCooldown = 25; updateHUD(); showBanner('TARIK TUNAI ATM +Rp 150.000', '#4ade80'); break;
        }
      }
    }
  }
  if (e.code === 'KeyQ' && !state.activeVehicle) state.camYaw += 0.35;
  if (e.code === 'KeyE' && !state.activeVehicle) state.camYaw -= 0.35;
  if (e.code === 'KeyR') { state.radioIdx++; startRadioStation(state.radioIdx); }
});
window.addEventListener('keyup', (e) => (keys[e.code] = false));
window.addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) state.camYaw -= e.movementX * state.camSens; });
canvas.addEventListener('mousedown', (e) => {
  if (!state.audioStarted) { state.audioStarted = true; startRadioStation(0); }
  if (state.menuOpen || state.mapOpen || state.paused) return;
  if (document.pointerLockElement !== canvas) { canvas.requestPointerLock(); return; }
  if (e.button === 0) { mouseDown = true; shoot(); }
});
window.addEventListener('mouseup', () => (mouseDown = false));

document.getElementById('respawn-btn').addEventListener('click', () => {
  state.money = Math.max(0, state.money - 100000); state.health = 100; state.armor = 100; state.wanted = 0; state.dead = false;
  player.position.set(0, 0, 6); player.visible = true; state.activeVehicle = null;
  document.getElementById('wasted-screen').style.display = 'none'; updateHUD();
});

// === 16. SLIDING COLLISION & RADAR ===
function resolveCollision(desired, radius) {
  const res = desired.clone();
  res.x = Math.max(-350, Math.min(350, res.x));
  res.z = Math.max(-350, Math.min(350, res.z));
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
  const s = 0.4, cx = 75, cy = 75;
  radarCtx.strokeStyle = '#38bdf8'; radarCtx.lineWidth = 2; radarCtx.setLineDash([4, 4]);
  radarCtx.beginPath(); radarCtx.moveTo(cx, cy); radarCtx.lineTo(cx + (navTarget.x - pos.x) * s, cy + (navTarget.z - pos.z) * s); radarCtx.stroke();
  radarCtx.setLineDash([]);

  const mark = (wx, wz, col, r = 4) => { radarCtx.fillStyle = col; radarCtx.beginPath(); radarCtx.arc(cx + (wx - pos.x) * s, cy + (wz - pos.z) * s, r, 0, 6.28); radarCtx.fill(); };
  mark(55, 0, '#c084fc'); mark(-55, 0, '#f97316'); mark(110, 0, '#4ade80'); mark(-110, 0, '#22d3ee');
  mark(0, 55, '#f472b6'); mark(0, -55, '#facc15');
  mark(targetRing.position.x, targetRing.position.z, '#38bdf8', 5);
  if (state.waypoint) mark(state.waypoint.x, state.waypoint.z, '#facc15', 5);
  if (state.wanted > 0) mark(policeCar.position.x, policeCar.position.z, Date.now() % 350 < 175 ? '#ef4444' : '#3b82f6', 4.5);
  mark(pos.x, pos.z, '#ffffff', 4);
}

startMission();
setInterval(() => {
  if (state.dead || state.paused || state.menuOpen || state.mapOpen) return;
  if (state.atmCooldown > 0) state.atmCooldown--;
  if (state.wanted > 0 && state.wantedCooldown > 0) {
    state.wantedCooldown--;
    if (state.wantedCooldown === 0) {
      state.wanted = Math.max(0, state.wanted - 1); updateHUD();
      if (state.wanted === 0) showBanner('BERHASIL LOLOS DARI POLISI!', '#4ade80');
    }
  }
  missionTimer--;
  const el = document.getElementById('m-timer');
  if (el) el.textContent = Math.max(0, missionTimer);
  if (missionTimer <= 0) startMission();
}, 1000);

// === 17. MAIN ANIMATION LOOP ===
function animate() {
  requestAnimationFrame(animate);
  if (state.dead || state.paused || state.menuOpen || state.mapOpen) return;
  if (mouseDown && state.weapon === 'smg') shoot();

  updateEngineSound(state.activeVehicle);

  // Day/Night & Clouds
  state.gameTime = (state.gameTime + 0.001) % 24;
  const hrs = Math.floor(state.gameTime), mins = Math.floor((state.gameTime % 1) * 60);
  document.getElementById('clock').textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const night = hrs >= 19 || hrs <= 5;
  skyMat.uniforms.topColor.value.setHex(night ? 0x0f172a : 0x0369a1);
  skyMat.uniforms.bottomColor.value.setHex(night ? 0x1e293b : 0xfb923c);
  scene.fog.color.setHex(night ? 0x111827 : 0x334155);
  sunLight.intensity = night ? 0.55 : 1.75;
  cityFollowLight.intensity = night ? 1.7 : 0.4;
  celestialOrb.material.color.setHex(night ? 0xe2e8f0 : 0xfef08a);
  streetBulbs.forEach(b => b.color.setHex(night ? 0xfef08a : 0x64748b));

  clouds.forEach(c => { c.position.x += 0.035; if (c.position.x > 320) c.position.x = -320; });
  const wind = Math.sin(Date.now() * 0.002) * 0.05;
  palmLeaves.forEach(c => (c.rotation.z = wind));

  // Fountain Water Particles
  if (Math.random() < 0.45) {
    spawnParticle(new THREE.Vector3(-22, 2.7, 22), 0x7dd3fc, 0.14, new THREE.Vector3((Math.random() - 0.5) * 0.12, 0.12, (Math.random() - 0.5) * 0.12), 22);
  }

  targetRing.rotation.z += 0.04;
  const speedo = document.getElementById('speedo-box');
  const activePos = state.activeVehicle ? state.activeVehicle.position : player.position;

  // Traffic AI
  trafficCars.forEach(tc => {
    if (state.activeVehicle === tc) return;
    const nextT = tc.position.clone();
    nextT.x -= Math.sin(tc.userData.heading) * tc.userData.aiSpeed;
    nextT.z -= Math.cos(tc.userData.heading) * tc.userData.aiSpeed;
    const resT = resolveCollision(nextT, 1.8);
    if (resT.distanceTo(nextT) > 0.05 || Math.abs(resT.x) > 260 || Math.abs(resT.z) > 260) {
      tc.userData.heading += Math.PI / 2;
      tc.rotation.y = tc.userData.heading;
    } else {
      tc.position.copy(resT);
      tc.userData.wheels.forEach(w => (w.rotation.x -= 0.18));
    }
  });

  if (state.activeVehicle) {
    const v = state.activeVehicle, ud = v.userData;
    speedo.style.display = 'block';
    const hasFuel = ud.fuel > 0;
    const nitroOn = state.hasNitro && keys['ShiftLeft'] && hasFuel;
    const boost = hasFuel ? (state.engineLevel - 1) * 0.2 + (nitroOn ? 0.45 : 0) : 0;
    const maxSpd = hasFuel ? (ud.type === 'bike' ? 1.25 : 1.12) + boost : 0.25;

    if (keys['KeyW']) { ud.speed = Math.min(ud.speed + 0.036, maxSpd); ud.fuel = Math.max(0, ud.fuel - 0.015); }
    else if (keys['KeyS']) ud.speed = Math.max(ud.speed - 0.036, -0.45);
    else ud.speed *= 0.96;

    if (nitroOn && ud.speed > 0.5) {
      spawnParticle(v.position.clone().add(new THREE.Vector3(Math.sin(ud.heading) * 2.4, 0.45, Math.cos(ud.heading) * 2.4)), 0x38bdf8, 0.22, new THREE.Vector3(0, 0.03, 0), 8);
    }
    if (ud.tailBar) ud.tailBar.material.color.setHex(keys['KeyS'] || keys['Space'] ? 0xff0000 : 0x7f1d1d);
    if (ud.hp < 45 && Math.random() < 0.35) spawnParticle(v.position.clone().add(new THREE.Vector3(0, 1.1, -1.5)), 0x1e293b, 0.28, new THREE.Vector3(0, 0.12, 0), 28);

    const drifting = keys['Space'] && ud.type !== 'heli' && Math.abs(ud.speed) > 0.4;
    let steer = 0;
    if (Math.abs(ud.speed) > 0.02 || ud.type === 'heli') {
      const dir = ud.speed >= 0 ? 1 : -1;
      if (keys['KeyA']) { ud.heading += (drifting ? 0.06 : 0.038) * dir; steer = 1; }
      if (keys['KeyD']) { ud.heading -= (drifting ? 0.06 : 0.038) * dir; steer = -1; }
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
    ud.bodyRoll.rotation.z = -steer * (ud.type === 'bike' ? 0.34 : 0.08);
    ud.wheels.forEach(w => (w.rotation.x -= ud.speed * 0.85));

    if (drifting && steer !== 0) {
      spawnParticle(v.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xe2e8f0, 0.24, new THREE.Vector3((Math.random() - 0.5) * 0.08, 0.06, (Math.random() - 0.5) * 0.08));
      if (Math.random() < 0.25) playTone(165, 'sawtooth', 0.09, 0.03);
      state.driftScore += 15;
    } else if (state.driftScore > 200) {
      const bonus = Math.floor(state.driftScore * 50); state.money += bonus; updateHUD();
      showBanner(`DRIFT COMBO +Rp ${bonus.toLocaleString('id-ID')}`, '#38bdf8'); state.driftScore = 0;
    } else state.driftScore = 0;

    if (ud.type === 'heli') {
      ud.rotor.rotation.y += 0.52;
      if (ud.tailRotor) ud.tailRotor.rotation.x += 0.65;
      ud.bodyRoll.rotation.x = -ud.speed * 0.16;
      if (keys['Space']) v.position.y = Math.min(55, v.position.y + 0.35);
      else if (keys['ControlLeft']) v.position.y = Math.max(0, v.position.y - 0.35);
    }

    const next = v.position.clone();
    next.x -= Math.sin(ud.heading) * ud.speed;
    next.z -= Math.cos(ud.heading) * ud.speed;
    const resolved = v.position.y > 9 ? next : resolveCollision(next, 1.8);
    if (resolved.distanceTo(next) > 0.08 && Math.abs(ud.speed) > 0.4) {
      state.shake = 0.22; ud.hp = Math.max(10, ud.hp - 12); ud.speed *= 0.6; playTone(95, 'sawtooth', 0.22, 0.14);
    }
    if (ud.type !== 'heli' || v.position.y <= 9) resolved.y = getGroundHeight(resolved.x, resolved.z);
    v.position.copy(resolved); player.position.copy(v.position);
    speedo.textContent = `${Math.round(Math.abs(ud.speed) * 145)} KM/H | FUEL ${Math.round(ud.fuel)}%`;
  } else {
    speedo.style.display = 'none';
    const move = new THREE.Vector3();
    if (keys['KeyW']) move.z -= 1; if (keys['KeyS']) move.z += 1;
    if (keys['KeyA']) move.x -= 1; if (keys['KeyD']) move.x += 1;

    if (move.length() > 0) {
      const sprint = keys['ShiftLeft'] && state.stamina > 2;
      state.stamina = sprint ? Math.max(0, state.stamina - 0.35) : Math.min(100, state.stamina + 0.2);

      move.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), state.camYaw);
      const nextP = resolveCollision(player.position.clone().addScaledVector(move, sprint ? 0.38 : 0.22), 0.65);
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

      state.footstepTick++;
      if (state.footstepTick % (sprint ? 11 : 17) === 0 && state.grounded) {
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
      player.position.y += state.vy; state.vy -= 0.014;
      if (player.position.y <= groundH) { player.position.y = groundH; state.grounded = true; state.vy = 0; }
    } else player.position.y = groundH;
    updateHUD();
  }

  npcs.forEach(n => {
    if (!n.userData.alive) {
      if (n.userData.knockVel.length() > 0.01) { n.position.add(n.userData.knockVel); n.userData.knockVel.multiplyScalar(0.85); }
      return;
    }
    n.position.x += Math.sin(n.userData.angle) * 0.06;
    n.position.z += Math.cos(n.userData.angle) * 0.06;
    n.rotation.y = n.userData.angle;
    n.userData.step += 0.16;
    const nSw = Math.sin(n.userData.step);
    n.userData.lLeg.up.rotation.x = nSw * 0.48; n.userData.lLeg.lo.rotation.x = Math.max(0, -nSw) * 0.65;
    n.userData.rLeg.up.rotation.x = -nSw * 0.48; n.userData.rLeg.lo.rotation.x = Math.max(0, nSw) * 0.65;
    n.userData.lArm.up.rotation.x = -nSw * 0.35; n.userData.rArm.up.rotation.x = nSw * 0.35;
    if (Math.random() < 0.01) n.userData.angle += (Math.random() - 0.5) * 2;

    if (state.activeVehicle && Math.abs(state.activeVehicle.userData.speed) > 0.25 && state.activeVehicle.position.distanceTo(n.position) < 2.5) {
      n.userData.alive = false; n.rotation.x = Math.PI / 2;
      n.userData.knockVel.set(-Math.sin(state.activeVehicle.userData.heading) * 0.45, 0, -Math.cos(state.activeVehicle.userData.heading) * 0.45);
      state.wanted = Math.min(5, state.wanted + 1); state.wantedCooldown = 14;
      ambulanceTarget = n; spawnLoot(n.position); updateHUD();
    }
  });

  if (ambulanceTarget && !ambulanceTarget.userData.alive) {
    const toInjured = ambulanceTarget.position.clone().sub(ambulance.position);
    if (toInjured.length() > 4) {
      toInjured.normalize(); ambulance.position.addScaledVector(toInjured, 0.35); ambulance.rotation.y = Math.atan2(-toInjured.x, -toInjured.z);
    } else { ambulanceTarget.userData.alive = true; ambulanceTarget.rotation.x = 0; ambulanceTarget = null; }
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
    npcs.forEach(n => {
      if (n.userData.alive && b.position.distanceTo(n.position.clone().add(new THREE.Vector3(0, 1.3, 0))) < 1.3) {
        n.userData.alive = false; n.rotation.x = 1.57;
        state.wanted = Math.min(5, state.wanted + 1); state.wantedCooldown = 14;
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
  else if (activePos.distanceTo(gasStationZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'ISI BENSIN [B]'; }
  else if (activePos.distanceTo(safehouseZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'SIMPAN GAME [B]'; }
  else if (activePos.distanceTo(restoZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'MAKAN (+HP) [B]'; }
  else if (atmLocations.some(a => activePos.distanceTo(a) < 5)) { btn.style.display = 'block'; btn.textContent = 'TARIK ATM [B]'; }
  else btn.style.display = 'none';

  if (state.wanted > 0) {
    if (policeCar.userData.sirens) {
      const flash = Date.now() % 300 < 150;
      policeCar.userData.sirens[0].visible = flash; policeCar.userData.sirens[1].visible = !flash;
    }
    if (Date.now() % 600 < 20) playTone(Date.now() % 1200 < 600 ? 640 : 480, 'sine', 0.25, 0.04);
    const toP = activePos.clone().sub(policeCar.position);
    if (toP.length() > 6.5) {
      toP.normalize();
      policeCar.position.copy(resolveCollision(policeCar.position.clone().addScaledVector(toP, 0.36 + state.wanted * 0.05), 1.8));
      policeCar.rotation.y = Math.atan2(-toP.x, -toP.z);
    } else if (Math.random() < 0.025 * state.wanted) {
      state.health -= 4; state.wantedCooldown = 14; updateHUD();
      if (state.health <= 0) { state.dead = true; document.getElementById('wasted-screen').style.display = 'flex'; }
    }
  }

  const navTarget = state.waypoint || targetRing.position;
  navArrow.position.set(activePos.x, activePos.y + 3.1, activePos.z);
  navArrow.lookAt(navTarget.x, navArrow.position.y, navTarget.z);
  if (state.waypoint && activePos.distanceTo(state.waypoint) < 5) state.waypoint = null;

  const curM = missions[missionIdx % missions.length];
  if (activePos.distanceTo(targetRing.position) < 4.5 && (curM.type !== 'gang' || gangEnemies.every(g => !g.userData.alive))) {
    state.money += curM.reward;
    if (curM.type === 'escape') state.wanted = 0;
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
