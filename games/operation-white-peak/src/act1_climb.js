import * as THREE from '../vendor/three.module.min.js';
import { audio } from './audio.js';

export class Act1Climb3D {
  constructor(game) {
    this.game = game;
    this.icicles = [];
    this.reset();
  }

  reset() {
    this.x = 0;
    this.y = 4.5;
    this.targetY = 4.5;
    this.summitY = 55.2;
    this.zBase = 2.45;
    this.armor = 100;
    this.time = 0;

    // First-person look angles (looking slightly up into the sunlit ice wall)
    this.yaw = 0;
    this.pitch = 0.24;

    // Alternating 3D Ice Axe swing states
    this.nextSide = 'left'; // 'left' | 'right'
    this.swingCooldown = 0;
    this.leftSwing = 0;  // 0 = anchored, >0 = swinging animation
    this.rightSwing = 0;
    this.leftLift = 0.14;
    this.rightLift = -0.06;
    this.camPunch = 0;
    this.mantling = false;
    this.mantleT = 0;
    this.mantleStart = new THREE.Vector3();

    this.icicleTimer = 4.0;
    this._clearIcicles();
  }

  _clearIcicles() {
    for (const ic of this.icicles) this.game.scene.remove(ic.mesh);
    this.icicles.length = 0;
  }

  enter() {
    this.reset();
    this.game.world.setActiveRegion(1);
    this.game.world.pickupSniper.visible = true;
    this.game.vm.setMode('climb');
    this.game.camera.fov = 74;
    this.game.camera.updateProjectionMatrix();
    audio.setWind(0.32, 420);
    audio.setSkiCarve(0, 0);

    this.game.setHUD({
      actBadge: 'ACT I',
      actName: '3D ICE WALL ASCENT',
      objective: 'Climb the sunlit 3D glacier wall to the snowy summit ridge',
      progressLabel: 'CLIMB HEIGHT',
      vitalLabel: 'ARMOR',
      panel: 'climb',
      controls: [
        ['LMB / RMB (or HOLD W)', 'Swing Left / Right Ice Axe'],
        ['A / D', 'Traverse Wall'],
        ['MOUSE', 'Look Around in 3D']
      ]
    });
    this.game.showCrosshair(true);
    this.game.showBanner('ACT I', '3D ICE WALL ASCENT', 'Alternate Left & Right Ice Axes (or hold W) to scale the glacier face.');
    this.game.showRadio('ARMY HQ // OVERWATCH', 'Base of the glacier wall. Drive your twin ice axes in—alternate Left & Right Click (or hold W) and use A/D to weave around granite crags.');
  }

  onMouseMove(dx, dy) {
    if (this.mantling) return;
    const sens = 0.0022;
    this.yaw = Math.max(-1.35, Math.min(1.35, this.yaw - dx * sens));
    this.pitch = Math.max(-0.95, Math.min(1.05, this.pitch - dy * sens));
  }

  onMouseDown(btn) {
    if (this.mantling) return;
    if (btn === 0) this._swingAxe('left');
    else if (btn === 2) this._swingAxe('right');
  }

  onKeyDown(code) {
    if (this.mantling) return;
    if (code === 'KeyQ') this._swingAxe('left');
    else if (code === 'KeyE') this._swingAxe('right');
    else if (code === 'Space') this._swingAxe(this.nextSide);
  }

  _wallSurfaceZ(x, y) {
    const ridge = Math.sin(x * 0.28) * 0.75 + Math.cos(y * 0.24 + x * 0.14) * 0.55;
    const overhang = y > 48 ? (y - 48) * 0.12 : 0;
    const sideCurve = -Math.pow(Math.abs(x) / 22, 2.2) * 4.5;
    return ridge + overhang + sideCurve;
  }

