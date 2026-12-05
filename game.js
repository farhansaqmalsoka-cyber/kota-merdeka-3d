// === AUDIO ENGINE (RPM ENGINE, SIREN, THUNDER & WEAPONS) ===
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTone(freq, type, duration, vol = 0.08) {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// === RENDERER & SCENE ===
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.32;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1e293b, 0.002);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 850);

// === SKY DOME, SUN, MOON & CLOUDS ===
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
scene.add(new THREE.Mesh(new THREE.SphereGeometry(620, 32, 16), skyMat));

const celestialOrb = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 20), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
celestialOrb.position.set(180, 220, -260);
scene.add(celestialOrb);

// === LIGHTING ===
const hemiLight = new THREE.HemisphereLight(0xfef3c7, 0x334155, 1.1);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffedd5, 1.8);
sunLight.position.set(140, 180, 100);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
const d = 160;
Object.assign(sunLight.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 10, far: 450 });
scene.add(sunLight);

const cityFollowLight = new THREE.PointLight(0x93c5fd, 1.6, 135);
scene.add(cityFollowLight);

// === ASPHALT, SIDEWALK & REFLECTIVE PUDDLES ===
function createAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181b22';
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 22000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }
  ctx.fillStyle = '#64748b';
  ctx.fillRect(150, 150, 724, 724);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 8;
  ctx.strokeRect(150, 150, 724, 724);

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
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(770, 770),
  new THREE.MeshStandardMaterial({ map: createAsphaltTexture(), roughness: 0.85 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Genangan Air Reflektif
const puddles = [];
const puddleMat = new THREE.MeshPhysicalMaterial({
  color: 0x0f172a,
  metalness: 0.9,
  roughness: 0.06,
  transparent: true,
  opacity: 0.55
});
for (let i = 0; i < 24; i++) {
  const pud = new THREE.Mesh(new THREE.CircleGeometry(2.2 + Math.random() * 2.5, 20), puddleMat);
  pud.rotation.x = -Math.PI / 2;
  pud.position.set((Math.random() - 0.5) * 420, 0.02, (Math.random() - 0.5) * 420);
  scene.add(pud);
  puddles.push(pud);
}

// === FLYOVER / JEMBATAN LAYANG ===
const flyoverGroup = new THREE.Group();
const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
const deckFlat = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 90), deckMat);
deckFlat.position.set(27.5, 7.5, 0);
deckFlat.castShadow = deckFlat.receiveShadow = true;

const rampNorth = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 42), deckMat);
rampNorth.position.set(27.5, 3.75, -65);
rampNorth.rotation.x = 0.18;

const rampSouth = new THREE.Mesh(new THREE.BoxGeometry(14, 0.8, 42), deckMat);
rampSouth.position.set(27.5, 3.75, 65);
rampSouth.rotation.x = -0.18;

flyoverGroup.add(deckFlat, rampNorth, rampSouth);
[-35, 0, 35].forEach(pz => {
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 7.5, 12), deckMat);
  pillar.position.set(27.5, 3.75, pz);
  flyoverGroup.add(pillar);
});
scene.add(flyoverGroup);

function getGroundHeight(x, z) {
  if (Math.abs(x - 27.5) < 6.8) {
    if (Math.abs(z) <= 45) return 7.9;
    if (z < -45 && z >= -85) return Math.max(0, 7.9 * (1 - (-45 - z) / 40));
    if (z > 45 && z <= 85) return Math.max(0, 7.9 * (1 - (z - 45) / 40));
  }
  return 0;
}

// === BUILDINGS, TRAFFIC LIGHTS, SWAYING PALMS & PROPS ===
const colliders = [];
const propsList = [];
const atmLocations = [];
const trafficLights = [];
const palmLeaves = [];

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
  const crown = new THREE.Group();
  crown.position.y = 6.4;
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, side: THREE.DoubleSide });
  for (let a = 0; a < 7; a++) {
    const ang = (a / 7) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.1, 5), leafMat);
    leaf.position.set(Math.cos(ang) * 1.2, 0, Math.sin(ang) * 1.2);
    leaf.rotation.z = Math.cos(ang) * 1.1;
    leaf.rotation.x = Math.sin(ang) * 1.1;
    crown.add(leaf);
  }
  g.add(trunk, crown); g.position.set(x, 0, z); scene.add(g);
  palmLeaves.push(crown);
}

function createTrafficLight(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  pole.position.y = 2.6;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 0.35), new THREE.MeshStandardMaterial({ color: 0x090d16 }));
  box.position.y = 4.7;
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  red.position.set(0, 5.0, 0.18);
  const green = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  green.position.set(0, 4.4, 0.18);
  g.add(pole, box, red, green);
  g.position.set(x, 0, z);
  scene.add(g);
  trafficLights.push({ red, green, pos: new THREE.Vector3(x, 0, z) });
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
  mesh.castShadow = true;
  mesh.userData = { type, broken: false };
  scene.add(mesh);
  if (type !== 'atm') propsList.push(mesh);
}

