import * as THREE from '../vendor/three.module.min.js';
import { audio } from './audio.js';

export class Act3Snipe3D {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.hasSniper = false;
    this.stance = 'stand'; // 'stand' | 'prone' (toggle anytime with C or Ctrl!)
    this.eyeOffset = 1.85; // 1.85 standing, 0.78 prone on snow patch
    this.pos = new THREE.Vector3(0, this.game.world.getSummitHeight(0, -4.0) + 1.85, -4.0);
    this.yaw = 0;
    this.pitch = -0.22; // Looking clearly over the snow plateau toward rifle & Outpost K-7 below!

    this.time = 0;
    this.stepAccum = 0;
    this.bobPhase = 0;
    this.equipAnim = 0;

    this.scoped = false;
    this.zoomFov = 14.0; // 4x (14 deg) or 8x (7 deg)
    this.currentFov = 72;
    this.breath = 100;
    this.holdingBreath = false;
    this.breathExhausted = false;
    this.heartbeatTimer = 0;

    this.boltTimer = 0;
    this.recoilPitch = 0;
    this.muzzleTimer = 0;
    this.shotsFired = 0;

    this.alerted = false;
    this.spyConfirmed = false;
    this.spyKilled = false;
    this.slowMoTimer = 0;
    this.finishTimer = 0;

    this.scanTarget = null;
    this.scanProgress = 0;

