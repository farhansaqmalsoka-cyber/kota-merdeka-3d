// === AUDIO ENGINE ===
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

// === RENDERER & ATMOSPHERE ===
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1e293b, 0.0028);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 800);

// === SKY DOME GRADIENT (LOS SANTOS SUNSET / DAY) ===
const skyGeo = new THREE.SphereGeometry(600, 32, 16);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {
    topColor: { value: new THREE.Color(0x0369a1) },
    bottomColor: { value: new THREE.Color(0xfb923c) },
    offset: { value: 25 },
    exponent: { value: 0.55 }
  },
  vertexShader: `
    varying vec3 vWorldPosition;
    void main() {
      vec4 worldPosition = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPosition.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPosition;
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    uniform float offset;
    uniform float exponent;
    varying vec3 vWorldPosition;
    void main() {
      float h = normalize(vWorldPosition + offset).y;
      gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
    }
  `
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// === LIGHTING ===
const hemiLight = new THREE.HemisphereLight(0xfef3c7, 0x1e293b, 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffedd5, 1.7);
sunLight.position.set(140, 180, 100);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.bias = -0.0004;
const d = 160;
Object.assign(sunLight.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 10, far: 450 });
scene.add(sunLight);

// === REALISTIC ASPHALT, SIDEWALK & CROSSWALK ===
function createAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const ctx = c.getContext('2d');

  // Aspal bertekstur halus
  ctx.fillStyle = '#17191e';
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 25000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }

  // Trotoar Beton dengan tekstur garis ubin
  ctx.fillStyle = '#64748b';
  ctx.fillRect(150, 150, 724, 724);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  for (let g = 150; g <= 874; g += 36) {
    ctx.beginPath(); ctx.moveTo(g, 150); ctx.lineTo(g, 874); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(150, g); ctx.lineTo(874, g); ctx.stroke();
  }

  // Kerb / Pembatas Trotoar Merah-Putih / Beton
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 8;
  ctx.strokeRect(150, 150, 724, 724);

  // Marka Jalan Kuning Ganda
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(506, 0, 4, 140); ctx.fillRect(514, 0, 4, 140);
  ctx.fillRect(506, 884, 4, 140); ctx.fillRect(514, 884, 4, 140);
  ctx.fillRect(0, 506, 140, 4); ctx.fillRect(0, 514, 140, 4);
  ctx.fillRect(884, 506, 140, 4); ctx.fillRect(884, 514, 140, 4);

  // Zebra Cross
  ctx.fillStyle = '#f1f5f9';
  for (let i = 18; i < 135; i += 24) {
    ctx.fillRect(i, 122, 13, 26);
    ctx.fillRect(885 + (i - 18), 122, 13, 26);
    ctx.fillRect(122, i, 26, 13);
    ctx.fillRect(122, 885 + (i - 18), 26, 13);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = 8;
  return tex;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(770, 770),
  new THREE.MeshStandardMaterial({ map: createAsphaltTexture(), roughness: 0.85, metalness: 0.05 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// === POHON PALEM KHAS GTA & LAMPU JALAN ===
function createPalmTree(x, z) {
  const palm = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.22 - i * 0.015, 0.26 - i * 0.015, 1.1, 8), trunkMat);
    seg.position.set(Math.sin(i * 0.15) * 0.25, 0.55 + i * 1.0, 0);
    seg.rotation.z = -0.06 * i;
    seg.castShadow = true;
    palm.add(seg);
  }

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65, side: THREE.DoubleSide });
  for (let a = 0; a < 7; a++) {
    const angle = (a / 7) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.2, 5), leafMat);
    leaf.position.set(Math.cos(angle) * 1.3 + 0.3, 6.3, Math.sin(angle) * 1.3);
    leaf.rotation.z = Math.cos(angle) * 1.1;
    leaf.rotation.x = Math.sin(angle) * 1.1;
    leaf.castShadow = true;
    palm.add(leaf);
  }
  palm.position.set(x, 0, z);
  scene.add(palm);
}

