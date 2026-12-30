import {
  SKI_BRANDS,
  SNOWBOARD_BRANDS,
  SHOP_ITEMS,
  HELMET_OPTIONS,
  GOGGLE_LENSES,
  GOGGLE_FRAMES,
  TOP_STYLES,
  TOP_COLORS,
  PANTS_STYLES,
  PANTS_COLORS,
  POLE_OPTIONS,
  RIDER_PRESETS,
  TRICK_CATALOG,
  GRAB_CATALOG,
  COMPETITIONS,
  CAREER_RANKS,
  CAREER_MISSIONS
} from './catalog.js';
import { RESORTS } from './resorts.js';

export class UIController {
  constructor(handlers) {
    this.h = handlers;
    this.activeLockerTab = 'equipment';
    this.activeShopTab = 'drinks';
    this.bannerTimer = null;
    this.toastTimer = null;

    this._cacheElements();
    this._buildTrickBar(false);
    this._bindGlobalButtons();
  }

  _cacheElements() {
    this.el = {
      titleOverlay: document.getElementById('titleOverlay'),
      btnStartPlay: document.getElementById('btnStartPlay'),
      btnTitleResorts: document.getElementById('btnTitleResorts'),
      btnTitleLocker: document.getElementById('btnTitleLocker'),
      btnTitleComps: document.getElementById('btnTitleComps'),
      btnTitleCareer: document.getElementById('btnTitleCareer'),

      hud: document.getElementById('hud'),
      hudResortName: document.getElementById('hudResortName'),
      hudResortElev: document.getElementById('hudResortElev'),
      hudPistePill: document.getElementById('hudPistePill'),
      hudRunScore: document.getElementById('hudRunScore'),
      hudBestScore: document.getElementById('hudBestScore'),
      hudCash: document.getElementById('hudCash'),
      hudRankBadge: document.getElementById('hudRankBadge'),
      hudBuffsStrip: document.getElementById('hudBuffsStrip'),
      hudSpeed: document.getElementById('hudSpeed'),
      hudStance: document.getElementById('hudStance'),
      hudAir: document.getElementById('hudAir'),
      hudProgressFill: document.getElementById('hudProgressFill'),
      hudProgressLabel: document.getElementById('hudProgressLabel'),

      compHudBar: document.getElementById('compHudBar'),
      compHudMode: document.getElementById('compHudMode'),
      compHudVal: document.getElementById('compHudVal'),
      compHudDetail: document.getElementById('compHudDetail'),
      btnExitComp: document.getElementById('btnExitComp'),

      comboBox: document.getElementById('comboBox'),
      comboScore: document.getElementById('comboScore'),
      comboMult: document.getElementById('comboMult'),
      comboList: document.getElementById('comboList'),

      liveTrickPill: document.getElementById('liveTrickPill'),
      bannerBox: document.getElementById('bannerBox'),
      bannerTitle: document.getElementById('bannerTitle'),
      bannerSub: document.getElementById('bannerSub'),
      toastPill: document.getElementById('toastPill'),

      getUpPrompt: document.getElementById('getUpPrompt'),
      btnGetUp: document.getElementById('btnGetUp'),

      popMeterWrap: document.getElementById('popMeterWrap'),
      popMeterFill: document.getElementById('popMeterFill'),
      railBalanceWrap: document.getElementById('railBalanceWrap'),
      railBalanceDot: document.getElementById('railBalanceDot'),
      liftPrompt: document.getElementById('liftPrompt'),
      cafePrompt: document.getElementById('cafePrompt'),

      trickHotbar: document.getElementById('trickHotbar'),
      grabHotbar: document.getElementById('grabHotbar'),

      liftOverlay: document.getElementById('liftOverlay'),
      liftOverlayEyebrow: document.getElementById('liftOverlayEyebrow'),
      liftOverlayName: document.getElementById('liftOverlayName'),
      liftOverlayBar: document.getElementById('liftOverlayBar'),
      liftOverlayPct: document.getElementById('liftOverlayPct'),
      liftFastBadge: document.getElementById('liftFastBadge'),
      btnLiftSkip: document.getElementById('btnLiftSkip'),

      runEndCard: document.getElementById('runEndCard'),
      runEndEyebrow: document.getElementById('runEndEyebrow'),
      runEndScore: document.getElementById('runEndScore'),
      runEndBestTrick: document.getElementById('runEndBestTrick'),
      runEndCount: document.getElementById('runEndCount'),
      runEndNewRecord: document.getElementById('runEndNewRecord'),
      btnEndChair: document.getElementById('btnEndChair'),
      btnEndButtonLift: document.getElementById('btnEndButtonLift'),
      btnEndGondola: document.getElementById('btnEndGondola'),
      btnEndWestGondola: document.getElementById('btnEndWestGondola'),
      btnEndEastLift: document.getElementById('btnEndEastLift'),
      btnEndRestaurant: document.getElementById('btnEndRestaurant'),
      btnEndCafe: document.getElementById('btnEndCafe'),
      btnEndLocker: document.getElementById('btnEndLocker'),

      summitChooser: document.getElementById('summitChooser'),
      summitChooserEyebrow: document.getElementById('summitChooserEyebrow'),
      btnCloseSummitChooser: document.getElementById('btnCloseSummitChooser'),
      btnSummitWalkRest: document.getElementById('btnSummitWalkRest'),
      btnSummitFreeExplore: document.getElementById('btnSummitFreeExplore'),

      compResultCard: document.getElementById('compResultCard'),
      compResultTitle: document.getElementById('compResultTitle'),
      compResultMedal: document.getElementById('compResultMedal'),
      compResultMain: document.getElementById('compResultMain'),
      compResultSub: document.getElementById('compResultSub'),
      compLeaderboard: document.getElementById('compLeaderboard'),
      btnCompRetry: document.getElementById('btnCompRetry'),
      btnCompFree: document.getElementById('btnCompFree'),

      lockerModal: document.getElementById('lockerModal'),
      lockerCash: document.getElementById('lockerCash'),
      lockerContent: document.getElementById('lockerContent'),
      lockerTabs: document.querySelectorAll('.locker-tab'),
      btnCloseLocker: document.getElementById('btnCloseLocker'),

      shopModal: document.getElementById('shopModal'),
      shopCash: document.getElementById('shopCash'),
      shopGrid: document.getElementById('shopGrid'),
      shopTabs: document.querySelectorAll('.shop-tab'),
      btnCloseShop: document.getElementById('btnCloseShop'),

      careerModal: document.getElementById('careerModal'),
      careerSummary: document.getElementById('careerSummary'),
      careerMissions: document.getElementById('careerMissions'),
      btnCloseCareer: document.getElementById('btnCloseCareer'),

      resortModal: document.getElementById('resortModal'),
      resortGrid: document.getElementById('resortGrid'),
      btnCloseResort: document.getElementById('btnCloseResort'),

      compModal: document.getElementById('compModal'),
      compGrid: document.getElementById('compGrid'),
      btnCloseComp: document.getElementById('btnCloseComp'),

      controlsModal: document.getElementById('controlsModal'),
      btnCloseControls: document.getElementById('btnCloseControls'),

      btnHudRideToggle: document.getElementById('btnHudRideToggle'),
      btnHudRestaurant: document.getElementById('btnHudRestaurant'),
      btnHudShop: document.getElementById('btnHudShop'),
      btnHudCareer: document.getElementById('btnHudCareer'),
      btnHudComps: document.getElementById('btnHudComps'),
      btnHudLocker: document.getElementById('btnHudLocker'),
      btnHudResorts: document.getElementById('btnHudResorts'),
      btnHudLift: document.getElementById('btnHudLift'),
      btnHudButtonLift: document.getElementById('btnHudButtonLift'),
      btnHudSummit: document.getElementById('btnHudSummit'),
      btnHudSound: document.getElementById('btnHudSound'),
      btnHudControls: document.getElementById('btnHudControls'),
      btnResortChip: document.getElementById('btnResortChip')
    };
  }

