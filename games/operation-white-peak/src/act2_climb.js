import * as THREE from '../vendor/three.module.min.js';
import { audio } from './audio.js';

export class Act2Climb3D {
  constructor(game) {
    this.game = game;
    this.icicles = [];
    this.reset();
  }

  reset() {
    this.x = 0;
    this.targetX = 0;
    this.y = 5.5;
    this.targetY = 5.5;
    this.summitY = 85.5;
    this.zBase = 2.42;
    this.armor = 100;
    this.time = 0;

    this.yaw = 0;
    this.pitch = 0.22;

    this.nextSide = 'left';
    this.swingCooldown = 0;

    // Realistic 3-stage physical swing state per arm:
    // phase: 0 (idle/anchored) -> climbs from 0..1 during swing; impactFired triggers exact sound+shards+heave at t=0.40!
    this.arms = {
      left:  { active: false, t: 0, dur: 0.34, dirX: 0, dirY: 1, impactFired: false, hitRock: false, candX: 0, candY: 5.5, restLift: 0.14, restShiftX: 0 },
      right: { active: false, t: 0, dur: 0.34, dirX: 0, dirY: 1, impactFired: false, hitRock: false, candX: 0, candY: 5.5, restLift: -0.08, restShiftX: 0 }
    };

    this.camPunchY = 0;
    this.camPunchX = 0;
    this.camRoll = 0;
    this.mantling = false;
    this.mantleT = 0;
    this.mantleStart = new THREE.Vector3();

    this.midRadioPlayed = false;
    this.commsLost = false;

    this.icicleTimer = 4.6;
    this._clearIcicles();
  }

  _clearIcicles() {
    for (const ic of this.icicles) this.game.scene.remove(ic.mesh);
    this.icicles.length = 0;
  }

  enter(opts = {}) {
    this.reset();
    this.game.world.setActiveRegion(2);
    this.game.world.pickupSniper.visible = true;
    this.game.world.climbStartBeacon.visible = false;
    this.game.vm.setMode('climb');
    this.game.camera.fov = 74;
    this.game.camera.updateProjectionMatrix();
    this.game.showCrosshair(true);
    this.game.setScopeOverlay(false);
    this.game.showInteractPrompt(false);
    this.game.setCommsStatus('online');
    this.game.setWhiteout(0);
    audio.setWind(0.38, 430);
    audio.setSkiCarve(0, 0);
    audio.setAvalancheRoar(0);

    this.game.setHUD({
      actBadge: 'ACT II',
      actName: '3D ICE WALL ASCENT',
      objective: 'Scale the 85m glacier cliff — swing picks upward & sideways around granite crags',
      progressLabel: 'CLIMB HEIGHT',
      vitalLabel: 'HEALTH',
      panel: 'climb',
      controls: [
        ['LMB / RMB / W', 'Swing Pick Up'],
        ['A / D', 'Swing Pick Sideways'],
        ['MOUSE', 'Look Around']
      ]
    });
    this.game.updateClimbTip('LMB/RMB or W to chop up · A/D swings pick laterally around granite crags');
    this.game.showBanner(
      'ACT II',
      '3D ICE WALL ASCENT',
      opts.seamless ? '85 meters of sheer glacial ice. Drive your picks deep.' : 'Scale the 85m glacial wall using twin 3D ice tools.'
    );
    this.game.showRadio('OVERWATCH-ACTUAL', 'Tools locked into blue ice. Alternate LMB/RMB or hold W to climb, and chop sideways with A/D around dark granite outcrops. Watch for calving serac icicles above.');
  }

  onMouseMove(dx, dy) {
    if (this.mantling) return;
    const sens = 0.0022;
    this.yaw = Math.max(-1.35, Math.min(1.35, this.yaw - dx * sens));
    this.pitch = Math.max(-0.95, Math.min(1.05, this.pitch - dy * sens));
  }