function createStreetLamp(x, z) {
  const lamp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 7.2, 10), mat);
  pole.position.y = 3.6;
  pole.castShadow = true;

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.8, 8), mat);
  arm.rotation.z = Math.PI / 2.3;
  arm.position.set(-0.7, 7.1, 0);

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  glow.position.set(-1.45, 7.0, 0);

  lamp.add(pole, arm, glow);
  lamp.position.set(x, 0, z);
  scene.add(lamp);
}

// === GEDUNG MODERN, KACA REFLEKTIF & BILLBOARD NEON ===
const buildings = [];
function createGlassBuildingTexture(baseHex, litHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 14; y < 495; y += 24) {
    for (let x = 12; x < 244; x += 28) {
      const r = Math.random();
      ctx.fillStyle = r > 0.6 ? litHex : r > 0.25 ? '#1e293b' : '#090d16';
      ctx.fillRect(x, y, 20, 16);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

const tex1 = createGlassBuildingTexture('#0f172a', '#fef08a');
const tex2 = createGlassBuildingTexture('#1e1b4b', '#38bdf8');
const neonColors = [0xec4899, 0x38bdf8, 0xfacc15, 0x4ade80];

for (let gx = -5; gx <= 5; gx++) {
  for (let gz = -5; gz <= 5; gz++) {
    const cx = gx * 55;
    const cz = gz * 55;

    createStreetLamp(cx + 18, cz + 18);
    createPalmTree(cx - 18, cz + 18);
    if ((gx + gz) % 2 === 0) createPalmTree(cx + 18, cz - 18);

    if (gx === 0 && gz === 0) continue;

    const w = 26 + Math.random() * 6;
    const d = 26 + Math.random() * 6;
    const h = 24 + Math.random() * 68;

    const bGroup = new THREE.Group();
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        map: (gx + gz) % 2 === 0 ? tex1 : tex2,
        roughness: 0.2,
        metalness: 0.55
      })
    );
    tower.position.y = h / 2;
    tower.castShadow = true;
    tower.receiveShadow = true;
    bGroup.add(tower);

    // Podium / Lobi Bawah & Helipad / Billboard Atap
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.4, 5, d + 1.4),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 })
    );
    podium.position.y = 2.5;
    bGroup.add(podium);

    if (h > 55) {
      const neonSign = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.75, 2.5, 0.6),
        new THREE.MeshBasicMaterial({ color: neonColors[Math.abs(gx + gz) % neonColors.length] })
      );
      neonSign.position.set(0, h - 3, d / 2 + 0.35);
      bGroup.add(neonSign);
    }

    bGroup.position.set(cx, 0, cz);
    scene.add(bGroup);
    buildings.push({ x: cx, z: cz, hw: w / 2 + 1.5, hd: d / 2 + 1.5 });
  }
}

