import * as THREE from '../vendor/three.module.min.js';
import { audio } from './audio.js';

export class Act1Approach3D {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.startZ = 136;
    this.goalZ = 7.2;
    this.pos = new THREE.Vector3(0, this.game.world.getApproachHeight(0, this.startZ) + 1.85, this.startZ);
    this.vy = 0;
    this.grounded = true;
    this.yaw = 0;
    this.pitch = 0.04; // Looking right up toward the massive 85m glacier wall & snow peaks!
    this.time = 0;
    this.stepAccum = 0;
    this.bobPhase = 0;
    this.startedClimb = false;
  }

  enter() {
    this.reset();
    this.game.world.setActiveRegion(1);
    this.game.world.pickupSniper.visible = true;
    this.game.world.climbStartBeacon.visible = true;
    this.game.vm.setMode('none'); // Trekking hands-free across mountain ridge (ice axes drawn at glacier base!)
    this.game.camera.fov = 74;
    this.game.camera.updateProjectionMatrix();
    this.game.showCrosshair(true);
    this.game.setScopeOverlay(false);
    this.game.showInteractPrompt(false);
    audio.setWind(0.28, 360);
    audio.setSkiCarve(0, 0);

    this.game.setHUD({
      actBadge: 'ACT I',
      actName: 'ALPINE APPROACH',
      objective: 'Trek across the snowy mountain ridge & crevasse bridge to the base of the Glacier Wall',
      progressLabel: 'TO GLACIER WALL',
      vitalLabel: 'ARMOR',
      panel: 'climb',
      controls: [
        ['WASD', 'Walk in Snow'],
        ['SHIFT', 'Sprint'],
        ['SPACE', 'Jump'],
        ['MOUSE', 'Look Around in 3D'],
        ['E (at flare)', 'Begin Ice Climb']
      ]
    });
    this.game.updateClimbTip('Follow the golden Army flags across the crevasse bridge to the green flare');
    this.game.updateHealth(100);
    this.game.showBanner('ACT I', 'ALPINE APPROACH', 'Trek across the snow-swept mountain pass to reach the base of the 85m Glacier Wall.');
    this.game.showRadio('ARMY HQ // OVERWATCH', 'Insertion complete at the South Pass. Follow the yellow recon markers across the glacial crevasse bridge to the base of White Peak Wall.');
  }

  onMouseMove(dx, dy) {
    const sens = 0.0022;
    this.yaw -= dx * sens;
    this.pitch = Math.max(-1.05, Math.min(1.1, this.pitch - dy * sens));
  }

  onMouseDown(btn) {
    if (btn === 0 && this._nearAnchor()) {
      this._beginClimb();
    }
  }

  onKeyDown(code) {
    if (code === 'Space' && this.grounded) {
      this.grounded = false;
      this.vy = 6.8;
      audio.playSnowStep();
    } else if (code === 'KeyE' && this._nearAnchor()) {
      this._beginClimb();
    }
  }

  _nearAnchor() {
    return this.pos.z < 12.5 && Math.abs(this.pos.x) < 6.5;
  }

  _beginClimb() {
    if (this.startedClimb) return;
    this.startedClimb = true;
    audio.playPickup();
    this.game.addScore(250);
    this.game.showInteractPrompt(false);
    this.game.showCallout('GLACIER BASE REACHED! +250', '#6ce3ff');
    this.game.startAct(2, { seamless: true });
  }

  update(dt) {
    this.time += dt;
    this.game.world.updateAmbient(dt, this.time, false);

    const keys = this.game.keys;
    let fwd = 0, right = 0;
    if (keys['KeyW'] || keys['ArrowUp']) fwd += 1;
    if (keys['KeyS'] || keys['ArrowDown']) fwd -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) right += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) right -= 1;

    const moving = fwd !== 0 || right !== 0;
    const sprinting = moving && (keys['ShiftLeft'] || keys['ShiftRight']);
    const spd = sprinting ? 10.2 : 6.4;

    if (moving) {
      const len = Math.hypot(fwd, right);
      fwd /= len; right /= len;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const nextX = this.pos.x + (-sinY * fwd + cosY * right) * spd * dt;
      const nextZ = Math.max(4.8, Math.min(142, this.pos.z + (-cosY * fwd - sinY * right) * spd * dt));

      // Keep safely on the mountain ridge / bridge rails (don't fall into crevasse unless walking wildly off!)
      const cx = this.game.world.getApproachCenterX(nextZ);
      const maxLateral = (nextZ > 54.5 && nextZ < 81.5) ? 1.85 : 14.5;
      this.pos.x = Math.max(cx - maxLateral, Math.min(cx + maxLateral, nextX));
      this.pos.z = nextZ;

      this.bobPhase += dt * (sprinting ? 12.5 : 8.5);
      this.stepAccum += dt * spd;
      if (this.grounded && this.stepAccum > 2.35) {
        this.stepAccum = 0;
        if (this.game.world.isOnApproachBridge(this.pos.x, this.pos.z)) {
          audio.playWoodStep();
        } else {
          audio.playSnowStep();
          this.game.particles.burst(new THREE.Vector3(this.pos.x, this.pos.y - 1.75, this.pos.z), 3, 'snow', 2.2, 0.7, -10);
        }
      }
    }

    // Terrain follow + jump gravity
    const groundY = this.game.world.getApproachHeight(this.pos.x, this.pos.z) + 1.85;
    if (this.grounded) {
      this.pos.y += (groundY - this.pos.y) * Math.min(1, dt * 16);
    } else {
      this.vy -= 18 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= groundY) {
        this.pos.y = groundY;
        this.vy = 0;
        this.grounded = true;
        audio.playSnowStep();
      }
    }

    // First-person camera with natural alpine snow trekking bob
    const bobY = (moving && this.grounded) ? Math.sin(this.bobPhase) * 0.075 : Math.sin(this.time * 1.5) * 0.012;
    const bobX = (moving && this.grounded) ? Math.cos(this.bobPhase * 0.5) * 0.035 : 0;
    const cam = this.game.camera;
    cam.position.set(this.pos.x + bobX, this.pos.y + bobY, this.pos.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch, this.yaw, 0);

    // Trigger climb smoothly at the green flare anchor!
    const near = this._nearAnchor();
    this.game.showInteractPrompt(near, 'DRAW ICE AXES & CLIMB GLACIER WALL (E or CLICK)');
    if (this.pos.z < 7.2 && Math.abs(this.pos.x) < 4.5) {
      this._beginClimb();
      return;
    }

    const remain = Math.max(0, Math.round(this.pos.z - this.goalZ));
    const pct = Math.max(0, Math.min(100, ((this.startZ - this.pos.z) / (this.startZ - this.goalZ)) * 100));
    this.game.updateProgress(pct, `${remain}m TO WALL`);
  }
}
