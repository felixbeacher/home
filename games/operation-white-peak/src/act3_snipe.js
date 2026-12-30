import * as THREE from '../vendor/three.module.min.js';
import { audio } from './audio.js';

export class Act3Snipe3D {
  constructor(game) {
    this.game = game;
    this.raycaster = new THREE.Raycaster();
    this.reset();
  }

  reset() {
    this.hasSniper = false;
    this.stance = 'stand'; // 'stand' | 'crouch' (C or Ctrl)
    this.eyeOffset = 1.78;
    const startGround = this.game.world.getAct3TerrainHeight(0, -4.8);
    this.footY = startGround;
    this.pos = new THREE.Vector3(0, startGround + this.eyeOffset, -4.8);
    this.vy = 0;
    this.grounded = true;
    this.onWood = false;
    this.onTower = false;

    this.yaw = 0;
    this.pitch = -0.22; // Looking straight over the ridge down onto Outpost K-7!

    this.time = 0;
    this.stepAccum = 0;
    this.bobPhase = 0;
    this.camRoll = 0;
    this.equipAnim = 0;

    this.health = 100;
    this.suspicion = 0; // 0..100 realistic guard detection meter
    this.alerted = false;
    this.enteredCamp = false;
    this.reachedHeightArmed = false;

    this.scoped = false;
    this.zoomFov = 14.0;
    this.currentFov = 72;
    this.breath = 100;
    this.holdingBreath = false;
    this.breathExhausted = false;
    this.heartbeatTimer = 0;

    this.boltTimer = 0;
    this.recoilPitch = 0;
    this.muzzleTimer = 0;
    this.shotsFired = 0;

    this.spyKilled = false;
    this.avalancheTriggered = false;
    this.slowMoTimer = 0;
    this.finishTimer = 0;
    this.shotFromHeight = false;

    this.scanTarget = null;
    this.scanProgress = 0;

    this._resetBase();
  }