// === KARAKTER MANUSIA ORGANIK (NON-BLOCKY) ===
function createRealisticCharacter(shirtColor, pantsColor = 0x1e293b, hasSunglasses = false) {
  const char = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0ac69, roughness: 0.55 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.5 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.65 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

  // Torso melengkung (Cylinder + Sphere bahu)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.95, 16), shirtMat);
  torso.position.y = 1.38;
  torso.scale.set(1.15, 1, 0.72);
  torso.castShadow = true;

  // Kepala bulat proporsional
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 20), skinMat);
  head.position.y = 2.12;
  head.scale.set(0.92, 1.08, 0.96);
  head.castShadow = true;

  // Rambut
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85 })
  );
  hair.position.set(0, 2.15, -0.02);
  hair.rotation.x = -0.18;

  if (hasSunglasses) {
    const glasses = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.08, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x020617, metalness: 0.9, roughness: 0.1 })
    );
    glasses.position.set(0, 2.13, -0.21);
    char.add(glasses);
  }

  // Lengan & Kaki silinder halus
  function makeLimb(rTop, rBot, len, mat) {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 12), mat);
    mesh.position.y = -len / 2;
    mesh.castShadow = true;
    pivot.add(mesh);
    return pivot;
  }

  const leftArm = makeLimb(0.09, 0.075, 0.78, skinMat);
  leftArm.position.set(-0.42, 1.78, 0);
  const rightArm = makeLimb(0.09, 0.075, 0.78, skinMat);
  rightArm.position.set(0.42, 1.78, 0);

  // Senjata Pistol di tangan kanan
  const gun = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.14, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.85, roughness: 0.2 })
  );
  gun.position.set(0, -0.74, -0.14);
  rightArm.add(gun);

  const leftLeg = makeLimb(0.13, 0.1, 0.86, pantsMat);
  leftLeg.position.set(-0.17, 0.92, 0);
  const rightLeg = makeLimb(0.13, 0.1, 0.86, pantsMat);
  rightLeg.position.set(0.17, 0.92, 0);

  // Sepatu sneakers
  const shoeGeo = new THREE.BoxGeometry(0.2, 0.12, 0.34);
  const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
  lShoe.position.set(0, -0.84, -0.05);
  leftLeg.add(lShoe);
  const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rShoe.position.set(0, -0.84, -0.05);
  rightLeg.add(rShoe);

  char.add(torso, head, hair, leftArm, rightArm, leftLeg, rightLeg);
  char.userData = { leftLeg, rightLeg, leftArm, rightArm };
  return char;
}

const player = createRealisticCharacter(0x0284c7, 0x0f172a, true);
player.position.set(0, 0, 6);
scene.add(player);

// === MOBIL SPORT AERODINAMIS ALA GTA (BANSHEE / INFERNUS) ===
function createGTASportsCar(paintColor, isPolice = false) {
  const car = new THREE.Group();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: 0.7,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    metalness: 0.9,
    roughness: 0.05,
    transparent: true,
    opacity: 0.88
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5, metalness: 0.6 });

  // Bodi Bawah Aerodinamis
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.58, 4.75), paintMat);
  lowerBody.position.y = 0.62;
  lowerBody.castShadow = true;

  // Kap Mesin Landai Depan
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.24, 1.55), paintMat);
  hood.position.set(0, 0.92, -1.45);
  hood.rotation.x = 0.08;
  hood.castShadow = true;

  // Kabin Kaca Miring (Trapezoid via Cylinder 4 sisi)
  const cabinGeo = new THREE.CylinderGeometry(1.15, 1.55, 0.65, 4);
  cabinGeo.rotateY(Math.PI / 4);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.scale.set(1.15, 1, 1.45);
  cabin.position.set(0, 1.22, 0.05);
  cabin.castShadow = true;

  // Atap Mobil
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 1.5), isPolice ? new THREE.MeshStandardMaterial({ color: 0xffffff }) : paintMat);
  roof.position.set(0, 1.54, 0.1);

  // Bumper Depan & Splitter Karbon
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 4.88), trimMat);
  splitter.position.y = 0.34;

  // Spoiler Belakang Sport
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.08, 0.36), trimMat);
  wing.position.set(0, 1.24, 2.15);
  const strut1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.2), trimMat);
  strut1.position.set(-0.7, 1.06, 2.15);
  const strut2 = strut1.clone();
  strut2.position.x = 0.7;

  // Lampu Depan LED & Tail Light
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.1), hlMat);
  hlL.position.set(-0.74, 0.76, -2.38);
  const hlR = hlL.clone();
  hlR.position.x = 0.74;

  const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
  const tlBar = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.14, 0.08), tlMat);
  tlBar.position.set(0, 0.82, 2.38);

  car.add(lowerBody, hood, cabin, roof, splitter, wing, strut1, strut2, hlL, hlR, tlBar);

  // 4 Roda dengan Velg Silver
  const wheels = [];
  const tireGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.36, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 });

  [[-1.15, 0.44, -1.45], [1.15, 0.44, -1.45], [-1.15, 0.44, 1.45], [1.15, 0.44, 1.45]].forEach(p => {
    const wGroup = new THREE.Group();
    wGroup.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, rimMat));
    wGroup.position.set(...p);
    car.add(wGroup);
    wheels.push(wGroup);
  });

  // Sorot Lampu Depan
  const spot = new THREE.SpotLight(0xfffbeb, 2.4, 50, Math.PI / 5, 0.4);
  spot.position.set(0, 1.0, -2.3);
  spot.target.position.set(0, 0, -16);
  car.add(spot, spot.target);

  if (isPolice) {
    const sR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
    sR.position.set(-0.38, 1.64, 0.1);
    const sB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0x0088ff }));
    sB.position.set(0.38, 1.64, 0.1);
    car.add(sR, sB);
  }

  car.userData.wheels = wheels;
  return car;
}