for (let gx = -5; gx <= 5; gx++) {
  for (let gz = -5; gz <= 5; gz++) {
    const cx = gx * 55, cz = gz * 55;
    createPalm(cx - 18, cz + 18);
    createStreetProp('hydrant', cx + 17.5, cz + 17.5);
    createStreetProp('bin', cx - 17.5, cz - 17.5);
    if ((gx + gz) % 2 === 0) createTrafficLight(cx + 20, cz - 20);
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
    colliders.push({ x: cx, z: cz, hw: w / 2 + 0.8, hd: d / 2 + 0.8 });
  }
}

// === INTERACTIVE ZONES ===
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

// === REALISTIC GTA SAN ANDREAS STYLE HUMAN CHARACTER & NPC BUILDER ===
function createHumanCharacter(shirtColor, pantsColor = 0x1e293b, options = {}) {
  const { isPlayer = false, isFemale = false, skinHex = 0xd99b66, hairHex = 0x14110f } = options;
  const char = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.48, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.68 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });

  // Contact shadow melingkar di bawah kaki
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  char.add(contactShadow);

  const bodyPivot = new THREE.Group();
  char.add(bodyPivot);

  // 1. Pinggul / Pelvis Anatomis
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.22, 16), pantsMat);
  pelvis.position.y = 0.96;
  pelvis.scale.set(1.18, 1, 0.78);
  pelvis.castShadow = true;

  // 2. Perut & Dada Bidang Berotot (Torso Proporsional)
  const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.185, 0.36, 16), shirtMat);
  abdomen.position.y = 1.22;
  abdomen.scale.set(isFemale ? 1.05 : 1.16, 1, 0.74);
  abdomen.castShadow = true;

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(isFemale ? 0.24 : 0.28, 0.22, 0.38, 16), shirtMat);
  chest.position.y = 1.56;
  chest.scale.set(isFemale ? 1.12 : 1.24, 1, 0.78);
  chest.castShadow = true;

  // Kerah Baju & Leher
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 10, 18), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.75;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.095, 0.16, 14), skinMat);
  neck.position.y = 1.82;
  neck.castShadow = true;

  // 3. Kepala Oval Manusia + Wajah Lengkap (Mata, Alis, Hidung, Mulut, Telinga)
  const headGroup = new THREE.Group();
  headGroup.position.y = 2.04;

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.185, 24, 24), skinMat);
  cranium.scale.set(0.88, 1.12, 0.96);
  cranium.castShadow = true;

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.09, 0.13, 16), skinMat);
  jaw.position.set(0, -0.1, -0.02);
  jaw.scale.set(0.92, 1, 0.95);

  // Hidung
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.075, 8), skinMat);
  nose.position.set(0, -0.01, -0.18);
  nose.rotation.x = -0.35;

  // Mata Putih & Pupil Hitam + Alis
  const eyeWhiteGeo = new THREE.SphereGeometry(0.024, 10, 10);
  const eyePupilGeo = new THREE.SphereGeometry(0.013, 8, 8);
  const browGeo = new THREE.BoxGeometry(0.055, 0.014, 0.018);
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });

  [-0.062, 0.062].forEach(ex => {
    const ew = new THREE.Mesh(eyeWhiteGeo, whiteMat);
    ew.position.set(ex, 0.025, -0.158);
    const ep = new THREE.Mesh(eyePupilGeo, darkMat);
    ep.position.set(ex, 0.025, -0.175);
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(ex, 0.058, -0.165);
    headGroup.add(ew, ep, brow);
  });

  // Mulut
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.012, 0.015),
    new THREE.MeshBasicMaterial({ color: 0x7f1d1d })
  );
  mouth.position.set(0, -0.085, -0.16);

  // Telinga Kiri & Kanan
  [-0.165, 0.165].forEach(earX => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), skinMat);
    ear.scale.set(0.5, 1.1, 0.8);
    ear.position.set(earX, 0.0, 0.01);
    headGroup.add(ear);
  });

  // Gaya Rambut Realistis (Fade / Bervolume / Panjang untuk NPC Wanita)
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.196, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairTop.position.set(0, 0.02, 0.015);
  hairTop.rotation.x = 0.25;
  hairTop.scale.set(0.92, 1.08, 1.0);
  headGroup.add(hairTop);

  if (isFemale) {
    const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.34, 14), hairMat);
    backHair.position.set(0, -0.08, 0.11);
    headGroup.add(backHair);
  } else {
    const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.18, 14), hairMat);
    hairBack.position.set(0, -0.02, 0.07);
    headGroup.add(hairBack);
  }

  if (isPlayer) {
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.052, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x020617, metalness: 0.9, roughness: 0.1 })
    );
    shades.position.set(0, 0.028, -0.175);
    headGroup.add(shades);
  }

  headGroup.add(cranium, jaw, nose, mouth);

  // 4. Lengan Manusia Bersendi Bahu, Siku Bulat & Telapak Tangan
  function buildArm(sideSign) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sideSign * (isFemale ? 0.28 : 0.33), 1.68, 0);

    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 12), shirtMat);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.066, 0.34, 12), shirtMat);
    upperArm.position.y = -0.17;
    upperArm.castShadow = true;

    const elbowPivot = new THREE.Group();
    elbowPivot.position.y = -0.34;
    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 10), skinMat);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.32, 12), skinMat);
    forearm.position.y = -0.16;
    forearm.castShadow = true;

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.095, 0.085), skinMat);
    hand.position.y = -0.34;

    elbowPivot.add(elbowBall, forearm, hand);
    shoulderPivot.add(shoulderBall, upperArm, elbowPivot);
    return { up: shoulderPivot, lo: elbowPivot, hand };
  }

  const lArm = buildArm(-1);
  const rArm = buildArm(1);

  const gun = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.11, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.85, roughness: 0.2 })
  );
  gun.position.set(0, -0.36, -0.12);
  rArm.lo.add(gun);

  // 5. Kaki Manusia Bersendi Paha, Lutut Bulat & Sepatu Sneakers
  function buildLeg(sideSign) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(sideSign * 0.125, 0.88, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.085, 0.42, 14), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.42;
    const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 12), pantsMat);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.064, 0.4, 14), pantsMat);
    calf.position.y = -0.2;
    calf.castShadow = true;

    // Sepatu Sneakers + Sol Putih
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.42, -0.04);
    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.085, 0.26), shoeMat);
    shoeUpper.position.y = 0.02;
    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.032, 0.27), soleMat);
    shoeSole.position.y = -0.025;
    shoeGroup.add(shoeUpper, shoeSole);

    kneePivot.add(kneeBall, calf, shoeGroup);
    hipPivot.add(thigh, kneePivot);
    return { up: hipPivot, lo: kneePivot };
  }

  const lLeg = buildLeg(-1);
  const rLeg = buildLeg(1);

  bodyPivot.add(pelvis, abdomen, chest, collar, neck, headGroup, lArm.up, rArm.up, lLeg.up, rLeg.up);
  char.userData = { bodyPivot, head: headGroup, shirtMat, pantsMat, lArm, rArm, lLeg, rLeg, gun, contactShadow };
  return char;
}

