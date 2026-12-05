// === AUDIO ENGINE (WEB AUDIO API) ===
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
renderer.toneMappingExposure = 1.25;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1e293b, 0.0032);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 700);

// === SKY DOME GRADIENT SHADER ===
const skyGeo = new THREE.SphereGeometry(500, 32, 15);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {
    topColor: { value: new THREE.Color(0x0284c7) },
    bottomColor: { value: new THREE.Color(0xfdba74) },
    offset: { value: 20 },
    exponent: { value: 0.6 }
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
const sky = new THREE.Mesh(skyGeo, skyMat);
scene.add(sky);

// === PENCAHAYAAN ===
const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 0.8);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.6);
sunLight.position.set(120, 180, 90);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.bias = -0.0005;
const d = 150;
Object.assign(sunLight.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 10, far: 400 });
scene.add(sunLight);

// === TEKSTUR JALAN, ZEBRA CROSS & TROTOAR ===
function createCityBlockTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const ctx = c.getContext('2d');

  // Aspal
  ctx.fillStyle = '#181b20';
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 18000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }

  // Trotoar Paving Block
  ctx.fillStyle = '#475569';
  ctx.fillRect(140, 140, 744, 744);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(140, 140, 744, 744);

  // Garis Kuning Tengah Jalan
  ctx.fillStyle = '#eab308';
  ctx.fillRect(508, 0, 8, 130);
  ctx.fillRect(508, 894, 8, 130);
  ctx.fillRect(0, 508, 130, 8);
  ctx.fillRect(894, 508, 130, 8);

  // Zebra Cross Putih
  ctx.fillStyle = '#e2e8f0';
  for (let i = 20; i < 120; i += 24) {
    ctx.fillRect(i, 125, 14, 28);
    ctx.fillRect(890 + (i - 20), 125, 14, 28);
    ctx.fillRect(125, i, 28, 14);
    ctx.fillRect(125, 890 + (i - 20), 28, 14);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = 8;
  return tex;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(700, 700),
  new THREE.MeshStandardMaterial({ map: createCityBlockTexture(), roughness: 0.85, metalness: 0.05 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// === BANGUNAN MODERN & DETAIL PERKOTAAN ===
const buildings = [];
const streetLights = [];

function createModernFacade() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 512);

  // Strip kaca vertikal modern
  for (let y = 16; y < 490; y += 28) {
    for (let x = 16; x < 240; x += 32) {
      const lit = Math.random();
      ctx.fillStyle = lit > 0.65 ? '#fef08a' : lit > 0.3 ? '#38bdf8' : '#1e293b';
      ctx.fillRect(x, y, 22, 18);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}
const facadeTex = createModernFacade();

// Pohon & Lampu Jalan
function createTree(x, z) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.38, 2.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 })
  );
  trunk.position.y = 1.3;
  trunk.castShadow = true;

  const crown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.9, 1),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 })
  );
  crown.position.y = 3.6;
  crown.castShadow = true;

  tree.add(trunk, crown);
  tree.position.set(x, 0, z);
  scene.add(tree);
}

function createStreetLamp(x, z) {
  const lamp = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.15, 6.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 })
  );
  pole.position.y = 3.25;
  pole.castShadow = true;

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  bulb.position.set(0, 6.5, 0);

  lamp.add(pole, bulb);
  lamp.position.set(x, 0, z);
  scene.add(lamp);
  streetLights.push(bulb);
}

for (let gx = -5; gx <= 5; gx++) {
  for (let gz = -5; gz <= 5; gz++) {
    const cx = gx * 50;
    const cz = gz * 50;

    // Lampu jalan & pohon di sudut trotoar
    createStreetLamp(cx + 17, cz + 17);
    if ((gx + gz) % 2 === 0) createTree(cx - 17, cz + 17);

    if (gx === 0 && gz === 0) continue; // Alun-alun spawn

    const w = 24 + Math.random() * 6;
    const d = 24 + Math.random() * 6;
    const h = 22 + Math.random() * 65;

    const bGroup = new THREE.Group();
    const mainMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.25, metalness: 0.45 })
    );
    mainMesh.position.y = h / 2;
    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;

    // Rooftop detail & antena
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.7, 2.2, d * 0.7),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    roof.position.y = h + 1.1;

    bGroup.add(mainMesh, roof);
    bGroup.position.set(cx, 0, cz);
    scene.add(bGroup);

    buildings.push({ x: cx, z: cz, hw: w / 2 + 1.3, hd: d / 2 + 1.3 });
  }
}