const playerCar = createGTASportsCar(0xdc2626, false);
playerCar.position.set(5.5, 0, -2);
scene.add(playerCar);

const policeCar = createGTASportsCar(0x090d16, true);
policeCar.position.set(-110, 0, -110);
scene.add(policeCar);

// === MOBIL LALU LINTAS (TRAFFIC CARS) ===
const trafficCars = [];
const trafficColors = [0xf59e0b, 0x3b82f6, 0x10b981, 0xe2e8f0, 0x8b5cf6];
for (let i = 0; i < 6; i++) {
  const tCar = createGTASportsCar(trafficColors[i % trafficColors.length], false);
  const lane = (i - 2.5) * 55;
  tCar.position.set(lane, 0, (Math.random() - 0.5) * 300);
  tCar.userData.speed = 0.35 + Math.random() * 0.2;
  scene.add(tCar);
  trafficCars.push(tCar);
}

// === NPC WARGA ===
const npcs = [];
const npcShirts = [0xf43f5e, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x14b8a6];
for (let i = 0; i < 20; i++) {
  const npc = createRealisticCharacter(npcShirts[i % npcShirts.length], 0x334155, i % 3 === 0);
  npc.position.set((Math.random() - 0.5) * 320, 0, (Math.random() - 0.5) * 320);
  npc.userData.angle = Math.random() * Math.PI * 2;
  npc.userData.alive = true;
  npc.userData.step = Math.random() * 10;
  scene.add(npc);
  npcs.push(npc);
}

// === CHECKPOINT MISI ===
const targetGroup = new THREE.Group();
const targetRing = new THREE.Mesh(
  new THREE.TorusGeometry(2.3, 0.2, 16, 36),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
targetRing.rotation.x = Math.PI / 2;
targetGroup.add(targetRing);
scene.add(targetGroup);

function spawnTarget() {
  targetGroup.position.set((Math.floor(Math.random() * 9) - 4) * 55, 0, (Math.floor(Math.random() * 9) - 4) * 55);
}
spawnTarget();

const bullets = [];
const particles = [];

function spawnSparks(pos, color = 0xfacc15) {
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), new THREE.MeshBasicMaterial({ color }));
    p.position.copy(pos);
    p.userData = {
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, Math.random() * 0.35, (Math.random() - 0.5) * 0.4),
      life: 24
    };
    scene.add(p);
    particles.push(p);
  }
}

// === GAME STATE ===
let state = {
  money: 500000,
  health: 100,
  armor: 100,
  wanted: 0,
  inCar: false,
  carSpeed: 0,
  camYaw: 0,
  walkCycle: 0,
  gameTime: 16.8,
  dead: false
};

function updateHUD() {
  document.getElementById('money').textContent = state.money.toLocaleString('id-ID');
  document.getElementById('health-bar').style.width = Math.max(0, state.health) + '%';
  document.getElementById('armor-bar').style.width = Math.max(0, state.armor) + '%';
  document.getElementById('wanted').textContent = '★'.repeat(state.wanted) + '☆'.repeat(5 - state.wanted);
}

