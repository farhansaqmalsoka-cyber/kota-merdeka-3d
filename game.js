// === AUDIO ENGINE & RADIO GTA ===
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
renderer.toneMappingExposure = 1.3;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1e293b, 0.0022);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 800);

// === SKY DOME GRADIENT ===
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

// === LIGHTING (BRIGHT DAY & WELL-LIT NIGHT CITY) ===
const hemiLight = new THREE.HemisphereLight(0xfef3c7, 0x334155, 1.05);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffedd5, 1.75);
sunLight.position.set(140, 180, 100);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.bias = -0.0004;
const d = 160;
Object.assign(sunLight.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 10, far: 450 });
scene.add(sunLight);

// Cahaya Penerangan Kota Malam Dinamis
const cityAmbientFollow = new THREE.PointLight(0x93c5fd, 1.4, 130);
cityAmbientFollow.position.set(0, 30, 0);
scene.add(cityAmbientFollow);

const streetFillLight = new THREE.PointLight(0xfef08a, 1.0, 85);
streetFillLight.position.set(0, 16, 0);
scene.add(streetFillLight);

// === ASPHALT, SIDEWALK & CROSSWALK ===
function createAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#181b22';
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 25000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }

  ctx.fillStyle = '#64748b';
  ctx.fillRect(150, 150, 724, 724);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  for (let g = 150; g <= 874; g += 36) {
    ctx.beginPath(); ctx.moveTo(g, 150); ctx.lineTo(g, 874); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(150, g); ctx.lineTo(874, g); ctx.stroke();
  }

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

// === POHON PALEM & LAMPU JALAN ===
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

  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  glow.position.set(-1.45, 7.0, 0);

  lamp.add(pole, arm, glow);
  lamp.position.set(x, 0, z);
  scene.add(lamp);
}

// === GEDUNG MODERN & COLLISION BOXES ===
const colliders = []; // Menyimpan semua kotak tembok/gedung/podium agar tidak tembus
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
      ctx.fillStyle = r > 0.55 ? litHex : r > 0.22 ? '#1e293b' : '#090d16';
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

    // Sisakan area terbuka untuk Alun-Alun (0,0), Garasi (55,0), dan Toko Senjata (-55,0)
    if (gz === 0 && (gx === 0 || gx === 1 || gx === -1)) continue;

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

    const podiumW = w + 1.6;
    const podiumD = d + 1.6;
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(podiumW, 5, podiumD),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 })
    );
    podium.position.y = 2.5;
    podium.castShadow = true;
    podium.receiveShadow = true;
    bGroup.add(podium);

    if (h > 52) {
      const neonSign = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.75, 2.5, 0.6),
        new THREE.MeshBasicMaterial({ color: neonColors[Math.abs(gx + gz) % neonColors.length] })
      );
      neonSign.position.set(0, h - 3, d / 2 + 0.35);
      bGroup.add(neonSign);
    }

    bGroup.position.set(cx, 0, cz);
    scene.add(bGroup);

    // Daftarkan ukuran podium penuh sebagai collider padat
    colliders.push({ x: cx, z: cz, hw: podiumW / 2, hd: podiumD / 2 });
  }
}

// === ZONA GARASI MODIFIKASI & TOKO SENJATA ===
function createZoneMarker(x, z, colorHex, labelText) {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.8, 3.6, 36),
    new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, 3.4, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
  );
  pillar.position.y = 1.7;

  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fillRect(16, 16, 480, 96);
  ctx.strokeStyle = '#' + colorHex.toString(16).padStart(6, '0');
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, 480, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(labelText, 256, 76);

  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
  sprite.position.set(0, 4.6, 0);
  sprite.scale.set(7.8, 2.0, 1);

  group.add(ring, pillar, sprite);
  group.position.set(x, 0, z);
  scene.add(group);
  return group;
}

const garageZone = createZoneMarker(55, 0, 0xc084fc, 'BENGKEL MOBIL [B]');
const gunShopZone = createZoneMarker(-55, 0, 0xf97316, 'TOKO SENJATA [B]');

// === KARAKTER MANUSIA ORGANIK (SENDI LUTUT, SIKU, PINGGUL & ANIMASI HALUS) ===
function createRealisticCharacter(shirtColor, pantsColor = 0x1e293b, hasSunglasses = false) {
  const char = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0ac69, roughness: 0.55 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.5 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.65 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

  const bodyPivot = new THREE.Group();
  char.add(bodyPivot);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.95, 16), shirtMat);
  torso.position.y = 1.38;
  torso.scale.set(1.15, 1, 0.72);
  torso.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 20), skinMat);
  head.position.y = 2.12;
  head.scale.set(0.92, 1.08, 0.96);
  head.castShadow = true;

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
    bodyPivot.add(glasses);
  }

  function makeLimbWithJoint(rTop, rMid, rBot, len, matTop, matBot) {
    const upperPivot = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rMid, len * 0.52, 12), matTop);
    upper.position.y = -len * 0.26;
    upper.castShadow = true;

    const lowerPivot = new THREE.Group();
    lowerPivot.position.y = -len * 0.52;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(rMid, rBot, len * 0.5, 12), matBot);
    lower.position.y = -len * 0.25;
    lower.castShadow = true;

    lowerPivot.add(lower);
    upperPivot.add(upper, lowerPivot);
    return { upperPivot, lowerPivot };
  }

  const leftArm = makeLimbWithJoint(0.095, 0.08, 0.07, 0.8, shirtMat, skinMat);
  leftArm.upperPivot.position.set(-0.42, 1.78, 0);

  const rightArm = makeLimbWithJoint(0.095, 0.08, 0.07, 0.8, shirtMat, skinMat);
  rightArm.upperPivot.position.set(0.42, 1.78, 0);

  const gun = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.15, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.85, roughness: 0.2 })
  );
  gun.position.set(0, -0.38, -0.15);
  rightArm.lowerPivot.add(gun);

  const leftLeg = makeLimbWithJoint(0.135, 0.115, 0.095, 0.88, pantsMat, pantsMat);
  leftLeg.upperPivot.position.set(-0.17, 0.92, 0);

  const rightLeg = makeLimbWithJoint(0.135, 0.115, 0.095, 0.88, pantsMat, pantsMat);
  rightLeg.upperPivot.position.set(0.17, 0.92, 0);

  const shoeGeo = new THREE.BoxGeometry(0.2, 0.12, 0.34);
  const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
  lShoe.position.set(0, -0.44, -0.05);
  leftLeg.lowerPivot.add(lShoe);

  const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rShoe.position.set(0, -0.44, -0.05);
  rightLeg.lowerPivot.add(rShoe);

  bodyPivot.add(torso, head, hair, leftArm.upperPivot, rightArm.upperPivot, leftLeg.upperPivot, rightLeg.upperPivot);
  char.userData = { bodyPivot, head, leftLeg, rightLeg, leftArm, rightArm, gun };
  return char;
}