// === KARAKTER ARTIKULASI LENGKAP ===
function createCharacter(jacketColor, pantsColor = 0x1e293b) {
  const group = new THREE.Group();

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.15, 0.48),
    new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.45 })
  );
  torso.position.y = 1.4;
  torso.castShadow = true;

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.52, 0.52),
    new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.5 })
  );
  head.position.y = 2.28;
  head.castShadow = true;

  const hair = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.2, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.8 })
  );
  hair.position.set(0, 2.52, -0.02);

  const armGeo = new THREE.BoxGeometry(0.26, 0.95, 0.26);
  const armMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.5 });
  const leftArm = new THREE.Mesh(armGeo, armMat);
  leftArm.position.set(-0.58, 1.4, 0);
  const rightArm = new THREE.Mesh(armGeo, armMat);
  rightArm.position.set(0.58, 1.4, 0);

  const legGeo = new THREE.BoxGeometry(0.34, 0.88, 0.36);
  const legMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.6 });
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.23, 0.45, 0);
  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.23, 0.45, 0);

  group.add(torso, head, hair, leftArm, rightArm, leftLeg, rightLeg);
  group.userData = { leftLeg, rightLeg, leftArm, rightArm };
  return group;
}

const player = createCharacter(0x0284c7, 0x0f172a);
player.position.set(0, 0, 6);
scene.add(player);

// === MOBIL SPORT & POLISI DETAIL (RODA + HEADLIGHT) ===
function createDetailedCar(bodyColor, isPolice = false) {
  const carGroup = new THREE.Group();

  // Bodi Utama Metalik
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 0.78, 4.7),
    new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.75, roughness: 0.18 })
  );
  chassis.position.y = 0.72;
  chassis.castShadow = true;

  // Kabin Kaca Gelap Reflektif
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 0.68, 2.3),
    new THREE.MeshStandardMaterial({ color: isPolice ? 0xf8fafc : 0x090d16, metalness: 0.9, roughness: 0.08 })
  );
  cabin.position.set(0, 1.38, -0.2);
  cabin.castShadow = true;

  // Spoiler Belakang
  const spoiler = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.12, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6 })
  );
  spoiler.position.set(0, 1.25, 2.1);

  // Lampu Depan & Belakang
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1111 });
  const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.1), headMat);
  hl1.position.set(-0.75, 0.75, -2.36);
  const hl2 = hl1.clone();
  hl2.position.x = 0.75;

  const tl1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.1), tailMat);
  tl1.position.set(-0.75, 0.75, 2.36);
  const tl2 = tl1.clone();
  tl2.position.x = 0.75;

  carGroup.add(chassis, cabin, spoiler, hl1, hl2, tl1, tl2);

  // 4 Roda dengan Velg
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });

  const wheelPositions = [
    [-1.2, 0.44, -1.45],
    [1.2, 0.44, -1.45],
    [-1.2, 0.44, 1.45],
    [1.2, 0.44, 1.45]
  ];
  wheelPositions.forEach(pos => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(...pos);
    w.castShadow = true;
    carGroup.add(w);
    wheels.push(w);
  });

  // Sorot Lampu Depan
  const spotLight = new THREE.SpotLight(0xfffbeb, 2.2, 45, Math.PI / 5, 0.4);
  spotLight.position.set(0, 1.1, -2.2);
  spotLight.target.position.set(0, 0, -15);
  carGroup.add(spotLight, spotLight.target);

  if (isPolice) {
    const sR = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.32), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
    sR.position.set(-0.42, 1.82, -0.2);
    const sB = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.32), new THREE.MeshBasicMaterial({ color: 0x0088ff }));
    sB.position.set(0.42, 1.82, -0.2);
    carGroup.add(sR, sB);
  }

  carGroup.userData.wheels = wheels;
  return carGroup;
}

const playerCar = createDetailedCar(0xdc2626, false);
playerCar.position.set(5, 0, -2);
scene.add(playerCar);

const policeCar = createDetailedCar(0x0f172a, true);
policeCar.position.set(-100, 0, -100);
scene.add(policeCar);

