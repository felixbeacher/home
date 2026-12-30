import * as THREE from '../vendor/three.module.min.js';
import { audio } from './audio.js';

export class Act3Ski3D {
  constructor(game) {
    this.game = game;
    this.pursuers = [];
    this.wipedPursuers = [];
    this.enemyProjectiles = [];
    this.reset();
  }

  reset() {
    this.time = 0;
    this.slowMoTimer = 0;
    this.finished = false;
    this.finishTimer = 0;
    this.jumpsCount = 0;

    // Player 3D Skiing Physics State (heading downhill along -Z)
    this.pos = new THREE.Vector3(0, this.game.world.getSkiHeight(0, -10) + 1.65, -10);
    this.vx = 0;
    this.vy = 0;
    this.speed = 28; // m/s (~100 km/h exhilaration on big 3D alpine terrain!)
    this.grounded = true;
    this.carveAngle = 0; // smooth lateral bank
    this.armor = 100;
    this.invuln = 0;
    this.boostTimer = 0;

    // First-Person Free Look + Instant Look-Back (Hold RMB or Shift)
    this.lookYaw = 0;
    this.lookPitch = -0.11;
    this.lookBackBlend = 0; // 0 = forward downhill, 1 = 180 deg over shoulder at pursuers!

    // First-Person 3D Aerial Tricks (Backflip & 360 Spin)
    this.flipActive = false;
    this.flipProgress = 0;
    this.spinActive = false;
    this.spinProgress = 0;
    this.airBackflips = 0;
    this.air360s = 0;

    // Army M17 Tactical Pistol
    this.ammo = 8;
    this.maxAmmo = 8;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.pistolRecoil = 0;
    this.muzzleTimer = 0;

    // Stats & Pursuers
    this.totalKills = 0;
    this.totalBackflips = 0;
    this.total360s = 0;
    this.totalTrickshots = 0;
    this.nextSpawnDist = 240;

    this._clearEntities();
    // Spawn the initial ruthless enemy ski pursuer chasing right behind you!
    this._spawnPursuer(18, -5.5, 0);
  }

  _clearEntities() {
    for (const e of this.pursuers) {
      this.game.scene.remove(e.group);
      if (e.laserLine) this.game.scene.remove(e.laserLine);
    }
    for (const w of this.wipedPursuers) this.game.scene.remove(w.group);
    for (const p of this.enemyProjectiles) this.game.scene.remove(p.mesh);
    this.pursuers.length = 0;
    this.wipedPursuers.length = 0;
    this.enemyProjectiles.length = 0;
  }

  enter() {
    this.reset();
    this.game.world.setActiveRegion(3);
    this.game.vm.setMode('ski');
    this.game.setScopeOverlay(false);
    this.game.showInteractPrompt(false);
    this.game.showCrosshair(true);
    this.game.camera.fov = 78;
    this.game.camera.updateProjectionMatrix();
    audio.setWind(0.48, 540);

    this.game.setHUD({
      actBadge: 'ACT III',
      actName: '3D DOWNHILL SKI ESCAPE',
      objective: 'Carve down the mountain to the Army Helicopter LZ — pull Backflips & 360s and shoot chasing skiers!',
      progressLabel: 'EXTRACTION LZ',
      vitalLabel: 'ARMOR',
      panel: 'ski',
      controls: [
        ['A / D', 'Carve Skis'],
        ['SPACE', 'Jump'],
        ['Q / 2 (in air)', '3D Backflip'],
        ['E / 1 (in air)', '3D 360 Spin'],
        ['HOLD RMB / SHIFT', 'Look Back at Pursuers'],
        ['LMB', 'Shoot Pistol']
      ]
    });
    this.game.showBanner('ACT III', '3D DOWNHILL SKI ESCAPE', 'Carve the 3D powder, launch off flagged ramps for Backflips & 360s, and gun down chasing ski troopers!');
    this.game.showRadio('ARMY HQ // EXTRACTION', 'Enemy ski patrol on your tail! Hold Right-Click (or look around with Mouse) to aim your M17 Pistol back at chasing skiers, and hit ramps for Backflips (Q) & 360s (E)!');
  }

