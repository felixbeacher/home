import * as THREE from '../vendor/three.module.min.js';
import { audio } from './audio.js';

export class Act4Ski3D {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.finished = false;
    this.finishTimer = 0;
    this.jumpsCount = 0;

    this.pos = new THREE.Vector3(0, this.game.world.getSkiHeight(0, -10) + 1.68, -10);
    this.vx = 0;
    this.vy = 0;
    this.speed = 31;
    this.grounded = true;
    this.carveAngle = 0;
    this.tuckBlend = 0;
    this.landCompress = 0;
    this.health = 100;
    this.invuln = 0;
    this.boostTimer = 0;

    // Colossal 3D Avalanche tracking behind player!
    this.avalancheZ = 44; // 54m behind starting pos (-10)
    this.avalancheSpeed = 30.5;
    this.minAvalancheGap = 999;
    this.avParticleTimer = 0;

    this.lookYaw = 0;
    this.lookPitch = -0.10;
    this.lookBackBlend = 0;

    this.flipActive = false;
    this.flipProgress = 0;
    this.spinActive = false;
    this.spinProgress = 0;
    this.airBackflips = 0;
    this.air360s = 0;

    this.totalBackflips = 0;
    this.total360s = 0;
  }

  enter() {
    this.reset();
    this.game.world.setActiveRegion(4);
    this.game.world.updateAvalanche(this.avalancheZ, this.pos.x, 0.016, 0);
    this.game.vm.setMode('ski');
    this.game.setScopeOverlay(false);
    this.game.showInteractPrompt(false);
    this.game.showCrosshair(false);
    this.game.setCommsStatus('online');
    this.game.setWhiteout(0);
    this.game.camera.fov = 78;
    this.game.camera.updateProjectionMatrix();
    audio.setWind(0.55, 520);
    audio.playAvalancheCrack();
    audio.setAvalancheRoar(0.45);

    this.game.setHUD({
      actBadge: 'ACT IV',
      actName: 'FREE-RIDE AVALANCHE ESCAPE',
      objective: 'Carve freely off the open mountain & outrun the roaring avalanche to the valley Helicopter LZ!',
      progressLabel: 'VALLEY EXTRACTION LZ',
      vitalLabel: 'HEALTH',
      panel: 'ski',
      controls: [
        ['A / D', 'Carve Open Mountain'],
        ['W / S', 'Aero Tuck / Powder Brake'],
        ['SPACE', 'Jump / Pop Cornice'],
        ['Q / 2 (in air)', '3D Backflip'],
        ['E / 1 (in air)', '3D 360 Spin'],
        ['HOLD RMB / SHIFT', 'Look Back at Avalanche']
      ]
    });
    this.game.showBanner(
      'ACT IV',
      'AVALANCHE ESCAPE',
      'Pick your own line down the open backcountry face! Stomp Backflips & 360s off natural cornices for speed surges!'
    );
    this.game.showRadio(
      'EVAC-1 // EXTRACTION CHOPPER',
      'Alpha-1, we have your signal clear of the jammer! Massive avalanche tearing down the face right behind you—tuck hard (W), ride any line down the open bowls, and hit natural cliffs for Backflips (Q) & 360s (E)!'
    );
  }

  onMouseMove(dx, dy) {
    if (this.finished) return;
    const sens = 0.0023;
    this.lookYaw -= dx * sens;
    if (this.lookYaw > Math.PI) this.lookYaw -= Math.PI * 2;
    if (this.lookYaw < -Math.PI) this.lookYaw += Math.PI * 2;
    this.lookPitch = Math.max(-0.85, Math.min(0.75, this.lookPitch - dy * sens));
  }

  onMouseDown() {}

  onKeyDown(code) {
    if (this.finished) return;
    if (code === 'Space') this._tryJump();
    else if (code === 'KeyQ' || code === 'Digit2') this._startTrick('backflip');
    else if (code === 'KeyE' || code === 'Digit1') this._startTrick('360');
  }

  _tryJump() {
    const groundY = this.game.world.getSkiHeight(this.pos.x, this.pos.z) + 1.68;
    if (this.grounded || (this.pos.y - groundY < 1.35 && this.vy <= 2)) {
      const onCornice = this.game.world.skiRamps.some(r =>
        Math.abs(this.pos.x - r.x) < r.halfW + 1.5 &&
        this.pos.z <= r.zStart + 2 && this.pos.z >= r.zLip - 4
      );
      this.grounded = false;
      this.vy = onCornice ? 19.6 : 14.2;
      this.jumpsCount++;
      audio.playSkiJump();
      this.game.particles.burst(new THREE.Vector3(this.pos.x, groundY - 1.5, this.pos.z), 12, 'snow', 6.5, 1.3);
    }
  }

  _startTrick(kind) {
    if (this.grounded) return;
    const airH = this.pos.y - (this.game.world.getSkiHeight(this.pos.x, this.pos.z) + 1.68);
    if (airH < 1.1 && this.vy < -6) return;

    if (kind === 'backflip' && !this.flipActive) {
      this.flipActive = true;
      this.flipProgress = 0;
      audio.playTrickWhoosh('backflip');
      if (this.vy < 3.5) this.vy += 2.6;
    } else if (kind === '360' && !this.spinActive) {
      this.spinActive = true;
      this.spinProgress = 0;
      audio.playTrickWhoosh('360');
      if (this.vy < 3.5) this.vy += 2.2;
    }
  }

  _damagePlayer(amount, label = 'IMPACT!') {
    if (this.invuln > 0 || this.finished) return;
    this.health = Math.max(0, this.health - amount);
    this.invuln = 0.85;
    audio.playPlayerHit();
    this.game.addShake(0.32);
    this.game.flashDamage();
    this.game.showCallout(label, '#ff5964');
    if (this.health <= 0) {
      audio.setSkiCarve(0, 0);
      audio.setAvalancheRoar(0);
      this.game.setWhiteout(0);
      this.game.failMission('WIPED OUT ON THE BACKCOUNTRY FACE', 'Hard terrain impacts took you out before the valley LZ. Carve smoothly around granite boulders and spruce trunks!');
    }
  }

  update(rawDt) {
    const dt = rawDt;
    const keys = this.game.keys;

    const wantLookBack = !this.finished && (this.game.mouseRightDown || keys['ShiftLeft'] || keys['ShiftRight']);
    this.lookBackBlend += ((wantLookBack ? 1 : 0) - this.lookBackBlend) * (1 - Math.exp(-12 * rawDt));

    this.time += dt;
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - rawDt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    this.landCompress *= Math.exp(-9 * dt);

    this.game.world.updateAmbient(dt, this.time, false);

    let steer = 0;
    let tuck = false;
    let brake = false;

    if (this.finished) {
      // Smooth glide into the valley Extraction Helicopter LZ while avalanche slams to a halt on the upper apron!
      this.speed += (0 - this.speed) * Math.min(1, dt * 2.4);
      this.pos.z -= this.speed * dt;
      this.pos.x += (0 - this.pos.x) * Math.min(1, dt * 1.8);
      this.pos.y = this.game.world.getSkiHeight(this.pos.x, this.pos.z) + 1.68;
      this.avalancheSpeed *= Math.exp(-1.4 * dt);
      this.avalancheZ -= this.avalancheSpeed * dt;
      audio.setSkiCarve(this.speed / 35, 0.2);
      audio.setAvalancheRoar(Math.max(0.05, 0.35 * (this.finishTimer / 2.6)));
      this.game.setWhiteout(0);

      this.finishTimer -= rawDt;
      if (this.finishTimer <= 0) {
        audio.setSkiCarve(0, 0);
        audio.setAvalancheRoar(0);
        this.game.stats.backflips = this.totalBackflips;
        this.game.stats.spins360 = this.total360s;
        this.game.stats.avalancheMargin = `${Math.max(0, Math.round(this.minAvalancheGap))}m MIN GAP`;
        this.game.completeMission();
        return;
      }
    } else {
      if (keys['KeyA'] || keys['ArrowLeft']) steer -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) steer += 1;
      tuck = !!(keys['KeyW'] || keys['ArrowUp']);
      brake = !!(keys['KeyS'] || keys['ArrowDown']);

      this.tuckBlend += ((tuck && this.grounded ? 1 : 0) - this.tuckBlend) * (1 - Math.exp(-8 * dt));

      // Responsive open-mountain freeride ski speed & carving physics
      const targetSpd = (tuck ? 41.5 : (brake ? 20.5 : 32.0)) + (this.boostTimer > 0 ? 11.5 : 0);
      this.speed += (targetSpd - this.speed) * (1 - Math.exp(-2.6 * dt));

      // Wide fluid backcountry carving!
      const carveSpd = this.grounded ? 27.5 : 10.5;
      this.vx += (steer * carveSpd - this.vx) * (1 - Math.exp(-7.2 * dt));
      this.carveAngle += (-steer * 0.19 - this.carveAngle) * (1 - Math.exp(-8.5 * dt));

      const prevZ = this.pos.z;
      this.pos.x += this.vx * dt;
      this.pos.z -= this.speed * dt;

      // TRUE OPEN MOUNTAIN FREEDOM: 400m+ wide playable backcountry terrain (only natural cliff walls far out at ±200m!)
      const valleyCenter = this.game.world.getSkiValleyCenterX(this.pos.z);
      const maxOffset = 200;
      if (this.pos.x < valleyCenter - maxOffset) {
        this.pos.x = valleyCenter - maxOffset;
        this.vx = Math.max(0, this.vx);
      } else if (this.pos.x > valleyCenter + maxOffset) {
        this.pos.x = valleyCenter + maxOffset;
        this.vx = Math.min(0, this.vx);
      }

      const groundY = this.game.world.getSkiHeight(this.pos.x, this.pos.z) + 1.68;

      if (this.grounded) {
        // Natural wind-sculpted backcountry snow cornice launches!
        const hitCornice = this.game.world.skiRamps.find(r =>
          Math.abs(this.pos.x - r.x) < r.halfW + 1.0 &&
          prevZ >= r.zLip - 1.8 && this.pos.z <= r.zLip + 1.8
        );
        if (hitCornice) {
          this.grounded = false;
          this.vy = hitCornice.big ? 23.2 : 18.2;
          this.pos.y = groundY + 0.45;
          this.jumpsCount++;
          audio.playSkiJump();
          this.game.particles.burst(new THREE.Vector3(this.pos.x, groundY - 1.4, this.pos.z), 16, 'snow', 8, 1.3);
        } else {
          this.pos.y = groundY;
          this.vy = 0;
        }

        audio.setSkiCarve(Math.min(1, this.speed / 34), Math.abs(steer) * 0.9 + (brake ? 0.65 : 0));
        if ((Math.abs(steer) > 0.1 || brake) && Math.random() < 0.72) {
          this.game.particles.burst(
            new THREE.Vector3(this.pos.x - steer * 0.6, groundY - 1.55, this.pos.z + 0.9),
            3, 'powder', 4.8, 0.9, -11, 0.9
          );
        }
      } else {
        audio.setSkiCarve(0, 0);
        this.vy -= 21.2 * dt;
        this.pos.y += this.vy * dt;

        if (this.flipActive) {
          this.flipProgress += dt / 0.62;
          if (this.flipProgress >= 1) {
            this.flipActive = false;
            this.flipProgress = 0;
            this.airBackflips++;
            this.game.showCallout(this.airBackflips > 1 ? `${this.airBackflips}× BACKFLIP!` : 'BACKFLIP!', '#f5b942');
          }
        }

        if (this.spinActive) {
          this.spinProgress += dt / 0.60;
          if (this.spinProgress >= 1) {
            this.spinActive = false;
            this.spinProgress = 0;
            this.air360s++;
            this.game.showCallout(`${this.air360s * 360} SPIN!`, '#9ee6ff');
          }
        }

        if (this.pos.y <= groundY && this.vy < 0) {
          this.pos.y = groundY;
          this.grounded = true;
          this.vy = 0;
          this.landCompress = 0.48;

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
            this.speed = Math.max(16, this.speed * 0.62);
            this.airBackflips = 0;
            this.air360s = 0;
            this.game.particles.burst(new THREE.Vector3(this.pos.x, groundY - 1.5, this.pos.z), 22, 'powder', 9, 1.5, -10, 1.4);
            this._damagePlayer(14, 'ROUGH LANDING — AVALANCHE CLOSING!');
          } else {
            const total = this.airBackflips + this.air360s;
            if (total > 0) {
              this.totalBackflips += this.airBackflips;
              this.total360s += this.air360s;
              let pts = this.airBackflips * 500 + this.air360s * 500;
              if (total >= 2) pts = Math.round(pts * 1.45);
              this.game.addScore(pts);
              this.boostTimer = 2.4;
              audio.playTrickLand();
              this.game.addShake(0.12);

              let msg = `STOMPED! +${pts} (SPEED SURGE!)`;
              if (this.airBackflips > 0 && this.air360s > 0) msg = `BACKFLIP + 360 COMBO! +${pts}`;
              else if (this.airBackflips >= 2) msg = `DOUBLE BACKFLIP! +${pts}`;
              else if (this.air360s >= 2) msg = `720 SPIN! +${pts}`;
              this.game.showCallout(msg, '#8ef5b3');
              this.game.particles.burst(new THREE.Vector3(this.pos.x, groundY - 1.5, this.pos.z), 24, 'powder', 9, 1.5, -10, 1.2);
            } else {
              audio.playTrickLand();
              this.game.particles.burst(new THREE.Vector3(this.pos.x, groundY - 1.5, this.pos.z), 10, 'snow', 5.5, 1.2);
            }
            this.airBackflips = 0;
            this.air360s = 0;
          }
        }
      }

      // Natural Alpine Boulder & Spruce Trunk Collisions
      for (const rk of this.game.world.skiRocks) {
        const dz = Math.abs(this.pos.z - rk.z);
        if (dz > 4.0) continue;
        const dx = Math.abs(this.pos.x - rk.x);
        const dy = (this.pos.y - 1.55) - rk.y;
        if (dx < rk.r + 0.6 && dz < rk.r + 0.6 && dy < rk.r * 0.85) {
          this.speed = Math.max(15, this.speed * 0.64);
          this._damagePlayer(15, 'CLIPPED GRANITE BOULDER!');
        }
      }
      for (const tr of this.game.world.skiTrees) {
        const dz = Math.abs(this.pos.z - tr.z);
        if (dz > 2.2) continue;
        const dx = Math.abs(this.pos.x - tr.x);
        if (dx < tr.r * 0.65 && dz < tr.r * 0.65 && (this.pos.y - 1.55) < tr.y + 4.5) {
          this.speed = Math.max(16, this.speed * 0.68);
          this._damagePlayer(12, 'CLIPPED SPRUCE TREE!');
        }
      }

      // ============================================================
      // COLOSSAL 3D AVALANCHE ADVANCE & PROXIMITY TENSION ENGINE!
      // ============================================================
      const distDown = Math.max(0, -this.pos.z);
      const runFrac = Math.min(1, distDown / this.game.world.skiLength);
      const gap = this.avalancheZ - this.pos.z; // Positive = behind player!
      this.minAvalancheGap = Math.min(this.minAvalancheGap, gap);

      // Base avalanche pace ramps steadily down the mountain; gentle elastic tension keeps it thrillingly visible behind you!
      let targetAvSpd = 30.8 + runFrac * 4.4;
      if (gap > 95) targetAvSpd += Math.min(8.5, (gap - 95) * 0.16);
      else if (gap < 22) targetAvSpd -= 1.2; // Fair recovery window if you tuck hard!

      this.avalancheSpeed += (targetAvSpd - this.avalancheSpeed) * Math.min(1, dt * 2.2);
      this.avalancheZ -= this.avalancheSpeed * dt;

      const liveGap = this.avalancheZ - this.pos.z;
      const proximity = Math.max(0, Math.min(1, 1 - (liveGap - 6) / 95));
      audio.setAvalancheRoar(0.22 + proximity * 0.78);

      // Seismic earth tremor & creeping whiteout mist as the wall looms right behind you!
      if (liveGap < 55) {
        this.game.addShake(Math.pow(1 - liveGap / 55, 1.8) * 0.085);
      }
      const whiteoutAmt = liveGap < 34 ? Math.max(0, Math.min(0.88, (34 - liveGap) / 31)) : 0;
      this.game.setWhiteout(whiteoutAmt);

      // Swirling avalanche powder plumes bursting off the crest behind you
      this.avParticleTimer -= dt;
      if (this.avParticleTimer <= 0) {
        this.avParticleTimer = 0.14;
        const px = this.pos.x + (Math.random() - 0.5) * 70;
        const pz = this.avalancheZ - 6;
        const py = this.game.world.getSkiHeight(px, pz) + 4 + Math.random() * 12;
        this.game.particles.burst(new THREE.Vector3(px, py, pz), 3, 'powder', 12, 1.8, -6, 3.2);
      }

      // Engulfed by the roaring avalanche wall!
      if (liveGap <= 3.0) {
        audio.setSkiCarve(0, 0);
        audio.setAvalancheRoar(0.15);
        this.game.setWhiteout(0.95);
        this.game.failMission(
          'BURIED BY THE AVALANCHE',
          'The wall of snow swallowed your line. Hold W for aero tuck, carve clean around boulders, and stomp Backflips (Q) or 360s (E) off natural cornices for speed bursts!'
        );
        return;
      }

      // Valley Floor Army Extraction LZ Reached!
      if (-this.pos.z >= this.game.world.skiLength) {
        this.finished = true;
        this.finishTimer = 2.6;
        this.lookBackBlend = 0;
        this.lookYaw = 0;
        this.lookPitch = -0.04;
        this.game.addScore(1000 + Math.round(Math.max(0, liveGap) * 8));
        audio.playVictory();
        this.game.showCallout('★ OUTRAN THE AVALANCHE! +1000', '#f5b942');
        this.game.showRadio('EVAC-1 // EXTRACTION CHOPPER', 'Touchdown confirmed—you beat the slide right to the valley floor! Pulling pitch and clearing the ridge—outstanding work, Alpha-1.');
      }
    }

    // Update the colossal 3D Avalanche Wall geometry tracking behind player!
    this.game.world.updateAvalanche(this.avalancheZ, this.pos.x, dt, this.time);

    // First-Person Camera (aero tuck drop, knee landing compression, 3D Backflips & 360s, shoulder-check look-back!)
    const cam = this.game.camera;
    const flipPitch = this.flipActive ? (this.flipProgress * Math.PI * 2) : 0;
    const spinYaw = this.spinActive ? (this.spinProgress * Math.PI * 2) : 0;
    const lookBackYaw = this.lookBackBlend * Math.PI;

    const targetFov = 78 + (this.boostTimer > 0 ? 11 : 0) + this.tuckBlend * 6 + Math.max(0, (this.speed - 31) * 0.55);
    cam.fov += (targetFov - cam.fov) * (1 - Math.exp(-8 * rawDt));
    cam.updateProjectionMatrix();

    const eyeDrop = this.tuckBlend * 0.34 + this.landCompress * 0.36;
    cam.position.set(this.pos.x, this.pos.y - eyeDrop, this.pos.z);
    cam.rotation.order = 'YXZ';
    const slopeTilt = this.grounded ? -0.14 : 0;
    cam.rotation.set(
      this.lookPitch + slopeTilt * (1 - this.lookBackBlend) + flipPitch,
      this.lookYaw + lookBackYaw + spinYaw,
      this.carveAngle * (1 - this.lookBackBlend)
    );

    // Realistic First-Person Skis & Articulated Ski Poles Animation!
    const vm = this.game.vm;
    const showFrontGear = this.lookBackBlend < 0.45;
    vm.skisGroup.visible = showFrontGear;
    vm.skiPolesGroup.visible = showFrontGear;

    vm.skisGroup.rotation.z = this.carveAngle * 1.45;
    vm.skisGroup.rotation.x = this.grounded ? (-0.08 + this.landCompress * 0.14) : 0.24;

    const airSpread = this.grounded ? 0 : 0.14;
    const poleBob = this.grounded ? Math.sin(this.time * 9.5) * 0.015 : 0;
    vm.leftSkiPole.position.set(
      -0.42 - airSpread + this.tuckBlend * 0.12,
      -0.34 + this.tuckBlend * 0.08 - this.landCompress * 0.08 + poleBob,
      -0.46 - this.tuckBlend * 0.1
    );
    vm.rightSkiPole.position.set(
      0.42 + airSpread - this.tuckBlend * 0.12,
      -0.34 + this.tuckBlend * 0.08 - this.landCompress * 0.08 - poleBob,
      -0.46 - this.tuckBlend * 0.1
    );
    vm.leftSkiPole.rotation.set(this.tuckBlend * 0.48 - airSpread * 1.6, 0, this.carveAngle * 0.8 + airSpread * 1.4);
    vm.rightSkiPole.rotation.set(this.tuckBlend * 0.48 - airSpread * 1.6, 0, this.carveAngle * 0.8 - airSpread * 1.4);

    // Update HUD Telemetry
    const distDown = Math.max(0, -this.pos.z);
    const pct = Math.min(100, (distDown / this.game.world.skiLength) * 100);
    const remainM = Math.max(0, Math.round(this.game.world.skiLength - distDown));
    const avGapM = Math.max(0, Math.round(this.avalancheZ - this.pos.z));

    this.game.updateProgress(pct, remainM > 0 ? `${remainM}m TO LZ` : 'EXTRACTION LZ!');
    this.game.updateHealth(this.health);
    this.game.updateSkiUI(Math.round(this.speed * 3.1), avGapM, Math.round(this.pos.y));
    this.game.setAirTrickHint(!this.grounded && !this.finished);
    this.game.setBoostFX(this.boostTimer > 0);

    if (!this.finished && avGapM < 65) {
      const warn = avGapM < 24
        ? `⚠ AVALANCHE ${avGapM}m BEHIND — HOLD [W] TUCK / STOMP A TRICK!`
        : `⚠ AVALANCHE ${avGapM}m BEHIND — HOLD [RMB] TO LOOK BACK`;
      this.game.setPursuerRadar(true, warn);
    } else {
      this.game.setPursuerRadar(false);
    }
  }
}