const player = createRealisticCharacter(0x0284c7, 0x0f172a, true);
player.position.set(0, 0, 6);
scene.add(player);

// === PANAH PENUNJUK ARAH MISI 3D ===
const navArrow = new THREE.Mesh(
  new THREE.ConeGeometry(0.28, 0.7, 4),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
navArrow.rotation.x = Math.PI / 2;
scene.add(navArrow);

// === MOBIL SPORT AERODINAMIS ALA GTA ===
function createGTASportsCar(paintColor, isPolice = false) {
  const car = new THREE.Group();
  const bodyRollGroup = new THREE.Group();
  car.add(bodyRollGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: 0.72,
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

  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.58, 4.75), paintMat);
  lowerBody.position.y = 0.62;
  lowerBody.castShadow = true;

  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.24, 1.55), paintMat);
  hood.position.set(0, 0.92, -1.45);
  hood.rotation.x = 0.08;
  hood.castShadow = true;

  const cabinGeo = new THREE.CylinderGeometry(1.15, 1.55, 0.65, 4);
  cabinGeo.rotateY(Math.PI / 4);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.scale.set(1.15, 1, 1.45);
  cabin.position.set(0, 1.22, 0.05);
  cabin.castShadow = true;

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.08, 1.5),
    isPolice ? new THREE.MeshStandardMaterial({ color: 0xffffff }) : paintMat
  );
  roof.position.set(0, 1.54, 0.1);

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 4.88), trimMat);
  splitter.position.y = 0.34;

  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.08, 0.36), trimMat);
  wing.position.set(0, 1.24, 2.15);
  const strut1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.2), trimMat);
  strut1.position.set(-0.7, 1.06, 2.15);
  const strut2 = strut1.clone();
  strut2.position.x = 0.7;

  const hlMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.1), hlMat);
  hlL.position.set(-0.74, 0.76, -2.38);
  const hlR = hlL.clone();
  hlR.position.x = 0.74;

  const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
  const tlBar = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.14, 0.08), tlMat);
  tlBar.position.set(0, 0.82, 2.38);

  bodyRollGroup.add(lowerBody, hood, cabin, roof, splitter, wing, strut1, strut2, hlL, hlR, tlBar);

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

  const spot = new THREE.SpotLight(0xfffbeb, 2.8, 60, Math.PI / 4.5, 0.4);
  spot.position.set(0, 1.0, -2.3);
  spot.target.position.set(0, 0, -16);
  car.add(spot, spot.target);

  if (isPolice) {
    const sR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
    sR.position.set(-0.38, 1.64, 0.1);
    const sB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0x0088ff }));
    sB.position.set(0.38, 1.64, 0.1);
    bodyRollGroup.add(sR, sB);
  }

  car.userData = { wheels, bodyRollGroup, paintMat };
  return car;
}

const playerCar = createGTASportsCar(0xdc2626, false);
playerCar.position.set(5.5, 0, -2);
scene.add(playerCar);

const policeCar = createGTASportsCar(0x090d16, true);
policeCar.position.set(-110, 0, -110);
scene.add(policeCar);

// === MOBIL LALU LINTAS ===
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

// === NPC WARGA & ANGGOTA GENG MUSUH ===
const npcs = [];
const npcShirts = [0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x14b8a6];
for (let i = 0; i < 18; i++) {
  const npc = createRealisticCharacter(npcShirts[i % npcShirts.length], 0x334155, i % 3 === 0);
  npc.position.set((Math.random() - 0.5) * 300, 0, (Math.random() - 0.5) * 300);
  npc.userData = { ...npc.userData, angle: Math.random() * Math.PI * 2, alive: true, step: Math.random() * 10, isEnemy: false };
  scene.add(npc);
  npcs.push(npc);
}

const gangEnemies = [];
function spawnGangSquad(cx, cz, count = 4) {
  gangEnemies.forEach(g => scene.remove(g));
  gangEnemies.length = 0;
  for (let i = 0; i < count; i++) {
    const enemy = createRealisticCharacter(0xdc2626, 0x090d16, true);
    enemy.position.set(cx + (Math.random() - 0.5) * 14, 0, cz + (Math.random() - 0.5) * 14);
    enemy.userData = { ...enemy.userData, hp: 2, alive: true, step: Math.random() * 5 };
    scene.add(enemy);
    gangEnemies.push(enemy);
  }
}

