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

// === SKY DOME, SUN & MOON ===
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

const celestialOrb = new THREE.Mesh(
  new THREE.SphereGeometry(16, 20, 20),
  new THREE.MeshBasicMaterial({ color: 0xfef08a })
);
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

// === ASPHALT & SIDEWALK ===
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

// === BUILDINGS, BILLBOARDS & STREET PROPS (HYDRANTS, TRASH BINS, ATMS) ===
const colliders = [];
const propsList = [];
const atmLocations = [];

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

function createBillboardTexture(text, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = fg; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(text, 256, 78);
  return new THREE.CanvasTexture(c);
}
const billboardTextures = [
  createBillboardTexture('KOTA MERDEKA', '#090d16', '#38bdf8'),
  createBillboardTexture('VICE PLAZA', '#1e1b4b', '#f472b6'),
  createBillboardTexture('AMMU-NATION', '#450a0a', '#facc15')
];

function createPalm(x, z) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 6.2, 8), new THREE.MeshStandardMaterial({ color: 0x5c4033 }));
  trunk.position.y = 3.1; trunk.castShadow = true;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.6, 7), new THREE.MeshStandardMaterial({ color: 0x16a34a }));
  crown.position.y = 6.4; crown.castShadow = true;
  g.add(trunk, crown); g.position.set(x, 0, z); scene.add(g);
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
  mesh.userData = { type, broken: false, vel: new THREE.Vector3() };
  scene.add(mesh);
  if (type !== 'atm') propsList.push(mesh);
}

for (let gx = -5; gx <= 5; gx++) {
  for (let gz = -5; gz <= 5; gz++) {
    const cx = gx * 55, cz = gz * 55;
    createPalm(cx - 18, cz + 18);
    createStreetProp('hydrant', cx + 17.5, cz + 17.5);
    createStreetProp('bin', cx - 17.5, cz - 17.5);
    if ((gx + gz) % 3 === 0 && !(gz === 0 && Math.abs(gx) <= 2)) {
      createStreetProp('atm', cx, cz + 14.5);
    }

    if (gz === 0 && Math.abs(gx) <= 2) continue;
    const w = 26, d = 26, h = 24 + Math.random() * 64;
    const bGroup = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: (gx + gz) % 2 === 0 ? tex1 : tex2, roughness: 0.25, metalness: 0.5 })
    );
    mesh.position.y = h / 2;
    mesh.castShadow = mesh.receiveShadow = true;
    bGroup.add(mesh);

    if (h > 50) {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.82, 3.6, 0.5),
        new THREE.MeshBasicMaterial({ map: billboardTextures[Math.abs(gx + gz) % billboardTextures.length] })
      );
      board.position.set(0, h - 3, d / 2 + 0.35);
      bGroup.add(board);
    }

    bGroup.position.set(cx, 0, cz);
    scene.add(bGroup);
    colliders.push({ x: cx, z: cz, hw: w / 2 + 0.8, hd: d / 2 + 0.8 });
  }
}

// === ZONES ===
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