    this._resetBase();
  }

  _resetBase() {
    for (const n of this.game.world.npcs) {
      n.group.position.copy(n.waypoints[0]);
      n.root.rotation.set(0, 0, 0);
      n.wpIdx = 0;
      n.pauseTimer = n.isSpy ? 2.4 : 1.0;
      n.alive = true;
      n.fleeing = false;
      n.scanned = false;
      n.fallAngle = 0;
      if (n.markerDiamond) n.markerDiamond.visible = n.isSpy;
      if (n.signalRing) n.signalRing.visible = true;
    }
    for (const b of this.game.world.fuelBarrels) {
      b.intact = true;
      b.group.visible = true;
    }
  }

  enter(opts = {}) {
    this.reset();
    this.game.world.setActiveRegion(3);
    this.game.world.pickupSniper.visible = true;
    this.game.world.climbStartBeacon.visible = false;
    this.game.vm.setMode('none');
    this.game.camera.fov = 72;
    this.game.camera.updateProjectionMatrix();
    this.game.showCrosshair(true);
    this.game.setScopeOverlay(false);
    this.game.showInteractPrompt(false);
    audio.setWind(0.24, 310);
    audio.setSkiCarve(0, 0);

    this.game.setHUD({
      actBadge: 'ACT III',
      actName: 'SNOW OVERWATCH',
      objective: 'Walk up to the M24 Sniper Rifle (E / Click), move to the snow cliff edge, and eliminate Enemy Spy "Viper"',
      progressLabel: 'OVERWATCH',
      vitalLabel: 'STEALTH',
      panel: 'snipe',
      controls: [
        ['WASD', 'Move Along Ridge'],
        ['E / CLICK', 'Pick Up Sniper'],
        ['C', 'Go Prone / Stand'],
        ['RMB / Q', 'Zoom Scope (4×/8×)'],
        ['SHIFT', 'Hold Breath'],
        ['LMB', 'Fire Sniper']
      ]
    });
    this.game.updateProgress(15, 'PICK UP SNIPER');
    this.game.updateHealth(100);

    if (!opts.seamless) {
      this.game.showBanner('ACT III', 'SNOW OVERWATCH', 'Pick up your M24 Sniper Rifle, position along the snow edge, and eliminate Enemy Spy "Viper".');
    }
    this.game.showRadio('ARMY HQ // INTEL', 'M24 Sniper Rifle is straight ahead on the snow mat. Pick it up (E or Click), walk up to the cliff edge or press C to go prone, and eliminate Enemy Spy "Viper" (crimson trenchcoat & silver briefcase) in Outpost K-7 below!');
  }

  onMouseMove(dx, dy) {
    if (this.spyKilled) return;
    const sens = this.scoped ? (0.0021 * (this.currentFov / 72)) : 0.0023;
    this.yaw -= dx * sens;
    this.pitch = Math.max(-1.15, Math.min(0.95, this.pitch - dy * sens));
  }

  onMouseDown(btn) {
    if (this.spyKilled) return;
    if (!this.hasSniper) {
      if (btn === 0 && this._nearPickup()) {
        this._pickUpSniper();
      }
      return;
    }

    if (btn === 2) {
      this._toggleScope();
    } else if (btn === 0) {
      this._fireSniper();
    }
  }

  onWheel(deltaY) {
    if (!this.hasSniper || !this.scoped || this.spyKilled) return;
    this.zoomFov = deltaY < 0 ? 7.0 : 14.0;
    audio.playScopeToggle(this.zoomFov < 10);
  }

  onKeyDown(code) {
    if (this.spyKilled) return;
    if (!this.hasSniper) {
      if ((code === 'KeyE' || code === 'Space' || code === 'Enter') && this._nearPickup()) {
        this._pickUpSniper();
      }
      return;
    }

    if (code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight') {
      this.stance = this.stance === 'stand' ? 'prone' : 'stand';
      audio.playSnowStep();
      this.game.showCallout(this.stance === 'prone' ? 'PRONE IN SNOW — BIPOD STEADY' : 'STANDING', '#a8ecff');
    } else if (code === 'KeyQ' || code === 'Space') {
      this._toggleScope();
    } else if (code === 'KeyZ') {
      if (!this.scoped) this._toggleScope(true);
      else {
        this.zoomFov = this.zoomFov < 10 ? 14.0 : 7.0;
        audio.playScopeToggle(this.zoomFov < 10);
      }
    }
  }

  _nearPickup() {
    const pPos = this.game.world.pickupSniper.position;
    return Math.hypot(this.pos.x - pPos.x, this.pos.z - pPos.z) < 4.6;
  }

  _pickUpSniper() {
    this.hasSniper = true;
    this.equipAnim = 1.0;
    this.game.world.pickupSniper.visible = false;
    this.game.showInteractPrompt(false);
    this.game.vm.setMode('sniper');
    audio.playPickup();
    this.game.addScore(100);
    this.game.updateProgress(40, 'SPOT & SHOOT VIPER');
    this.game.showCallout('M24 ARCTIC SNIPER EQUIPPED', '#f5b942');
    this.game.setObjective('Walk to the snow cliff edge (WASD), press C to go prone, RMB/Q to scope, and shoot Enemy Spy "Viper"!');
    this.game.showRadio('ARMY HQ // RECON', 'Sniper acquired! Move forward to the snow overlook edge (WASD) or press C to lie prone. Enemy Spy "Viper" is in the crimson coat in the sunlit courtyard below—Right-Click to zoom scope!');
  }

  _toggleScope(forceState) {
    const next = forceState !== undefined ? forceState : !this.scoped;
    if (next === this.scoped) return;
    this.scoped = next;
    audio.playScopeToggle(this.scoped);
    this.game.vm.sniperGroup.visible = !this.scoped;
    this.game.setScopeOverlay(this.scoped);
    this.game.showCrosshair(!this.scoped);
  }

  _fireSniper() {
    if (this.boltTimer > 0) return;
    this.shotsFired++;
    this.boltTimer = 1.0;
    this.muzzleTimer = 0.095;
    this.recoilPitch = this.stance === 'prone' ? 0.022 : 0.038;
    audio.playSniperShot();
    this.game.addShake(this.scoped ? 0.08 : 0.16);

    const cam = this.game.camera;
    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();
    cam.getWorldPosition(origin);
    cam.getWorldDirection(dir);

    // 1. Check explodable red fuel barrels first!
    for (const b of this.game.world.fuelBarrels) {
      if (!b.intact) continue;
      const toB = b.pos.clone().sub(origin);
      const proj = toB.dot(dir);
      if (proj > 0 && proj < 220) {
        const perp = toB.clone().addScaledVector(dir, -proj).length();
        if (perp < 1.35) {
          this._explodeFuelBarrel(b, origin, dir);
          return;
        }
      }
    }

    // 2. Check all live 3D NPCs in Outpost K-7 with generous, accurate head/body hitboxes!
    let hitNPC = null;
    let isHeadshot = false;
    let hitPoint = origin.clone().addScaledVector(dir, 180);
    let bestDist = Infinity;

    for (const n of this.game.world.npcs) {
      if (!n.alive) continue;
      const bp = n.group.position;
      const sc = n.isSpy ? 1.85 : 1.65;
      const headC = new THREE.Vector3(bp.x, bp.y + 1.95 * sc, bp.z);
      const bodyC = new THREE.Vector3(bp.x, bp.y + 1.05 * sc, bp.z);

      const toH = headC.clone().sub(origin);
      const pH = toH.dot(dir);
      if (pH > 0 && pH < bestDist) {
        const perpH = toH.clone().addScaledVector(dir, -pH).length();
        if (perpH < 1.05) {
          hitNPC = n; isHeadshot = true; bestDist = pH;
          hitPoint = origin.clone().addScaledVector(dir, pH);
          continue;
        }
      }

      const toB = bodyC.clone().sub(origin);
      const pB = toB.dot(dir);
      if (pB > 0 && pB < bestDist) {
        const perpB = toB.clone().addScaledVector(dir, -pB).length();
        if (perpB < 1.55) {
          hitNPC = n; isHeadshot = false; bestDist = pB;
          hitPoint = origin.clone().addScaledVector(dir, pB);
        }
      }
    }

    // Bright 3D bullet tracer streaking down across the snowy gorge!
    const muzzleWorld = origin.clone().addScaledVector(dir, 1.5);
    muzzleWorld.y -= 0.12;
    this.game.particles.addTracer(muzzleWorld, hitPoint, 0xfff0a0, 0.24);

    if (hitNPC) {
      this._killNPC(hitNPC, hitPoint, isHeadshot);
    } else {
      if (dir.y < -0.02) {
        const tGround = (56.3 - origin.y) / dir.y;
        if (tGround > 0 && tGround < 260) {
          const gp = origin.clone().addScaledVector(dir, tGround);
          this.game.particles.burst(gp, 18, 'snow', 7, 1.3);
        }
      }
      this.game.showCallout('SHOT MISSED — BASE ALERTED!', '#ffd166');
      this._triggerAlert();
    }
  }

  _explodeFuelBarrel(b, origin, dir) {
    b.intact = false;
    b.group.visible = false;
    const muzzleWorld = origin.clone().addScaledVector(dir, 1.5);
    this.game.particles.addTracer(muzzleWorld, b.pos, 0xfff0a0, 0.24);
    audio.playExplosion();
    this.game.addShake(0.28);
    this.game.flashHitMarker();
    this.game.particles.burst(b.pos, 32, 'fire', 13, 1.4, -12, 2.4);
    this.game.particles.burst(b.pos, 22, 'smoke', 9, 1.5, 4, 2.8);
    this.game.addScore(350);
    this.game.showCallout('★ FUEL BARREL DETONATED! +350', '#ff8c3c');

    // Blast radius knocks out any guard or Viper within 12m!
    for (const n of this.game.world.npcs) {
      if (!n.alive) continue;
      if (n.group.position.distanceTo(b.pos) < 12.5) {
        this._killNPC(n, n.group.position.clone().add(new THREE.Vector3(0, 1.5, 0)), false, true);
      }
    }
    this._triggerAlert();
  }

  _killNPC(n, hitPoint, isHeadshot, fromExplosion = false) {
    n.alive = false;
    this.game.flashHitMarker();
    this.game.particles.burst(hitPoint, 18, 'hit', 6.5, 1.15);

    if (n.isSpy) {
      this.spyKilled = true;
      this.slowMoTimer = 0.85;
      this.finishTimer = 2.85;
      const pts = isHeadshot ? 1200 : 900;
      const bonus = this.shotsFired === 1 ? 300 : 0;
      this.game.addScore(pts + bonus);
      this.game.stats.snipeNote = fromExplosion
        ? 'FUEL BLAST KILL'
        : (this.shotsFired === 1
          ? (isHeadshot ? '1-SHOT HEADSHOT' : '1-SHOT KILL')
          : `${this.shotsFired} SHOTS (${isHeadshot ? 'HEADSHOT' : 'HIT'})`);

      audio.playEnemyDown();
      audio.playAlarmSiren();
      this.alerted = true;
      this.game.updateProgress(100, 'VIPER ELIMINATED!');
      this.game.showCallout(isHeadshot ? '★ HEADSHOT! +1200' : '★ ENEMY SPY ELIMINATED! +900', '#f5b942');
      if (bonus > 0) this.game.showCallout('ONE SHOT, ONE KILL +300', '#6ce3ff');
      this.game.showRadio('ARMY HQ // URGENT', 'Direct hit—Enemy Spy Viper is down! Outpost K-7 alarms are sounding and ski troopers are swarming the peak—get on your skis and GO!');
    } else {
      audio.playEnemyHit();
      this.game.addScore(150);
      this.game.showCallout(`${n.name} DOWN +150`, '#6ce3ff');
      this._triggerAlert();
    }
  }

  _triggerAlert() {
    if (this.alerted) return;
    this.alerted = true;
    audio.playAlarmSiren();
    this.game.updateHealth(45);
    this.game.showRadio('ARMY HQ // ALERT', 'Base on high alert! Enemy Spy "Viper" is sprinting across the courtyard to the evacuation chopper on the right—stop him!');
    for (const n of this.game.world.npcs) {
      if (!n.alive) continue;
      n.fleeing = true;
      n.speed = n.isSpy ? 3.5 : 5.0;
    }
  }

  update(rawDt) {
    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      dt = rawDt * 0.28;
    }

    this.time += dt;
    if (this.boltTimer > 0) this.boltTimer = Math.max(0, this.boltTimer - rawDt);
    if (this.muzzleTimer > 0) this.muzzleTimer = Math.max(0, this.muzzleTimer - rawDt);
    if (this.equipAnim > 0) this.equipAnim = Math.max(0, this.equipAnim - rawDt * 2.8);
    this.recoilPitch *= Math.exp(-10 * rawDt);

    const cam = this.game.camera;
    const keys = this.game.keys;

    this.game.world.updateAmbient(dt, this.time, this.alerted);
    this._updateNPCs(dt);

    // FULL FREE WASD MOVEMENT ACROSS THE SUMMIT SNOW PLATEAU (BOTH BEFORE & AFTER PICKING UP SNIPER!)
    let fwd = 0, right = 0;
    if (!this.spyKilled) {
      if (keys['KeyW'] || keys['ArrowUp']) fwd += 1;
      if (keys['KeyS'] || keys['ArrowDown']) fwd -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) right += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) right -= 1;
    }

    const moving = fwd !== 0 || right !== 0;
    if (moving) {
      const len = Math.hypot(fwd, right);
      fwd /= len; right /= len;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const spd = this.stance === 'prone' ? 2.4 : (this.scoped ? 2.6 : 5.6);
      this.pos.x += (-sinY * fwd + cosY * right) * spd * dt;
      this.pos.z += (-cosY * fwd - sinY * right) * spd * dt;

      // Keep safely atop the Summit Snow Plateau right up to the scenic cliff overlook edge (z = -19.0)!
      this.pos.x = Math.max(-18.5, Math.min(18.5, this.pos.x));
      this.pos.z = Math.max(-19.0, Math.min(-1.8, this.pos.z));

      this.bobPhase += dt * (this.stance === 'prone' ? 6 : 9.5);
      this.stepAccum += dt * spd;
      if (this.stepAccum > 2.2) {
        this.stepAccum = 0;
        audio.playSnowStep();
      }
    }

    // Smooth stand <-> prone camera height interpolation on realistic summit snow!
    const targetEye = this.stance === 'prone' ? 0.78 : 1.85;
    this.eyeOffset += (targetEye - this.eyeOffset) * (1 - Math.exp(-10 * rawDt));
    const groundY = this.game.world.getSummitHeight(this.pos.x, this.pos.z);
    const bobY = (moving && !this.scoped) ? Math.sin(this.bobPhase) * 0.055 : 0;
    this.pos.y = groundY + this.eyeOffset + bobY;

    // Hold Breath (Shift)
    const wantHold = this.hasSniper && this.scoped && !this.spyKilled && (keys['ShiftLeft'] || keys['ShiftRight']);
    if (wantHold && !this.breathExhausted && this.breath > 0) {
      this.holdingBreath = true;
      this.breath = Math.max(0, this.breath - 24 * rawDt);
      if (this.breath <= 0) { this.breathExhausted = true; this.holdingBreath = false; }
      this.heartbeatTimer -= rawDt;
      if (this.heartbeatTimer <= 0) { this.heartbeatTimer = 0.72; audio.playHeartbeat(); }
    } else {
      this.holdingBreath = false;
      this.breath = Math.min(100, this.breath + 24 * rawDt);
      if (this.breath > 35) this.breathExhausted = false;
    }

    // Smooth Optical 3D Zoom FOV!
    const targetFov = (this.hasSniper && this.scoped && !this.spyKilled) ? this.zoomFov : 72;
    this.currentFov += (targetFov - this.currentFov) * (1 - Math.exp(-14 * rawDt));
    cam.fov = this.currentFov;
    cam.updateProjectionMatrix();

    // Gentle breathing sway (extra steady when prone in snow or holding Shift!)
    const proneMult = this.stance === 'prone' ? 0.42 : 1.0;
    const swayAmp = (this.hasSniper && this.scoped)
      ? (this.holdingBreath ? 0.0002 : 0.0028 * proneMult)
      : 0.0005;
    const swayYaw = Math.sin(this.time * 1.4) * swayAmp;
    const swayPitch = Math.sin(this.time * 2.05) * swayAmp * 0.75;

    // Finish sequence -> transition right into Act 4: 2,800m 3D Ski Escape!
    if (this.spyKilled) {
      this.finishTimer -= rawDt;
      if (this.finishTimer <= 1.65 && this.scoped) this._toggleScope(false);
      if (this.finishTimer <= 0) {
        this.game.setScopeOverlay(false);
        this.game.startAct(4);
        return;
      }
    }

    cam.position.copy(this.pos);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch + swayPitch + this.recoilPitch, this.yaw + swayYaw, 0);

    // Animate First-Person 3D Sniper Viewmodel (pickup raise, walk bob, recoil, bolt cycle, muzzle flash)
    if (this.hasSniper) {
      const vm = this.game.vm;
      vm.sniperGroup.position.set(
        0.24 + (moving ? Math.cos(this.bobPhase * 0.5) * 0.015 : 0),
        -0.24 - this.equipAnim * 0.36 + (moving ? Math.sin(this.bobPhase) * 0.015 : 0),
        -0.45
      );
      vm.sniperFlash.visible = this.muzzleTimer > 0 && !this.scoped;
      vm.sniperRig.position.z = this.recoilPitch * 2.6;
      vm.sniperRig.rotation.x = this.recoilPitch * 1.5;
      if (this.boltTimer > 0.2 && this.boltTimer < 0.8) {
        const bt = Math.sin(((this.boltTimer - 0.2) / 0.6) * Math.PI);
        vm.sniperBolt.rotation.z = bt * 0.9;
        vm.sniperBolt.position.z = -0.02 + bt * 0.09;
      } else {
        vm.sniperBolt.rotation.z = 0;
        vm.sniperBolt.position.z = -0.02;
      }
    } else {
      const near = this._nearPickup();
      this.game.showInteractPrompt(near, 'PICK UP M24 ARCTIC SNIPER RIFLE (E or CLICK)');
    }

    // 3D Target Recon Scanner
    this._updateReconScanner(rawDt);

    // Compute live range to Outpost K-7 center
    const distBase = Math.round(Math.hypot(this.pos.x, this.pos.z - (-112)));
    const stanceTxt = this.stance === 'prone' ? 'PRONE' : 'STANDING';
    const magLabel = !this.hasSniper
      ? 'UNARMED'
      : (this.scoped ? `${this.zoomFov < 10 ? '8.0×' : '4.0×'} SCOPE (${stanceTxt})` : `1× ${stanceTxt}`);

    let statusTxt = 'WALK TO SNIPER RIFLE ON SNOW';
    let mode = '';
    if (this.spyKilled) { statusTxt = 'VIPER DOWN — LAUNCHING SKIS!'; mode = 'confirmed'; }
    else if (this.alerted) { statusTxt = 'ALERT! STOP VIPER AT HELIPAD!'; mode = 'alert'; }
    else if (this.spyConfirmed) { statusTxt = 'TARGET LOCKED: ENEMY SPY "VIPER"'; mode = 'confirmed'; }
    else if (this.hasSniper) { statusTxt = this.scoped ? 'SCAN FOR CRIMSON COAT SPY' : 'MOVE TO EDGE · RMB/Q SCOPE'; }

    this.game.updateSnipeUI(magLabel, this.breath, statusTxt, mode);
    this.game.updateScopeHUD({
      rng: `${distBase}M`,
      mag: this.zoomFov < 10 ? '8.0×' : '4.0×',
      steady: this.holdingBreath || this.stance === 'prone',
      bolting: this.boltTimer > 0.1,
      scanTarget: this.scanTarget,
      scanProgress: this.scanProgress
    });
  }

  _updateReconScanner(dt) {
    if (!this.hasSniper || !this.scoped || this.spyKilled) {
      this.scanTarget = null;
      this.scanProgress = 0;
      return;
    }
    const cam = this.game.camera;
    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();
    cam.getWorldPosition(origin);
    cam.getWorldDirection(dir);

    let hovered = null;
    for (const n of this.game.world.npcs) {
      if (!n.alive) continue;
      const center = new THREE.Vector3(n.group.position.x, n.group.position.y + 2.2, n.group.position.z);
      const toC = center.sub(origin);
      const proj = toC.dot(dir);
      if (proj > 0) {
        const perp = toC.addScaledVector(dir, -proj).length();
        if (perp < 3.2) { hovered = n; break; }
      }
    }

    if (hovered) {
      if (this.scanTarget === hovered) {
        this.scanProgress = Math.min(1, this.scanProgress + dt * 3.5);
        if (this.scanProgress >= 1 && !hovered.scanned) {
          hovered.scanned = true;
          if (hovered.isSpy) {
            this.spyConfirmed = true;
            audio.playTargetLock();
            this.game.addScore(150);
            this.game.updateProgress(70, 'VIPER LOCKED — FIRE!');
            this.game.showRadio('ARMY HQ // OVERWATCH', 'Confirmed! That is Enemy Spy "Viper" carrying the silver intel briefcase. Hold SHIFT and pull the trigger!');
          }
        }
      } else {
        this.scanTarget = hovered;
        this.scanProgress = hovered.scanned ? 1 : 0;
      }
    } else {
      this.scanTarget = null;
      this.scanProgress = 0;
    }
  }

  _updateNPCs(dt) {
    for (const n of this.game.world.npcs) {
      if (n.markerDiamond && n.markerDiamond.visible) {
        n.markerDiamond.rotation.y += dt * 3.2;
      }
      if (!n.alive) {
        n.fallAngle += (Math.PI * 0.48 - n.fallAngle) * Math.min(1, dt * 8);
        n.root.rotation.x = n.fallAngle;
        if (n.signalRing) n.signalRing.visible = false;
        if (n.markerDiamond) n.markerDiamond.visible = false;
        continue;
      }

      if (n.fleeing) {
        if (n.isSpy) {
          const toGoal = n.fleeTarget.clone().sub(n.group.position);
          const d = toGoal.length();
          if (d < 2.2) {
            this.game.setScopeOverlay(false);
            this.game.failMission('THE SPY ESCAPED!', 'Enemy Spy "Viper" reached the evacuation helicopter at Outpost K-7. Retry and neutralize him!');
            return;
          }
          toGoal.normalize();
          n.group.position.addScaledVector(toGoal, n.speed * dt);
          n.group.rotation.y = Math.atan2(toGoal.x, toGoal.z);
          n.walkPhase += dt * 11;
          if (n.signalRing) n.signalRing.visible = false;
        } else {
          const cover = new THREE.Vector3(-12, 56.3, -118);
          const toC = cover.sub(n.group.position);
          if (toC.length() > 4) {
            toC.normalize();
            n.group.position.addScaledVector(toC, n.speed * dt);
            n.group.rotation.y = Math.atan2(toC.x, toC.z);
            n.walkPhase += dt * 10;
          }
        }
      } else {
        const wp = n.waypoints[n.wpIdx];
        const toWp = wp.clone().sub(n.group.position);
        const d = toWp.length();
        if (d < 0.6) {
          if (n.signalRing) {
            n.signalRing.visible = true;
            const pulse = (this.time * 1.45) % 1;
            n.signalRing.scale.setScalar(0.65 + pulse * 1.7);
            n.signalRing.material.opacity = (1 - pulse) * 0.85;
            n.signalRing.lookAt(this.game.camera.position);
          }
          if (n.pauseTimer > 0) n.pauseTimer -= dt;
          else {
            n.wpIdx = (n.wpIdx + 1) % n.waypoints.length;
            n.pauseTimer = n.isSpy ? 2.6 : 1.5;
          }
        } else {
          if (n.signalRing) n.signalRing.visible = false;
          toWp.normalize();
          n.group.position.addScaledVector(toWp, n.speed * dt);
          n.group.rotation.y = Math.atan2(toWp.x, toWp.z);
          n.walkPhase += dt * 7;
        }
      }

      const stride = Math.sin(n.walkPhase) * 0.45;
      n.leftLeg.rotation.x = stride;
      n.rightLeg.rotation.x = -stride;
    }
  }
}