  _buildEnemySkierMesh(tier = 0) {
    const group = new THREE.Group();
    const darkMat = new THREE.MeshStandardMaterial({ color: tier >= 2 ? 0x3b1822 : 0x202a35, roughness: 0.75 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xe63b4b, roughness: 0.5 });
    const skiMat = new THREE.MeshStandardMaterial({ color: 0x151b22, roughness: 0.4, metalness: 0.3 });
    const goggleMat = new THREE.MeshBasicMaterial({ color: 0xff3b4d });

    // Dual 3D Skis
    [-0.26, 0.26].forEach(ox => {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 2.2), skiMat);
      ski.position.set(ox, 0.04, 0);
      group.add(ski);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.35), trimMat);
      tip.position.set(ox, 0.12, -1.2);
      tip.rotation.x = 0.45;
      group.add(tip);
    });

    // Legs in bent skiing stance
    [-0.22, 0.22].forEach(ox => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.88, 0.28), skiMat);
      leg.position.set(ox, 0.52, 0.06);
      leg.rotation.x = 0.22;
      group.add(leg);
    });

    // Torso (dark tactical alpine jacket + red commando stripes)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.85, 0.42), darkMat);
    torso.position.set(0, 1.28, 0);
    torso.rotation.x = 0.24;
    torso.castShadow = true;
    group.add(torso);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.44), trimMat);
    stripe.position.set(0, 1.38, 0);
    stripe.rotation.x = 0.24;
    group.add(stripe);

    // Helmet + glowing crimson ski goggles (super readable in bright snow!)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), skiMat);
    head.position.set(0, 1.88, -0.08);
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.18), goggleMat);
    goggles.position.set(0, 1.88, -0.26);
    group.add(head, goggles);

    // Ski Poles + Aimed SMG
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x8ea2b4, metalness: 0.6 });
    const leftPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 6), poleMat);
    leftPole.position.set(-0.52, 0.85, 0.35);
    leftPole.rotation.x = -0.45;
    group.add(leftPole);

    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.72), skiMat);
    gun.position.set(0.42, 1.34, -0.48);
    group.add(gun);

    // Crisp red target beacon diamond floating slightly above helmet so pursuers stand out clearly!
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshBasicMaterial({ color: 0xff4757 })
    );
    beacon.position.set(0, 2.55, 0);
    group.add(beacon);

    // Laser telegraph line
    const laserGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
    const laserMat = new THREE.LineBasicMaterial({ color: 0xff3b4d, transparent: true, opacity: 0.85 });
    const laserLine = new THREE.Line(laserGeo, laserMat);
    laserLine.visible = false;
    this.game.scene.add(laserLine);

    group.scale.setScalar(1.18);
    return { group, beacon, leftPole, laserLine };
  }

  _spawnPursuer(distBehind = 19, flankX = -6, tier = 0) {
    const z = this.pos.z + distBehind;
    const x = this.pos.x + flankX;
    const y = this.game.world.getSkiHeight(x, z);
    const built = this._buildEnemySkierMesh(tier);
    built.group.position.set(x, y, z);
    this.game.scene.add(built.group);

    this.pursuers.push({
      ...built,
      x, y, z,
      vy: 0,
      grounded: true,
      speed: this.speed,
      hp: tier >= 2 ? 3 : 2,
      tier,
      desiredZGap: 14 + Math.random() * 10, // Stay close enough for thrilling pistol duels!
      flankSide: flankX >= 0 ? 1 : -1,
      flankOffset: (Math.abs(flankX) || 6.5) * (flankX >= 0 ? 1 : -1),
      flankTimer: 2.5 + Math.random() * 2,
      fireTimer: 2.0 + Math.random() * 1.4,
      telegraphTimer: 0,
      staggerTimer: 0
    });
  }

  onMouseMove(dx, dy) {
    if (this.finished) return;
    const sens = 0.0024;
    this.lookYaw -= dx * sens;
    // Allow full 360-degree head turn OR smooth over-shoulder aiming!
    if (this.lookYaw > Math.PI) this.lookYaw -= Math.PI * 2;
    if (this.lookYaw < -Math.PI) this.lookYaw += Math.PI * 2;
    this.lookPitch = Math.max(-0.85, Math.min(0.75, this.lookPitch - dy * sens));
  }

  onMouseDown(btn) {
    if (this.finished) return;
    if (btn === 0) {
      this._firePistol();
    }
  }

  onKeyDown(code) {
    if (this.finished) return;
    if (code === 'Space') {
      this._tryJump();
    } else if (code === 'KeyQ' || code === 'Digit2') {
      this._startTrick('backflip');
    } else if (code === 'KeyE' || code === 'Digit1') {
      this._startTrick('360');
    } else if (code === 'KeyR') {
      this._startReload();
    } else if (code === 'KeyF') {
      this._firePistol();
    }
  }

  _tryJump() {
    const groundY = this.game.world.getSkiHeight(this.pos.x, this.pos.z) + 1.65;
    if (this.grounded || (this.pos.y - groundY < 1.3 && this.vy <= 2)) {
      const onRamp = this.game.world.skiRamps.some(r =>
        Math.abs(this.pos.x - r.x) < r.halfW + 1 &&
        this.pos.z <= r.zStart + 2 && this.pos.z >= r.zLip - 4
      );
      this.grounded = false;
      this.vy = onRamp ? 18.5 : 13.8;
      this.jumpsCount++;
      audio.playSkiJump();
      this.game.particles.burst(new THREE.Vector3(this.pos.x, groundY - 1.5, this.pos.z), 12, 'snow', 6.5, 1.3);
    }
  }

  _startTrick(kind) {
    if (this.grounded) return;
    const airH = this.pos.y - (this.game.world.getSkiHeight(this.pos.x, this.pos.z) + 1.65);
    if (airH < 1.2 && this.vy < -6) return;

    if (kind === 'backflip' && !this.flipActive) {
      this.flipActive = true;
      this.flipProgress = 0;
      audio.playTrickWhoosh('backflip');
      if (this.vy < 3.5) this.vy += 2.6; // Generous airtime lift for heroic flips!
    } else if (kind === '360' && !this.spinActive) {
      this.spinActive = true;
      this.spinProgress = 0;
      audio.playTrickWhoosh('360');
      if (this.vy < 3.5) this.vy += 2.2;
    }
  }

  _startReload() {
    if (this.reloadTimer > 0 || this.ammo >= this.maxAmmo) return;
    this.reloadTimer = 0.9;
    audio.playReload();
  }

  _firePistol() {
    if (this.fireCooldown > 0 || this.reloadTimer > 0) return;
    if (this.ammo <= 0) {
      this._startReload();
      return;
    }

    this.ammo--;
    this.fireCooldown = 0.21;
    this.pistolRecoil = 1.0;
    this.muzzleTimer = 0.075;
    audio.playPistolShot();
    this.game.addShake(0.06);

    const cam = this.game.camera;
    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();
    cam.getWorldPosition(origin);
    cam.getWorldDirection(dir);

    // Muzzle world origin for dramatic 3D tracer bolt
    const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    const muzzleWorld = origin.clone()
      .addScaledVector(dir, 0.85)
      .addScaledVector(rightVec, 0.24)
      .addScaledVector(upVec, -0.18);

    // Generous 3D raycast hit detection against chasing enemy skiers!
    let hitIdx = -1;
    let isHead = false;
    let bestDist = Infinity;
    let hitPos = origin.clone().addScaledVector(dir, 95);

    for (let i = 0; i < this.pursuers.length; i++) {
      const e = this.pursuers[i];
      const headC = new THREE.Vector3(e.x, e.y + 2.2, e.z);
      const bodyC = new THREE.Vector3(e.x, e.y + 1.35, e.z);

      const toH = headC.clone().sub(origin);
      const pH = toH.dot(dir);
      if (pH > 0 && pH < 120 && pH < bestDist) {
        const perpH = toH.clone().addScaledVector(dir, -pH).length();
        if (perpH < 1.05) {
          hitIdx = i; isHead = true; bestDist = pH;
          hitPos = origin.clone().addScaledVector(dir, pH);
          continue;
        }
      }

      const toB = bodyC.clone().sub(origin);
      const pB = toB.dot(dir);
      if (pB > 0 && pB < 120 && pB < bestDist) {
        const perpB = toB.clone().addScaledVector(dir, -pB).length();
        if (perpB < 1.85) {
          hitIdx = i; isHead = false; bestDist = pB;
          hitPos = origin.clone().addScaledVector(dir, pB);
        }
      }
    }

    this.game.particles.addTracer(muzzleWorld, hitPos, 0xffe885, 0.14);

    if (hitIdx >= 0) {
      const e = this.pursuers[hitIdx];
      const isTrick = !this.grounded && (this.flipActive || this.spinActive || this.airBackflips > 0 || this.air360s > 0);
      e.hp -= (isHead || isTrick) ? 2 : 1;
      e.staggerTimer = 0.48;
      e.telegraphTimer = 0;
      if (e.laserLine) e.laserLine.visible = false;

      this.game.flashHitMarker();
      this.game.particles.burst(hitPos, 14, 'hit', 6.5, 1.2);

      if (e.hp <= 0) {
        this.totalKills++;
        if (e.laserLine) this.game.scene.remove(e.laserLine);
        this.pursuers.splice(hitIdx, 1);
        this.wipedPursuers.push({
          group: e.group,
          vx: (Math.random() - 0.5) * 6,
          vy: 7.5,
          vz: 8,
          rotX: -7.5,
          rotZ: (Math.random() - 0.5) * 8,
          life: 2.2
        });
        audio.playEnemyDown();
        this.game.addShake(0.14);
        this.game.particles.burst(hitPos, 24, 'snow', 9, 1.4);

        if (isTrick) {
          this.totalTrickshots++;
          this.slowMoTimer = 0.42;
          this.game.addScore(1000);
          const lbl = this.flipActive ? 'BACKFLIP' : (this.spinActive ? '360' : 'AIRBORNE');
          this.game.showCallout(`★ ${lbl} TRICKSHOT! +1000`, '#f5b942');
        } else if (isHead) {
          this.game.addScore(550);
          this.game.showCallout('HEADSHOT! +550', '#ffcf66');
        } else {
          this.game.addScore(400);
          this.game.showCallout('PURSUER DOWN! +400', '#6ce3ff');
        }
      } else {
        audio.playEnemyHit();
      }
    }

    if (this.ammo === 0) this._startReload();
  }

  _damagePlayer(amount, label = 'HIT!') {
    if (this.invuln > 0 || this.finished) return;
    this.armor = Math.max(0, this.armor - amount);
    this.invuln = 0.9;
    audio.playPlayerHit();
    this.game.addShake(0.32);
    this.game.flashDamage();
    this.game.showCallout(label, '#ff5260');
    if (this.armor <= 0) {
      audio.setSkiCarve(0, 0);
      this.game.failMission('DOWNED ON THE MOUNTAIN', 'Enemy ski troopers overwhelmed you before extraction. Use jumps for Backflips & 360s, and hold RMB to shoot pursuers!');
    }
  }

  update(rawDt) {
    let dt = rawDt;
    const keys = this.game.keys;

    // Hold Right-Click or Shift for Smooth Instant Over-the-Shoulder Look-Back at Chasing Skiers!
    const wantLookBack = !this.finished && (this.game.mouseRightDown || keys['ShiftLeft'] || keys['ShiftRight']);
    this.lookBackBlend += ((wantLookBack ? 1 : 0) - this.lookBackBlend) * (1 - Math.exp(-14 * rawDt));

    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      dt = rawDt * 0.36;
    } else if (wantLookBack) {
      // Subtle tactical adrenaline focus slowdown while looking back to shoot pursuers!
      dt = rawDt * 0.72;
    }

    this.time += dt;
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - rawDt);
    if (this.muzzleTimer > 0) this.muzzleTimer = Math.max(0, this.muzzleTimer - rawDt);
    if (this.pistolRecoil > 0) this.pistolRecoil = Math.max(0, this.pistolRecoil - rawDt * 6.5);
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - rawDt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);

    if (this.reloadTimer > 0) {
      this.reloadTimer -= rawDt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        this.ammo = this.maxAmmo;
      }
    }

    this.game.world.updateAmbient(dt, this.time, false);

    // =========================================
    // 1. 3D DOWNHILL SKI PHYSICS & CARVING
    // =========================================
    if (this.finished) {
      this.speed += (0 - this.speed) * Math.min(1, dt * 2.8);
      this.pos.z -= this.speed * dt;
      this.pos.x += (0 - this.pos.x) * Math.min(1, dt * 2.0);
      this.pos.y = this.game.world.getSkiHeight(this.pos.x, this.pos.z) + 1.65;
      audio.setSkiCarve(this.speed / 35, 0.2);

      this.finishTimer -= rawDt;
      if (this.finishTimer <= 0) {
        audio.setSkiCarve(0, 0);
        this.game.stats.kills = this.totalKills;
        this.game.stats.backflips = this.totalBackflips;
        this.game.stats.spins360 = this.total360s;
        this.game.stats.trickshots = this.totalTrickshots;
        this.game.completeMission();
        return;
      }
    } else {
      let steer = 0;
      if (keys['KeyA'] || keys['ArrowLeft']) steer -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) steer += 1;
      const tuck = keys['KeyW'] || keys['ArrowUp'];
      const brake = keys['KeyS'] || keys['ArrowDown'];

      const targetSpd = (tuck ? 36 : (brake ? 20 : 28.5)) + (this.boostTimer > 0 ? 10.5 : 0);
      this.speed += (targetSpd - this.speed) * (1 - Math.exp(-2.8 * dt));

      // Carve laterally smoothly across the wide 3D snow valley
      const carveSpd = this.grounded ? 19.5 : 9.0;
      this.vx += (steer * carveSpd - this.vx) * (1 - Math.exp(-8.5 * dt));
      this.carveAngle += (-steer * 0.16 - this.carveAngle) * (1 - Math.exp(-9 * dt));

      const prevZ = this.pos.z;
      this.pos.x += this.vx * dt;
      this.pos.z -= this.speed * dt;

      // Gently guide skier inside the snowy canyon walls
      const centerX = this.game.world.getSkiCourseCenterX(this.pos.z);
      const maxOffset = 31;
      if (this.pos.x < centerX - maxOffset) {
        this.pos.x = centerX - maxOffset;
        this.vx = Math.max(0, this.vx);
      } else if (this.pos.x > centerX + maxOffset) {
        this.pos.x = centerX + maxOffset;
        this.vx = Math.min(0, this.vx);
      }

      const groundY = this.game.world.getSkiHeight(this.pos.x, this.pos.z) + 1.65;

      if (this.grounded) {
        // Automatic HUGE alpine launch when cresting a 3D Flagged Kicker Ramp!
        const hitRamp = this.game.world.skiRamps.find(r =>
          Math.abs(this.pos.x - r.x) < r.halfW + 0.8 &&
          prevZ >= r.zLip - 1.5 && this.pos.z <= r.zLip + 1.5
        );
        if (hitRamp) {
          this.grounded = false;
          this.vy = hitRamp.big ? 22.5 : 17.8;
          this.pos.y = groundY + 0.45;
          this.jumpsCount++;
          audio.playSkiJump();
          this.game.particles.burst(new THREE.Vector3(this.pos.x, groundY - 1.4, this.pos.z), 16, 'snow', 8, 1.3);
        } else {
          this.pos.y = groundY;
          this.vy = 0;
        }

        // Crisp continuous snow carving audio + powder particles when carving hard!
        audio.setSkiCarve(Math.min(1, this.speed / 32), Math.abs(steer) * 0.85 + (brake ? 0.6 : 0));
        if ((Math.abs(steer) > 0.1 || brake) && Math.random() < 0.6) {
          this.game.particles.burst(
            new THREE.Vector3(this.pos.x - steer * 0.5, groundY - 1.55, this.pos.z + 0.8),
            2, 'snow', 4.5, 0.8, -12
          );
        }
      } else {
        // AIRBORNE 3D PHYSICS + FIRST-PERSON BACKFLIP & 360 SPIN!
        audio.setSkiCarve(0, 0);
        this.vy -= 21.5 * dt; // Crisp alpine floaty gravity so First-Person flips feel epic!
        this.pos.y += this.vy * dt;

        // Advance First-Person 3D Backflip!
        if (this.flipActive) {
          this.flipProgress += dt / 0.62;
          if (this.flipProgress >= 1) {
            this.flipActive = false;
            this.flipProgress = 0;
            this.airBackflips++;
            this.game.showCallout(this.airBackflips > 1 ? `${this.airBackflips}× BACKFLIP!` : 'BACKFLIP!', '#f5b942');
          }
        }

        // Advance First-Person 3D 360 Spin!
        if (this.spinActive) {
          this.spinProgress += dt / 0.60;
          if (this.spinProgress >= 1) {
            this.spinActive = false;
            this.spinProgress = 0;
            this.air360s++;
            this.game.showCallout(`${this.air360s * 360} SPIN!`, '#6ce3ff');
          }
        }

        // Touchdown on 3D snow slope!
        if (this.pos.y <= groundY && this.vy < 0) {
          this.pos.y = groundY;
          this.grounded = true;
          this.vy = 0;

          // Forgiving heroic landing snap (>= 62% complete lands clean!)
          let crashed = false;
          if (this.flipActive) {
            if (this.flipProgress >= 0.62 || this.flipProgress <= 0.16) {
              if (this.flipProgress >= 0.62) this.airBackflips++;
            } else crashed = true;
            this.flipActive = false;
            this.flipProgress = 0;
          }
          if (this.spinActive) {
            if (this.spinProgress >= 0.60 || this.spinProgress <= 0.18) {
              if (this.spinProgress >= 0.60) this.air360s++;
            } else crashed = true;
            this.spinActive = false;
            this.spinProgress = 0;
          }

          if (crashed) {
            this.speed *= 0.65;
            this.airBackflips = 0;
            this.air360s = 0;
            this.game.particles.burst(new THREE.Vector3(this.pos.x, groundY - 1.5, this.pos.z), 20, 'snow', 9, 1.5);
            this._damagePlayer(14, 'ROUGH LANDING!');
          } else {
            const total = this.airBackflips + this.air360s;
            if (total > 0) {
              this.totalBackflips += this.airBackflips;
              this.total360s += this.air360s;
              let pts = this.airBackflips * 500 + this.air360s * 500;
              if (total >= 2) pts = Math.round(pts * 1.45);
              this.game.addScore(pts);
              this.boostTimer = 2.0;
              this.ammo = this.maxAmmo;
              this.reloadTimer = 0;
              this.armor = Math.min(100, this.armor + 8);
              audio.playTrickLand(total);
              this.game.addShake(0.12);

              let msg = `STOMPED! +${pts} (RELOADED!)`;
              if (this.airBackflips > 0 && this.air360s > 0) msg = `BACKFLIP + 360 COMBO! +${pts}`;
              else if (this.airBackflips >= 2) msg = `DOUBLE BACKFLIP! +${pts}`;
              else if (this.air360s >= 2) msg = `720 SPIN! +${pts}`;
              this.game.showCallout(msg, '#8ef5b3');
              this.game.particles.burst(new THREE.Vector3(this.pos.x, groundY - 1.5, this.pos.z), 24, 'snow', 9, 1.5);
            } else {
              this.game.particles.burst(new THREE.Vector3(this.pos.x, groundY - 1.5, this.pos.z), 10, 'snow', 5.5, 1.2);
            }
            this.airBackflips = 0;
            this.air360s = 0;
          }
        }
      }

      // Rock obstacle collisions (jump over or carve around!)
      for (const rk of this.game.world.skiRocks) {
        const dz = Math.abs(this.pos.z - rk.z);
        if (dz > 3.5) continue;
        const dx = Math.abs(this.pos.x - rk.x);
        const dy = (this.pos.y - 1.5) - rk.y;
        if (dx < rk.r + 0.65 && dz < rk.r + 0.65 && dy < rk.r * 0.85) {
          this.speed = Math.max(16, this.speed * 0.7);
          this._damagePlayer(14, 'CLIPPED A BOULDER!');
        }
      }

      // Check Army Helicopter Extraction LZ Arrival!
      if (-this.pos.z >= this.game.world.skiLength) {
        this.finished = true;
        this.finishTimer = 2.4;
        this.lookBackBlend = 0;
        this.lookYaw = 0;
        this.lookPitch = -0.04;
        this.game.addScore(1000);
        audio.playVictory();
        this.game.showCallout('★ EXTRACTION REACHED! +1000', '#f5b942');
        this.game.showRadio('ARMY CHOPPER // EVAC-1', 'Sniper aboard! Lifting off from White Peak—outstanding mission, soldier!');
      }
    }

    // =========================================
    // 2. UPDATE 3D CAMERA & FIRST-PERSON SKIS + PISTOL
    // =========================================
    const cam = this.game.camera;
    const flipPitch = this.flipActive ? (this.flipProgress * Math.PI * 2) : 0; // Positive X rotation pitches head BACKWARD (true Backflip!)
    const spinYaw = this.spinActive ? (this.spinProgress * Math.PI * 2) : 0;
    const lookBackYaw = this.lookBackBlend * Math.PI;

    // Wide FOV adrenaline feel when tucked or boosting!
    const targetFov = 78 + (this.boostTimer > 0 ? 11 : 0) + Math.max(0, (this.speed - 28) * 0.6);
    cam.fov += (targetFov - cam.fov) * (1 - Math.exp(-8 * rawDt));
    cam.updateProjectionMatrix();

    cam.position.copy(this.pos);
    cam.rotation.order = 'YXZ';
    const slopeTilt = this.grounded ? -0.14 : 0;
    cam.rotation.set(
      this.lookPitch + slopeTilt * (1 - this.lookBackBlend) + flipPitch,
      this.lookYaw + lookBackYaw + spinYaw,
      this.carveAngle * (1 - this.lookBackBlend)
    );

    // Animate First-Person 3D Pistol (recoil blowback, reload tilt, muzzle flash, speed sway)
    const vm = this.game.vm;
    const reloadTilt = this.reloadTimer > 0 ? Math.sin((1 - this.reloadTimer / 0.9) * Math.PI) : 0;
    vm.pistolRig.position.set(
      Math.sin(this.time * 6) * 0.008,
      -reloadTilt * 0.22,
      this.pistolRecoil * 0.09
    );
    vm.pistolRig.rotation.set(this.pistolRecoil * 0.28 - reloadTilt * 0.7, 0, -reloadTilt * 0.5);
    vm.pistolSlide.position.z = this.pistolRecoil * 0.045;
    vm.pistolFlash.visible = this.muzzleTimer > 0;
    vm.pistolFlash.rotation.z = Math.random() * Math.PI;
    vm.pistolLight.intensity = this.muzzleTimer > 0 ? 6 : 0;

    // Hide ski tips briefly only when looking strictly 180 deg backward over shoulder so they don't float weirdly backwards
    vm.skisGroup.visible = this.lookBackBlend < 0.45;
    vm.skisGroup.rotation.z = this.carveAngle * 1.4;
    vm.skisGroup.rotation.x = this.grounded ? -0.08 : 0.22;

    // =========================================
    // 3. ENEMY 3D SKI PURSUERS AI & SHOOTING
    // =========================================
    const distDown = Math.max(0, -this.pos.z);
    if (!this.finished && distDown < this.game.world.skiLength - 180) {
      const maxActive = distDown > 750 ? 2 : 1;
      if (this.pursuers.length === 0 && this.nextSpawnDist > distDown + 110) {
        this.nextSpawnDist = distDown + 100;
      }
      if (distDown >= this.nextSpawnDist && this.pursuers.length < maxActive) {
        const tier = distDown > 1000 ? 2 : (distDown > 450 ? 1 : 0);
        const side = Math.random() < 0.5 ? -1 : 1;
        this._spawnPursuer(22 + Math.random() * 8, side * (6 + Math.random() * 5), tier);
        this.nextSpawnDist = distDown + 210 + Math.random() * 80;
        if (this.totalKills === 1) {
          this.game.showRadio('ARMY HQ // RADAR', 'Fresh enemy ski troopers dropping in behind your flank! Hold RMB to look back and shoot them!');
        }
      }
    }

    for (let i = this.pursuers.length - 1; i >= 0; i--) {
      const e = this.pursuers[i];
      if (e.staggerTimer > 0) e.staggerTimer = Math.max(0, e.staggerTimer - dt);
      e.beacon.rotation.y += dt * 4;
      e.leftPole.rotation.x = -0.45 + Math.sin(this.time * 10 + i) * 0.35;

      // Rubber-band pace behind & flanking the player so chasing ski duels stay thrilling!
      if (this.finished) {
        e.speed *= (1 - dt * 2.5);
      } else {
        const gapZ = e.z - this.pos.z; // positive = behind player
        const desired = e.desiredZGap + i * 7;
        const catchup = (gapZ - desired) * 1.4;
        const targetSpd = Math.max(16, Math.min(46, this.speed + catchup)) * (e.staggerTimer > 0 ? 0.65 : 1);
        e.speed += (targetSpd - e.speed) * (1 - Math.exp(-4.5 * dt));
      }

      e.flankTimer -= dt;
      if (e.flankTimer <= 0) {
        e.flankTimer = 2.4 + Math.random() * 2.0;
        e.flankSide = -e.flankSide;
        e.flankOffset = e.flankSide * (5.5 + Math.random() * 6.5);
      }

      e.z -= e.speed * dt;
      const goalX = this.pos.x + e.flankOffset;
      e.x += (goalX - e.x) * (1 - Math.exp(-2.8 * dt));
      const gy = this.game.world.getSkiHeight(e.x, e.z);

      // Jump cleanly off ramps
      const onRamp = this.game.world.skiRamps.some(r => Math.abs(e.x - r.x) < r.halfW && Math.abs(e.z - r.zLip) < 2.5);
      if (e.grounded && onRamp) {
        e.grounded = false;
        e.vy = 14.5;
      }
      if (!e.grounded) {
        e.vy -= 21 * dt;
        e.y += e.vy * dt;
        if (e.y <= gy) { e.y = gy; e.grounded = true; e.vy = 0; }
      } else {
        e.y = gy;
      }

      e.group.position.set(e.x, e.y, e.z);
      e.group.rotation.y = Math.atan2(this.pos.x - e.x, this.pos.z - e.z) + Math.PI;

      // Enemy telegraph red laser -> fire tracer shot!
      const dPlayer = Math.hypot(this.pos.x - e.x, this.pos.z - e.z);
      if (!this.finished && e.staggerTimer <= 0 && dPlayer < 48 && dPlayer > 6) {
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          // Draw crisp red aiming laser beam toward player!
          const lPos = e.laserLine.geometry.attributes.position;
          lPos.setXYZ(0, e.x, e.y + 1.55, e.z);
          lPos.setXYZ(1, this.pos.x, this.pos.y - 0.35, this.pos.z);
          lPos.needsUpdate = true;
          e.laserLine.visible = true;

          if (e.telegraphTimer <= 0) {
            e.laserLine.visible = false;
            audio.playEnemyShot();
            const start = new THREE.Vector3(e.x, e.y + 1.55, e.z);
            const aim = new THREE.Vector3(
              this.pos.x + (Math.random() - 0.5) * 2.2,
              this.pos.y - 0.25 + (Math.random() - 0.5) * 1.4,
              this.pos.z - 2.0
            );
            const dir = aim.sub(start).normalize();
            const pMesh = new THREE.Mesh(
              new THREE.SphereGeometry(0.18, 6, 6),
              new THREE.MeshBasicMaterial({ color: 0xff4052 })
            );
            pMesh.position.copy(start);
            this.game.scene.add(pMesh);
            this.enemyProjectiles.push({
              mesh: pMesh,
              vel: dir.multiplyScalar(78 + e.speed),
              life: 1.4
            });
            e.fireTimer = 2.4 + Math.random() * 1.4;
          }
        } else {
          e.laserLine.visible = false;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0) e.telegraphTimer = 0.72;
        }
      } else {
        e.laserLine.visible = false;
      }
    }

    // Ragdoll tumbled pursuers
    for (let i = this.wipedPursuers.length - 1; i >= 0; i--) {
      const w = this.wipedPursuers[i];
      w.life -= dt;
      w.vy -= 22 * dt;
      w.group.position.x += w.vx * dt;
      w.group.position.y += w.vy * dt;
      w.group.position.z += w.vz * dt;
      w.group.rotation.x += w.rotX * dt;
      w.group.rotation.z += w.rotZ * dt;
      const gy = this.game.world.getSkiHeight(w.group.position.x, w.group.position.z);
      if (w.group.position.y < gy) {
        w.group.position.y = gy;
        w.vy = Math.abs(w.vy) * 0.3;
      }
      if (w.life <= 0) {
        this.game.scene.remove(w.group);
        this.wipedPursuers.splice(i, 1);
      }
    }

    // Enemy projectiles
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      ep.life -= dt;
      ep.mesh.position.addScaledVector(ep.vel, dt);
      let rem = ep.life <= 0;
      if (!rem && ep.mesh.position.distanceTo(this.pos) < 1.75) {
        rem = true;
        this._damagePlayer(15, 'HIT BY ENEMY SKIER!');
      }
      if (rem) {
        this.game.scene.remove(ep.mesh);
        this.enemyProjectiles.splice(i, 1);
      }
    }

    // =========================================
    // 4. UPDATE HUD, AIR TRICK HINT & PURSUER RADAR
    // =========================================
    const pct = Math.min(100, (distDown / this.game.world.skiLength) * 100);
    const remainM = Math.max(0, Math.round(this.game.world.skiLength - distDown));
    this.game.updateProgress(pct, remainM > 0 ? `${remainM}m TO CHOPPER` : 'EXTRACTION LZ!');
    this.game.updateHealth(this.armor);
    this.game.updateSkiUI(this.ammo, this.maxAmmo, this.reloadTimer > 0, Math.round(this.speed * 3.1), this.pursuers.length);
    this.game.setAirTrickHint(!this.grounded && !this.finished);
    this.game.setBoostFX(this.boostTimer > 0);

    // Pursuer directional radar banner
    if (!this.finished && this.pursuers.length > 0) {
      let nearest = this.pursuers[0];
      let bestD = Infinity;
      for (const e of this.pursuers) {
        const d = Math.hypot(e.x - this.pos.x, e.z - this.pos.z);
        if (d < bestD) { bestD = d; nearest = e; }
      }
      const dx = nearest.x - this.pos.x;
      const dz = nearest.z - this.pos.z;
      let dirTxt = '▼ BEHIND';
      if (dz < 2) dirTxt = dx < 0 ? '◄ LEFT FLANK' : '► RIGHT FLANK';
      else if (dx < -4.5) dirTxt = '↙ REAR LEFT';
      else if (dx > 4.5) dirTxt = '↘ REAR RIGHT';

      const hint = this.lookBackBlend < 0.5 ? ' — HOLD RMB TO LOOK BACK & SHOOT' : ' — SHOOT (LMB)!';
      this.game.setPursuerRadar(true, `⚠ ENEMY SKIER ${dirTxt} · ${Math.round(bestD)}m${hint}`);
    } else {
      this.game.setPursuerRadar(false);
    }
  }
}
