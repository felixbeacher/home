// Timberline Drive - Full 6-Car Competitive Forest Race Manager & AI Drivers
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const M = T.Math;
  const V = T.Vehicles;

  const RIVAL_ROSTER = [
    { id: 'ai_1', name: 'VEX',    vehicleId: 'sports',     color: '#2563eb', skill: 1.015, laneBias: -2.4, aggr: 0.85 },
    { id: 'ai_2', name: 'KIRA',   vehicleId: 'rally',      color: '#eab308', skill: 0.982, laneBias:  2.2, aggr: 0.72 },
    { id: 'ai_3', name: 'DIESEL', vehicleId: 'muscle',     color: '#10b981', skill: 0.952, laneBias: -1.2, aggr: 0.65 },
    { id: 'ai_4', name: 'BLAZE',  vehicleId: 'buggy',      color: '#f97316', skill: 0.922, laneBias:  2.8, aggr: 0.78 },
    { id: 'ai_5', name: 'REX',    vehicleId: 'monster',    color: '#9333ea', skill: 0.892, laneBias: -2.8, aggr: 0.58 }
  ];

  // Staggered 2x3 starting grid behind the Start/Finish Arch at (0, 22)
  // Player starts in P4 (Row 2 Right) so 3 rival cars roar directly in front!
  const GRID_SLOTS = [
    { x: -3.2, z:  12.5 }, // P1 (AI)
    { x:  3.2, z:   9.5 }, // P2 (AI)
    { x: -3.2, z:   3.8 }, // P3 (AI)
    { x:  3.2, z:   0.8 }, // P4 (PLAYER)
    { x: -3.2, z:  -5.0 }, // P5 (AI)
    { x:  3.2, z:  -8.0 }  // P6 (AI)
  ];

  class RaceManager {
    constructor(world, renderer, callbacks) {
      this.world = world;
      this.renderer = renderer;
      this.cb = callbacks || {};

      this.active = false;
      this.phase = 'idle'; // 'idle' | 'countdown' | 'racing' | 'finished'
      this.trackId = 'grand_gp';
      this.track = world.getActiveTrack();

      this.countdownTimer = 0;
      this.lastCountdownStep = 4;
      this.goBannerTimer = 0;
      this.raceTime = 0;

      // Player race state
      this.playerLap = 0;
      this.playerCheckpoint = 0;
      this.playerLapStart = 0;
      this.playerBestLap = null;
      this.playerProgress = 0;
      this.playerRank = 4;
      this.playerFinished = false;
      this.playerFinishTime = 0;
      this.wrongWayTimer = 0;
      this.wrongWay = false;
      this.results = null;

      this.aiRacers = [];
    }

    selectTrack(trackId) {
      if (this.world.tracks[trackId]) {
        this.trackId = trackId;
        this.track = this.world.setActiveTrack(trackId);
      }
      return this.track;
    }

    stopRace() {
      this.active = false;
      this.phase = 'idle';
      this.aiRacers = [];
      this.wrongWay = false;
      this.wrongWayTimer = 0;
      this.results = null;
    }

    startRace(trackId, playerPhysics, playerCfg, playerStats) {
      this.selectTrack(trackId || this.trackId);
      const track = this.track;

      this.active = true;
      this.phase = 'countdown';
      this.countdownTimer = 3.0;
      this.lastCountdownStep = 3;
      this.goBannerTimer = 0;
      this.raceTime = 0;

      this.playerLap = 0;
      this.playerCheckpoint = 0;
      this.playerLapStart = 0;
      this.playerBestLap = null;
      this.playerProgress = GRID_SLOTS[3].z - 22;
      this.playerRank = 4;
      this.playerFinished = false;
      this.playerFinishTime = 0;
      this.wrongWayTimer = 0;
      this.wrongWay = false;
      this.results = null;

      // Place player neatly on P4 starting grid slot facing North (+Z) toward Checkered Arch!
      const pSlot = GRID_SLOTS[3];
      const py = this.world.getGroundHeight(pSlot.x, pSlot.z);
      const ps = playerPhysics.state;
      ps.pos = [pSlot.x, py, pSlot.z];
      ps.vel = [0, 0, 0];
      ps.yaw = 0;
      ps.yawRate = 0;
      ps.left = [1, 0, 0];
      ps.up = [0, 1, 0];
      ps.forward = [0, 0, 1];
      ps.steerAngle = 0;
      ps.suspOffset = 0;
      ps.suspVel = 0;
      ps.bodyPitch = 0;
      ps.bodyRoll = 0;
      ps.grounded = true;
      ps.speed = 0;
      ps.speedKmh = 0;
      ps.airTime = 0;
      ps.nitro = 100;
      ps.driftScore = 0;
      ps.driftTimer = 0;
      ps.prevRearWheelPos = [null, null];

      // Spawn 5 real 3D AI opponent racers on the remaining grid slots (P1, P2, P3, P5, P6)!
      const aiSlotIndices = [0, 1, 2, 4, 5];
      const isDirt = track.roadKey === 'dirt';
      this.aiRacers = RIVAL_ROSTER.map((prof, idx) => {
        const slot = GRID_SLOTS[aiSlotIndices[idx]];
        // On Dirt Rally swap Supercar rival to rugged 4x4 Jeep so the off-road grid feels authentic!
        let vid = prof.vehicleId;
        if (isDirt && vid === 'sports') vid = 'suv';
        const vehDef = V.getVehicleById(vid);
        const gy = this.world.getGroundHeight(slot.x, slot.z);

        // Avoid matching player's exact primary paint color so rivals stand out vividly
        let paintHex = prof.color;
        if (playerCfg && playerCfg.primaryColor && playerCfg.primaryColor.toLowerCase() === paintHex.toLowerCase()) {
          paintHex = '#ec4899';
        }

        return {
          id: prof.id,
          name: prof.name,
          vehicleId: vid,
          vehicleName: vehDef.name,
          vehDef,
          color: paintHex,
          skill: prof.skill,
          aggr: prof.aggr,
          baseLane: prof.laneBias,
          lateral: slot.x,
          targetLateral: slot.x,
          laneTimer: 1.5 + idx * 0.8,
          // Start distance behind arch at z = 22
          trackDist: slot.z - 22,
          speed: 0,
          maxSpeedHint: playerStats.topSpeed * prof.skill,
          pos: [slot.x, gy, slot.z],
          vel: [0, 0, 0],
          yaw: 0,
          steerAngle: 0,
          wheelSpin: 0,
          bodyRoll: 0,
          bodyPitch: 0,
          left: [1, 0, 0],
          up: [0, 1, 0],
          forward: [0, 0, 1],
          surface: 'road',
          lap: 0,
          finished: false,
          finishTime: 0,
          rank: aiSlotIndices[idx] + 1,
          dustAccum: 0,
          shuntVx: 0,
          shuntVz: 0
        };
      });

      T.Audio.playCountdownBeep(false);
      if (this.cb.onCountdown) this.cb.onCountdown('3', false);
    }

    isLaunchLocked() {
      return this.active && this.phase === 'countdown';
    }

    step(dt, playerPhysics, playerStats, playerCfg, time) {
      if (!this.active) return;
      const track = this.track;
      const totalRaceDist = track.totalLength * track.laps;

      // 1. COUNTDOWN PHASE (3 -> 2 -> 1 -> GO!)
      if (this.phase === 'countdown') {
        this.countdownTimer -= dt;
        const stepNum = Math.ceil(this.countdownTimer);
        if (stepNum < this.lastCountdownStep && stepNum >= 1 && stepNum <= 3) {
          this.lastCountdownStep = stepNum;
          T.Audio.playCountdownBeep(false);
          if (this.cb.onCountdown) this.cb.onCountdown(String(stepNum), false);
        }
        if (this.countdownTimer <= 0) {
          this.phase = 'racing';
          this.goBannerTimer = 1.15;
          T.Audio.playCountdownBeep(true);
          if (this.cb.onCountdown) this.cb.onCountdown('GO!', true);
        }
        return;
      }

      if (this.goBannerTimer > 0) {
        this.goBannerTimer -= dt;
        if (this.goBannerTimer <= 0 && this.cb.onCountdown) {
          this.cb.onCountdown('', false);
        }
      }

      if (this.phase === 'racing') {
        this.raceTime += dt;
      }

      // 2. UPDATE PLAYER CHECKPOINTS, PROGRESS & WRONG-WAY CHECK
      const ps = playerPhysics.state;
      if (this.phase === 'racing' && !this.playerFinished) {
        this._updatePlayerRaceState(dt, ps, track);
      }

      // 3. UPDATE ALL 5 AI OPPONENT RACERS
      for (let i = 0; i < this.aiRacers.length; i++) {
        this._stepAIRacer(this.aiRacers[i], dt, track, playerStats, totalRaceDist, ps.pos, time);
      }

      // 4. CAR-TO-CAR RUBBING & BUMP COLLISIONS (Player <-> AI)
      if (this.phase === 'racing') {
        this._handleCarCollisions(playerPhysics, playerStats);
      }

      // 5. COMPUTE LIVE STANDINGS (1st..6th)
      this._updateStandings(playerCfg, playerStats);
    }

    _updatePlayerRaceState(dt, ps, track) {
      const cps = track.checkpoints;
      const cp = cps[this.playerCheckpoint % cps.length];
      const dx = ps.pos[0] - cp.x;
      const dz = ps.pos[2] - cp.z;
      const distToCp = Math.hypot(dx, dz);

      if (distToCp < cp.radius) {
        const isLapFinish = (this.playerCheckpoint === cps.length - 1);
        const isFinalFinish = isLapFinish && (this.playerLap >= track.laps - 1);

        ps.nitro = Math.min(100, ps.nitro + 24);
        // Emerald/Gold gate celebration sparks
        for (let k = 0; k < (isFinalFinish ? 34 : 16); k++) {
          const a = (k / (isFinalFinish ? 34 : 16)) * M.TWO_PI;
          const spd = isFinalFinish ? (6 + Math.random() * 6) : 5;
          this.renderer.spawnParticle(
            cp.x + Math.cos(a) * 3.8, cp.y + 3.0, cp.z + Math.sin(a) * 3.8,
            Math.cos(a) * spd, 4 + Math.random() * 5, Math.sin(a) * spd,
            0.30, -0.07, 0.95, 6.2,
            k % 2 === 0 ? [0.18, 0.96, 0.62] : [1.0, 0.84, 0.2], 1.4
          );
        }

        if (isFinalFinish) {
          this.playerFinished = true;
          this.playerFinishTime = this.raceTime;
          const lapTime = this.raceTime - this.playerLapStart;
          if (!this.playerBestLap || lapTime < this.playerBestLap) this.playerBestLap = lapTime;
          this.playerProgress = track.totalLength * track.laps + 10;
          this.phase = 'finished';

          // Lock final standings & estimate finish times for remaining rivals behind!
          this._finalizeRaceResults(ps, track);
          return;
        } else if (isLapFinish) {
          T.Audio.playCheckpoint(true);
          const lapTime = this.raceTime - this.playerLapStart;
          if (!this.playerBestLap || lapTime < this.playerBestLap) this.playerBestLap = lapTime;
          this.playerLap++;
          this.playerCheckpoint = 0;
          this.playerLapStart = this.raceTime;
          if (this.cb.onToast) {
            const label = this.playerLap === track.laps - 1 ? 'FINAL LAP!' : ('LAP ' + (this.playerLap + 1) + ' / ' + track.laps);
            this.cb.onToast(label, 800, '#fbbf24');
          }
        } else {
          T.Audio.playCheckpoint(false);
          this.playerCheckpoint++;
          if (this.cb.onToast) {
            this.cb.onToast('GATE ' + this.playerCheckpoint + '/' + cps.length, 200, '#34d399');
          }
        }
      }

      // Compute exact continuous unwrapped progress along the track!
      const proj = this.world.projectOnTrack(track, ps.pos[0], ps.pos[2]);
      const expectedGateDist = (this.playerCheckpoint / cps.length) * track.totalLength;
      let lapDist = proj.dist;
      // Handle wrap-around near the Start/Finish Arch cleanly
      if (this.playerCheckpoint === 0 && lapDist > track.totalLength * 0.72) {
        lapDist -= track.totalLength;
      } else if (this.playerCheckpoint >= cps.length - 2 && lapDist < track.totalLength * 0.22) {
        lapDist += track.totalLength;
      }
      // Prevent false shortcut jumps if player wanders near another part of the loop
      const deltaFromGate = lapDist - expectedGateDist;
      const clampedLapDist = Math.abs(deltaFromGate) < track.totalLength * 0.35
        ? lapDist
        : expectedGateDist;
      this.playerProgress = this.playerLap * track.totalLength + clampedLapDist;

      // Wrong-way detection (facing opposite track tangent while moving)
      const fwdDot = ps.forward[0] * proj.dirX + ps.forward[2] * proj.dirZ;
      if (fwdDot < -0.45 && ps.speed > 5.0 && proj.distSq < 42 * 42) {
        this.wrongWayTimer += dt;
        this.wrongWay = this.wrongWayTimer > 1.25;
      } else {
        this.wrongWayTimer = Math.max(0, this.wrongWayTimer - dt * 2.5);
        if (this.wrongWayTimer < 0.2) this.wrongWay = false;
      }
    }

    _stepAIRacer(ai, dt, track, playerStats, totalRaceDist, playerPos, time) {
      const lookNear = this.world.sampleTrackAtDist(track, ai.trackDist + 24);
      const lookFar = this.world.sampleTrackAtDist(track, ai.trackDist + 56);
      const maxCurv = Math.max(lookNear.curvature, lookFar.curvature * 0.85);

      // Slow cleanly for sharp corners, blast flat-out down forest straights!
      const cornerFactor = M.clamp(1.0 - maxCurv * 0.62, 0.48, 1.0);
      const dirtFactor = (track.roadKey === 'dirt' && ai.vehDef.baseStats.offroadGrip < 0.75) ? 0.90 : 1.0;

      // Balanced competitive pacing relative to player's chosen vehicle & progress!
      const baseTop = Math.max(44, playerStats.topSpeed) * ai.skill * dirtFactor;
      let rubber = 1.0;
      if (this.phase === 'racing' && !ai.finished) {
        const gap = ai.trackDist - this.playerProgress;
        if (gap > 115) rubber = M.lerp(1.0, 0.87, M.clamp((gap - 115) / 140, 0, 1));
        else if (gap < -125) rubber = M.lerp(1.0, 1.11, M.clamp((-gap - 125) / 150, 0, 1));
      } else if (ai.finished) {
        rubber = 0.52; // Cooldown cruise lap after crossing checkered flag
      }

      const targetSpeed = baseTop * cornerFactor * rubber;
      const accelRate = (targetSpeed > ai.speed) ? (19.5 * ai.skill) : 28.0;
      ai.speed = M.damp(ai.speed, targetSpeed, accelRate / Math.max(12, targetSpeed) * 2.2, dt);
      if (ai.speed < targetSpeed) {
        ai.speed = Math.min(targetSpeed, ai.speed + accelRate * 0.48 * dt);
      }

      // Dynamic racing lane & smart overtaking!
      ai.laneTimer -= dt;
      if (ai.laneTimer <= 0) {
        ai.laneTimer = 2.0 + Math.random() * 2.5;
        ai.targetLateral = M.clamp(ai.baseLane + (Math.random() - 0.5) * 3.8, -5.2, 5.2);
      }
      // Shift lane smoothly if close behind another rival or player
      for (let j = 0; j < this.aiRacers.length; j++) {
        const other = this.aiRacers[j];
        if (other === ai) continue;
        const dd = other.trackDist - ai.trackDist;
        if (dd > 1.5 && dd < 17 && Math.abs(other.lateral - ai.lateral) < 3.0) {
          ai.targetLateral = other.lateral > 0 ? -4.2 : 4.2;
        }
      }
      const pGap = this.playerProgress - ai.trackDist;
      if (pGap > 2.0 && pGap < 18) {
        const pLatDist = Math.hypot(playerPos[0] - ai.pos[0], playerPos[2] - ai.pos[2]);
        if (pLatDist < 18) {
          ai.targetLateral = (ai.lateral >= 0) ? 4.8 : -4.8;
        }
      }

      const prevLat = ai.lateral;
      ai.lateral = M.damp(ai.lateral, ai.targetLateral, 2.2, dt);
      // Apply lateral collision shunt decay
      ai.shuntVx *= Math.exp(-5.0 * dt);
      ai.shuntVz *= Math.exp(-5.0 * dt);

      // Advance along track centerline
      ai.trackDist += ai.speed * dt;
      ai.lap = Math.max(0, Math.floor(ai.trackDist / track.totalLength));
      if (!ai.finished && ai.trackDist >= totalRaceDist) {
        ai.finished = true;
        ai.finishTime = this.raceTime;
      }

      const cur = this.world.sampleTrackAtDist(track, ai.trackDist);
      const ahead = this.world.sampleTrackAtDist(track, ai.trackDist + 10);
      // Left vector perpendicular to tangent: (dirZ, -dirX)
      const lx = cur.dirZ, lz = -cur.dirX;
      const nx = cur.x + lx * ai.lateral + ai.shuntVx * dt;
      const nz = cur.z + lz * ai.lateral + ai.shuntVz * dt;

      const surfInfo = this.world.getSurfaceInfo(nx, nz);
      const ny = surfInfo.height;
      ai.surface = surfInfo.surface;

      // Velocity & smooth heading yaw
      const vx = (nx - ai.pos[0]) / Math.max(1e-4, dt);
      const vz = (nz - ai.pos[2]) / Math.max(1e-4, dt);
      ai.vel[0] = vx; ai.vel[1] = (ny - ai.pos[1]) / Math.max(1e-4, dt); ai.vel[2] = vz;
      ai.pos[0] = nx; ai.pos[1] = ny; ai.pos[2] = nz;

      const desiredYaw = Math.atan2(ahead.x + ahead.dirZ * ai.targetLateral - nx, ahead.z - ahead.dirX * ai.targetLateral - nz);
      const yawDiff = M.angleWrap(desiredYaw - ai.yaw);
      ai.yaw = M.angleWrap(ai.yaw + yawDiff * Math.min(1, dt * 8.5));
      ai.steerAngle = M.damp(ai.steerAngle, M.clamp(yawDiff * 1.4, -0.45, 0.45), 10, dt);

      // Terrain pitch & roll alignment from 4 wheel contact points
      const hFwd = [Math.sin(ai.yaw), 0, Math.cos(ai.yaw)];
      const hLeft = [Math.cos(ai.yaw), 0, -Math.sin(ai.yaw)];
      const wb = ai.vehDef.geom.wheelbaseHalf;
      const tr = ai.vehDef.geom.trackHalf;
      const hF = this.world.getGroundHeight(nx + hFwd[0] * wb, nz + hFwd[2] * wb);
      const hB = this.world.getGroundHeight(nx - hFwd[0] * wb, nz - hFwd[2] * wb);
      const hL = this.world.getGroundHeight(nx + hLeft[0] * tr, nz + hLeft[2] * tr);
      const hR = this.world.getGroundHeight(nx - hLeft[0] * tr, nz - hLeft[2] * tr);
      const pSlope = (hF - hB) / (wb * 2);
      const rSlope = (hL - hR) / (tr * 2);
      const tUp = M.v3Norm([-hFwd[0] * pSlope - hLeft[0] * rSlope, 1.0, -hFwd[2] * pSlope - hLeft[2] * rSlope]);
      ai.up = M.v3Norm([
        M.damp(ai.up[0], tUp[0], 10, dt),
        M.damp(ai.up[1], tUp[1], 10, dt),
        M.damp(ai.up[2], tUp[2], 10, dt)
      ]);
      ai.left = M.v3Norm(M.v3Cross(ai.up, hFwd));
      ai.forward = M.v3Cross(ai.left, ai.up);

      // Wheel rotation & cornering body roll
      ai.wheelSpin += (ai.speed / Math.max(0.3, ai.vehDef.geom.wheelRadius)) * dt;
      ai.bodyRoll = M.damp(ai.bodyRoll, M.clamp(-yawDiff * ai.speed * 0.012, -0.14, 0.14), 8, dt);
      ai.bodyPitch = M.damp(ai.bodyPitch, M.clamp((ai.speed - targetSpeed) * 0.004, -0.06, 0.06), 8, dt);

      // Emit realistic dust & river splash particles when rival is near the player!
      const distToPlayer = Math.hypot(nx - playerPos[0], nz - playerPos[2]);
      if (distToPlayer < 85 && ai.speed > 10) {
        ai.dustAccum += dt * (ai.surface === 'water' ? 28 : 14);
        if (ai.dustAccum >= 1.0) {
          ai.dustAccum = 0;
          const col = ai.surface === 'water' ? [0.80, 0.93, 1.0] : [0.64, 0.54, 0.40];
          this.renderer.spawnParticle(
            nx - ai.forward[0] * wb + (Math.random() - 0.5) * 1.4,
            ny + 0.22,
            nz - ai.forward[2] * wb + (Math.random() - 0.5) * 1.4,
            (Math.random() - 0.5) * 2.0, 1.4 + Math.random() * 1.6, (Math.random() - 0.5) * 2.0,
            ai.surface === 'water' ? 0.34 : 0.28, 0.75, 0.55,
            ai.surface === 'water' ? 5.5 : 1.0, col, 0
          );
        }
      }
    }

    _handleCarCollisions(playerPhysics, playerStats) {
      const ps = playerPhysics.state;
      const pMass = playerStats.mass || 1.5;
      for (let i = 0; i < this.aiRacers.length; i++) {
        const ai = this.aiRacers[i];
        const dx = ps.pos[0] - ai.pos[0];
        const dz = ps.pos[2] - ai.pos[2];
        const dy = Math.abs(ps.pos[1] - ai.pos[1]);
        if (dy > 2.4) continue;
        const minDist = (ai.vehicleId === 'monster' || playerStats.vehicle.id === 'monster') ? 3.15 : 2.65;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist && dSq > 1e-4) {
          const d = Math.sqrt(dSq);
          const nx = dx / d, nz = dz / d;
          const overlap = minDist - d;
          const aiMass = ai.vehDef.baseStats.mass || 1.4;
          const totalM = pMass + aiMass;
          const pShare = aiMass / totalM;
          const aiShare = pMass / totalM;

          ps.pos[0] += nx * overlap * (pShare + 0.15);
          ps.pos[2] += nz * overlap * (pShare + 0.15);
          ai.shuntVx -= nx * overlap * aiShare * 18;
          ai.shuntVz -= nz * overlap * aiShare * 18;

          const relVx = ps.vel[0] - ai.vel[0];
          const relVz = ps.vel[2] - ai.vel[2];
          const relDot = relVx * nx + relVz * nz;
          if (relDot < 0) {
            const j = -1.35 * relDot;
            ps.vel[0] += nx * j * pShare;
            ps.vel[2] += nz * j * pShare;
            ai.speed = Math.max(8, ai.speed - Math.abs(relDot) * aiShare * 0.35);
            const hit = M.clamp(Math.abs(relDot) / 16, 0.25, 1.0);
            ps.cameraShake = Math.max(ps.cameraShake, hit * 0.38);
            T.Audio.playThump(hit * 0.8);
            for (let k = 0; k < 6; k++) {
              this.renderer.spawnParticle(
                (ps.pos[0] + ai.pos[0]) * 0.5, ps.pos[1] + 0.85, (ps.pos[2] + ai.pos[2]) * 0.5,
                (Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6,
                0.15, -0.04, 0.38, 11.0, [1.0, 0.82, 0.32], 1.5
              );
            }
          }
        }
      }
    }

    _updateStandings(playerCfg, playerStats) {
      const entries = [{
        isPlayer: true,
        name: (playerCfg && playerCfg.plateText) ? playerCfg.plateText : 'YOU',
        vehicleName: playerStats.vehicle.name,
        color: playerCfg ? playerCfg.primaryColor : '#22c55e',
        progress: this.playerProgress,
        finished: this.playerFinished,
        finishTime: this.playerFinishTime
      }];
      for (const ai of this.aiRacers) {
        entries.push({
          isPlayer: false,
          ai,
          name: ai.name,
          vehicleName: ai.vehicleName,
          color: ai.color,
          progress: ai.trackDist,
          finished: ai.finished,
          finishTime: ai.finishTime
        });
      }
      entries.sort((a, b) => {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.progress - a.progress;
      });
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].isPlayer) this.playerRank = i + 1;
        else entries[i].ai.rank = i + 1;
      }
      return entries;
    }

    _finalizeRaceResults(ps, track) {
      const totalRaceDist = track.totalLength * track.laps;
      const entries = [{
        isPlayer: true,
        name: 'YOU',
        vehicleName: '',
        color: '#22c55e',
        finishTime: this.playerFinishTime,
        finished: true
      }];
      for (const ai of this.aiRacers) {
        let fTime = ai.finishTime;
        if (!ai.finished) {
          const rem = Math.max(2, totalRaceDist - ai.trackDist);
          fTime = this.raceTime + rem / Math.max(22, ai.speed || 28);
        }
        entries.push({
          isPlayer: false,
          name: ai.name,
          vehicleName: ai.vehicleName,
          color: ai.color,
          finishTime: fTime,
          finished: true
        });
      }
      entries.sort((a, b) => a.finishTime - b.finishTime);
      const rank = entries.findIndex((e) => e.isPlayer) + 1;
      this.playerRank = rank;
      this.results = {
        trackId: this.trackId,
        trackName: track.name,
        rank,
        totalTime: this.playerFinishTime,
        bestLap: this.playerBestLap || this.playerFinishTime,
        standings: entries
      };
      T.Audio.playRaceFinish(rank);
      if (this.cb.onFinish) this.cb.onFinish(this.results);
    }
  }

  T.RaceManager = RaceManager;
})(window.Timberline);
