import * as THREE from '../vendor/three.module.min.js';
import { TRICK_CATALOG, GRAB_CATALOG, COMPETITIONS } from './catalog.js';

// World Coordinate Reference:
// +Z = downhill forward. Camera behind at -Z looking toward +Z.
// +X = SCREEN LEFT, -X = SCREEN RIGHT.
// heading = 0 faces +Z; heading > 0 steers toward +X (Left); heading < 0 steers toward -X (Right).

const GRAVITY = 24.5;
const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class SkiPhysics {
  constructor(world, skier, tracks, audio, callbacks) {
    this.world = world;
    this.skier = skier;
    this.tracks = tracks;
    this.audio = audio;
    this.cb = callbacks || {};

    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.heading = 0;
    this.visualYawOffset = 0;
    this.isSwitch = false;
    this.manualSwitch = false;
    this.switchRevertTimer = 0;

    this.grounded = true;
    this.grinding = false;
    this.onLift = false;
    this.liftType = null; // 'chair' | 'button' | 'gondola'

    // Realistic multi-stage Crash -> Slide -> Lying -> Get-Back-Up State!
    this.fallPhase = null; // null | 'tumble' | 'lying' | 'getting_up'
    this.fallTimer = 0;
    this.getUpProgress = 0;
    this.landingCompression = 0;

    // Pop / Crouch / Butter / Carving
    this.crouchCharge = 0;
    this.wasSpaceHeld = false;
    this.buttering = false;
    this.butterSpin = 0;
    this.steer = 0;
    this.tucking = false;

    // Takeoff & Halfpipe tracking
    this.onJumpTakeoff = false;
    this.lastJump = null;
    this.airTime = 0;
    this.peakAirHeight = 0;
    this.launchHeight = 0;
    this.inHalfpipe = false;
    this.activePipe = null;
    this.pipeCooldown = 0;
    this.pipeHitCount = 0;

    // Aerial Quaternion Trick Engine (true real-life kinematics!)
    this.queuedTrick = null;
    this.activeTrick = null;
    this.activeGrab = null;
    this.grabBonusAccum = 0;
    this.grabsDoneThisAir = new Set();
    this.freeYaw = 0;
    this.freePitch = 0;
    this.freeRoll = 0;
    this.airQuat = new THREE.Quaternion();
    this.tumbleEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.launchedSwitch = false;
    this.perfectPop = false;

    // Reusable temp quaternions/vectors (zero GC!)
    this._q1 = new THREE.Quaternion();
    this._q2 = new THREE.Quaternion();
    this._q3 = new THREE.Quaternion();
    this._tmpAxis = new THREE.Vector3();
    this._tmpUp = new THREE.Vector3();

    // Rail Grinding State
    this.activeRail = null;
    this.railDist = 0;
    this.railSpeed = 0;
    this.railBalance = 0;
    this.railStanceYaw = 0;
    this.railPress = null;
    this.railSwitchUps = 0;
    this.railCooldown = 0;
    this.railStartDist = 0;
    this.worldRecordAwarded = false;

    // Multi-Lift State
    this.liftProgress = 0;
    this.liftFastForward = false;

    // Run Scoring & Combo State
    this.runScore = 0;
    this.comboScore = 0;
    this.comboMult = 1;
    this.comboTimer = 0;
    this.comboList = [];
    this.bestTrickScore = 0;
    this.bestTrickName = '—';
    this.tricksLanded = 0;
    this.runFinishedShown = false;

    // Active Café Food & Drink Boosts (array of { item, remaining })
    this.activeBuffs = [];

    // Competition System State
    this.compMode = 'freeride'; // 'freeride' | 'slalom' | 'slopestyle' | 'superpipe' | 'bigair' | 'freeride_tour'
    this.compActive = false;
    this.compCountdown = 0;
    this.compTime = 0;
    this.slalomNextGate = 0;
    this.slalomPassed = 0;
    this.slalomMissed = 0;
    this.slalomPenalty = 0;
    this.compUniqueTricks = new Set();
    this.compMaxAir = 0;
    this.compCrashes = 0;
    this.compFinished = false;

    // Walkable Alpine Restaurant Interior Mode (park skis at rack, walk inside to Chef & ordering counter!)
    this.inRestaurant = false;
    this.activeRestaurant = null;
    this.nearRestaurantDoor = null;
    this.nearOrderCounter = false;
    this.walkSpeed = 0;
    this.restaurantExitCooldown = 0;

    this.resetToSummit(0);
  }

  addBuff(shopItem) {
    const existing = this.activeBuffs.find(b => b.item.id === shopItem.id);
    if (existing) {
      existing.remaining = shopItem.duration;
    } else {
      this.activeBuffs.push({ item: shopItem, remaining: shopItem.duration });
    }
    this.cb.onBuffsChange?.(this.activeBuffs);
  }

  getCombinedBuffs() {
    const res = {
      speedMult: 1,
      popMult: 1,
      spinMult: 1,
      railMult: 1,
      carveMult: 1,
      powderMult: 1,
      scoreMult: 1,
      stompBoost: 0
    };
    for (let i = 0; i < this.activeBuffs.length; i++) {
      const bf = this.activeBuffs[i].item.buffs;
      if (bf.speedMult) res.speedMult = Math.max(res.speedMult, bf.speedMult);
      if (bf.popMult) res.popMult = Math.max(res.popMult, bf.popMult);
      if (bf.spinMult) res.spinMult = Math.max(res.spinMult, bf.spinMult);
      if (bf.railMult) res.railMult = Math.max(res.railMult, bf.railMult);
      if (bf.carveMult) res.carveMult = Math.max(res.carveMult, bf.carveMult);
      if (bf.powderMult) res.powderMult = Math.max(res.powderMult, bf.powderMult);
      if (bf.scoreMult) res.scoreMult = Math.max(res.scoreMult, bf.scoreMult);
      if (bf.stompBoost) res.stompBoost = Math.max(res.stompBoost, bf.stompBoost);
    }
    return res;
  }

  startCompetition(compId) {
    const comp = COMPETITIONS.find(c => c.id === compId) || COMPETITIONS[0];
    this.compMode = comp.id;
    this.compFinished = false;
    this.compTime = 0;
    this.slalomNextGate = 0;
    this.slalomPassed = 0;
    this.slalomMissed = 0;
    this.slalomPenalty = 0;
    this.compUniqueTricks.clear();
    this.compMaxAir = 0;
    this.compCrashes = 0;

    if (comp.id === 'freeride') {
      this.compActive = false;
      this.compCountdown = 0;
      this.resetToSummit(0, 0, 0);
      this.cb.onCompetitionUpdate?.(this.getCompTelemetry());
      return;
    }

    let startX = 6;
    let startZ = 52;
    let startHeading = 0;
    if (comp.id === 'slalom') {
      startX = this.world.resort.slalom.cx;
      startZ = this.world.resort.slalom.zStart + 12; // South Face Slalom Start!
      startHeading = Math.PI;
    } else if (comp.id === 'superpipe') {
      startX = this.world.resort.halfpipes[0]?.cx || 78;
      startZ = (this.world.resort.halfpipes[0]?.zStart || 135) - 34;
      startHeading = 0;
    } else if (comp.id === 'bigair') {
      startX = 26;
      startZ = 54;
      startHeading = 0;
    } else if (comp.id === 'freeride_tour') {
      startX = -78;
      startZ = -48;
      startHeading = -Math.PI * 0.5; // West Face Powder Bowl!
    }

    this.resetToSummit(startX, startZ, startHeading);
    this.compActive = true;
    this.compCountdown = 2.6; // Crisp 3-2-1-GO start!
    this.vel.set(0, 0, 0);
    this.cb.onCompetitionUpdate?.(this.getCompTelemetry());
  }

  resetToSummit(laneX = 0, startZ = 0, heading = 0) {
    const r = this.world.resort;
    if (!r) return;
    if (this.inRestaurant) this.exitRestaurant(true);
    const s = this.world.sampleSurface(laneX, startZ);
    this.pos.set(laneX, s.y, startZ);
    this.heading = normalizeAngle(heading);
    const atPeakHub = Math.hypot(laneX, startZ) < 18;
    const initSpeed = atPeakHub ? 0.0 : 9.5;
    this.vel.set(Math.sin(this.heading) * initSpeed, 0, Math.cos(this.heading) * initSpeed);
    this.visualYawOffset = 0;
    this.isSwitch = false;
    this.manualSwitch = false;
    this.switchRevertTimer = 0;

    this.grounded = true;
    this.grinding = false;
    this.onLift = false;
    this.liftType = null;
    this.world.setPlayerLiftVisual(null, null);

    this.fallPhase = null;
    this.fallTimer = 0;
    this.getUpProgress = 0;
    this.landingCompression = 0;
    this.crouchCharge = 0;
    this.buttering = false;
    this.butterSpin = 0;

    this.onJumpTakeoff = false;
    this.lastJump = null;
    this.inHalfpipe = false;
    this.activePipe = null;
    this.pipeHitCount = 0;
    this.activeRail = null;
    this.railCooldown = 0;

    this._clearAirTrickState();
    this.queuedTrick = null;
    this.tracks?.breakTrack();

    this.runScore = 0;
    this.comboScore = 0;
    this.comboMult = 1;
    this.comboTimer = 0;
    this.comboList = [];
    this.bestTrickScore = 0;
    this.bestTrickName = '—';
    this.tricksLanded = 0;
    this.runFinishedShown = false;
    this.worldRecordAwarded = false;

    this.cb.onFallChange?.(null);
    this._syncSkierTransform(0.016);
  }

  _clearAirTrickState() {
    this.activeTrick = null;
    this.activeGrab = null;
    this.grabBonusAccum = 0;
    this.grabsDoneThisAir.clear();
    this.freeYaw = 0;
    this.freePitch = 0;
    this.freeRoll = 0;
    this.airQuat.identity();
    this.airTime = 0;
    this.perfectPop = false;
  }

  // Board ANY of the 5 Working Lifts serving ALL 4 Sides of the Mountain back to the 360° Summit Peak!
  boardLift(requestedType = null) {
    if (this.onLift) return;
    if (this.inRestaurant) this.exitRestaurant(true);
    this.bankCombo();
    this.fallPhase = null;
    this.cb.onFallChange?.(null);

    const lifts = this.world.resort.lifts;
    let type = requestedType || this.world.getNearbyLiftZone(this.pos.x, this.pos.z);
    if (!type || !lifts[type]) {
      let bestDist = Infinity;
      for (const k of ['chair', 'button', 'gondola', 'westgondola', 'east']) {
        if (!lifts[k]) continue;
        const d = Math.hypot(this.pos.x - lifts[k].botX, this.pos.z - lifts[k].botZ);
        if (d < bestDist) { bestDist = d; type = k; }
      }
    }

    this.onLift = true;
    this.liftType = type;
    this.grinding = false;
    this.activeRail = null;
    this._clearAirTrickState();
    this.queuedTrick = null;
    this.tracks?.breakTrack();

    const def = lifts[type];
    const dx = def.topX - def.botX;
    const dz = def.topZ - def.botZ;
    const lenSq = Math.max(1, dx * dx + dz * dz);
    const curT = ((this.pos.x - def.botX) * dx + (this.pos.z - def.botZ) * dz) / lenSq;
    this.liftProgress = Math.max(0.0, Math.min(0.75, curT));
    this.liftFastForward = false;
    this.cb.onLiftChange?.(true, type);
  }

  disembarkLiftAtSummit() {
    const prevType = this.liftType || 'chair';
    const def = this.world.resort.lifts[prevType] || this.world.resort.lifts.chair;
    this.onLift = false;
    this.liftType = null;
    this.liftFastForward = false;
    this.world.setPlayerLiftVisual(null, null);
    this.cb.onLiftChange?.(false, null);

    // Drop off at the 360° Summit Peak (or mid-park top station) — choose ANY side of the mountain!
    this.resetToSummit(def.dropX, def.dropZ, def.dropHeading || 0);
    if (def.toSummit !== false) {
      this.cb.onSummitArrived?.(def);
      this.cb.onBanner?.('360° SUMMIT PEAK', 'Choose North, South, East or West — or ski off any side!', '#38bdf8');
    } else {
      this.cb.onBanner?.(def.name.toUpperCase(), 'Unloaded at Park Top Station — drop in!', '#38bdf8');
    }
  }

  // Step inside the Alpine Restaurant or Summit Café (parks skis on outdoor rack, switches to indoor walking!)
  enterRestaurant(requestedRest = null) {
    const list = this.world.restaurants || [];
    if (list.length === 0) return false;
    let rest = requestedRest || this.nearRestaurantDoor;
    if (!rest) {
      let bestDist = Infinity;
      for (let i = 0; i < list.length; i++) {
        const d = Math.hypot(this.pos.x - list[i].doorX, this.pos.z - list[i].doorZ);
        if (d < bestDist) { bestDist = d; rest = list[i]; }
      }
    }
    if (!rest) return false;

    this.bankCombo();
    this.onLift = false;
    this.liftType = null;
    this.world.setPlayerLiftVisual(null, null);
    this.grinding = false;
    this.activeRail = null;
    this.fallPhase = null;
    this._clearAirTrickState();
    this.queuedTrick = null;
    this.tracks?.breakTrack();

    this.inRestaurant = true;
    this.activeRestaurant = rest;
    this.nearRestaurantDoor = null;
    this.grounded = true;
    this.isSwitch = false;
    this.manualSwitch = false;
    this.switchRevertTimer = 0;
    this.walkSpeed = 0;
    this.vel.set(0, 0, 0);

    this.pos.set(rest.enterX, rest.floorY, rest.enterZ);
    // Face directly toward the glowing ordering counter & chef!
    this.heading = rest.doorFaceSign < 0 ? 0 : Math.PI;
    this.visualYawOffset = 0;
    if (rest.rackSkisGroup) rest.rackSkisGroup.visible = true;
    this.skier.setIndoorsMode(true);
    this.nearOrderCounter = Math.hypot(this.pos.x - rest.counterX, this.pos.z - rest.counterZ) < 6.4;

    this.cb.onFallChange?.(null);
    this.cb.onRestaurantChange?.(true, rest);
    this.cb.onBanner?.(rest.name.toUpperCase(), 'Walk to the Chef at the counter & press [E] or [P] to order!', '#facc15');
    return true;
  }

  exitRestaurant(silent = false) {
    if (!this.inRestaurant || !this.activeRestaurant) return;
    const r = this.activeRestaurant;
    if (r.rackSkisGroup) r.rackSkisGroup.visible = false;

    this.inRestaurant = false;
    this.activeRestaurant = null;
    this.nearOrderCounter = false;
    this.walkSpeed = 0;
    this.restaurantExitCooldown = 1.8;
    this.skier.setIndoorsMode(false);

    if (!silent) {
      const ey = this.world.sampleSurface(r.exitX, r.exitZ).y;
      this.pos.set(r.exitX, ey, r.exitZ);
      this.heading = r.doorFaceSign < 0 ? -0.45 : 0;
      this.vel.set(0, 0, r.doorFaceSign > 0 ? 6.5 : 0);
      this.tracks?.breakTrack();
      this.cb.onRestaurantChange?.(false, null);
      this.cb.onToast?.('OUT ON THE SNOW — SKIS CLICKED IN!', '#38bdf8');
    }
  }

  triggerGetUp() {
    if (this.fallPhase === 'lying') {
      this.fallPhase = 'getting_up';
      this.getUpProgress = 0;
      this.audio.playTick();
      this.cb.onFallChange?.('getting_up');
    }
  }

  toggleSwitch() {
    if (!this.grounded || this.grinding || this.onLift || this.fallPhase) return;
    this.isSwitch = !this.isSwitch;
    this.manualSwitch = this.isSwitch;
    this.switchRevertTimer = 0;
    this.audio.playTick();
    this.cb.onToast?.(this.isSwitch ? 'SWITCH STANCE (+35% BONUS)' : 'REGULAR STANCE', '#38bdf8');
  }

  triggerNamedTrick(trickId, dir = 1) {
    if (this.onLift || this.fallPhase) return;
    const def = TRICK_CATALOG.find(t => t.id === trickId);
    if (!def) return;

    if (this.grinding) {
      this._popOffRail(dir, def);
      return;
    }

    if (this.grounded) {
      this.queuedTrick = { def, dir };
      this.audio.playTick();
      this.cb.onQueueChange?.(def);
      return;
    }

    if (this.activeTrick && this.activeTrick.def.id === def.id) {
      if (this.activeTrick.level < 2 && this.activeTrick.progress < 0.78) {
        this.activeTrick.level += 1;
        this.activeTrick.duration = Math.max(this.activeTrick.duration, def.minAirTime * (1 + this.activeTrick.level * 0.36));
        if (def.kinematic === 'cork' || def.kinematic === 'misty' || def.kinematic === 'rodeo' || def.kinematic === 'bio') {
          this.activeTrick.landsSwitch = !this.activeTrick.landsSwitch;
        }
        this.audio.playPop(true);
        this.cb.onLiveTrick?.(this._getActiveTrickLabel());
      }
      return;
    }

    if (!this.activeTrick) {
      this._startNamedTrick(def, dir);
    }
  }

  _startNamedTrick(def, dir = 1) {
    const surfY = this.world.sampleSurface(this.pos.x, this.pos.z + this.vel.z * 0.6).y;
    const hAbove = Math.max(0.5, this.pos.y - surfY);
    const vy = this.vel.y;
    const estRemaining = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * GRAVITY * hAbove))) / GRAVITY;

    const eqPhys = this.skier.getEquipmentPhysics();
    const buffs = this.getCombinedBuffs();
    const minDur = def.minAirTime / (eqPhys.spinMult * buffs.spinMult);
    const dur = Math.max(minDur * 0.88, Math.min(estRemaining * 0.92, minDur * 1.48));

    this.activeTrick = {
      def,
      level: 0,
      dir,
      landsSwitch: def.landsSwitch,
      duration: Math.max(0.58, dur),
      elapsed: 0,
      progress: 0
    };
    this.queuedTrick = null;
    this.cb.onQueueChange?.(null);
    this.cb.onLiveTrick?.(this._getActiveTrickLabel());
  }

  // TEXTBOOK REAL-LIFE FLUID FREESTYLE TRICK KINEMATICS (Zero erratic axis wobble!)
  _computeTrickQuaternion(t) {
    const p = t.progress;
    // Smooth rhythmic angular momentum curve (crisp takeoff -> steady mid-air spin -> spot landing!)
    const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const blend = p * 0.72 + eased * 0.28;
    const d = t.dir;
    const kin = t.def.kinematic;
    const q1 = this._q1;
    const q2 = this._q2;
    const q3 = this._q3;

    if (kin === 'spin') {
      // Pure upright vertical flat spin (360 / 720 / 1080) with subtle stylish mid-air lean
      const turns = t.level === 0 ? 1.0 : (t.level === 1 ? 2.0 : 3.0);
      q1.setFromAxisAngle(AXIS_Y, Math.PI * 2 * turns * d * blend);
      q2.setFromAxisAngle(AXIS_Z, Math.sin(p * Math.PI) * 0.14 * d);
      this.airQuat.copy(q1).multiply(q2);
      return;
    }

    if (kin === 'backflip') {
      // Pure smooth laid-out backward somersault!
      const turns = t.level >= 1 ? 2.0 : 1.0;
      this.airQuat.setFromAxisAngle(AXIS_X, -Math.PI * 2 * turns * blend);
      return;
    }

    if (kin === 'frontflip') {
      // Pure smooth forward nose-over-tail frontflip!
      const turns = t.level >= 2 ? 2.0 : 1.0;
      this.airQuat.setFromAxisAngle(AXIS_X, Math.PI * 2 * turns * blend);
      return;
    }

    if (kin === 'lincoln') {
      // Pure sideways cartwheel barrel roll facing straight downhill the entire flip!
      const turns = t.level >= 1 ? 2.0 : 1.0;
      this.airQuat.setFromAxisAngle(AXIS_Z, Math.PI * 2 * turns * d * blend);
      return;
    }

    if (kin === 'cork') {
      // TEXTBOOK REAL-LIFE CORK 720 / 900:
      // Smooth continuous 720° horizontal-inverted barrel! Lead shoulder dips back & sideways (~108° inverted!)
      // smoothly across the middle 60% of the 720°, skis whip diagonally high overhead, then opens cleanly upright to stomp!
      const turns = t.level >= 1 ? 2.5 : 2.0;
      const env = Math.pow(Math.sin(p * Math.PI), 0.75);
      q1.setFromAxisAngle(AXIS_Y, Math.PI * 2 * turns * d * blend);
      q2.setFromAxisAngle(AXIS_X, -env * 1.92);        // Smoothly dips past horizontal into true cork inversion!
      q3.setFromAxisAngle(AXIS_Z, env * 0.74 * d);     // Classic off-axis diagonal cork roll!
      this.airQuat.copy(q1).multiply(q2).multiply(q3);
      return;
    }

    if (kin === 'misty') {
      // TEXTBOOK MISTY 540 / 720:
      // Opposite front-side dive! Throws front shoulder forward & down into smooth forward-diagonal inversion across 540° -> Switch!
      const turns = t.level >= 1 ? 2.0 : 1.5;
      const env = Math.pow(Math.sin(p * Math.PI), 0.75);
      q1.setFromAxisAngle(AXIS_Y, Math.PI * 2 * turns * d * blend);
      q2.setFromAxisAngle(AXIS_X, env * 2.18);         // Forward nose-down dive inversion!
      q3.setFromAxisAngle(AXIS_Z, -env * 0.68 * d);
      this.airQuat.copy(q1).multiply(q2).multiply(q3);
      return;
    }

    if (kin === 'rodeo') {
      // TEXTBOOK RODEO 720 / 900:
      // Full arched laid-out 360° backflip wrapped cleanly inside a smooth 720° helicopter twist!
      const turns = t.level >= 1 ? 2.5 : 2.0;
      q1.setFromAxisAngle(AXIS_Y, Math.PI * 2 * turns * d * blend);
      q2.setFromAxisAngle(AXIS_X, -Math.PI * 2 * blend);
      q3.setFromAxisAngle(AXIS_Z, -Math.sin(p * Math.PI) * 0.42 * d);
      this.airQuat.copy(q1).multiply(q2).multiply(q3);
      return;
    }

    if (kin === 'dubcork') {
      // TEXTBOOK DOUBLE CORK 1080 / TRIPLE CORK 1440:
      // TWO clean rhythmic cork inversions (dip #1 at 270°, upright crest at 540°, dip #2 at 810°, stomp at 1080°)!
      const turns = t.level >= 1 ? 4.0 : 3.0;
      const dips = t.level >= 1 ? 3 : 2;
      const invWave = Math.pow(Math.abs(Math.sin(Math.PI * dips * p)), 0.72);
      q1.setFromAxisAngle(AXIS_Y, Math.PI * 2 * turns * d * blend);
      q2.setFromAxisAngle(AXIS_X, -invWave * 2.08);
      q3.setFromAxisAngle(AXIS_Z, invWave * 0.84 * d);
      this.airQuat.copy(q1).multiply(q2).multiply(q3);
      return;
    }

    if (kin === 'bio') {
      // TEXTBOOK BIO 900: Smooth forward nose-dipping off-axis cork across 2.5 turns into Switch!
      const turns = t.level >= 1 ? 3.5 : 2.5;
      const env = Math.pow(Math.sin(p * Math.PI), 0.72);
      q1.setFromAxisAngle(AXIS_Y, Math.PI * 2 * turns * d * blend);
      q2.setFromAxisAngle(AXIS_X, env * 1.98);
      q3.setFromAxisAngle(AXIS_Z, env * 0.72 * d);
      this.airQuat.copy(q1).multiply(q2).multiply(q3);
    }
  }

  _getActiveTrickLabel() {
    if (!this.activeTrick) return '';
    const t = this.activeTrick;
    const isSB = this.skier.isSnowboard();
    let base = isSB && t.def.sbName ? t.def.sbName : t.def.name;
    if (t.level === 1 && t.def.upgradeName) base = t.def.upgradeName;
    if (t.level >= 2 && t.def.tripleName) base = t.def.tripleName;
    const prefix = this.launchedSwitch ? (isSB ? 'Cab / Switch ' : 'Switch ') : '';
    const grabs = Array.from(this.grabsDoneThisAir);
    const grabSuffix = grabs.length > 0 ? ` • ${grabs[grabs.length - 1]}` : '';
    return `${prefix}${base}${grabSuffix}`;
  }

  triggerRailSwitchUp(dir) {
    if (!this.grinding) return;
    this.railSwitchUps++;
    this.railStanceYaw = normalizeAngle(this.railStanceYaw + dir * (Math.PI * 0.5));
    const names = this.skier.isSnowboard()
      ? ['FS Boardslide', 'BS Lipslide', '270 Swap', '50-50 Switch-Up']
      : ['Switch-Up', 'Lipslide', 'Backswap', '270 Swap'];
    const name = names[this.railSwitchUps % names.length];
    this.addComboTrick(name, 220);
    this.audio.playRailClank();
    this.world.emitSpray(this.pos, new THREE.Vector3(0, 1.5, 0), 8, 0xfef08a);
  }

  addComboTrick(name, basePoints) {
    this.comboList.push(name);
    this.compUniqueTricks.add(name.split(' • ')[0]);
    this.comboScore += Math.round(basePoints);
    this.comboMult = Math.min(8, 1 + Math.floor(this.comboList.length * 0.75));
    this.comboTimer = 3.2;
    this.cb.onComboUpdate?.({
      score: this.comboScore,
      mult: this.comboMult,
      list: this.comboList.slice(-4),
      latest: name
    });
  }

  bankCombo() {
    if (this.comboScore <= 0) return;
    const buffs = this.getCombinedBuffs();
    const total = Math.round(this.comboScore * this.comboMult * buffs.scoreMult);
    this.runScore += total;
    this.tricksLanded += this.comboList.length;
    const summaryLabel = this.comboList.join(' + ');
    if (total > this.bestTrickScore) {
      this.bestTrickScore = total;
      this.bestTrickName = summaryLabel.length > 42 ? `${this.comboList[0]} Combo` : summaryLabel;
    }
    const cashEarned = Math.max(15, Math.round(total * 0.045));
    this.cb.onEarnCash?.(cashEarned, summaryLabel);
    this.cb.onComboBanked?.({ total, label: summaryLabel, runScore: this.runScore, cash: cashEarned });
    this.comboScore = 0;
    this.comboMult = 1;
    this.comboTimer = 0;
    this.comboList = [];
  }

  failCombo(reason = 'WIPEOUT!') {
    this.compCrashes++;
    if (this.comboScore > 0) {
      this.cb.onComboBailed?.(reason, this.comboScore * this.comboMult);
    }
    this.comboScore = 0;
    this.comboMult = 1;
    this.comboTimer = 0;
    this.comboList = [];
  }

  update(dt, input) {
    if (!this.world.resort) return;
    const clampedDt = Math.min(dt, 0.045);

    if (this.railCooldown > 0) this.railCooldown -= clampedDt;
    if (this.pipeCooldown > 0) this.pipeCooldown -= clampedDt;
    if (this.restaurantExitCooldown > 0) this.restaurantExitCooldown -= clampedDt;
    if (this.landingCompression > 0) this.landingCompression = Math.max(0, this.landingCompression - clampedDt * 2.8);

    // Tick down active Alpine Café food & drink boost timers!
    if (this.activeBuffs.length > 0) {
      let changed = false;
      for (let i = this.activeBuffs.length - 1; i >= 0; i--) {
        this.activeBuffs[i].remaining -= clampedDt;
        if (this.activeBuffs[i].remaining <= 0) {
          this.activeBuffs.splice(i, 1);
          changed = true;
        }
      }
      if (changed) this.cb.onBuffsChange?.(this.activeBuffs);
    }

    // Competition Start Gate Countdown (3... 2... 1... GO!)
    if (this.compActive && this.compCountdown > 0) {
      const prevSec = Math.ceil(this.compCountdown);
      this.compCountdown -= clampedDt;
      const curSec = Math.ceil(this.compCountdown);
      if (curSec !== prevSec && curSec > 0) {
        this.audio.playTick();
        this.cb.onBanner?.(`${curSec}...`, 'READY IN START GATE', '#facc15');
      }
      if (this.compCountdown <= 0) {
        this.compCountdown = 0;
        this.vel.set(Math.sin(this.heading) * 12.0, 0, Math.cos(this.heading) * 12.0);
        this.audio.playPop(true);
        this.cb.onBanner?.('GO!!', this.compMode === 'slalom' ? 'Carve cleanly through every Red & Blue gate!' : 'Drop in & impress the judges!', '#22c55e');
      }
      this._syncSkierTransform(clampedDt);
      this.cb.onCompetitionUpdate?.(this.getCompTelemetry());
      return;
    }

    if (this.compActive && !this.compFinished) {
      this.compTime += clampedDt;
      this.cb.onCompetitionUpdate?.(this.getCompTelemetry());
    }

    // 0. WALKABLE ALPINE RESTAURANT INTERIOR MODE!
    if (this.inRestaurant) {
      this._updateIndoorWalking(clampedDt, input);
      return;
    }

    // 1. LIFT RIDE MODE (Chairlift, Button Lift, or Gondola!)
    if (this.onLift) {
      this._updateLiftRide(clampedDt, input);
      return;
    }

    // 2. REALISTIC CRASH -> SLIDE -> LYING IN SNOW -> GET BACK UP!
    if (this.fallPhase) {
      this._updateFallRecovery(clampedDt, input);
      return;
    }

    if (this.grounded && !this.grinding && this.comboScore > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) this.bankCombo();
    }

    // 3. RAIL GRINDING
    if (this.grinding) {
      this._updateRailGrind(clampedDt, input);
      this._syncSkierTransform(clampedDt);
      return;
    }

    const prevX = this.pos.x;
    const prevZ = this.pos.z;

    // 4. GROUNDED SKIING / SNOWBOARDING vs AIRBORNE
    if (this.grounded) {
      this._updateGrounded(clampedDt, input);
    } else {
      this._updateAirborne(clampedDt, input);
    }

    // REAL SOLID OBJECT COLLISION CHECK (trees, boulders, lift towers, chalets, arch pillars!)
    if (!this.fallPhase && !this.grinding) {
      const groundH = this.world.sampleSurface(this.pos.x, this.pos.z).y;
      if (this.pos.y - groundH < 4.5) {
        const col = this.world.resolveCollisions(this.pos, this.vel);
        if (col.hit) {
          this.pos.y = Math.max(this.pos.y, this.world.sampleSurface(this.pos.x, this.pos.z).y);
          if (col.hardImpact) {
            // Slammed into a solid object at high speed -> realistic crash & get-up!
            this.fallPhase = 'tumble';
            this.fallTimer = 0.85;
            this.grounded = true;
            this.tumbleEuler.set(0.45, 0, 0.35, 'YXZ');
            this.tracks?.breakTrack();
            this.audio.playCrash();
            this.world.emitSpray(this.pos, new THREE.Vector3(0, 3.2, 0), 22, 0xffffff, 1.4);
            this.failCombo(`HIT ${col.label.toUpperCase()}!`);
            this._clearAirTrickState();
            this.cb.onLiveTrick?.('');
            this.cb.onFallChange?.('tumble');
            this._syncSkierTransform(clampedDt);
            return;
          } else {
            this.audio.playTick();
          }
        }
      }
    }

    // Check Slalom Gate Crossings on the South Face Slalom Course!
    this._checkSlalomGates(prevX, prevZ, this.pos.x, this.pos.z);

    // Check proximity & automatic walk/ski-in through Open Restaurant Double Doors (Summit, North Base & South Base)!
    const restState = this.world.getRestaurantState(this.pos.x, this.pos.z);
    this.nearRestaurantDoor = restState.nearDoor ? restState.restaurant : null;
    this.nearOrderCounter = false;
    if (this.restaurantExitCooldown <= 0 && this.grounded && !this.onLift && !this.fallPhase && !this.compActive) {
      if (restState.inside && restState.restaurant) {
        this.enterRestaurant(restState.restaurant);
        return;
      }
      if (restState.nearDoor && restState.restaurant) {
        const r = restState.restaurant;
        if (Math.abs(this.pos.x - r.doorX) < r.doorHalfW && Math.abs(this.pos.z - r.doorZ) < 2.2) {
          this.enterRestaurant(r);
          return;
        }
      }
    }

    // 360° Full-Mountain Circular Resort Boundary & 4-Side Base Village Detection!
    const R_run = this.world.resort.mountainRadius || 760;
    const distFromPeak = Math.hypot(this.pos.x, this.pos.z);
    if (distFromPeak < 140) this.runFinishedShown = false;

    const maxR = R_run + 54;
    if (distFromPeak > maxR) {
      const invR = 1 / distFromPeak;
      const nx = this.pos.x * invR;
      const nz = this.pos.z * invR;
      this.pos.x = nx * maxR;
      this.pos.z = nz * maxR;
      const vr = this.vel.x * nx + this.vel.z * nz;
      if (vr > 0) {
        this.vel.x -= nx * vr;
        this.vel.z -= nz * vr;
      }
    }

    if (distFromPeak > R_run - 55) {
      this.bankCombo();
      if (this.compActive && !this.compFinished) {
        this._finishCompetition();
      } else if (!this.runFinishedShown) {
        this.runFinishedShown = true;
        this.cb.onRunEndApproach?.({
          runScore: this.runScore,
          bestTrickName: this.bestTrickName,
          bestTrickScore: this.bestTrickScore,
          tricksLanded: this.tricksLanded,
          face: this.world.getMountainFace(this.pos.x, this.pos.z)
        });
      }

      const nearLift = this.world.getNearbyLiftZone(this.pos.x, this.pos.z);
      if (nearLift && this.grounded && !this.compActive) {
        this.boardLift(nearLift);
        return;
      }
    }

    this._syncSkierTransform(clampedDt);
    this.tracks?.flush();
  }

  _updateIndoorWalking(dt, input) {
    const r = this.activeRestaurant;
    if (!r) { this.inRestaurant = false; return; }

    const turnIn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const moveIn = (input.up ? 1 : 0) - (input.down ? 1 : 0);

    this.heading = normalizeAngle(this.heading + turnIn * 2.55 * dt);
    const targetSpeed = moveIn * 4.8;
    this.vel.set(Math.sin(this.heading) * targetSpeed, 0, Math.cos(this.heading) * targetSpeed);
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.walkSpeed = Math.abs(targetSpeed);

    // Solid interior collisions (ordering counter, dining tables, walls!)
    this.world.resolveCollisions(this.pos, this.vel);

    // Keep player inside side walls & back wall, while allowing walking back out through the open doorway!
    this.pos.x = Math.max(r.cx - r.halfW + 1.05, Math.min(r.cx + r.halfW - 1.05, this.pos.x));
    if (r.doorFaceSign < 0) {
      this.pos.z = Math.min(r.cz + r.halfD - 1.05, this.pos.z);
    } else {
      this.pos.z = Math.max(r.cz - r.halfD + 1.05, this.pos.z);
    }

    const pastDoor = (this.pos.z - r.doorZ) * r.doorFaceSign;
    if (pastDoor > 0.65 && Math.abs(this.pos.x - r.doorX) < r.doorHalfW + 0.4) {
      this.exitRestaurant(false);
      return;
    }
    if (Math.abs(this.pos.x - r.doorX) >= r.doorHalfW - 0.25 && pastDoor > -0.85) {
      this.pos.z = r.doorZ - r.doorFaceSign * 0.85;
    }

    this.pos.y = r.floorY;
    this.nearOrderCounter = Math.hypot(this.pos.x - r.counterX, this.pos.z - r.counterZ) < 6.4;

    this.skier.root.position.copy(this.pos);
    this.skier.root.rotation.set(0, this.heading, 0, 'YXZ');
    this.skier.bodyPivot.quaternion.identity();
    this.skier.dropShadow.visible = true;
    this.skier.dropShadow.position.y = 0.04;
    this.skier.dropShadow.scale.setScalar(0.84);

    this.skier.updatePose({
      grounded: true,
      indoors: true,
      walkSpeed: this.walkSpeed,
      steer: turnIn
    }, dt);

    this.audio.updateContinuous({ grounded: false, grinding: false, onLift: false, speed: 0, carveIntensity: 0 });
  }

  _updateFallRecovery(dt, input) {
    if (this.fallPhase === 'tumble') {
      this.fallTimer -= dt;
      // Slide realistically downhill decelerating through snow!
      this.vel.multiplyScalar(Math.max(0, 1 - dt * 2.6));
      this.pos.addScaledVector(this.vel, dt);
      const s = this.world.sampleSurface(this.pos.x, this.pos.z);
      this.pos.y = s.y;
      this.tumbleEuler.x += dt * 4.2;
      this.tumbleEuler.z += dt * 3.1;
      this.airQuat.setFromEuler(this.tumbleEuler);

      if (Math.random() < 0.5) {
        this.world.emitSpray(this.pos, new THREE.Vector3(0, 1.8, 0.8), 2, 0xffffff, 1.2);
      }

      if (this.fallTimer <= 0 || this.vel.length() < 1.8) {
        this.fallPhase = 'lying';
        this.vel.set(0, 0, 0);
        this.airQuat.identity();
        this.cb.onFallChange?.('lying');
      }
    } else if (this.fallPhase === 'lying') {
      // Waiting on the snow for the player to press Space or W to get back up!
      if (input.space || input.up) {
        this.triggerGetUp();
      }
    } else if (this.fallPhase === 'getting_up') {
      this.getUpProgress += dt * 0.80; // ~1.25s smooth 3-stage realistic stand-up animation!
      if (this.getUpProgress >= 1.0) {
        this.fallPhase = null;
        this.getUpProgress = 0;
        this.grounded = true;
        this.isSwitch = false;
        this.manualSwitch = false;
        this.switchRevertTimer = 0;
        this.airQuat.identity();
        this.vel.set(Math.sin(this.heading) * 7.5, 0, Math.cos(this.heading) * 7.5);
        this.world.emitSpray(this.pos, new THREE.Vector3(0, 1.2, 0), 6, 0xe0f2fe);
        this.cb.onFallChange?.(null);
      }
    }

    this._syncSkierTransform(dt);
    this.audio.updateContinuous({ grounded: false, grinding: false, onLift: false, speed: 0, carveIntensity: 0 });
  }

  _updateLiftRide(dt, input) {
    this.liftFastForward = !!(input.space || input.up);
    const speed = this.liftFastForward ? 0.145 : 0.038;
    this.liftProgress += speed * dt;

    if (this.liftProgress >= 1.0) {
      this.disembarkLiftAtSummit();
      return;
    }

    const res = this.world.getLiftPoint(this.liftType, this.liftProgress, 1);
    const pt = res.pos;
    const hdg = res.heading;

    if (this.liftType === 'button') {
      // Button lift glides right on the snow — leaves smooth uphill tracks!
      this.tracks?.record(pt, hdg, this.skier.isSnowboard(), 0.1, false, this.world);
      this.tracks?.flush();
    }

    this.pos.copy(pt);
    this.heading = hdg;
    this.visualYawOffset = 0;
    this.vel.set(Math.sin(hdg) * 10, 0, Math.cos(hdg) * 10);

    this.world.setPlayerLiftVisual(this.liftType, this.pos, hdg);
    this.skier.root.position.copy(this.pos);
    if (this.liftType === 'button') {
      const s = this.world.sampleSurfaceWithNormal(this.pos.x, this.pos.z);
      this.skier.root.rotation.set(-Math.atan2(s.dydz * Math.cos(hdg) + s.dydx * Math.sin(hdg), 1), hdg, 0, 'YXZ');
      this.skier.dropShadow.visible = true;
    } else {
      this.skier.root.rotation.set(0, hdg, 0);
      this.skier.dropShadow.visible = false;
    }
    this.skier.bodyPivot.quaternion.identity();
    this.skier.updatePose({
      onChairLift: this.liftType !== 'button',
      onButtonLift: this.liftType === 'button'
    }, dt);

    this.audio.updateContinuous({ grounded: this.liftType === 'button', grinding: false, onLift: true, speed: 6, carveIntensity: 0 });
    this.cb.onLiftProgress?.(this.liftProgress, this.liftFastForward, this.liftType);
  }

  _checkSlalomGates(prevX, prevZ, curX, curZ) {
    const gates = this.world.slalomGates;
    const sl = this.world.resort?.slalom;
    if (!gates || gates.length === 0 || !sl) return;
    const fx = sl.fx !== undefined ? sl.fx : 0;
    const fz = sl.fz !== undefined ? sl.fz : -1;
    const latFromCenter = Math.abs((curX - sl.cx) * fz - curZ * fx);
    if (latFromCenter > 38) return;

    const prevDot = prevX * fx + prevZ * fz;
    const curDot = curX * fx + curZ * fz;

    while (this.slalomNextGate < gates.length && (gates[this.slalomNextGate].x * fx + gates[this.slalomNextGate].z * fz) <= curDot) {
      const g = gates[this.slalomNextGate];
      const gDot = g.x * fx + g.z * fz;
      if (prevDot <= gDot) {
        const latErr = Math.abs((curX - g.x) * fz - (curZ - g.z) * fx);
        if (latErr <= g.width * 0.72) {
          this.slalomPassed++;
          this.audio.playTick();
          if (this.compMode === 'slalom') {
            this.cb.onToast?.(`GATE ${g.index}/${gates.length} CLEAN ✓`, '#22c55e');
          } else {
            this.addComboTrick(`Slalom Gate #${g.index}`, 140);
          }
        } else {
          this.slalomMissed++;
          this.slalomPenalty += 2.0;
          if (this.compMode === 'slalom') {
            this.cb.onToast?.(`MISSED GATE ${g.index} (+2.0s)`, '#ef4444');
          }
        }
      }
      this.slalomNextGate++;
    }

    const lastG = gates[gates.length - 1];
    const lastDot = lastG.x * fx + lastG.z * fz;
    if (this.compMode === 'slalom' && this.compActive && !this.compFinished && curDot >= lastDot + 32) {
      this._finishCompetition();
    }
  }

  _finishCompetition() {
    this.compFinished = true;
    this.compActive = false;
    this.bankCombo();

    const comp = COMPETITIONS.find(c => c.id === this.compMode);
    if (!comp) return;

    if (this.compMode === 'slalom') {
      const finalTime = +(this.compTime + this.slalomPenalty).toFixed(2);
      const board = [
        ...comp.rivals.map(r => ({ name: r.name, country: r.country, val: r.time, isPlayer: false })),
        { name: 'YOU', country: this.skier.isSnowboard() ? 'BOARD' : 'SKI', val: finalTime, isPlayer: true }
      ].sort((a, b) => a.val - b.val);
      const rank = board.findIndex(x => x.isPlayer) + 1;
      const medal = rank === 1 ? '🥇 1ST PLACE — GOLD' : (rank === 2 ? '🥈 2ND PLACE — SILVER' : (rank === 3 ? '🥉 3RD PLACE — BRONZE' : `#${rank} PLACE`));
      const prize = rank === 1 ? comp.prize.gold : (rank === 2 ? comp.prize.silver : (rank === 3 ? comp.prize.bronze : 150));

      this.cb.onEarnCash?.(prize, `${comp.name} #${rank}`);
      this.cb.onCareerEvent?.({ type: 'comp', compId: this.compMode, rank });
      this.cb.onCompetitionFinished?.({
        type: 'slalom', title: comp.name, medal, rank, finalTime, prize,
        passed: this.slalomPassed, missed: this.slalomMissed, penalty: this.slalomPenalty, leaderboard: board
      });
    } else {
      const diffScore = Math.min(44, (this.runScore / 6500) * 44);
      const varietyScore = Math.min(24, this.compUniqueTricks.size * 5.2);
      const ampScore = Math.min(20, (this.compMaxAir / 16) * 20);
      const execScore = Math.max(0, 12 - this.compCrashes * 5.5);
      const baseJudge = Math.min(98.8, Math.max(15, diffScore + varietyScore + ampScore + execScore));
      const j1 = +(Math.min(99.5, Math.max(10, baseJudge + (Math.random() - 0.5) * 2.4))).toFixed(1);
      const j2 = +(Math.min(99.5, Math.max(10, baseJudge + (Math.random() - 0.5) * 2.4))).toFixed(1);
      const j3 = +(Math.min(99.5, Math.max(10, baseJudge + (Math.random() - 0.5) * 2.4))).toFixed(1);
      const avg = +((j1 + j2 + j3) / 3).toFixed(1);

      const board = [
        ...comp.rivals.map(r => ({ name: r.name, country: r.country, val: r.score, isPlayer: false })),
        { name: 'YOU', country: this.skier.isSnowboard() ? 'BOARD' : 'SKI', val: avg, isPlayer: true }
      ].sort((a, b) => b.val - a.val);
      const rank = board.findIndex(x => x.isPlayer) + 1;
      const medal = rank === 1 ? '🥇 1ST PLACE — GOLD' : (rank === 2 ? '🥈 2ND PLACE — SILVER' : (rank === 3 ? '🥉 3RD PLACE — BRONZE' : `#${rank} PLACE`));
      const prize = rank === 1 ? comp.prize.gold : (rank === 2 ? comp.prize.silver : (rank === 3 ? comp.prize.bronze : 150));

      this.cb.onEarnCash?.(prize, `${comp.name} #${rank}`);
      this.cb.onCareerEvent?.({ type: 'comp', compId: this.compMode, rank });
      this.cb.onCompetitionFinished?.({
        type: 'judged', title: comp.name, medal, rank, judgeScore: avg, judges: [j1, j2, j3], prize,
        runScore: this.runScore, uniqueTricks: this.compUniqueTricks.size, maxAir: this.compMaxAir.toFixed(1), leaderboard: board
      });
    }
  }

  _updateGrounded(dt, input) {
    const s = this.world.sampleSurfaceWithNormal(this.pos.x, this.pos.z);
    const eqPhys = this.skier.getEquipmentPhysics();
    const buffs = this.getCombinedBuffs();
    const isPowder = s.feature === 'powder';
    const isSB = this.skier.isSnowboard();

    const powderFloat = (eqPhys.powderFloat || 1.0) * buffs.powderMult;
    const carveGrip = (eqPhys.carveGrip || 1.0) * buffs.carveMult;
    const speedBoost = (eqPhys.topSpeedMult || 1.0) * buffs.speedMult;
    const popTotal = (eqPhys.popMult || 1.0) * buffs.popMult;

    // Auto-revert cleanly back to forward stance after a stylish trick Switch landing (unless player manually toggled Switch with X!)
    if (this.isSwitch && !this.manualSwitch && this.switchRevertTimer > 0) {
      this.switchRevertTimer -= dt;
      if (this.switchRevertTimer <= 0) {
        this.isSwitch = false;
        this.switchRevertTimer = 0;
      }
    }

    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    this.steer += (steerInput - this.steer) * Math.min(1, dt * (isPowder ? 6.5 * Math.min(1.4, powderFloat) : 10.5));
    this.tucking = !!input.up;
    const braking = !!input.down;

    // Jesper Nose Butter on snow!
    this.buttering = !!input.butter;
    if (this.buttering) {
      this.butterSpin += dt * (steerInput !== 0 ? steerInput * 5.2 : 4.2) * eqPhys.butterMult;
      if (Math.abs(this.butterSpin) >= Math.PI * 1.9) {
        this.butterSpin = 0;
        this.addComboTrick('Nose Butter 360', 380);
        this.audio.playTick();
      }
    } else {
      this.butterSpin *= Math.max(0, 1 - dt * 10);
    }

    // Pop / Ollie charging with Space (releasing near a jump lip fires the FULL kicker boost + Perfect Lip Pop!)
    if (input.space) {
      this.crouchCharge = Math.min(1, this.crouchCharge + dt * 2.8);
      this.wasSpaceHeld = true;
    } else if (this.wasSpaceHeld) {
      let launchVy = (6.8 + this.crouchCharge * 3.8) * popTotal;
      const isLipPop = s.feature === 'jump_takeoff' && s.featureObj && s.jumpProgress > 0.50;
      if (isLipPop) {
        const j = s.featureObj;
        const sizeMinVy = { S: 11.6, M: 14.8, L: 18.4, XL: 21.8, QP: 21.0, POW: 14.0, CLIFF: 16.8 };
        const minVy = sizeMinVy[j.size] || 13.8;
        const curHoriz = Math.hypot(this.vel.x, this.vel.z);
        const rampSlope = s.dydx * j.fx + s.dydz * j.fz;
        const geomVy = Math.min(minVy + 4.2, curHoriz * Math.max(0.36, rampSlope + 0.16));
        launchVy = Math.max(minVy, geomVy + 1.8) * popTotal + this.crouchCharge * 3.2;
        if (j.type === 'hip') {
          const hSign = Math.sign(this.steer || 1);
          this.vel.x += j.lx * hSign * 4.5;
          this.vel.z += j.lz * hSign * 4.5;
        }
      }
      this._launchIntoAir(launchVy, isLipPop);
      this.onJumpTakeoff = false;
      this.wasSpaceHeld = false;
      this.crouchCharge = 0;
      return;
    } else {
      this.crouchCharge = Math.max(0, this.crouchCharge - dt * 6);
    }

    let horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    const dirX = Math.sin(this.heading);
    const dirZ = Math.cos(this.heading);
    const slopeAlongDir = -(s.dydx * dirX + s.dydz * dirZ);

    // True 360° Free-Mountain Physics (ski down NORTH, SOUTH, EAST, WEST or skate around the 360° Summit Peak!)
    const R_run = this.world.resort.mountainRadius || 760;
    const distFromPeak = Math.hypot(this.pos.x, this.pos.z);
    const onSummitHub = distFromPeak < 58;
    const inBasePlaza = distFromPeak > R_run - 58;
    const onFlatHub = onSummitHub || inBasePlaza;
    const goingDownhill = slopeAlongDir > 0.03;

    const tuckAccel = (this.tucking ? (onFlatHub ? 14.5 : 12.2) : (goingDownhill ? 3.2 : 0)) * speedBoost;
    const brakeDecel = braking ? 20.5 : (onFlatHub && !this.tucking ? 5.8 : 0);
    const powderDrag = isPowder ? (4.6 / Math.max(0.85, powderFloat)) : 0;
    const carveDrag = Math.abs(this.steer) * (isPowder ? (2.6 / powderFloat) : (1.8 / carveGrip));
    const uphillDrag = slopeAlongDir < -0.02 ? Math.abs(slopeAlongDir) * GRAVITY * 0.95 : 0;

    horizSpeed += (slopeAlongDir * GRAVITY * 1.38 + tuckAccel - brakeDecel - carveDrag - powderDrag - uphillDrag) * dt;

    const powMax = (this.tucking ? 26.5 : 22.0) * Math.min(1.28, powderFloat * 0.92);
    const maxSpeed = isPowder ? powMax : (this.tucking ? 34.5 : 27.8) * speedBoost;
    const minSpeed = braking
      ? (onFlatHub || !goingDownhill ? 0.0 : 2.0)
      : (onFlatHub ? (this.tucking ? 7.5 : 0.0) : (goingDownhill ? 10.5 : (this.tucking ? 5.5 : 0.0)));
    horizSpeed = Math.max(minSpeed, Math.min(maxSpeed, horizSpeed));

    const inPipe = s.feature === 'halfpipe';
    const turnRate = horizSpeed < 3.0
      ? 2.65
      : (inPipe ? 2.65 : (this.buttering ? 2.2 : (isPowder ? 1.65 * Math.min(1.3, powderFloat) : 1.95 * carveGrip)));
    // FULL 360° UNLOCKED HEADING — turn freely anywhere around the entire 3D alpine mountain!
    this.heading = normalizeAngle(this.heading + this.steer * turnRate * dt);

    // Halfpipe curved-wall pumping & vertical air launch!
    if (inPipe && s.featureObj) {
      this.inHalfpipe = true;
      this.activePipe = s.featureObj;
      const wallRatio = s.pipeWallRatio;
      const wallSign = Math.sign(wallRatio);
      const absWall = Math.abs(wallRatio);
      const vx = Math.sin(this.heading) * horizSpeed;
      const movingUpWall = vx * wallSign > 1.8;

      if (absWall >= 0.72 && movingUpWall && this.pipeCooldown <= 0) {
        const p = s.featureObj;
        this.pipeHitCount++;
        const launchVy = Math.max(11.8, Math.min(18.6, horizSpeed * 0.56 + 4.8 + this.crouchCharge * 3.0)) * eqPhys.popMult;
        this.pos.y = s.y + 0.45;
        this.vel.set(-wallSign * 2.4, launchVy, Math.max(12, Math.cos(this.heading) * horizSpeed * 0.9));
        this.heading = -wallSign * 0.25;
        this.grounded = false;
        this.pipeCooldown = 0.7;
        this.launchedSwitch = this.isSwitch;
        this.launchHeight = this.pos.y;
        this.peakAirHeight = this.pos.y;
        this.crouchCharge = 0;
        this.wasSpaceHeld = false;
        this.tracks?.breakTrack();
        this.audio.playPop(true);
        this.world.emitSpray(this.pos, new THREE.Vector3(-wallSign * 3, 2, 2), 14, 0xbae6fd);
        this.cb.onBanner?.('SUPERPIPE AIR!', `Hit #${this.pipeHitCount} — Throw a Trick!`, p.copingColor);
        if (this.queuedTrick) this._startNamedTrick(this.queuedTrick.def, this.queuedTrick.dir);
        return;
      }

      if (absWall > 0.15 && !movingUpWall) {
        this.heading -= wallSign * absWall * 0.9 * dt;
      }
    } else {
      this.inHalfpipe = false;
      this.activePipe = null;
    }

    this.vel.x = Math.sin(this.heading) * horizSpeed;
    this.vel.z = Math.cos(this.heading) * horizSpeed;
    this.vel.y = (this.vel.x * s.dydx + this.vel.z * s.dydz);

    const prevX = this.pos.x;
    const prevZ = this.pos.z;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    if (this.railCooldown <= 0 && this._trySnapToRail()) {
      return;
    }

    if (s.feature === 'jump_takeoff' && s.featureObj) {
      this.onJumpTakeoff = true;
      this.lastJump = s.featureObj;
      if (s.jumpProgress > 0.2 && s.jumpProgress < 0.45 && this.queuedTrick) {
        this.cb.onLiveTrick?.(`READY: ${this.queuedTrick.def.name.toUpperCase()}`);
      }
    }

    const nextS = this.world.sampleSurfaceWithNormal(this.pos.x, this.pos.z);

    if (this.onJumpTakeoff && this.lastJump) {
      const j = this.lastJump;
      const prevAlong = (prevX - j.cx) * j.fx + (prevZ - j.cz) * j.fz;
      const curAlong = (this.pos.x - j.cx) * j.fx + (this.pos.z - j.cz) * j.fz;
      if (prevAlong <= j.length && curAlong >= j.length - 0.5) {
        const sizeMinVy = { S: 11.6, M: 14.8, L: 18.4, XL: 21.8, QP: 21.0, POW: 14.0, CLIFF: 16.8 };
        const minVy = sizeMinVy[j.size] || 13.8;
        const rampSlope = s.dydx * j.fx + s.dydz * j.fz;
        const geomVy = Math.min(minVy + 4.2, horizSpeed * Math.max(0.36, rampSlope + 0.16));
        const popBonus = this.crouchCharge * 3.2;
        const launchVy = Math.max(minVy, geomVy + 1.8) * popTotal + popBonus;

        if (j.type === 'hip') {
          const hSign = Math.sign(this.steer || 1);
          this.vel.x += j.lx * hSign * 4.5;
          this.vel.z += j.lz * hSign * 4.5;
        }
        this._launchIntoAir(launchVy, this.crouchCharge > 0.35);
        this.onJumpTakeoff = false;
        return;
      }
    }

    if (nextS.feature !== 'jump_takeoff') this.onJumpTakeoff = false;

    this.pos.y = nextS.y;

    // Lay persistent carved snow tracks behind skis / snowboard!
    const carveIntensity = Math.abs(this.steer) + (braking ? 0.9 : 0);
    this.tracks?.record(this.pos, this.heading, isSB, Math.min(1, carveIntensity), isPowder, this.world);

    // Realistic carving snow roost & HUGE off-piste powder plumes!
    if (isPowder && (carveIntensity > 0.2 || horizSpeed > 14) && Math.random() < 0.72) {
      const sprayDir = new THREE.Vector3(-Math.sign(this.steer || 1) * 4.2, 2.2, -this.vel.z * 0.14);
      this.world.emitSpray(this.pos, sprayDir, 3, 0xffffff, 1.55);
    } else if (carveIntensity > 0.32 && Math.random() < 0.55) {
      const sprayDir = new THREE.Vector3(-Math.sign(this.steer || 1) * 3.2, 1.4, -this.vel.z * 0.12);
      this.world.emitSpray(this.pos, sprayDir, 2, 0xf0f9ff, 1.0);
    }

    this.audio.updateContinuous({
      grounded: true,
      grinding: false,
      onLift: false,
      speed: horizSpeed,
      carveIntensity: Math.min(1, carveIntensity + (isPowder ? 0.35 : 0))
    });
  }

  _launchIntoAir(launchVy, isPerfectPop = false) {
    this.grounded = false;
    this.vel.y = launchVy;
    this.pos.y += 0.25;
    this.airTime = 0;
    this.launchHeight = this.pos.y;
    this.peakAirHeight = this.pos.y;
    this.launchedSwitch = this.isSwitch;
    this.perfectPop = isPerfectPop;
    this.crouchCharge = 0;
    this.wasSpaceHeld = false;
    this.buttering = false;
    this.tracks?.breakTrack();

    this.audio.playPop(launchVy > 13.5);
    this.world.emitSpray(this.pos, new THREE.Vector3(0, 1.5, -2), 10, 0xe0f2fe);

    if (isPerfectPop) {
      this.cb.onToast?.('PERFECT LIP POP! +150', '#facc15');
    }

    if (this.queuedTrick) {
      this._startNamedTrick(this.queuedTrick.def, this.queuedTrick.dir);
    }
  }

  _updateAirborne(dt, input) {
    this.airTime += dt;
    this.vel.y -= GRAVITY * dt;
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y > this.peakAirHeight) this.peakAirHeight = this.pos.y;

    const eqPhys = this.skier.getEquipmentPhysics();
    const isSB = this.skier.isSnowboard();

    if (this.vel.y < 3.5 && this.railCooldown <= 0 && this._trySnapToRail()) {
      return;
    }

    // Grabs (Ski & Snowboard authentic grab names!)
    let grabObj = null;
    if (input.grabMute) grabObj = GRAB_CATALOG[0];
    else if (input.grabTail) grabObj = GRAB_CATALOG[1];
    else if (input.grabJapan) grabObj = GRAB_CATALOG[2];
    else if (input.grabBlunt) grabObj = GRAB_CATALOG[3];
    else if (input.grabOcto) grabObj = GRAB_CATALOG[4];

    if (grabObj) {
      const gName = isSB && grabObj.sbName ? grabObj.sbName : grabObj.name;
      this.activeGrab = grabObj.pose;
      this.grabBonusAccum += grabObj.bonus * dt * 1.4;
      if (!this.grabsDoneThisAir.has(gName)) {
        this.grabsDoneThisAir.add(gName);
        this.audio.playTick();
        this.cb.onLiveTrick?.(this.activeTrick ? this._getActiveTrickLabel() : gName);
      }
    } else {
      this.activeGrab = null;
    }

    if (this.activeTrick) {
      const t = this.activeTrick;
      t.elapsed += dt;
      t.progress = Math.min(1, t.elapsed / t.duration);
      this._computeTrickQuaternion(t);
    } else {
      // Free manual aerial spin & flip control (W = Frontflip, S = Backflip, A/D = Spin!)
      const spinRate = 5.4 * eqPhys.spinMult;
      const flipRate = 5.2 * eqPhys.spinMult;
      const steerIn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      const pitchIn = (input.up ? 1 : 0) - (input.down ? 1 : 0);

      this.freeYaw += steerIn * spinRate * dt;
      this.freePitch += pitchIn * flipRate * dt;
      if (steerIn !== 0 && pitchIn !== 0) {
        this.freeRoll += steerIn * 2.2 * dt;
      } else {
        this.freeRoll *= Math.max(0, 1 - dt * 5);
      }

      if (steerIn === 0 && Math.abs(this.freeYaw) < 2.25) {
        // Gently self-align small mid-air steering adjustments back forward so players don't accidentally land backward!
        this.freeYaw *= Math.max(0, 1 - dt * 7.5);
      }

      if (pitchIn === 0) {
        const remP = normalizeAngle(this.freePitch);
        if (Math.abs(remP) < 0.8) this.freePitch -= remP * Math.min(1, dt * 8);
      }

      this._q1.setFromAxisAngle(AXIS_Y, this.freeYaw);
      this._q2.setFromAxisAngle(AXIS_X, this.freePitch);
      this._q3.setFromAxisAngle(AXIS_Z, this.freeRoll);
      this.airQuat.copy(this._q1).multiply(this._q2).multiply(this._q3);

      const liveFree = this._classifyFreeTrick();
      if (liveFree.name) {
        const gArr = Array.from(this.grabsDoneThisAir);
        this.cb.onLiveTrick?.(gArr.length ? `${liveFree.name} • ${gArr[gArr.length - 1]}` : liveFree.name);
      }
    }

    const driftIn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const leftX = Math.cos(this.heading);
    const leftZ = -Math.sin(this.heading);
    this.vel.x += leftX * driftIn * 2.6 * dt;
    this.vel.z += leftZ * driftIn * 2.6 * dt;

    const s = this.world.sampleSurfaceWithNormal(this.pos.x, this.pos.z);
    if (this.pos.y <= s.y) {
      this._handleLanding(s);
    }

    this.audio.updateContinuous({ grounded: false, grinding: false, onLift: false, speed: this.vel.length(), carveIntensity: 0 });
  }

  _classifyFreeTrick() {
    const absYawDeg = Math.abs(this.freeYaw) * (180 / Math.PI);
    const flips = Math.round(this.freePitch / (Math.PI * 2));
    // Require a deliberate 135°+ rotation before registering an odd 180° Switch spin (prevents accidental Switch flips from normal air steering!)
    const spinSteps = absYawDeg < 135 ? 0 : Math.round(absYawDeg / 180);
    const spinDeg = spinSteps * 180;

    if (flips !== 0 && spinDeg >= 360) {
      const prefix = flips < 0 ? (spinDeg >= 720 ? 'Cork' : 'Rodeo') : 'Misty';
      return { name: `${Math.abs(flips) >= 2 ? 'Dub ' : ''}${prefix} ${spinDeg}`, points: 650 + spinDeg * 0.9 + Math.abs(flips) * 450, landsSwitch: spinSteps % 2 === 1 };
    }
    if (flips < 0) return { name: Math.abs(flips) >= 2 ? 'Double Backflip' : 'Backflip', points: Math.abs(flips) >= 2 ? 1550 : 720, landsSwitch: false };
    if (flips > 0) return { name: flips >= 2 ? 'Double Frontflip' : 'Frontflip', points: flips >= 2 ? 1600 : 760, landsSwitch: false };
    if (spinDeg >= 180) return { name: `${spinDeg}`, points: 250 + spinDeg * 0.75, landsSwitch: spinSteps % 2 === 1 };
    return { name: '', points: 0, landsSwitch: false };
  }

  _handleLanding(s) {
    this.pos.y = s.y;
    this.grounded = true;

    // Check upright alignment using the true rotated UP vector from our Quaternion!
    const buffs = this.getCombinedBuffs();
    this._tmpUp.set(0, 1, 0).applyQuaternion(this.airQuat);
    const uprightDot = this._tmpUp.y; // +1.0 = perfectly upright, -1.0 = completely upside down!

    let stomped = true;
    const forgive = buffs.stompBoost || 0;
    if (this.activeTrick) {
      stomped = this.activeTrick.progress >= (0.80 - forgive * 0.45) || uprightDot >= (0.45 - forgive);
    } else {
      stomped = uprightDot >= (0.48 - forgive);
    }

    if (!stomped && this.airTime > 0.45) {
      // REALISTIC WIPEOUT -> TUMBLE -> LIE IN SNOW -> MUST PRESS SPACE/W TO GET BACK UP!
      this.fallPhase = 'tumble';
      this.fallTimer = 0.88;
      this.tumbleEuler.set(0.4, 0, 0.3, 'YXZ');
      this.audio.playCrash();
      this.world.emitSpray(this.pos, new THREE.Vector3(0, 3.6, 2), 28, 0xffffff, 1.5);
      this.failCombo('UNDER-ROTATED WIPEOUT!');
      this._clearAirTrickState();
      this.cb.onLiveTrick?.('');
      this.cb.onFallChange?.('tumble');
      return;
    }

    // CLEAN STOMP! Realistic suspension compression based on landing slope!
    const impactSpeed = Math.abs(this.vel.y);
    const isSweetSpot = s.feature === 'jump_landing';
    const isPowder = s.feature === 'powder';
    this.landingCompression = Math.min(1.0, (impactSpeed / 18) * (isSweetSpot || isPowder ? 0.52 : 1.0));

    let trickName = '';
    let pts = 0;
    let flipSwitch = false;

    if (this.activeTrick) {
      const t = this.activeTrick;
      trickName = this._getActiveTrickLabel();
      pts = t.def.points * (1 + t.level * 0.78);
      flipSwitch = t.landsSwitch;
    } else {
      const free = this._classifyFreeTrick();
      trickName = free.name;
      pts = free.points;
      flipSwitch = free.landsSwitch;
      if (!trickName && this.grabsDoneThisAir.size > 0) {
        trickName = Array.from(this.grabsDoneThisAir).join(' + ');
        pts = 350;
      }
    }

    if (flipSwitch) {
      this.isSwitch = !this.isSwitch;
      if (this.isSwitch && !this.manualSwitch) {
        // Hold stylish Switch landing for 2.4s (keeping +35% Switch bonus if immediately hitting the next jump), then cleanly pivot forward!
        this.switchRevertTimer = 2.4;
      } else if (!this.isSwitch) {
        this.manualSwitch = false;
        this.switchRevertTimer = 0;
      }
    }

    const airHeight = Math.max(0, this.peakAirHeight - this.launchHeight);
    if (airHeight > this.compMaxAir) this.compMaxAir = airHeight;

    if (pts > 0 || this.airTime > 0.75) {
      if (!trickName) {
        trickName = s.feature === 'halfpipe' ? 'Superpipe Air' : (isPowder ? 'Cliff Powder Drop' : 'Big Air');
        pts = isPowder ? 360 : 220;
      }
      pts += Math.round(this.grabBonusAccum);
      if (this.launchedSwitch) pts = Math.round(pts * 1.35);
      if (this.perfectPop) pts += 150;
      if (isSweetSpot) {
        pts += 250;
        this.cb.onToast?.('SWEET SPOT STOMP! +250', '#34d399');
      } else if (isPowder && airHeight > 3.0) {
        pts += 280;
        this.cb.onToast?.('DEEP POWDER STOMP! +280', '#38bdf8');
      } else if (s.feature === 'jump_deck' && impactSpeed > 13) {
        // Knuckled the flat deck — slight speed loss!
        this.vel.multiplyScalar(0.84);
        this.cb.onToast?.('KNUCKLE LANDING', '#f59e0b');
      }
      if (airHeight > 4.5) pts += Math.round(airHeight * 35);

      this.addComboTrick(trickName, pts);
      this.audio.playStomp(pts);
      this.cb.onBanner?.('STOMPED!', `${trickName}  +${Math.round(pts)}`, '#34d399');
      this.cb.onCareerEvent?.({ type: 'trick', name: trickName, airHeight });
      if (isPowder && airHeight >= 3.8) {
        this.cb.onCareerEvent?.({ type: 'powder_drop', airHeight });
      }
    } else {
      this.audio.playStomp(100);
    }

    if (s.feature === 'halfpipe' && Math.abs(s.pipeWallRatio) > 0.25) {
      const wallSign = Math.sign(s.pipeWallRatio);
      const crossSpeed = Math.max(15.5, Math.min(23.5, Math.abs(this.vel.y) * 1.05 + 4.0));
      const downZ = Math.max(14.0, this.vel.z);
      this.vel.set(-wallSign * crossSpeed, 0, downZ);
      this.heading = Math.atan2(this.vel.x, this.vel.z);
      this.pipeCooldown = 0.25;
    } else {
      const rawSpeed = Math.hypot(this.vel.x, this.vel.z);
      const hSpeed = Math.max(11, rawSpeed);
      if (rawSpeed > 1.5) this.heading = Math.atan2(this.vel.x, this.vel.z);
      this.vel.set(Math.sin(this.heading) * hSpeed, 0, Math.cos(this.heading) * hSpeed);
    }

    this.world.emitSpray(this.pos, new THREE.Vector3(0, 2.4, 2), isPowder ? 24 : 16, 0xf0f9ff, isPowder ? 1.6 : 1.0);
    this._clearAirTrickState();
    this.cb.onLiveTrick?.('');
  }

  _trySnapToRail() {
    const rails = this.world.rails;
    for (let i = 0; i < rails.length; i++) {
      const r = rails[i];
      if (this.pos.z < r.minZ || this.pos.z > r.maxZ) continue;

      const pts = r.points;
      let bestDistSq = Infinity;
      let bestIdx = -1;
      let bestT = 0;
      let bestPt = null;

      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k];
        const b = pts[k + 1];
        const abX = b.x - a.x;
        const abZ = b.z - a.z;
        const lenSq = abX * abX + abZ * abZ;
        if (lenSq < 0.0001) continue;
        const t = Math.max(0, Math.min(1, ((this.pos.x - a.x) * abX + (this.pos.z - a.z) * abZ) / lenSq));
        const px = a.x + abX * t;
        const py = a.y + (b.y - a.y) * t;
        const pz = a.z + abZ * t;
        const dSq = (this.pos.x - px) ** 2 + (this.pos.z - pz) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = k;
          bestT = t;
          bestPt = { x: px, y: py, z: pz };
        }
      }

      const snapRad = Math.max(1.35, r.width * 0.65 + 1.05);
      if (bestPt && bestDistSq <= snapRad * snapRad) {
        const segStart = r.segLengths[bestIdx];
        const segLen = r.segLengths[bestIdx + 1] - segStart;
        const distAlong = segStart + bestT * segLen;
        if (distAlong > r.totalLength - 1.8) continue;

        const dy = this.pos.y - bestPt.y;
        const minDy = distAlong < 6.0 ? -1.95 : -1.2;
        if (dy >= minDy && dy <= 1.75) {
          const airEntrySpin = Math.abs(this.freeYaw) > 2.2 || this.activeTrick;
          this._clearAirTrickState();
          this.tracks?.breakTrack();

          this.grinding = true;
          this.grounded = false;
          this.activeRail = r;
          this.railDist = distAlong;
          this.railStartDist = distAlong;
          this.railSpeed = Math.max(15.5, Math.min(28.5, Math.hypot(this.vel.x, this.vel.z) + 1.5));
          this.railBalance = (Math.random() - 0.5) * 0.25;
          this.railStanceYaw = r.style === 'box' ? 0 : Math.PI * 0.45;
          this.railPress = null;
          this.railSwitchUps = 0;

          this.pos.set(bestPt.x, bestPt.y + 0.08, bestPt.z);
          this.audio.playRailClank();
          this.world.emitSpray(this.pos, new THREE.Vector3(0, 2, 0), 12, 0xfef08a);

          const isSB = this.skier.isSnowboard();
          const entryName = airEntrySpin
            ? '270 On Grind'
            : (r.style === 'box' ? '50-50 Box Slide' : (isSB ? 'Boardslide' : (this.isSwitch ? 'Switch Lipslide' : 'Frontside Slide')));
          this.addComboTrick(entryName, airEntrySpin ? 580 : 320);
          this.cb.onLiveTrick?.(`GRINDING: ${r.name.toUpperCase()}`);
          return true;
        }
      }
    }
    return false;
  }

  _sampleRailAtDist(rail, dist) {
    const d = Math.max(0, Math.min(rail.totalLength, dist));
    const lens = rail.segLengths;
    let idx = 0;
    while (idx < lens.length - 2 && lens[idx + 1] < d) idx++;
    const segLen = Math.max(0.0001, lens[idx + 1] - lens[idx]);
    const t = (d - lens[idx]) / segLen;
    const a = rail.points[idx];
    const b = rail.points[idx + 1];
    return {
      pos: new THREE.Vector3().lerpVectors(a, b, t),
      tangent: new THREE.Vector3().subVectors(b, a).normalize()
    };
  }

  _updateRailGrind(dt, input) {
    const r = this.activeRail;
    const eqPhys = this.skier.getEquipmentPhysics();

    const sample = this._sampleRailAtDist(r, this.railDist);
    this.railSpeed += (-sample.tangent.y * GRAVITY * 0.45) * dt;
    this.railSpeed = Math.max(13.5, Math.min(30, this.railSpeed));
    this.railDist += this.railSpeed * dt;

    const buffs = this.getCombinedBuffs();
    const steerIn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const difficulty = r.style === 'box' ? 0.35 : (r.style === 'unrailistic_mega' ? 0.62 : 0.78);
    const wobble = Math.sin(this.railDist * 0.25) * difficulty / (eqPhys.railForgiveness * buffs.railMult);
    this.railBalance += (wobble - steerIn * 1.9) * dt;
    this.railBalance = Math.max(-1.35, Math.min(1.35, this.railBalance));

    if (input.up) {
      this.railPress = 'nose';
      this.comboScore += Math.round(140 * dt);
    } else if (input.down) {
      this.railPress = 'tail';
      this.comboScore += Math.round(140 * dt);
    } else {
      this.railPress = null;
      this.comboScore += Math.round(95 * dt);
    }

    const slidMeters = Math.round(this.railDist - this.railStartDist);
    if (r.style === 'unrailistic_mega') {
      this.cb.onLiveTrick?.(`155M WORLD-RECORD RAIL: ${slidMeters}m`);
      if (slidMeters >= 138 && !this.worldRecordAwarded) {
        this.worldRecordAwarded = true;
        this.addComboTrick('🏆 155m WORLD RECORD RAIL!', 5000);
        this.audio.playStomp(2500);
        this.cb.onBanner?.('🏆 WORLD RECORD!', 'Jesper Tjäder 155m Unrailistic Rail +5,000', '#facc15');
        this.cb.onCareerEvent?.({ type: 'world_record_rail' });
      }
    } else {
      const pressTxt = this.railPress === 'nose' ? ' • NOSE PRESS' : this.railPress === 'tail' ? ' • TAIL PRESS' : '';
      this.cb.onLiveTrick?.(`${r.name.toUpperCase()} (${slidMeters}m)${pressTxt}`);
    }

    const cur = this._sampleRailAtDist(r, this.railDist);
    this.pos.copy(cur.pos);
    this.pos.y += 0.08;
    this.heading = Math.atan2(cur.tangent.x, cur.tangent.z);
    this.vel.copy(cur.tangent).multiplyScalar(this.railSpeed);

    if (Math.random() < 0.45) {
      this.world.emitSpray(this.pos, new THREE.Vector3((Math.random() - 0.5) * 3, 1.5, -2), 1, r.style === 'box' ? 0xe0f2fe : 0xfde047);
    }

    this.audio.updateContinuous({ grounded: false, grinding: true, onLift: false, speed: this.railSpeed, carveIntensity: 0 });

    if (input.space) {
      this._popOffRail(steerIn || 1, null);
      return;
    }
    if (Math.abs(this.railBalance) >= 1.28) {
      this._popOffRail(Math.sign(this.railBalance), null, true);
      return;
    }
    if (this.railDist >= r.totalLength) {
      this._popOffRail(steerIn || 1, null, false, r.style === 'cannon');
    }
  }

  _popOffRail(dir = 1, trickDef = null, slipped = false, isCannon = false) {
    const r = this.activeRail;
    const sample = this._sampleRailAtDist(r, Math.min(this.railDist, r.totalLength));
    const eqPhys = this.skier.getEquipmentPhysics();

    this.grinding = false;
    this.activeRail = null;
    this.railCooldown = 0.42;
    this.grounded = false;
    this.airTime = 0;
    this.launchHeight = this.pos.y;
    this.peakAirHeight = this.pos.y;
    this.launchedSwitch = this.isSwitch;

    const cannonLift = isCannon ? Math.max(13.5, sample.tangent.y * this.railSpeed + 8.5) : 0;
    const popVy = slipped ? 3.5 : Math.max(7.6 * eqPhys.popMult, cannonLift);

    this.vel.set(
      sample.tangent.x * this.railSpeed + (slipped ? dir * 3.5 : 0),
      popVy,
      Math.max(12, sample.tangent.z * this.railSpeed)
    );
    this.pos.y += 0.35;

    this.audio.playPop(isCannon);
    this.world.emitSpray(this.pos, new THREE.Vector3(0, 2, 0), 10, 0xfef08a);

    if (isCannon) {
      this.addComboTrick('Cannon Launch!', 450);
      this.cb.onBanner?.('CANNON LAUNCH!', 'Throw a Frontflip, Backflip or Cork 720!', '#22c55e');
    } else if (!slipped && !trickDef && Math.abs(this.railStanceYaw) > 0.4) {
      this.addComboTrick('Pretzel 270 Out', 480);
    }

    if (trickDef) this._startNamedTrick(trickDef, dir);
    else if (this.queuedTrick) this._startNamedTrick(this.queuedTrick.def, this.queuedTrick.dir);
  }

  _syncSkierTransform(dt) {
    const targetSwitchYaw = this.isSwitch ? Math.PI : 0;
    this.visualYawOffset += normalizeAngle(targetSwitchYaw - this.visualYawOffset) * Math.min(1, dt * 11);

    this.skier.root.position.copy(this.pos);

    if (this.grinding) {
      const sample = this._sampleRailAtDist(this.activeRail, this.railDist);
      const pitchSlope = -Math.asin(Math.max(-0.6, Math.min(0.6, sample.tangent.y)));
      this.skier.root.rotation.set(pitchSlope, this.heading + this.railStanceYaw, 0, 'YXZ');
      this.skier.bodyPivot.quaternion.identity();
      this.skier.dropShadow.visible = false;
    } else if (this.fallPhase) {
      this.skier.root.rotation.set(0, this.heading, 0, 'YXZ');
      this.skier.bodyPivot.quaternion.copy(this.airQuat);
      this.skier.dropShadow.visible = true;
      this.skier.dropShadow.position.y = 0.04;
    } else if (this.grounded) {
      const s = this.world.sampleSurfaceWithNormal(this.pos.x, this.pos.z);
      const dirX = Math.sin(this.heading);
      const dirZ = Math.cos(this.heading);
      const slopePitch = -Math.atan2(s.dydx * dirX + s.dydz * dirZ, 1);
      const rightX = -dirZ;
      const rightZ = dirX;
      const wallRoll = -Math.atan2(s.dydx * rightX + s.dydz * rightZ, 1) * 0.72;
      const carveRoll = -this.steer * (this.skier.isSnowboard() ? 0.28 : 0.06);

      this.skier.root.rotation.set(
        slopePitch * (this.isSwitch ? -1 : 1),
        this.heading + this.visualYawOffset + this.butterSpin,
        wallRoll + carveRoll,
        'YXZ'
      );
      this.skier.bodyPivot.quaternion.identity();
      this.skier.dropShadow.visible = true;
      this.skier.dropShadow.position.y = 0.04;
    } else {
      // Airborne: root holds travel heading, bodyPivot executes TRUE QUATERNION kinematics!
      this.skier.root.rotation.set(0, this.heading + this.visualYawOffset, 0, 'YXZ');
      this.skier.bodyPivot.quaternion.copy(this.airQuat);
      const groundY = this.world.sampleSurface(this.pos.x, this.pos.z).y;
      const h = Math.max(0, this.pos.y - groundY);
      this.skier.dropShadow.visible = h < 20;
      this.skier.dropShadow.position.y = -h + 0.05;
      this.skier.dropShadow.scale.setScalar(Math.max(0.32, 1.0 - h * 0.04));
    }

    this.skier.updatePose({
      grounded: this.grounded,
      grinding: this.grinding,
      indoors: false,
      walkSpeed: 0,
      speed: Math.hypot(this.vel.x, this.vel.z),
      onChairLift: false,
      onButtonLift: false,
      fallPhase: this.fallPhase,
      getUpProgress: this.getUpProgress,
      crouchCharge: this.crouchCharge,
      landingCompression: this.landingCompression,
      steer: this.steer,
      tucking: this.tucking,
      isSwitch: this.isSwitch,
      buttering: this.buttering,
      activeGrab: this.activeGrab,
      activeKinematic: this.activeTrick?.def?.kinematic || null,
      trickProgress: this.activeTrick?.progress || 0,
      trickLevel: this.activeTrick?.level || 0,
      railBalance: this.railBalance,
      railPress: this.railPress,
      railStanceYaw: this.railStanceYaw
    }, dt);
  }

  getCompTelemetry() {
    return {
      mode: this.compMode,
      active: this.compActive,
      countdown: this.compCountdown,
      time: this.compTime,
      penalty: this.slalomPenalty,
      passed: this.slalomPassed,
      missed: this.slalomMissed,
      totalGates: this.world.slalomGates.length,
      uniqueTricks: this.compUniqueTricks.size,
      maxAir: this.compMaxAir
    };
  }

  getTelemetry() {
    const piste = this.world.getPisteAt(this.pos.x, this.pos.z);
    const mountainFace = this.world.getMountainFace(this.pos.x, this.pos.z);
    const R = this.world.resort.mountainRadius || 760;
    const distFromPeak = Math.hypot(this.pos.x, this.pos.z);
    return {
      speedKmh: Math.round(Math.hypot(this.vel.x, this.vel.z) * 3.6),
      runScore: this.runScore,
      comboScore: this.comboScore,
      comboMult: this.comboMult,
      isSwitch: this.isSwitch,
      isSnowboard: this.skier.isSnowboard(),
      grounded: this.grounded,
      grinding: this.grinding,
      fallPhase: this.fallPhase,
      railBalance: this.railBalance,
      onLift: this.onLift,
      liftType: this.liftType,
      liftProgress: this.liftProgress,
      crouchCharge: this.crouchCharge,
      nearbyLift: this.world.getNearbyLiftZone(this.pos.x, this.pos.z),
      nearCafe: this.world.isNearCafe(this.pos.x, this.pos.z),
      inRestaurant: this.inRestaurant,
      nearRestaurantDoor: this.nearRestaurantDoor ? this.nearRestaurantDoor.name : null,
      nearOrderCounter: this.nearOrderCounter,
      activeRestaurantName: this.activeRestaurant ? this.activeRestaurant.name : null,
      activeBuffs: this.activeBuffs,
      mountainFace,
      headingDeg: Math.round(((this.heading * 180 / Math.PI) % 360 + 360) % 360),
      pisteName: this.inRestaurant ? (this.activeRestaurant?.name || 'Alpine Restaurant') : (piste ? piste.name : 'Mountain'),
      pisteBadge: this.inRestaurant ? 'INDOORS' : (piste ? piste.badge : 'PISTE'),
      pisteColor: this.inRestaurant ? '#facc15' : (piste ? piste.color : '#38bdf8'),
      progressPct: Math.max(0, Math.min(100, Math.round((distFromPeak / R) * 100))),
      airHeightM: this.grounded ? 0 : Math.max(0, (this.pos.y - this.world.sampleSurface(this.pos.x, this.pos.z).y)).toFixed(1)
    };
  }
}
