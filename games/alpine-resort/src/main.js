import * as THREE from '../vendor/three.module.min.js';
import {
  DEFAULT_RIDER_CONFIG,
  TRICK_CATALOG,
  SKI_BRANDS,
  SNOWBOARD_BRANDS,
  SHOP_ITEMS,
  CAREER_RANKS,
  CAREER_MISSIONS
} from './catalog.js';
import { getResortById } from './resorts.js';
import { SoundEngine } from './audio.js';
import { SkierRig } from './skier.js';
import { SnowTracks } from './tracks.js';
import { NPCManager } from './npcs.js';
import { ParkWorld } from './world.js';
import { SkiPhysics } from './physics.js';
import { UIController } from './ui.js';

const STORAGE_KEY_RIDER = 'unrailistic_rider_v3';
const STORAGE_KEY_SCORES = 'unrailistic_scores_v3';
const STORAGE_KEY_CAREER = 'unrailistic_career_v3';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const DEFAULT_CAREER = {
  cash: 450, // Starter coins so you can immediately grab Coca-Cola / Fondue or save for pro skis!
  xp: 0,
  ownedSkis: ['atomic'],
  ownedBoards: ['burton'],
  completedMissions: [],
  medals: { gold: 0, silver: 0, bronze: 0 }
};

class SkiParkGame {
  constructor() {
    this.mode = 'title'; // 'title' | 'playing' | 'locker' | 'resorts' | 'comps' | 'shop' | 'career'
    this.prevModeBeforeModal = 'title';
    this.currentResortId = 'leysin';
    this.riderConfig = this._loadJSON(STORAGE_KEY_RIDER, DEFAULT_RIDER_CONFIG);
    this.highScores = this._loadJSON(STORAGE_KEY_SCORES, {});
    this.career = this._loadCareer();

    // Ensure currently equipped ski/board is owned
    if (!this.career.ownedSkis.includes(this.riderConfig.skiBrand)) this.riderConfig.skiBrand = 'atomic';
    if (!this.career.ownedBoards.includes(this.riderConfig.snowboardBrand)) this.riderConfig.snowboardBrand = 'burton';

    this.input = {
      left: false, right: false, up: false, down: false, space: false, butter: false,
      grabMute: false, grabTail: false, grabJapan: false, grabBlunt: false, grabOcto: false
    };

    this.orbitAngle = 0.55;
    this.camHeading = 0;
    this.isDragging = false;
    this.lastPointerX = 0;
    this.camPos = new THREE.Vector3(0, 5, -10);
    this.camLook = new THREE.Vector3(0, 1, 10);

    this._initRenderer();
    this.audio = new SoundEngine();
    this.world = new ParkWorld(this.scene);
    this.tracks = new SnowTracks(this.scene);
    this.npcs = new NPCManager(this.scene);
    this.skier = new SkierRig(this.riderConfig);
    this.scene.add(this.skier.root);

    this.ui = new UIController({
      onStartPlay: () => this.startPlaying(),
      onOpenLocker: () => this.openModal('locker'),
      onCloseLocker: () => this.closeModal(),
      onOpenShop: () => this.openModal('shop'),
      onCloseShop: () => this.closeModal(),
      onEnterRestaurant: () => this.toggleRestaurant(),
      onCafePromptAction: () => this.handleRestaurantAction(),
      onOpenCareer: () => this.openModal('career'),
      onCloseCareer: () => this.closeModal(),
      onOpenResorts: () => this.openModal('resorts'),
      onCloseResorts: () => this.closeModal(),
      onOpenComps: () => this.openModal('comps'),
      onCloseComps: () => this.closeModal(),
      onStartComp: (compId) => this.startCompetition(compId),
      onRetryComp: () => this.startCompetition(this.physics.compMode),
      onSelectResort: (id) => this.loadResort(id, true),
      onUpdateRider: (patch) => this.updateRiderConfig(patch),
      onSelectOrBuyEquipment: (kind, brandId) => this.selectOrBuyEquipment(kind, brandId),
      onBuyShopItem: (itemId) => this.buyShopItem(itemId),
      onToggleRideType: () => this.toggleRideType(),
      getRiderConfig: () => this.riderConfig,
      getCareerState: () => this.career,
      onTakeLift: (liftType) => this.takeLift(liftType),
      onSkipLift: () => this.physics.disembarkLiftAtSummit(),
      onGetUp: () => this.physics.triggerGetUp(),
      onResetSummit: () => this.dropToTarget('summit'),
      onDropInTarget: (targetKey) => this.dropToTarget(targetKey),
      onDismissSummitChooser: () => this.ui.hideSummitChooser(),
      onTriggerTrick: (id) => {
        this.audio.init();
        this.physics.triggerNamedTrick(id, this.input.right ? -1 : 1);
      },
      onToggleMute: () => {
        this.audio.init();
        this.audio.setMuted(!this.audio.muted);
        this.ui.setMuteState(this.audio.muted);
      }
    });

    this.ui.syncRideTypeBadge(this.riderConfig.rideType === 'snowboard');
    this.ui.updateCareerHeader(this.career);

    this.physics = new SkiPhysics(this.world, this.skier, this.tracks, this.audio, {
      onQueueChange: (def) => this.ui.setQueuedTrick(def),
      onLiveTrick: (txt) => this.ui.setLiveTrick(txt),
      onBanner: (t, s, c) => this.ui.showBanner(t, s, c),
      onToast: (t, c) => this.ui.showToast(t, c),
      onFallChange: (phase) => this.ui.setFallPrompt(phase),
      onRestaurantChange: (inside, rest) => {
        if (inside) {
          this.ui.hideRunEndCard();
          this.ui.hideSummitChooser();
        }
        this.ui.setRestaurantBadge(inside, rest);
      },
      onSummitArrived: (liftDef) => {
        this.camHeading = this.physics.heading;
        this.ui.showSummitChooser(this.world.resort, liftDef);
      },
      onBuffsChange: (buffs) => this.ui.updateActiveBuffs(buffs),
      onComboUpdate: (data) => this.ui.updateCombo(data),
      onEarnCash: (amount) => this.earnCash(amount),
      onCareerEvent: (ev) => this.handleCareerEvent(ev),
      onComboBanked: (data) => {
        this.ui.clearCombo();
        this.ui.showToast(`BANKED +${data.total.toLocaleString()}  (+🪙 ${data.cash})`, '#34d399');
        this._checkHighScore(data.runScore);
      },
      onComboBailed: (reason, lost) => {
        this.ui.clearCombo();
        this.ui.showBanner(reason, `Lost ${Math.round(lost).toLocaleString()} combo`, '#f43f5e');
      },
      onLiftChange: (active, liftType) => {
        this.ui.setLiftOverlay(active, liftType, this.world.resort);
        if (active) {
          this.orbitAngle = liftType === 'button' ? 0.55 : -0.65;
          const def = this.world.resort.lifts[liftType] || this.world.resort.lifts.chair;
          this.ui.showBanner(def.name.toUpperCase(), liftType === 'button' ? 'Gliding up mid-mountain Park Lift!' : 'Ascending mountain...', '#22c55e');
        }
      },
      onLiftProgress: (p, fast) => this.ui.updateLiftProgress(p, fast),
      onRunEndApproach: (stats) => {
        const isNew = this._checkHighScore(stats.runScore);
        this.ui.showRunEndCard(stats, isNew);
      },
      onCompetitionUpdate: (ct) => this.ui.updateCompHud(ct),
      onCompetitionFinished: (res) => {
        this.audio.playStomp(2500);
        if (res.rank === 1) this.career.medals.gold++;
        else if (res.rank === 2) this.career.medals.silver++;
        else if (res.rank === 3) this.career.medals.bronze++;
        this._saveCareer();
        this.ui.showCompResults(res);
      }
    });

    this.loadResort(this.currentResortId, false);
    this._bindInputs();

    this.clock = new THREE.Clock();
    this._loop();
  }