// === SISTEM MISI BERTINGKAT (STORY MODE) ===
const missions = [
  {
    level: 1,
    type: 'delivery',
    title: 'MISI 1: KURIR KILAT KOTA',
    desc: 'Antar paket rahasia ke checkpoint biru sebelum waktu habis!',
    reward: 300000,
    timeLimit: 45
  },
  {
    level: 2,
    type: 'gang',
    title: 'MISI 2: PEMBERSIHAN GENG MERAH',
    desc: 'Habisi 4 anggota geng berbaju merah di titik biru!',
    reward: 500000,
    timeLimit: 65
  },
  {
    level: 3,
    type: 'escape',
    title: 'MISI 3: LOLOS DARI KEJARAN POLISI',
    desc: 'Polisi mengejar (★3)! Capai titik aman biru untuk hilangkan jejak!',
    reward: 650000,
    timeLimit: 55
  }
];
let currentMissionIdx = 0;
let missionTimer = missions[0].timeLimit;

const targetGroup = new THREE.Group();
const targetRing = new THREE.Mesh(
  new THREE.TorusGeometry(2.5, 0.24, 16, 36),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
targetRing.rotation.x = Math.PI / 2;
targetGroup.add(targetRing);
scene.add(targetGroup);

function startNewMission() {
  const m = missions[currentMissionIdx % missions.length];
  missionTimer = m.timeLimit;
  const tx = (Math.floor(Math.random() * 7) - 3) * 55;
  const tz = (Math.floor(Math.random() * 7) - 3) * 55;
  targetGroup.position.set(tx === 0 ? 55 : tx, 0, tz === 0 ? 55 : tz);

  if (m.type === 'gang') {
    spawnGangSquad(targetGroup.position.x, targetGroup.position.z, 4);
  } else if (m.type === 'escape') {
    state.wanted = 3;
    updateHUD();
  }

  document.getElementById('mission-text').innerHTML =
    `<b>${m.title} (+Rp ${m.reward.toLocaleString('id-ID')})</b><br>${m.desc}<br><span style="color:#facc15">Sisa Waktu: <b id="m-timer">${missionTimer}</b> dtk</span>`;
}

// === PARTIKEL DRIFT, NITRO & PERCIKAN ===
const bullets = [];
const particles = [];

function spawnParticle(pos, color, size, velVec, life = 26, grow = false) {
  const p = new THREE.Mesh(
    new THREE.SphereGeometry(size, 7, 7),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78 })
  );
  p.position.copy(pos);
  p.userData = { vel: velVec, life, grow };
  scene.add(p);
  particles.push(p);
}

function spawnSparks(pos, color = 0xfacc15) {
  for (let i = 0; i < 8; i++) {
    spawnParticle(
      pos,
      color,
      0.11,
      new THREE.Vector3((Math.random() - 0.5) * 0.4, Math.random() * 0.35, (Math.random() - 0.5) * 0.4),
      22,
      false
    );
  }
}

function spawnTireSmoke(carObj) {
  [-0.95, 0.95].forEach(offsetX => {
    const worldWheelPos = new THREE.Vector3(offsetX, 0.25, 1.55).applyMatrix4(carObj.matrixWorld);
    spawnParticle(
      worldWheelPos,
      0xe2e8f0,
      0.24,
      new THREE.Vector3((Math.random() - 0.5) * 0.08, 0.05 + Math.random() * 0.05, (Math.random() - 0.5) * 0.08),
      28,
      true
    );
  });
}

function spawnNitroFlame(carObj) {
  [-0.55, 0.55].forEach(offsetX => {
    const exhaustPos = new THREE.Vector3(offsetX, 0.45, 2.4).applyMatrix4(carObj.matrixWorld);
    spawnParticle(
      exhaustPos,
      0x38bdf8,
      0.16,
      new THREE.Vector3((Math.random() - 0.5) * 0.05, 0.02, (Math.random() - 0.5) * 0.05),
      10,
      false
    );
  });
}

// === GAME STATE ===
let state = {
  money: 500000,
  health: 100,
  armor: 100,
  wanted: 0,
  inCar: false,
  carSpeed: 0,
  carHeading: 0,
  driftAngle: 0,
  engineLevel: 1,
  hasNitro: false,
  weaponType: 'pistol',
  lastShot: 0,
  camYaw: 0,
  walkCycle: 0,
  idleCycle: 0,
  gameTime: 16.5,
  dead: false,
  menuOpen: false,
  radioIdx: 0
};

// === HUD TAMBAHAN: SPEEDOMETER, RADIO & TOMBOL AKSI BENGKEL/TOKO ===
const extraHud = document.createElement('div');
extraHud.style.cssText = `
  position: fixed; bottom: 24px; right: 26px; display: flex; flex-direction: column;
  align-items: flex-end; gap: 8px; z-index: 15; pointer-events: auto;
`;
extraHud.innerHTML = `
  <button id="action-zone-btn" style="display:none; padding:10px 18px; border-radius:10px; border:2px solid #facc15; background:#0f172a; color:#facc15; font-weight:800; cursor:pointer; box-shadow:0 0 15px rgba(250,204,21,0.4);">BUKA MENU [B]</button>
  <div id="radio-box" style="background:rgba(15,23,42,0.82); border:1px solid rgba(255,255,255,0.15); color:#38bdf8; padding:6px 14px; border-radius:8px; font-size:0.82rem; font-weight:bold; pointer-events:none;">RADIO [Q]: OFF</div>
  <div id="speedo-box" style="display:none; background:rgba(15,23,42,0.85); border:1px solid rgba(255,255,255,0.15); color:#f8fafc; padding:8px 16px; border-radius:8px; font-size:1.1rem; font-weight:900; pointer-events:none;">0 KM/H</div>
`;
document.body.appendChild(extraHud);

