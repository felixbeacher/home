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
    this.zBase = 2.45;
    this.armor = 100;
    this.time = 0;

    this.yaw = 0;
    this.pitch = 0.24;

    // Alternating 3D Ice Axe swing states (supports BOTH upward AND realistic side-to-side lateral swings!)
    this.nextSide = 'left';
    this.swingCooldown = 0;
    this.leftSwing = 0;
    this.rightSwing = 0;
    this.leftDirX = 0;
    this.leftDirY = 1;
    this.rightDirX = 0;
    this.rightDirY = 1;

    this.leftLift = 0.14;
    this.rightLift = -0.08;
    this.leftShiftX = 0;
    this.rightShiftX = 0;

    this.camPunchY = 0;
    this.camPunchX = 0;
    this.camRoll = 0;
    this.mantling = false;
    this.mantleT = 0;
    this.mantleStart = new THREE.Vector3();

    this.icicleTimer = 4.2;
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
    audio.setWind(0.36, 440);
    audio.setSkiCarve(0, 0);

    this.game.setHUD({
      actBadge: 'ACT II',
      actName: '3D ICE WALL ASCENT',
      objective: 'Scale the 85m glacier cliff — swing your ice axes up & side-to-side around granite crags',
      progressLabel: 'CLIMB HEIGHT',
      vitalLabel: 'ARMOR',
      panel: 'climb',
      controls: [
        ['LMB / RMB or W', 'Swing Ice Axes Up'],
        ['A / D', 'Swing Pick Left / Right'],
        ['MOUSE', 'Look Around in 3D']
      ]
    });
    this.game.updateClimbTip('LMB/RMB or W to climb up · A/D swings pick side-to-side!');
    if (!opts.seamless) {
      this.game.showBanner('ACT II', '3D ICE WALL ASCENT', 'Drive your twin 3D ice axes upward & sideways up the 85m glacier face.');
    } else {
      this.game.showBanner('ACT II', '3D ICE WALL ASCENT', '85 meters to the snowy summit ridge. Swing your picks!');
    }
    this.game.showRadio('ARMY HQ // OVERWATCH', 'Ice tools locked in. Alternate LMB/RMB or hold W to climb up, and tap or hold A/D to chop sideways around granite outcrops and falling icicles.');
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
    if (btn === 0) this._swingAxe('left', dx, 1);
    else if (btn === 2) this._swingAxe('right', dx, 1);
  }

  onKeyDown(code) {
    if (this.mantling) return;
    if (code === 'KeyQ') this._swingAxe('left', 0, 1);
    else if (code === 'KeyE') this._swingAxe('right', 0, 1);
    else if (code === 'Space') this._swingAxe(this.nextSide, 0, 1);
  }

  _swingAxe(side, dirX = 0, dirY = 1) {
    if (this.swingCooldown > 0 || this.mantling) return;

    // Normalize swing direction vector
    const len = Math.hypot(dirX, dirY) || 1;
    const nx = dirX / len;
    const ny = dirY / len;

    // Next candidate target position on the 3D glacier wall
    const stepUp = ny * 2.85;
    const stepSide = nx * 2.65;
    const candX = Math.max(-17.5, Math.min(17.5, this.targetX + stepSide));
    const candY = Math.max(5.5, Math.min(this.summitY, this.targetY + stepUp));

    // Check if swinging straight into a dark granite boulder
    const hitRock = this.game.world.climbRocks.find(r =>
      Math.hypot(r.x - candX, r.y - (candY + 0.6)) < r.r + 0.55
    );

    this.swingCooldown = 0.25;
    if (side === 'left') {
      this.leftSwing = 1.0;
      this.leftDirX = nx;
      this.leftDirY = ny;
      this.nextSide = 'right';
    } else {
      this.rightSwing = 1.0;
      this.rightDirX = nx;
      this.rightDirY = ny;
      this.nextSide = 'left';
    }

    const impactX = this.x + nx * 1.15 + (side === 'left' ? -0.32 : 0.32);
    const impactY = this.y + ny * 1.05 + 0.3;
    const impactZ = this.game.world.getWallSurfaceZ(impactX, impactY) + 0.35;
    const impactPos = new THREE.Vector3(impactX, impactY, impactZ);

    if (hitRock) {
      audio.playIceAxeHit('rock');
      this.game.addShake(0.15);
      this.game.particles.burst(impactPos, 12, 'spark', 6, 1.3);
      this.game.showCallout('GRANITE ROCK — CHOP SIDEWAYS (A / D)', '#ff7b86');
      return;
    }

    // Crisp glacial pick strike + physical pull in swing direction!
    audio.playIceAxeHit('ice');
    this.camPunchY = ny;
    this.camPunchX = nx;
    this.camRoll = -nx * 0.085;
    this.game.addShake(0.085);
    this.game.particles.burst(impactPos, 15, 'ice', 5.6, 1.3);

    this.targetX = candX;
    this.targetY = candY;
    if (stepUp > 0.5) this.game.addScore(15);

    // Hand-over-hand & side-to-side resting reach offsets!
    if (side === 'left') {
      this.leftLift = ny >= 0 ? 0.22 : -0.1;
      this.rightLift = -0.12;
      this.leftShiftX = nx * 0.14;
      this.rightShiftX = -nx * 0.06;
    } else {
      this.rightLift = ny >= 0 ? 0.22 : -0.1;
      this.leftLift = -0.12;
      this.rightShiftX = nx * 0.14;
      this.leftShiftX = -nx * 0.06;
    }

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
    audio.playTrickLand(2);
    this.game.showCallout('SUMMIT PLATEAU REACHED! +500', '#f5b942');
    this.game.showRadio('SNIPER // WHITE PEAK', 'Over the top! Stepping onto the summit snow plateau—M24 Arctic Sniper is straight ahead overlooking Outpost K-7.');
  }

  _spawnIcicle() {
    const ix = Math.max(-15, Math.min(15, this.x + (Math.random() - 0.5) * 6.0));
    const iy = this.y + 24;
    const iz = this.game.world.getWallSurfaceZ(ix, this.y) + 1.5;

    const icicleGeo = new THREE.ConeGeometry(0.3, 2.5, 6);
    icicleGeo.rotateX(Math.PI);
    const icicleMat = new THREE.MeshPhysicalMaterial({
      color: 0xd0f5ff, roughness: 0.12, metalness: 0.1, clearcoat: 0.9, emissive: 0x1b526e
    });
    const mesh = new THREE.Mesh(icicleGeo, icicleMat);
    mesh.position.set(ix, iy, iz);
    this.game.scene.add(mesh);

    audio.playIcicleBreak();
    this.icicles.push({ mesh, x: ix, y: iy, z: iz, vy: -3.0 });
  }

  update(dt) {
    this.time += dt;
    this.game.world.updateAmbient(dt, this.time, false);
    if (this.swingCooldown > 0) this.swingCooldown = Math.max(0, this.swingCooldown - dt);
    this.camPunchY *= Math.exp(-8 * dt);
    this.camPunchX *= Math.exp(-8 * dt);
    this.camRoll *= Math.exp(-7 * dt);

    const cam = this.game.camera;
    const keys = this.game.keys;

    // Seamless first-person mantle over snowy summit lip onto Summit Snow Plateau!
    if (this.mantling) {
      this.mantleT += dt / 1.35;
      const t = Math.min(1, this.mantleT);
      const ease = t * t * (3 - 2 * t);
      const endPos = new THREE.Vector3(0, this.game.world.getSummitHeight(0, -3.2) + 1.85, -3.2);
      cam.position.lerpVectors(this.mantleStart, endPos, ease);
      cam.position.y += Math.sin(t * Math.PI) * 1.25;

      this.yaw *= (1 - dt * 4.5);
      this.pitch += (-0.12 - this.pitch) * Math.min(1, dt * 4.5);
      cam.rotation.order = 'YXZ';
      cam.rotation.set(this.pitch, this.yaw, 0);
      this.game.vm.axesGroup.position.y = -ease * 0.65;

      if (t >= 1) {
        this.game.vm.axesGroup.position.y = 0;
        this.game.startAct(3, { seamless: true });
      }
      return;
    }

    // REALISTIC PHYSICAL PICK SWINGS FOR EVERY DIRECTION (Up, Down, Left, Right, Diagonal!)
    let moveX = 0, moveY = 0;
    if (keys['KeyW'] || keys['ArrowUp']) moveY += 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveY -= 1;
    if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

    if ((moveX !== 0 || moveY !== 0) && this.swingCooldown <= 0) {
      // Pick leading hand naturally when traversing purely sideways, alternating smoothly!
      let side = this.nextSide;
      if (moveY === 0 && moveX < 0 && this.leftSwing <= 0.1 && this.rightSwing <= 0.1 && this.x === this.targetX) {
        side = 'left';
      } else if (moveY === 0 && moveX > 0 && this.leftSwing <= 0.1 && this.rightSwing <= 0.1 && this.x === this.targetX) {
        side = 'right';
      }
      this._swingAxe(side, moveX, moveY);
    }

    // Smoothly heave climber's body horizontally & vertically toward anchored ice-axe hold!
    this.x += (this.targetX - this.x) * (1 - Math.exp(-8.2 * dt));
    this.y += (this.targetY - this.y) * (1 - Math.exp(-8.2 * dt));

    const surfZ = this.game.world.getWallSurfaceZ(this.x, this.y);
    const heaveZ = -(Math.abs(this.camPunchY) + Math.abs(this.camPunchX)) * 0.14;
    cam.position.set(
      this.x + this.camPunchX * 0.12,
      this.y + this.camPunchY * 0.12,
      surfZ + this.zBase + heaveZ
    );
    cam.rotation.order = 'YXZ';
    cam.rotation.set(
      this.pitch + Math.sin(this.time * 1.8) * 0.006,
      this.yaw,
      this.camRoll
    );

    // Animate Twin 3D Ice Axes with REAL directional swing arcs (vertical AND lateral chops!)
    const vm = this.game.vm;
    const animAxe = (axeMesh, side, swingVal, dirX, dirY, liftVal, shiftX) => {
      const s = side === 'left' ? -1 : 1;
      const swingArc = Math.sin(swingVal * Math.PI);
      const windup = swingVal > 0.55 ? (swingVal - 0.55) * 2.2 : 0;

      // Lateral reach swings the arm wide out to the side, then chops hard into the glacier!
      const targetX = s * 0.34 + shiftX + dirX * swingArc * 0.28 - dirX * windup * 0.14;
      const targetY = -0.32 + liftVal + dirY * swingArc * 0.26 + Math.abs(dirX) * swingArc * 0.1;
      const targetZ = -0.52 - swingArc * 0.36 + windup * 0.16;

      axeMesh.position.x += (targetX - axeMesh.position.x) * Math.min(1, dt * 18);
      axeMesh.position.y += (targetY - axeMesh.position.y) * Math.min(1, dt * 18);
      axeMesh.position.z += (targetZ - axeMesh.position.z) * Math.min(1, dt * 18);

      // Pitch & roll the axe head into lateral or vertical chopping angles!
      axeMesh.rotation.x = 0.16 - windup * 0.72 + swingArc * 0.62;
      axeMesh.rotation.y = -s * 0.12 - dirX * swingArc * 0.42;
      axeMesh.rotation.z = s * 0.12 - dirX * swingArc * 0.52;
    };

    if (this.leftSwing > 0) this.leftSwing = Math.max(0, this.leftSwing - dt * 4.2);
    if (this.rightSwing > 0) this.rightSwing = Math.max(0, this.rightSwing - dt * 4.2);
    animAxe(vm.leftAxe, 'left', this.leftSwing, this.leftDirX, this.leftDirY, this.leftLift, this.leftShiftX);
    animAxe(vm.rightAxe, 'right', this.rightSwing, this.rightDirX, this.rightDirY, this.rightLift, this.rightShiftX);

    // Overhead falling 3D icicles
    if (this.y > 14 && this.y < this.summitY - 8) {
      this.icicleTimer -= dt;
      if (this.icicleTimer <= 0) {
        this.icicleTimer = 3.2 + Math.random() * 2.1;
        this._spawnIcicle();
      }
    }
    for (let i = this.icicles.length - 1; i >= 0; i--) {
      const ic = this.icicles[i];
      ic.vy -= 14.5 * dt;
      ic.y += ic.vy * dt;
      ic.mesh.position.y = ic.y;
      ic.mesh.rotation.y += dt * 4;

      if (Math.abs(ic.y - this.y) < 1.35 && Math.abs(ic.x - this.x) < 1.3) {
        this.game.scene.remove(ic.mesh);
        this.icicles.splice(i, 1);
        this.armor = Math.max(0, this.armor - 20);
        this.targetY = Math.max(5.5, this.targetY - 3.5);
        audio.playPlayerHit();
        this.game.addShake(0.35);
        this.game.flashDamage();
        this.game.particles.burst(new THREE.Vector3(this.x, this.y, surfZ + 1.5), 16, 'ice', 6);
        this.game.showCallout('HIT BY ICICLE! CHOP SIDEWAYS (A/D)', '#ff5964');
        if (this.armor <= 0) {
          this.game.failMission('KNOCKED FROM THE GLACIER', 'Falling icicles forced you off the ice face. Swing sideways with A / D to dodge overhead ice.');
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