  onMouseDown(btn) {
    if (this.mantling) return;
    const keys = this.game.keys;
    let dx = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) dx += 1;
    if (btn === 0) this._beginSwing('left', dx, 1);
    else if (btn === 2) this._beginSwing('right', dx, 1);
  }

  onKeyDown(code) {
    if (this.mantling) return;
    if (code === 'KeyQ') this._beginSwing('left', 0, 1);
    else if (code === 'KeyE') this._beginSwing('right', 0, 1);
    else if (code === 'Space') this._beginSwing(this.nextSide, 0, 1);
  }

  // Starts realistic 3-stage physical swing (wind-up -> synchronized steel-into-ice strike -> anchored body heave!)
  _beginSwing(side, dirX = 0, dirY = 1) {
    if (this.swingCooldown > 0 || this.mantling) return;

    const len = Math.hypot(dirX, dirY) || 1;
    const nx = dirX / len;
    const ny = dirY / len;

    const stepUp = ny * 2.85;
    const stepSide = nx * 2.65;
    const candX = Math.max(-17.5, Math.min(17.5, this.targetX + stepSide));
    const candY = Math.max(5.5, Math.min(this.summitY, this.targetY + stepUp));

    const hitRock = this.game.world.climbRocks.some(r =>
      Math.hypot(r.x - candX, r.y - (candY + 0.6)) < r.r + 0.55
    );

    this.swingCooldown = 0.28;
    const arm = this.arms[side];
    arm.active = true;
    arm.t = 0;
    arm.dur = 0.34;
    arm.dirX = nx;
    arm.dirY = ny;
    arm.impactFired = false;
    arm.hitRock = hitRock;
    arm.candX = candX;
    arm.candY = candY;
    this.nextSide = side === 'left' ? 'right' : 'left';
  }

  _executeSwingImpact(side, arm) {
    arm.impactFired = true;
    const nx = arm.dirX;
    const ny = arm.dirY;
    const impactX = this.x + nx * 1.15 + (side === 'left' ? -0.32 : 0.32);
    const impactY = this.y + ny * 1.05 + 0.32;
    const impactZ = this.game.world.getWallSurfaceZ(impactX, impactY) + 0.35;
    const impactPos = new THREE.Vector3(impactX, impactY, impactZ);

    if (arm.hitRock) {
      audio.playIceAxeHit('rock');
      this.game.addShake(0.14);
      this.game.particles.burst(impactPos, 11, 'spark', 5.8, 1.3);
      this.game.showCallout('SOLID GRANITE — CHOP SIDEWAYS (A / D)', '#ff8c8c');
      return;
    }

    // Authentic steel pick driving into solid glacier ice (zero synthetic beep!)
    audio.playIceAxeHit('ice');
    this.camPunchY = ny;
    this.camPunchX = nx;
    this.camRoll = -nx * 0.075;
    this.game.addShake(0.075);
    this.game.particles.burst(impactPos, 15, 'ice', 5.2, 1.25);

    const stepUp = arm.candY - this.targetY;
    this.targetX = arm.candX;
    this.targetY = arm.candY;
    if (stepUp > 0.5) this.game.addScore(15);

    // Planted pick stays elevated while opposite hand drops slightly as body heaves up
    const other = side === 'left' ? this.arms.right : this.arms.left;
    arm.restLift = ny >= 0 ? 0.20 : -0.10;
    other.restLift = -0.12;
    arm.restShiftX = nx * 0.14;
    other.restShiftX = -nx * 0.06;

    if (this.targetY >= this.summitY - 0.6) {
      this._startSummitMantle();
    }
  }

  _startSummitMantle() {
    if (this.mantling) return;
    this.mantling = true;
    this.mantleT = 0;
    this.mantleStart.copy(this.game.camera.position);
    this._clearIcicles();
    this.game.stats.climbTime = this.time;
    this.game.addScore(500);
    audio.playTrickLand();
    this.game.showCallout('SUMMIT RIDGE REACHED +500', '#f5b942');
    // NO team radio here — comms were jammed mid-climb! Dead alpine wind only.
  }

  _spawnIcicle() {
    const ix = Math.max(-15, Math.min(15, this.x + (Math.random() - 0.5) * 6.0));
    const iy = this.y + 24;
    const iz = this.game.world.getWallSurfaceZ(ix, this.y) + 1.5;

    const icicleGeo = new THREE.ConeGeometry(0.28, 2.4, 6);
    icicleGeo.rotateX(Math.PI);
    const icicleMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4f4ff, roughness: 0.12, metalness: 0.08, clearcoat: 0.9
    });
    const mesh = new THREE.Mesh(icicleGeo, icicleMat);
    mesh.position.set(ix, iy, iz);
    this.game.scene.add(mesh);

    audio.playIcicleBreak();
    this.icicles.push({ mesh, x: ix, y: iy, z: iz, vy: -3.2 });
  }

  _triggerRadioCutout() {
    if (this.commsLost) return;
    this.commsLost = true;
    this.game.setCommsStatus('lost');
    this.game.setObjective('NO COMMS — REACH THE SUMMIT AND COMPLETE THE MISSION ON YOUR OWN');
    this.game.updateClimbTip('SIGNAL LOST — Climb to the summit ridge alone');
    this.game.showRadio(
      'OVERWATCH-ACTUAL // [INTERFERENCE]',
      'Alpha-1, urgent—enemy patrol seized our sniper drop and hauled it inside their c—[KZZZT]—heavy EW jamming from Outpost K-7—signal dropping—you are on your o—[STATIC]',
      { lost: true }
    );
    audio.playRadioStaticCutout();
  }

  update(dt) {
    this.time += dt;
    this.game.world.updateAmbient(dt, this.time, false);
    if (this.swingCooldown > 0) this.swingCooldown = Math.max(0, this.swingCooldown - dt);
    this.camPunchY *= Math.exp(-8.5 * dt);
    this.camPunchX *= Math.exp(-8.5 * dt);
    this.camRoll *= Math.exp(-6.5 * dt);

    const cam = this.game.camera;
    const keys = this.game.keys;

    // Seamless first-person mantle over the snowy summit crest
    if (this.mantling) {
      this.mantleT += dt / 1.45;
      const t = Math.min(1, this.mantleT);
      const ease = t * t * (3 - 2 * t);
      const endPos = new THREE.Vector3(0, this.game.world.getAct3TerrainHeight(0, -4.2) + 1.82, -4.2);
      cam.position.lerpVectors(this.mantleStart, endPos, ease);
      cam.position.y += Math.sin(t * Math.PI) * 1.25;

      this.yaw *= (1 - dt * 4.2);
      this.pitch += (-0.18 - this.pitch) * Math.min(1, dt * 4.2);
      cam.rotation.order = 'YXZ';
      cam.rotation.set(this.pitch, this.yaw, 0);
      this.game.vm.axesGroup.position.y = -ease * 0.68;

      if (t >= 1) {
        this.game.vm.axesGroup.position.y = 0;
        this.game.startAct(3, { seamless: true });
      }
      return;
    }

    // Contextual Overwatch radio early on -> DRAMATIC RADIO JAMMING CUTOUT at 42m!
    if (!this.midRadioPlayed && this.y > 22) {
      this.midRadioPlayed = true;
      this.game.showRadio('OVERWATCH-ACTUAL', 'Good pace, 25 meters up. Keep weaving around the dark granite ledges—wait, we are losing telemetry on your sniper cache...');
    }
    if (!this.commsLost && this.y > 42) {
      this._triggerRadioCutout();
    }

    // Directional physical pick swings (Up, Down, Left, Right, Diagonal)
    let moveX = 0, moveY = 0;
    if (keys['KeyW'] || keys['ArrowUp']) moveY += 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveY -= 1;
    if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

    if ((moveX !== 0 || moveY !== 0) && this.swingCooldown <= 0) {
      let side = this.nextSide;
      if (moveY === 0 && moveX < 0 && !this.arms.left.active && !this.arms.right.active && Math.abs(this.x - this.targetX) < 0.1) {
        side = 'left';
      } else if (moveY === 0 && moveX > 0 && !this.arms.left.active && !this.arms.right.active && Math.abs(this.x - this.targetX) < 0.1) {
        side = 'right';
      }
      this._beginSwing(side, moveX, moveY);
    }

    // Advance realistic 3-stage swing arcs & trigger synchronized steel-in-ice impact at t = 0.40!
    ['left', 'right'].forEach(side => {
      const arm = this.arms[side];
      if (!arm.active) return;
      arm.t += dt / arm.dur;
      if (!arm.impactFired && arm.t >= 0.40) {
        this._executeSwingImpact(side, arm);
      }
      if (arm.t >= 1) {
        arm.active = false;
        arm.t = 0;
      }
    });

    // Smoothly heave climber's body weight toward planted axe holds
    this.x += (this.targetX - this.x) * (1 - Math.exp(-7.4 * dt));
    this.y += (this.targetY - this.y) * (1 - Math.exp(-7.4 * dt));

    const surfZ = this.game.world.getWallSurfaceZ(this.x, this.y);
    const heaveZ = -(Math.abs(this.camPunchY) + Math.abs(this.camPunchX)) * 0.13;
    const breath = Math.sin(this.time * 2.1) * 0.008;
    cam.position.set(
      this.x + this.camPunchX * 0.11,
      this.y + this.camPunchY * 0.11,
      surfZ + this.zBase + heaveZ
    );
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch + breath, this.yaw, this.camRoll);

    // Animate Articulated Twin 3D Ice Tools with distinct Wind-up -> Wrist Snap -> Planted Hold!
    const vm = this.game.vm;
    const animAxe = (axeMesh, side, arm) => {
      const s = side === 'left' ? -1 : 1;
      let offX = 0, offY = 0, offZ = 0;
      let rotX = 0.16, rotY = -s * 0.14, rotZ = s * 0.12;
      let wristSnap = 0;

      if (arm.active) {
        const t = arm.t;
        if (t < 0.30) {
          // Stage 1: Heavy shoulder wind-up / draw back
          const u = t / 0.30;
          const e = u * u * (3 - 2 * u);
          offX = -arm.dirX * 0.12 * e + s * 0.06 * e;
          offY = 0.10 * e;
          offZ = 0.22 * e;
          rotX = 0.16 - 0.85 * e;
          rotY = -s * 0.14 - arm.dirX * 0.22 * e;
          rotZ = s * 0.12 + s * 0.22 * e;
          wristSnap = -0.35 * e;
        } else if (t < 0.45) {
          // Stage 2: Explosive downward/lateral wrist snap driving serrated pick into glacier!
          const u = (t - 0.30) / 0.15;
          const e = 1 - Math.pow(1 - u, 3);
          offX = (-arm.dirX * 0.12 + s * 0.06) * (1 - e) + arm.dirX * 0.28 * e;
          offY = 0.10 * (1 - e) + (arm.dirY * 0.25 + Math.abs(arm.dirX) * 0.08) * e;
          offZ = 0.22 * (1 - e) - 0.38 * e;
          rotX = -0.69 + 1.32 * e;
          rotY = -s * 0.14 - arm.dirX * 0.46 * e;
          rotZ = s * 0.12 - arm.dirX * 0.50 * e;
          wristSnap = -0.35 + 0.82 * e;
        } else {
          // Stage 3: Pick planted firm; bounces off slightly if granite, or holds & pulls down as body heaves up!
          const u = (t - 0.45) / 0.55;
          const e = u * u * (3 - 2 * u);
          const recoil = arm.hitRock ? Math.sin(u * Math.PI) * 0.24 : 0;
          offX = arm.dirX * 0.28 * (1 - e);
          offY = (arm.dirY * 0.25 + Math.abs(arm.dirX) * 0.08) * (1 - e);
          offZ = -0.38 * (1 - e) + recoil;
          rotX = 0.63 * (1 - e) + 0.16 * e - recoil * 1.4;
          rotY = -s * 0.14 - arm.dirX * 0.46 * (1 - e);
          rotZ = s * 0.12 - arm.dirX * 0.50 * (1 - e);
          wristSnap = 0.47 * (1 - e);
        }
      }

      const targetX = s * 0.34 + arm.restShiftX + offX;
      const targetY = -0.33 + arm.restLift + offY + Math.sin(this.time * 2.1) * 0.006;
      const targetZ = -0.52 + offZ;

      axeMesh.position.x += (targetX - axeMesh.position.x) * Math.min(1, dt * 22);
      axeMesh.position.y += (targetY - axeMesh.position.y) * Math.min(1, dt * 22);
      axeMesh.position.z += (targetZ - axeMesh.position.z) * Math.min(1, dt * 22);

      axeMesh.rotation.x += (rotX - axeMesh.rotation.x) * Math.min(1, dt * 22);
      axeMesh.rotation.y += (rotY - axeMesh.rotation.y) * Math.min(1, dt * 22);
      axeMesh.rotation.z += (rotZ - axeMesh.rotation.z) * Math.min(1, dt * 22);
      if (axeMesh.userData.wrist) {
        axeMesh.userData.wrist.rotation.x += (wristSnap - axeMesh.userData.wrist.rotation.x) * Math.min(1, dt * 26);
      }
    };

    animAxe(vm.leftAxe, 'left', this.arms.left);
    animAxe(vm.rightAxe, 'right', this.arms.right);

    // Falling overhead glacial serac icicles
    if (this.y > 14 && this.y < this.summitY - 8) {
      this.icicleTimer -= dt;
      if (this.icicleTimer <= 0) {
        this.icicleTimer = 3.4 + Math.random() * 2.2;
        this._spawnIcicle();
      }
    }
    for (let i = this.icicles.length - 1; i >= 0; i--) {
      const ic = this.icicles[i];
      ic.vy -= 14.5 * dt;
      ic.y += ic.vy * dt;
      ic.mesh.position.y = ic.y;
      ic.mesh.rotation.y += dt * 3.5;

      if (Math.abs(ic.y - this.y) < 1.35 && Math.abs(ic.x - this.x) < 1.3) {
        this.game.scene.remove(ic.mesh);
        this.icicles.splice(i, 1);
        this.armor = Math.max(0, this.armor - 20);
        this.targetY = Math.max(5.5, this.targetY - 3.5);
        audio.playPlayerHit();
        this.game.addShake(0.32);
        this.game.flashDamage();
        this.game.particles.burst(new THREE.Vector3(this.x, this.y, surfZ + 1.5), 16, 'ice', 5.8);
        this.game.showCallout('SERAC ICE IMPACT! CHOP SIDEWAYS (A/D)', '#ff5964');
        if (this.armor <= 0) {
          this.game.failMission('KNOCKED FROM THE GLACIER', 'Falling serac ice forced you off the cliff face. Chop sideways with A/D to clear overhead falls.');
          return;
        }
        continue;
      }
      if (ic.y < this.y - 18) {
        this.game.scene.remove(ic.mesh);
        this.icicles.splice(i, 1);
      }
    }

    const pct = Math.max(0, Math.min(100, ((this.y - 5.5) / (this.summitY - 5.5)) * 100));
    const meters = Math.round(Math.max(0, this.y - 5.5));
    this.game.updateProgress(pct, `${meters}m / 80m`);
    this.game.updateHealth(this.armor);
    this.game.updateClimbUI(this.nextSide);
  }
}