function takeDamage(amount) {
  if (state.dead) return;
  if (state.armor > 0) {
    state.armor -= amount;
    if (state.armor < 0) { state.health += state.armor; state.armor = 0; }
  } else {
    state.health -= amount;
  }
  updateHUD();
  if (state.health <= 0) {
    state.dead = true;
    document.getElementById('wasted-screen').style.display = 'flex';
  }
}

document.getElementById('respawn-btn').addEventListener('click', () => {
  state.money = Math.max(0, state.money - 100000);
  state.health = 100;
  state.armor = 100;
  state.wanted = 0;
  state.dead = false;
  state.inCar = false;
  player.visible = true;
  player.position.set(0, 0, 6);
  updateHUD();
  document.getElementById('wasted-screen').style.display = 'none';
});

const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyF' && !state.dead) {
    if (!state.inCar && player.position.distanceTo(playerCar.position) < 4.8) {
      state.inCar = true;
      player.visible = false;
      playTone(220, 'sawtooth', 0.25, 0.08);
    } else if (state.inCar) {
      state.inCar = false;
      player.visible = true;
      player.position.copy(playerCar.position).add(new THREE.Vector3(2.8, 0, 0));
    }
  }
  if (e.code === 'KeyR' && !state.dead) {
    player.position.set(0, 0, 6);
    playerCar.position.set(5.5, 0, -2);
    state.carSpeed = 0;
  }
});
window.addEventListener('keyup', (e) => (keys[e.code] = false));
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) state.camYaw -= e.movementX * 0.003;
});

canvas.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock();
    return;
  }
  if (e.button === 0 && !state.dead && !state.inCar) {
    playTone(580, 'square', 0.09, 0.08);
    player.userData.rightArm.rotation.x = Math.PI / 2;
    const bullet = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    bullet.position.copy(player.position).add(new THREE.Vector3(0, 1.5, 0));
    const dir = new THREE.Vector3(-Math.sin(state.camYaw), 0, -Math.cos(state.camYaw)).normalize();
    bullet.userData = { vel: dir.multiplyScalar(2.7), life: 60 };
    scene.add(bullet);
    bullets.push(bullet);
  }
});

function checkCollision(pos) {
  for (const b of buildings) {
    if (Math.abs(pos.x - b.x) < b.hw && Math.abs(pos.z - b.z) < b.hd) return true;
  }
  return false;
}

const radarCtx = document.getElementById('radar').getContext('2d');
function drawRadar(activePos) {
  radarCtx.fillStyle = '#090d16';
  radarCtx.fillRect(0, 0, 150, 150);
  const scale = 0.4, cx = 75, cy = 75;

  radarCtx.fillStyle = '#38bdf8';
  radarCtx.beginPath();
  radarCtx.arc(cx + (targetGroup.position.x - activePos.x) * scale, cy + (targetGroup.position.z - activePos.z) * scale, 5, 0, Math.PI * 2);
  radarCtx.fill();

  if (state.wanted > 0) {
    radarCtx.fillStyle = Date.now() % 350 < 175 ? '#ef4444' : '#3b82f6';
    radarCtx.beginPath();
    radarCtx.arc(cx + (policeCar.position.x - activePos.x) * scale, cy + (policeCar.position.z - activePos.z) * scale, 4.5, 0, Math.PI * 2);
    radarCtx.fill();
  }

  radarCtx.fillStyle = '#94a3b8';
  npcs.forEach(n => {
    if (n.userData.alive) radarCtx.fillRect(cx + (n.position.x - activePos.x) * scale - 1.5, cy + (n.position.z - activePos.z) * scale - 1.5, 3, 3);
  });

  radarCtx.fillStyle = '#ffffff';
  radarCtx.beginPath();
  radarCtx.arc(cx, cy, 4, 0, Math.PI * 2);
  radarCtx.fill();
}

