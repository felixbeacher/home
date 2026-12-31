// Timberline Drive - Interactive Garage Customizer, Live HUD, Minimap & Stunt Feed
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  const V = T.Vehicles;

  class UIController {
    constructor(callbacks) {
      this.cb = callbacks;
      this.activeTab = 'vehicles';
      this.minimapCanvas = document.getElementById('minimap-canvas');
      this.minimapCtx = this.minimapCanvas ? this.minimapCanvas.getContext('2d') : null;
      this.stuntFeed = document.getElementById('stunt-feed');
      this._bindStaticControls();
    }

    _bindStaticControls() {
      const bindClick = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', fn);
      };

      bindClick('btn-drive-roam', () => { T.Audio.playUIClick(660); this.cb.onStartDrive(false); });
      bindClick('btn-drive-race', () => { T.Audio.playUIClick(720); this.cb.onStartDrive(true); });
      bindClick('btn-open-garage', () => { T.Audio.playUIClick(520); this.cb.onOpenGarage(); });
      bindClick('btn-cycle-biome', () => { T.Audio.playUIClick(580); this.cb.onCycleBiome(); });
      bindClick('btn-garage-biome', () => { T.Audio.playUIClick(580); this.cb.onCycleBiome(); });
      bindClick('btn-cycle-cam', () => { T.Audio.playUIClick(540); this.cb.onCycleCamera(); });
      bindClick('btn-toggle-mode', () => { T.Audio.playUIClick(620); this.cb.onToggleMode(); });
      bindClick('btn-toggle-lights', () => { T.Audio.playUIClick(560); this.cb.onToggleLights(); });
      bindClick('btn-reset-car', () => { T.Audio.playUIClick(460); this.cb.onResetCar(); });
      bindClick('btn-horn', () => { this.cb.onHorn(); });
      bindClick('btn-mute', () => { this.cb.onToggleMute(); });
      bindClick('btn-garage-mute', () => { this.cb.onToggleMute(); });
      bindClick('btn-randomize', () => { T.Audio.playUIClick(740); this.cb.onRandomize(); });
      bindClick('btn-reset-build', () => { T.Audio.playUIClick(440); this.cb.onResetBuild(); });
      bindClick('btn-race-again', () => { T.Audio.playUIClick(720); if (this.cb.onRaceAgain) this.cb.onRaceAgain(); });
      bindClick('btn-next-track', () => { T.Audio.playUIClick(680); if (this.cb.onNextTrack) this.cb.onNextTrack(); });
      bindClick('btn-results-garage', () => { T.Audio.playUIClick(520); this.hideRaceResults(); this.cb.onOpenGarage(); });
      bindClick('btn-results-roam', () => { T.Audio.playUIClick(600); this.hideRaceResults(); this.cb.onStartDrive(false); });

      // Garage Race Track selector pills
      document.querySelectorAll('#track-selector .track-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          T.Audio.playUIClick(660);
          if (this.cb.onSelectTrack) this.cb.onSelectTrack(btn.dataset.track);
        });
      });

      // Garage tab buttons
      document.querySelectorAll('.garage-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          T.Audio.playUIClick(600);
          this.activeTab = btn.dataset.tab;
          document.querySelectorAll('.garage-tab-btn').forEach((b) => {
            b.classList.toggle('active', b.dataset.tab === this.activeTab);
          });
          this.cb.onRefreshGarage();
        });
      });

      // Touch / pointer on-screen drive buttons
      const touchMap = [
        ['touch-left', 'left'],
        ['touch-right', 'right'],
        ['touch-gas', 'up'],
        ['touch-brake', 'down'],
        ['touch-drift', 'handbrake'],
        ['touch-nitro', 'boost']
      ];
      touchMap.forEach(([id, key]) => {
        const el = document.getElementById(id);
        if (!el) return;
        const set = (val) => (e) => {
          e.preventDefault();
          this.cb.onVirtualInput(key, val);
        };
        el.addEventListener('pointerdown', set(true));
        el.addEventListener('pointerup', set(false));
        el.addEventListener('pointerleave', set(false));
        el.addEventListener('pointercancel', set(false));
      });
    }

    setMode(inGarage) {
      const garageEl = document.getElementById('garage-ui');
      const hudEl = document.getElementById('drive-hud');
      if (garageEl) garageEl.classList.toggle('hidden', !inGarage);
      if (hudEl) hudEl.classList.toggle('hidden', inGarage);
    }

    updateBiomeLabel(biomeName) {
      const a = document.getElementById('biome-label-hud');
      const b = document.getElementById('biome-label-garage');
      if (a) a.textContent = biomeName;
      if (b) b.textContent = biomeName;
    }

    updateMuteState(muted) {
      const txt = muted ? 'Sound Off' : 'Sound On';
      const a = document.getElementById('btn-mute');
      const b = document.getElementById('btn-garage-mute');
      if (a) a.textContent = muted ? 'Muted' : 'Audio';
      if (b) b.textContent = txt;
    }

    updateCameraLabel(camName) {
      const el = document.getElementById('cam-label-hud');
      if (el) el.textContent = camName;
    }

    updateModeLabel(raceActive) {
      const el = document.getElementById('mode-label-hud');
      if (el) el.textContent = raceActive ? 'Race Mode' : 'Free Roam';
      const raceBox = document.getElementById('race-panel');
      if (raceBox) raceBox.classList.toggle('hidden', !raceActive);
    }

    updateTrackSelector(trackId) {
      document.querySelectorAll('#track-selector .track-pill').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.track === trackId);
      });
    }

    showCountdown(text, isGo) {
      const el = document.getElementById('race-countdown');
      if (!el) return;
      if (!text) {
        el.classList.add('hidden');
        el.classList.remove('go');
        return;
      }
      el.textContent = text;
      el.classList.toggle('go', !!isGo);
      el.classList.remove('hidden');
      // Retrigger pop animation cleanly
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    }

    setWrongWay(show) {
      const el = document.getElementById('wrong-way-banner');
      if (el) el.classList.toggle('hidden', !show);
    }

    _ordinal(n) {
      const s = ['TH', 'ST', 'ND', 'RD'];
      const v = n % 100;
      return n + (s[(v - 20) % 10] || s[v] || s[0]);
    }

    showRaceResults(results, playerCfg, playerStats, bestRecord, isNewRecord) {
      const modal = document.getElementById('race-results-modal');
      if (!modal || !results) return;
      const kicker = document.getElementById('results-kicker');
      const title = document.getElementById('results-rank-title');
      const tot = document.getElementById('res-total-time');
      const best = document.getElementById('res-best-lap');
      const rec = document.getElementById('res-record');
      const list = document.getElementById('results-standings');

      const medal = results.rank === 1 ? '🏆 ' : (results.rank === 2 ? '🥈 ' : (results.rank === 3 ? '🥉 ' : ''));
      if (kicker) kicker.textContent = results.trackName + (isNewRecord ? ' · NEW TRACK RECORD!' : ' · FINISH');
      if (title) {
        title.textContent = medal + this._ordinal(results.rank) + ' PLACE!';
        title.style.color = results.rank === 1 ? '#fde047' : (results.rank <= 3 ? '#6ee7b7' : '#e2e8f0');
      }
      if (tot) tot.textContent = this._formatTime(results.totalTime);
      if (best) best.textContent = this._formatTime(results.bestLap);
      if (rec) rec.textContent = bestRecord ? this._formatTime(bestRecord) : '--:--';

      if (list) {
        list.innerHTML = '';
        const leaderTime = results.standings[0] ? results.standings[0].finishTime : results.totalTime;
        results.standings.forEach((row, idx) => {
          const el = document.createElement('div');
          el.className = 'res-row' + (row.isPlayer ? ' is-player' : '');
          const name = row.isPlayer ? ((playerCfg.plateText || 'YOU') + ' (YOU)') : row.name;
          const veh = row.isPlayer ? playerStats.vehicle.name : row.vehicleName;
          const col = row.isPlayer ? playerCfg.primaryColor : row.color;
          const timeStr = idx === 0
            ? this._formatTime(row.finishTime)
            : ('+' + Math.max(0.1, row.finishTime - leaderTime).toFixed(1) + 's');
          el.innerHTML =
            '<div class="res-left">' +
              '<span class="res-pos">' + (idx + 1) + '.</span>' +
              '<span class="res-dot" style="background:' + col + '"></span>' +
              '<span>' + name + ' <span class="res-veh">· ' + veh + '</span></span>' +
            '</div>' +
            '<span class="res-time">' + timeStr + '</span>';
          list.appendChild(el);
        });
      }
      modal.classList.remove('hidden');
    }

    hideRaceResults() {
      const modal = document.getElementById('race-results-modal');
      if (modal) modal.classList.add('hidden');
    }

    updateLightsState(on) {
      const el = document.getElementById('btn-toggle-lights');
      if (el) el.classList.toggle('active-pill', on);
    }

    // Render active Garage tab content + stats
    renderGarage(cfg, stats, saveData) {
      // Nameplate & stats
      const nameEl = document.getElementById('garage-car-name');
      const catEl = document.getElementById('garage-car-cat');
      const tagEl = document.getElementById('garage-car-tagline');
      const plateEl = document.getElementById('garage-plate-badge');
      const crushEl = document.getElementById('badge-log-crusher');

      if (nameEl) nameEl.textContent = stats.vehicle.name;
      if (catEl) catEl.textContent = stats.vehicle.category;
      if (tagEl) tagEl.textContent = stats.vehicle.tagline;
      if (plateEl) plateEl.textContent = (cfg.plateText || 'TIMBER-1').toUpperCase();
      if (crushEl) crushEl.classList.toggle('hidden', !stats.canCrushLogs);

      const setBar = (id, val) => {
        const bar = document.getElementById('stat-bar-' + id);
        const num = document.getElementById('stat-val-' + id);
        if (bar) bar.style.width = val + '%';
        if (num) num.textContent = val;
      };
      setBar('speed', stats.uiStats.speed);
      setBar('accel', stats.uiStats.accel);
      setBar('offroad', stats.uiStats.offroad);
      setBar('handling', stats.uiStats.handling);

      const body = document.getElementById('garage-tab-body');
      if (!body) return;
      body.innerHTML = '';

      if (this.activeTab === 'vehicles') {
        this._renderVehiclesTab(body, cfg);
      } else if (this.activeTab === 'paint') {
        this._renderPaintTab(body, cfg);
      } else if (this.activeTab === 'wheels') {
        this._renderWheelsTab(body, cfg);
      } else if (this.activeTab === 'body') {
        this._renderBodyTab(body, cfg);
      } else if (this.activeTab === 'tune') {
        this._renderTuneTab(body, cfg, saveData);
      }
    }

    _makeSection(parent, title) {
      const sec = document.createElement('div');
      sec.className = 'g-section';
      const h = document.createElement('div');
      h.className = 'g-section-title';
      h.textContent = title;
      sec.appendChild(h);
      parent.appendChild(sec);
      return sec;
    }

    _makePillGrid(parent, items, activeVal, onSelect) {
      const grid = document.createElement('div');
      grid.className = 'pill-grid';
      items.forEach((it) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'opt-pill' + (it.id === activeVal ? ' selected' : '');
        btn.textContent = it.label;
        btn.addEventListener('click', () => {
          T.Audio.playUIClick(620);
          onSelect(it.id);
        });
        grid.appendChild(btn);
      });
      parent.appendChild(grid);
    }

    _makeSwatches(parent, palette, activeHex, onSelect, allowCustom) {
      const row = document.createElement('div');
      row.className = 'swatch-row';
      palette.forEach((sw) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.title = sw.name;
        const val = sw.id !== undefined ? sw.id : sw.hex;
        btn.className = 'swatch-btn' + (val === activeHex ? ' selected' : '');
        if (sw.hex) {
          btn.style.background = sw.hex;
        } else {
          btn.classList.add('swatch-none');
          btn.textContent = '×';
        }
        btn.addEventListener('click', () => {
          T.Audio.playUIClick(640);
          onSelect(val);
        });
        row.appendChild(btn);
      });

      if (allowCustom) {
        const wrap = document.createElement('label');
        wrap.className = 'swatch-custom';
        wrap.title = 'Custom Color';
        const inp = document.createElement('input');
        inp.type = 'color';
        inp.value = activeHex || '#ffffff';
        inp.addEventListener('input', (e) => {
          onSelect(e.target.value);
        });
        wrap.appendChild(inp);
        const span = document.createElement('span');
        span.textContent = '+';
        wrap.appendChild(span);
        row.appendChild(wrap);
      }
      parent.appendChild(row);
    }

    _makeSlider(parent, label, min, max, step, val, formatFn, onChange) {
      const wrap = document.createElement('div');
      wrap.className = 'slider-row';
      const head = document.createElement('div');
      head.className = 'slider-head';
      const lbl = document.createElement('span');
      lbl.textContent = label;
      const out = document.createElement('span');
      out.className = 'slider-val';
      out.textContent = formatFn(val);
      head.appendChild(lbl);
      head.appendChild(out);

      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = min;
      inp.max = max;
      inp.step = step;
      inp.value = val;
      inp.className = 'g-slider';
      inp.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        out.textContent = formatFn(v);
        onChange(v);
      });

      wrap.appendChild(head);
      wrap.appendChild(inp);
      parent.appendChild(wrap);
    }

    _renderVehiclesTab(body, cfg) {
      const sec = this._makeSection(body, 'Choose Your Vehicle Class');
      const grid = document.createElement('div');
      grid.className = 'vehicle-grid';

      V.VEHICLES.forEach((veh) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'vehicle-card' + (veh.id === cfg.vehicleId ? ' selected' : '');
        card.innerHTML =
          '<div class="vc-top">' +
            '<span class="vc-dot" style="background:' + veh.defaults.primaryColor + '"></span>' +
            '<span class="vc-cat">' + veh.category + '</span>' +
          '</div>' +
          '<div class="vc-name">' + veh.name + '</div>' +
          '<div class="vc-desc">' + veh.tagline + '</div>';
        card.addEventListener('click', () => {
          T.Audio.playUIClick(680);
          this.cb.onSelectVehicle(veh.id);
        });
        grid.appendChild(card);
      });
      sec.appendChild(grid);
    }

    _renderPaintTab(body, cfg) {
      const s1 = this._makeSection(body, 'Primary Body Paint');
      this._makeSwatches(s1, V.PALETTES.primary, cfg.primaryColor, (c) => this.cb.onUpdateConfig({ primaryColor: c }), true);

      const s2 = this._makeSection(body, 'Secondary Accent & Stripes');
      this._makeSwatches(s2, V.PALETTES.accent, cfg.accentColor, (c) => this.cb.onUpdateConfig({ accentColor: c }), true);

      const s3 = this._makeSection(body, 'Paint Finish');
      this._makePillGrid(s3, V.OPTIONS.finish, cfg.finish, (id) => this.cb.onUpdateConfig({ finish: id }));

      const s4 = this._makeSection(body, 'Livery & Graphics');
      this._makePillGrid(s4, V.OPTIONS.livery, cfg.livery, (id) => this.cb.onUpdateConfig({ livery: id }));
    }

    _renderWheelsTab(body, cfg) {
      const s1 = this._makeSection(body, 'Rim Design');
      this._makePillGrid(s1, V.OPTIONS.rimStyle, cfg.rimStyle, (id) => this.cb.onUpdateConfig({ rimStyle: id }));

      const s2 = this._makeSection(body, 'Rim Finish Color');
      this._makeSwatches(s2, V.PALETTES.rims, cfg.rimColor, (c) => this.cb.onUpdateConfig({ rimColor: c }), true);

      const s3 = this._makeSection(body, 'Stance & Lift Kit');
      this._makeSlider(s3, 'Tire Size', 0.78, 1.45, 0.02, cfg.wheelScale || 1.0,
        (v) => Math.round(v * 100) + '%',
        (v) => this.cb.onUpdateConfig({ wheelScale: v }));

      this._makeSlider(s3, 'Suspension Lift', -0.20, 0.72, 0.02, cfg.liftOffset || 0.0,
        (v) => (v >= 0 ? '+' : '') + Math.round(v * 100) + ' cm',
        (v) => this.cb.onUpdateConfig({ liftOffset: v }));

      this._makeSlider(s3, 'Wheel Track / Widebody', 0.88, 1.28, 0.02, cfg.stanceWidth || 1.0,
        (v) => Math.round(v * 100) + '%',
        (v) => this.cb.onUpdateConfig({ stanceWidth: v }));
    }

    _renderBodyTab(body, cfg) {
      const s1 = this._makeSection(body, 'Rear Spoiler / Wing');
      this._makePillGrid(s1, V.OPTIONS.spoiler, cfg.spoiler, (id) => this.cb.onUpdateConfig({ spoiler: id }));

      const s2 = this._makeSection(body, 'Roof Gear & Forest Equipment');
      this._makePillGrid(s2, V.OPTIONS.roofGear, cfg.roofGear, (id) => this.cb.onUpdateConfig({ roofGear: id }));

      const s3 = this._makeSection(body, 'Front Bumper & Armor');
      this._makePillGrid(s3, V.OPTIONS.bumper, cfg.bumper, (id) => this.cb.onUpdateConfig({ bumper: id }));

      const s4 = this._makeSection(body, 'Engine & Exhaust');
      this._makePillGrid(s4, V.OPTIONS.exhaust, cfg.exhaust, (id) => this.cb.onUpdateConfig({ exhaust: id }));

      const s5 = this._makeSection(body, 'Neon Underglow');
      this._makeSwatches(s5, V.PALETTES.underglow, cfg.underglow || 'none', (c) => this.cb.onUpdateConfig({ underglow: c }), false);
    }

    _renderTuneTab(body, cfg, saveData) {
      const s1 = this._makeSection(body, 'Engine Performance Upgrade');
      this._makePillGrid(s1, V.OPTIONS.engineTier, cfg.engineTier || 0, (id) => this.cb.onUpdateConfig({ engineTier: id }));

      const s2 = this._makeSection(body, 'Chassis Handling Setup');
      this._makeSlider(s2, 'Suspension Softness', 0, 1, 0.05, cfg.suspensionTune !== undefined ? cfg.suspensionTune : 0.5,
        (v) => v < 0.35 ? 'Stiff Track' : (v > 0.65 ? 'Plush Off-Road' : 'Balanced'),
        (v) => this.cb.onUpdateConfig({ suspensionTune: v }));

      this._makeSlider(s2, 'Grip vs. Drift Bias', 0, 1, 0.05, cfg.driftBias !== undefined ? cfg.driftBias : 0.45,
        (v) => v < 0.35 ? 'Max Grip' : (v > 0.65 ? 'Drift Spec' : 'Balanced'),
        (v) => this.cb.onUpdateConfig({ driftBias: v }));

      const s3 = this._makeSection(body, 'Custom License Plate');
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.maxLength = 10;
      inp.className = 'plate-input';
      inp.value = cfg.plateText || 'TIMBER-1';
      inp.placeholder = 'FOREST-1';
      inp.addEventListener('input', (e) => {
        this.cb.onUpdateConfig({ plateText: e.target.value.toUpperCase() }, true);
      });
      s3.appendChild(inp);

      const s4 = this._makeSection(body, 'Saved Garage Presets');
      const slotList = document.createElement('div');
      slotList.className = 'preset-list';
      for (let i = 0; i < 3; i++) {
        const saved = saveData.slots && saveData.slots[i];
        const row = document.createElement('div');
        row.className = 'preset-row';
        const info = document.createElement('div');
        info.className = 'preset-info';
        if (saved) {
          const sv = V.getVehicleById(saved.vehicleId);
          info.innerHTML = '<span class="preset-dot" style="background:' + saved.primaryColor + '"></span>' +
            '<span>Slot ' + (i + 1) + ': ' + sv.name + '</span>';
        } else {
          info.innerHTML = '<span class="preset-empty">Slot ' + (i + 1) + ' — Empty</span>';
        }
        const actions = document.createElement('div');
        actions.className = 'preset-actions';
        const bSave = document.createElement('button');
        bSave.type = 'button';
        bSave.className = 'mini-btn';
        bSave.textContent = 'Save';
        bSave.addEventListener('click', () => {
          T.Audio.playUIClick(700);
          this.cb.onSaveSlot(i);
        });
        actions.appendChild(bSave);

        if (saved) {
          const bLoad = document.createElement('button');
          bLoad.type = 'button';
          bLoad.className = 'mini-btn primary';
          bLoad.textContent = 'Load';
          bLoad.addEventListener('click', () => {
            T.Audio.playUIClick(620);
            this.cb.onLoadSlot(i);
          });
          actions.appendChild(bLoad);
        }
        row.appendChild(info);
        row.appendChild(actions);
        slotList.appendChild(row);
      }
      s4.appendChild(slotList);
    }

    // =========================================================================
    // LIVE DRIVING HUD & ROTATING MINIMAP
    // =========================================================================
    updateHUD(carState, stats, cfg, game) {
      const spdEl = document.getElementById('hud-speed');
      const nitroEl = document.getElementById('hud-nitro-fill');
      const surfEl = document.getElementById('hud-surface');
      const scoreEl = document.getElementById('hud-score');
      const carLabelEl = document.getElementById('hud-car-label');
      const rpmEl = document.getElementById('hud-rpm-fill');
      const driftBadge = document.getElementById('hud-drift-live');

      if (spdEl) spdEl.textContent = carState.speedKmh;
      if (nitroEl) nitroEl.style.width = Math.round(carState.nitro) + '%';
      if (rpmEl) rpmEl.style.width = Math.min(100, Math.round(carState.rpmNorm * 95)) + '%';
      if (scoreEl) scoreEl.textContent = game.score.toLocaleString();
      if (carLabelEl) carLabelEl.textContent = stats.vehicle.name + ' · ' + (cfg.plateText || 'TIMBER-1');

      if (surfEl) {
        const surfNames = {
          road: 'FOREST ROAD',
          dirt: 'DIRT TRAIL',
          grass: 'DEEP WOODS',
          water: 'REDWOOD CREEK',
          bridge: 'TIMBER BRIDGE',
          ramp: 'STUNT RAMP',
          air: 'AIRBORNE!'
        };
        surfEl.textContent = surfNames[carState.surface] || 'FOREST';
        surfEl.dataset.surf = carState.surface;
      }

      if (driftBadge) {
        if (carState.drifting && carState.driftScore > 25) {
          driftBadge.classList.remove('hidden');
          driftBadge.textContent = 'DRIFT +' + Math.round(carState.driftScore);
        } else {
          driftBadge.classList.add('hidden');
        }
      }

      if (game.race && game.race.active) {
        const race = game.race;
        const track = race.track;
        const posEl = document.getElementById('race-pos');
        const posBox = document.getElementById('race-pos-box');
        const trackEl = document.getElementById('race-track-name');
        const cpEl = document.getElementById('race-cp');
        const timeEl = document.getElementById('race-time');
        const bestEl = document.getElementById('race-best');
        const arrowEl = document.getElementById('race-compass-arrow');

        const total = track.checkpoints.length;
        if (posEl) posEl.textContent = this._ordinal(race.playerRank);
        if (posBox) posBox.dataset.rank = String(race.playerRank);
        if (trackEl) trackEl.textContent = track.shortName + ' · ' + track.kmLabel;
        if (cpEl) {
          const lapShown = Math.min(track.laps, race.playerLap + 1);
          cpEl.textContent = 'LAP ' + lapShown + '/' + track.laps + ' · Gate ' + (race.playerCheckpoint + 1) + '/' + total;
        }
        if (timeEl) timeEl.textContent = this._formatTime(race.raceTime);
        const bestRec = game.saveData.bestTracks && game.saveData.bestTracks[track.id];
        if (bestEl) bestEl.textContent = bestRec ? 'Best ' + this._formatTime(bestRec) : 'Best --:--';

        this.setWrongWay(race.wrongWay && race.phase === 'racing');

        // Directional compass arrow pointing cleanly to next checkpoint gate!
        if (arrowEl) {
          const cp = track.checkpoints[race.playerCheckpoint % total];
          const toTargetYaw = Math.atan2(cp.x - carState.pos[0], cp.z - carState.pos[2]);
          const relAngle = T.Math.angleWrap(carState.yaw - toTargetYaw);
          arrowEl.style.transform = 'rotate(' + (relAngle * 180 / Math.PI).toFixed(1) + 'deg)';
        }
      } else {
        this.setWrongWay(false);
      }

      this._drawMinimap(carState, game);
    }

    _formatTime(sec) {
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60);
      const tenths = Math.floor((sec * 10) % 10);
      return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + tenths;
    }

    showStuntToast(label, points, color) {
      if (!this.stuntFeed) return;
      const item = document.createElement('div');
      item.className = 'stunt-toast';
      item.style.borderColor = color || '#f59f00';
      item.innerHTML =
        '<span class="stunt-label" style="color:' + (color || '#fbbf24') + '">' + label + '</span>' +
        (points ? '<span class="stunt-pts">+' + points + '</span>' : '');
      this.stuntFeed.appendChild(item);
      while (this.stuntFeed.children.length > 4) {
        this.stuntFeed.removeChild(this.stuntFeed.firstChild);
      }
      setTimeout(() => {
        item.classList.add('fade-out');
        setTimeout(() => item.remove(), 350);
      }, 2100);
    }

    _drawMinimap(carState, game) {
      const ctx = this.minimapCtx;
      if (!ctx) return;
      const w = this.minimapCanvas.width;
      const h = this.minimapCanvas.height;
      const half = w * 0.5;
      const scale = (w * 0.45) / T.WORLD_HALF;

      ctx.clearRect(0, 0, w, h);

      // Forest background circle
      ctx.save();
      ctx.beginPath();
      ctx.arc(half, half, half - 2, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = 'rgba(16, 32, 22, 0.88)';
      ctx.fillRect(0, 0, w, h);

      // World -> Minimap transform (North = +Z up, +X left matches car camera! Let's orient North up, East right standard map: mapX = half - x*scale so +X left is left!)
      // Wait: since car +X is LEFT when facing +Z (North), mapX = half - x*scale puts LEFT on the LEFT of the minimap!
      const toX = (wx) => half - wx * scale;
      const toY = (wz) => half - wz * scale;

      // River ribbon (single source of truth from world.js!)
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      for (let z = -T.WORLD_HALF; z <= T.WORLD_HALF; z += 24) {
        const rx = T.riverCenterX(z);
        if (z === -T.WORLD_HALF) ctx.moveTo(toX(rx), toY(z));
        else ctx.lineTo(toX(rx), toY(z));
      }
      ctx.stroke();

      const activeKey = (game.race && game.race.active) ? game.race.track.roadKey : null;

      // Backcountry Dirt Rally Loop (2.85 km)
      ctx.strokeStyle = activeKey === 'dirt' ? 'rgba(251, 191, 36, 0.92)' : 'rgba(180, 130, 82, 0.60)';
      ctx.lineWidth = activeKey === 'dirt' ? 3.5 : 2.2;
      ctx.beginPath();
      game.world.dirtTrailPoints.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(toX(p[0]), toY(p[1]));
        else ctx.lineTo(toX(p[0]), toY(p[1]));
      });
      ctx.closePath();
      ctx.stroke();

      // Main Grand Circuit Loop (4.5 km)
      ctx.strokeStyle = activeKey === 'dirt' ? 'rgba(203, 213, 225, 0.40)' : 'rgba(241, 245, 249, 0.86)';
      ctx.lineWidth = activeKey === 'dirt' ? 2.2 : 3.5;
      ctx.beginPath();
      game.world.mainRoadPoints.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(toX(p[0]), toY(p[1]));
        else ctx.lineTo(toX(p[0]), toY(p[1]));
      });
      ctx.closePath();
      ctx.stroke();

      // Stunt jump ramps (amber dots)
      ctx.fillStyle = '#f59f00';
      game.world.ramps.forEach((rm) => {
        ctx.fillRect(toX(rm.x) - 2, toY(rm.z) - 2, 4, 4);
      });

      // Start/Finish Arch marker
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(toX(0), toY(22), 3.0, 0, Math.PI * 2);
      ctx.fill();

      // Active Checkpoint Gate marker & AI Rival Racer Dots!
      if (game.race && game.race.active) {
        const cps = game.race.track.checkpoints;
        if (cps.length > 0) {
          const cp = cps[game.race.playerCheckpoint % cps.length];
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(toX(cp.x), toY(cp.z), 6.0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#34d399';
          ctx.beginPath();
          ctx.arc(toX(cp.x), toY(cp.z), 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        // Colored dots for all 5 AI Opponent Racers!
        for (const ai of game.race.aiRacers) {
          const ax = toX(ai.pos[0]), ay = toY(ai.pos[2]);
          ctx.fillStyle = ai.color || '#38bdf8';
          ctx.strokeStyle = '#0b1410';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(ax, ay, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Player car directional chevron
      const px = toX(carState.pos[0]);
      const py = toY(carState.pos[2]);
      ctx.save();
      ctx.translate(px, py);
      // Forward (sin(yaw), cos(yaw)) maps in minimap coords to (-sin(yaw), -cos(yaw))
      // Standard canvas pointing up (0, -1) rotated by -yaw gives (sin(-yaw), -cos(-yaw)) = (-sin(yaw), -cos(yaw))!
      ctx.rotate(-carState.yaw);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-4.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();

      // Outer border ring
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(half, half, half - 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  T.UIController = UIController;
})(window.Timberline);
