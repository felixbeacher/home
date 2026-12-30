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
    this.pos = new THREE.Vector3(0, this.game.world.getApproachHeight(0, this.startZ) + 1.82, this.startZ);
    this.vy = 0;
    this.grounded = true;
    this.yaw = 0;
    this.pitch = 0.05;
    this.time = 0;
    this.stepAccum = 0;
    this.bobPhase = 0;
    this.camRoll = 0;
    this.startedClimb = false;
    this.bridgeRadioPlayed = false;
    this.wallRadioPlayed = false;
  }

  enter() {
    this.reset();
    this.game.world.setActiveRegion(1);
    this.game.world.pickupSniper.visible = true;
    this.game.world.climbStartBeacon.visible = true;
    this.game.vm.setMode('none');
    this.game.camera.fov = 74;
    this.game.camera.updateProjectionMatrix();
    this.game.showCrosshair(true);
    this.game.setScopeOverlay(false);
    this.game.showInteractPrompt(false);
    this.game.setCommsStatus('online');
    this.game.setWhiteout(0);
    audio.setWind(0.28, 340);
    audio.setSkiCarve(0, 0);
    audio.setAvalancheRoar(0);

    this.game.setHUD({
      actBadge: 'ACT I',
      actName: 'ALPINE APPROACH',
      objective: 'Follow Overwatch guidance across the South Pass & crevasse bridge to the North Glacier Wall',
      progressLabel: 'TO GLACIER WALL',
      vitalLabel: 'HEALTH',
      panel: 'climb',
      controls: [
        ['WASD', 'Trek Snow'],
        ['SHIFT', 'Sprint'],
        ['SPACE', 'Jump'],
        ['MOUSE', 'Look Around'],
        ['E (at flare)', 'Begin Ascent']
      ]
    });
    this.game.updateClimbTip('Comms active — follow the expedition markers to the green flare at the glacier face');
    this.game.updateHealth(100);
    this.game.showBanner('ACT I', 'ALPINE APPROACH', 'Cross the wind-swept snow pass and glacial crevasse bridge to reach White Peak Wall.');
    this.game.showRadio('OVERWATCH-ACTUAL', 'Alpha-1, you are boots on ground at South Pass. Follow the expedition stakes north across the rope bridge to the North Face glacier wall. We have eyes on Outpost K-7 beyond the ridge—stay on comms.');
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
      this.vy = 6.6;
      audio.playSnowStep(true);
    } else if (code === 'KeyE' && this._nearAnchor()) {
      this._beginClimb();
    }
  }

  _nearAnchor() {
    return this.pos.z < 12.2 && Math.abs(this.pos.x) < 6.0;
  }

  _beginClimb() {
    if (this.startedClimb) return;
    this.startedClimb = true;
    audio.playPickup();
    this.game.addScore(250);
    this.game.showInteractPrompt(false);
    this.game.showCallout('GLACIER BASE REACHED +250', '#9ee6ff');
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
    const spd = sprinting ? 9.6 : 6.0;
    const onBridge = this.game.world.isOnApproachBridge(this.pos.x, this.pos.z);

    if (moving) {
      const len = Math.hypot(fwd, right);
      fwd /= len; right /= len;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const nextX = this.pos.x + (-sinY * fwd + cosY * right) * spd * dt;
      const nextZ = Math.max(4.8, Math.min(142, this.pos.z + (-cosY * fwd - sinY * right) * spd * dt));

      const cx = this.game.world.getApproachCenterX(nextZ);
      const maxLateral = (nextZ > 54.5 && nextZ < 81.5) ? 1.85 : 14.5;
      this.pos.x = Math.max(cx - maxLateral, Math.min(cx + maxLateral, nextX));
      this.pos.z = nextZ;

      this.bobPhase += dt * (sprinting ? 11.4 : 7.8);
      this.stepAccum += dt * spd;
      if (this.grounded && this.stepAccum > (sprinting ? 2.45 : 2.1)) {
        this.stepAccum = 0;
        if (onBridge) {
          audio.playWoodStep();
        } else {
          audio.playSnowStep(sprinting);
          this.game.particles.burst(new THREE.Vector3(this.pos.x, this.pos.y - 1.72, this.pos.z), 3, 'snow', 2.0, 0.7, -11);
        }
      }
    }

    // Team radio contextual callouts along approach!
    if (!this.bridgeRadioPlayed && this.pos.z < 84) {
      this.bridgeRadioPlayed = true;
      this.game.showRadio('OVERWATCH-ACTUAL', 'Watch your footing across the suspension bridge—deep glacial crevasse directly beneath those planks. Keep moving toward the ice wall.');
    }
    if (!this.wallRadioPlayed && this.pos.z < 34) {
      this.wallRadioPlayed = true;
      this.game.showRadio('OVERWATCH-ACTUAL', 'We are picking up heavy signal interference from Outpost K-7 on the far side of the peak. Reach the green flare and draw your climbing tools.');
    }

    const groundY = this.game.world.getApproachHeight(this.pos.x, this.pos.z) + 1.82;
    if (this.grounded) {
      this.pos.y += (groundY - this.pos.y) * Math.min(1, dt * 16);
    } else {
      this.vy -= 18 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= groundY) {
        this.pos.y = groundY;
        this.vy = 0;
        this.grounded = true;
        audio.playSnowStep(true);
      }
    }

    // Natural weighted figure-8 gait bob + subtle bridge sway + strafe roll
    const bobAmp = sprinting ? 0.088 : 0.056;
    const bobY = (moving && this.grounded) ? Math.sin(this.bobPhase) * bobAmp : Math.sin(this.time * 1.45) * 0.011;
    const bobX = (moving && this.grounded) ? Math.cos(this.bobPhase * 0.5) * 0.036 : 0;
    const targetRoll = (moving ? -right * 0.018 + Math.cos(this.bobPhase * 0.5) * 0.008 : 0) + (onBridge ? Math.sin(this.time * 2.2) * 0.014 : 0);
    this.camRoll += (targetRoll - this.camRoll) * Math.min(1, dt * 10);

    const cam = this.game.camera;
    cam.position.set(this.pos.x + bobX, this.pos.y + bobY, this.pos.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch, this.yaw, this.camRoll);

    const near = this._nearAnchor();
    this.game.showInteractPrompt(near, 'DRAW ICE TOOLS & START CLIMB (E or CLICK)');
    if (this.pos.z < 7.2 && Math.abs(this.pos.x) < 4.5) {
      this._beginClimb();
      return;
    }

    const remain = Math.max(0, Math.round(this.pos.z - this.goalZ));
    const pct = Math.max(0, Math.min(100, ((this.startZ - this.pos.z) / (this.startZ - this.goalZ)) * 100));
    this.game.updateProgress(pct, `${remain}m TO WALL`);
  }
}
