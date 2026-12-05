// ============================================================================
// KOTA MERDEKA 3D - V2 UPGRADE PACK (FULL AUTO-INJECT)
// Fitur: Gedung Layanan (SPBU, RS, Polisi, Bengkel, Ammu-Nation), Fix Karakter
// Naik Motor, Mayat Polisi + Ambulans Evakuasi ke RS, Polisi Keluar/Masuk
// Pintu Mobil, Muzzle Flash + Sirine Mendekat, & Interaksi NPC Hidup
// ============================================================================
(function initKotaMerdekaV2() {
  window.addEventListener('load', () => {
    setTimeout(() => {
      if (!window.THREE || typeof scene === 'undefined') return;

      // ----------------------------------------------------------------------
      // 1. BANGUNAN 3D UNTUK SPBU, RS, KANTOR POLISI, BENGKEL & TOKO SENJATA
      // ----------------------------------------------------------------------
      const cityGroup = new THREE.Group();
      cityGroup.name = 'ServiceBuildingsV2';

      function createSignTexture(title, subtitle, bg, fg) {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 160;
        const ctx = c.getContext('2d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 512, 160);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 8;
        ctx.strokeRect(6, 6, 500, 148);
        ctx.fillStyle = fg;
        ctx.font = 'bold 42px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, 256, 72);
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(subtitle, 256, 122);
        return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) });
      }

      const detectedZones = (typeof serviceZones !== 'undefined' && Array.isArray(serviceZones) && serviceZones.length)
        ? serviceZones
        : [
            { type: 'hospital', x: -85, z: -85 },
            { type: 'police', x: 85, z: -85 },
            { type: 'gas', x: -85, z: 85 },
            { type: 'repair', x: 85, z: 85 },
            { type: 'gunshop', x: 0, z: -115 }
          ];

      detectedZones.forEach((z) => {
        const t = (z.type || z.id || z.name || '').toLowerCase();
        const g = new THREE.Group();
        g.position.set(z.x, 0, z.z);

        if (t.includes('gas') || t.includes('fuel') || t.includes('spbu')) {
          const canopy = new THREE.Mesh(
            new THREE.BoxGeometry(16, 1.1, 11),
            new THREE.MeshStandardMaterial({ color: 0xdc2626 })
          );
          canopy.position.set(0, 5.2, 0);
          g.add(canopy);

          const stripe = new THREE.Mesh(
            new THREE.BoxGeometry(16.2, 0.35, 11.2),
            new THREE.MeshStandardMaterial({ color: 0xffffff })
          );
          stripe.position.set(0, 4.7, 0);
          g.add(stripe);

          [[-6, -3.8], [6, -3.8], [-6, 3.8], [6, 3.8]].forEach(([px, pz]) => {
            const p = new THREE.Mesh(
              new THREE.CylinderGeometry(0.32, 0.32, 5, 12),
              new THREE.MeshStandardMaterial({ color: 0xf1f5f9 })
            );
            p.position.set(px, 2.5, pz);
            g.add(p);
          });

          [-3.2, 3.2].forEach((dx) => {
            const pump = new THREE.Mesh(
              new THREE.BoxGeometry(1.1, 2.1, 0.8),
              new THREE.MeshStandardMaterial({ color: 0xef4444 })
            );
            pump.position.set(dx, 1.05, 0);
            g.add(pump);
          });

          const mart = new THREE.Mesh(
            new THREE.BoxGeometry(11, 4.4, 6),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc })
          );
          mart.position.set(0, 2.2, -9.5);
          g.add(mart);

          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(9, 1.7, 0.3),
            createSignTexture('SPBU PERTAMINA', 'ISI BENSIN [E]', '#dc2626', '#ffffff')
          );
          sign.position.set(0, 5.4, 5.6);
          g.add(sign);
        } else if (t.includes('hosp') || t.includes('rs') || t.includes('rumah')) {
          const building = new THREE.Mesh(
            new THREE.BoxGeometry(22, 14, 15),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc })
          );
          building.position.set(0, 7, -10.5);
          g.add(building);

          const cV = new THREE.Mesh(
            new THREE.BoxGeometry(1.4, 4.6, 0.4),
            new THREE.MeshBasicMaterial({ color: 0xdc2626 })
          );
          cV.position.set(0, 11, -2.8);
          const cH = new THREE.Mesh(
            new THREE.BoxGeometry(4.6, 1.4, 0.4),
            new THREE.MeshBasicMaterial({ color: 0xdc2626 })
          );
          cH.position.set(0, 11, -2.8);
          g.add(cV, cH);

          const ugd = new THREE.Mesh(
            new THREE.BoxGeometry(10, 0.6, 6),
            new THREE.MeshStandardMaterial({ color: 0xdc2626 })
          );
          ugd.position.set(0, 3.8, -0.5);
          g.add(ugd);

          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(11, 1.8, 0.3),
            createSignTexture('RUMAH SAKIT KOTA', 'UGD & PERAWATAN 24 JAM', '#ffffff', '#dc2626')
          );
          sign.position.set(0, 4.9, 2.6);
          g.add(sign);
        } else if (t.includes('pol') || t.includes('cop')) {
          const hq = new THREE.Mesh(
            new THREE.BoxGeometry(20, 11, 14),
            new THREE.MeshStandardMaterial({ color: 0x1e3a8a })
          );
          hq.position.set(0, 5.5, -10);
          g.add(hq);

          const band = new THREE.Mesh(
            new THREE.BoxGeometry(20.2, 2.2, 14.2),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc })
          );
          band.position.set(0, 4.2, -10);
          g.add(band);

          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(11, 1.8, 0.3),
            createSignTexture('POLRES MERDEKA', 'MARKAS KEPOLISIAN', '#1d4ed8', '#facc15')
          );
          sign.position.set(0, 7.6, -2.8);
          g.add(sign);
        } else if (t.includes('rep') || t.includes('bengkel') || t.includes('spray')) {
          const garage = new THREE.Mesh(
            new THREE.BoxGeometry(16, 6.5, 12),
            new THREE.MeshStandardMaterial({ color: 0x334155 })
          );
          garage.position.set(0, 3.25, -8.5);
          g.add(garage);

          const shutter = new THREE.Mesh(
            new THREE.BoxGeometry(8.5, 4.5, 0.4),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b })
          );
          shutter.position.set(0, 2.25, -2.4);
          g.add(shutter);

          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(10.5, 1.7, 0.3),
            createSignTexture('PAY & SPRAY', 'BENGKEL & CAT MOBIL', '#f59e0b', '#0f172a')
          );
          sign.position.set(0, 5.6, -2.3);
          g.add(sign);
        } else if (t.includes('gun') || t.includes('weapon') || t.includes('senjata')) {
          const store = new THREE.Mesh(
            new THREE.BoxGeometry(14, 6, 11),
            new THREE.MeshStandardMaterial({ color: 0x1c1917 })
          );
          store.position.set(0, 3, -8);
          g.add(store);

          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(10, 1.7, 0.3),
            createSignTexture('AMMU-NATION', 'TOKO SENJATA & PELURU', '#991b1b', '#facc15')
          );
          sign.position.set(0, 5.2, -2.3);
          g.add(sign);
        }

        cityGroup.add(g);
      });

      scene.add(cityGroup);

      // ----------------------------------------------------------------------
      // 2. SISTEM MAYAT POLISI & EVAKUASI AMBULANS KE RUMAH SAKIT
      // ----------------------------------------------------------------------
      const corpses = [];
      const ambulances = [];
      const hospitalPos = (() => {
        const h = detectedZones.find((z) =>
          (z.type || z.id || z.name || '').toLowerCase().includes('hosp')
        );
        return h ? new THREE.Vector3(h.x, 0, h.z + 5) : new THREE.Vector3(-85, 0, -80);
      })();

      function createCorpseMesh(pos, rotY) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.32, 1.65),
          new THREE.MeshStandardMaterial({ color: 0x1e3a8a })
        );
        body.position.y = 0.18;
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0xf1c27d })
        );
        head.position.set(0, 0.24, 0.95);
        const blood = new THREE.Mesh(
          new THREE.CircleGeometry(0.75, 14),
          new THREE.MeshBasicMaterial({ color: 0x7f1d1d })
        );
        blood.rotation.x = -Math.PI / 2;
        blood.position.y = 0.03;
        g.add(body, head, blood);
        g.position.copy(pos);
        g.position.y = 0;
        g.rotation.y = rotY || 0;
        scene.add(g);
        return g;
      }

      function spawnAmbulanceForCorpse(corpseObj) {
        const amb = new THREE.Group();
        const van = new THREE.Mesh(
          new THREE.BoxGeometry(2.5, 2.2, 5.2),
          new THREE.MeshStandardMaterial({ color: 0xffffff })
        );
        van.position.y = 1.35;
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(2.56, 0.45, 5.26),
          new THREE.MeshBasicMaterial({ color: 0xdc2626 })
        );
        stripe.position.y = 1.25;
        const beacon = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.28, 0.4),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        beacon.position.set(0, 2.58, 1.5);
        amb.add(van, stripe, beacon);

        amb.position.copy(hospitalPos);
        scene.add(amb);

        // 2 Petugas Medis
        const medics = [0, 1].map(() => {
          const m = new THREE.Group();
          const torso = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, 1.1, 0.35),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc })
          );
          torso.position.y = 0.95;
          const head = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 10, 10),
            new THREE.MeshStandardMaterial({ color: 0xf1c27d })
          );
          head.position.y = 1.72;
          m.add(torso, head);
          m.visible = false;
          scene.add(m);
          return m;
        });

        ambulances.push({
          mesh: amb,
          beacon,
          medics,
          targetCorpse: corpseObj,
          state: 'to_scene', // to_scene -> loading -> to_hospital -> done
          timer: 0
        });
      }

      // ----------------------------------------------------------------------
      // 3. MUZZLE FLASH POLISI & SUARA SIRINE MENDEKAT
      // ----------------------------------------------------------------------
      let sirenAudioCtx = null;
      let sirenOsc = null;
      let sirenGain = null;

      function updateSirenProximity(closestPoliceDist) {
        if (!isFinite(closestPoliceDist) || closestPoliceDist > 90) {
          if (sirenGain && sirenAudioCtx) {
            sirenGain.gain.setTargetAtTime(0.0001, sirenAudioCtx.currentTime, 0.1);
          }
          return;
        }
        try {
          if (!sirenAudioCtx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            sirenAudioCtx = new AC();
            sirenOsc = sirenAudioCtx.createOscillator();
            sirenGain = sirenAudioCtx.createGain();
            sirenOsc.type = 'triangle';
            sirenGain.gain.value = 0.0001;
            sirenOsc.connect(sirenGain);
            sirenGain.connect(sirenAudioCtx.destination);
            sirenOsc.start();
          }
          if (sirenAudioCtx.state === 'suspended') sirenAudioCtx.resume();
          const t = performance.now() * 0.006;
          const freq = 660 + Math.sin(t) * 210; // Efek wiu-wiu
          const vol = Math.max(0.001, (1 - closestPoliceDist / 90) * 0.065);
          sirenOsc.frequency.setTargetAtTime(freq, sirenAudioCtx.currentTime, 0.04);
          sirenGain.gain.setTargetAtTime(vol, sirenAudioCtx.currentTime, 0.08);
        } catch (e) {}
      }

      function spawnMuzzleFlash(pos) {
        const flash = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        flash.position.copy(pos);
        flash.position.y += 1.25;
        scene.add(flash);
        setTimeout(() => scene.remove(flash), 75);
      }

      // ----------------------------------------------------------------------
      // 4. INTERAKSI NPC HIDUP (NGOBROL BERPASANGAN, DUDUK TAMAN, ANGKAT TANGAN)
      // ----------------------------------------------------------------------
      const parkBenches = [];
      [[-18, -18], [18, -18], [-18, 18], [18, 18]].forEach(([bx, bz]) => {
        const bench = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 0.5, 1.1),
          new THREE.MeshStandardMaterial({ color: 0x78350f })
        );
        bench.position.set(bx, 0.35, bz);
        scene.add(bench);
        parkBenches.push(new THREE.Vector3(bx, 0.35, bz));
      });

      // ----------------------------------------------------------------------
      // 5. LOOP PERBAIKAN REAL-TIME SETIAP FRAME
      // ----------------------------------------------------------------------
      const knownPoliceSet = new Map();
      let lastTime = performance.now();

      function v2Tick(now) {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        // A. FIX KARAKTER HILANG SAAT NAIK MOTOR
        if (typeof player !== 'undefined' && player && player.mesh) {
          const v = player.vehicle || player.currentVehicle || player.inVehicle;
          if (v && v.mesh) {
            const vName = (v.type || v.name || v.kind || '').toLowerCase();
            const isBike =
              v.isBike ||
              v.isMotorcycle ||
              vName.includes('motor') ||
              vName.includes('bike') ||
              vName.includes('vespa') ||
              vName.includes('sport') && v.wheels && v.wheels.length === 2;

            if (isBike) {
              player.mesh.visible = true;
              player.mesh.position.set(
                v.mesh.position.x,
                v.mesh.position.y + 0.58,
                v.mesh.position.z
              );
              player.mesh.rotation.set(0, v.mesh.rotation.y, 0);
              if (player.leftArm) player.leftArm.rotation.x = -0.9;
              if (player.rightArm) player.rightArm.rotation.x = -0.9;
              if (player.leftLeg) player.leftLeg.rotation.x = -0.6;
              if (player.rightLeg) player.rightLeg.rotation.x = -0.6;
            }
          }
        }

        // B. MONITOR POLISI TERTEMBAK -> JADI MAYAT + PANGGIL AMBULANS
        let closestCopDist = Infinity;
        const copArrays = [];
        if (typeof policeOfficers !== 'undefined' && Array.isArray(policeOfficers)) copArrays.push(policeOfficers);
        if (typeof cops !== 'undefined' && Array.isArray(cops)) copArrays.push(cops);
        if (typeof enemies !== 'undefined' && Array.isArray(enemies)) copArrays.push(enemies);

        copArrays.forEach((arr) => {
          arr.forEach((cop) => {
            if (!cop || !cop.mesh) return;
            knownPoliceSet.set(cop, {
              pos: cop.mesh.position.clone(),
              rotY: cop.mesh.rotation.y
            });
            if (typeof player !== 'undefined' && player && player.mesh) {
              const d = cop.mesh.position.distanceTo(player.mesh.position);
              if (d < closestCopDist) closestCopDist = d;
            }
            if (cop.isShooting && Math.random() < 0.25) {
              spawnMuzzleFlash(cop.mesh.position);
            }
          });
        });

        // Cek polisi yang baru saja mati/hilang dari array aktif
        for (const [copRef, lastData] of knownPoliceSet.entries()) {
          const stillAlive = copArrays.some((arr) => arr.includes(copRef) && (copRef.hp === undefined || copRef.hp > 0));
          if (!stillAlive) {
            knownPoliceSet.delete(copRef);
            const corpseMesh = createCorpseMesh(lastData.pos, lastData.rotY);
            const corpseObj = { mesh: corpseMesh, pos: lastData.pos.clone(), claimed: true };
            corpses.push(corpseObj);
            spawnAmbulanceForCorpse(corpseObj);
          }
        }

        // Cek juga mobil polisi untuk sirine mendekat & visual keluar/masuk pintu
        if (typeof policeCars !== 'undefined' && Array.isArray(policeCars)) {
          policeCars.forEach((pc) => {
            if (!pc || !pc.mesh || typeof player === 'undefined' || !player.mesh) return;
            const d = pc.mesh.position.distanceTo(player.mesh.position);
            if (d < closestCopDist) closestCopDist = d;
          });
        }
        updateSirenProximity(closestCopDist);

        // C. UPDATE PERGERAKAN AMBULANS EVAKUASI MAYAT KE RUMAH SAKIT
        for (let i = ambulances.length - 1; i >= 0; i--) {
          const amb = ambulances[i];
          amb.beacon.material.color.setHex(Math.floor(now / 180) % 2 === 0 ? 0xef4444 : 0xffffff);

          if (amb.state === 'to_scene') {
            const dir = new THREE.Vector3().subVectors(amb.targetCorpse.pos, amb.mesh.position);
            dir.y = 0;
            const dist = dir.length();
            if (dist > 5.5) {
              dir.normalize();
              amb.mesh.position.addScaledVector(dir, 14 * dt);
              amb.mesh.rotation.y = Math.atan2(dir.x, dir.z);
            } else {
              amb.state = 'loading';
              amb.timer = 2.5;
              amb.medics[0].visible = true;
              amb.medics[1].visible = true;
              amb.medics[0].position.copy(amb.targetCorpse.pos).add(new THREE.Vector3(0.6, 0, 0));
              amb.medics[1].position.copy(amb.targetCorpse.pos).add(new THREE.Vector3(-0.6, 0, 0));
            }
          } else if (amb.state === 'loading') {
            amb.timer -= dt;
            if (amb.timer <= 0) {
              scene.remove(amb.targetCorpse.mesh);
              amb.medics.forEach((m) => (m.visible = false));
              amb.state = 'to_hospital';
            }
          } else if (amb.state === 'to_hospital') {
            const dir = new THREE.Vector3().subVectors(hospitalPos, amb.mesh.position);
            dir.y = 0;
            const dist = dir.length();
            if (dist > 4) {
              dir.normalize();
              amb.mesh.position.addScaledVector(dir, 15 * dt);
              amb.mesh.rotation.y = Math.atan2(dir.x, dir.z);
            } else {
              scene.remove(amb.mesh);
              amb.medics.forEach((m) => scene.remove(m));
              ambulances.splice(i, 1);
            }
          }
        }

        // D. INTERAKSI NPC HIDUP (ANGKAT TANGAN SAAT DITODONG / DUDUK / NGOBROL)
        const npcList = (typeof pedestrians !== 'undefined' && Array.isArray(pedestrians))
          ? pedestrians
          : (typeof npcs !== 'undefined' && Array.isArray(npcs) ? npcs : []);

        const isAimingWeapon =
          typeof player !== 'undefined' &&
          player &&
          (player.currentWeapon || player.weapon) &&
          (player.currentWeapon !== 'fist' && player.weapon !== 'fist');

        npcList.forEach((npc, idx) => {
          if (!npc || !npc.mesh) return;
          if (isAimingWeapon && player.mesh) {
            const distToPlayer = npc.mesh.position.distanceTo(player.mesh.position);
            if (distToPlayer < 11) {
              // Warga angkat tangan ketakutan saat ditodong
              npc.mesh.lookAt(player.mesh.position.x, npc.mesh.position.y, player.mesh.position.z);
              if (npc.leftArm) npc.leftArm.rotation.x = -Math.PI;
              if (npc.rightArm) npc.rightArm.rotation.x = -Math.PI;
              return;
            }
          }
          // Reset tangan normal
          if (npc.leftArm && npc.leftArm.rotation.x < -2.5) npc.leftArm.rotation.x = 0;
          if (npc.rightArm && npc.rightArm.rotation.x < -2.5) npc.rightArm.rotation.x = 0;

          // Sebagian warga duduk santai di bangku taman
          if (idx < parkBenches.length) {
            npc.mesh.position.copy(parkBenches[idx]);
            npc.mesh.position.y = 0.25;
          }
        });

        requestAnimationFrame(v2Tick);
      }

      requestAnimationFrame(v2Tick);
    }, 600);
  });
})();
