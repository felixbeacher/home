import * as THREE from '../vendor/three.module.min.js';
import { audio } from './audio.js';
import { AlpineWorld, WorldParticles, Snowfall3D } from './world.js';
import { FirstPersonViewmodels } from './viewmodels.js';
import { Act1Climb3D } from './act1_climb.js';
import { Act2Snipe3D } from './act2_snipe.js';
import { Act3Ski3D } from './act3_ski.js';

class WhitePeak3DGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.state = 'title'; // 'title' | 'playing' | 'paused' | 'failed' | 'victory'
    this.currentActNum = 1;
    this.score = 0;
    this.stats = this._freshStats();

    this.keys = {};
    this.mouseRightDown = false;
    this.pointerLocked = false;
    this.lastMouseX = null;
    this.lastMouseY = null;

    this.shakeAmt = 0;
    this.bannerTimer = 0;
    this.radioTimer = 0;
    this.hitMarkerTimer = 0;
    this.damageFlashTimer = 0;
    this.titleTime = 0;
    this.lastFrame = performance.now();

    this._cacheDOM();
    this._initThree();
    this._initWorld();
    this._bindEvents();
    this._resize();

    // Expose cleanly for automated verification / inspection
    window.WhitePeak3D = this;
    requestAnimationFrame(t => this._loop(t));
  }

  _freshStats() {
    return {
      climbTime: null,
      snipeNote: 'SKIPPED',
      kills: 0,
      backflips: 0,
      spins360: 0,
      trickshots: 0
    };
  }

  _cacheDOM() {
    this.el = {
      hudTop: document.getElementById('hud-top'),
      hudSecondary: document.getElementById('hud-secondary'),
      actBadge: document.getElementById('hud-act-badge'),
      actName: document.getElementById('hud-act-name'),
      objective: document.getElementById('hud-objective'),
      progressLabel: document.getElementById('hud-progress-label'),
      progressValue: document.getElementById('hud-progress-value'),
      progressFill: document.getElementById('hud-progress-fill'),
      score: document.getElementById('hud-score'),
      vitalLabel: document.getElementById('hud-vital-label'),
      healthFill: document.getElementById('hud-health-fill'),
      controls: document.getElementById('hud-controls'),

      panelClimb: document.getElementById('panel-climb'),
      panelSnipe: document.getElementById('panel-snipe'),
      panelSki: document.getElementById('panel-ski'),

      axeLeft: document.getElementById('axe-left-tag'),
      axeRight: document.getElementById('axe-right-tag'),

      snipeZoom: document.getElementById('snipe-zoom-val'),
      snipeBreath: document.getElementById('snipe-breath-fill'),
      snipeTarget: document.getElementById('snipe-target-status'),

      skiAmmoDots: document.getElementById('ski-ammo-dots'),
      skiSpeed: document.getElementById('ski-speed-val'),
      skiPursuers: document.getElementById('ski-pursuers-val'),

      crosshair: document.getElementById('fps-crosshair'),
      hitMarker: document.getElementById('hit-marker'),
      scopeOverlay: document.getElementById('scope-overlay'),
      scopeRng: document.getElementById('scope-rng'),
      scopeMag: document.getElementById('scope-mag'),
      scopeBreathTag: document.getElementById('scope-breath-tag'),
      scopeBoltTag: document.getElementById('scope-bolt-tag'),
      scopeScanPill: document.getElementById('scope-scan-pill'),
      scopeCenterDot: document.getElementById('scope-center-dot'),

      interactPrompt: document.getElementById('interact-prompt'),
      interactText: document.getElementById('interact-text'),
      airTrickHint: document.getElementById('air-trick-hint'),
      pursuerRadar: document.getElementById('pursuer-radar'),
      lockHint: document.getElementById('lock-hint'),
      calloutStack: document.getElementById('callout-stack'),

      fxDamage: document.getElementById('fx-damage'),
      fxBoost: document.getElementById('fx-boost'),

      radioToast: document.getElementById('radio-toast'),
      radioSender: document.getElementById('radio-sender'),
      radioText: document.getElementById('radio-text'),

      actBanner: document.getElementById('act-banner'),
      bannerKicker: document.getElementById('banner-kicker'),
      bannerTitle: document.getElementById('banner-title'),
      bannerSubtitle: document.getElementById('banner-subtitle'),

      screenTitle: document.getElementById('screen-title'),
      screenPause: document.getElementById('screen-pause'),
      screenFail: document.getElementById('screen-fail'),
      screenVictory: document.getElementById('screen-victory'),

      failTitle: document.getElementById('fail-title'),
      failDesc: document.getElementById('fail-desc'),

      debriefRank: document.getElementById('debrief-rank'),
      debriefRankTitle: document.getElementById('debrief-rank-title'),
      debriefTotalScore: document.getElementById('debrief-total-score'),
      debriefClimbTime: document.getElementById('debrief-climb-time'),
      debriefSnipeNote: document.getElementById('debrief-snipe-note'),
      debriefKills: document.getElementById('debrief-kills'),
      debriefBackflips: document.getElementById('debrief-backflips'),
      debrief360s: document.getElementById('debrief-360s'),
      debriefTrickshots: document.getElementById('debrief-trickshots'),

      btnMute: document.getElementById('btn-mute'),
      btnPause: document.getElementById('btn-pause')
    };
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xbcd8eb, 0.0016);

    this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 2200);
    this.scene.add(this.camera);

    // Photorealistic High-Altitude Alpine Winter Lighting!
    const hemi = new THREE.HemisphereLight(0xcbe8ff, 0x3b5875, 0.92);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff4e0, 2.25);
    this.sunLight.position.set(-95, 145, 75);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 420;
    const d = 125;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight, this.sunLight.target);

    // Cool glacial fill backlight so snow shadows have crisp alpine blue tint
    const rim = new THREE.DirectionalLight(0x7ac5f5, 0.52);
    rim.position.set(80, 45, -120);
    this.scene.add(rim);
  }

  _initWorld() {
    this.world = new AlpineWorld(this.scene);
    this.particles = new WorldParticles(this.scene);
    this.snowfall = new Snowfall3D(this.scene, 2000);
    this.vm = new FirstPersonViewmodels(this.camera);

    this.acts = {
      1: new Act1Climb3D(this),
      2: new Act2Snipe3D(this),
      3: new Act3Ski3D(this)
    };

    // Start title flyover looking at the snowy summit & Outpost K-7 valley
    this.world.setActiveRegion(2);
    this.vm.setMode('none');
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      this.el.lockHint.classList.toggle('hidden', this.pointerLocked || this.state !== 'playing');
    });

    window.addEventListener('mousemove', e => {
      if (this.state !== 'playing') return;
      let dx = 0, dy = 0;
      if (this.pointerLocked) {
        dx = e.movementX || 0;
        dy = e.movementY || 0;
      } else {
        if (this.lastMouseX !== null) {
          dx = e.clientX - this.lastMouseX;
          dy = e.clientY - this.lastMouseY;
        }
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
      const act = this.acts[this.currentActNum];
      if (act && act.onMouseMove) act.onMouseMove(dx, dy);
    });

    this.canvas.addEventListener('mousedown', e => {
      audio.init();
      if (this.state !== 'playing') return;
      if (!this.pointerLocked && this.canvas.requestPointerLock) {
        try { this.canvas.requestPointerLock(); } catch (_) {}
      }
      if (e.button === 2) this.mouseRightDown = true;
      const act = this.acts[this.currentActNum];
      if (act && act.onMouseDown) act.onMouseDown(e.button);
    });

    window.addEventListener('mouseup', e => {
      if (e.button === 2) this.mouseRightDown = false;
    });

    this.canvas.addEventListener('wheel', e => {
      if (this.state !== 'playing') return;
      const act = this.acts[this.currentActNum];
      if (act && act.onWheel) {
        e.preventDefault();
        act.onWheel(e.deltaY);
      }
    }, { passive: false });

    window.addEventListener('keydown', e => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (this.state === 'playing') e.preventDefault();
      }
      const already = !!this.keys[e.code];
      this.keys[e.code] = true;

      if (e.code === 'KeyM') {
        this._toggleMute();
        return;
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === 'playing') this.pauseGame();
        else if (this.state === 'paused') this.resumeGame();
        return;
      }

      if (this.state === 'playing' && !already) {
        audio.init();
        const act = this.acts[this.currentActNum];
        if (act && act.onKeyDown) act.onKeyDown(e.code);
      }
    });

    window.addEventListener('keyup', e => {
      this.keys[e.code] = false;
    });

    // Buttons
    document.getElementById('btn-start-mission').addEventListener('click', () => {
      audio.init();
      this.startNewMission(1);
    });

    document.querySelectorAll('.stage-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.init();
        this.startNewMission(parseInt(btn.getAttribute('data-act'), 10));
      });
    });

    this.el.btnMute.addEventListener('click', () => this._toggleMute());
    this.el.btnPause.addEventListener('click', () => {
      if (this.state === 'playing') this.pauseGame();
      else if (this.state === 'paused') this.resumeGame();
    });

    document.getElementById('btn-resume').addEventListener('click', () => this.resumeGame());
    document.getElementById('btn-restart-act').addEventListener('click', () => this.startAct(this.currentActNum));
    document.getElementById('btn-back-title').addEventListener('click', () => this.showTitle());

    document.getElementById('btn-retry-act').addEventListener('click', () => this.startAct(this.currentActNum));
    document.getElementById('btn-fail-title').addEventListener('click', () => this.showTitle());

    document.getElementById('btn-play-again').addEventListener('click', () => this.startNewMission(1));
    document.getElementById('btn-replay-ski').addEventListener('click', () => this.startNewMission(3));
    document.getElementById('btn-victory-title').addEventListener('click', () => this.showTitle());
  }

  _resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _toggleMute() {
    audio.init();
    const muted = audio.toggleMute();
    this.el.btnMute.textContent = muted ? '🔇' : '🔊';
  }

  _requestLock() {
    if (this.canvas.requestPointerLock) {
      try { this.canvas.requestPointerLock(); } catch (_) {}
    }
  }

  _exitLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }
  }

  startNewMission(actNum = 1) {
    this.score = 0;
    this.stats = this._freshStats();
    this.el.score.textContent = '0';
    this.startAct(actNum);
  }

  startAct(actNum, opts = {}) {
    this.currentActNum = actNum;
    this.state = 'playing';
    this.keys = {};
    this.mouseRightDown = false;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.particles.clear();

    this._hideAllScreens();
    this.el.hudTop.classList.remove('hidden');
    this.el.hudSecondary.classList.remove('hidden');
    this.el.airTrickHint.classList.add('hidden');
    this.el.pursuerRadar.classList.add('hidden');
    this.el.interactPrompt.classList.add('hidden');
    this.el.scopeOverlay.classList.add('hidden');
    this.el.fxBoost.style.opacity = '0';

    this.acts[actNum].enter(opts);
    this._requestLock();
  }

  showTitle() {
    this._exitLock();
    this.state = 'title';
    this._hideAllScreens();
    this.el.hudTop.classList.add('hidden');
    this.el.hudSecondary.classList.add('hidden');
    this.el.radioToast.classList.add('hidden');
    this.el.actBanner.classList.add('hidden');
    this.el.crosshair.classList.add('hidden');
    this.el.scopeOverlay.classList.add('hidden');
    this.el.interactPrompt.classList.add('hidden');
    this.el.airTrickHint.classList.add('hidden');
    this.el.pursuerRadar.classList.add('hidden');
    this.el.lockHint.classList.add('hidden');
    this.el.screenTitle.classList.remove('hidden');
    this.world.setActiveRegion(2);
    this.vm.setMode('none');
    this.camera.fov = 68;
    this.camera.updateProjectionMatrix();
    audio.setWind(0.18, 300);
    audio.setSkiCarve(0, 0);
  }

  pauseGame() {
    this._exitLock();
    this.state = 'paused';
    this.el.lockHint.classList.add('hidden');
    this.el.screenPause.classList.remove('hidden');
    audio.setSkiCarve(0, 0);
  }

  resumeGame() {
    this.state = 'playing';
    this.el.screenPause.classList.add('hidden');
    this._requestLock();
  }

  failMission(title, desc) {
    this._exitLock();
    this.state = 'failed';
    this.el.crosshair.classList.add('hidden');
    this.el.scopeOverlay.classList.add('hidden');
    this.el.lockHint.classList.add('hidden');
    this.el.failTitle.textContent = title;
    this.el.failDesc.textContent = desc;
    this.el.screenFail.classList.remove('hidden');
  }

  completeMission() {
    this._exitLock();
    this.state = 'victory';
    this._hideAllScreens();
    this.el.hudTop.classList.add('hidden');
    this.el.hudSecondary.classList.add('hidden');
    this.el.radioToast.classList.add('hidden');
    this.el.crosshair.classList.add('hidden');
    this.el.scopeOverlay.classList.add('hidden');
    this.el.airTrickHint.classList.add('hidden');
    this.el.pursuerRadar.classList.add('hidden');
    this.el.lockHint.classList.add('hidden');

    let rank = 'B', title = 'ALPINE RECON OPERATOR';
    if (this.score >= 5200) { rank = 'S'; title = 'GHOST OF WHITE PEAK'; }
    else if (this.score >= 3400) { rank = 'A'; title = 'ELITE ARCTIC SNIPER'; }
    else if (this.score >= 1800) { rank = 'B'; title = 'MOUNTAIN COMMANDO'; }
    else { rank = 'C'; title = 'SURVIVOR OF OUTPOST K-7'; }

    this.el.debriefRank.textContent = rank;
    this.el.debriefRankTitle.textContent = title;
    this.el.debriefTotalScore.textContent = this.score.toLocaleString();
    this.el.debriefClimbTime.textContent = this.stats.climbTime !== null
      ? `${this.stats.climbTime.toFixed(1)}s`
      : 'DIRECT DEPLOY';
    this.el.debriefSnipeNote.textContent = this.stats.snipeNote;
    this.el.debriefKills.textContent = String(this.stats.kills);
    this.el.debriefBackflips.textContent = String(this.stats.backflips);
    this.el.debrief360s.textContent = String(this.stats.spins360);
    this.el.debriefTrickshots.textContent = String(this.stats.trickshots);

    this.el.screenVictory.classList.remove('hidden');
  }

  _hideAllScreens() {
    this.el.screenTitle.classList.add('hidden');
    this.el.screenPause.classList.add('hidden');
    this.el.screenFail.classList.add('hidden');
    this.el.screenVictory.classList.add('hidden');
  }

  // =====================================
  // HUD & FX HELPERS
  // =====================================
  addScore(pts) {
    this.score += Math.round(pts);
    this.el.score.textContent = this.score.toLocaleString();
  }

  addShake(amount) {
    this.shakeAmt = Math.min(0.45, Math.max(this.shakeAmt, amount));
  }

  flashDamage() {
    this.damageFlashTimer = 0.35;
    this.el.fxDamage.style.opacity = '1';
  }

  setBoostFX(active) {
    this.el.fxBoost.style.opacity = active ? '1' : '0';
  }

  flashHitMarker() {
    this.hitMarkerTimer = 0.16;
    this.el.hitMarker.classList.remove('hidden');
  }

  showCrosshair(visible) {
    this.el.crosshair.classList.toggle('hidden', !visible);
  }

  setScopeOverlay(visible) {
    this.el.scopeOverlay.classList.toggle('hidden', !visible);
  }

  showInteractPrompt(visible, text = '') {
    this.el.interactPrompt.classList.toggle('hidden', !visible);
    if (text) this.el.interactText.textContent = text;
  }

  setAirTrickHint(visible) {
    this.el.airTrickHint.classList.toggle('hidden', !visible);
  }

  setPursuerRadar(visible, text = '') {
    this.el.pursuerRadar.classList.toggle('hidden', !visible);
    if (text) this.el.pursuerRadar.textContent = text;
  }

  setObjective(text) {
    this.el.objective.textContent = text;
  }

  showCallout(text, color = '#ffffff') {
    const div = document.createElement('div');
    div.className = 'callout-item';
    div.style.color = color;
    div.textContent = text;
    this.el.calloutStack.appendChild(div);
    setTimeout(() => div.remove(), 1400);
  }

  setHUD(cfg) {
    this.el.actBadge.textContent = cfg.actBadge;
    this.el.actName.textContent = cfg.actName;
    this.el.objective.textContent = cfg.objective;
    this.el.progressLabel.textContent = cfg.progressLabel;
    this.el.vitalLabel.textContent = cfg.vitalLabel;

    this.el.panelClimb.classList.toggle('hidden', cfg.panel !== 'climb');
    this.el.panelSnipe.classList.toggle('hidden', cfg.panel !== 'snipe');
    this.el.panelSki.classList.toggle('hidden', cfg.panel !== 'ski');

    this.el.controls.innerHTML = cfg.controls
      .map(([k, label]) => `<span class="ctrl-item"><span class="kbd">${k}</span> ${label}</span>`)
      .join('');
  }

  updateProgress(pct, text) {
    this.el.progressFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    this.el.progressValue.textContent = text;
  }

  updateHealth(pct) {
    const p = Math.max(0, Math.min(100, pct));
    this.el.healthFill.style.width = `${p}%`;
    if (p > 55) this.el.healthFill.style.background = 'linear-gradient(90deg, #43d67d, #8ef5b3)';
    else if (p > 25) this.el.healthFill.style.background = 'linear-gradient(90deg, #f5b942, #ffe08a)';
    else this.el.healthFill.style.background = 'linear-gradient(90deg, #ff4757, #ff8590)';
  }

  updateClimbUI(nextSide) {
    this.el.axeLeft.classList.toggle('active', nextSide === 'left');
    this.el.axeRight.classList.toggle('active', nextSide === 'right');
  }

  updateSnipeUI(zoomText, breathPct, statusText, statusMode) {
    this.el.snipeZoom.textContent = zoomText;
    this.el.snipeBreath.style.width = `${Math.max(0, Math.min(100, breathPct))}%`;
    this.el.snipeTarget.textContent = statusText;
    this.el.snipeTarget.className = 'snipe-target-box' + (statusMode ? ` ${statusMode}` : '');
  }

  updateScopeHUD({ rng, mag, steady, bolting, scanTarget, scanProgress }) {
    this.el.scopeRng.textContent = rng;
    this.el.scopeMag.textContent = mag;
    this.el.scopeBreathTag.textContent = steady ? 'BREATH STEADY' : 'HOLD [SHIFT] STEADY';
    this.el.scopeBreathTag.style.color = steady ? '#6ce3ff' : '#f5b942';
    this.el.scopeCenterDot.setAttribute('fill', steady ? '#6ce3ff' : '#ff4757');
    this.el.scopeBoltTag.classList.toggle('hidden', !bolting);

    if (scanTarget) {
      this.el.scopeScanPill.classList.remove('hidden');
      const done = scanProgress >= 1 || scanTarget.scanned;
      if (!done) {
        this.el.scopeScanPill.className = 'scope-scan-pill';
        this.el.scopeScanPill.textContent = `SCANNING TARGET... ${Math.round(scanProgress * 100)}%`;
      } else if (scanTarget.isSpy) {
        this.el.scopeScanPill.className = 'scope-scan-pill spy';
        this.el.scopeScanPill.textContent = '★ TARGET CONFIRMED: ENEMY SPY "VIPER"';
      } else {
        this.el.scopeScanPill.className = 'scope-scan-pill guard';
        this.el.scopeScanPill.textContent = `${scanTarget.name} — NON-TARGET`;
      }
    } else {
      this.el.scopeScanPill.classList.add('hidden');
    }
  }

  updateSkiUI(ammo, maxAmmo, reloading, speedKmh, pursuerCount) {
    if (reloading) {
      this.el.skiAmmoDots.innerHTML = '<span class="ammo-reloading">RELOADING PISTOL...</span>';
    } else {
      let html = '';
      for (let i = 0; i < maxAmmo; i++) {
        html += `<span class="ammo-pip${i >= ammo ? ' spent' : ''}"></span>`;
      }
      this.el.skiAmmoDots.innerHTML = html;
    }
    this.el.skiSpeed.textContent = `${speedKmh} KM/H`;
    this.el.skiPursuers.textContent = pursuerCount > 0 ? `${pursuerCount} CHASING` : 'CLEAR — CARVE DOWN!';
    this.el.skiPursuers.classList.toggle('accent-red', pursuerCount > 0);
  }

  showBanner(kicker, title, subtitle) {
    this.el.bannerKicker.textContent = kicker;
    this.el.bannerTitle.textContent = title;
    this.el.bannerSubtitle.textContent = subtitle;
    this.el.actBanner.classList.remove('hidden');
    this.bannerTimer = 2.4;
  }

  showRadio(sender, text) {
    this.el.radioSender.textContent = sender;
    this.el.radioText.textContent = text;
    this.el.radioToast.classList.remove('hidden');
    this.radioTimer = 6.5;
    audio.playRadioBeep();
  }

  // =====================================
  // MAIN 60FPS 3D GAME LOOP
  // =====================================
  _loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.el.actBanner.classList.add('hidden');
    }
    if (this.radioTimer > 0) {
      this.radioTimer -= dt;
      if (this.radioTimer <= 0) this.el.radioToast.classList.add('hidden');
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.el.hitMarker.classList.add('hidden');
    }
    if (this.damageFlashTimer > 0) {
      this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
      this.el.fxDamage.style.opacity = String(this.damageFlashTimer * 2.6);
    }

    if (this.state === 'title') {
      this.titleTime += dt;
      // Scenic live 3D alpine flyover looking over the summit snow ridge & Outpost K-7!
      const ang = Math.sin(this.titleTime * 0.14) * 0.32;
      this.camera.position.set(Math.sin(ang) * 18, 63 + Math.sin(this.titleTime * 0.4) * 1.4, -2);
      this.camera.lookAt(0, 14, -155);
      this.world.updateAmbient(dt, this.titleTime, false);
      this.snowfall.update(dt, this.camera.position, 2.5, 1.0);
    } else if (this.state === 'playing') {
      const act = this.acts[this.currentActNum];
      act.update(dt);
      this.particles.update(dt);

      // Subtle 3D camera shake impulse
      if (this.shakeAmt > 0.002) {
        this.camera.position.x += (Math.random() - 0.5) * this.shakeAmt;
        this.camera.position.y += (Math.random() - 0.5) * this.shakeAmt;
        this.shakeAmt *= Math.exp(-12 * dt);
      }

      const windZ = this.currentActNum === 3 ? 16 : 1.5;
      this.snowfall.update(dt, this.camera.position, 2.4, windZ);
    }

    // Keep sky dome & directional sunlight shadow frustum centered around player!
    this.world.skyDome.position.copy(this.camera.position);
    this.sunLight.position.set(
      this.camera.position.x - 85,
      this.camera.position.y + 135,
      this.camera.position.z + 70
    );
    this.sunLight.target.position.copy(this.camera.position);

    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(t => this._loop(t));
  }
}

function boot() {
  if (!window.WhitePeak3D) {
    new WhitePeak3DGame();
  }
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