  _bindGlobalButtons() {
    this.el.btnStartPlay.addEventListener('click', () => this.h.onStartPlay());
    this.el.btnTitleResorts.addEventListener('click', () => this.h.onOpenResorts());
    this.el.btnTitleLocker.addEventListener('click', () => this.h.onOpenLocker());
    this.el.btnTitleComps.addEventListener('click', () => this.h.onOpenComps());
    this.el.btnTitleCareer.addEventListener('click', () => this.h.onOpenCareer());

    this.el.btnHudRideToggle.addEventListener('click', () => this.h.onToggleRideType());
    if (this.el.btnHudRestaurant) this.el.btnHudRestaurant.addEventListener('click', () => this.h.onEnterRestaurant?.());
    this.el.btnHudShop.addEventListener('click', () => this.h.onOpenShop());
    this.el.btnHudCareer.addEventListener('click', () => this.h.onOpenCareer());
    this.el.btnHudComps.addEventListener('click', () => this.h.onOpenComps());
    this.el.btnHudLocker.addEventListener('click', () => this.h.onOpenLocker());
    this.el.btnHudResorts.addEventListener('click', () => this.h.onOpenResorts());
    this.el.btnResortChip.addEventListener('click', () => this.h.onOpenResorts());
    this.el.btnHudLift.addEventListener('click', () => this.h.onTakeLift('chair'));
    this.el.btnHudButtonLift.addEventListener('click', () => this.h.onTakeLift('button'));
    this.el.btnHudSummit.addEventListener('click', () => this.h.onResetSummit());
    this.el.btnHudSound.addEventListener('click', () => this.h.onToggleMute());
    this.el.btnHudControls.addEventListener('click', () => this.toggleControls(true));

    this.el.btnGetUp.addEventListener('click', () => this.h.onGetUp());
    this.el.btnLiftSkip.addEventListener('click', () => this.h.onSkipLift());
    this.el.btnEndChair.addEventListener('click', () => this.h.onTakeLift('chair'));
    this.el.btnEndButtonLift.addEventListener('click', () => this.h.onTakeLift('button'));
    this.el.btnEndGondola.addEventListener('click', () => this.h.onTakeLift('gondola'));
    if (this.el.btnEndWestGondola) this.el.btnEndWestGondola.addEventListener('click', () => this.h.onTakeLift('westgondola'));
    this.el.btnEndEastLift.addEventListener('click', () => this.h.onTakeLift('east'));
    if (this.el.btnEndRestaurant) this.el.btnEndRestaurant.addEventListener('click', () => this.h.onEnterRestaurant?.());
    this.el.btnEndCafe.addEventListener('click', () => this.h.onOpenShop());
    this.el.btnEndLocker.addEventListener('click', () => this.h.onOpenLocker());
    if (this.el.cafePrompt) this.el.cafePrompt.addEventListener('click', () => this.h.onCafePromptAction?.());
    if (this.el.btnCloseSummitChooser) this.el.btnCloseSummitChooser.addEventListener('click', () => this.h.onDismissSummitChooser?.());
    if (this.el.btnSummitFreeExplore) this.el.btnSummitFreeExplore.addEventListener('click', () => this.h.onDismissSummitChooser?.());
    if (this.el.btnSummitWalkRest) this.el.btnSummitWalkRest.addEventListener('click', () => {
      this.hideSummitChooser();
      this.h.onEnterRestaurant?.();
    });
    document.querySelectorAll('.face-go-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onDropInTarget?.(btn.dataset.target));
    });