  _resetBase() {
    for (const n of this.game.world.npcs) {
      n.group.position.copy(n.waypoints[0]);
      n.root.rotation.set(0, 0, 0);
      n.wpIdx = 0;
      n.pauseTimer = n.isSpy ? 3.0 : 1.4;
      n.alive = true;
      n.fleeing = false;
      n.alerted = false;
      n.fireTimer = 1.4 + Math.random();
      n.fallAngle = 0;
    }
    for (const b of this.game.world.fuelBarrels) {
      b.intact = true;
      b.group.visible = true;
    }
    if (this.game.world.act3AvalancheFX) {
      this.game.world.act3AvalancheFX.visible = false;
      this.game.world.act3AvalancheFX.position.set(0, 0, 0);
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
    this.game.setCommsStatus('lost'); // TEAM RADIO IS DEAD — FIGURE IT OUT YOURSELF!
    this.game.setWhiteout(0);
    audio.setWind(0.26, 305);
    audio.setSkiCarve(0, 0);
    audio.setAvalancheRoar(0);

    this.game.setHUD({
      actBadge: 'ACT III',
      actName: 'RADIO SILENCE // OUTPOST K-7',
      objective: 'COMMS LOST — You are on your own. Complete the mission.',
      progressLabel: 'ALTITUDE',
      vitalLabel: 'HEALTH',
      panel: 'snipe',
      controls: [
        ['WASD', 'Move'],
        ['SHIFT', 'Sprint / Hold Breath'],
        ['C', 'Crouch Stealth'],
        ['E / CLICK', 'Interact / Fire'],
        ['RMB / Q', 'Scope (4×/8×)']
      ]
    });
    this.game.updateProgress(100, '86m RIDGE');
    this.game.updateHealth(100);

    if (!opts.seamless) {
      this.game.showBanner('ACT III', 'RADIO SILENCE', 'Comms are jammed. Scout Outpost K-7 below and improvise.');
    } else {
      this.game.showBanner('ACT III', 'RADIO SILENCE', 'No signal from Overwatch. You are on your own.');
    }
    // Deliberately NO radio guidance toast here — team cut out during Act II!
  }

  onMouseMove(dx, dy) {
    if (this.spyKilled) return;
    const sens = this.scoped ? (0.0020 * (this.currentFov / 72)) : 0.0022;
    this.yaw -= dx * sens;
    this.pitch = Math.max(-1.2, Math.min(1.05, this.pitch - dy * sens));
    if (this.hasSniper && !this.scoped) {
      this.game.vm.addLookImpulse(dx, dy);
    }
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
    if (code === 'KeyE' && !this.hasSniper && this._nearPickup()) {
      this._pickUpSniper();
      return;
    }
    if (code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight') {
      this.stance = this.stance === 'stand' ? 'crouch' : 'stand';
      audio.playSnowStep(false);
    } else if (code === 'Space' && this.grounded && !this.scoped) {
      this.grounded = false;
      this.vy = 6.4;
      audio.playSnowStep(true);
    } else if (this.hasSniper && (code === 'KeyQ')) {
      this._toggleScope();
    } else if (this.hasSniper && code === 'KeyZ') {
      if (!this.scoped) this._toggleScope(true);
      else {
        this.zoomFov = this.zoomFov < 10 ? 14.0 : 7.0;
        audio.playScopeToggle(this.zoomFov < 10);
      }
    }
  }

  _nearPickup() {
    if (!this.game.world.pickupSniper || !this.game.world.pickupSniper.visible) return false;
    const pPos = this.game.world.pickupSniper.position;
    return this.pos.distanceTo(pPos) < 3.6;
  }

  _pickUpSniper() {
    this.hasSniper = true;
    this.equipAnim = 1.0;
    this.game.world.pickupSniper.visible = false;
    this.game.showInteractPrompt(false);
    this.game.vm.setMode('sniper');
    audio.playPickup();
    this.game.addScore(250);
    this.game.showCallout('M24 ARCTIC SNIPER RECOVERED +250', '#f5b942');
    // Still NO hand-holding radio instructions — let the player decide to get to high ground!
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

  // Test if a 3D segment hits any solid camp collider (bunkers, walls, crates, snowcat)
  _segmentHitsCampCollider(a, b, ignoreHeightBelow = -999) {
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 0.001) return false;
    dir.divideScalar(len);

    for (const c of this.game.world.campColliders) {
      if (!c.blocksLOS || c.maxY < ignoreHeightBelow) continue;
      let tmin = 0, tmax = len;
      const checkAxis = (orig, d, minB, maxB) => {
        if (Math.abs(d) < 1e-6) return orig >= minB && orig <= maxB;
        let t1 = (minB - orig) / d;
        let t2 = (maxB - orig) / d;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        return tmin <= tmax;
      };
      if (
        checkAxis(a.x, dir.x, c.minX, c.maxX) &&
        checkAxis(a.y, dir.y, c.minY, c.maxY) &&
        checkAxis(a.z, dir.z, c.minZ, c.maxZ)
      ) {
        if (tmin > 0.15 && tmin < len - 0.15) return true;
      }
    }
    return false;
  }

  // Check if bullet ray intersects snow terrain before reaching distance maxDist
  _rayHitsTerrain(origin, dir, maxDist) {
    this.raycaster.set(origin, dir);
    this.raycaster.near = 0.2;
    this.raycaster.far = maxDist - 0.35;
    const hits = this.raycaster.intersectObjects(this.game.world.terrainColliders, false);
    return hits.length > 0 ? hits[0] : null;
  }

  _fireSniper() {
    if (this.boltTimer > 0) return;
    this.shotsFired++;
    this.boltTimer = 1.05;
    this.muzzleTimer = 0.085;
    this.recoilPitch = this.stance === 'crouch' ? 0.020 : 0.036;
    audio.playSniperShot();
    audio.playBoltCycle();
    this.game.addShake(this.scoped ? 0.07 : 0.14);

    const cam = this.game.camera;
    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();
    cam.getWorldPosition(origin);
    cam.getWorldDirection(dir);

    // Check closest terrain hit so bullets realistically kick up snow if blocked by hills
    const terrainHit = this._rayHitsTerrain(origin, dir, 220);
    const maxShotDist = terrainHit ? terrainHit.distance : 220;

    // 1. Check explodable fuel barrels
    for (const b of this.game.world.fuelBarrels) {
      if (!b.intact) continue;
      const toB = b.pos.clone().sub(origin);
      const proj = toB.dot(dir);
      if (proj > 0 && proj < maxShotDist) {
        const perp = toB.clone().addScaledVector(dir, -proj).length();
        if (perp < 0.85 && !this._segmentHitsCampCollider(origin, b.pos)) {
          this._explodeFuelBarrel(b, origin, dir);
          return;
        }
      }
    }

    // 2. Check realistic human-scale NPCs (accurate head & torso hitboxes!)
    let hitNPC = null;
    let isHeadshot = false;
    let hitPoint = origin.clone().addScaledVector(dir, Math.min(180, maxShotDist));
    let bestDist = maxShotDist;

    for (const n of this.game.world.npcs) {
      if (!n.alive) continue;
      const bp = n.group.position;
      const sc = n.isSpy ? 1.08 : 1.02;
      const headC = new THREE.Vector3(bp.x, bp.y + 1.76 * sc, bp.z);
      const bodyC = new THREE.Vector3(bp.x, bp.y + 1.12 * sc, bp.z);

      const toH = headC.clone().sub(origin);
      const pH = toH.dot(dir);
      if (pH > 0 && pH < bestDist) {
        const perpH = toH.clone().addScaledVector(dir, -pH).length();
        if (perpH < 0.34 && !this._segmentHitsCampCollider(origin, headC)) {
          hitNPC = n; isHeadshot = true; bestDist = pH;
          hitPoint = origin.clone().addScaledVector(dir, pH);
          continue;
        }
      }

      const toB = bodyC.clone().sub(origin);
      const pB = toB.dot(dir);
      if (pB > 0 && pB < bestDist) {
        const perpB = toB.clone().addScaledVector(dir, -pB).length();
        if (perpB < 0.54 && !this._segmentHitsCampCollider(origin, bodyC)) {
          hitNPC = n; isHeadshot = false; bestDist = pB;
          hitPoint = origin.clone().addScaledVector(dir, pB);
        }
      }
    }

    const muzzleWorld = origin.clone().addScaledVector(dir, 1.35);
    muzzleWorld.y -= 0.1;
    this.game.particles.addTracer(muzzleWorld, hitPoint, 0xfff0c2, 0.18);

    if (hitNPC) {
      this._killNPC(hitNPC, hitPoint, isHeadshot);
    } else {
      if (terrainHit) {
        this.game.particles.burst(terrainHit.point, 14, 'snow', 6, 1.2);
      }
      this.game.showCallout('SHOT ECHOED ACROSS CAMP', '#ffd166');
      this._triggerAlert();
    }
  }

  _explodeFuelBarrel(b, origin, dir) {
    b.intact = false;
    b.group.visible = false;
    const muzzleWorld = origin.clone().addScaledVector(dir, 1.35);
    this.game.particles.addTracer(muzzleWorld, b.pos, 0xfff0c2, 0.18);
    audio.playExplosion();
    this.game.addShake(0.28);
    this.game.flashHitMarker();
    this.game.particles.burst(b.pos, 28, 'fire', 12, 1.4, -12, 2.2);
    this.game.particles.burst(b.pos, 20, 'smoke', 8, 1.5, 4, 2.6);
    this.game.addScore(350);
    this.game.showCallout('FUEL BARREL DETONATED +350', '#ff8c3c');

    for (const n of this.game.world.npcs) {
      if (!n.alive) continue;
      if (n.group.position.distanceTo(b.pos) < 11.5) {
        this._killNPC(n, n.group.position.clone().add(new THREE.Vector3(0, 1.2, 0)), false, true);
      }
    }
    this._triggerAlert();
  }

  _killNPC(n, hitPoint, isHeadshot, fromExplosion = false) {
    n.alive = false;
    audio.playBodyDrop();
    this.game.flashHitMarker();
    this.game.particles.burst(hitPoint, 12, 'hit', 4.8, 1.0);

    if (n.isSpy) {
      this.spyKilled = true;
      this.shotFromHeight = this.footY >= 74.0;
      this.slowMoTimer = 0.72;
      this.finishTimer = 3.2;

      const basePts = isHeadshot ? 1200 : 900;
      const heightBonus = this.shotFromHeight ? 400 : 0;
      const oneShotBonus = this.shotsFired === 1 ? 300 : 0;
      this.game.addScore(basePts + heightBonus + oneShotBonus);

      const elevTag = this.shotFromHeight ? (this.onTower ? 'WATCHTOWER' : 'HIGH RIDGE') : 'CLOSE RANGE';
      this.game.stats.snipeNote = fromExplosion
        ? `BLAST KILL (${elevTag})`
        : `${isHeadshot ? 'HEADSHOT' : 'CONFIRMED'} (${elevTag})`;
      this.game.stats.infiltrationNote = this.alerted ? 'COMBAT ENTRY' : 'GHOST STEALTH';

      this.alerted = true;
      this.game.showCallout(isHeadshot ? '★ TARGET ELIMINATED — HEADSHOT!' : '★ MAIN TARGET ELIMINATED!', '#f5b942');
      if (heightBonus > 0) this.game.showCallout(`HIGH VANTAGE BONUS (${elevTag}) +400`, '#9ee6ff');
    } else {
      this.game.addScore(150);
      this.game.showCallout(`${n.name} NEUTRALIZED +150`, '#9ee6ff');
      this._triggerAlert();
    }
  }

  _triggerAvalancheSequence() {
    if (this.avalancheTriggered) return;
    this.avalancheTriggered = true;
    audio.playAvalancheCrack();
    audio.setAvalancheRoar(0.65);
    this.game.addShake(0.38);

    if (this.game.world.act3AvalancheFX) {
      this.game.world.act3AvalancheFX.visible = true;
    }
    // Burst roaring white snow plumes off the cliff ridges
    for (let i = 0; i < 6; i++) {
      this.game.particles.burst(
        new THREE.Vector3((i - 2.5) * 18, 86, -120),
        10, 'powder', 14, 2.2, -5, 4.2
      );
    }
    this.game.showCallout('⚠ AVALANCHE TRIGGERED! SKI OFF THE MOUNTAIN!', '#ffffff');
    this.game.showRadio(
      'OVERWATCH-ACTUAL // [BROKEN STATIC]',
      '...shockwave sheared the upper snow cornice—MASSIVE AVALANCHE BREAKING BEHIND YOU! Get on your skis and ride off the mountain!',
      { lost: true }
    );
  }

  _triggerAlert() {
    if (this.alerted) return;
    this.alerted = true;
    this.suspicion = 100;
    audio.playGuardAlert();
    for (const n of this.game.world.npcs) {
      if (!n.alive) continue;
      n.alerted = true;
      n.fleeing = n.isSpy;
      n.speed = n.isSpy ? 3.2 : 3.6;
    }
  }

  _damagePlayer(amount) {
    if (this.spyKilled) return;
    this.health = Math.max(0, this.health - amount);
    audio.playPlayerHit();
    this.game.addShake(0.24);
    this.game.flashDamage();
    this.game.updateHealth(this.health);
    if (this.health <= 0) {
      this.game.setScopeOverlay(false);
      this.game.failMission('COMPROMISED IN OUTPOST K-7', 'Camp sentries cut you down. Use C to crouch behind snowdrifts, crates, or the snowcat when slipping inside the Armory Tent.');
    }
  }

  // Smooth axis-separated collision against camp buildings/walls/crates
  _resolveCampCollisions(nextX, nextZ, footY) {
    const r = 0.55;
    let x = nextX;
    let z = nextZ;
    for (const c of this.game.world.campColliders) {
      if (footY > c.maxY - 0.15 || footY + 1.6 < c.minY) continue;
      const cx = Math.max(c.minX, Math.min(c.maxX, x));
      const cz = Math.max(c.minZ, Math.min(c.maxZ, z));
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        const d = Math.sqrt(d2) || 0.0001;
        if (d < 0.001) {
          // Inside box — push out nearest edge
          const dL = Math.abs(x - c.minX), dR = Math.abs(c.maxX - x);
          const dS = Math.abs(z - c.minZ), dN = Math.abs(c.maxZ - z);
          const m = Math.min(dL, dR, dS, dN);
          if (m === dL) x = c.minX - r;
          else if (m === dR) x = c.maxX + r;
          else if (m === dS) z = c.minZ - r;
          else z = c.maxZ + r;
        } else {
          const push = r - d;
          x += (dx / d) * push;
          z += (dz / d) * push;
        }
      }
    }
    return { x, z };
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
    if (this.equipAnim > 0) this.equipAnim = Math.max(0, this.equipAnim - rawDt * 2.6);
    this.recoilPitch *= Math.exp(-10 * rawDt);

    this.game.vm.updateSway(rawDt);
    this.game.world.updateAmbient(dt, this.time, this.alerted);
    this._updateNPCs(dt);

    const cam = this.game.camera;
    const keys = this.game.keys;

    // Post-kill Avalanche Fracture Sequence -> Seamless launch into Act IV Free-Ride Ski Escape!
    if (this.spyKilled) {
      this.finishTimer -= rawDt;
      if (this.finishTimer <= 2.45 && !this.avalancheTriggered) {
        if (this.scoped) this._toggleScope(false);
        this._triggerAvalancheSequence();
      }
      if (this.avalancheTriggered && this.game.world.act3AvalancheFX) {
        this.game.world.act3AvalancheFX.position.y -= rawDt * 12;
        this.game.world.act3AvalancheFX.position.z += rawDt * 22;
        this.game.addShake(0.11);
      }
      if (this.finishTimer <= 0) {
        this.game.setScopeOverlay(false);
        this.game.startAct(4);
        return;
      }
    }

    // FULL FREE 3D MOVEMENT ACROSS RIDGE, SNOW SLOPE, INSIDE CAMP, ARMORY TENT & WATCHTOWER STAIRS!
    let fwd = 0, right = 0;
    if (!this.spyKilled) {
      if (keys['KeyW'] || keys['ArrowUp']) fwd += 1;
      if (keys['KeyS'] || keys['ArrowDown']) fwd -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) right += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) right -= 1;
    }

    const moving = fwd !== 0 || right !== 0;
    const sprinting = moving && !this.scoped && this.stance === 'stand' && (keys['ShiftLeft'] || keys['ShiftRight']);

    if (moving) {
      const len = Math.hypot(fwd, right);
      fwd /= len; right /= len;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const spd = this.scoped ? 2.1 : (this.stance === 'crouch' ? 3.4 : (sprinting ? 8.8 : 5.6));

      let nextX = this.pos.x + (-sinY * fwd + cosY * right) * spd * dt;
      let nextZ = this.pos.z + (-cosY * fwd - sinY * right) * spd * dt;

      // Playable valley bounds (from North Glacier Crest z=-2.2 down through entire Outpost K-7 to z=-116)
      nextX = Math.max(-44, Math.min(44, nextX));
      nextZ = Math.max(-116, Math.min(-2.2, nextZ));

      // Keep gently inside watchtower parapet railings while standing on top deck unless exiting north onto Flight 2!
      if (this.onTower && this.footY >= 76.5) {
        nextX = Math.max(21.4, Math.min(26.5, nextX));
        nextZ = Math.min(-63.5, nextZ);
        if (nextZ < -68.6 && nextX > 26.8) nextX = 26.8;
      }

      const resolved = this._resolveCampCollisions(nextX, nextZ, this.footY);
      this.pos.x = resolved.x;
      this.pos.z = resolved.z;

      this.bobPhase += dt * (sprinting ? 11.2 : (this.stance === 'crouch' ? 6.2 : 8.2));
      this.stepAccum += dt * spd;
      if (this.grounded && this.stepAccum > (sprinting ? 2.4 : 2.05)) {
        this.stepAccum = 0;
        if (this.onWood) audio.playWoodStep();
        else audio.playSnowStep(sprinting);
      }
    }

    // Track continuous height (terrain + walkable Watchtower stairs/deck!)
    const walkInfo = this.game.world.getAct3WalkInfo(this.pos.x, this.pos.z, this.footY);
    this.onWood = walkInfo.onWood;
    this.onTower = walkInfo.onTower;

    if (this.grounded) {
      this.footY += (walkInfo.y - this.footY) * Math.min(1, dt * 18);
    } else {
      this.vy -= 18 * dt;
      this.footY += this.vy * dt;
      if (this.footY <= walkInfo.y) {
        this.footY = walkInfo.y;
        this.vy = 0;
        this.grounded = true;
        if (this.onWood) audio.playWoodStep();
        else audio.playSnowStep(true);
      }
    }

    if (!this.enteredCamp && this.pos.z < -60) this.enteredCamp = true;
    if (this.hasSniper && !this.reachedHeightArmed && this.footY >= 74.5) {
      this.reachedHeightArmed = true;
      this.game.addScore(200);
      this.game.showCallout(this.onTower ? 'HIGH VANTAGE: WATCHTOWER +200' : 'HIGH VANTAGE: OVERWATCH RIDGE +200', '#9ee6ff');
    }

    // Smooth stand <-> crouch eye height
    const targetEye = this.stance === 'crouch' ? 1.02 : 1.78;
    this.eyeOffset += (targetEye - this.eyeOffset) * (1 - Math.exp(-11 * rawDt));
    const bobAmp = this.scoped ? 0.008 : (sprinting ? 0.072 : (this.stance === 'crouch' ? 0.025 : 0.048));
    const bobY = (moving && this.grounded) ? Math.sin(this.bobPhase) * bobAmp : Math.sin(this.time * 1.4) * 0.009;
    this.pos.y = this.footY + this.eyeOffset + bobY;

    const targetRoll = (moving && !this.scoped) ? -right * 0.014 : 0;
    this.camRoll += (targetRoll - this.camRoll) * Math.min(1, rawDt * 10);

    // Hold Breath (Shift while scoped)
    const wantHold = this.hasSniper && this.scoped && !this.spyKilled && (keys['ShiftLeft'] || keys['ShiftRight']);
    if (wantHold && !this.breathExhausted && this.breath > 0) {
      this.holdingBreath = true;
      this.breath = Math.max(0, this.breath - 24 * rawDt);
      if (this.breath <= 0) { this.breathExhausted = true; this.holdingBreath = false; }
      this.heartbeatTimer -= rawDt;
      if (this.heartbeatTimer <= 0) { this.heartbeatTimer = 0.76; audio.playHeartbeat(); }
    } else {
      this.holdingBreath = false;
      this.breath = Math.min(100, this.breath + 24 * rawDt);
      if (this.breath > 35) this.breathExhausted = false;
    }

    // Optical 3D Zoom FOV
    const targetFov = (this.hasSniper && this.scoped && !this.spyKilled) ? this.zoomFov : 72;
    this.currentFov += (targetFov - this.currentFov) * (1 - Math.exp(-14 * rawDt));
    cam.fov = this.currentFov;
    cam.updateProjectionMatrix();

    // Realistic rifle breathing sway (extra steady crouched or holding breath)
    const crouchMult = this.stance === 'crouch' ? 0.48 : 1.0;
    const swayAmp = (this.hasSniper && this.scoped)
      ? (this.holdingBreath ? 0.0002 : 0.0026 * crouchMult)
      : 0.0004;
    const swayYaw = Math.sin(this.time * 1.35) * swayAmp;
    const swayPitch = Math.sin(this.time * 1.95) * swayAmp * 0.72;

    cam.position.copy(this.pos);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch + swayPitch + this.recoilPitch, this.yaw + swayYaw, this.camRoll);

    // Animate First-Person M24 Sniper Viewmodel with realistic spring look-sway, sprint tilt, crouch tuck, recoil & bolt cycle!
    if (this.hasSniper) {
      const vm = this.game.vm;
      const sprintTilt = sprinting ? 0.24 : 0;
      const crouchTilt = this.stance === 'crouch' ? -0.06 : 0;
      vm.sniperGroup.position.set(
        0.24 + vm.swayX + (moving ? Math.cos(this.bobPhase * 0.5) * 0.014 : 0),
        -0.24 + vm.swayY - this.equipAnim * 0.36 - (sprinting ? 0.04 : 0) + (moving ? Math.sin(this.bobPhase) * 0.013 : 0),
        -0.45
      );
      vm.sniperGroup.rotation.set(-sprintTilt * 0.35, sprintTilt * 0.55, crouchTilt - vm.swayX * 1.4);
      vm.sniperFlash.visible = this.muzzleTimer > 0 && !this.scoped;
      vm.sniperRig.position.z = this.recoilPitch * 2.5;
      vm.sniperRig.rotation.x = this.recoilPitch * 1.45;
      if (this.boltTimer > 0.2 && this.boltTimer < 0.85) {
        const bt = Math.sin(((this.boltTimer - 0.2) / 0.65) * Math.PI);
        vm.sniperBolt.rotation.z = bt * 0.92;
        vm.sniperBolt.position.z = -0.02 + bt * 0.095;
      } else {
        vm.sniperBolt.rotation.z = 0;
        vm.sniperBolt.position.z = -0.02;
      }
      this.game.showInteractPrompt(false);
    } else {
      const near = this._nearPickup();
      this.game.showInteractPrompt(near, 'TAKE M24 ARCTIC SNIPER RIFLE (E or CLICK)');
    }

    // Minimalist realistic optical rangefinder readout (no arcade auto-tagging!)
    this._updateScopeReadout(rawDt);

    // Elevation & Stealth telemetry HUD (deliberately zero step-by-step objective spoilers!)
    const elevAboveCamp = Math.max(0, Math.round(this.footY - 66));
    const elevPct = Math.min(100, (elevAboveCamp / 20) * 100);
    const elevLabel = elevAboveCamp >= 8
      ? `+${elevAboveCamp}m VANTAGE`
      : `CAMP LEVEL (+${elevAboveCamp}m)`;
    this.game.updateProgress(elevPct, elevLabel);
    this.game.updateHealth(this.health);

    const stanceTxt = this.stance === 'crouch' ? 'CROUCH' : 'STAND';
    const opticTxt = !this.hasSniper
      ? `UNARMED (${stanceTxt})`
      : (this.scoped ? `${this.zoomFov < 10 ? '8.0×' : '4.0×'} OPTIC (${stanceTxt})` : `1× (${stanceTxt})`);

    let statusTxt = 'COMMS OFFLINE · HIDDEN';
    let mode = '';
    if (this.spyKilled) { statusTxt = 'AVALANCHE BREAKING!'; mode = 'alert'; }
    else if (this.alerted) { statusTxt = 'CAMP ALERTED — TAKING FIRE!'; mode = 'alert'; }
    else if (this.suspicion > 15) { statusTxt = `SENTRY SPOTTING (${Math.round(this.suspicion)}%)`; mode = 'alert'; }
    else if (this.hasSniper && elevAboveCamp >= 8) { statusTxt = 'ARMED · HIGH VANTAGE'; mode = 'confirmed'; }
    else if (this.hasSniper) { statusTxt = 'M24 ARMED · HIDDEN'; }

    this.game.updateSnipeUI(opticTxt, this.breath, statusTxt, mode);
  }

  _updateScopeReadout(dt) {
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

    // Measure true distance along scope center line
    let dist = Math.round(Math.hypot(this.pos.x, this.pos.z - (-86)));
    let hovered = null;
    for (const n of this.game.world.npcs) {
      if (!n.alive) continue;
      const center = new THREE.Vector3(n.group.position.x, n.group.position.y + 1.25, n.group.position.z);
      const toC = center.clone().sub(origin);
      const proj = toC.dot(dir);
      if (proj > 0) {
        const perp = toC.addScaledVector(dir, -proj).length();
        if (perp < 1.15) {
          hovered = n;
          dist = Math.round(proj);
          break;
        }
      }
    }
    this.scanTarget = hovered;
    this.scanProgress = hovered ? 1 : 0;

    this.game.updateScopeHUD({
      rng: `${dist}M`,
      mag: this.zoomFov < 10 ? '8.0×' : '4.0×',
      steady: this.holdingBreath || this.stance === 'crouch',
      bolting: this.boltTimer > 0.1,
      scanTarget: null, // Pure visual identification — realistic, no glowing arcade auto-tag!
      scanProgress: 0
    });
  }

  _updateNPCs(dt) {
    let anySpotting = false;
    const playerEye = this.pos;

    for (const n of this.game.world.npcs) {
      if (!n.alive) {
        // Realistic weighted slump collapse into snow
        n.fallAngle += (Math.PI * 0.49 - n.fallAngle) * Math.min(1, dt * 7.5);
        n.root.rotation.x = n.fallAngle;
        n.leftLeg.knee.rotation.x = 0.45 * (n.fallAngle / 1.5);
        n.rightLeg.knee.rotation.x = 0.35 * (n.fallAngle / 1.5);
        continue;
      }

      // Stealth vision detection by patrolling camp guards when player sneaks into camp!
      if (!n.isSpy && !this.spyKilled) {
        const gEye = new THREE.Vector3(n.group.position.x, n.group.position.y + 1.65, n.group.position.z);
        const toP = playerEye.clone().sub(gEye);
        const dist = toP.length();
        const detectRange = this.footY >= 74.5
          ? (this.alerted ? 55 : 0) // Up on Watchtower or High Ridge -> undetected unless camp already alerted!
          : (this.stance === 'crouch' ? 11.5 : 22.0);

        if (dist < detectRange && dist > 0.5) {
          const fwdVec = new THREE.Vector3(Math.sin(n.group.rotation.y), 0, Math.cos(n.group.rotation.y));
          const horizDir = new THREE.Vector3(toP.x, 0, toP.z).normalize();
          const inCone = fwdVec.dot(horizDir) > 0.38 || dist < 4.0;
          if (inCone && !this._segmentHitsCampCollider(gEye, playerEye)) {
            anySpotting = true;
            const rate = (1.3 - dist / Math.max(12, detectRange)) * (this.stance === 'crouch' ? 42 : 76);
            this.suspicion = Math.min(100, this.suspicion + rate * dt);
            if (this.suspicion >= 100 && !this.alerted) {
              this._triggerAlert();
              this.game.showCallout('SPOTTED BY SENTRY!', '#ff5964');
            }
          }
        }

        // Alerted guards return fire if they have clear LOS!
        if (this.alerted && dist < 52 && !this._segmentHitsCampCollider(gEye, playerEye)) {
          n.group.rotation.y = Math.atan2(toP.x, toP.z);
          n.fireTimer -= dt;
          if (n.fireTimer <= 0) {
            n.fireTimer = 1.65 + Math.random() * 1.1;
            audio.playEnemyShot();
            const spread = this.footY >= 74.5 ? 2.6 : 1.5;
            const aimPt = playerEye.clone().add(new THREE.Vector3(
              (Math.random() - 0.5) * spread,
              (Math.random() - 0.5) * spread * 0.6,
              (Math.random() - 0.5) * spread
            ));
            this.game.particles.addTracer(gEye, aimPt, 0xffd27a, 0.1);
            if (aimPt.distanceTo(playerEye) < 0.95) {
              this._damagePlayer(14);
            }
          }
        }
      }

      // Movement & Articulated Realistic Bipedal Gait Animation!
      let movingNow = false;
      if (n.fleeing && n.isSpy) {
        const toGoal = n.fleeTarget.clone().sub(n.group.position);
        const d = toGoal.length();
        if (d < 2.5) {
          this.game.setScopeOverlay(false);
          this.game.failMission('TARGET EVACUATED', 'The Enemy Spy Commander reached his evacuation helicopter. Stay undetected or get to high ground before engaging!');
          return;
        }
        toGoal.normalize();
        n.group.position.addScaledVector(toGoal, n.speed * dt);
        n.group.rotation.y = Math.atan2(toGoal.x, toGoal.z);
        n.walkPhase += dt * 9.5;
        movingNow = true;
      } else if (!n.alerted || n.isSpy) {
        const wp = n.waypoints[n.wpIdx];
        const toWp = wp.clone().sub(n.group.position);
        const d = toWp.length();
        if (d < 0.55) {
          if (n.pauseTimer > 0) {
            n.pauseTimer -= dt;
            // Natural realistic head scan left/right while pausing!
            n.headGroup.rotation.y = Math.sin(this.time * 1.15 + n.wpIdx) * 0.42;
          } else {
            n.wpIdx = (n.wpIdx + 1) % n.waypoints.length;
            n.pauseTimer = n.isSpy ? 3.2 : 1.6;
          }
        } else {
          toWp.normalize();
          n.group.position.addScaledVector(toWp, n.speed * dt);
          const targetYaw = Math.atan2(toWp.x, toWp.z);
          let diff = targetYaw - n.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          n.group.rotation.y += diff * Math.min(1, dt * 6.5);
          n.headGroup.rotation.y *= Math.exp(-5 * dt);
          n.walkPhase += dt * (n.speed * 3.4);
          movingNow = true;
        }
      }

      // Articulated Hip + Knee + Shoulder + Elbow + Torso Bounce!
      if (movingNow) {
        const ph = n.walkPhase;
        const hipL = Math.sin(ph) * 0.46;
        const hipR = Math.sin(ph + Math.PI) * 0.46;
        n.leftLeg.hip.rotation.x = hipL;
        n.rightLeg.hip.rotation.x = hipR;
        // Realistic knee bend during swing-through phase!
        n.leftLeg.knee.rotation.x = Math.max(0, -Math.cos(ph)) * 0.62;
        n.rightLeg.knee.rotation.x = Math.max(0, -Math.cos(ph + Math.PI)) * 0.62;
        // Subtle vertical torso bounce on each footstrike
        n.torso.position.y = 0.94 + Math.abs(Math.sin(ph)) * 0.032;
        n.torso.rotation.z = Math.sin(ph) * 0.03;

        if (n.isSpy) {
          // Spy swings free left arm naturally while carrying steel briefcase steady in right hand!
          n.leftArm.shoulder.rotation.x = -hipL * 0.65;
          n.leftArm.elbow.rotation.x = -0.18 - Math.max(0, hipL) * 0.25;
          n.rightArm.shoulder.rotation.x = -hipR * 0.22;
          n.rightArm.elbow.rotation.x = -0.14;
        }
      } else {
        const damp = Math.exp(-8 * dt);
        n.leftLeg.hip.rotation.x *= damp;
        n.rightLeg.hip.rotation.x *= damp;
        n.leftLeg.knee.rotation.x *= damp;
        n.rightLeg.knee.rotation.x *= damp;
        n.torso.position.y = 0.94 + Math.sin(this.time * 1.8) * 0.008;
      }
    }

    if (!anySpotting && !this.alerted && this.suspicion > 0) {
      this.suspicion = Math.max(0, this.suspicion - 28 * dt);
    }
  }
}