// === NPC WARGA ===
const npcs = [];
const npcColors = [0xf43f5e, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899];
for (let i = 0; i < 20; i++) {
  const npc = createCharacter(npcColors[i % npcColors.length], 0x334155);
  npc.position.set((Math.random() - 0.5) * 300, 0, (Math.random() - 0.5) * 300);
  npc.userData.angle = Math.random() * Math.PI * 2;
  npc.userData.alive = true;
  npc.userData.step = Math.random() * 10;
  scene.add(npc);
  npcs.push(npc);
}

// === CHECKPOINT MISI (RING NEON BERPUTAR) ===
const targetGroup = new THREE.Group();
const targetRing = new THREE.Mesh(
  new THREE.TorusGeometry(2.2, 0.22, 12, 32),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
targetRing.rotation.x = Math.PI / 2;
targetRing.position.y = 0.4;
targetGroup.add(targetRing);
scene.add(targetGroup);

function spawnTarget() {
  targetGroup.position.set((Math.floor(Math.random() * 9) - 4) * 50, 0, (Math.floor(Math.random() * 9) - 4) * 50);
}
spawnTarget();

const bullets = [];
const particles = [];

function spawnSparks(pos, color = 0xfacc15) {
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.15, 0.15),
      new THREE.MeshBasicMaterial({ color })
    );
    p.position.copy(pos);
    p.userData = {
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, Math.random() * 0.35, (Math.random() - 0.5) * 0.4),
      life: 25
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
  gameTime: 16.5, // Mulai sore golden hour agar pencahayaan dramatis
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
    playerCar.position.set(5, 0, -2);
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
    const bullet = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    bullet.position.copy(player.position).add(new THREE.Vector3(0, 1.55, 0));
    const dir = new THREE.Vector3(-Math.sin(state.camYaw), 0, -Math.cos(state.camYaw)).normalize();
    bullet.userData = { vel: dir.multiplyScalar(2.6), life: 60 };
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
  const scale = 0.42, cx = 75, cy = 75;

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
  state.gameTime = (state.gameTime + 0.0018) % 24;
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
    sunLight.intensity = 1.25;
  } else {
    skyMat.uniforms.topColor.value.setHex(0x0284c7);
    skyMat.uniforms.bottomColor.value.setHex(0xbae6fd);
    scene.fog.color.setHex(0x38bdf8);
    sunLight.intensity = 1.6;
  }

  // Animasi Checkpoint
  targetRing.rotation.z += 0.04;
  targetRing.position.y = 0.45 + Math.sin(Date.now() * 0.005) * 0.18;

  // Kontrol Mobil / Pemain
  if (state.inCar) {
    const maxSpd = keys['ShiftLeft'] ? 1.45 : 1.0;
    if (keys['KeyW']) state.carSpeed = Math.min(state.carSpeed + 0.032, maxSpd);
    else if (keys['KeyS']) state.carSpeed = Math.max(state.carSpeed - 0.032, -0.45);
    else state.carSpeed *= 0.96;

    // Putar Roda Mobil
    playerCar.userData.wheels.forEach(w => (w.rotation.x -= state.carSpeed * 0.8));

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

      state.walkCycle += keys['ShiftLeft'] ? 0.3 : 0.2;
      const swing = Math.sin(state.walkCycle) * 0.65;
      player.userData.leftLeg.rotation.x = swing;
      player.userData.rightLeg.rotation.x = -swing;
      player.userData.leftArm.rotation.x = -swing * 0.7;
      player.userData.rightArm.rotation.x = swing * 0.7;
    } else {
      player.userData.leftLeg.rotation.x = 0;
      player.userData.rightLeg.rotation.x = 0;
      player.userData.leftArm.rotation.x = 0;
      player.userData.rightArm.rotation.x = 0;
    }
  }

  // Update Peluru & Percikan Api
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

  // Update NPC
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

  // AI Polisi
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

  // Cek Misi
  if (activePos.distanceTo(targetGroup.position) < 3.6) {
    state.money += 250000;
    playTone(660, 'sine', 0.2, 0.12);
    spawnSparks(targetGroup.position, 0x38bdf8);
    updateHUD();
    spawnTarget();
  }

  // Kamera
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
