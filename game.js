// === AUDIO ENGINE (WEB AUDIO API) ===
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTone(freq, type, duration, vol = 0.1) {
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

// === SETUP RENDERER & SCENE ===
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x38bdf8);
scene.fog = new THREE.FogExp2(0x38bdf8, 0.0038);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 650);

// === PENCAHAYAAN ===
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x1e293b, 0.75);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
sunLight.position.set(100, 160, 80);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
const d = 140;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
scene.add(sunLight);

// === TEKSTUR JALAN & TROTOAR ===
function createRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 44, 512);
  ctx.fillRect(468, 0, 44, 512);
  ctx.fillRect(0, 0, 512, 44);
  ctx.fillRect(0, 468, 512, 44);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(252, 60, 8, 140);
  ctx.fillRect(252, 310, 8, 140);
  ctx.fillRect(60, 252, 140, 8);
  ctx.fillRect(310, 252, 140, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(640, 640),
  new THREE.MeshStandardMaterial({ map: createRoadTexture(), roughness: 0.85 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// === BANGUNAN KOTA ===
const buildings = [];
function createBuildingTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 14; y < 245; y += 22) {
    for (let x = 14; x < 115; x += 22) {
      ctx.fillStyle = Math.random() > 0.35 ? '#fef08a' : '#1e293b';
      ctx.fillRect(x, y, 12, 14);
    }
  }
  return new THREE.CanvasTexture(c);
}
const bTex = createBuildingTexture();

for (let gx = -6; gx <= 6; gx++) {
  for (let gz = -6; gz <= 6; gz++) {
    if (gx === 0 || gz === 0) continue;
    const w = 18 + Math.random() * 8;
    const d = 18 + Math.random() * 8;
    const h = 18 + Math.random() * 55;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.4, metalness: 0.25 })
    );
    mesh.position.set(gx * 40, h / 2, gz * 40);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    buildings.push({ x: mesh.position.x, z: mesh.position.z, hw: w / 2 + 1.2, hd: d / 2 + 1.2 });
  }
}

// === PEMBUAT KARAKTER ARTIKULASI ===
function createCharacter(shirtColor) {
  const group = new THREE.Group();
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 1.1, 0.45),
    new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.5 })
  );
  torso.position.y = 1.35;
  torso.castShadow = true;

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xfdba74 })
  );
  head.position.y = 2.2;
  head.castShadow = true;

  const legGeo = new THREE.BoxGeometry(0.32, 0.85, 0.35);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.22, 0.45, 0);
  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.22, 0.45, 0);

  group.add(torso, head, leftLeg, rightLeg);
  group.userData = { leftLeg, rightLeg };
  return group;
}

const player = createCharacter(0x0284c7);
player.position.set(0, 0, 8);
scene.add(player);

// === MOBIL SPORT & MOBIL POLISI ===
function createCar(bodyColor, isPolice = false) {
  const carGroup = new THREE.Group();
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.85, 4.5),
    new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.65, roughness: 0.2 })
  );
  chassis.position.y = 0.7;
  chassis.castShadow = true;

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.7, 2.2),
    new THREE.MeshStandardMaterial({ color: isPolice ? 0xffffff : 0x0f172a, metalness: 0.5, roughness: 0.2 })
  );
  cabin.position.set(0, 1.38, -0.2);
  cabin.castShadow = true;

  carGroup.add(chassis, cabin);

  if (isPolice) {
    const sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.3), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
    sirenRed.position.set(-0.4, 1.8, -0.2);
    const sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.3), new THREE.MeshBasicMaterial({ color: 0x0088ff }));
    sirenBlue.position.set(0.4, 1.8, -0.2);
    carGroup.add(sirenRed, sirenBlue);
    carGroup.userData.sirens = [sirenRed, sirenBlue];
  }
  return carGroup;
}

const playerCar = createCar(0xef4444, false);
playerCar.position.set(6, 0, 0);
scene.add(playerCar);

const policeCar = createCar(0x111827, true);
policeCar.position.set(-80, 0, -80);
scene.add(policeCar);

// === NPC WARGA ===
const npcs = [];
const npcColors = [0xf43f5e, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899];
for (let i = 0; i < 18; i++) {
  const npc = createCharacter(npcColors[i % npcColors.length]);
  npc.position.set((Math.random() - 0.5) * 260, 0, (Math.random() - 0.5) * 260);
  npc.userData.angle = Math.random() * Math.PI * 2;
  npc.userData.alive = true;
  scene.add(npc);
  npcs.push(npc);
}