    this.el.btnExitComp.addEventListener('click', () => this.h.onStartComp('freeride'));
    this.el.btnCompRetry.addEventListener('click', () => this.h.onRetryComp());
    this.el.btnCompFree.addEventListener('click', () => {
      this.el.compResultCard.classList.add('hidden');
      this.h.onStartComp('freeride');
    });

    this.el.btnCloseLocker.addEventListener('click', () => this.h.onCloseLocker());
    this.el.btnCloseShop.addEventListener('click', () => this.h.onCloseShop());
    this.el.btnCloseCareer.addEventListener('click', () => this.h.onCloseCareer());
    this.el.btnCloseResort.addEventListener('click', () => this.h.onCloseResorts());
    this.el.btnCloseComp.addEventListener('click', () => this.h.onCloseComps());
    this.el.btnCloseControls.addEventListener('click', () => this.toggleControls(false));

    this.el.lockerTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeLockerTab = btn.dataset.tab;
        this.el.lockerTabs.forEach(b => b.classList.toggle('active', b === btn));
        this.renderLockerContent(this.h.getRiderConfig(), this.h.getCareerState());
      });
    });

    this.el.shopTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeShopTab = btn.dataset.shopTab;
        this.el.shopTabs.forEach(b => b.classList.toggle('active', b === btn));
        this.renderShopGrid(this.h.getCareerState());
      });
    });

    document.querySelectorAll('.lane-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onDropInTarget?.(btn.dataset.target || 'summit'));
    });
  }

  _buildTrickBar(isSnowboard) {
    this.el.trickHotbar.innerHTML = TRICK_CATALOG.map((t) => `
      <button class="trick-btn" data-trick="${t.id}" title="${t.desc}">
        <span class="trick-key">${t.key}</span>
        <span class="trick-label">${t.shortLabel}</span>
      </button>
    `).join('');

    this.el.trickHotbar.querySelectorAll('.trick-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onTriggerTrick(btn.dataset.trick));
    });

    this.el.grabHotbar.innerHTML = GRAB_CATALOG.map((g) => `
      <span class="grab-chip"><kbd>${g.key}</kbd> ${(isSnowboard && g.sbName ? g.sbName : g.name).replace(' Grab', '')}</span>
    `).join('') + `<span class="grab-chip accent"><kbd>X</kbd> Switch</span><span class="grab-chip accent"><kbd>B</kbd> Butter</span><span class="grab-chip accent"><kbd>Q/E</kbd> Rail Swap</span>`;
  }

  syncRideTypeBadge(isSnowboard) {
    this.el.btnHudRideToggle.textContent = isSnowboard ? '🏂 Board' : '🎿 Skis';
    this._buildTrickBar(isSnowboard);
  }

  setRestaurantBadge(inside) {
    if (this.el.btnHudRestaurant) {
      this.el.btnHudRestaurant.textContent = inside ? '🚪 Exit Snow' : '🏠 Dine';
    }
  }

  updateCareerHeader(career) {
    const rankObj = [...CAREER_RANKS].reverse().find(r => career.xp >= r.xp) || CAREER_RANKS[0];
    const cashTxt = `🪙 ${career.cash.toLocaleString()}`;
    this.el.hudCash.textContent = cashTxt;
    if (this.el.lockerCash) this.el.lockerCash.textContent = cashTxt;
    if (this.el.shopCash) this.el.shopCash.textContent = cashTxt;
    this.el.hudRankBadge.textContent = `LV.${rankObj.rank} ${rankObj.title.toUpperCase()}`;
  }

  updateActiveBuffs(buffs) {
    if (!buffs || buffs.length === 0) {
      this.el.hudBuffsStrip.classList.add('hidden');
      this.el.hudBuffsStrip.innerHTML = '';
      return;
    }
    this.el.hudBuffsStrip.classList.remove('hidden');
    this.el.hudBuffsStrip.innerHTML = buffs.map(b => `
      <span class="buff-pill" style="border-color:${b.item.color}">${b.item.icon} ${b.item.name.split(' ')[0]} <strong>${Math.ceil(b.remaining)}s</strong></span>
    `).join('');
  }

  setTitleVisible(visible) {
    this.el.titleOverlay.classList.toggle('hidden', !visible);
    this.el.hud.classList.toggle('hidden', visible);
  }

  setResortHeader(resort, highScore) {
    this.el.hudResortName.textContent = resort.name;
    this.el.hudResortElev.textContent = `${resort.country} • ${resort.elevation}`;
    this.el.hudBestScore.textContent = (highScore || 0).toLocaleString();
  }

  setMuteState(muted) { this.el.btnHudSound.textContent = muted ? '🔇' : '🔊'; }

  setQueuedTrick(def) {
    this.el.trickHotbar.querySelectorAll('.trick-btn').forEach((btn) => {
      btn.classList.toggle('queued', !!(def && btn.dataset.trick === def.id));
    });
    if (def) this.setLiveTrick(`QUEUED FOR LIP: ${def.name.toUpperCase()}`);
  }

  setLiveTrick(text) {
    if (!text) { this.el.liveTrickPill.classList.add('hidden'); return; }
    this.el.liveTrickPill.textContent = text;
    this.el.liveTrickPill.classList.remove('hidden');
  }

  setFallPrompt(phase) {
    this.el.getUpPrompt.classList.toggle('hidden', phase !== 'lying');
  }

  showBanner(title, subtitle, accentColor = '#38bdf8') {
    this.el.bannerTitle.textContent = title;
    this.el.bannerTitle.style.color = accentColor;
    this.el.bannerSub.textContent = subtitle;
    this.el.bannerBox.classList.remove('hidden', 'pop-anim');
    void this.el.bannerBox.offsetWidth;
    this.el.bannerBox.classList.add('pop-anim');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.el.bannerBox.classList.add('hidden'), 2200);
  }

  showToast(text, color = '#facc15') {
    this.el.toastPill.textContent = text;
    this.el.toastPill.style.borderColor = color;
    this.el.toastPill.style.color = color;
    this.el.toastPill.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toastPill.classList.add('hidden'), 1700);
  }

  updateCombo(data) {
    if (!data || data.score <= 0) { this.el.comboBox.classList.add('hidden'); return; }
    this.el.comboBox.classList.remove('hidden');
    this.el.comboScore.textContent = data.score.toLocaleString();
    this.el.comboMult.textContent = `×${data.mult}`;
    this.el.comboList.textContent = data.list.join('  +  ');
  }

  clearCombo() { this.el.comboBox.classList.add('hidden'); }

  updateCompHud(ct) {
    if (!ct || ct.mode === 'freeride') { this.el.compHudBar.classList.add('hidden'); return; }
    this.el.compHudBar.classList.remove('hidden');
    const comp = COMPETITIONS.find(c => c.id === ct.mode);
    this.el.compHudMode.textContent = `${comp?.icon || '🏆'} ${comp?.name.toUpperCase() || ct.mode}`;
    if (ct.mode === 'slalom') {
      const totalT = (ct.time + ct.penalty).toFixed(2);
      this.el.compHudVal.textContent = `${totalT}s`;
      this.el.compHudDetail.textContent = `Gates: ${ct.passed}/${ct.totalGates}${ct.penalty > 0 ? ` (+${ct.penalty.toFixed(0)}s)` : ''}`;
    } else {
      this.el.compHudVal.textContent = `${ct.uniqueTricks} TRICKS`;
      this.el.compHudDetail.textContent = `Peak Air: ${ct.maxAir.toFixed(1)}m • 3-Judge Scoring`;
    }
  }

  showCompResults(res) {
    this.el.compResultTitle.textContent = res.title.toUpperCase();
    this.el.compResultMedal.textContent = `${res.medal}   (+🪙 ${res.prize || 0})`;
    if (res.type === 'slalom') {
      this.el.compResultMain.textContent = `${res.finalTime.toFixed(2)}s`;
      this.el.compResultSub.textContent = `Gates Passed: ${res.passed} • Missed: ${res.missed} (+${res.penalty.toFixed(1)}s)`;
    } else {
      this.el.compResultMain.textContent = `${res.judgeScore.toFixed(1)} / 100`;
      this.el.compResultSub.textContent = `Judges: ${res.judges.join(' / ')}  •  ${res.uniqueTricks} Unique Tricks  •  Peak Air ${res.maxAir}m`;
    }
    this.el.compLeaderboard.innerHTML = res.leaderboard.map((row, idx) => `
      <div class="lb-row ${row.isPlayer ? 'is-player' : ''}">
        <span class="lb-rank">#${idx + 1}</span>
        <span class="lb-name">${row.name} <small>${row.country}</small></span>
        <strong class="lb-val">${res.type === 'slalom' ? row.val.toFixed(2) + 's' : row.val.toFixed(1) + ' pts'}</strong>
      </div>
    `).join('');
    this.el.compResultCard.classList.remove('hidden');
  }

  hideCompResults() { this.el.compResultCard.classList.add('hidden'); }

  updateTelemetry(t) {
    this.el.hudRunScore.textContent = t.runScore.toLocaleString();
    this.el.hudSpeed.textContent = `${t.speedKmh}`;
    this.el.hudStance.textContent = t.inRestaurant
      ? 'WALKING INDOORS'
      : (t.isSwitch ? 'SWITCH (+35%)' : (t.isSnowboard ? 'SNOWBOARD' : 'REGULAR'));
    this.el.hudStance.classList.toggle('switch-active', t.isSwitch || t.inRestaurant);
    const faceIcons = { summit: '🏔️ SUMMIT', north: '⬆️ NORTH', south: '⬇️ SOUTH', east: '➡️ EAST', west: '⬅️ WEST' };
    const faceTag = faceIcons[t.mountainFace] || '🧭';
    this.el.hudPistePill.innerHTML = `<span class="piste-dot" style="background:${t.pisteColor}"></span><strong>${t.inRestaurant ? '🏠 INDOORS' : faceTag}</strong> · ${t.pisteName}`;

    if (t.activeBuffs && t.activeBuffs.length > 0) {
      this.updateActiveBuffs(t.activeBuffs);
    }

    if (!t.grounded && !t.grinding && !t.onLift && !t.fallPhase && Number(t.airHeightM) > 0.6) {
      this.el.hudAir.textContent = `AIR ${t.airHeightM}m`;
      this.el.hudAir.classList.remove('hidden');
    } else {
      this.el.hudAir.classList.add('hidden');
    }

    this.el.hudProgressFill.style.width = `${t.progressPct}%`;
    this.el.hudProgressLabel.textContent = t.inRestaurant
      ? 'INSIDE ALPINE RESTAURANT'
      : (t.progressPct >= 92 ? 'BASE VILLAGE / RESTAURANT / LIFTS' : `${t.progressPct}% DOWN MOUNTAIN`);

    if (t.crouchCharge > 0.04 && t.grounded && !t.inRestaurant) {
      this.el.popMeterWrap.classList.remove('hidden');
      this.el.popMeterFill.style.width = `${Math.round(t.crouchCharge * 100)}%`;
    } else {
      this.el.popMeterWrap.classList.add('hidden');
    }

    if (t.grinding) {
      this.el.railBalanceWrap.classList.remove('hidden');
      const pct = 50 + (t.railBalance / 1.3) * 46;
      this.el.railBalanceDot.style.left = `${Math.max(4, Math.min(96, pct))}%`;
    } else {
      this.el.railBalanceWrap.classList.add('hidden');
    }

    if (t.nearbyLift && !t.onLift && !t.inRestaurant) {
      const names = {
        chair: 'NORTH PARK CHAIRLIFT → 360° SUMMIT',
        button: 'MID-MOUNTAIN PARK BUTTON LIFT',
        gondola: 'SOUTH SUMMIT GONDOLA → 360° SUMMIT',
        westgondola: 'WEST FREERIDE GONDOLA → 360° SUMMIT',
        east: 'EAST PANORAMA QUAD → 360° SUMMIT'
      };
      this.el.liftPrompt.innerHTML = `🚠 ${names[t.nearbyLift] || 'SKI LIFT'} — PRESS <kbd>L</kbd> TO RIDE UP!`;
      this.el.liftPrompt.classList.remove('hidden');
    } else {
      this.el.liftPrompt.classList.add('hidden');
    }

    if (t.inRestaurant) {
      this.el.cafePrompt.classList.remove('hidden');
      this.el.cafePrompt.classList.toggle('at-counter', !!t.nearOrderCounter);
      if (t.nearOrderCounter) {
        this.el.cafePrompt.innerHTML = `🍽️ AT ORDER COUNTER — PRESS <kbd>E</kbd> OR <kbd>P</kbd> (OR CLICK) TO ORDER FOOD &amp; DRINKS!`;
      } else {
        this.el.cafePrompt.innerHTML = `🏠 INSIDE ${(t.activeRestaurantName || 'ALPINE RESTAURANT').toUpperCase()} — Walk with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to Chef Counter · <kbd>E</kbd> Exit`;
      }
    } else if (t.nearRestaurantDoor && !t.onLift && !t.nearbyLift) {
      this.el.cafePrompt.classList.remove('hidden');
      this.el.cafePrompt.classList.remove('at-counter');
      this.el.cafePrompt.innerHTML = `🏠 ${t.nearRestaurantDoor.toUpperCase()} — Ski in Open Doors or Press <kbd>E</kbd> (or Click) to Walk Inside!`;
    } else if (t.nearCafe && !t.onLift && !t.nearbyLift) {
      this.el.cafePrompt.classList.remove('hidden');
      this.el.cafePrompt.classList.remove('at-counter');
      this.el.cafePrompt.innerHTML = `🥤 ALPINE RESTAURANT — Press <kbd>E</kbd> to Go Inside or <kbd>P</kbd> for Quick Menu!`;
    } else {
      this.el.cafePrompt.classList.add('hidden');
      this.el.cafePrompt.classList.remove('at-counter');
    }
  }

  setLiftOverlay(visible, liftType, resort) {
    this.el.liftOverlay.classList.toggle('hidden', !visible);
    if (visible && resort) {
      this.el.runEndCard.classList.add('hidden');
      const def = resort.lifts[liftType] || resort.lifts.chair;
      const eyes = {
        button: 'GLIDING ON SNOW • MID-MOUNTAIN PARK BUTTON LIFT',
        gondola: 'SOARING UP SOUTH FACE → 360° SUMMIT PEAK GONDOLA',
        westgondola: 'SOARING UP WEST POWDER FACE → 360° SUMMIT PEAK GONDOLA',
        east: 'ASCENDING EAST GLACIER FACE → 360° SUMMIT PEAK QUAD',
        chair: 'RIDING NORTH FACE → 360° SUMMIT PEAK CHAIRLIFT'
      };
      this.el.liftOverlayEyebrow.textContent = eyes[liftType] || eyes.chair;
      this.el.liftOverlayName.textContent = def.name;
    }
  }

  showSummitChooser(resort, arrivedFromLift = null) {
    if (!this.el.summitChooser) return;
    if (this.el.summitChooserEyebrow) {
      const prefix = arrivedFromLift ? `🚡 ARRIVED VIA ${arrivedFromLift.name.toUpperCase()} — ` : `🏔️ ${resort?.name?.toUpperCase() || 'ALPINE RESORT'} — `;
      this.el.summitChooserEyebrow.textContent = `${prefix}CHOOSE WHICH SIDE OF THE MOUNTAIN TO SKI!`;
    }
    this.el.summitChooser.classList.remove('hidden');
  }

  hideSummitChooser() {
    if (this.el.summitChooser) this.el.summitChooser.classList.add('hidden');
  }

  updateLiftProgress(pct01, fastForward) {
    const pct = Math.round(pct01 * 100);
    this.el.liftOverlayBar.style.width = `${pct}%`;
    this.el.liftOverlayPct.textContent = `${pct}% TO 360° SUMMIT STATION`;
    this.el.liftFastBadge.classList.toggle('active', fastForward);
  }

  showRunEndCard(stats, isNewRecord) {
    if (this.el.runEndEyebrow && stats.face) {
      this.el.runEndEyebrow.textContent = `${stats.face.toUpperCase()} FACE BASE VILLAGE • RIDE ANY GONDOLA TO 360° SUMMIT`;
    }
    this.el.runEndScore.textContent = stats.runScore.toLocaleString();
    this.el.runEndBestTrick.textContent = stats.bestTrickName !== '—'
      ? `${stats.bestTrickName} (${stats.bestTrickScore.toLocaleString()})`
      : 'Cruised the Mountain';
    this.el.runEndCount.textContent = `${stats.tricksLanded}`;
    this.el.runEndNewRecord.classList.toggle('hidden', !isNewRecord);
    this.el.runEndCard.classList.remove('hidden');
  }

  hideRunEndCard() { this.el.runEndCard.classList.add('hidden'); }

  toggleLocker(visible, riderConfig, career) {
    this.el.lockerModal.classList.toggle('hidden', !visible);
    if (visible) {
      this.updateCareerHeader(career);
      this.renderLockerContent(riderConfig, career);
    }
  }

  toggleShop(visible, career) {
    this.el.shopModal.classList.toggle('hidden', !visible);
    if (visible) {
      this.updateCareerHeader(career);
      this.renderShopGrid(career);
    }
  }

  toggleCareer(visible, career) {
    this.el.careerModal.classList.toggle('hidden', !visible);
    if (visible) this.renderCareerModal(career);
  }

  toggleResorts(visible, currentResortId, highScores) {
    this.el.resortModal.classList.toggle('hidden', !visible);
    if (visible) this.renderResortsGrid(currentResortId, highScores);
  }

  toggleComps(visible, currentCompId) {
    this.el.compModal.classList.toggle('hidden', !visible);
    if (visible) this.renderCompsGrid(currentCompId);
  }

  toggleControls(visible) { this.el.controlsModal.classList.toggle('hidden', !visible); }

  renderShopGrid(career) {
    const items = SHOP_ITEMS.filter(i => i.category === this.activeShopTab);
    this.el.shopGrid.innerHTML = items.map((it) => {
      const canAfford = career.cash >= it.price;
      return `
        <div class="shop-card" style="border-top: 3px solid ${it.color}">
          <div class="shop-card-top">
            <span class="shop-icon">${it.icon}</span>
            <span class="shop-price">🪙 ${it.price}</span>
          </div>
          <h4>${it.name}</h4>
          <p class="shop-desc">${it.desc}</p>
          <div class="shop-boost">${it.boostText}</div>
          <button class="btn-shop-buy ${canAfford ? '' : 'disabled'}" data-shop-id="${it.id}">
            ${canAfford ? `BUY &amp; CONSUME (🪙 ${it.price})` : `NEED 🪙 ${it.price}`}
          </button>
        </div>
      `;
    }).join('');

    this.el.shopGrid.querySelectorAll('.btn-shop-buy').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.h.onBuyShopItem(btn.dataset.shopId);
        this.renderShopGrid(this.h.getCareerState());
      });
    });
  }

  renderCareerModal(career) {
    const curRank = [...CAREER_RANKS].reverse().find(r => career.xp >= r.xp) || CAREER_RANKS[0];
    const nextRank = CAREER_RANKS.find(r => r.rank === curRank.rank + 1);
    const xpPct = nextRank ? Math.min(100, Math.round(((career.xp - curRank.xp) / (nextRank.xp - curRank.xp)) * 100)) : 100;

    this.el.careerSummary.innerHTML = `
      <div class="career-hero">
        <div class="career-rank-block">
          <span class="panel-eyebrow">PRO RIDER CAREER RANK</span>
          <h3>LV.${curRank.rank} — ${curRank.title}</h3>
          <div class="career-xp-bar"><div style="width:${xpPct}%"></div></div>
          <small>${career.xp.toLocaleString()} XP ${nextRank ? `/ ${nextRank.xp.toLocaleString()} XP to ${nextRank.title}` : '— MAX LEGEND RANK!'}</small>
        </div>
        <div class="career-stats-mini">
          <div><span>WALLET</span><strong>🪙 ${career.cash.toLocaleString()}</strong></div>
          <div><span>SPONSOR BONUS</span><strong>${curRank.cashBonus}× Cash</strong></div>
          <div><span>MEDALS</span><strong>🥇${career.medals.gold} 🥈${career.medals.silver} 🥉${career.medals.bronze}</strong></div>
          <div><span>MISSIONS</span><strong>${career.completedMissions.length}/${CAREER_MISSIONS.length}</strong></div>
        </div>
      </div>
    `;

    this.el.careerMissions.innerHTML = CAREER_MISSIONS.map((m) => {
      const done = career.completedMissions.includes(m.id);
      const resortName = m.resort === 'any' ? 'Any Resort' : (RESORTS.find(r => r.id === m.resort)?.name.split(' ')[0] || m.resort);
      return `
        <div class="mission-row ${done ? 'done' : ''}">
          <div class="mission-check">${done ? '✅' : '🎯'}</div>
          <div class="mission-info">
            <strong>${m.title}</strong> <span class="mission-resort">${resortName}</span>
            <p>${m.desc}</p>
          </div>
          <div class="mission-reward">
            <span>+🪙 ${m.rewardCash}</span>
            <small>+${m.rewardXp} XP</small>
          </div>
          ${!done && m.resort !== 'any' ? `<button class="btn-mission-go" data-go-resort="${m.resort}">Go →</button>` : ''}
        </div>
      `;
    }).join('');

    this.el.careerMissions.querySelectorAll('.btn-mission-go').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.h.onCloseCareer();
        this.h.onSelectResort(btn.dataset.goResort);
      });
    });
  }

  renderCompsGrid(currentCompId) {
    this.el.compGrid.innerHTML = COMPETITIONS.map((c) => `
      <div class="comp-card ${c.id === currentCompId ? 'active' : ''}" data-comp="${c.id}">
        <div class="comp-card-top">
          <span class="comp-icon">${c.icon}</span>
          <span class="resort-badge">${c.badge}</span>
        </div>
        <h3>${c.name}</h3>
        <p>${c.desc}</p>
        <button class="btn-resort-go">${c.id === currentCompId ? 'ACTIVE MODE ✓' : 'ENTER EVENT →'}</button>
      </div>
    `).join('');

    this.el.compGrid.querySelectorAll('.comp-card').forEach((card) => {
      card.addEventListener('click', () => this.h.onStartComp(card.dataset.comp));
    });
  }

  renderResortsGrid(currentResortId, highScores) {
    this.el.resortGrid.innerHTML = RESORTS.map((r) => {
      const active = r.id === currentResortId;
      const best = highScores[r.id] || 0;
      return `
        <div class="resort-card ${active ? 'active' : ''}" data-resort="${r.id}">
          <div class="resort-card-top" style="background: linear-gradient(135deg, ${r.theme.skyTop}, ${r.theme.bannerAccent}88)">
            <span class="resort-badge">${r.badge}</span>
            <span class="resort-elev">${r.elevation}</span>
          </div>
          <div class="resort-card-body">
            <h3>${r.name}</h3>
            <div class="resort-country">${r.country} • 7 Full-Mountain Pistes • 4 Unique Lifts</div>
            <p class="resort-desc">${r.realInspiration}</p>
            <div class="resort-stats">
              <span>❄️ Off-Piste Bowl</span>
              <span>🏁 FIS Slalom</span>
              <span>🥣 Superpipe</span>
              <span>🚠 4 Lifts</span>
            </div>
            <div class="resort-footer">
              <span class="resort-best">Best Run: <strong>${best.toLocaleString()}</strong></span>
              <button class="btn-resort-go">${active ? 'SKIING HERE ✓' : 'DROP IN →'}</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    this.el.resortGrid.querySelectorAll('.resort-card').forEach((card) => {
      card.addEventListener('click', () => this.h.onSelectResort(card.dataset.resort));
    });
  }

  renderLockerContent(cfg, career) {
    const container = this.el.lockerContent;
    const isSB = cfg.rideType === 'snowboard';

    if (this.activeLockerTab === 'equipment') {
      const brands = isSB ? SNOWBOARD_BRANDS : SKI_BRANDS;
      const selectedId = isSB ? cfg.snowboardBrand : cfg.skiBrand;
      const ownedList = isSB ? career.ownedBoards : career.ownedSkis;

      container.innerHTML = `
        <div class="ride-mode-switch">
          <button class="mode-pill ${!isSB ? 'active' : ''}" data-ride="ski">🎿 Twin-Tip Skis (12)</button>
          <button class="mode-pill ${isSB ? 'active' : ''}" data-ride="snowboard">🏂 Snowboards (8)</button>
        </div>
        ${isSB ? `
          <div class="stance-switch">
            <span>Stance:</span>
            <button class="opt-pill small-inline ${cfg.boardStance !== 'goofy' ? 'selected' : ''}" data-field="boardStance" data-val="regular">Regular</button>
            <button class="opt-pill small-inline ${cfg.boardStance === 'goofy' ? 'selected' : ''}" data-field="boardStance" data-val="goofy">Goofy</button>
          </div>
        ` : ''}
        <div class="locker-section-note">Each ski &amp; board has a real mountain specialty — earn 🪙 from tricks, Slalom &amp; Career events to unlock pro gear!</div>
        <div class="ski-grid">
          ${brands.map((b) => {
            const owned = ownedList.includes(b.id) || b.price === 0;
            const equipped = selectedId === b.id;
            const canAfford = career.cash >= b.price;
            return `
              <button class="ski-card ${equipped ? 'selected' : ''} ${!owned ? 'locked' : ''}" data-brand="${b.id}" data-owned="${owned}">
                <div class="ski-swatch" style="background: linear-gradient(90deg, ${b.palette[0]} 0%, ${b.palette[1]} 45%, ${b.palette[2]} 80%, ${b.palette[3]} 100%)"></div>
                <div class="ski-card-head">
                  <strong>${b.brand}</strong>
                  <span class="spec-badge" style="color:${b.specialtyColor}; border-color:${b.specialtyColor}66">${b.specialty}</span>
                </div>
                <div class="ski-model">${b.model}</div>
                <div class="ski-tagline">${b.tagline}</div>
                <div class="ski-stat-bars">
                  <div><span>Pow</span><i style="width:${b.stats.powder}%"></i></div>
                  <div><span>Park</span><i style="width:${b.stats.park}%"></i></div>
                  <div><span>Carve</span><i style="width:${b.stats.carve}%"></i></div>
                  <div><span>Pop</span><i style="width:${b.stats.pop}%"></i></div>
                </div>
                <div class="ski-buy-bar ${equipped ? 'eq' : (owned ? 'own' : (canAfford ? 'buy' : 'cant'))}">
                  ${equipped ? 'EQUIPPED ✓' : (owned ? 'OWNED — CLICK TO EQUIP' : `BUY FOR 🪙 ${b.price}`)}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      `;

      container.querySelectorAll('.mode-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.h.onUpdateRider({ rideType: btn.dataset.ride });
          this.renderLockerContent(this.h.getRiderConfig(), this.h.getCareerState());
        });
      });
      container.querySelectorAll('.ski-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          const brandId = btn.dataset.brand;
          this.h.onSelectOrBuyEquipment(isSB ? 'snowboard' : 'ski', brandId);
          this.renderLockerContent(this.h.getRiderConfig(), this.h.getCareerState());
        });
      });
      this._bindLockerFields(container);
      return;
    }

    if (this.activeLockerTab === 'headgear') {
      container.innerHTML = `
        <div class="locker-group">
          <h4>Helmet &amp; Beanie (Including Red Bull Pro Athlete Helmets!)</h4>
          <div class="option-grid">
            ${HELMET_OPTIONS.map((h) => `
              <button class="opt-pill ${cfg.helmet === h.id ? 'selected' : ''} ${h.badge ? 'redbull-pill' : ''}" data-field="helmet" data-val="${h.id}">
                <span class="swatch-dot" style="background: linear-gradient(135deg, ${h.color} 50%, ${h.accent} 50%)"></span>
                <span>${h.name}</span>
                ${h.badge ? `<em class="mini-badge">${h.badge}</em>` : ''}
              </button>
            `).join('')}
          </div>
        </div>
        <div class="locker-group">
          <h4>Goggle Mirror Lens Tint</h4>
          <div class="option-grid compact">
            ${GOGGLE_LENSES.map((l) => `
              <button class="opt-pill ${cfg.goggleLens === l.id ? 'selected' : ''}" data-field="goggleLens" data-val="${l.id}">
                <span class="swatch-dot" style="background: ${l.color}"></span>
                <span>${l.name}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="locker-group">
          <h4>Goggle Frame &amp; Strap</h4>
          <div class="color-swatches">
            ${GOGGLE_FRAMES.map((f) => `
              <button class="color-btn ${cfg.goggleFrame === f.id ? 'selected' : ''}" data-field="goggleFrame" data-val="${f.id}" title="${f.name}" style="background:${f.color}"></button>
            `).join('')}
          </div>
        </div>
      `;
      this._bindLockerFields(container);
      return;
    }

    if (this.activeLockerTab === 'apparel') {
      container.innerHTML = `
        <div class="locker-group">
          <h4>Top / Jacket / Hoodie Style</h4>
          <div class="option-grid compact">
            ${TOP_STYLES.map((s) => `
              <button class="opt-pill ${cfg.topStyle === s.id ? 'selected' : ''}" data-field="topStyle" data-val="${s.id}">
                <span>${s.name}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="locker-group">
          <h4>Top Colorway</h4>
          <div class="color-swatches">
            ${TOP_COLORS.map((c) => `
              <button class="color-btn ${cfg.topColor === c.id ? 'selected' : ''}" data-field="topColor" data-val="${c.id}" title="${c.name}" style="background: linear-gradient(135deg, ${c.primary} 62%, ${c.accent} 62%)"></button>
            `).join('')}
          </div>
        </div>
        <div class="locker-group">
          <h4>Skiing / Riding Pants Style</h4>
          <div class="option-grid compact">
            ${PANTS_STYLES.map((s) => `
              <button class="opt-pill ${cfg.pantsStyle === s.id ? 'selected' : ''}" data-field="pantsStyle" data-val="${s.id}">
                <span>${s.name}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="locker-group">
          <h4>Pants Color</h4>
          <div class="color-swatches">
            ${PANTS_COLORS.map((c) => `
              <button class="color-btn ${cfg.pantsColor === c.id ? 'selected' : ''}" data-field="pantsColor" data-val="${c.id}" title="${c.name}" style="background:${c.color}"></button>
            `).join('')}
          </div>
        </div>
        <div class="locker-group">
          <h4>Ski Poles (Hidden in Snowboard Mode)</h4>
          <div class="option-grid compact">
            ${POLE_OPTIONS.map((p) => `
              <button class="opt-pill ${cfg.poles === p.id ? 'selected' : ''}" data-field="poles" data-val="${p.id}">
                <span class="swatch-dot" style="background:${p.enabled ? p.color : 'transparent'}; border:1px dashed #94a3b8"></span>
                <span>${p.name}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
      this._bindLockerFields(container);
      return;
    }

    if (this.activeLockerTab === 'presets') {
      container.innerHTML = `
        <div class="locker-section-note">One-click pro outfits (keeps your equipped owned skis/board)!</div>
        <div class="preset-list">
          ${RIDER_PRESETS.map((p) => `
            <button class="preset-card" data-preset="${p.id}">
              <strong>${p.name}</strong>
              <span>${p.desc}</span>
            </button>
          `).join('')}
        </div>
      `;
      container.querySelectorAll('.preset-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          const preset = RIDER_PRESETS.find(p => p.id === btn.dataset.preset);
          if (preset) {
            // Apply apparel/helmet/goggles & ride type while respecting owned skis/board!
            const { skiBrand, snowboardBrand, ...fitOnly } = preset.config;
            this.h.onUpdateRider(fitOnly);
            this.showToast(`Equipped ${preset.name}!`, '#38bdf8');
          }
        });
      });
    }
  }

  _bindLockerFields(container) {
    container.querySelectorAll('[data-field]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const patch = {};
        patch[btn.dataset.field] = btn.dataset.val;
        this.h.onUpdateRider(patch);
        this.renderLockerContent(this.h.getRiderConfig(), this.h.getCareerState());
      });
    });
  }
}