  _swingAxe(side) {
    if (this.swingCooldown > 0 || this.mantling) return;

    // Check if a dark granite rock boulder is blocking directly above our climber
    const hitRock = this.game.world.climbRocks.find(r =>
      Math.abs(r.x - this.x) < r.r + 0.45 &&
      r.y > this.y + 0.2 && r.y < this.y + 3.0
    );

    this.swingCooldown = 0.26;
    if (side === 'left') {
      this.leftSwing = 1.0;
      this.nextSide = 'right';
    } else {
      this.rightSwing = 1.0;
      this.nextSide = 'left';
    }

    const impactPos = new THREE.Vector3(
      this.x + (side === 'left' ? -0.35 : 0.35),
      this.y + 1.1,
      this._wallSurfaceZ(this.x, this.y + 1.1) + 0.35
    );

    if (hitRock) {
      audio.playIceAxeHit('rock');
      this.game.addShake(0.14);
      this.game.particles.burst(impactPos, 10, 'spark', 5.5, 1.3);
      this.game.showCallout('GRANITE ROCK — STRAFE A / D', '#ff7b86');
      return;
    }

    // Crisp glacial ice bite!
    audio.playIceAxeHit('ice');
    this.camPunch = 1.0;
    this.game.addShake(0.08);
    this.game.particles.burst(impactPos, 14, 'ice', 5.2, 1.25);

    // Bonus upward pull when alternating left <-> right cleanly!
    const climbStep = 2.65;
    this.targetY = Math.min(this.summitY, this.targetY + climbStep);
    this.game.addScore(20);

    // Alternate vertical axe resting heights so arms visibly climb hand-over-hand!
    if (side === 'left') {
      this.leftLift = 0.22;
      this.rightLift = -0.14;
    } else {
      this.rightLift = 0.22;
      this.leftLift = -0.14;
    }

    // Cresting the summit cornice!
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
    this.game.showCallout('SUMMIT RIDGE REACHED! +500', '#f5b942');
    this.game.showRadio('SNIPER // WHITE PEAK', 'Crested the glacier wall! Stepping onto the summit snow patch—M24 sniper rifle is straight ahead.');
  }

  _spawnIcicle() {
    const ix = Math.max(-13, Math.min(13, this.x + (Math.random() - 0.5) * 6.5));
    const iy = this.y + 22;
    const iz = this._wallSurfaceZ(ix, this.y) + 1.5;

    const icicleGeo = new THREE.ConeGeometry(0.28, 2.3, 6);
    icicleGeo.rotateX(Math.PI);
    const icicleMat = new THREE.MeshPhysicalMaterial({
      color: 0xcff4ff,
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 0.9,
      emissive: 0x1b526e
    });
    const mesh = new THREE.Mesh(icicleGeo, icicleMat);
    mesh.position.set(ix, iy, iz);
    this.game.scene.add(mesh);

    audio.playIcicleBreak();
    this.icicles.push({ mesh, x: ix, y: iy, z: iz, vy: -2.5 });
  }