const radioStations = ['OFF', 'VICE CITY SYNTHWAVE', 'LOS SANTOS HIP-HOP', 'MERDEKA ROCK FM'];
let radioInterval = null;
function cycleRadio() {
  state.radioIdx = (state.radioIdx + 1) % radioStations.length;
  const name = radioStations[state.radioIdx];
  document.getElementById('radio-box').textContent = `RADIO [Q]: ${name}`;
  if (radioInterval) clearInterval(radioInterval);
  if (state.radioIdx > 0) {
    const notes = state.radioIdx === 1 ? [220, 261, 329, 392] : state.radioIdx === 2 ? [146, 174, 196, 146] : [196, 246, 293, 392];
    let step = 0;
    radioInterval = setInterval(() => {
      if (!state.dead && !state.menuOpen) {
        playTone(notes[step % notes.length], state.radioIdx === 1 ? 'triangle' : 'sine', 0.22, 0.03);
        step++;
      }
    }, 350);
  }
}

// === OVERLAY MENU BENGKEL MOBIL & TOKO SENJATA ===
const shopOverlay = document.createElement('div');
shopOverlay.style.cssText = `
  position: fixed; inset: 0; background: rgba(9, 13, 22, 0.85); backdrop-filter: blur(8px);
  display: none; align-items: center; justify-content: center; z-index: 40; color: #f8fafc;
`;
document.body.appendChild(shopOverlay);

function closeShopMenu() {
  shopOverlay.style.display = 'none';
  state.menuOpen = false;
  canvas.requestPointerLock();
}

function openGarageMenu() {
  state.menuOpen = true;
  document.exitPointerLock();
  shopOverlay.style.display = 'flex';
  shopOverlay.innerHTML = `
    <div style="background:#0f172a; border:2px solid #c084fc; border-radius:14px; padding:24px; width:390px; box-shadow:0 0 30px rgba(192,132,252,0.35);">
      <h2 style="color:#c084fc; margin-bottom:6px;">BENGKEL MODIFIKASI MOBIL</h2>
      <p style="font-size:0.85rem; color:#94a3b8; margin-bottom:16px;">Mesin Lv.${state.engineLevel} | Nitro: ${state.hasNitro ? 'AKTIF' : 'BELUM'} | Saldo: <b style="color:#4ade80">Rp ${state.money.toLocaleString('id-ID')}</b></p>
      <div style="display:flex; flex-direction:column; gap:10px;">
        <button onclick="buyCarUpgrade('engine')" style="padding:10px; border-radius:8px; border:none; background:#7e22ce; color:white; font-weight:bold; cursor:pointer;">Upgrade Mesin Lv.${state.engineLevel + 1} (Rp 150.000)</button>
        <button onclick="buyCarUpgrade('nitro')" style="padding:10px; border-radius:8px; border:none; background:#0284c7; color:white; font-weight:bold; cursor:pointer;">Pasang Turbo Nitro [SHIFT] (Rp 200.000)</button>
        <button onclick="buyCarUpgrade('repair')" style="padding:10px; border-radius:8px; border:none; background:#16a34a; color:white; font-weight:bold; cursor:pointer;">Perbaiki Mobil & Full Armor (Rp 75.000)</button>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:4px;">
          <button onclick="paintCar(0xdc2626)" style="padding:8px; border-radius:6px; border:none; background:#dc2626; color:white; font-weight:bold; cursor:pointer;">Cat Merah (50rb)</button>
          <button onclick="paintCar(0x2563eb)" style="padding:8px; border-radius:6px; border:none; background:#2563eb; color:white; font-weight:bold; cursor:pointer;">Cat Biru (50rb)</button>
          <button onclick="paintCar(0xeab308)" style="padding:8px; border-radius:6px; border:none; background:#ca8a04; color:white; font-weight:bold; cursor:pointer;">Cat Emas (50rb)</button>
          <button onclick="paintCar(0x111827)" style="padding:8px; border-radius:6px; border:1px solid #475569; background:#111827; color:white; font-weight:bold; cursor:pointer;">Cat Hitam (50rb)</button>
        </div>
        <button onclick="closeShopMenu()" style="margin-top:10px; padding:10px; border-radius:8px; border:1px solid #475569; background:transparent; color:#cbd5e1; cursor:pointer;">Tutup Bengkel [ESC]</button>
      </div>
    </div>
  `;
}