// === CHARACTER BUILDER (STYLISH HAIR, SUNGLASSES, JACKET, BACKPACK & SHOES) ===
function createCharacter(shirtColor, pantsColor = 0x1e293b, isPlayer = false) {
  const char = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xe0ac69, roughness: 0.5 });
  const shirt = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.45 });
  const pants = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: isPlayer ? 0x111827 : 0x291d12, roughness: 0.8 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });

  const bodyPivot = new THREE.Group();
  char.add(bodyPivot);

  // Torso & Kerah Jaket
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.27, 0.96, 16), shirt);
  torso.position.y = 1.38; torso.scale.set(1.15, 1, 0.74); torso.castShadow = true;

  // Tas Ransel Punggung (untuk Pemain)
  if (isPlayer) {
    const backpack = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.58, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
    );
    backpack.position.set(0, 1.44, 0.28);
    backpack.castShadow = true;
    bodyPivot.add(backpack);
  }

  // Kepala
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 20), skin);
  head.position.y = 2.12; head.scale.set(0.92, 1.08, 0.96); head.castShadow = true;

  // Rambut Bervolume (Atas, Jambul Depan & Samping)
  const hairGroup = new THREE.Group();
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.255, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.position.set(0, 2.15, 0.01);
  hairCap.rotation.x = 0.22;

  const hairQuiff = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.24), hairMat);
  hairQuiff.position.set(0, 2.34, -0.09);
  hairQuiff.rotation.x = -0.25;

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.16), hairMat);
  hairBack.position.set(0, 2.12, 0.18);
  hairGroup.add(hairCap, hairQuiff, hairBack);

  // Kacamata Hitam Keren
  const glasses = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.085, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x020617, metalness: 0.9, roughness: 0.1 })
  );
  glasses.position.set(0, 2.13, -0.21);

  function limb(r, len, matTop, matBot) {
    const up = new THREE.Group();
    const m1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, len * 0.52, 10), matTop);
    m1.position.y = -len * 0.26; m1.castShadow = true;
    const lo = new THREE.Group(); lo.position.y = -len * 0.52;
    const m2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r * 0.75, len * 0.5, 10), matBot);
    m2.position.y = -len * 0.25; m2.castShadow = true;
    lo.add(m2); up.add(m1, lo);
    return { up, lo };
  }

  const lArm = limb(0.095, 0.78, shirt, skin); lArm.up.position.set(-0.42, 1.78, 0);
  const rArm = limb(0.095, 0.78, shirt, skin); rArm.up.position.set(0.42, 1.78, 0);

  // Senjata di Tangan Kanan
  const gun = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.14, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.85, roughness: 0.2 })
  );
  gun.position.set(0, -0.38, -0.14);
  rArm.lo.add(gun);

  const lLeg = limb(0.135, 0.88, pants, pants); lLeg.up.position.set(-0.17, 0.92, 0);
  const rLeg = limb(0.135, 0.88, pants, pants); rLeg.up.position.set(0.17, 0.92, 0);

  const shoeGeo = new THREE.BoxGeometry(0.2, 0.12, 0.34);
  const lShoe = new THREE.Mesh(shoeGeo, shoeMat); lShoe.position.set(0, -0.44, -0.05); lLeg.lo.add(lShoe);
  const rShoe = new THREE.Mesh(shoeGeo, shoeMat); rShoe.position.set(0, -0.44, -0.05); rLeg.lo.add(rShoe);

  bodyPivot.add(torso, head, hairGroup, glasses, lArm.up, rArm.up, lLeg.up, rLeg.up);
  char.userData = { bodyPivot, head, lArm, rArm, lLeg, rLeg, gun };
  return char;
}

const player = createCharacter(0x0284c7, 0x0f172a, true);
player.position.set(0, 0, 6);
scene.add(player);

const navArrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 4), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
navArrow.rotation.x = Math.PI / 2;
scene.add(navArrow);

// === VEHICLES ===
const vehicles = [];
function createVehicle(type, color, x, z) {
  const v = new THREE.Group();
  const bodyRoll = new THREE.Group(); v.add(bodyRoll);
  const paintMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.72, roughness: 0.16, clearcoat: 1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const wheels = [];
  let rotor = null, headSpot = null, tailBar = null, sirens = null;

  if (type === 'car' || type === 'police') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.58, 4.75), paintMat); base.position.y = 0.62; base.castShadow = true;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 1.5), paintMat); hood.position.set(0, 0.92, -1.45); hood.rotation.x = 0.08;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.62, 2.2), darkMat); cabin.position.set(0, 1.2, 0.05);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 0.34), darkMat); wing.position.set(0, 1.22, 2.15);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.1), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    hlL.position.set(-0.74, 0.76, -2.38);
    const hlR = hlL.clone(); hlR.position.x = 0.74;

    tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.14, 0.08), new THREE.MeshBasicMaterial({ color: 0x991b1b }));
    tailBar.position.set(0, 0.82, 2.38);

    bodyRoll.add(base, hood, cabin, wing, hlL, hlR, tailBar);

    headSpot = new THREE.SpotLight(0xfffbeb, 2.8, 60, Math.PI / 4.5, 0.4);
    headSpot.position.set(0, 1.0, -2.3);
    headSpot.target.position.set(0, 0, -16);
    v.add(headSpot, headSpot.target);

    const wGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 18); wGeo.rotateZ(Math.PI / 2);
    [[-1.15, 0.44, -1.45], [1.15, 0.44, -1.45], [-1.15, 0.44, 1.45], [1.15, 0.44, 1.45]].forEach(p => {
      const w = new THREE.Mesh(wGeo, darkMat); w.position.set(...p); v.add(w); wheels.push(w);
    });

    if (type === 'police') {
      const sR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
      sR.position.set(-0.38, 1.58, 0.05);
      const sB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0x0088ff }));
      sB.position.set(0.38, 1.58, 0.05);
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
  v.userData = { type, wheels, bodyRoll, paintMat, rotor, headSpot, tailBar, sirens, speed: 0, heading: 0, drift: 0 };
  scene.add(v);
  if (type !== 'police') vehicles.push(v);
  return v;
}