// === TARGET MISI & PELURU ===
const target = new THREE.Mesh(
  new THREE.CylinderGeometry(2.4, 2.4, 0.35, 24),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.8 })
);
scene.add(target);

function spawnTarget() {
  target.position.set((Math.floor(Math.random() * 9) - 4) * 40, 0.2, (Math.floor(Math.random() * 9) - 4) * 40);
}
spawnTarget();

const bullets = [];

// === STATUS GAME ===
let state = {
  money: 500000,
  health: 100,
  armor: 100,
  wanted: 0,
  inCar: false,
  carSpeed: 0,
  camYaw: 0,
  walkCycle: 0,
  gameTime: 12.0,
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
    if (state.armor < 0) {
      state.health += state.armor;
      state.armor = 0;
    }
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
  player.position.set(0, 0, 8);
  updateHUD();
  document.getElementById('wasted-screen').style.display = 'none';
});

// === KONTROL INPUT ===
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyF' && !state.dead) {
    if (!state.inCar && player.position.distanceTo(playerCar.position) < 4.5) {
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
    player.position.set(0, 0, 8);
    playerCar.position.set(6, 0, 0);
    state.carSpeed = 0;
  }
});
window.addEventListener('keyup', (e) => (keys[e.code] = false));

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) {
    state.camYaw -= e.movementX * 0.003;
  }
});