  update(dt) {
    this.time += dt;
    if (this.swingCooldown > 0) this.swingCooldown = Math.max(0, this.swingCooldown - dt);
    if (this.camPunch > 0) this.camPunch = Math.max(0, this.camPunch - dt * 4.5);

    const cam = this.game.camera;
    const keys = this.game.keys;

    // Smooth cinematic first-person mantle over the snowy cornice onto the Summit Snow Patch!
    if (this.mantling) {
      this.mantleT += dt / 1.35;
      const t = Math.min(1, this.mantleT);
      const ease = t * t * (3 - 2 * t);
      const endPos = new THREE.Vector3(0, 57.95, -2.6);
      cam.position.lerpVectors(this.mantleStart, endPos, ease);
      cam.position.y += Math.sin(t * Math.PI) * 1.1; // Vault arc over snow cornice!

      // Smoothly level look forward toward the Sniper Rifle & Outpost K-7 valley
      this.yaw *= (1 - dt * 4.5);
      this.pitch += (-0.08 - this.pitch) * Math.min(1, dt * 4.5);
      cam.rotation.order = 'YXZ';
      cam.rotation.set(this.pitch, this.yaw, 0);

      // Lower ice axes away as we mantle
      this.game.vm.axesGroup.position.y = -ease * 0.65;

      if (t >= 1) {
        this.game.vm.axesGroup.position.y = 0;
        this.game.startAct(2, { seamless: true });
      }
      return;
    }

    // Smooth keyboard auto-climb if holding W / ArrowUp!
    if ((keys['KeyW'] || keys['ArrowUp']) && this.swingCooldown <= 0) {
      this._swingAxe(this.nextSide);
    }

    // Smooth lateral traversal across the 3D glacier wall (A / D or Left / Right)
    let strafe = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) strafe -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) strafe += 1;
    if (strafe !== 0) {
      this.x = Math.max(-14.5, Math.min(14.5, this.x + strafe * 6.8 * dt));
    }

    // Smoothly pull body upward toward anchored ice axe height
    this.y += (this.targetY - this.y) * (1 - Math.exp(-8.5 * dt));

    // Position 3D First-Person Camera hugging the sculpted 3D glacier face
    const surfZ = this._wallSurfaceZ(this.x, this.y);
    const heaveZ = Math.sin(this.camPunch * Math.PI) * -0.18;
    const heaveY = Math.sin(this.camPunch * Math.PI) * 0.12;
    cam.position.set(this.x, this.y + heaveY, surfZ + this.zBase + heaveZ);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(
      this.pitch + Math.sin(this.time * 1.8) * 0.006,
      this.yaw,
      -strafe * 0.045
    );

    // Animate 3D First-Person Twin Ice Axes!
    const vm = this.game.vm;
    const animAxe = (axeMesh, side, swingVal, liftVal) => {
      const s = side === 'left' ? -1 : 1;
      const swingArc = Math.sin(swingVal * Math.PI);
      const windup = swingVal > 0.55 ? (swingVal - 0.55) * 2.2 : 0;
      const targetX = s * 0.34;
      const targetY = -0.32 + liftVal + swingArc * 0.28;
      const targetZ = -0.52 - swingArc * 0.34 + windup * 0.16;

      axeMesh.position.x += (targetX - axeMesh.position.x) * Math.min(1, dt * 16);
      axeMesh.position.y += (targetY - axeMesh.position.y) * Math.min(1, dt * 16);
      axeMesh.position.z += (targetZ - axeMesh.position.z) * Math.min(1, dt * 16);
      axeMesh.rotation.x = 0.16 - windup * 0.65 + swingArc * 0.55;
      axeMesh.rotation.y = -s * 0.12;
      axeMesh.rotation.z = s * 0.12;
    };

    if (this.leftSwing > 0) this.leftSwing = Math.max(0, this.leftSwing - dt * 4.2);
    if (this.rightSwing > 0) this.rightSwing = Math.max(0, this.rightSwing - dt * 4.2);
    animAxe(vm.leftAxe, 'left', this.leftSwing, this.leftLift);
    animAxe(vm.rightAxe, 'right', this.rightSwing, this.rightLift);

    // Falling 3D Icicle hazards once above 10m
    if (this.y > 10 && this.y < this.summitY - 6) {
      this.icicleTimer -= dt;
      if (this.icicleTimer <= 0) {
        this.icicleTimer = 3.2 + Math.random() * 2.2;
        this._spawnIcicle();
      }
    }
    for (let i = this.icicles.length - 1; i >= 0; i--) {
      const ic = this.icicles[i];
      ic.vy -= 14 * dt;
      ic.y += ic.vy * dt;
      ic.mesh.position.y = ic.y;
      ic.mesh.rotation.y += dt * 4;

      // Hit check near climber head/shoulders
      if (Math.abs(ic.y - this.y) < 1.35 && Math.abs(ic.x - this.x) < 1.25) {
        this.game.scene.remove(ic.mesh);
        this.icicles.splice(i, 1);
        this.armor = Math.max(0, this.armor - 22);
        this.targetY = Math.max(4.5, this.targetY - 3.2);
        audio.playPlayerHit();
        this.game.addShake(0.35);
        this.game.flashDamage();
        this.game.particles.burst(new THREE.Vector3(this.x, this.y, surfZ + 1.5), 16, 'ice', 6);
        this.game.showCallout('HIT BY ICICLE! STRAFE A / D', '#ff5964');
        if (this.armor <= 0) {
          this.game.failMission('KNOCKED FROM THE GLACIER', 'Falling icicles forced you off the ice face. Strafe with A / D to dodge overhead ice.');
          return;
        }
        continue;
      }
      if (ic.y < this.y - 16) {
        this.game.scene.remove(ic.mesh);
        this.icicles.splice(i, 1);
      }
    }

    // Update HUD
    const pct = Math.max(0, Math.min(100, ((this.y - 4.5) / (this.summitY - 4.5)) * 100));
    const meters = Math.round(Math.max(0, this.y - 4.5));
    this.game.updateProgress(pct, `${meters}m / 51m`);
    this.game.updateHealth(this.armor);
    this.game.updateClimbUI(this.nextSide);
  }
}