const mainCar = createVehicle('car', 0xdc2626, 5.5, -2);
createVehicle('bike', 0xfacc15, -6.5, -4);
createVehicle('heli', 0x0284c7, 0, -18);
const policeCar = createVehicle('police', 0x090d16, -110, -110);

// === NPC, GENG & LOOT ===
const npcs = [];
for (let i = 0; i < 18; i++) {
  const n = createCharacter([0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899][i % 4], 0x334155, false);
  n.position.set((Math.random() - 0.5) * 280, 0, (Math.random() - 0.5) * 280);
  n.userData = { ...n.userData, angle: Math.random() * 6.28, alive: true, step: 0 };
  scene.add(n); npcs.push(n);
}

const gangEnemies = [];
const lootDrops = [];
function spawnLoot(pos) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.55), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
  m.position.set(pos.x, 0.35, pos.z);
  scene.add(m);
  lootDrops.push(m);
}

// === GTA CENTER BANNER NOTIFICATION ===
const bannerEl = document.createElement('div');
bannerEl.style.cssText = `
  position: fixed; top: 22%; left: 50%; transform: translate(-50%, -50%);
  font-size: 1.9rem; font-weight: 900; color: #facc15; text-shadow: 0 4px 16px rgba(0,0,0,0.9);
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
  { title: 'MISI 1: KURIR KILAT', desc: 'Antar paket ke titik biru sebelum waktu habis!', reward: 300000, time: 50, type: 'delivery' },
  { title: 'MISI 2: BASMI GENG MERAH', desc: 'Kalahkan geng merah di zona biru & ambil uang jatuh!', reward: 500000, time: 70, type: 'gang' },
  { title: 'MISI 3: LOLOS KEJARAN POLISI', desc: 'Kabur dengan bintang ★3 ke titik aman biru!', reward: 650000, time: 60, type: 'escape' }
];
let missionIdx = 0, missionTimer = 50;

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
      const e = createCharacter(0xdc2626, 0x090d16, false);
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
  driftScore: 0, wantedCooldown: 0, atmCooldown: 0,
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

// === SHOP & GARAGE OVERLAY ===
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
      <button class="primary-btn" onclick="paintActiveCar(0x2563eb)">Cat Biru Metalik (Rp 50.000)</button>
      <button class="primary-btn" onclick="paintActiveCar(0xeab308)">Cat Emas Sultan (Rp 50.000)</button>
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
  if (kind === 'engine' && state.money >= 150000) { state.money -= 150000; state.engineLevel++; showBanner('MESIN UPGRADED!', '#c084fc'); }
  if (kind === 'nitro' && state.money >= 200000) { state.money -= 200000; state.hasNitro = true; showBanner('NITRO TERPASANG!', '#38bdf8'); }
  updateHUD(); openZoneMenu('garage');
};
window.paintActiveCar = (hex) => {
  if (state.money >= 50000) { state.money -= 50000; (state.activeVehicle || mainCar).userData.paintMat.color.setHex(hex); updateHUD(); }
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
  const toMap = (wx, wz) => [220 + wx * 0.58, 220 + wz * 0.58];
  const dot = (wx, wz, col, r = 6) => {
    const [mx, my] = toMap(wx, wz);
    fmCtx.fillStyle = col; fmCtx.beginPath(); fmCtx.arc(mx, my, r, 0, 6.28); fmCtx.fill();
  };
  dot(55, 0, '#c084fc', 7); dot(-55, 0, '#f97316', 7); dot(110, 0, '#4ade80', 7); dot(-110, 0, '#22d3ee', 7);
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

// === PARTICLES & SHOOTING ===
const keys = {};
let lastShot = 0, mouseDown = false;
const bullets = [], particles = [];

function spawnParticle(pos, col, size, vel, life = 24) {
  const s = new THREE.Mesh(new THREE.SphereGeometry(size, 6, 6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.78 }));
  s.position.copy(pos);
  s.userData = { vel, life };
  scene.add(s);
  particles.push(s);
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

  for (let i = 0; i < w.pellets; i++) {
    const spread = w.pellets > 1 ? (i - 2) * 0.08 : 0;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    b.position.copy(player.position).add(new THREE.Vector3(0, 1.5, 0));
    const dir = new THREE.Vector3(-Math.sin(state.camYaw + spread), 0, -Math.cos(state.camYaw + spread)).normalize();
    b.userData = { vel: dir.multiplyScalar(3.2), life: 55, dmg: w.dmg };
    scene.add(b); bullets.push(b);
  }
}

function toggleVehicle() {
  if (state.activeVehicle) {
    player.visible = true;
    player.position.copy(state.activeVehicle.position).add(new THREE.Vector3(2.8, 0, 0));
    player.position.y = 0;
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
  if (e.code === 'KeyM' && !state.menuOpen && !state.paused) {
    if (state.mapOpen) closeAllModals();
    else { state.mapOpen = true; document.exitPointerLock(); document.getElementById('fullmap-modal').style.display = 'flex'; renderFullMap(); }
  }
  if (e.code === 'KeyC' && !state.dead) {
    state.camMode = (state.camMode + 1) % 3;
    showBanner(['KAMERA: DEKAT', 'KAMERA: JAUH', 'KAMERA: KLASIK ATAS'][state.camMode], '#38bdf8');
  }
  if (e.code === 'KeyH' && state.activeVehicle) {
    playTone(320, 'sawtooth', 0.28, 0.14);
    npcs.forEach(n => {
      if (n.userData.alive && n.position.distanceTo(state.activeVehicle.position) < 16) n.userData.angle += Math.PI;
    });
  }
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
    else if (p.distanceTo(safehouseZone.position) < 7) {
      localStorage.setItem('km3d_save', JSON.stringify({ money: state.money, engine: state.engineLevel }));
      state.health = 100; updateHUD(); playTone(740, 'sine', 0.25);
      showBanner('GAME TERSIMPAN & DARAH PULIH!', '#4ade80');
    } else if (p.distanceTo(restoZone.position) < 7 && state.money >= 25000) {
      state.money -= 25000; state.health = 100; updateHUD(); playTone(660, 'sine', 0.2);
      showBanner('MAKAN ENAK! DARAH PENUH', '#22d3ee');
    } else {
      for (const atm of atmLocations) {
        if (p.distanceTo(atm) < 5 && state.atmCooldown <= 0) {
          state.money += 150000; state.atmCooldown = 25; updateHUD(); playTone(820, 'sine', 0.2);
          showBanner('TARIK TUNAI ATM +Rp 150.000', '#4ade80');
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

// === RADAR WITH GPS DASHED ROUTE ===
const radarCtx = document.getElementById('radar').getContext('2d');
function drawRadar(pos, navTarget) {
  radarCtx.fillStyle = '#090d16'; radarCtx.fillRect(0, 0, 150, 150);
  const s = 0.4, cx = 75, cy = 75;

  // Garis Rute GPS Putus-putus
  radarCtx.strokeStyle = '#38bdf8';
  radarCtx.lineWidth = 2;
  radarCtx.setLineDash([4, 4]);
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy);
  radarCtx.lineTo(cx + (navTarget.x - pos.x) * s, cy + (navTarget.z - pos.z) * s);
  radarCtx.stroke();
  radarCtx.setLineDash([]);

  const mark = (wx, wz, col, r = 4) => { radarCtx.fillStyle = col; radarCtx.beginPath(); radarCtx.arc(cx + (wx - pos.x) * s, cy + (wz - pos.z) * s, r, 0, 6.28); radarCtx.fill(); };
  mark(55, 0, '#c084fc'); mark(-55, 0, '#f97316'); mark(110, 0, '#4ade80'); mark(-110, 0, '#22d3ee');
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

  targetRing.rotation.z += 0.04;
  const speedo = document.getElementById('speedo-box');

  if (state.activeVehicle) {
    const v = state.activeVehicle, ud = v.userData;
    speedo.style.display = 'block';
    const boost = (state.engineLevel - 1) * 0.2 + (state.hasNitro && keys['ShiftLeft'] ? 0.45 : 0);
    const maxSpd = (ud.type === 'bike' ? 1.25 : 1.12) + boost;

    if (keys['KeyW']) ud.speed = Math.min(ud.speed + 0.036, maxSpd);
    else if (keys['KeyS']) ud.speed = Math.max(ud.speed - 0.036, -0.45);
    else ud.speed *= 0.96;

    if (ud.tailBar) ud.tailBar.material.color.setHex(keys['KeyS'] || keys['Space'] ? 0xff0000 : 0x7f1d1d);

    const drifting = keys['Space'] && ud.type !== 'heli' && Math.abs(ud.speed) > 0.4;
    let steer = 0;
    if (Math.abs(ud.speed) > 0.02 || ud.type === 'heli') {
      const dir = ud.speed >= 0 ? 1 : -1;
      if (keys['KeyA']) { ud.heading += (drifting ? 0.06 : 0.038) * dir; steer = 1; }
      if (keys['KeyD']) { ud.heading -= (drifting ? 0.06 : 0.038) * dir; steer = -1; }
    }

    // Kamera otomatis mengikuti arah belok kendaraan dengan halus
    let diff = ud.heading - state.camYaw;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    state.camYaw += diff * 0.06;

    ud.drift += ((drifting ? steer * 0.38 : 0) - ud.drift) * 0.15;
    v.rotation.y = ud.heading + ud.drift;
    ud.bodyRoll.rotation.z = -steer * (ud.type === 'bike' ? 0.25 : 0.08);
    ud.wheels.forEach(w => (w.rotation.x -= ud.speed * 0.85));

    if (drifting && steer !== 0) {
      spawnParticle(v.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xe2e8f0, 0.24, new THREE.Vector3((Math.random() - 0.5) * 0.08, 0.06, (Math.random() - 0.5) * 0.08));
      state.driftScore += 15;
    } else if (state.driftScore > 200) {
      const bonus = Math.floor(state.driftScore * 50);
      state.money += bonus;
      updateHUD();
      showBanner(`DRIFT COMBO +Rp ${bonus.toLocaleString('id-ID')}`, '#38bdf8');
      state.driftScore = 0;
    } else {
      state.driftScore = 0;
    }

    if (ud.type === 'heli') {
      ud.rotor.rotation.y += 0.45;
      if (keys['Space']) v.position.y = Math.min(55, v.position.y + 0.35);
      else if (keys['ControlLeft']) v.position.y = Math.max(0, v.position.y - 0.35);
    }

    const next = v.position.clone();
    next.x -= Math.sin(ud.heading) * ud.speed;
    next.z -= Math.cos(ud.heading) * ud.speed;
    const resolved = v.position.y > 6 ? next : resolveCollision(next, 1.8);
    if (resolved.distanceTo(next) > 0.08 && Math.abs(ud.speed) > 0.4) {
      state.shake = 0.22;
      ud.speed *= 0.6;
    }
    v.position.copy(resolved);
    player.position.copy(v.position);
    speedo.textContent = `${Math.round(Math.abs(ud.speed) * 145)} KM/H`;
  } else {
    speedo.style.display = 'none';
    const move = new THREE.Vector3();
    if (keys['KeyW']) move.z -= 1; if (keys['KeyS']) move.z += 1;
    if (keys['KeyA']) move.x -= 1; if (keys['KeyD']) move.x += 1;

    if (move.length() > 0) {
      const sprint = keys['ShiftLeft'] && state.stamina > 2;
      if (sprint) state.stamina = Math.max(0, state.stamina - 0.35);
      else state.stamina = Math.min(100, state.stamina + 0.2);

      // Gerak relatif terhadap kamera + putar karakter halus mengikuti arah jalan
      move.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), state.camYaw);
      player.position.copy(resolveCollision(player.position.clone().addScaledVector(move, sprint ? 0.38 : 0.22), 0.65));

      const targetYaw = Math.atan2(-move.x, -move.z);
      let rotDiff = targetYaw - player.rotation.y;
      while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
      while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
      player.rotation.y += rotDiff * 0.22;

      // Jika belok kiri/kanan (A/D), kamera perlahan ikut berputar searah gerakan
      if (keys['KeyA']) state.camYaw += 0.018;
      if (keys['KeyD']) state.camYaw -= 0.018;

      state.walkCycle += sprint ? 0.34 : 0.22;
      const sw = Math.sin(state.walkCycle) * 0.78;
      player.userData.lLeg.up.rotation.x = sw; player.userData.lLeg.lo.rotation.x = Math.max(0, -sw) * 0.9;
      player.userData.rLeg.up.rotation.x = -sw; player.userData.rLeg.lo.rotation.x = Math.max(0, sw) * 0.9;
      player.userData.lArm.up.rotation.x = -sw * 0.7; player.userData.rArm.up.rotation.x = sw * 0.6;
      player.userData.bodyPivot.position.y = Math.abs(Math.cos(state.walkCycle)) * 0.08;
    } else {
      state.idleCycle += 0.04;
      state.stamina = Math.min(100, state.stamina + 0.25);
      player.userData.bodyPivot.position.y = Math.sin(state.idleCycle) * 0.025;
      player.userData.head.rotation.y = Math.sin(state.idleCycle * 0.5) * 0.2;
      player.userData.lLeg.up.rotation.x *= 0.8; player.userData.rLeg.up.rotation.x *= 0.8;
    }

    if (!state.grounded) {
      player.position.y += state.vy;
      state.vy -= 0.014;
      if (player.position.y <= 0) { player.position.y = 0; state.grounded = true; }
    }
    updateHUD();
  }

  // Street Props Collision (Hydrant & Trash Bins)
  const activePos = state.activeVehicle ? state.activeVehicle.position : player.position;
  propsList.forEach(prop => {
    if (!prop.userData.broken && activePos.distanceTo(prop.position) < 2.2) {
      prop.userData.broken = true;
      prop.rotation.z = Math.PI / 2;
      playTone(180, 'sawtooth', 0.15);
      if (prop.userData.type === 'hydrant') {
        state.health = Math.min(100, state.health + 15);
        updateHUD();
        showBanner('HIDRAN PECAH! +15 HP', '#38bdf8');
        for (let w = 0; w < 14; w++) {
          spawnParticle(prop.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0x38bdf8, 0.16, new THREE.Vector3((Math.random() - 0.5) * 0.15, 0.28 + Math.random() * 0.15, (Math.random() - 0.5) * 0.15), 35);
        }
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
        spawnLoot(n.position); updateHUD();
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
      state.money += 75000; playTone(720, 'sine', 0.15); updateHUD();
      showBanner('+Rp 75.000', '#4ade80');
      scene.remove(l); lootDrops.splice(i, 1);
    }
  }

  // Zone Action Button
  const btn = document.getElementById('action-zone-btn');
  if (activePos.distanceTo(garageZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'BENGKEL [B]'; btn.onclick = () => openZoneMenu('garage'); }
  else if (activePos.distanceTo(gunShopZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'TOKO SENJATA [B]'; btn.onclick = () => openZoneMenu('gun'); }
  else if (activePos.distanceTo(safehouseZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'SIMPAN GAME [B]'; }
  else if (activePos.distanceTo(restoZone.position) < 7) { btn.style.display = 'block'; btn.textContent = 'MAKAN (+HP) [B]'; }
  else if (atmLocations.some(a => activePos.distanceTo(a) < 5)) { btn.style.display = 'block'; btn.textContent = 'TARIK ATM [B]'; }
  else btn.style.display = 'none';

  // Police AI + Flashing Sirens
  if (state.wanted > 0) {
    if (policeCar.userData.sirens) {
      const flash = Date.now() % 300 < 150;
      policeCar.userData.sirens[0].visible = flash;
      policeCar.userData.sirens[1].visible = !flash;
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

  // Navigation Arrow & Mission Check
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

  // Dynamic Camera Modes + Screen Shake
  const camSettings = [
    { dist: state.activeVehicle ? 10.5 : 6.2, height: state.activeVehicle ? 4.0 : 2.9 },
    { dist: state.activeVehicle ? 16.5 : 10.5, height: state.activeVehicle ? 6.5 : 4.8 },
    { dist: 4.5, height: 26.0 }
  ][state.camMode];

  const shakeOffset = state.shake > 0 ? new THREE.Vector3((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake, 0) : new THREE.Vector3();
  state.shake *= 0.85;

  camera.position.lerp(
    new THREE.Vector3(
      activePos.x + Math.sin(state.camYaw) * camSettings.dist,
      activePos.y + camSettings.height,
      activePos.z + Math.cos(state.camYaw) * camSettings.dist
    ).add(shakeOffset),
    0.16
  );
  camera.lookAt(activePos.x, activePos.y + 1.5, activePos.z);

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