  _initRenderer() {
    this.canvas = document.getElementById('gameCanvas');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      logarithmicDepthBuffer: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.55, 3800);

    // Lightweight procedural Alpine Sky & Snow Reflection Environment for gleaming mirror goggles, Red Bull helmets, gondola glass & rails!
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      const envSky = new THREE.Mesh(
        new THREE.SphereGeometry(40, 20, 14),
        new THREE.MeshBasicMaterial({ color: 0x6ec1f8, side: THREE.BackSide })
      );
      const envSnow = new THREE.Mesh(
        new THREE.CircleGeometry(38, 24),
        new THREE.MeshBasicMaterial({ color: 0xf4f9ff })
      );
      envSnow.rotation.x = -Math.PI / 2;
      envSnow.position.y = -4;
      const envSun = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xfff8dc })
      );
      envSun.position.set(16, 18, 12);
      envScene.add(envSky, envSnow, envSun);
      this.envRT = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.55;
      envSky.geometry.dispose(); envSky.material.dispose();
      envSnow.geometry.dispose(); envSnow.material.dispose();
      envSun.geometry.dispose(); envSun.material.dispose();
      pmrem.dispose();
    } catch { /* fallback seamlessly if environment map unavailable */ }

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  _loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return { ...fallback, ...JSON.parse(raw) };
    } catch { /* ignore */ }
    return { ...fallback };
  }

  _loadCareer() {
    const c = this._loadJSON(STORAGE_KEY_CAREER, DEFAULT_CAREER);
    c.ownedSkis = Array.from(new Set(['atomic', ...(c.ownedSkis || [])]));
    c.ownedBoards = Array.from(new Set(['burton', ...(c.ownedBoards || [])]));
    c.completedMissions = c.completedMissions || [];
    c.medals = { gold: 0, silver: 0, bronze: 0, ...(c.medals || {}) };
    return c;
  }

  _saveCareer() {
    try { localStorage.setItem(STORAGE_KEY_CAREER, JSON.stringify(this.career)); } catch { /* ignore */ }
    this.ui.updateCareerHeader(this.career);
  }

  earnCash(baseAmount, addXp = true) {
    const rankObj = [...CAREER_RANKS].reverse().find(r => this.career.xp >= r.xp) || CAREER_RANKS[0];
    const earned = Math.round(baseAmount * rankObj.cashBonus);
    this.career.cash += earned;
    if (addXp) {
      const prevRank = rankObj.rank;
      this.career.xp += Math.round(baseAmount * 0.4);
      const newRank = ([...CAREER_RANKS].reverse().find(r => this.career.xp >= r.xp) || CAREER_RANKS[0]).rank;
      if (newRank > prevRank) {
        const nr = CAREER_RANKS.find(r => r.rank === newRank);
        this.ui.showBanner(`⭐ RANK UP: LV.${nr.rank}!`, `${nr.title} — ${nr.cashBonus}× Sponsor Cash Bonus!`, '#facc15');
      }
    }
    this._saveCareer();
  }

  handleCareerEvent(ev) {
    let anyCompleted = false;
    for (const m of CAREER_MISSIONS) {
      if (this.career.completedMissions.includes(m.id)) continue;
      if (m.resort !== 'any' && m.resort !== this.currentResortId) continue;
      if (m.check(ev)) {
        this.career.completedMissions.push(m.id);
        this.career.cash += m.rewardCash;
        this.career.xp += m.rewardXp;
        anyCompleted = true;
        this.audio.playStomp(2500);
        this.ui.showBanner(`🎯 CAREER COMPLETE!`, `${m.title}  (+🪙 ${m.rewardCash} • +${m.rewardXp} XP)`, '#facc15');
      }
    }
    if (anyCompleted) this._saveCareer();
  }

  selectOrBuyEquipment(kind, brandId) {
    const list = kind === 'snowboard' ? SNOWBOARD_BRANDS : SKI_BRANDS;
    const item = list.find(b => b.id === brandId);
    if (!item) return;

    const ownedArr = kind === 'snowboard' ? this.career.ownedBoards : this.career.ownedSkis;
    if (ownedArr.includes(brandId) || item.price === 0) {
      this.updateRiderConfig(kind === 'snowboard' ? { snowboardBrand: brandId } : { skiBrand: brandId });
      this.ui.showToast(`Equipped ${item.brand} ${item.model}!`, '#38bdf8');
      return;
    }

    if (this.career.cash < item.price) {
      this.audio.playCrash();
      this.ui.showToast(`Need 🪙 ${item.price} (You have 🪙 ${this.career.cash}) — land tricks or race to earn!`, '#f43f5e');
      return;
    }

    // Purchase & equip!
    this.career.cash -= item.price;
    ownedArr.push(brandId);
    this._saveCareer();
    this.updateRiderConfig(kind === 'snowboard' ? { snowboardBrand: brandId } : { skiBrand: brandId });
    this.audio.playStomp(1800);
    this.ui.showToast(`PURCHASED ${item.brand} (${item.specialty})!`, '#22c55e');
    this.handleCareerEvent({ type: 'gear_buy', brandId });
  }

  buyShopItem(itemId) {
    const item = SHOP_ITEMS.find(i => i.id === itemId);
    if (!item) return;
    if (this.career.cash < item.price) {
      this.audio.playCrash();
      this.ui.showToast(`Need 🪙 ${item.price} — stomp tricks or win races to earn cash!`, '#f43f5e');
      return;
    }
    this.career.cash -= item.price;
    this._saveCareer();
    this.physics.addBuff(item);
    this.audio.playStomp(1200);
    this.ui.showToast(`${item.icon} ${item.name} ACTIVE! (${item.boostText})`, item.color);
    this.handleCareerEvent({ type: 'shop_buy', itemId });
  }

  _checkHighScore(score) {
    const prev = this.highScores[this.currentResortId] || 0;
    if (score > prev) {
      this.highScores[this.currentResortId] = score;
      try { localStorage.setItem(STORAGE_KEY_SCORES, JSON.stringify(this.highScores)); } catch { /* ignore */ }
      this.ui.setResortHeader(this.world.resort, score);
      return true;
    }
    return false;
  }

  loadResort(resortId, dropInNow = true) {
    const resort = getResortById(resortId);
    this.currentResortId = resort.id;
    this.world.build(resort);
    this.tracks.clear();
    this.npcs.populate(resort, this.world);
    this.physics.compMode = 'freeride';
    this.physics.compActive = false;
    this.physics.resetToSummit(0, 0, 0);
    this.camHeading = 0;

    this.ui.setResortHeader(resort, this.highScores[resort.id] || 0);
    this.ui.hideRunEndCard();
    this.ui.hideCompResults();
    this.ui.hideSummitChooser();
    this.ui.setLiftOverlay(false);
    this.ui.clearCombo();
    this.ui.setLiveTrick('');
    this.ui.updateCompHud(this.physics.getCompTelemetry());

    if (dropInNow) {
      this._hideAllModals();
      this.mode = 'playing';
      this.ui.setTitleVisible(false);
      this.audio.init();
      this.ui.showSummitChooser(resort, null);
      this.ui.showBanner(resort.name.toUpperCase(), `${resort.elevation} • 360° 4-Side Mountain • 5 Lifts`, resort.theme.bannerAccent);
    }
  }

  startPlaying() {
    this.audio.init();
    this._hideAllModals();
    this.mode = 'playing';
    this.ui.setTitleVisible(false);
    this.physics.resetToSummit(0, 0, 0);
    this.camHeading = 0;
    const r = this.world.resort;
    this.ui.showSummitChooser(r, null);
    this.ui.showBanner(r.name.toUpperCase(), '360° Summit Peak — Pick North, South, East or West, or ski off any side!', '#38bdf8');
  }

  toggleRestaurant() {
    this.audio.init();
    this._hideAllModals();
    if (this.mode !== 'playing') {
      this.mode = 'playing';
      this.ui.setTitleVisible(false);
    }
    this.ui.hideRunEndCard();
    this.ui.hideCompResults();
    if (this.physics.inRestaurant) {
      this.physics.exitRestaurant(false);
    } else {
      this.physics.enterRestaurant();
    }
  }

  handleRestaurantAction() {
    this.audio.init();
    if (this.physics.inRestaurant) {
      if (this.physics.nearOrderCounter) this.openModal('shop');
      else this.physics.exitRestaurant(false);
    } else if (this.physics.nearRestaurantDoor) {
      this.physics.enterRestaurant(this.physics.nearRestaurantDoor);
    } else {
      this.physics.enterRestaurant();
    }
  }

  startCompetition(compId) {
    this.audio.init();
    this._hideAllModals();
    this.ui.hideCompResults();
    this.ui.hideRunEndCard();
    this.ui.hideSummitChooser();
    this.ui.setLiftOverlay(false);
    this.ui.clearCombo();
    this.mode = 'playing';
    this.ui.setTitleVisible(false);
    this.tracks.clear();
    this.physics.startCompetition(compId);
    this.camHeading = this.physics.heading;
  }

  dropToTarget(targetKey = 'summit') {
    this.audio.init();
    this.ui.hideRunEndCard();
    this.ui.hideCompResults();
    this.ui.setLiftOverlay(false);
    this.ui.clearCombo();
    this.ui.setLiveTrick('');
    this.physics.compMode = 'freeride';
    this.physics.compActive = false;
    this.ui.updateCompHud(this.physics.getCompTelemetry());

    const targets = {
      summit:       { x: 0,    z: 0,   h: 0,              label: '🏔️ 360° SUMMIT PEAK — PICK ANY SIDE!', openChooser: true },
      north:        { x: 6,    z: 58,  h: 0,              label: '⬆️ NORTH FACE — SNOWPARK & BIG AIR' },
      north_park:   { x: 6,    z: 58,  h: 0,              label: '⬆️ NORTH FACE — GIANT KICKER LINE' },
      north_rails:  { x: -38,  z: 68,  h: 0,              label: '⬆️ NORTH FACE — PRO JIB & RAILS' },
      north_pipe:   { x: 78,   z: 105, h: 0,              label: '⬆️ NORTH FACE — 22FT SUPERPIPE' },
      north_blue:   { x: -40,  z: 78,  h: 0,              label: '⬆️ NORTH FACE — BLUE CRUISER' },
      south:        { x: 0,    z: -58, h: Math.PI,        label: '⬇️ SOUTH FACE — SUNNY PISTES & SLALOM' },
      south_blue:   { x: 34,   z: -78, h: Math.PI,        label: '⬇️ SOUTH FACE — SUNNY BLUE BOULEVARD' },
      south_red:    { x: -34,  z: -78, h: Math.PI,        label: '⬇️ SOUTH FACE — CARVING RED PISTE' },
      south_slalom: { x: 0,    z: -76, h: Math.PI,        label: '⬇️ SOUTH FACE — FIS GIANT SLALOM' },
      east:         { x: 78,   z: -24, h: Math.PI * 0.5,  label: '➡️ EAST FACE — GLACIER RED RIDGE' },
      east_red:     { x: 78,   z: -24, h: Math.PI * 0.5,  label: '➡️ EAST FACE — GLACIER RED RIDGE' },
      east_bowl:    { x: 78,   z: 32,  h: Math.PI * 0.5,  label: '➡️ EAST FACE — STEEP CLIFF CHUTE' },
      west:         { x: -78,  z: -28, h: -Math.PI * 0.5, label: '⬅️ WEST FACE — OFF-PISTE POWDER BOWL' },
      west_pow:     { x: -78,  z: -28, h: -Math.PI * 0.5, label: '⬅️ WEST FACE — DEEP POWDER BOWL' },
      west_red:     { x: -78,  z: 26,  h: -Math.PI * 0.5, label: '⬅️ WEST FACE — SPRUCE FOREST RED' }
    };
    const t = targets[targetKey] || targets.summit;
    this.physics.resetToSummit(t.x, t.z, t.h);
    this.camHeading = t.h;
    if (t.openChooser) {
      this.ui.showSummitChooser(this.world.resort, null);
    } else {
      this.ui.hideSummitChooser();
    }
    this.ui.showToast(t.label, '#38bdf8');
  }

  resetRun() {
    this.dropToTarget('summit');
  }

  takeLift(liftType = null) {
    this.audio.init();
    this._hideAllModals();
    if (this.mode !== 'playing') {
      this.mode = 'playing';
      this.ui.setTitleVisible(false);
    }
    this.ui.hideRunEndCard();
    this.ui.hideCompResults();
    this.ui.hideSummitChooser();
    this.physics.boardLift(liftType);
  }

  toggleRideType() {
    this.audio.init();
    const next = this.riderConfig.rideType === 'snowboard' ? 'ski' : 'snowboard';
    this.updateRiderConfig({ rideType: next });
    this.tracks.breakTrack();
    this.ui.showToast(next === 'snowboard' ? '🏂 SWITCHED TO SNOWBOARD!' : '🎿 SWITCHED TO TWIN-TIP SKIS!', '#38bdf8');
  }

  _hideAllModals() {
    this.ui.toggleLocker(false);
    this.ui.toggleShop(false);
    this.ui.toggleCareer(false);
    this.ui.toggleResorts(false);
    this.ui.toggleComps(false);
  }

  openModal(modalName) {
    this.audio.init();
    if (this.mode === 'title' || this.mode === 'playing') {
      this.prevModeBeforeModal = this.mode;
    }
    this._hideAllModals();
    this.mode = modalName;
    this.ui.el.hud.classList.add('hidden');
    this.ui.el.titleOverlay.classList.add('hidden');

    if (modalName === 'locker') {
      this.orbitAngle = 0.42;
      this.ui.toggleLocker(true, this.riderConfig, this.career);
    } else if (modalName === 'shop') {
      this.ui.toggleShop(true, this.career);
    } else if (modalName === 'career') {
      this.ui.toggleCareer(true, this.career);
    } else if (modalName === 'resorts') {
      this.ui.toggleResorts(true, this.currentResortId, this.highScores);
    } else if (modalName === 'comps') {
      this.ui.toggleComps(true, this.physics.compMode);
    }
  }

  closeModal() {
    this._hideAllModals();
    this.mode = this.prevModeBeforeModal === 'title' ? 'title' : 'playing';
    this.ui.setTitleVisible(this.mode === 'title');
  }

  updateRiderConfig(patch) {
    this.riderConfig = { ...this.riderConfig, ...patch };
    this.skier.applyConfig(this.riderConfig);
    this.ui.syncRideTypeBadge(this.riderConfig.rideType === 'snowboard');
    this.audio.playTick();
    try { localStorage.setItem(STORAGE_KEY_RIDER, JSON.stringify(this.riderConfig)); } catch { /* ignore */ }
  }

  _bindInputs() {
    const keyMap = {
      KeyA: 'left', ArrowLeft: 'left',
      KeyD: 'right', ArrowRight: 'right',
      KeyW: 'up', ArrowUp: 'up',
      KeyS: 'down', ArrowDown: 'down',
      Space: 'space',
      KeyB: 'butter',
      KeyJ: 'grabMute',
      KeyK: 'grabTail',
      KeyI: 'grabJapan',
      KeyU: 'grabBlunt',
      KeyO: 'grabOcto'
    };

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const code = e.code;

      if (code === 'Escape') {
        if (!['title', 'playing'].includes(this.mode)) this.closeModal();
        else this.ui.toggleControls(false);
        return;
      }
      if (code === 'KeyC') { this.mode === 'locker' ? this.closeModal() : this.openModal('locker'); return; }
      if (code === 'KeyP') { this.mode === 'shop' ? this.closeModal() : this.openModal('shop'); return; }
      if (code === 'KeyV') { this.mode === 'career' ? this.closeModal() : this.openModal('career'); return; }
      if (code === 'KeyM') { this.mode === 'resorts' ? this.closeModal() : this.openModal('resorts'); return; }
      if (code === 'KeyT') { this.mode === 'comps' ? this.closeModal() : this.openModal('comps'); return; }
      if (code === 'KeyH') { this.ui.toggleControls(this.ui.el.controlsModal.classList.contains('hidden')); return; }

      if (this.mode !== 'playing') {
        if (this.mode === 'title' && (code === 'Space' || code === 'Enter')) this.startPlaying();
        return;
      }

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
      this.audio.init();

      if (keyMap[code]) this.input[keyMap[code]] = true;
      if (e.repeat) return;

      if (code === 'KeyG') { this.toggleRideType(); return; }

      if (code.startsWith('Digit')) {
        const idx = Number(code.replace('Digit', '')) - 1;
        if (idx >= 0 && idx < TRICK_CATALOG.length) {
          this.physics.triggerNamedTrick(TRICK_CATALOG[idx].id, this.input.right ? -1 : 1);
        }
      }

      if (code === 'KeyQ') this.physics.triggerRailSwitchUp(1);
      if (code === 'KeyE') {
        if (this.physics.grinding) {
          this.physics.triggerRailSwitchUp(-1);
        } else if (this.physics.inRestaurant) {
          if (this.physics.nearOrderCounter) this.openModal('shop');
          else this.physics.exitRestaurant(false);
        } else if (this.physics.nearRestaurantDoor) {
          this.physics.enterRestaurant(this.physics.nearRestaurantDoor);
        }
      }
      if (code === 'KeyX') this.physics.toggleSwitch();

      if (code === 'KeyL') {
        if (this.physics.onLift) this.physics.disembarkLiftAtSummit();
        else this.takeLift();
      }
      if (code === 'Enter' && this.physics.onLift) this.physics.disembarkLiftAtSummit();
      if (code === 'KeyR') this.resetRun(0);
    });

    window.addEventListener('keyup', (e) => {
      const field = keyMap[e.code];
      if (field) this.input[field] = false;
    });

    this.canvas.addEventListener('pointerdown', (e) => { this.isDragging = true; this.lastPointerX = e.clientX; });
    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      if (this.mode === 'locker' || this.physics.onLift) this.orbitAngle -= dx * 0.011;
    });
    window.addEventListener('pointerup', () => { this.isDragging = false; });
  }

  _updateCamera(dt) {
    const p = this.physics.pos;

    if (this.mode === 'locker') {
      if (!this.isDragging) this.orbitAngle += dt * 0.25;
      const dist = 3.75;
      const yaw = this.physics.heading + this.physics.visualYawOffset + this.orbitAngle;
      const targetPos = new THREE.Vector3(p.x + Math.sin(yaw) * dist, p.y + 1.28, p.z + Math.cos(yaw) * dist);
      const rightVec = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const targetLook = new THREE.Vector3(p.x, p.y + 0.88, p.z).addScaledVector(rightVec, 0.85);

      this.camPos.lerp(targetPos, Math.min(1, dt * 8));
      this.camLook.lerp(targetLook, Math.min(1, dt * 8));
      this.camera.fov += (45 - this.camera.fov) * Math.min(1, dt * 7);
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.mode !== 'playing') {
      this.orbitAngle += dt * 0.14;
      const rad = 22.0;
      const targetPos = new THREE.Vector3(Math.sin(this.orbitAngle) * rad, 11.5, Math.cos(this.orbitAngle) * rad);
      const targetLook = new THREE.Vector3(-Math.sin(this.orbitAngle) * 35, -14.0, -Math.cos(this.orbitAngle) * 35);
      this.camPos.lerp(targetPos, Math.min(1, dt * 4));
      this.camLook.lerp(targetLook, Math.min(1, dt * 4));
      this.camera.fov += (60 - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.physics.onLift) {
      const isBtn = this.physics.liftType === 'button';
      const dist = isBtn ? 8.2 : 13.0;
      const liftYaw = this.physics.heading + this.orbitAngle;
      const targetPos = new THREE.Vector3(
        p.x - Math.sin(liftYaw) * dist,
        p.y + (isBtn ? 3.2 : 4.5),
        p.z - Math.cos(liftYaw) * dist
      );
      const targetLook = new THREE.Vector3(
        p.x + Math.sin(this.physics.heading) * 28,
        p.y + (isBtn ? 0.5 : 1.5),
        p.z + Math.cos(this.physics.heading) * 28
      );
      this.camPos.lerp(targetPos, Math.min(1, dt * 5));
      this.camLook.lerp(targetLook, Math.min(1, dt * 5));
      this.camera.fov += (65 - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    // Cozy Walkable Alpine Restaurant Interior Camera (over-the-shoulder view clamped cleanly inside chalet walls!)
    if (this.physics.inRestaurant && this.physics.activeRestaurant) {
      const r = this.physics.activeRestaurant;
      const followDist = 3.55;
      const followHeight = 2.02;
      const hdg = this.physics.heading;
      const targetPos = new THREE.Vector3(
        p.x - Math.sin(hdg) * followDist,
        p.y + followHeight,
        p.z - Math.cos(hdg) * followDist
      );
      targetPos.x = Math.max(r.cx - r.halfW + 0.85, Math.min(r.cx + r.halfW - 0.85, targetPos.x));
      targetPos.z = Math.max(r.cz - r.halfD + 0.85, Math.min(r.cz + r.halfD - 0.85, targetPos.z));
      targetPos.y = Math.min(r.floorY + (r.height || 8.0) - 1.35, targetPos.y);

      const targetLook = new THREE.Vector3(
        p.x + Math.sin(hdg) * 3.8,
        p.y + 1.48,
        p.z + Math.cos(hdg) * 3.8
      );
      this.camPos.lerp(targetPos, Math.min(1, dt * 8.5));
      this.camLook.lerp(targetLook, Math.min(1, dt * 10));
      this.camera.fov += (58 - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    // 360° Smooth Spring-Follow Chase Camera — works identically going NORTH, SOUTH, EAST, WEST or spinning 360° at the Summit!
    const speed = Math.hypot(this.physics.vel.x, this.physics.vel.z);
    const inAir = !this.physics.grounded && !this.physics.grinding && !this.physics.fallPhase;
    const isFalling = !!this.physics.fallPhase;
    const airPull = inAir ? 2.4 : (isFalling ? -1.4 : 0);

    const followRate = speed < 3.5 ? 7.5 : 5.6;
    const hDiff = normalizeAngle(this.physics.heading - this.camHeading);
    this.camHeading = normalizeAngle(this.camHeading + hDiff * Math.min(1, dt * followRate));
    const camHeading = this.camHeading;
    const followDist = 6.9 + airPull + Math.min(2.1, speed * 0.055);
    const followHeight = isFalling ? 2.3 : (3.15 + (inAir ? 0.8 : 0));

    const targetPos = new THREE.Vector3(
      p.x - Math.sin(camHeading) * followDist,
      p.y + followHeight,
      p.z - Math.cos(camHeading) * followDist
    );

    const camGround = this.world.sampleSurface(targetPos.x, targetPos.z).y;
    if (targetPos.y < camGround + 1.55) targetPos.y = camGround + 1.55;

    const targetLook = new THREE.Vector3(
      p.x + Math.sin(camHeading) * (isFalling ? 1.5 : 8.5),
      p.y + (inAir ? 0.65 : (isFalling ? 0.65 : 0.92)),
      p.z + Math.cos(camHeading) * (isFalling ? 2.0 : 10.5)
    );

    this.camPos.lerp(targetPos, Math.min(1, dt * 8.5));
    this.camLook.lerp(targetLook, Math.min(1, dt * 11));

    const targetFov = 62 + Math.min(11, speed * 0.32) + (inAir ? 4 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 5);
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    if (this.world.sunLight) {
      const th = this.world.resort.theme;
      this.world.sunLight.position.set(p.x + th.sunPos[0] * 0.5, p.y + th.sunPos[1] * 0.5, p.z + th.sunPos[2] * 0.5);
      this.world.sunLight.target.position.copy(p);
      this.world.sunLight.target.updateMatrixWorld();
    }
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.mode === 'playing') {
      this.physics.update(dt, this.input);
      const tel = this.physics.getTelemetry();
      this.ui.updateTelemetry(tel);
      // Automatically dismiss the Summit Face Chooser the moment the player skis away from the Summit Plateau!
      if (Math.hypot(this.physics.pos.x, this.physics.pos.z) > 64) {
        this.ui.hideSummitChooser();
      }
    } else {
      this.skier.updatePose({
        grounded: true,
        indoors: !!this.physics.inRestaurant,
        walkSpeed: 0,
        steer: 0,
        crouchCharge: 0,
        isSwitch: false
      }, dt);
      this.audio.updateContinuous({ grounded: false, grinding: false, onLift: false, speed: 0, carveIntensity: 0 });
    }

    this.npcs.update(dt, this.world, this.physics.pos);
    this.world.update(dt, this.physics.pos);
    this._updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__skiGame = new SkiParkGame();
});