const player = createHumanCharacter(0x0284c7, 0x0f172a, { isPlayer: true, skinHex: 0xd99b66, hairHex: 0x0f0d0c });
player.position.set(0, 0, 6);
scene.add(player);

const navArrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 4), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
navArrow.rotation.x = Math.PI / 2;
scene.add(navArrow);

// === VEHICLES (WITH FUEL, ENGINE DAMAGE, SIRENS & COCKPIT VIEW) ===
const vehicles = [];
function createVehicle(type, color, x, z) {
  const v = new THREE.Group();
  const bodyRoll = new THREE.Group(); v.add(bodyRoll);
  const paintMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.72, roughness: 0.16, clearcoat: 1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, transparent: true, opacity: 0.45, roughness: 0.05 });
  const wheels = [];
  let rotor = null, headSpot = null, tailBar = null, sirens = null;

  if (type === 'car' || type === 'police' || type === 'ambulance') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.58, 4.75), paintMat); base.position.y = 0.62; base.castShadow = true;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 1.5), paintMat); hood.position.set(0, 0.92, -1.45); hood.rotation.x = 0.08;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.62, 2.2), glassMat); cabin.position.set(0, 1.2, 0.05);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 2.0), paintMat); roof.position.set(0, 1.52, 0.05);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.1), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    hlL.position.set(-0.74, 0.76, -2.38);
    const hlR = hlL.clone(); hlR.position.x = 0.74;

    tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.14, 0.08), new THREE.MeshBasicMaterial({ color: 0x991b1b }));
    tailBar.position.set(0, 0.82, 2.38);

    bodyRoll.add(base, hood, cabin, roof, hlL, hlR, tailBar);

    headSpot = new THREE.SpotLight(0xfffbeb, 2.8, 60, Math.PI / 4.5, 0.4);
    headSpot.position.set(0, 1.0, -2.3);
    headSpot.target.position.set(0, 0, -16);
    v.add(headSpot, headSpot.target);

    const wGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 18); wGeo.rotateZ(Math.PI / 2);
    [[-1.15, 0.44, -1.45], [1.15, 0.44, -1.45], [-1.15, 0.44, 1.45], [1.15, 0.44, 1.45]].forEach(p => {
      const w = new THREE.Mesh(wGeo, darkMat); w.position.set(...p); v.add(w); wheels.push(w);
    });

    if (type === 'police' || type === 'ambulance') {
      const sR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
      sR.position.set(-0.38, 1.62, 0.05);
      const sB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: type === 'ambulance' ? 0xffffff : 0x0088ff }));
      sB.position.set(0.38, 1.62, 0.05);
      bodyRoll.add(sR, sB);
      sirens = [sR, sB];
    }
  } else if (type === 'bike') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.55, 2.1), paintMat); frame.position.y = 0.65; frame.castShadow = true;
    bodyRoll.add(frame);
    const wGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.22, 16); wGeo.rotateZ(Math.PI / 2);
    [[0, 0.42, -0.85], [0, 0.42, 0.85]].forEach(p => {
      const w = new THREE.Mesh(wGeo, darkMat); w.position.set(...p); v.add(w); wheels.push(w);
    });
  } else if (type === 'heli') {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 14), paintMat); pod.scale.set(0.95, 0.9, 1.6); pod.position.y = 1.4; pod.castShadow = true;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 3.6, 10), paintMat); tail.rotation.x = Math.PI / 2; tail.position.set(0, 1.5, 2.6);
    rotor = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 0.32), darkMat); rotor.position.set(0, 2.65, 0);
    bodyRoll.add(pod, tail, rotor);
  }

  v.position.set(x, 0, z);
  v.userData = { type, wheels, bodyRoll, paintMat, rotor, headSpot, tailBar, sirens, speed: 0, heading: 0, drift: 0, fuel: 100, hp: 100 };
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