canvas.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock();
    return;
  }
  if (e.button === 0 && !state.dead && !state.inCar) {
    playTone(580, 'square', 0.09, 0.08);
    const bullet = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    bullet.position.copy(player.position).add(new THREE.Vector3(0, 1.5, 0));
    const dir = new THREE.Vector3(-Math.sin(state.camYaw), 0, -Math.cos(state.camYaw)).normalize();
    bullet.userData = { vel: dir.multiplyScalar(2.4), life: 60 };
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

// === RADAR MINIMAP ===
const radarCtx = document.getElementById('radar').getContext('2d');
function drawRadar(activePos) {
  radarCtx.clearRect(0, 0, 150, 150);
  radarCtx.fillStyle = '#0f172a';
  radarCtx.fillRect(0, 0, 150, 150);

  const scale = 0.45;
  const cx = 75, cy = 75;

  // Target Misi (Biru)
  radarCtx.fillStyle = '#38bdf8';
  radarCtx.beginPath();
  radarCtx.arc(cx + (target.position.x - activePos.x) * scale, cy + (target.position.z - activePos.z) * scale, 5, 0, Math.PI * 2);
  radarCtx.fill();

  // Polisi (Merah Berkedip)
  if (state.wanted > 0) {
    radarCtx.fillStyle = Date.now() % 400 < 200 ? '#ef4444' : '#3b82f6';
    radarCtx.beginPath();
    radarCtx.arc(cx + (policeCar.position.x - activePos.x) * scale, cy + (policeCar.position.z - activePos.z) * scale, 4.5, 0, Math.PI * 2);
    radarCtx.fill();
  }

  // NPC (Abu-abu)
  radarCtx.fillStyle = '#94a3b8';
  npcs.forEach(n => {
    if (!n.userData.alive) return;
    radarCtx.fillRect(cx + (n.position.x - activePos.x) * scale - 1.5, cy + (n.position.z - activePos.z) * scale - 1.5, 3, 3);
  });

  // Pemain (Putih di Tengah)
  radarCtx.fillStyle = '#ffffff';
  radarCtx.beginPath();
  radarCtx.arc(cx, cy, 4, 0, Math.PI * 2);
  radarCtx.fill();
}

// === MAIN LOOP ===
function animate() {
  requestAnimationFrame(animate);
  if (state.dead) return;

  // Siklus Siang Malam
  state.gameTime = (state.gameTime + 0.002) % 24;
  const hrs = Math.floor(state.gameTime);
  const mins = Math.floor((state.gameTime % 1) * 60);
  document.getElementById('clock').textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const isNight = hrs >= 18 || hrs <= 5;
  scene.background.setHex(isNight ? 0x090d16 : 0x38bdf8);
  scene.fog.color.setHex(isNight ? 0x090d16 : 0x38bdf8);
  sunLight.intensity = isNight ? 0.25 : 1.4;

  // Pergerakan Pemain / Mobil
  if (state.inCar) {
    const maxSpd = keys['ShiftLeft'] ? 1.35 : 0.95;
    if (keys['KeyW']) state.carSpeed = Math.min(state.carSpeed + 0.03, maxSpd);
    else if (keys['KeyS']) state.carSpeed = Math.max(state.carSpeed - 0.03, -0.45);
    else state.carSpeed *= 0.96;

    if (Math.abs(state.carSpeed) > 0.02) {
      const dir = state.carSpeed > 0 ? 1 : -1;
      if (keys['KeyA']) playerCar.rotation.y += 0.038 * dir;
      if (keys['KeyD']) playerCar.rotation.y -= 0.038 * dir;
    }

    const nextPos = playerCar.position.clone();
    nextPos.x -= Math.sin(playerCar.rotation.y) * state.carSpeed;
    nextPos.z -= Math.cos(playerCar.rotation.y) * state.carSpeed;

    if (!checkCollision(nextPos)) playerCar.position.copy(nextPos);
    else state.carSpeed = -state.carSpeed * 0.4;

    player.position.copy(playerCar.position);
  } else {
    const move = new THREE.Vector3();
    if (keys['KeyW']) move.z -= 1;
    if (keys['KeyS']) move.z += 1;
    if (keys['KeyA']) move.x -= 1;
    if (keys['KeyD']) move.x += 1;

    if (move.length() > 0) {
      const spd = keys['ShiftLeft'] ? 0.34 : 0.2;
      move.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), state.camYaw);
      const nextPos = player.position.clone().addScaledVector(move, spd);
      if (!checkCollision(nextPos)) player.position.copy(nextPos);
      player.rotation.y = Math.atan2(-move.x, -move.z);

      state.walkCycle += 0.22;
      player.userData.leftLeg.rotation.x = Math.sin(state.walkCycle) * 0.6;
      player.userData.rightLeg.rotation.x = -Math.sin(state.walkCycle) * 0.6;
    } else {
      player.userData.leftLeg.rotation.x = 0;
      player.userData.rightLeg.rotation.x = 0;
    }
  }

  // Update Peluru
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.position.add(b.userData.vel);
    b.userData.life--;

    npcs.forEach(npc => {
      if (npc.userData.alive && b.position.distanceTo(npc.position.clone().add(new THREE.Vector3(0, 1.2, 0))) < 1.3) {
        npc.userData.alive = false;
        npc.rotation.x = Math.PI / 2;
        state.wanted = Math.min(5, state.wanted + 1);
        updateHUD();
      }
    });

    if (b.userData.life <= 0) {
      scene.remove(b);
      bullets.splice(i, 1);
    }
  }

  // Update NPC & Tabrakan Mobil
  npcs.forEach(npc => {
    if (!npc.userData.alive) return;
    npc.position.x += Math.sin(npc.userData.angle) * 0.06;
    npc.position.z += Math.cos(npc.userData.angle) * 0.06;
    if (Math.random() < 0.01) npc.userData.angle += (Math.random() - 0.5) * 2;

    if (state.inCar && Math.abs(state.carSpeed) > 0.25 && playerCar.position.distanceTo(npc.position) < 2.6) {
      npc.userData.alive = false;
      npc.rotation.x = Math.PI / 2;
      state.wanted = Math.min(5, state.wanted + 1);
      playTone(130, 'sawtooth', 0.2, 0.12);
      updateHUD();
    }
  });

  // AI Polisi Mengejar
  const activePos = state.inCar ? playerCar.position : player.position;
  if (state.wanted > 0) {
    const toPlayer = activePos.clone().sub(policeCar.position);
    const distPol = toPlayer.length();
    if (distPol > 6) {
      toPlayer.normalize();
      policeCar.position.addScaledVector(toPlayer, 0.35 + state.wanted * 0.06);
      policeCar.rotation.y = Math.atan2(-toPlayer.x, -toPlayer.z);
    } else if (Math.random() < 0.03 * state.wanted) {
      takeDamage(5);
    }
  }

  // Misi Selesai
  if (activePos.distanceTo(target.position) < 3.6) {
    state.money += 250000;
    playTone(660, 'sine', 0.2, 0.12);
    updateHUD();
    spawnTarget();
  }

  // Kamera
  const dist = state.inCar ? 11.5 : 6.8;
  const height = state.inCar ? 4.6 : 3.3;
  const angle = state.inCar ? playerCar.rotation.y + state.camYaw : state.camYaw;

  camera.position.lerp(
    new THREE.Vector3(
      activePos.x + Math.sin(angle) * dist,
      activePos.y + height,
      activePos.z + Math.cos(angle) * dist
    ),
    0.14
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
