// Timberline Drive - Main Game Controller, Cameras, Input & Loop
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const M = T.Math;
  const V = T.Vehicles;

  const CAM_MODES = ['Chase', 'Far Chase', 'Hood Cam', 'Cinematic'];

  class TimberlineGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.saveData = V.loadSaveData();
      this.cfg = Object.assign(V.createDefaultConfig('monster'), this.saveData.active);
      this.stats = V.computeEffectiveStats(this.cfg);

      this.world = new T.ForestWorld();
      this.renderer = new T.Renderer(this.canvas);
      this.renderer.setWorld(this.world);
      this.physics = new T.CarPhysics(this.world, this.renderer);
      this.physics.resetToClearing();

      this.inGarage = true;
      this.biomeIdx = 0;
      this.camModeIdx = 0;
      this.manualLights = false;
      this.selectedTrackId = 'grand_gp';
      this.saveData.bestTracks = this.saveData.bestTracks || {};
      this.score = 0;
      this.time = 0;

      // Full 6-Car Forest Race Manager
      this.race = new T.RaceManager(this.world, this.renderer, {
        onCountdown: (txt, isGo) => {
          if (this.ui) this.ui.showCountdown(txt, isGo);
        },
        onToast: (label, pts, color) => {
          this.score += pts || 0;
          if (this.ui) this.ui.showStuntToast(label, pts, color);
        },
        onFinish: (results) => this._handleRaceFinish(results)
      });

      // Camera state
      this.camPos = [7.5, 4.0, 5.5];
      this.camTarget = [0, 1.8, -4];
      this.camFov = 54;
      this.orbitYaw = 0.68;
      this.orbitPitch = 0.24;
      this.orbitDist = 8.4;
      this.dragging = false;
      this.lastMouseX = 0;
      this.lastMouseY = 0;
      this.idleOrbitTimer = 0;

      // Inputs
      this.keys = {
        up: false, down: false, left: false, right: false,
        handbrake: false, boost: false
      };
      this.virtualKeys = {
        up: false, down: false, left: false, right: false,
        handbrake: false, boost: false
      };

      // Build UI controller
      this.ui = new T.UIController({
        onStartDrive: (startRace) => this.enterDriving(startRace),
        onOpenGarage: () => this.enterGarage(),
        onSelectVehicle: (vid) => this.selectVehicle(vid),
        onSelectTrack: (tid) => this.selectTrack(tid),
        onRaceAgain: () => this.enterDriving(true),
        onNextTrack: () => this.startNextTrack(),
        onUpdateConfig: (patch, skipMesh) => this.updateConfig(patch, skipMesh),
        onCycleBiome: () => this.cycleBiome(),
        onCycleCamera: () => this.cycleCamera(),
        onToggleMode: () => this.toggleRaceMode(),
        onToggleLights: () => this.toggleLights(),
        onResetCar: () => this.resetCar(),
        onHorn: () => T.Audio.playHorn(this.cfg.vehicleId),
        onToggleMute: () => this.toggleMute(),
        onRandomize: () => this.randomizeBuild(),
        onResetBuild: () => this.resetBuildToStock(),
        onSaveSlot: (idx) => this.savePresetSlot(idx),
        onLoadSlot: (idx) => this.loadPresetSlot(idx),
        onRefreshGarage: () => this.ui.renderGarage(this.cfg, this.stats, this.saveData),
        onVirtualInput: (key, val) => {
          T.Audio.init();
          this.virtualKeys[key] = val;
        }
      });

      this._rebuildCarMeshes();
      this._bindInputs();
      this._syncUI();

      // Preload rival GLB vehicle models quietly so the 6-car starting grid appears instantaneously!
      setTimeout(() => {
        if (this.renderer.preloadOpponentModels) {
          this.renderer.preloadOpponentModels(['sports', 'rally', 'muscle', 'buggy', 'monster', 'suv'].map((id) => V.getVehicleById(id)));
        }
      }, 900);

      this.lastFrameTime = performance.now();
      requestAnimationFrame((t) => this._loop(t));
    }

    _rebuildCarMeshes() {
      this.stats = V.computeEffectiveStats(this.cfg);
      if (this.renderer.setVehicleConfig) {
        this.renderer.setVehicleConfig(this.cfg, this.stats, (isLoading, name) => {
          const pill = document.getElementById('model-loading-pill');
          if (!pill) return;
          if (isLoading) {
            pill.textContent = 'Loading ' + (name || '3D Model') + '...';
            pill.classList.remove('hidden');
          } else {
            pill.classList.add('hidden');
          }
        });
      }
      T.Audio.setVehicleProfile(this.cfg.vehicleId, this.cfg.engineTier);
      this.saveData.active = Object.assign({}, this.cfg);
      V.persistSaveData(this.saveData);
    }

    _syncUI() {
      this.ui.setMode(this.inGarage);
      this.ui.updateBiomeLabel(T.BIOMES[this.biomeIdx].name);
      this.ui.updateCameraLabel(CAM_MODES[this.camModeIdx]);
      this.ui.updateModeLabel(this.race.active);
      this.ui.updateTrackSelector(this.selectedTrackId);
      this.ui.updateLightsState(this._areHeadlightsOn());
      this.ui.updateMuteState(T.Audio.muted);
      this.ui.renderGarage(this.cfg, this.stats, this.saveData);
    }

    selectTrack(trackId) {
      if (!this.world.tracks[trackId]) return;
      this.selectedTrackId = trackId;
      this.race.selectTrack(trackId);
      this.ui.updateTrackSelector(trackId);
    }

    startNextTrack() {
      const ids = T.RACE_TRACKS.map((t) => t.id);
      const nextId = ids[(ids.indexOf(this.selectedTrackId) + 1) % ids.length];
      this.selectTrack(nextId);
      this.enterDriving(true);
    }

    _handleRaceFinish(results) {
      const tid = results.trackId;
      const prevBest = this.saveData.bestTracks[tid];
      const isNewRec = !prevBest || results.totalTime < prevBest;
      if (isNewRec) {
        this.saveData.bestTracks[tid] = results.totalTime;
        V.persistSaveData(this.saveData);
      }
      const rankBonus = [2500, 1600, 1000, 600, 400, 250][Math.min(5, results.rank - 1)];
      this.score += rankBonus;
      this.ui.setWrongWay(false);
      this.ui.showRaceResults(results, this.cfg, this.stats, this.saveData.bestTracks[tid], isNewRec);
    }

    _areHeadlightsOn() {
      return this.manualLights || T.BIOMES[this.biomeIdx].headlightsAuto;
    }

    selectVehicle(vehicleId) {
      const plate = this.cfg.plateText || 'TIMBER-1';
      this.cfg = V.createDefaultConfig(vehicleId);
      this.cfg.plateText = plate;
      this._rebuildCarMeshes();
      this.ui.renderGarage(this.cfg, this.stats, this.saveData);
      const distMap = { monster: 9.4, muscle: 8.6, suv: 8.0, expedition: 8.4, rally: 7.4, sports: 7.4, buggy: 7.6 };
      this.orbitDist = distMap[vehicleId] || 8.0;
    }

    updateConfig(patch, skipMesh) {
      Object.assign(this.cfg, patch);
      if (!skipMesh) {
        this._rebuildCarMeshes();
      } else {
        this.saveData.active = Object.assign({}, this.cfg);
        V.persistSaveData(this.saveData);
      }
      // Update header stats & badges without breaking range slider drag focus
      const nameEl = document.getElementById('garage-plate-badge');
      if (nameEl) nameEl.textContent = (this.cfg.plateText || 'TIMBER-1').toUpperCase();
      if (!skipMesh) {
        // Only re-render full tab if not dragging a range slider
        const activeEl = document.activeElement;
        if (!activeEl || activeEl.type !== 'range') {
          this.ui.renderGarage(this.cfg, this.stats, this.saveData);
        } else {
          // Live update stat bars while dragging slider!
          const setBar = (id, val) => {
            const bar = document.getElementById('stat-bar-' + id);
            const num = document.getElementById('stat-val-' + id);
            if (bar) bar.style.width = val + '%';
            if (num) num.textContent = val;
          };
          setBar('speed', this.stats.uiStats.speed);
          setBar('accel', this.stats.uiStats.accel);
          setBar('offroad', this.stats.uiStats.offroad);
          setBar('handling', this.stats.uiStats.handling);
          const crushEl = document.getElementById('badge-log-crusher');
          if (crushEl) crushEl.classList.toggle('hidden', !this.stats.canCrushLogs);
        }
      }
    }

    randomizeBuild() {
      this.cfg = V.randomizeConfig(null);
      this._rebuildCarMeshes();
      this.ui.renderGarage(this.cfg, this.stats, this.saveData);
      this.orbitDist = this.cfg.vehicleId === 'monster' ? 9.4 : 7.8;
    }

    resetBuildToStock() {
      const vid = this.cfg.vehicleId;
      this.cfg = V.createDefaultConfig(vid);
      this._rebuildCarMeshes();
      this.ui.renderGarage(this.cfg, this.stats, this.saveData);
    }

    savePresetSlot(idx) {
      this.saveData.slots[idx] = Object.assign({}, this.cfg);
      V.persistSaveData(this.saveData);
      this.ui.renderGarage(this.cfg, this.stats, this.saveData);
    }

    loadPresetSlot(idx) {
      const slot = this.saveData.slots[idx];
      if (!slot) return;
      this.cfg = Object.assign(V.createDefaultConfig(slot.vehicleId), slot);
      this._rebuildCarMeshes();
      this.ui.renderGarage(this.cfg, this.stats, this.saveData);
    }

    enterDriving(startRace) {
      T.Audio.init();
      this.inGarage = false;
      this.ui.hideRaceResults();
      this.ui.showCountdown('', false);
      this.ui.setWrongWay(false);

      if (startRace) {
        this.race.startRace(this.selectedTrackId, this.physics, this.cfg, this.stats);
        // Snap camera immediately behind starting grid slot so rivals & checkered arch are framed cleanly!
        const s = this.physics.state;
        this.camPos = [s.pos[0], s.pos[1] + 4.2, s.pos[2] - 9.2];
        this.camTarget = [s.pos[0], s.pos[1] + 1.8, s.pos[2] + 12.0];
        this.ui.showStuntToast(this.race.track.name.toUpperCase() + ' · 6 CARS!', 0, '#34d399');
      } else {
        this.race.stopRace();
      }
      this.ui.setMode(false);
      this.ui.updateModeLabel(this.race.active);
      this.ui.updateLightsState(this._areHeadlightsOn());
      this.canvas.focus();
    }

    enterGarage() {
      this.inGarage = true;
      this.race.stopRace();
      this.ui.showCountdown('', false);
      this.ui.hideRaceResults();
      this.ui.setWrongWay(false);
      // Gently park vehicle in place or return to scenic clearing if submerged/tilted
      const s = this.physics.state;
      s.vel = [0, 0, 0];
      s.yawRate = 0;
      if (s.surface === 'water' || !s.grounded) {
        this.physics.resetToClearing();
      }
      this.orbitYaw = s.yaw + 0.72;
      this.orbitPitch = 0.22;
      this.orbitDist = this.cfg.vehicleId === 'monster' ? 9.4 : 7.8;
      this.ui.setMode(true);
      this.ui.renderGarage(this.cfg, this.stats, this.saveData);
    }

    cycleBiome() {
      this.biomeIdx = (this.biomeIdx + 1) % T.BIOMES.length;
      const b = T.BIOMES[this.biomeIdx];
      this.ui.updateBiomeLabel(b.name);
      this.ui.updateLightsState(this._areHeadlightsOn());
      if (!this.inGarage) {
        this.ui.showStuntToast(b.name.toUpperCase(), 0, '#93c5fd');
      }
    }

    cycleCamera() {
      this.camModeIdx = (this.camModeIdx + 1) % CAM_MODES.length;
      this.ui.updateCameraLabel(CAM_MODES[this.camModeIdx]);
    }

    toggleRaceMode() {
      if (this.race.active) {
        this.race.stopRace();
        this.ui.showCountdown('', false);
        this.ui.hideRaceResults();
        this.ui.setWrongWay(false);
        this.ui.updateModeLabel(false);
        this.ui.showStuntToast('FREE ROAM MODE', 0, '#fbbf24');
      } else {
        this.enterDriving(true);
      }
    }

    toggleLights() {
      this.manualLights = !this.manualLights;
      this.ui.updateLightsState(this._areHeadlightsOn());
    }

    resetCar() {
      this.physics.resetToNearestRoad(this.race.active ? this.race.track : null);
      this.ui.showStuntToast('RESET TO TRACK', 0, '#cbd5e1');
    }

    toggleMute() {
      T.Audio.init();
      T.Audio.setMuted(!T.Audio.muted);
      this.ui.updateMuteState(T.Audio.muted);
    }

    _bindInputs() {
      const isTextInput = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');

      window.addEventListener('keydown', (e) => {
        if (isTextInput(document.activeElement)) return;
        T.Audio.init();

        const code = e.code;
        if (code === 'ArrowUp' || code === 'KeyW') { this.keys.up = true; e.preventDefault(); }
        if (code === 'ArrowDown' || code === 'KeyS') { this.keys.down = true; e.preventDefault(); }
        if (code === 'ArrowLeft' || code === 'KeyA') { this.keys.left = true; e.preventDefault(); }
        if (code === 'ArrowRight' || code === 'KeyD') { this.keys.right = true; e.preventDefault(); }
        if (code === 'Space') { this.keys.handbrake = true; e.preventDefault(); }
        if (code === 'ShiftLeft' || code === 'ShiftRight') { this.keys.boost = true; }

        if (e.repeat) return;
        if (code === 'KeyG') {
          if (this.inGarage) this.enterDriving(true);
          else this.enterGarage();
        } else if (code === 'KeyT') {
          this.cycleBiome();
        } else if (code === 'KeyC' && !this.inGarage) {
          this.cycleCamera();
        } else if (code === 'KeyM' && !this.inGarage) {
          this.toggleRaceMode();
        } else if (code === 'KeyR' && !this.inGarage) {
          this.resetCar();
        } else if (code === 'KeyL') {
          this.toggleLights();
        } else if (code === 'KeyH') {
          T.Audio.playHorn(this.cfg.vehicleId);
        }
      });

      window.addEventListener('keyup', (e) => {
        const code = e.code;
        if (code === 'ArrowUp' || code === 'KeyW') this.keys.up = false;
        if (code === 'ArrowDown' || code === 'KeyS') this.keys.down = false;
        if (code === 'ArrowLeft' || code === 'KeyA') this.keys.left = false;
        if (code === 'ArrowRight' || code === 'KeyD') this.keys.right = false;
        if (code === 'Space') this.keys.handbrake = false;
        if (code === 'ShiftLeft' || code === 'ShiftRight') this.keys.boost = false;
      });

      window.addEventListener('blur', () => {
        Object.keys(this.keys).forEach((k) => { this.keys[k] = false; });
        Object.keys(this.virtualKeys).forEach((k) => { this.virtualKeys[k] = false; });
      });

      // Mouse / Pointer 3D Orbit Camera Drag on Canvas
      this.canvas.addEventListener('pointerdown', (e) => {
        T.Audio.init();
        this.dragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.idleOrbitTimer = 0;
      });
      window.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.orbitYaw -= dx * 0.0085;
        this.orbitPitch = M.clamp(this.orbitPitch + dy * 0.006, 0.05, 1.08);
        this.idleOrbitTimer = 0;
      });
      window.addEventListener('pointerup', () => {
        this.dragging = false;
      });
      this.canvas.addEventListener('wheel', (e) => {
        if (!this.inGarage && this.camModeIdx !== 3) return;
        e.preventDefault();
        this.orbitDist = M.clamp(this.orbitDist + e.deltaY * 0.006, 4.6, 14.5);
      }, { passive: false });

      window.addEventListener('resize', () => {
        if (this.renderer) this.renderer.resize();
      });
    }

    _updateCamera(dt) {
      const s = this.physics.state;
      const effRoofH = this.stats.roofHeight + Math.max(0, this.stats.liftOffset || 0);
      const carH = Math.max(1.2, effRoofH * 0.62);

      if (this.inGarage) {
        // Showcase orbit camera nicely framing car to the left of the right-hand Customizer panel!
        if (!this.dragging) {
          this.idleOrbitTimer += dt;
          if (this.idleOrbitTimer > 1.2) {
            this.orbitYaw += dt * 0.22;
          }
        }
        // Showroom posed front wheel steer angle
        s.steerAngle = M.damp(s.steerAngle, 0.28, 6, dt);

        const lookCenter = [s.pos[0], s.pos[1] + carH * 0.72, s.pos[2]];
        const horiz = Math.cos(this.orbitPitch) * this.orbitDist;
        const desiredPos = [
          lookCenter[0] + Math.sin(this.orbitYaw) * horiz,
          Math.max(this.world.getGroundHeight(lookCenter[0], lookCenter[2]) + 0.9, lookCenter[1] + Math.sin(this.orbitPitch) * this.orbitDist),
          lookCenter[2] + Math.cos(this.orbitYaw) * horiz
        ];

        // Shift target slightly right on screen on wide displays so the car centers nicely left of the drawer!
        const drawerShift = window.innerWidth > 900 ? 1.35 : 0.0;
        const viewFwd = M.v3Norm(M.v3Sub(lookCenter, desiredPos));
        const viewRight = M.v3Norm(M.v3Cross(viewFwd, [0, 1, 0]));
        const framedTarget = M.v3Add(lookCenter, M.v3Scale(viewRight, drawerShift));

        this.camPos = [
          M.damp(this.camPos[0], desiredPos[0], 9, dt),
          M.damp(this.camPos[1], desiredPos[1], 9, dt),
          M.damp(this.camPos[2], desiredPos[2], 9, dt)
        ];
        this.camTarget = [
          M.damp(this.camTarget[0], framedTarget[0], 10, dt),
          M.damp(this.camTarget[1], framedTarget[1], 10, dt),
          M.damp(this.camTarget[2], framedTarget[2], 10, dt)
        ];
        this.camFov = M.damp(this.camFov, 48, 6, dt);
        return;
      }

      // DRIVING CAMERAS
      const mode = this.camModeIdx;
      const shakeAmt = s.cameraShake * 0.32;
      const shake = shakeAmt > 0.005 ? [
        (Math.random() - 0.5) * shakeAmt,
        (Math.random() - 0.5) * shakeAmt,
        (Math.random() - 0.5) * shakeAmt
      ] : [0, 0, 0];

      if (mode === 0 || mode === 1) {
        // Chase / Far Chase
        const backDist = (mode === 0 ? 7.8 : 11.2) + (this.cfg.vehicleId === 'monster' ? 1.8 : 0) + (s.boosting ? 1.1 : 0);
        const camH = (mode === 0 ? 3.3 : 4.9) + (this.cfg.vehicleId === 'monster' ? 1.0 : 0);

        // Follow velocity blended with heading so drifts show sexy three-quarter side profile!
        const speedHoriz = Math.hypot(s.vel[0], s.vel[2]);
        let followDir = [s.forward[0], 0, s.forward[2]];
        if (speedHoriz > 5.0 && (s.vel[0] * s.forward[0] + s.vel[2] * s.forward[2]) > 0) {
          const vDir = [s.vel[0] / speedHoriz, 0, s.vel[2] / speedHoriz];
          followDir = M.v3Norm([
            M.lerp(followDir[0], vDir[0], 0.38),
            0,
            M.lerp(followDir[2], vDir[2], 0.38)
          ]);
        }

        const desiredX = s.pos[0] - followDir[0] * backDist;
        const desiredZ = s.pos[2] - followDir[2] * backDist;
        const terrainAtCam = this.world.getGroundHeight(desiredX, desiredZ);
        const desiredY = Math.max(s.pos[1] + camH, terrainAtCam + 1.4);

        this.camPos = [
          M.damp(this.camPos[0], desiredX, 7.5, dt) + shake[0],
          M.damp(this.camPos[1], desiredY, 6.5, dt) + shake[1],
          M.damp(this.camPos[2], desiredZ, 7.5, dt) + shake[2]
        ];
        const tTarget = [
          s.pos[0] + s.forward[0] * 4.2,
          s.pos[1] + carH * 0.85,
          s.pos[2] + s.forward[2] * 4.2
        ];
        this.camTarget = [
          M.damp(this.camTarget[0], tTarget[0], 14, dt),
          M.damp(this.camTarget[1], tTarget[1], 12, dt),
          M.damp(this.camTarget[2], tTarget[2], 14, dt)
        ];
        const targetFov = (mode === 0 ? 58 : 62) + M.clamp(s.speed / 55, 0, 1) * 10 + (s.boosting ? 7 : 0);
        this.camFov = M.damp(this.camFov, targetFov, 6, dt);

      } else if (mode === 2) {
        // Hood / Driver Cam looking over real sculpted hood & blower!
        const eyeY = (this.stats.anchors ? this.stats.anchors.hoodTopY : 1.2) + 0.46 + Math.max(0, this.stats.liftOffset || 0);
        const p = M.v3Add(s.pos, M.v3Add(M.v3Scale(s.up, eyeY), M.v3Scale(s.forward, 0.35)));
        this.camPos = M.v3Add(p, M.v3Scale(shake, 0.35));
        this.camTarget = M.v3Add(p, M.v3Add(M.v3Scale(s.forward, 18), M.v3Scale(s.up, -0.45)));
        this.camFov = M.damp(this.camFov, 68 + (s.boosting ? 8 : 0), 8, dt);

      } else {
        // Cinematic Interactive Orbit Cam while driving!
        if (!this.dragging) this.orbitYaw += dt * 0.35;
        const horiz = Math.cos(this.orbitPitch) * this.orbitDist;
        const desiredPos = [
          s.pos[0] + Math.sin(this.orbitYaw) * horiz,
          Math.max(s.pos[1] + 2.2 + Math.sin(this.orbitPitch) * this.orbitDist, this.world.getGroundHeight(s.pos[0], s.pos[2]) + 1.5),
          s.pos[2] + Math.cos(this.orbitYaw) * horiz
        ];
        this.camPos = [
          M.damp(this.camPos[0], desiredPos[0], 8, dt),
          M.damp(this.camPos[1], desiredPos[1], 8, dt),
          M.damp(this.camPos[2], desiredPos[2], 8, dt)
        ];
        this.camTarget = [s.pos[0], s.pos[1] + carH * 0.7, s.pos[2]];
        this.camFov = M.damp(this.camFov, 55, 6, dt);
      }
    }

    _loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.time += dt;

      const biome = T.BIOMES[this.biomeIdx];
      const mergedInput = {
        up: this.keys.up || this.virtualKeys.up,
        down: this.keys.down || this.virtualKeys.down,
        left: this.keys.left || this.virtualKeys.left,
        right: this.keys.right || this.virtualKeys.right,
        handbrake: this.keys.handbrake || this.virtualKeys.handbrake,
        boost: this.keys.boost || this.virtualKeys.boost
      };

      if (!this.inGarage) {
        const launchHold = this.race.isLaunchLocked();
        this.physics.step(dt, mergedInput, this.stats, this.cfg, this.time, launchHold);
        const events = this.physics.consumeEvents();
        for (const ev of events) {
          this.score += ev.points || 0;
          this.ui.showStuntToast(ev.label, ev.points, ev.color);
        }
        this.race.step(dt, this.physics, this.stats, this.cfg, this.time);
        this.ui.updateHUD(this.physics.state, this.stats, this.cfg, this);
      }

      const s = this.physics.state;
      const driftRatio = s.drifting ? 0.85 : 0.0;
      const thr = (mergedInput.up ? 1 : 0) - (mergedInput.down ? 1 : 0);
      T.Audio.updateDrive(s.rpmNorm, thr, s.speed, driftRatio, s.surface, s.boosting, this.inGarage);

      this.renderer.updateParticles(dt, s.pos, biome, this.world.campfirePos);
      this._updateCamera(dt);

      this.renderer.render({
        camPos: this.camPos,
        camTarget: this.camTarget,
        fovDeg: this.camFov,
        biome,
        time: this.time,
        carState: s,
        cfg: this.cfg,
        stats: this.stats,
        world: this.world,
        headlightsOn: this._areHeadlightsOn(),
        activeCheckpointIdx: this.race.playerCheckpoint,
        raceActive: this.race.active && !this.inGarage,
        aiRacers: this.race.aiRacers
      });

      requestAnimationFrame((t) => this._loop(t));
    }
  }

  let started = false;
  function bootGame() {
    if (started || !T.Renderer || document.readyState === 'loading') return;
    started = true;
    try {
      window.timberlineGame = new TimberlineGame();
    } catch (err) {
      const el = document.getElementById('webgl-fallback');
      if (el) {
        el.classList.remove('hidden');
        el.textContent = 'Unable to start 3D graphics: ' + err.message;
      }
      console.error(err);
    }
  }
  window.addEventListener('DOMContentLoaded', bootGame);
  window.addEventListener('timberline-renderer-ready', bootGame);
  bootGame();
})(window.Timberline);