function openGunShopMenu() {
  state.menuOpen = true;
  document.exitPointerLock();
  shopOverlay.style.display = 'flex';
  shopOverlay.innerHTML = `
    <div style="background:#0f172a; border:2px solid #f97316; border-radius:14px; padding:24px; width:390px; box-shadow:0 0 30px rgba(249,115,22,0.35);">
      <h2 style="color:#f97316; margin-bottom:6px;">AMMU-NATION (TOKO SENJATA)</h2>
      <p style="font-size:0.85rem; color:#94a3b8; margin-bottom:16px;">Senjata Aktif: <b>${state.weaponType.toUpperCase()}</b> | Saldo: <b style="color:#4ade80">Rp ${state.money.toLocaleString('id-ID')}</b></p>
      <div style="display:flex; flex-direction:column; gap:10px;">
        <button onclick="buyWeapon('smg', 200000)" style="padding:10px; border-radius:8px; border:none; background:#ea580c; color:white; font-weight:bold; cursor:pointer;">Beli SMG Rapid-Fire (Rp 200.000)</button>
        <button onclick="buyWeapon('shotgun', 350000)" style="padding:10px; border-radius:8px; border:none; background:#dc2626; color:white; font-weight:bold; cursor:pointer;">Beli Shotgun 5-Peluru (Rp 350.000)</button>
        <button onclick="buyWeapon('sniper', 450000)" style="padding:10px; border-radius:8px; border:none; background:#7c3aed; color:white; font-weight:bold; cursor:pointer;">Beli Laser Railgun (Rp 450.000)</button>
        <button onclick="buyWeapon('medkit', 100000)" style="padding:10px; border-radius:8px; border:none; background:#16a34a; color:white; font-weight:bold; cursor:pointer;">Full Health & Kevlar Armor (Rp 100.000)</button>
        <button onclick="closeShopMenu()" style="margin-top:10px; padding:10px; border-radius:8px; border:1px solid #475569; background:transparent; color:#cbd5e1; cursor:pointer;">Keluar Toko [ESC]</button>
      </div>
    </div>
  `;
}

window.buyCarUpgrade = (type) => {
  if (type === 'engine' && state.money >= 150000) {
    state.money -= 150000;
    state.engineLevel++;
    playTone(520, 'sine', 0.2);
  } else if (type === 'nitro' && state.money >= 200000 && !state.hasNitro) {
    state.money -= 200000;
    state.hasNitro = true;
    playTone(620, 'sine', 0.25);
  } else if (type === 'repair' && state.money >= 75000) {
    state.money -= 75000;
    state.health = 100;
    state.armor = 100;
    playTone(520, 'sine', 0.2);
  }
  updateHUD();
  openGarageMenu();
};

window.paintCar = (hex) => {
  if (state.money >= 50000) {
    state.money -= 50000;
    playerCar.userData.paintMat.color.setHex(hex);
    playTone(620, 'sine', 0.15);
    updateHUD();
    openGarageMenu();
  }
};

window.buyWeapon = (wType, cost) => {
  if (state.money < cost) return;
  state.money -= cost;
  if (wType === 'medkit') {
    state.health = 100;
    state.armor = 100;
  } else {
    state.weaponType = wType;
    player.userData.gun.scale.set(1.25, 1.25, wType === 'sniper' ? 2.6 : wType === 'shotgun' ? 2.0 : 1.5);
  }
  playTone(640, 'square', 0.18);
  updateHUD();
  openGunShopMenu();
};
window.closeShopMenu = closeShopMenu;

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
let mouseDown = false;
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Escape' && state.menuOpen) closeShopMenu();
  if (e.code === 'KeyQ' && !state.dead && !state.menuOpen) cycleRadio();

  if (e.code === 'KeyB' && !state.dead && !state.menuOpen) {
    const activePos = state.inCar ? playerCar.position : player.position;
    if (activePos.distanceTo(garageZone.position) < 7.0) openGarageMenu();
    else if (activePos.distanceTo(gunShopZone.position) < 7.0) openGunShopMenu();
  }

  if (e.code === 'KeyF' && !state.dead && !state.menuOpen) {
    if (!state.inCar && player.position.distanceTo(playerCar.position) < 4.8) {
      state.inCar = true;
      state.carHeading = playerCar.rotation.y;
      player.visible = false;
      playTone(220, 'sawtooth', 0.25, 0.08);
    } else if (state.inCar) {
      state.inCar = false;
      player.visible = true;
      player.position.copy(playerCar.position).add(new THREE.Vector3(2.8, 0, 0));
    }
  }
  if (e.code === 'KeyR' && !state.dead && !state.menuOpen) {
    player.position.set(0, 0, 6);
    playerCar.position.set(5.5, 0, -2);
    state.carSpeed = 0;
  }
});
window.addEventListener('keyup', (e) => (keys[e.code] = false));
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas && !state.menuOpen) state.camYaw -= e.movementX * 0.003;
});

function fireWeapon() {
  const now = Date.now();
  const cooldown = state.weaponType === 'smg' ? 110 : state.weaponType === 'shotgun' ? 520 : state.weaponType === 'sniper' ? 400 : 260;
  if (now - state.lastShot < cooldown) return;
  state.lastShot = now;

  playTone(state.weaponType === 'sniper' ? 880 : state.weaponType === 'shotgun' ? 220 : 580, 'square', 0.09, 0.08);
  player.userData.rightArm.upperPivot.rotation.x = Math.PI / 2.2;
  player.userData.rightArm.lowerPivot.rotation.x = 0.2;

  const pellets = state.weaponType === 'shotgun' ? 5 : 1;
  for (let p = 0; p < pellets; p++) {
    const spread = state.weaponType === 'shotgun' ? (p - 2) * 0.08 : 0;
    const bullet = new THREE.Mesh(
      new THREE.SphereGeometry(state.weaponType === 'sniper' ? 0.2 : 0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: state.weaponType === 'sniper' ? 0x38bdf8 : 0xfacc15 })
    );
    bullet.position.copy(player.position).add(new THREE.Vector3(0, 1.5, 0));
    const angle = state.camYaw + spread;
    const dir = new THREE.Vector3(-Math.sin(angle), 0, -Math.cos(angle)).normalize();
    bullet.userData = {
      vel: dir.multiplyScalar(state.weaponType === 'sniper' ? 4.5 : 2.8),
      life: state.weaponType === 'sniper' ? 80 : 55,
      dmg: state.weaponType === 'sniper' ? 3 : 1
    };
    scene.add(bullet);
    bullets.push(bullet);
  }
}

