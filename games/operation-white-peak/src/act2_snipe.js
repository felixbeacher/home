import * as THREE from '../vendor/three.module.min.js';
import { audio } from './audio.js';

export class Act2Snipe3D {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.phase = 'walk'; // 'walk' | 'picking' | 'prone' | 'done'
    this.pos = new THREE.Vector3(0, 57.95, -2.6);
    this.yaw = 0;
    this.pitch = -0.1;

    this.time = 0;
    this.stepAccum = 0;
    this.pickupT = 0;
    this.pickupStartPos = new THREE.Vector3();

    this.scoped = false;
    this.zoomFov = 13.5; // 4x (13.5 deg) or 8x (7 deg)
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
    this.hintShown = false;

    this.scanTarget = null;
    this.scanProgress = 0;

    this._resetNPCs();
  }

  _resetNPCs() {
    for (const n of this.game.world.npcs) {
      n.group.position.copy(n.waypoints[0]);
      n.root.rotation.set(0, 0, 0);
      n.wpIdx = 0;
      n.pauseTimer = n.isSpy ? 2.2 : 1.0;
      n.alive = true;
      n.fleeing = false;
      n.scanned = false;
      n.fallAngle = 0;
      if (n.markerDiamond) n.markerDiamond.visible = false;
      if (n.signalRing) n.signalRing.visible = true;
    }
  }

  enter(opts = {}) {
    this.reset();
    this.game.world.setActiveRegion(2);
    this.game.world.pickupSniper.visible = true;
    this.game.vm.setMode('none'); // Hands free until you pick up the 3D Sniper Rifle!
    this.game.camera.fov = 72;
    this.game.camera.updateProjectionMatrix();
    audio.setWind(0.22, 310);
    audio.setSkiCarve(0, 0);

    this.game.setHUD({
      actBadge: 'ACT II',
      actName: 'SNOW OVERWATCH',
      objective: 'Walk across the snow patch and pick up your M24 Sniper Rifle',
      progressLabel: 'OVERWATCH',
      vitalLabel: 'STEALTH',
      panel: 'snipe',
      controls: [
        ['WASD + MOUSE', 'Walk on Snow'],
        ['E / CLICK', 'Pick Up Sniper'],
        ['RMB / SPACE', 'Zoom Scope (4×/8×)'],
        ['SHIFT', 'Hold Breath'],
        ['LMB', 'Fire Sniper']
      ]
    });
    this.game.updateProgress(10, 'PICK UP SNIPER');
    this.game.updateHealth(100);
    this.game.showCrosshair(true);
    this.game.setScopeOverlay(false);

    if (!opts.seamless) {
      this.game.showBanner('ACT II', 'SNOW OVERWATCH', 'Walk forward across the snowy peak, pick up your sniper rifle, and eliminate the Enemy Spy.');
    }
    this.game.showRadio('ARMY HQ // INTEL', 'Your M24 Sniper Rifle is positioned ahead on the snow ridge. Walk up and press E (or Click) to pick it up and go prone!');
  }

  onMouseMove(dx, dy) {
    if (this.phase === 'done') return;
    // Scale mouse sensitivity smoothly with optical scope magnification!
    const sens = this.scoped ? (0.002 * (this.currentFov / 72)) : 0.0022;
    this.yaw -= dx * sens;
    this.pitch -= dy * sens;

    if (this.phase === 'prone') {
      // Constrain prone sniper firing arc neatly over the Outpost K-7 valley
      this.yaw = Math.max(-0.78, Math.min(0.78, this.yaw));
      this.pitch = Math.max(-0.62, Math.min(0.18, this.pitch));
    } else {
      this.pitch = Math.max(-1.1, Math.min(1.05, this.pitch));
    }
  }

  onMouseDown(btn) {
    if (this.phase === 'walk') {
      if (btn === 0 && this._nearPickup()) {
        this._beginPickup();
      }
      return;
    }
    if (this.phase !== 'prone' || this.spyKilled) return;

    if (btn === 2) {
      this._toggleScope();
    } else if (btn === 0) {
      if (!this.scoped) {
        // Clicking unscoped while prone fires or scopes smoothly — let's fire directly so both hip & scoped work!
        this._fireSniper();
      } else {
        this._fireSniper();
      }
    }
  }

  onWheel(deltaY) {
    if (this.phase !== 'prone' || !this.scoped || this.spyKilled) return;
    this.zoomFov = deltaY < 0 ? 7.0 : 13.5;
    audio.playScopeToggle(this.zoomFov < 10);
  }

  onKeyDown(code) {
    if (this.phase === 'walk') {
      if ((code === 'KeyE' || code === 'Space' || code === 'Enter') && this._nearPickup()) {
        this._beginPickup();
      }
      return;
    }
    if (this.phase !== 'prone' || this.spyKilled) return;

    if (code === 'Space' || code === 'KeyQ') {
      this._toggleScope();
    } else if (code === 'KeyZ') {
      if (!this.scoped) this._toggleScope(true);
      else {
        this.zoomFov = this.zoomFov < 10 ? 13.5 : 7.0;
        audio.playScopeToggle(this.zoomFov < 10);
      }
    }
  }

  _nearPickup() {
    const pPos = this.game.world.pickupSniper.position;
    return Math.hypot(this.pos.x - pPos.x, this.pos.z - pPos.z) < 4.4;
  }

  _beginPickup() {
    this.phase = 'picking';
    this.pickupT = 0;
    this.pickupStartPos.copy(this.pos);
    this.game.world.pickupSniper.visible = false;
    this.game.showInteractPrompt(false);
    this.game.vm.setMode('sniper');
    this.game.vm.sniperGroup.position.set(0.24, -0.62, -0.45);
    audio.playPickup();
    this.game.updateProgress(35, 'SCAN OUTPOST K-7');
    this.game.setObjective('Zoom scope (RMB / Space) — spot Enemy Spy "Viper" (crimson coat & silver briefcase) and eliminate!');
    this.game.showRadio('ARMY HQ // RECON', 'Prone on the snow ridge. Right-Click or press Space to look through your 4×/8× scope. Enemy Spy "Viper" wears a dark crimson trenchcoat and carries a silver briefcase!');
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
    this.boltTimer = 1.05;
    this.muzzleTimer = 0.09;
    this.recoilPitch = 0.032;
    audio.playSniperShot();
    this.game.addShake(this.scoped ? 0.09 : 0.16);

    // Raycast directly down the center of the 3D optical sniper camera!
    const cam = this.game.camera;
    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();
    cam.getWorldPosition(origin);
    cam.getWorldDirection(dir);

    // Check against all live 3D NPCs in Outpost K-7 using generous 3D capsule/sphere test
    let hitNPC = null;
    let isHeadshot = false;
    let hitPoint = origin.clone().addScaledVector(dir, 220);
    let bestDist = Infinity;

    for (const n of this.game.world.npcs) {
      if (!n.alive) continue;
      const basePos = n.group.position;
      const headCenter = new THREE.Vector3(basePos.x, basePos.y + 2.75, basePos.z);
      const bodyCenter = new THREE.Vector3(basePos.x, basePos.y + 1.55, basePos.z);

      // Distance from ray to head & body centers
      const toHead = headCenter.clone().sub(origin);
      const projH = toHead.dot(dir);
      if (projH > 0 && projH < bestDist) {
        const perpH = toHead.clone().addScaledVector(dir, -projH).length();
        if (perpH < 0.95) {
          hitNPC = n;
          isHeadshot = true;
          bestDist = projH;
          hitPoint = origin.clone().addScaledVector(dir, projH);
          continue;
        }
      }

      const toBody = bodyCenter.clone().sub(origin);
      const projB = toBody.dot(dir);
      if (projB > 0 && projB < bestDist) {
        const perpB = toBody.clone().addScaledVector(dir, -projB).length();
        if (perpB < 1.35) {
          hitNPC = n;
          isHeadshot = false;
          bestDist = projB;
          hitPoint = origin.clone().addScaledVector(dir, projB);
        }
      }
    }

    // Spawn bright golden 3D bullet tracer streaking across the snowy valley!
    const muzzleWorld = origin.clone().addScaledVector(dir, 1.8);
    muzzleWorld.y -= 0.14;
    this.game.particles.addTracer(muzzleWorld, hitPoint, 0xfff0a0, 0.22);

    if (hitNPC) {
      hitNPC.alive = false;
      this.game.flashHitMarker();
      this.game.particles.burst(hitPoint, 18, 'hit', 6.5, 1.1);

      if (hitNPC.isSpy) {
        this.spyKilled = true;
        this.slowMoTimer = 0.85;
        this.finishTimer = 3.0;
        const pts = isHeadshot ? 1200 : 850;
        const bonus = this.shotsFired === 1 ? 300 : 0;
        this.game.addScore(pts + bonus);
        this.game.stats.snipeNote = this.shotsFired === 1
          ? (isHeadshot ? '1-SHOT HEADSHOT' : '1-SHOT KILL')
          : `${this.shotsFired} SHOTS (${isHeadshot ? 'HEADSHOT' : 'HIT'})`;

        audio.playEnemyDown();
        audio.playAlarmSiren();
        this.alerted = true;
        this.game.updateProgress(100, 'VIPER ELIMINATED!');
        this.game.showCallout(isHeadshot ? '★ HEADSHOT! +1200' : 'ENEMY SPY ELIMINATED! +850', '#f5b942');
        if (bonus > 0) this.game.showCallout('ONE SHOT, ONE KILL +300', '#6ce3ff');
        this.game.showRadio('ARMY HQ // URGENT', 'Direct hit! Enemy Spy Viper is neutralized! Base alarms are sounding and enemy ski troopers are closing on your ridge—clip into your skis and ESCAPE!');
      } else {
        audio.playEnemyHit();
        this.game.showCallout('GUARD HIT — NOT THE SPY!', '#ff6e7a');
        this._triggerAlert();
      }
    } else {
      // Snow impact puff in the valley
      if (dir.y < -0.02) {
        const tGround = (0 - origin.y) / dir.y;
        if (tGround > 0 && tGround < 320) {
          const gp = origin.clone().addScaledVector(dir, tGround);
          this.game.particles.burst(gp, 16, 'snow', 7, 1.2);
        }
      }
      this.game.showCallout('SHOT MISSED — BASE ALERTED!', '#ffd166');
      this._triggerAlert();
    }
  }

  _triggerAlert() {
    if (this.alerted) return;
    this.alerted = true;
    audio.playAlarmSiren();
    this.game.updateHealth(40);
    this.game.showRadio('ARMY HQ // ALERT', 'Shot detected! Outpost K-7 is on high alert and Enemy Spy Viper is sprinting to the helicopter on the right! Take him down before he boards!');
    for (const n of this.game.world.npcs) {
      if (!n.alive) continue;
      n.fleeing = true;
      if (n.isSpy) {
        n.speed = 4.2;
        if (n.markerDiamond) n.markerDiamond.visible = true;
      } else {
        n.speed = 5.5;
      }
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
    this.recoilPitch *= Math.exp(-10 * rawDt);

    const cam = this.game.camera;
    const keys = this.game.keys;

    // 1. Update animated 3D Outpost K-7 base & patrolling guards / Viper
    this.game.world.updateAmbient(dt, this.time, this.alerted);
    this._updateNPCs(dt);

    // 2. PHASE: WALK ACROSS SUMMIT SNOW TO PICK UP SNIPER RIFLE
    if (this.phase === 'walk') {
      let fwd = 0, right = 0;
      if (keys['KeyW'] || keys['ArrowUp']) fwd += 1;
      if (keys['KeyS'] || keys['ArrowDown']) fwd -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) right += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) right -= 1;

      const moving = fwd !== 0 || right !== 0;
      if (moving) {
        const len = Math.hypot(fwd, right);
        fwd /= len; right /= len;
        const sinY = Math.sin(this.yaw);
        const cosY = Math.cos(this.yaw);
        const spd = 4.8;
        this.pos.x += (-sinY * fwd + cosY * right) * spd * dt;
        this.pos.z += (-cosY * fwd - sinY * right) * spd * dt;

        // Keep safely atop the summit snow ridge
        this.pos.x = Math.max(-11, Math.min(11, this.pos.x));
        this.pos.z = Math.max(-11.2, Math.min(-1.0, this.pos.z));

        this.stepAccum += dt * spd;
        if (this.stepAccum > 2.2) {
          this.stepAccum = 0;
          audio.playSnowStep();
        }
      }

      const bob = moving ? Math.sin(this.time * 9.5) * 0.065 : Math.sin(this.time * 1.6) * 0.01;
      cam.position.set(this.pos.x, 57.95 + bob, this.pos.z);
      cam.rotation.order = 'YXZ';
      cam.rotation.set(this.pitch, this.yaw, 0);

      const near = this._nearPickup();
      this.game.showInteractPrompt(near, 'PICK UP M24 ARCTIC SNIPER RIFLE (E or CLICK)');
      this.game.updateSnipeUI('WALKING', 100, near ? 'PRESS E OR CLICK TO PICK UP SNIPER' : 'APPROACH SNIPER RIFLE ON SNOW', '');
      return;
    }

    // 3. PHASE: SMOOTH PICKUP & DROP PRONE INTO SNOW
    if (this.phase === 'picking') {
      this.pickupT += rawDt / 0.85;
      const t = Math.min(1, this.pickupT);
      const ease = t * t * (3 - 2 * t);
      const pronePos = new THREE.Vector3(0, 56.92, -9.2);
      this.pos.lerpVectors(this.pickupStartPos, pronePos, ease);
      this.yaw += (0 - this.yaw) * Math.min(1, rawDt * 6);
      this.pitch += (-0.31 - this.pitch) * Math.min(1, rawDt * 6);

      cam.position.copy(this.pos);
      cam.rotation.order = 'YXZ';
      cam.rotation.set(this.pitch, this.yaw, 0);

      this.game.vm.sniperGroup.position.y = -0.62 + ease * 0.38;

      if (t >= 1) {
        this.phase = 'prone';
        this.game.vm.sniperGroup.position.y = -0.24;
      }
      return;
    }

    // 4. PHASE: PRONE OVERWATCH & 3D OPTICAL SNIPING
    // Hold Breath (Shift)
    const wantHold = this.scoped && !this.spyKilled && (keys['ShiftLeft'] || keys['ShiftRight']);
    if (wantHold && !this.breathExhausted && this.breath > 0) {
      this.holdingBreath = true;
      this.breath = Math.max(0, this.breath - 28 * rawDt);
      if (this.breath <= 0) {
        this.breathExhausted = true;
        this.holdingBreath = false;
      }
      this.heartbeatTimer -= rawDt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = 0.72;
        audio.playHeartbeat();
      }
    } else {
      this.holdingBreath = false;
      this.breath = Math.min(100, this.breath + 22 * rawDt);
      if (this.breath > 35) this.breathExhausted = false;
    }

    // Smooth 3D Optical FOV Zoom!
    const targetFov = (this.scoped && !this.spyKilled) ? this.zoomFov : 72;
    this.currentFov += (targetFov - this.currentFov) * (1 - Math.exp(-14 * rawDt));
    cam.fov = this.currentFov;
    cam.updateProjectionMatrix();

    // Gentle natural breathing sway when scoped
    const swayAmp = this.scoped ? (this.holdingBreath ? 0.00025 : 0.003) : 0.0006;
    const swayYaw = Math.sin(this.time * 1.4) * swayAmp;
    const swayPitch = Math.sin(this.time * 2.05) * swayAmp * 0.75;

    // Stand-up transition right after eliminating Viper!
    if (this.spyKilled) {
      this.finishTimer -= rawDt;
      if (this.finishTimer <= 1.7 && this.scoped) {
        this._toggleScope(false);
      }
      if (this.finishTimer <= 1.4) {
        // Rise up off the snow patch toward your skis!
        this.pos.y += (58.2 - this.pos.y) * Math.min(1, rawDt * 4.5);
      }
      if (this.finishTimer <= 0) {
        this.phase = 'done';
        this.game.setScopeOverlay(false);
        this.game.startAct(3);
        return;
      }
    }

    cam.position.copy(this.pos);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch + swayPitch + this.recoilPitch, this.yaw + swayYaw, 0);

    // Animate 3D Sniper Viewmodel recoil, bolt-cycle & muzzle flash
    const vm = this.game.vm;
    vm.sniperFlash.visible = this.muzzleTimer > 0 && !this.scoped;
    vm.sniperRig.position.z = this.recoilPitch * 2.8;
    vm.sniperRig.rotation.x = this.recoilPitch * 1.6;
    if (this.boltTimer > 0.25 && this.boltTimer < 0.85) {
      const bt = Math.sin(((this.boltTimer - 0.25) / 0.6) * Math.PI);
      vm.sniperBolt.rotation.z = bt * 0.9;
      vm.sniperBolt.position.z = -0.02 + bt * 0.09;
    } else {
      vm.sniperBolt.rotation.z = 0;
      vm.sniperBolt.position.z = -0.02;
    }

    // 3D Target Recon Scanner (live ray check against NPCs in Outpost K-7!)
    this._updateReconScanner(rawDt);

    // Helpful intel hint if Spy not spotted after 18s prone
    if (!this.spyConfirmed && !this.spyKilled && !this.hintShown && this.time > 18) {
      this.hintShown = true;
      const spy = this.game.world.npcs.find(n => n.isSpy);
      if (spy && spy.markerDiamond) spy.markerDiamond.visible = true;
      this.game.showRadio('ARMY HQ // RECON', 'Radio intercept pinpointed! Marked Enemy Spy Viper with a crimson tactical diamond in the central courtyard.');
    }

    // Update HUD & Scope Readouts
    const magLabel = this.scoped ? `${this.zoomFov < 10 ? '8.0×' : '4.0×'} SCOPE` : 'PRONE 1×';
    let statusTxt = 'RIGHT-CLICK / SPACE TO SCOPE IN';
    let mode = '';
    if (this.spyKilled) { statusTxt = 'VIPER DOWN — LAUNCHING SKIS!'; mode = 'confirmed'; }
    else if (this.alerted) { statusTxt = 'ALERT! STOP VIPER AT HELIPAD!'; mode = 'alert'; }
    else if (this.spyConfirmed) { statusTxt = 'LOCKED: ENEMY SPY "VIPER"'; mode = 'confirmed'; }
    else if (this.scoped) { statusTxt = 'SCAN BASE FOR CRIMSON TRENCHCOAT'; }

    this.game.updateSnipeUI(magLabel, this.breath, statusTxt, mode);
    this.game.updateScopeHUD({
      rng: '170M',
      mag: this.zoomFov < 10 ? '8.0×' : '4.0×',
      steady: this.holdingBreath,
      bolting: this.boltTimer > 0.1,
      scanTarget: this.scanTarget,
      scanProgress: this.scanProgress
    });
  }

  _updateReconScanner(dt) {
    if (!this.scoped || this.spyKilled) {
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
      const center = new THREE.Vector3(n.group.position.x, n.group.position.y + 1.8, n.group.position.z);
      const toC = center.sub(origin);
      const proj = toC.dot(dir);
      if (proj > 0) {
        const perp = toC.addScaledVector(dir, -proj).length();
        if (perp < 2.8) {
          hovered = n;
          break;
        }
      }
    }

    if (hovered) {
      if (this.scanTarget === hovered) {
        this.scanProgress = Math.min(1, this.scanProgress + dt * 3.0);
        if (this.scanProgress >= 1 && !hovered.scanned) {
          hovered.scanned = true;
          if (hovered.isSpy) {
            this.spyConfirmed = true;
            if (hovered.markerDiamond) hovered.markerDiamond.visible = true;
            audio.playTargetLock();
            this.game.addScore(150);
            this.game.updateProgress(65, 'SPY LOCKED — ENGAGE');
            this.game.showRadio('ARMY HQ // OVERWATCH', 'Confirmed! That is Enemy Spy "Viper" with the silver intel briefcase. Hold SHIFT to steady your breath and take the shot!');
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
            this.game.failMission('THE SPY ESCAPED!', 'Enemy Spy "Viper" reached the evacuation helicopter at Outpost K-7. Retry and take him down cleanly!');
            return;
          }
          toGoal.normalize();
          n.group.position.addScaledVector(toGoal, n.speed * dt);
          n.group.rotation.y = Math.atan2(toGoal.x, toGoal.z);
          n.walkPhase += dt * 11;
          if (n.signalRing) n.signalRing.visible = false;
        } else {
          // Guards run toward main bunker cover
          const cover = new THREE.Vector3(-12, 0, -175);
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
            const pulse = (this.time * 1.4) % 1;
            n.signalRing.scale.setScalar(0.6 + pulse * 1.6);
            n.signalRing.material.opacity = (1 - pulse) * 0.78;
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

      // Crisp walking stride animation
      const stride = Math.sin(n.walkPhase) * 0.45;
      n.leftLeg.rotation.x = stride;
      n.rightLeg.rotation.x = -stride;
    }
  }
}