function animate() {
  requestAnimationFrame(animate);
  if (state.dead) return;

  // Siklus Waktu & Langit Dinamis
  state.gameTime = (state.gameTime + 0.0015) % 24;
  const hrs = Math.floor(state.gameTime);
  const mins = Math.floor((state.gameTime % 1) * 60);
  document.getElementById('clock').textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  if (hrs >= 19 || hrs <= 5) {
    skyMat.uniforms.topColor.value.setHex(0x020617);
    skyMat.uniforms.bottomColor.value.setHex(0x0f172a);
    scene.fog.color.setHex(0x090d16);
    sunLight.intensity = 0.25;
  } else if (hrs >= 16) {
    skyMat.uniforms.topColor.value.setHex(0x1d4ed8);
    skyMat.uniforms.bottomColor.value.setHex(0xf97316);
    scene.fog.color.setHex(0x334155);
    sunLight.intensity = 1.3;
  } else {
    skyMat.uniforms.topColor.value.setHex(0x0369a1);
    skyMat.uniforms.bottomColor.value.setHex(0xbae6fd);
    scene.fog.color.setHex(0x38bdf8);
    sunLight.intensity = 1.7;
  }

  targetRing.rotation.z += 0.04;
  targetRing.position.y = 0.45 + Math.sin(Date.now() * 0.005) * 0.18;

  // Lalu Lintas Kota
  trafficCars.forEach(tc => {
    tc.position.z -= tc.userData.speed;
    tc.userData.wheels.forEach(w => (w.rotation.x -= tc.userData.speed * 0.7));
    if (tc.position.z < -340) tc.position.z = 340;
  });

  // Kontrol Mobil / Pemain
  if (state.inCar) {
    const maxSpd = keys['ShiftLeft'] ? 1.5 : 1.05;
    if (keys['KeyW']) state.carSpeed = Math.min(state.carSpeed + 0.034, maxSpd);
    else if (keys['KeyS']) state.carSpeed = Math.max(state.carSpeed - 0.034, -0.45);
    else state.carSpeed *= 0.96;

    playerCar.userData.wheels.forEach(w => (w.rotation.x -= state.carSpeed * 0.85));

    if (Math.abs(state.carSpeed) > 0.02) {
      const dir = state.carSpeed > 0 ? 1 : -1;
      if (keys['KeyA']) playerCar.rotation.y += 0.04 * dir;
      if (keys['KeyD']) playerCar.rotation.y -= 0.04 * dir;
    }

    const nextPos = playerCar.position.clone();
    nextPos.x -= Math.sin(playerCar.rotation.y) * state.carSpeed;
    nextPos.z -= Math.cos(playerCar.rotation.y) * state.carSpeed;

    if (!checkCollision(nextPos)) {
      playerCar.position.copy(nextPos);
    } else {
      spawnSparks(nextPos, 0xf97316);
      state.carSpeed = -state.carSpeed * 0.45;
    }
    player.position.copy(playerCar.position);
  } else {
    const move = new THREE.Vector3();
    if (keys['KeyW']) move.z -= 1;
    if (keys['KeyS']) move.z += 1;
    if (keys['KeyA']) move.x -= 1;
    if (keys['KeyD']) move.x += 1;

    if (move.length() > 0) {
      const spd = keys['ShiftLeft'] ? 0.36 : 0.21;
      move.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), state.camYaw);
      const nextPos = player.position.clone().addScaledVector(move, spd);
      if (!checkCollision(nextPos)) player.position.copy(nextPos);
      player.rotation.y = Math.atan2(-move.x, -move.z);

      state.walkCycle += keys['ShiftLeft'] ? 0.32 : 0.22;
      const swing = Math.sin(state.walkCycle) * 0.65;
      player.userData.leftLeg.rotation.x = swing;
      player.userData.rightLeg.rotation.x = -swing;
      player.userData.leftArm.rotation.x = -swing * 0.7;
      player.userData.rightArm.rotation.x = swing * 0.7;
    } else {
      player.userData.leftLeg.rotation.x = 0;
      player.userData.rightLeg.rotation.x = 0;
      player.userData.leftArm.rotation.x = 0;
      player.userData.rightArm.rotation.x *= 0.85;
    }
  }

  // Peluru & Partikel
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.position.add(b.userData.vel);
    b.userData.life--;

    if (checkCollision(b.position)) {
      spawnSparks(b.position);
      b.userData.life = 0;
    }

    npcs.forEach(npc => {
      if (npc.userData.alive && b.position.distanceTo(npc.position.clone().add(new THREE.Vector3(0, 1.3, 0))) < 1.3) {
        npc.userData.alive = false;
        npc.rotation.x = Math.PI / 2;
        spawnSparks(b.position, 0xef4444);
        state.wanted = Math.min(5, state.wanted + 1);
        updateHUD();
      }
    });

    if (b.userData.life <= 0) {
      scene.remove(b);
      bullets.splice(i, 1);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.position.add(p.userData.vel);
    p.userData.vel.y -= 0.02;
    p.userData.life--;
    if (p.userData.life <= 0) {
      scene.remove(p);
      particles.splice(i, 1);
    }
  }

  // NPC
  npcs.forEach(npc => {
    if (!npc.userData.alive) return;
    npc.position.x += Math.sin(npc.userData.angle) * 0.065;
    npc.position.z += Math.cos(npc.userData.angle) * 0.065;
    npc.rotation.y = npc.userData.angle;
    npc.userData.step += 0.14;
    npc.userData.leftLeg.rotation.x = Math.sin(npc.userData.step) * 0.45;
    npc.userData.rightLeg.rotation.x = -Math.sin(npc.userData.step) * 0.45;

    if (Math.random() < 0.01) npc.userData.angle += (Math.random() - 0.5) * 2;

    if (state.inCar && Math.abs(state.carSpeed) > 0.25 && playerCar.position.distanceTo(npc.position) < 2.6) {
      npc.userData.alive = false;
      npc.rotation.x = Math.PI / 2;
      spawnSparks(npc.position, 0xef4444);
      state.wanted = Math.min(5, state.wanted + 1);
      playTone(130, 'sawtooth', 0.2, 0.12);
      updateHUD();
    }
  });

  // Polisi
  const activePos = state.inCar ? playerCar.position : player.position;
  if (state.wanted > 0) {
    const toPlayer = activePos.clone().sub(policeCar.position);
    if (toPlayer.length() > 6.5) {
      toPlayer.normalize();
      policeCar.position.addScaledVector(toPlayer, 0.38 + state.wanted * 0.06);
      policeCar.rotation.y = Math.atan2(-toPlayer.x, -toPlayer.z);
      policeCar.userData.wheels.forEach(w => (w.rotation.x -= 0.3));
    } else if (Math.random() < 0.03 * state.wanted) {
      takeDamage(5);
    }
  }

  if (activePos.distanceTo(targetGroup.position) < 3.6) {
    state.money += 250000;
    playTone(660, 'sine', 0.2, 0.12);
    spawnSparks(targetGroup.position, 0x38bdf8);
    updateHUD();
    spawnTarget();
  }

  const dist = state.inCar ? 11.2 : 6.6;
  const height = state.inCar ? 4.4 : 3.2;
  const angle = state.inCar ? playerCar.rotation.y + state.camYaw : state.camYaw;
  camera.position.lerp(
    new THREE.Vector3(
      activePos.x + Math.sin(angle) * dist,
      activePos.y + height,
      activePos.z + Math.cos(angle) * dist
    ),
    0.15
  );
  camera.lookAt(activePos.x, activePos.y + 1.5, activePos.z);

  drawRadar(activePos);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateHUD();
animate();