canvas.addEventListener('mousedown', (e) => {
  if (state.menuOpen) return;
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock();
    return;
  }
  if (e.button === 0 && !state.dead && !state.inCar) {
    mouseDown = true;
    fireWeapon();
  }
});
window.addEventListener('mouseup', () => (mouseDown = false));

// === SISTEM ANTI TEMBUS TEMBOK (SLIDING AABB COLLISION + WORLD BOUNDS) ===
function resolveWallCollision(currentPos, desiredPos, radius) {
  const result = desiredPos.clone();

  // Batas tepi kota agar tidak jatuh keluar peta
  const mapLimit = 355;
  result.x = Math.max(-mapLimit, Math.min(mapLimit, result.x));
  result.z = Math.max(-mapLimit, Math.min(mapLimit, result.z));

  for (const box of colliders) {
    const minX = box.x - box.hw - radius;
    const maxX = box.x + box.hw + radius;
    const minZ = box.z - box.hd - radius;
    const maxZ = box.z + box.hd + radius;

    if (result.x > minX && result.x < maxX && result.z > minZ && result.z < maxZ) {
      // Hitung penetrasi terdekat pada sumbu X atau Z agar bisa sliding mulus di sepanjang tembok
      const penLeft = Math.abs(result.x - minX);
      const penRight = Math.abs(maxX - result.x);
      const penTop = Math.abs(result.z - minZ);
      const penBottom = Math.abs(maxZ - result.z);
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);

      if (minPen === penLeft) result.x = minX;
      else if (minPen === penRight) result.x = maxX;
      else if (minPen === penTop) result.z = minZ;
      else result.z = maxZ;
    }
  }
  return result;
}

function pointHitsWall(pos) {
  for (const box of colliders) {
    if (Math.abs(pos.x - box.x) < box.hw && Math.abs(pos.z - box.z) < box.hd) return true;
  }
  return false;
}

const radarCtx = document.getElementById('radar').getContext('2d');
function drawRadar(activePos) {
  radarCtx.fillStyle = '#090d16';
  radarCtx.fillRect(0, 0, 150, 150);
  const scale = 0.4, cx = 75, cy = 75;

  // Bengkel (Ungu) & Toko Senjata (Oranye)
  radarCtx.fillStyle = '#c084fc';
  radarCtx.fillRect(cx + (garageZone.position.x - activePos.x) * scale - 4, cy + (garageZone.position.z - activePos.z) * scale - 4, 8, 8);
  radarCtx.fillStyle = '#f97316';
  radarCtx.fillRect(cx + (gunShopZone.position.x - activePos.x) * scale - 4, cy + (gunShopZone.position.z - activePos.z) * scale - 4, 8, 8);

  // Target Misi (Biru)
  radarCtx.fillStyle = '#38bdf8';
  radarCtx.beginPath();
  radarCtx.arc(cx + (targetGroup.position.x - activePos.x) * scale, cy + (targetGroup.position.z - activePos.z) * scale, 5, 0, Math.PI * 2);
  radarCtx.fill();

  // Musuh Geng (Merah)
  radarCtx.fillStyle = '#ef4444';
  gangEnemies.forEach(g => {
    if (g.userData.alive) radarCtx.fillRect(cx + (g.position.x - activePos.x) * scale - 2, cy + (g.position.z - activePos.z) * scale - 2, 4, 4);
  });

  // Polisi
  if (state.wanted > 0) {
    radarCtx.fillStyle = Date.now() % 350 < 175 ? '#ef4444' : '#3b82f6';
    radarCtx.beginPath();
    radarCtx.arc(cx + (policeCar.position.x - activePos.x) * scale, cy + (policeCar.position.z - activePos.z) * scale, 4.5, 0, Math.PI * 2);
    radarCtx.fill();
  }

  radarCtx.fillStyle = '#ffffff';
  radarCtx.beginPath();
  radarCtx.arc(cx, cy, 4, 0, Math.PI * 2);
  radarCtx.fill();
}

startNewMission();

setInterval(() => {
  if (state.dead || state.menuOpen) return;
  missionTimer--;
  const el = document.getElementById('m-timer');
  if (el) el.textContent = Math.max(0, missionTimer);
  if (missionTimer <= 0) startNewMission();
}, 1000);

