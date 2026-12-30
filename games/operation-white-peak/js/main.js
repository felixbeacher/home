window.WhitePeak = window.WhitePeak || {};

(function (WP) {
  const { ScreenShake, clamp } = WP.utils;
  const { SnowField, drawTitleBackdrop } = WP.renderer;

  class WhitePeakGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.dpr = 1;

      this.state = 'title'; // 'title' | 'playing' | 'paused' | 'failed' | 'victory'
      this.currentActNum = 1;
      this.score = 0;
      this.stats = this._freshStats();

      this.keys = {};
      this.mouse = { x: this.w * 0.5, y: this.h * 0.5, down: false };
      this.shake = new ScreenShake();
      this.snow = new SnowField(150);

      this.titleTime = 0;
      this.bannerTimer = 0;
      this.radioTimer = 0;
      this.lastFrame = performance.now();

      this.acts = {
        1: new WP.Act1Climb(this),
        2: new WP.Act2Snipe(this),
        3: new WP.Act3Ski(this)
      };

      this._cacheDOM();
      this._bindEvents();
      this._resize();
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

        climbStamina: document.getElementById('climb-stamina-fill'),
        axeLeft: document.getElementById('axe-left-tag'),
        axeRight: document.getElementById('axe-right-tag'),

        snipeWind: document.getElementById('snipe-wind-val'),
        snipeZoom: document.getElementById('snipe-zoom-val'),
        snipeBreath: document.getElementById('snipe-breath-fill'),
        snipeTarget: document.getElementById('snipe-target-status'),

        skiAmmoDots: document.getElementById('ski-ammo-dots'),
        skiSpeed: document.getElementById('ski-speed-val'),
        skiPursuers: document.getElementById('ski-pursuers-val'),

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

    _bindEvents() {
      window.addEventListener('resize', () => this._resize());

      // Prevent context menu on canvas so Right-Click scopes cleanly in Act 2
      this.canvas.addEventListener('contextmenu', e => e.preventDefault());

      this.canvas.addEventListener('mousemove', e => {
        const rect = this.canvas.getBoundingClientRect();
        const nx = e.clientX - rect.left;
        const ny = e.clientY - rect.top;
        const dx = nx - this.mouse.x;
        const dy = ny - this.mouse.y;
        this.mouse.x = nx;
        this.mouse.y = ny;
        if (this.state === 'playing') {
          const act = this.acts[this.currentActNum];
          if (act.onMouseMove) act.onMouseMove(dx, dy, this.w, this.h);
        }
      });

      this.canvas.addEventListener('mousedown', e => {
        WP.audio.init();
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = e.clientX - rect.left;
        this.mouse.y = e.clientY - rect.top;
        this.mouse.down = true;
        if (this.state === 'playing') {
          const act = this.acts[this.currentActNum];
          if (act.onMouseDown) act.onMouseDown(e.button, this.w, this.h);
        }
      });

      window.addEventListener('mouseup', () => {
        this.mouse.down = false;
      });

      this.canvas.addEventListener('wheel', e => {
        if (this.state === 'playing') {
          const act = this.acts[this.currentActNum];
          if (act.onWheel) {
            e.preventDefault();
            act.onWheel(e.deltaY);
          }
        }
      }, { passive: false });

      window.addEventListener('keydown', e => {
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          if (this.state === 'playing') e.preventDefault();
        }
        const alreadyDown = !!this.keys[e.code];
        this.keys[e.code] = true;

        if (e.code === 'KeyM') {
          this._toggleMute();
          return;
        }
        if (e.code === 'Escape') {
          if (this.state === 'playing') this.pauseGame();
          else if (this.state === 'paused') this.resumeGame();
          return;
        }

        if (this.state === 'playing' && !alreadyDown) {
          WP.audio.init();
          const act = this.acts[this.currentActNum];
          if (act.onKeyDown) act.onKeyDown(e.code, this.w, this.h);
        }
      });

      window.addEventListener('keyup', e => {
        this.keys[e.code] = false;
      });

      // UI Buttons
      document.getElementById('btn-start-mission').addEventListener('click', () => {
        WP.audio.init();
        this.startNewMission(1);
      });

      document.querySelectorAll('.stage-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          WP.audio.init();
          const actNum = parseInt(btn.getAttribute('data-act'), 10);
          this.startNewMission(actNum);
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
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.w * this.dpr);
      this.canvas.height = Math.floor(this.h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    _toggleMute() {
      WP.audio.init();
      const muted = WP.audio.toggleMute();
      this.el.btnMute.textContent = muted ? '🔇' : '🔊';
    }

    startNewMission(startActNum = 1) {
      this.score = 0;
      this.stats = this._freshStats();
      this.el.score.textContent = '0';
      this.startAct(startActNum);
    }

    startAct(actNum) {
      this.currentActNum = actNum;
      this.state = 'playing';
      this._hideAllScreens();
      this.el.hudTop.classList.remove('hidden');
      this.el.hudSecondary.classList.remove('hidden');
      this.keys = {};
      this.acts[actNum].enter();
    }

    showTitle() {
      this.state = 'title';
      this._hideAllScreens();
      this.el.hudTop.classList.add('hidden');
      this.el.hudSecondary.classList.add('hidden');
      this.el.radioToast.classList.add('hidden');
      this.el.actBanner.classList.add('hidden');
      this.el.screenTitle.classList.remove('hidden');
      WP.audio.setWind(0.18, 300);
    }

    pauseGame() {
      this.state = 'paused';
      this.el.screenPause.classList.remove('hidden');
    }

    resumeGame() {
      this.state = 'playing';
      this.el.screenPause.classList.add('hidden');
    }

    failMission(title, desc) {
      this.state = 'failed';
      this.el.failTitle.textContent = title;
      this.el.failDesc.textContent = desc;
      this.el.screenFail.classList.remove('hidden');
    }

    completeMission() {
      this.state = 'victory';
      this._hideAllScreens();
      this.el.hudTop.classList.add('hidden');
      this.el.hudSecondary.classList.add('hidden');
      this.el.radioToast.classList.add('hidden');

      // Calculate Military Rank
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

    addScore(pts) {
      this.score += Math.round(pts);
      this.el.score.textContent = this.score.toLocaleString();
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
      this.el.progressFill.style.width = `${clamp(pct, 0, 100)}%`;
      this.el.progressValue.textContent = text;
    }

    updateHealth(pct) {
      const p = clamp(pct, 0, 100);
      this.el.healthFill.style.width = `${p}%`;
      if (p > 55) {
        this.el.healthFill.style.background = 'linear-gradient(90deg, #43d67d, #8ef5b3)';
      } else if (p > 25) {
        this.el.healthFill.style.background = 'linear-gradient(90deg, #f5b942, #ffe08a)';
      } else {
        this.el.healthFill.style.background = 'linear-gradient(90deg, #ff4757, #ff8590)';
      }
    }

    updateClimbUI(stamina, nextHand) {
      this.el.climbStamina.style.width = `${clamp(stamina, 0, 100)}%`;
      this.el.climbStamina.style.background = stamina > 35
        ? 'linear-gradient(90deg, #52d7ff, #9df7ff)'
        : 'linear-gradient(90deg, #ff5f6d, #ffc371)';
      this.el.axeLeft.classList.toggle('active', nextHand === 'left');
      this.el.axeRight.classList.toggle('active', nextHand === 'right');
    }

    updateSnipeUI(windText, zoomText, breathPct, statusText, statusMode) {
      this.el.snipeWind.textContent = windText;
      this.el.snipeZoom.textContent = zoomText;
      this.el.snipeBreath.style.width = `${clamp(breathPct, 0, 100)}%`;
      this.el.snipeTarget.textContent = statusText;
      this.el.snipeTarget.className = 'snipe-target-box' + (statusMode ? ` ${statusMode}` : '');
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
      this.el.skiPursuers.textContent = pursuerCount > 0
        ? `${pursuerCount} ON TAIL`
        : 'CLEAR — KEEP SKIING';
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
      this.radioTimer = 6.2;
      WP.audio.playRadioBeep();
    }

    _loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;

      // Update UI toast timers
      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) this.el.actBanner.classList.add('hidden');
      }
      if (this.radioTimer > 0) {
        this.radioTimer -= dt;
        if (this.radioTimer <= 0) this.el.radioToast.classList.add('hidden');
      }

      this.shake.update(dt);

      if (this.state === 'title') {
        this.titleTime += dt;
        this.snow.update(dt, 0.08, 0.85);
        drawTitleBackdrop(this.ctx, this.w, this.h, this.titleTime, this.snow);
      } else {
        const act = this.acts[this.currentActNum];
        if (this.state === 'playing') {
          const snowWind = this.currentActNum === 3 ? -0.35 : (this.currentActNum === 2 ? act.windKnots * 0.025 : 0.1);
          this.snow.update(dt, snowWind, this.currentActNum === 3 ? 1.8 : 1.0);
          act.update(dt, this.w, this.h);
        }
        this.ctx.save();
        this.ctx.translate(this.shake.ox, this.shake.oy);
        act.draw(this.ctx, this.w, this.h);
        this.ctx.restore();
      }

      requestAnimationFrame(t => this._loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    WP.game = new WhitePeakGame();
  });
})(window.WhitePeak);