// === BIRDS & STREET CATS ===
const birds = [];
for (let i = 0; i < 10; i++) {
  const b = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 4), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  b.rotation.x = Math.PI / 2;
  b.position.set((Math.random() - 0.5) * 240, 26 + Math.random() * 14, (Math.random() - 0.5) * 240);
  b.userData = { angle: Math.random() * 6.28 };
  scene.add(b);
  birds.push(b);
}

const cats = [];
for (let i = 0; i < 8; i++) {
  const cat = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.55), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xf97316 : 0x1e293b }));
  cat.position.set((Math.random() - 0.5) * 220, 0.14, (Math.random() - 0.5) * 220);
  cat.userData = { angle: Math.random() * 6.28 };
  scene.add(cat);
  cats.push(cat);
}

// === DIVERSE REALISTIC HUMAN NPCS ===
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
  scene.add(n);
  npcs.push(n);
}

const gangEnemies = [];
const lootDrops = [];
function spawnLoot(pos) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.55), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
  m.position.set(pos.x, 0.35, pos.z);
  scene.add(m);
  lootDrops.push(m);
}

// === WEATHER (RAIN + LIGHTNING) ===
const rainCount = 450;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(rainCount * 3);
for (let i = 0; i < rainCount * 3; i += 3) {
  rainPos[i] = (Math.random() - 0.5) * 120;
  rainPos[i + 1] = Math.random() * 45;
  rainPos[i + 2] = (Math.random() - 0.5) * 120;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainSystem = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.22, transparent: true, opacity: 0.65 }));
rainSystem.visible = false;
scene.add(rainSystem);

// === GTA CENTER BANNER ===
const bannerEl = document.createElement('div');
bannerEl.style.cssText = `
  position: fixed; top: 22%; left: 50%; transform: translate(-50%, -50%);
  font-size: 1.85rem; font-weight: 900; color: #facc15; text-shadow: 0 4px 16px rgba(0,0,0,0.9);
  letter-spacing: 2px; pointer-events: none; z-index: 30; opacity: 0; transition: opacity 0.35s;
`;
document.body.appendChild(bannerEl);
let bannerTimeout;
function showBanner(msg, color = '#facc15') {
  bannerEl.textContent = msg;
  bannerEl.style.color = color;
  bannerEl.style.opacity = '1';
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => (bannerEl.style.opacity = '0'), 2400);
}

// === MISSIONS ===
const missions = [
  { title: 'MISI 1: KURIR KILAT', desc: 'Antar paket ke titik biru sebelum waktu habis!', reward: 300000, time: 55, type: 'delivery' },
  { title: 'MISI 2: BASMI GENG MERAH', desc: 'Kalahkan geng merah di zona biru & ambil uang jatuh!', reward: 500000, time: 75, type: 'gang' },
  { title: 'MISI 3: LOLOS KEJARAN POLISI', desc: 'Kabur dengan bintang ★3 ke titik aman biru!', reward: 650000, time: 65, type: 'escape' }
];
let missionIdx = 0, missionTimer = 55;

const targetRing = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.24, 16, 36), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
targetRing.rotation.x = Math.PI / 2;
scene.add(targetRing);

function startMission() {
  const m = missions[missionIdx % missions.length];
  missionTimer = m.time;
  const tx = (Math.floor(Math.random() * 7) - 3) * 55 || 55;
  const tz = (Math.floor(Math.random() * 7) - 3) * 55 || 55;
  targetRing.position.set(tx, 0.3, tz);

  gangEnemies.forEach(g => scene.remove(g));
  gangEnemies.length = 0;
  if (m.type === 'gang') {
    for (let i = 0; i < 4; i++) {
      const e = createHumanCharacter(0xdc2626, 0x090d16, { skinHex: 0x8d5524 });
      e.position.set(tx + (Math.random() - 0.5) * 14, 0, tz + (Math.random() - 0.5) * 14);
      e.userData = { ...e.userData, hp: 2, alive: true };
      scene.add(e); gangEnemies.push(e);
    }
  } else if (m.type === 'escape') {
    state.wanted = 3;
    updateHUD();
  }
  document.getElementById('mission-text').innerHTML = `<b>${m.title} (+Rp ${m.reward.toLocaleString('id-ID')})</b><br>${m.desc}<br><span style="color:#facc15">Waktu: <b id="m-timer">${missionTimer}</b> dtk</span>`;
}