function animate() {
  requestAnimationFrame(animate);
  if (state.dead) return;

  if (mouseDown && state.weaponType === 'smg' && !state.inCar && !state.menuOpen) fireWeapon();

  // Siklus Waktu & Pencahayaan Malam Kota Terang
  state.gameTime = (state.gameTime + 0.001) % 24;
  const hrs = Math.floor(state.gameTime);
  const mins = Math.floor((state.gameTime % 1) * 60);
  document.getElementById('clock').textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

  if (hrs >= 19 || hrs <= 5) {
    skyMat.uniforms.topColor.value.setHex(0x0f172a);
    skyMat.uniforms.bottomColor.value.setHex(0x1e293b);
    scene.fog.color.setHex(0x111827);
    sunLight.intensity = 0.55;
    cityAmbientFollow.intensity = 1.65;
    streetFillLight.intensity = 1.25;
  } else if (hrs >= 16) {
    skyMat.uniforms.topColor.value.setHex(0x1d4ed8);
    skyMat.uniforms.bottomColor.value.setHex(0xf97316);
    scene.fog.color.setHex(0x334155);
    sunLight.intensity = 1.4;
    cityAmbientFollow.intensity = 0.6;
    streetFillLight.intensity = 0.5;
  } else {
    skyMat.uniforms.topColor.value.setHex(0x0369a1);
    skyMat.uniforms.bottomColor.value.setHex(0xbae6fd);
    scene.fog.color.setHex(0x38bdf8);
    sunLight.intensity = 1.75;
    cityAmbientFollow.intensity = 0.25;
    streetFillLight.intensity = 0.2;
  }

  targetRing.rotation.z += 0.04;
  targetRing.position.y = 0.45 + Math.sin(Date.now() * 0.005) * 0.18;

  // Lalu Lintas
  trafficCars.forEach(tc => {
    tc.position.z -= tc.userData.speed;
    tc.userData.wheels.forEach(w => (w.rotation.x -= tc.userData.speed * 0.7));
    if (tc.position.z < -340) tc.position.z = 340;
  });

  // === KONTROL MOBIL + DRIFT + NITRO + ANTI TEMBUS TEMBOK ===
  const speedoEl = document.getElementById('speedo-box');
  if (state.inCar && !state.menuOpen) {
    speedoEl.style.display = 'block';
    const engineBonus = (state.engineLevel - 1) * 0.22;
    const nitroActive = state.hasNitro && keys['ShiftLeft'] && keys['KeyW'];
    const maxSpd = (nitroActive ? 1.85 : keys['ShiftLeft'] ? 1.45 : 1.08) + engineBonus;
    const isDrifting = keys['Space'] && Math.abs(state.carSpeed) > 0.4;

    if (keys['KeyW']) state.carSpeed = Math.min(state.carSpeed + 0.036 + engineBonus * 0.02, maxSpd);
    else if (keys['KeyS']) state.carSpeed = Math.max(state.carSpeed - 0.036, -0.45);
    else state.carSpeed *= isDrifting ? 0.985 : 0.96;

    if (nitroActive) spawnNitroFlame(playerCar);
    speedoEl.textContent = `${Math.round(Math.abs(state.carSpeed) * 145)} KM/H`;

    playerCar.userData.wheels.forEach(w => (w.rotation.x -= state.carSpeed * 0.85));

    let steerInput = 0;
    if (Math.abs(state.carSpeed) > 0.02) {
      const dir = state.carSpeed > 0 ? 1 : -1;
      const turnRate = isDrifting ? 0.06 : 0.038;
      if (keys['KeyA']) { state.carHeading += turnRate * dir; steerInput = 1; }
      if (keys['KeyD']) { state.carHeading -= turnRate * dir; steerInput = -1; }
    }

    const targetDrift = isDrifting ? steerInput * 0.4 : 0;
    state.driftAngle += (targetDrift - state.driftAngle) * 0.15;
    playerCar.rotation.y = state.carHeading + state.driftAngle;
    playerCar.userData.bodyRollGroup.rotation.z = -steerInput * Math.min(Math.abs(state.carSpeed), 1) * 0.09;

    if (isDrifting && steerInput !== 0) {
      spawnTireSmoke(playerCar);
      if (Math.random() < 0.35) playTone(160, 'sawtooth', 0.08, 0.03);
    }

    const desiredPos = playerCar.position.clone();
    desiredPos.x -= Math.sin(state.carHeading) * state.carSpeed;
    desiredPos.z -= Math.cos(state.carHeading) * state.carSpeed;

    const resolvedPos = resolveWallCollision(playerCar.position, desiredPos, 1.9);
    if (resolvedPos.distanceTo(desiredPos) > 0.05) {
      spawnSparks(resolvedPos, 0xf97316);
      state.carSpeed *= 0.65;
    }
    playerCar.position.copy(resolvedPos);
    player.position.copy(playerCar.position);
  } else if (!state.menuOpen) {
    speedoEl.style.display = 'none';
    const move = new THREE.Vector3();
    if (keys['KeyW']) move.z -= 1;
    if (keys['KeyS']) move.z += 1;
    if (keys['KeyA']) move.x -= 1;
    if (keys['KeyD']) move.x += 1;

    if (move.length() > 0) {
      const isSprint = keys['ShiftLeft'];
      const spd = isSprint ? 0.38 : 0.22;
      move.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), state.camYaw);
      const desiredPos = player.position.clone().addScaledVector(move, spd);
      player.position.copy(resolveWallCollision(player.position, desiredPos, 0.65));

      player.rotation.y = Math.atan2(-move.x, -move.z);

      state.walkCycle += isSprint ? 0.34 : 0.22;
      const swing = Math.sin(state.walkCycle) * (isSprint ? 0.85 : 0.58);

      player.userData.leftLeg.upperPivot.rotation.x = swing;
      player.userData.leftLeg.lowerPivot.rotation.x = Math.max(0, -swing) * 0.9;
      player.userData.rightLeg.upperPivot.rotation.x = -swing;
      player.userData.rightLeg.lowerPivot.rotation.x = Math.max(0, swing) * 0.9;

      player.userData.leftArm.upperPivot.rotation.x = -swing * 0.75;
      player.userData.leftArm.lowerPivot.rotation.x = -0.35;
      player.userData.rightArm.upperPivot.rotation.x = swing * 0.5;

      player.userData.bodyPivot.rotation.x = isSprint ? -0.14 : -0.05;
      player.userData.bodyPivot.position.y = Math.abs(Math.cos(state.walkCycle)) * 0.08;
    } else {
      state.idleCycle += 0.04;
      player.userData.bodyPivot.position.y = Math.sin(state.idleCycle) * 0.025;
      player.userData.bodyPivot.rotation.x *= 0.85;
      player.userData.head.rotation.y = Math.sin(state.idleCycle * 0.5) * 0.18;

      player.userData.leftLeg.upperPivot.rotation.x *= 0.8;
      player.userData.leftLeg.lowerPivot.rotation.x *= 0.8;
      player.userData.rightLeg.upperPivot.rotation.x *= 0.8;
      player.userData.rightLeg.lowerPivot.rotation.x *= 0.8;
      player.userData.leftArm.upperPivot.rotation.x *= 0.8;
      player.userData.rightArm.upperPivot.rotation.x *= 0.85;
    }
  }

  // Update Peluru & Partikel
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.position.add(b.userData.vel);
    b.userData.life--;

    if (pointHitsWall(b.position)) {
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

    gangEnemies.forEach(g => {
      if (g.userData.alive && b.position.distanceTo(g.position.clone().add(new THREE.Vector3(0, 1.3, 0))) < 1.4) {
        g.userData.hp -= b.userData.dmg;
        spawnSparks(b.position, 0xef4444);
        b.userData.life = 0;
        if (g.userData.hp <= 0) {
          g.userData.alive = false;
          g.rotation.x = Math.PI / 2;
          state.money += 50000;
          updateHUD();
        }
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
    if (p.userData.grow) {
      p.scale.multiplyScalar(1.04);
      p.material.opacity *= 0.94;
    } else {
      p.userData.vel.y -= 0.02;
    }
    p.userData.life--;
    if (p.userData.life <= 0) {
      scene.remove(p);
      particles.splice(i, 1);
    }
  }

  // NPC Warga & Musuh Geng
  npcs.forEach(npc => {
    if (!npc.userData.alive) return;
    const nextNpc = npc.position.clone();
    nextNpc.x += Math.sin(npc.userData.angle) * 0.065;
    nextNpc.z += Math.cos(npc.userData.angle) * 0.065;
    if (!pointHitsWall(nextNpc)) {
      npc.position.copy(nextNpc);
    } else {
      npc.userData.angle += Math.PI * 0.7;
    }
    npc.rotation.y = npc.userData.angle;
    npc.userData.step += 0.14;
    npc.userData.leftLeg.upperPivot.rotation.x = Math.sin(npc.userData.step) * 0.45;
    npc.userData.rightLeg.upperPivot.rotation.x = -Math.sin(npc.userData.step) * 0.45;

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

  const activePos = state.inCar ? playerCar.position : player.position;
  cityAmbientFollow.position.set(activePos.x, 30, activePos.z);
  streetFillLight.position.set(activePos.x, 16, activePos.z);

  // Deteksi Masuk Zona Bengkel / Toko Senjata
  const zoneBtn = document.getElementById('action-zone-btn');
  if (activePos.distanceTo(garageZone.position) < 7.0) {
    zoneBtn.style.display = 'block';
    zoneBtn.textContent = 'BUKA BENGKEL MOBIL [B]';
    zoneBtn.onclick = openGarageMenu;
  } else if (activePos.distanceTo(gunShopZone.position) < 7.0) {
    zoneBtn.style.display = 'block';
    zoneBtn.textContent = 'BUKA TOKO SENJATA [B]';
    zoneBtn.onclick = openGunShopMenu;
  } else {
    zoneBtn.style.display = 'none';
  }

  // AI Geng Musuh Menyerang Pemain
  gangEnemies.forEach(g => {
    if (!g.userData.alive) return;
    const toP = activePos.clone().sub(g.position);
    if (toP.length() < 32 && toP.length() > 3) {
      toP.normalize();
      g.rotation.y = Math.atan2(-toP.x, -toP.z);
      if (Math.random() < 0.015) takeDamage(4);
    }
  });

  // Polisi
  if (state.wanted > 0) {
    const toPlayer = activePos.clone().sub(policeCar.position);
    if (toPlayer.length() > 6.5) {
      toPlayer.normalize();
      const desiredPol = policeCar.position.clone().addScaledVector(toPlayer, 0.38 + state.wanted * 0.06);
      policeCar.position.copy(resolveWallCollision(policeCar.position, desiredPol, 1.9));
      policeCar.rotation.y = Math.atan2(-toPlayer.x, -toPlayer.z);
      policeCar.userData.wheels.forEach(w => (w.rotation.x -= 0.3));
    } else if (Math.random() < 0.03 * state.wanted) {
      takeDamage(5);
    }
  }

  // Panah Penunjuk Arah Misi
  navArrow.position.set(activePos.x, activePos.y + (state.inCar ? 2.6 : 3.0), activePos.z);
  navArrow.lookAt(targetGroup.position.x, navArrow.position.y, targetGroup.position.z);

  // Cek Misi Selesai
  const currentM = missions[currentMissionIdx % missions.length];
  const allGangDefeated = currentM.type !== 'gang' || gangEnemies.every(g => !g.userData.alive);
  if (activePos.distanceTo(targetGroup.position) < 4.2 && allGangDefeated) {
    state.money += currentM.reward;
    if (currentM.type === 'escape') state.wanted = 0;
    currentMissionIdx++;
    playTone(660, 'sine', 0.25, 0.14);
    spawnSparks(targetGroup.position, 0x38bdf8);
    updateHUD();
    startNewMission();
  }

  // Kamera Dinamis
  const dist = state.inCar ? 11.2 : 6.6;
  const height = state.inCar ? 4.4 : 3.2;
  const angle = state.inCar ? state.carHeading + state.camYaw : state.camYaw;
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
