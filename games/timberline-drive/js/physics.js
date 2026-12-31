// Timberline Drive - 3D Vehicle Physics, 4-Wheel Suspension, Drift, Airtime & World Interactions
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const M = T.Math;

  class CarPhysics {
    constructor(world, renderer) {
      this.world = world;
      this.renderer = renderer;

      this.state = {
        pos: [0, 0.85, -4],
        vel: [0, 0, 0],
        yaw: 0,
        yawRate: 0,
        left: [1, 0, 0],
        up: [0, 1, 0],
        forward: [0, 0, 1],
        steerAngle: 0,
        wheelSpin: 0,
        wheelCompress: [0, 0, 0, 0],
        suspOffset: 0,
        suspVel: 0,
        bodyPitch: 0,
        bodyRoll: 0,
        grounded: true,
        surface: 'road',
        speed: 0,
        speedKmh: 0,
        rpmNorm: 0.12,
        nitro: 100,
        boosting: false,
        drifting: false,
        driftScore: 0,
        driftTimer: 0,
        airTime: 0,
        waterToastCooldown: 0,
        cameraShake: 0,
        prevRearWheelPos: [null, null]
      };

      this.events = []; // Stunt / score notifications popped by main loop
    }

    resetToClearing() {
      const y = this.world.getGroundHeight(0, -4);
      const s = this.state;
      s.pos = [0, y, -4];
      s.vel = [0, 0, 0];
      s.yaw = 0;
      s.yawRate = 0;
      s.left = [1, 0, 0];
      s.up = [0, 1, 0];
      s.forward = [0, 0, 1];
      s.steerAngle = 0;
      s.suspOffset = 0;
      s.suspVel = 0;
      s.bodyPitch = 0;
      s.bodyRoll = 0;
      s.grounded = true;
      s.speed = 0;
      s.speedKmh = 0;
      s.airTime = 0;
      s.driftScore = 0;
      s.driftTimer = 0;
      s.prevRearWheelPos = [null, null];
    }

    resetToNearestRoad(activeTrack) {
      const s = this.state;
      let rx, rz, dirX, dirZ;
      if (activeTrack) {
        const proj = this.world.projectOnTrack(activeTrack, s.pos[0], s.pos[2]);
        rx = proj.cx; rz = proj.cz; dirX = proj.dirX; dirZ = proj.dirZ;
      } else {
        const road = this.world.queryRoad(s.pos[0], s.pos[2]);
        rx = road.cx; rz = road.cz; dirX = road.dirX; dirZ = road.dirZ;
      }
      const ry = this.world.getGroundHeight(rx, rz);
      s.pos = [rx, ry + 0.35, rz];
      s.vel = [0, 0, 0];
      s.yaw = Math.atan2(dirX, dirZ);
      s.yawRate = 0;
      s.up = [0, 1, 0];
      s.forward = [Math.sin(s.yaw), 0, Math.cos(s.yaw)];
      s.left = M.v3Cross(s.up, s.forward);
      s.suspOffset = 0;
      s.suspVel = 0;
      s.airTime = 0;
      s.prevRearWheelPos = [null, null];
    }

    _pushEvent(label, points, color) {
      this.events.push({ label, points, color: color || '#fbbf24' });
    }

    consumeEvents() {
      if (this.events.length === 0) return [];
      const out = this.events.slice();
      this.events.length = 0;
      return out;
    }

    step(dt, input, stats, cfg, time, launchHold) {
      const s = this.state;
      dt = Math.min(dt, 0.045);

      const throttle = (input.up ? 1 : 0) - (input.down ? 1 : 0);
      const rawSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      // Progressive analog-feel steering smoothing (eliminates jerky keyboard snap!)
      if (s.steerSmooth === undefined) s.steerSmooth = 0;
      const steerLambda = rawSteer !== 0 ? 11.5 : 14.5;
      s.steerSmooth = M.damp(s.steerSmooth, rawSteer, steerLambda, dt);
      const steerInput = s.steerSmooth;

      // Starting-grid launch control during 3-2-1 countdown: let engine rev & squat without rolling early!
      if (launchHold) {
        s.vel[0] = 0; s.vel[1] = 0; s.vel[2] = 0;
        s.speed = 0; s.speedKmh = 0;
        s.steerAngle = M.damp(s.steerAngle, steerInput * 0.42, 10, dt);
        const revTarget = throttle > 0 ? (0.78 + 0.14 * Math.sin(time * 28)) : 0.16;
        s.rpmNorm = M.damp(s.rpmNorm, revTarget, 10, dt);
        s.bodyPitch = M.damp(s.bodyPitch, throttle > 0 ? -0.028 : 0, 10, dt);
        s.boosting = false;
        return;
      }

      const handbrake = !!input.handbrake;
      const wantBoost = !!input.boost && s.nitro > 2 && throttle >= 0;

      s.cameraShake = Math.max(0, s.cameraShake - dt * 2.6);
      s.waterToastCooldown = Math.max(0, s.waterToastCooldown - dt);

      // Compute horizontal heading basis
      const hFwd = [Math.sin(s.yaw), 0, Math.cos(s.yaw)];
      const hLeft = [Math.cos(s.yaw), 0, -Math.sin(s.yaw)];

      // Sample ground at bike center & front/rear + lateral footprint (safe non-zero half-width for 2-wheel bike!)
      const centerInfo = this.world.getSurfaceInfo(s.pos[0], s.pos[2]);
      const groundH = centerInfo.height;
      const wb = Math.max(0.65, stats.wheelbaseHalf);
      const tr = Math.max(0.45, stats.trackHalf);

      const corners = [
        [s.pos[0] + hLeft[0] * tr + hFwd[0] * wb, s.pos[2] + hLeft[2] * tr + hFwd[2] * wb], // FL
        [s.pos[0] - hLeft[0] * tr + hFwd[0] * wb, s.pos[2] - hLeft[2] * tr + hFwd[2] * wb], // FR
        [s.pos[0] + hLeft[0] * tr - hFwd[0] * wb, s.pos[2] + hLeft[2] * tr - hFwd[2] * wb], // RL
        [s.pos[0] - hLeft[0] * tr - hFwd[0] * wb, s.pos[2] - hLeft[2] * tr - hFwd[2] * wb]  // RR
      ];
      const cH = [
        this.world.getGroundHeight(corners[0][0], corners[0][1]),
        this.world.getGroundHeight(corners[1][0], corners[1][1]),
        this.world.getGroundHeight(corners[2][0], corners[2][1]),
        this.world.getGroundHeight(corners[3][0], corners[3][1])
      ];
      const avgGroundH = (cH[0] + cH[1] + cH[2] + cH[3] + groundH * 2) / 6;

      // Ground contact check
      const wasGrounded = s.grounded;
      const prevVy = s.vel[1];

      // Determine surface normal from 4 wheel heights
      const frontAvg = (cH[0] + cH[1]) * 0.5;
      const rearAvg = (cH[2] + cH[3]) * 0.5;
      const leftAvg = (cH[0] + cH[2]) * 0.5;
      const rightAvg = (cH[1] + cH[3]) * 0.5;

      const pitchSlope = (frontAvg - rearAvg) / (wb * 2);
      const rollSlope = (leftAvg - rightAvg) / (tr * 2);
      const terrainUp = M.v3Norm([
        -hFwd[0] * pitchSlope - hLeft[0] * rollSlope,
        1.0,
        -hFwd[2] * pitchSlope - hLeft[2] * rollSlope
      ]);

      // Decompose current velocity into local forward/lateral
      let vFwd = s.vel[0] * hFwd[0] + s.vel[2] * hFwd[2];
      let vLat = s.vel[0] * hLeft[0] + s.vel[2] * hLeft[2];
      const speedAbs = Math.abs(vFwd);

      // Speed-sensitive front wheel steering angle
      const maxSteer = M.lerp(0.56, 0.25, M.clamp(speedAbs / 55, 0, 1));
      const targetSteer = steerInput * maxSteer;
      s.steerAngle = M.damp(s.steerAngle, targetSteer, 12, dt);

      // Nitro state & regeneration
      s.boosting = wantBoost && (s.grounded || s.airTime < 0.35);
      if (s.boosting) {
        s.nitro = Math.max(0, s.nitro - dt * 28);
      } else {
        const regen = 5.5 + (s.drifting ? 14 : 0) + (s.airTime > 0.2 ? 12 : 0);
        s.nitro = Math.min(100, s.nitro + dt * regen);
      }

      if (s.grounded) {
        s.surface = centerInfo.surface;

        // Surface traction & rolling resistance (rewarding off-road vehicles off the tarmac!)
        let surfGrip = stats.roadGrip;
        let surfDrag = 0.012;
        if (s.surface === 'dirt') {
          surfGrip = M.lerp(stats.roadGrip, stats.offroadGrip, 0.65) * 0.90;
          surfDrag = 0.016;
        } else if (s.surface === 'grass') {
          surfGrip = stats.offroadGrip * 0.84;
          surfDrag = M.lerp(0.036, 0.015, M.clamp(stats.offroadGrip, 0, 1));
        } else if (s.surface === 'water') {
          surfGrip = stats.offroadGrip * 0.68;
          surfDrag = M.lerp(0.085, 0.028, M.clamp(stats.clearance, 0, 1));
          if (speedAbs > 10 && s.waterToastCooldown <= 0) {
            this._pushEvent('CREEK SPLASH', 150, '#38bdf8');
            s.waterToastCooldown = 5.5;
          }
        }

        // Engine acceleration & braking
        const boostMult = s.boosting ? 1.52 : 1.0;
        const maxSpd = stats.topSpeed * (s.boosting ? 1.26 : 1.0) * (s.surface === 'water' ? 0.72 : 1.0);
        const accelPower = stats.accel * boostMult;

        if (throttle > 0) {
          if (vFwd < -1.0) {
            vFwd += accelPower * 2.2 * dt; // braking from reverse
          } else {
            const topRatio = M.clamp(vFwd / maxSpd, 0, 1);
            const curve = 1.0 - topRatio * topRatio * 0.82;
            vFwd += throttle * accelPower * curve * dt;
          }
        } else if (throttle < 0) {
          if (vFwd > 1.2) {
            vFwd -= accelPower * 2.0 * dt; // firm braking
          } else {
            // Reverse
            const revMax = maxSpd * 0.36;
            if (vFwd > -revMax) {
              vFwd += throttle * accelPower * 0.65 * dt;
            }
          }
        } else {
          // Gentle coasting engine brake
          vFwd *= Math.max(0, 1 - dt * 0.75);
        }

        // Slope gravity component along car heading
        const slopePush = -pitchSlope * 18.5;
        vFwd += slopePush * dt;

        // Aerodynamic & surface rolling drag
        vFwd -= vFwd * Math.abs(vFwd) * 0.00038 * dt;
        vFwd *= Math.max(0, 1 - surfDrag * dt * 10);

        if (handbrake) {
          vFwd *= Math.max(0, 1 - dt * 1.45);
        }

        // Nimble dirt bike yaw steering & cornering
        const turnDir = vFwd >= -0.4 ? 1 : -1;
        const speedTurnFactor = M.smoothstep(0.3, 4.2, speedAbs);
        const driftTurnBoost = handbrake ? 1.42 : (1.0 + stats.driftBias * 0.18);
        const targetYawRate = steerInput * turnDir * speedTurnFactor * (2.82 - M.clamp(speedAbs / 88, 0, 0.92)) * driftTurnBoost;
        s.yawRate = M.damp(s.yawRate, targetYawRate, handbrake ? 7.8 : 11.2, dt);
        s.yaw = M.angleWrap(s.yaw + s.yawRate * dt);

        // Recompute heading basis after yaw update
        const nFwd = [Math.sin(s.yaw), 0, Math.cos(s.yaw)];
        const nLeft = [Math.cos(s.yaw), 0, -Math.sin(s.yaw)];

        // Transfer velocity into new heading frame -> creates natural slip angle!
        const newVFwd = s.vel[0] * nFwd[0] + s.vel[2] * nFwd[2];
        const newVLat = s.vel[0] * nLeft[0] + s.vel[2] * nLeft[2];
        // Blend forward speed with newly accelerated vFwd
        const finalFwd = vFwd + (newVFwd - (s.vel[0] * hFwd[0] + s.vel[2] * hFwd[2])) * 0.15;

        // Lateral traction kills sideways slip (reduced during handbrake or high driftBias for buttery forest drifts!)
        const gripDamp = handbrake
          ? M.lerp(2.4, 1.35, stats.driftBias)
          : M.lerp(9.8, 4.6, stats.driftBias) * surfGrip;
        const finalLat = newVLat * Math.exp(-gripDamp * dt);

        s.vel[0] = nFwd[0] * finalFwd + nLeft[0] * finalLat;
        s.vel[2] = nFwd[2] * finalFwd + nLeft[2] * finalLat;

        // Follow terrain slope vertically; launch airborne if cresting a ramp or steep ridge fast!
        const expectedVertVel = pitchSlope * finalFwd * (s.surface === 'ramp' ? 1.18 * stats.jumpBoost : 1.0);
        if (s.surface === 'ramp' && finalFwd > 14) {
          s.vel[1] = Math.max(s.vel[1], expectedVertVel);
        } else {
          s.vel[1] = expectedVertVel;
        }

        // Smoothly align bike up-vector to terrain normal (plush motocross fork/shock damping!)
        s.up = M.v3Norm([
          M.damp(s.up[0], terrainUp[0], 8.2, dt),
          M.damp(s.up[1], terrainUp[1], 8.2, dt),
          M.damp(s.up[2], terrainUp[2], 8.2, dt)
        ]);

        // Drift detection & live scoring!
        const slipRatio = Math.abs(finalLat) / (Math.abs(finalFwd) + 4.0);
        s.drifting = (slipRatio > 0.24 && speedAbs > 8.5) || (handbrake && speedAbs > 9 && Math.abs(steerInput) > 0.2);
        if (s.drifting) {
          s.driftTimer += dt;
          s.driftScore += Math.abs(finalLat) * speedAbs * dt * 1.65;
        } else if (s.driftTimer > 0) {
          if (s.driftTimer > 0.55 && s.driftScore >= 60) {
            this._pushEvent('FOREST DRIFT', Math.round(s.driftScore), '#f59f00');
          }
          s.driftTimer = 0;
          s.driftScore = 0;
        }

        // Authentic Dirt Bike Lean INTO turns (up to ~33 deg bank!) + Wheelie Pitch under Nitro/Hard Throttle!
        const targetLean = M.clamp(s.yawRate * speedAbs * 0.0175, -0.58, 0.58);
        const wheelieBoost = (throttle > 0 && s.boosting && speedAbs > 6) ? -0.18 : (throttle > 0 && speedAbs < 32 ? -0.075 : 0);
        const brakeDive = throttle < 0 && vFwd > 2 ? 0.085 : 0;
        const targetPitch = M.clamp(wheelieBoost + brakeDive, -0.22, 0.12);
        s.bodyRoll = M.damp(s.bodyRoll, targetLean, 7.8, dt);
        s.bodyPitch = M.damp(s.bodyPitch, targetPitch, 7.2, dt);

      } else {
        // AIRBORNE 3D PARABOLIC FLIGHT!
        s.surface = 'air';
        s.drifting = false;
        s.airTime += dt;
        s.vel[1] -= 23.5 * dt; // Crisp punchy arcade gravity

        // Slight playful air yaw & pitch control
        s.yaw = M.angleWrap(s.yaw + steerInput * 0.65 * dt);
        s.up = M.v3Norm([
          M.damp(s.up[0], 0, 2.2, dt),
          M.damp(s.up[1], 1, 2.2, dt),
          M.damp(s.up[2], 0, 2.2, dt)
        ]);
        s.bodyPitch = M.damp(s.bodyPitch, M.clamp(-s.vel[1] * 0.015, -0.25, 0.25), 5, dt);
        s.bodyRoll = M.damp(s.bodyRoll, 0, 4, dt);
      }

      // Integrate 3D position
      s.pos[0] += s.vel[0] * dt;
      s.pos[1] += s.vel[1] * dt;
      s.pos[2] += s.vel[2] * dt;

      // Re-sample ground height at new position to detect takeoff / landing
      const newSurf = this.world.getSurfaceInfo(s.pos[0], s.pos[2]);
      const newGroundY = newSurf.height;

      if (s.pos[1] <= newGroundY + 0.08) {
        // Grounded or just landed!
        if (!wasGrounded && s.airTime > 0.28) {
          const impact = M.clamp(Math.abs(prevVy) / 14, 0.2, 1.5);
          s.suspVel -= impact * (2.4 + stats.suspensionTravel * 1.8);
          s.cameraShake = Math.min(0.65, impact * 0.35);
          T.Audio.playThump(impact);
          if (s.airTime > 0.72) {
            const pts = Math.round(s.airTime * 340);
            this._pushEvent('BIG AIR ' + s.airTime.toFixed(1) + 's', pts, '#34d399');
            s.nitro = Math.min(100, s.nitro + 22);
          }
          // Burst of landing dust!
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * M.TWO_PI;
            this.renderer.spawnParticle(
              s.pos[0] + Math.cos(a) * 1.4, newGroundY + 0.2, s.pos[2] + Math.sin(a) * 1.4,
              Math.cos(a) * (3 + impact * 3), 1.5 + Math.random() * 2, Math.sin(a) * (3 + impact * 3),
              0.38, 0.9, 0.55, 2.2, [0.62, 0.52, 0.38], 0
            );
          }
        }
        // Smooth vertical ground tracking avoids micro-snap jitter on slopes & rolling dirt swells!
        if (wasGrounded && Math.abs(s.pos[1] - newGroundY) < 0.36) {
          s.pos[1] = M.damp(s.pos[1], newGroundY, 26, dt);
        } else {
          s.pos[1] = newGroundY;
        }
        if (s.vel[1] < 0) s.vel[1] = 0;
        s.grounded = true;
        s.airTime = 0;
      } else if (s.pos[1] > newGroundY + 0.42 || (s.vel[1] > 3.2 && s.pos[1] > newGroundY + 0.14)) {
        s.grounded = false;
      } else if (wasGrounded && s.vel[1] <= 3.0) {
        // Stay glued cleanly over gentle hill crests
        s.pos[1] = M.damp(s.pos[1], newGroundY, 22, dt);
        s.grounded = true;
      }

      // Spring-damper chassis suspension bounce!
      const springForce = -stats.suspStiffness * s.suspOffset - stats.suspDamping * s.suspVel;
      s.suspVel += springForce * dt;
      s.suspOffset = M.clamp(s.suspOffset + s.suspVel * dt, -stats.suspensionTravel * 0.65, stats.suspensionTravel * 0.55);

      // Update per-wheel visual bump articulation
      for (let i = 0; i < 4; i++) {
        const targetComp = s.grounded ? M.clamp((cH[i] - avgGroundH) * 0.65, -0.26, 0.26) : -0.18;
        s.wheelCompress[i] = M.damp(s.wheelCompress[i], targetComp, 15, dt);
      }

      // Rebuild clean orthonormal 3D car basis (left, up, forward)
      const fYaw = [Math.sin(s.yaw), 0, Math.cos(s.yaw)];
      s.left = M.v3Norm(M.v3Cross(s.up, fYaw));
      s.forward = M.v3Cross(s.left, s.up);

      // Speed, RPM & wheel rotation
      const signedFwd = s.vel[0] * s.forward[0] + s.vel[2] * s.forward[2];
      s.speed = Math.hypot(s.vel[0], s.vel[2]);
      s.speedKmh = Math.round(s.speed * 3.6);
      s.wheelSpin += (signedFwd / Math.max(0.25, stats.wheelRadius)) * dt;
      const targetRpm = M.clamp(0.12 + (s.speed / stats.topSpeed) * 0.88 + (s.boosting ? 0.18 : 0) + (Math.abs(throttle) * 0.12), 0.1, 1.15);
      s.rpmNorm = M.damp(s.rpmNorm, targetRpm, 7, dt);

      // World Interactions: Fallen Logs, Smashable Crates, Trees & Mountain Perimeter
      this._handleLogInteractions(stats, time);
      this._handleCrateInteractions(dt);
      this._handleTreeAndBoulderCollisions(stats);
      this._handleWorldBounds();

      // Emit Tires Dust / Water Splash / Nitro Exhaust Flames / Skidmarks
      this._emitVehicleEffects(dt, stats, cfg, signedFwd);
    }

    _handleLogInteractions(stats, time) {
      const s = this.state;
      const logs = this.world.logs;
      for (let i = 0; i < logs.length; i++) {
        const lg = logs[i];
        const dx = s.pos[0] - lg.x;
        const dz = s.pos[2] - lg.z;
        if (dx * dx + dz * dz > (lg.len * 0.6 + 2.5) * (lg.len * 0.6 + 2.5)) continue;

        const c = Math.cos(-lg.yaw), sn = Math.sin(-lg.yaw);
        const lx = dx * c + dz * sn;
        const lz = -dx * sn + dz * c;
        const halfLen = lg.len * 0.5 + 0.9;
        const hitRad = lg.r + 1.05;

        if (Math.abs(lz) < halfLen && Math.abs(lx) < hitRad && Math.abs(s.pos[1] - lg.y) < 1.8) {
          if (stats.canCrushLogs) {
            // Monster Truck / High-clearance builds roll right over with awesome suspension bounce!
            const bumpH = Math.cos((lx / hitRad) * M.PI * 0.5) * lg.r * 0.95;
            s.pos[1] = Math.max(s.pos[1], lg.y + bumpH * 0.55);
            if (time - lg.lastCrushedAt > 2.4 && s.speed > 4.5) {
              lg.lastCrushedAt = time;
              s.suspVel += 2.6;
              s.cameraShake = 0.25;
              s.nitro = Math.min(100, s.nitro + 14);
              T.Audio.playLogCrush();
              this._pushEvent('ENDURO LOG HOP', 250, '#fb923c');
              for (let k = 0; k < 8; k++) {
                this.renderer.spawnParticle(
                  s.pos[0] + (Math.random() - 0.5) * 2.0, s.pos[1] + 0.3, s.pos[2] + (Math.random() - 0.5) * 2.0,
                  (Math.random() - 0.5) * 6, 2.5 + Math.random() * 3, (Math.random() - 0.5) * 6,
                  0.24, 0.1, 0.55, 8.5, [0.46, 0.31, 0.18], 0
                );
              }
            }
          } else {
            // Lower cars bounce/deflect off heavy fallen logs!
            const sign = lx >= 0 ? 1 : -1;
            const push = hitRad - Math.abs(lx);
            const nx = Math.cos(lg.yaw) * sign;
            const nz = -Math.sin(lg.yaw) * sign;
            s.pos[0] += nx * push * 0.85;
            s.pos[2] += nz * push * 0.85;
            const vn = s.vel[0] * nx + s.vel[2] * nz;
            if (vn < 0) {
              s.vel[0] -= nx * vn * 1.45;
              s.vel[2] -= nz * vn * 1.45;
              s.vel[1] += Math.min(3.5, Math.abs(vn) * 0.25);
              s.cameraShake = Math.min(0.45, Math.abs(vn) * 0.03);
              T.Audio.playThump(Math.min(1, Math.abs(vn) / 14));
            }
          }
        }
      }
    }

    _handleCrateInteractions(dt) {
      const s = this.state;
      const crates = this.world.crates;
      for (let i = 0; i < crates.length; i++) {
        const cr = crates[i];
        if (cr.smashed) {
          // Simulate tumbling smashed crate
          cr.vy -= 20 * dt;
          cr.x += cr.vx * dt;
          cr.y += cr.vy * dt;
          cr.z += cr.vz * dt;
          cr.rx += cr.vrx * dt;
          cr.ry += cr.vry * dt;
          cr.rz += cr.vrz * dt;
          const gh = this.world.getGroundHeight(cr.x, cr.z) + 0.62;
          if (cr.y < gh) {
            cr.y = gh;
            cr.vy = Math.abs(cr.vy) * 0.35;
            cr.vx *= 0.78;
            cr.vz *= 0.78;
            cr.vrx *= 0.82;
            cr.vrz *= 0.82;
          }
          cr.respawnTimer -= dt;
          if (cr.respawnTimer <= 0 && Math.hypot(s.pos[0] - cr.homeX, s.pos[2] - cr.homeZ) > 22) {
            cr.smashed = false;
            cr.x = cr.homeX; cr.y = cr.homeY; cr.z = cr.homeZ;
            cr.vx = 0; cr.vy = 0; cr.vz = 0;
            cr.rx = 0; cr.rz = 0;
          }
          continue;
        }

        const dx = cr.x - s.pos[0];
        const dz = cr.z - s.pos[2];
        const distSq = dx * dx + dz * dz;
        if (distSq < 4.6 && Math.abs(cr.y - (s.pos[1] + 0.8)) < 2.2) {
          cr.smashed = true;
          cr.respawnTimer = 18.0;
          const d = Math.sqrt(distSq) || 1;
          const punch = Math.max(8, s.speed * 1.15);
          cr.vx = s.vel[0] * 0.85 + (dx / d) * punch * 0.55 + (Math.random() - 0.5) * 4;
          cr.vz = s.vel[2] * 0.85 + (dz / d) * punch * 0.55 + (Math.random() - 0.5) * 4;
          cr.vy = 5.5 + Math.random() * 4.5 + s.speed * 0.14;
          cr.vrx = (Math.random() - 0.5) * 10;
          cr.vry = (Math.random() - 0.5) * 10;
          cr.vrz = (Math.random() - 0.5) * 10;

          s.nitro = Math.min(100, s.nitro + 8);
          s.cameraShake = Math.max(s.cameraShake, 0.18);
          T.Audio.playCrateSmash();
          this._pushEvent('CRATE SMASH', 100, '#facc15');
          for (let k = 0; k < 9; k++) {
            this.renderer.spawnParticle(
              cr.x, cr.y, cr.z,
              (Math.random() - 0.5) * 11 + s.vel[0] * 0.3,
              3 + Math.random() * 6,
              (Math.random() - 0.5) * 11 + s.vel[2] * 0.3,
              0.24, -0.05, 0.7, 14, [0.68, 0.48, 0.26], 0
            );
          }
        }
      }
    }

    _handleTreeAndBoulderCollisions(stats) {
      const s = this.state;
      const carR = Math.max(stats.bodyWidth * 0.52, 0.62);
      const cols = this.world.colliders;
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        const dx = s.pos[0] - c.x;
        const dz = s.pos[2] - c.z;
        const minD = carR + c.r;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          // Push smoothly outside collider
          s.pos[0] = c.x + nx * minD;
          s.pos[2] = c.z + nz * minD;

          const vn = s.vel[0] * nx + s.vel[2] * nz;
          if (vn < 0) {
            // Glancing elastic bounce preserving tangential slide!
            s.vel[0] -= nx * vn * 1.42;
            s.vel[2] -= nz * vn * 1.42;
            // Mild scrub on hard head-on impact
            s.vel[0] *= 0.86;
            s.vel[2] *= 0.86;
            const impact = Math.min(1.2, Math.abs(vn) / 16);
            if (impact > 0.18) {
              s.cameraShake = Math.max(s.cameraShake, impact * 0.45);
              T.Audio.playThump(impact);
              for (let k = 0; k < 6; k++) {
                this.renderer.spawnParticle(
                  c.x + nx * c.r, s.pos[1] + 1.0, c.z + nz * c.r,
                  nx * 4 + (Math.random() - 0.5) * 6, 2 + Math.random() * 4, nz * 4 + (Math.random() - 0.5) * 6,
                  0.20, 0.2, 0.5, 9, c.type === 'tree' ? [0.24, 0.50, 0.20] : [0.55, 0.55, 0.53], 0
                );
              }
            }
          }
        }
      }
    }

    _handleWorldBounds() {
      const s = this.state;
      const limit = T.WORLD_HALF - 18;
      if (s.pos[0] > limit) { s.pos[0] = limit; s.vel[0] = Math.min(0, -Math.abs(s.vel[0]) * 0.5); }
      if (s.pos[0] < -limit) { s.pos[0] = -limit; s.vel[0] = Math.max(0, Math.abs(s.vel[0]) * 0.5); }
      if (s.pos[2] > limit) { s.pos[2] = limit; s.vel[2] = Math.min(0, -Math.abs(s.vel[2]) * 0.5); }
      if (s.pos[2] < -limit) { s.pos[2] = -limit; s.vel[2] = Math.max(0, Math.abs(s.vel[2]) * 0.5); }
    }

    _emitVehicleEffects(dt, stats, cfg, signedFwd) {
      const s = this.state;
      const wb = stats.wheelbaseHalf;

      // Single-track rear knobby tire ground contact position!
      const rearWheel = [
        s.pos[0] - s.forward[0] * wb,
        s.pos[1] - s.forward[1] * wb,
        s.pos[2] - s.forward[2] * wb
      ];

      // Single-track knobby skidmark when sliding through forest berms
      if (s.grounded && s.drifting && s.surface !== 'water') {
        const prev = s.prevRearWheelPos[0];
        if (prev) {
          this.renderer.addSkidmark(prev[0], prev[1], prev[2], rearWheel[0], rearWheel[1], rearWheel[2], 0.24, s.surface);
        }
        s.prevRearWheelPos[0] = rearWheel;
      } else {
        s.prevRearWheelPos[0] = null;
      }

      // Single-track Dirt Roostertail / Creek Splash spray behind rear knobby!
      if (s.grounded && s.speed > 4.0) {
        const spawnProb = (s.surface === 'water' ? 42 : (s.drifting ? 38 : 18)) * dt;
        if (Math.random() < spawnProb) {
          const rw = rearWheel;
          if (s.surface === 'water') {
            this.renderer.spawnParticle(
              rw[0], rw[1] + 0.22, rw[2],
              -s.forward[0] * 3.5 + (Math.random() - 0.5) * 3.2,
              2.8 + Math.random() * 4.0 + s.speed * 0.08,
              -s.forward[2] * 3.5 + (Math.random() - 0.5) * 3.2,
              0.24, 0.52, 0.50, 11.5, [0.78, 0.94, 0.98], 0.12
            );
          } else {
            const dustCol = s.surface === 'grass'
              ? [0.36, 0.44, 0.24]
              : (s.surface === 'road' && s.drifting ? [0.74, 0.72, 0.68] : [0.58, 0.46, 0.32]);
            this.renderer.spawnParticle(
              rw[0], rw[1] + 0.18, rw[2],
              -s.forward[0] * (2.6 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.8,
              1.1 + Math.random() * 1.9,
              -s.forward[2] * (2.6 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.8,
              s.drifting ? 0.34 : 0.22, 0.75, 0.56, 1.4, dustCol, 0
            );
          }
        }
      }

      // Fiery Nitro Exhaust Backfire Flames from dirt bike silencer pipe!
      if (s.boosting && Math.random() < dt * 55) {
        const a = stats.anchors || {};
        const exX = a.exhaustX !== undefined ? a.exhaustX : -0.18;
        const exY = a.exhaustY !== undefined ? a.exhaustY : 0.86;
        const exZ = a.exhaustZ !== undefined ? a.exhaustZ : -0.82;
        const liftY = Math.max(0, stats.liftOffset || 0);
        const sideX = (cfg.vehicleId === 'scrambler750') ? (Math.random() < 0.5 ? exX : -exX) : exX;
        const exhOffY = exY + liftY;
        const exhOffZ = exZ;

        const ex = s.pos[0] + s.left[0] * sideX + s.up[0] * exhOffY + s.forward[0] * exhOffZ;
        const ey = s.pos[1] + s.left[1] * sideX + s.up[1] * exhOffY + s.forward[1] * exhOffZ;
        const ez = s.pos[2] + s.left[2] * sideX + s.up[2] * exhOffY + s.forward[2] * exhOffZ;

        const dirX = -s.forward[0] * 9;
        const dirY = -s.forward[1] * 6 + 0.8;
        const dirZ = -s.forward[2] * 9;
        const flameCol = Math.random() < 0.55 ? [0.18, 0.78, 1.0] : [1.0, 0.62, 0.12];

        this.renderer.spawnParticle(
          ex, ey, ez,
          s.vel[0] * 0.45 + dirX + (Math.random() - 0.5) * 1.0,
          s.vel[1] * 0.3 + dirY + (Math.random() - 0.5) * 0.8,
          s.vel[2] * 0.45 + dirZ + (Math.random() - 0.5) * 1.0,
          0.19, -0.11, 0.22, -1.0, flameCol, 1.55
        );
      }
    }
  }

  T.CarPhysics = CarPhysics;
})(window.Timberline);