// === STATE ===
let state = {
  money: 1000000, health: 100, armor: 100, stamina: 100, wanted: 0,
  activeVehicle: null, vy: 0, grounded: true,
  engineLevel: 1, hasNitro: false, weapon: 'pistol', ammo: Infinity,
  waypoint: null, paused: false, mapOpen: false, menuOpen: false,
  camYaw: 0, camMode: 0, camSens: 0.003, shake: 0,
  isRaining: false, driftScore: 0, wantedCooldown: 0, atmCooldown: 0,
  walkCycle: 0, idleCycle: 0, gameTime: 16.5, dead: false, radioIdx: 0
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

// === SMARTPHONE (TOMBOL P) & ZONE OVERLAYS ===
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
  state.menuOpen = true;
  document.exitPointerLock();
  shopOverlay.style.display = 'flex';
  shopOverlay.innerHTML = `<div class="modal-card" style="border-color:#38bdf8; width:310px; border-radius:26px;">
    <h2 style="color:#38bdf8">📱 iFRUIT PHONE</h2>
    <p style="font-size:0.82rem; color:#94a3b8">Saldo: Rp ${state.money.toLocaleString('id-ID')}</p>
    <button class="primary-btn" onclick="callMechanic()">🚗 Panggil Mekanik Antar Mobil (Rp 25.000)</button>
    <button class="primary-btn" onclick="toggleWeather()">⛈️ Ubah Cuaca (Cerah / Hujan)</button>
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
window.toggleWeather = () => {
  state.isRaining = !state.isRaining;
  rainSystem.visible = state.isRaining;
  closeAllModals();
  showBanner(state.isRaining ? 'CUACA: HUJAN DERAS (ASPAL LICIN)' : 'CUACA: CERAH BERAWAN', '#38bdf8');
};
window.clearWantedPhone = () => {
  if (state.money >= 100000 && state.wanted > 0) {
    state.money -= 100000; state.wanted = 0; updateHUD(); closeAllModals();
    showBanner('WANTED DIHAPUS!', '#4ade80');
  }
};

function openZoneMenu(type) {
  state.menuOpen = true;
  document.exitPointerLock();
  shopOverlay.style.display = 'flex';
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
    state.money -= 40000;
    player.userData.shirtMat.color.setHex(shirtHex);
    player.userData.pantsMat.color.setHex(pantsHex);
    updateHUD(); closeAllModals(); showBanner('OUTFIT BARU DIPAKAI!', '#f472b6');
  }
};
window.buyGun = (w, cost, ammo) => {
  if (state.money < cost) return;
  state.money -= cost;
  if (w === 'armor') { state.health = 100; state.armor = 100; }
  else { state.weapon = w; state.ammo = ammo; }
  updateHUD(); openZoneMenu('gun');
};
window.closeAllModals = closeAllModals;

// === FULL MAP ===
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
  state.mapOpen = true; document.exitPointerLock();
  document.getElementById('fullmap-modal').style.display = 'flex';
  renderFullMap();
});
document.getElementById('gfx-quality').addEventListener('change', (e) => (renderer.shadowMap.enabled = e.target.value === 'high'));
document.getElementById('cam-sens').addEventListener('input', (e) => (state.camSens = Number(e.target.value) * 0.001));
document.getElementById('resume-btn').addEventListener('click', closeAllModals);
document.getElementById('reset-pos-btn').addEventListener('click', () => {
  player.position.set(0, 0, 6); state.activeVehicle = null; player.visible = true; closeAllModals();
});

// === PARTICLES, SKID MARKS, MUZZLE FLASH & SHOOTING ===
const keys = {};
let lastShot = 0, mouseDown = false;
const bullets = [], particles = [], skidMarks = [];

function spawnParticle(pos, col, size, vel, life = 24) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(size, 6, 6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.78 }));
  s.position.copy(pos);
  s.userData = { vel, life };
  scene.add(s);
  particles.push(s);
}

function spawnSkidMark(pos, heading) {
  const mark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.9),
    new THREE.MeshBasicMaterial({ color: 0x090d16, transparent: true, opacity: 0.65 })
  );
  mark.rotation.x = -Math.PI / 2;
  mark.rotation.z = heading;
  mark.position.set(pos.x, pos.y + 0.03, pos.z);
  scene.add(mark);
  skidMarks.push(mark);
  if (skidMarks.length > 140) scene.remove(skidMarks.shift());
}

function shoot() {
  if (state.dead || state.activeVehicle || state.menuOpen || state.paused || state.mapOpen) return;
  const w = weaponsData[state.weapon];
  if (Date.now() - lastShot < w.rate) return;
  lastShot = Date.now();
  state.shake = 0.14;
  if (state.ammo !== Infinity) {
    state.ammo--;
    if (state.ammo <= 0) { state.weapon = 'pistol'; state.ammo = Infinity; }
    updateHUD();
  }
  playTone(state.weapon === 'sniper' ? 880 : 540, 'square', 0.08, 0.07);
  player.rotation.y = state.camYaw;
  player.userData.rArm.up.rotation.x = Math.PI / 2.2;

  const muzzlePos = player.position.clone().add(new THREE.Vector3(-Math.sin(state.camYaw) * 0.8, 1.5, -Math.cos(state.camYaw) * 0.8));
  spawnParticle(muzzlePos, 0xfef08a, 0.22, new THREE.Vector3(0, 0.02, 0), 4);
  spawnParticle(player.position.clone().add(new THREE.Vector3(0.3, 1.5, 0)), 0xfacc15, 0.06, new THREE.Vector3(0.12, 0.14, 0), 18);

  npcs.forEach(n => {
    if (n.userData.alive && n.position.distanceTo(player.position) < 28) n.userData.angle = Math.atan2(n.position.x - player.position.x, n.position.z - player.position.z);
  });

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
  } else {
    for (const v of vehicles) {
      if (player.position.distanceTo(v.position) < 4.8) {
        state.activeVehicle = v;
        v.userData.heading = v.rotation.y;
        state.camYaw = v.rotation.y;
        player.visible = false;
        playTone(220, 'sawtooth', 0.2);
        break;
      }
    }
  }
}

window.addEventListener('keydown', (e) => {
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
    const sp = state.activeVehicle.userData.headSpot;
    sp.intensity = sp.intensity > 0 ? 0 : 2.8;
  }
  if (e.code === 'KeyF' && !state.dead && !state.menuOpen) toggleVehicle();
  if (e.code === 'Space' && !state.activeVehicle && state.grounded && state.stamina >= 15) {
    state.vy = 0.24; state.grounded = false; state.stamina -= 15;
  }
  if (e.code === 'KeyB' && !state.dead) {
    const p = state.activeVehicle ? state.activeVehicle.position : player.position;
    if (p.distanceTo(garageZone.position) < 7) openZoneMenu('garage');
    else if (p.distanceTo(gunShopZone.position) < 7) openZoneMenu('gun');
    else if (p.distanceTo(boutiqueZone.position) < 7) openZoneMenu('boutique');
    else if (p.distanceTo(gasStationZone.position) < 7 && state.activeVehicle && state.money >= 20000) {
      state.money -= 20000; state.activeVehicle.userData.fuel = 100; updateHUD();
      showBanner('TANGKI BENSIN PENUH!', '#facc15');
    } else if (p.distanceTo(safehouseZone.position) < 7) {
      localStorage.setItem('km3d_save', JSON.stringify({ money: state.money, engine: state.engineLevel }));
      state.health = 100; updateHUD(); showBanner('GAME TERSIMPAN & DARAH PULIH!', '#4ade80');
    } else if (p.distanceTo(restoZone.position) < 7 && state.money >= 25000) {
      state.money -= 25000; state.health = 100; updateHUD(); showBanner('MAKAN ENAK! DARAH PENUH', '#22d3ee');
    } else {
      for (const atm of atmLocations) {
        if (p.distanceTo(atm) < 5 && state.atmCooldown <= 0) {
          state.money += 150000; state.atmCooldown = 25; updateHUD(); showBanner('TARIK TUNAI ATM +Rp 150.000', '#4ade80');
          break;
        }
      }
    }
  }
  if (e.code === 'KeyQ' && !state.activeVehicle) state.camYaw += 0.35;
  if (e.code === 'KeyE' && !state.activeVehicle) state.camYaw -= 0.35;
  if (e.code === 'KeyR' && state.activeVehicle) {
    const stations = ['OFF', 'VICE SYNTH FM', 'LOS SANTOS RAP', 'MERDEKA ROCK'];
    state.radioIdx = (state.radioIdx + 1) % stations.length;
    document.getElementById('radio-box').textContent = `RADIO [R]: ${stations[state.radioIdx]}`;
    playTone(440 + state.radioIdx * 110, 'triangle', 0.15);
  }
});
window.addEventListener('keyup', (e) => (keys[e.code] = false));
window.addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) state.camYaw -= e.movementX * state.camSens; });
canvas.addEventListener('mousedown', (e) => {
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

// === SLIDING COLLISION ===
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

// === RADAR ===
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
      state.wanted = Math.max(0, state.wanted - 1);
      updateHUD();
      if (state.wanted === 0) showBanner('BERHASIL LOLOS DARI POLISI!', '#4ade80');
    }
  }
  missionTimer--;
  const el = document.getElementById('m-timer');
  if (el) el.textContent = Math.max(0, missionTimer);
  if (missionTimer <= 0) startMission();
}, 1000);

function animate() {
  requestAnimationFrame(animate);
  if (state.dead || state.paused || state.menuOpen || state.mapOpen) return;
  if (mouseDown && state.weapon === 'smg') shoot();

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

  // Palm wind sway & Traffic light cycle
  const wind = Math.sin(Date.now() * 0.002) * 0.05;
  palmLeaves.forEach(c => (c.rotation.z = wind));
  const isRedLight = Math.floor(Date.now() / 6000) % 2 === 0;
  trafficLights.forEach(tl => {
    tl.red.visible = isRedLight;
    tl.green.visible = !isRedLight;
  });

  // Birds & Cats
  birds.forEach(b => {
    b.userData.angle += 0.01;
    b.position.x += Math.cos(b.userData.angle) * 0.25;
    b.position.z += Math.sin(b.userData.angle) * 0.25;
    b.rotation.y = -b.userData.angle;
  });
  cats.forEach(c => {
    c.position.x += Math.sin(c.userData.angle) * 0.04;
    c.position.z += Math.cos(c.userData.angle) * 0.04;
    if (Math.random() < 0.01) c.userData.angle += (Math.random() - 0.5) * 2;
  });

  targetRing.rotation.z += 0.04;
  const speedo = document.getElementById('speedo-box');
  const activePos = state.activeVehicle ? state.activeVehicle.position : player.position;

  // Rain update
  if (state.isRaining) {
    const posArr = rainSystem.geometry.attributes.position.array;
    for (let i = 0; i < posArr.length; i += 3) {
      posArr[i + 1] -= 0.9;
      if (posArr[i + 1] < 0) {
        posArr[i] = activePos.x + (Math.random() - 0.5) * 100;
        posArr[i + 1] = 40;
        posArr[i + 2] = activePos.z + (Math.random() - 0.5) * 100;
      }
    }
    rainSystem.geometry.attributes.position.needsUpdate = true;
  }

  if (state.activeVehicle) {
    const v = state.activeVehicle, ud = v.userData;
    speedo.style.display = 'block';
    const hasFuel = ud.fuel > 0;
    const boost = hasFuel ? (state.engineLevel - 1) * 0.2 + (state.hasNitro && keys['ShiftLeft'] ? 0.45 : 0) : 0;
    const maxSpd = hasFuel ? (ud.type === 'bike' ? 1.25 : 1.12) + boost : 0.25;

    if (keys['KeyW']) { ud.speed = Math.min(ud.speed + 0.036, maxSpd); ud.fuel = Math.max(0, ud.fuel - 0.015); }
    else if (keys['KeyS']) ud.speed = Math.max(ud.speed - 0.036, -0.45);
    else ud.speed *= state.isRaining ? 0.98 : 0.96;

    if (ud.tailBar) ud.tailBar.material.color.setHex(keys['KeyS'] || keys['Space'] ? 0xff0000 : 0x7f1d1d);
    if (ud.hp < 45 && Math.random() < 0.35) spawnParticle(v.position.clone().add(new THREE.Vector3(0, 1.1, -1.5)), 0x1e293b, 0.28, new THREE.Vector3(0, 0.12, 0), 28);

    const drifting = keys['Space'] && ud.type !== 'heli' && Math.abs(ud.speed) > 0.4;
    let steer = 0;
    if (Math.abs(ud.speed) > 0.02 || ud.type === 'heli') {
      const dir = ud.speed >= 0 ? 1 : -1;
      const grip = state.isRaining ? 0.048 : 0.06;
      if (keys['KeyA']) { ud.heading += (drifting ? grip : 0.038) * dir; steer = 1; }
      if (keys['KeyD']) { ud.heading -= (drifting ? grip : 0.038) * dir; steer = -1; }
    }

    let diff = ud.heading - state.camYaw;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    state.camYaw += diff * 0.07;

    ud.drift += ((drifting ? steer * 0.38 : 0) - ud.drift) * 0.15;
    v.rotation.y = ud.heading + ud.drift;
    ud.bodyRoll.rotation.z = -steer * (ud.type === 'bike' ? 0.25 : 0.08);
    ud.wheels.forEach(w => (w.rotation.x -= ud.speed * 0.85));

    if (drifting && steer !== 0) {
      spawnParticle(v.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xe2e8f0, 0.24, new THREE.Vector3((Math.random() - 0.5) * 0.08, 0.06, (Math.random() - 0.5) * 0.08));
      spawnSkidMark(v.position, ud.heading);
      state.driftScore += 15;
    } else if (state.driftScore > 200) {
      const bonus = Math.floor(state.driftScore * 50);
      state.money += bonus; updateHUD();
      showBanner(`DRIFT COMBO +Rp ${bonus.toLocaleString('id-ID')}`, '#38bdf8');
      state.driftScore = 0;
    } else state.driftScore = 0;

    if (ud.type === 'heli') {
      ud.rotor.rotation.y += 0.45;
      if (keys['Space']) v.position.y = Math.min(55, v.position.y + 0.35);
      else if (keys['ControlLeft']) v.position.y = Math.max(0, v.position.y - 0.35);
    }

    const next = v.position.clone();
    next.x -= Math.sin(ud.heading) * ud.speed;
    next.z -= Math.cos(ud.heading) * ud.speed;
    const resolved = v.position.y > 9 ? next : resolveCollision(next, 1.8);
    if (resolved.distanceTo(next) > 0.08 && Math.abs(ud.speed) > 0.4) {
      state.shake = 0.22; ud.hp = Math.max(10, ud.hp - 12); ud.speed *= 0.6;
    }
    if (ud.type !== 'heli' || v.position.y <= 9) resolved.y = getGroundHeight(resolved.x, resolved.z);
    v.position.copy(resolved);
    player.position.copy(v.position);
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

      state.walkCycle += sprint ? 0.34 : 0.22;
      const sw = Math.sin(state.walkCycle) * 0.78;
      player.userData.lLeg.up.rotation.x = sw; player.userData.lLeg.lo.rotation.x = Math.max(0, -sw) * 0.9;
      player.userData.rLeg.up.rotation.x = -sw; player.userData.rLeg.lo.rotation.x = Math.max(0, sw) * 0.9;
      player.userData.lArm.up.rotation.x = -sw * 0.7; player.userData.rArm.up.rotation.x = sw * 0.6;
      player.userData.bodyPivot.position.y = Math.abs(Math.cos(state.walkCycle)) * 0.07;
    } else {
      state.idleCycle += 0.04;
      state.stamina = Math.min(100, state.stamina + 0.25);
      player.userData.bodyPivot.position.y = Math.sin(state.idleCycle) * 0.02;
      player.userData.head.rotation.y = Math.sin(state.idleCycle * 0.5) * 0.2;
      player.userData.lLeg.up.rotation.x *= 0.8; player.userData.rLeg.up.rotation.x *= 0.8;
    }

    const groundH = getGroundHeight(player.position.x, player.position.z);
    if (!state.grounded || player.position.y > groundH) {
      player.position.y += state.vy;
      state.vy -= 0.014;
      if (player.position.y <= groundH) { player.position.y = groundH; state.grounded = true; state.vy = 0; }
    } else {
      player.position.y = groundH;
    }
    updateHUD();
  }

  // NPCs Movement, Ragdoll Knockback & Ambulance Dispatch
  npcs.forEach(n => {
    if (!n.userData.alive) {
      if (n.userData.knockVel.length() > 0.01) {
        n.position.add(n.userData.knockVel);
        n.userData.knockVel.multiplyScalar(0.85);
      }
      return;
    }
    n.position.x += Math.sin(n.userData.angle) * 0.06;
    n.position.z += Math.cos(n.userData.angle) * 0.06;
    n.rotation.y = n.userData.angle;
    n.userData.step += 0.14;
    n.userData.lLeg.up.rotation.x = Math.sin(n.userData.step) * 0.45;
    n.userData.rLeg.up.rotation.x = -Math.sin(n.userData.step) * 0.45;
    if (Math.random() < 0.01) n.userData.angle += (Math.random() - 0.5) * 2;

    if (state.activeVehicle && Math.abs(state.activeVehicle.userData.speed) > 0.25 && state.activeVehicle.position.distanceTo(n.position) < 2.5) {
      n.userData.alive = false;
      n.rotation.x = Math.PI / 2;
      n.userData.knockVel.set(-Math.sin(state.activeVehicle.userData.heading) * 0.45, 0, -Math.cos(state.activeVehicle.userData.heading) * 0.45);
      state.wanted = Math.min(5, state.wanted + 1); state.wantedCooldown = 14;
      ambulanceTarget = n;
      spawnLoot(n.position); updateHUD();
    }
  });

  // Ambulance AI
  if (ambulanceTarget && !ambulanceTarget.userData.alive) {
    const toInjured = ambulanceTarget.position.clone().sub(ambulance.position);
    if (toInjured.length() > 4) {
      toInjured.normalize();
      ambulance.position.addScaledVector(toInjured, 0.35);
      ambulance.rotation.y = Math.atan2(-toInjured.x, -toInjured.z);
    } else {
      ambulanceTarget.userData.alive = true;
      ambulanceTarget.rotation.x = 0;
      ambulanceTarget = null;
    }
  }

  // Street Props Collision
  propsList.forEach(prop => {
    if (!prop.userData.broken && activePos.distanceTo(prop.position) < 2.2) {
      prop.userData.broken = true; prop.rotation.z = Math.PI / 2;
      if (prop.userData.type === 'hydrant') {
        state.health = Math.min(100, state.health + 15); updateHUD(); showBanner('HIDRAN PECAH! +15 HP', '#38bdf8');
      }
    }
  });

  // Bullets & Loot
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

  // Zone Action Button
  const btn = document.getElementById('action-zone-btn');
  if (activePos.distanceTo(garageZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'BENGKEL [B]'; btn.onclick = () => openZoneMenu('garage'); }
  else if (activePos.distanceTo(gunShopZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'TOKO SENJATA [B]'; btn.onclick = () => openZoneMenu('gun'); }
  else if (activePos.distanceTo(boutiqueZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'BUTIK BAJU [B]'; btn.onclick = () => openZoneMenu('boutique'); }
  else if (activePos.distanceTo(gasStationZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'ISI BENSIN [B]'; }
  else if (activePos.distanceTo(safehouseZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'SIMPAN GAME [B]'; }
  else if (activePos.distanceTo(restoZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'MAKAN (+HP) [B]'; }
  else if (atmLocations.some(a => activePos.distanceTo(a) < 5)) { btn.style.display = 'block'; btn.textContent = 'TARIK ATM [B]'; }
  else btn.style.display = 'none';

  // Police AI
  if (state.wanted > 0) {
    if (policeCar.userData.sirens) {
      const flash = Date.now() % 300 < 150;
      policeCar.userData.sirens[0].visible = flash; policeCar.userData.sirens[1].visible = !flash;
    }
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

  // Navigation & Mission Check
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

  // Camera Modes (0: Close, 1: Far, 2: First-Person Cockpit, 3: Top-Down)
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
