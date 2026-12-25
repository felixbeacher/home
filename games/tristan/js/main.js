(function (G) {
  G.boot = function (THREE) {
    const {
      clamp,
      lerp,
      smoothstep,
      damp,
      angleDelta,
      createTiers,
      createLevels,
      SoundEngine,
      createRealisticBird,
      RibbonTrail,
      LevelWorld,
      BubbleManager,
      EffectsManager,
      SideQuestManager,
      STORY_CHARACTERS,
      STORY_PROLOGUE,
      CHAPTER_CUTSCENES,
      getCharacterPortraitSVG,
      BIRD_SKINS,
      CLOTHING_HATS,
      CLOTHING_OUTFITS,
      CLOTHING_EYEWEAR,
      getSkinById,
      getShopThemeForLevel,
      getFeaturedItemsForLevel,
      REALM_NPCS
    } = G;

    const TIERS = createTiers(THREE);
    const LEVELS = createLevels(THREE);

    window.__GALE_BOOTED = true;

    /* ========================================================================
       1. PERSISTENT PROGRESS, EXACT COINS & WARDROBE SAVE (localStorage)
       ======================================================================== */
    const SAVE_KEY = 'tristan_save_v2';

    function createDefaultSave() {
      return {
        invertY: true,
        invertUserSet: false,
        mouseSteer: true,
        speed: 1.0,
        coins: 0,
        unlockedStage: 0,
        completedRealms: [], // realm indices 0..6 whose story shard & cutscene were completed
        storyFinished: false,
        ownedSkins: ['bald-eagle'],
        ownedHats: ['none'],
        ownedOutfits: ['none'],
        ownedEyewear: ['none'],
        equipped: {
          skin: 'bald-eagle',
          hat: 'none',
          outfit: 'none',
          eyewear: 'none'
        },
        racesWon: [], // race npc ids
        raceBestTimes: {}, // npcId -> seconds
        questsCompleted: [], // quest npc ids
        activeQuests: {} // npcId -> progress count
      };
    }

    function loadSave() {
      const defaults = createDefaultSave();
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const hasExplicitInvert = parsed.invertUserSet === true;
          const eq = parsed.equipped || {};
          return {
            ...defaults,
            ...parsed,
            invertY: hasExplicitInvert ? Boolean(parsed.invertY) : true,
            invertUserSet: hasExplicitInvert,
            speed: clamp(Number(parsed.speed) || 1.0, 0.5, 2.0),
            coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
            unlockedStage: clamp(Number(parsed.unlockedStage) || 0, 0, LEVELS.length - 1),
            completedRealms: Array.isArray(parsed.completedRealms) ? parsed.completedRealms : [],
            storyFinished: Boolean(parsed.storyFinished),
            ownedSkins: Array.isArray(parsed.ownedSkins) && parsed.ownedSkins.length ? parsed.ownedSkins : ['bald-eagle'],
            ownedHats: Array.isArray(parsed.ownedHats) && parsed.ownedHats.length ? parsed.ownedHats : ['none'],
            ownedOutfits: Array.isArray(parsed.ownedOutfits) && parsed.ownedOutfits.length ? parsed.ownedOutfits : ['none'],
            ownedEyewear: Array.isArray(parsed.ownedEyewear) && parsed.ownedEyewear.length ? parsed.ownedEyewear : ['none'],
            equipped: {
              skin: eq.skin || 'bald-eagle',
              hat: eq.hat || 'none',
              outfit: eq.outfit || 'none',
              eyewear: eq.eyewear || 'none'
            },
            racesWon: Array.isArray(parsed.racesWon) ? parsed.racesWon : [],
            raceBestTimes: parsed.raceBestTimes && typeof parsed.raceBestTimes === 'object' ? parsed.raceBestTimes : {},
            questsCompleted: Array.isArray(parsed.questsCompleted) ? parsed.questsCompleted : [],
            activeQuests: parsed.activeQuests && typeof parsed.activeQuests === 'object' ? parsed.activeQuests : {}
          };
        }
      } catch {
        // Fallback safely if localStorage unavailable
      }
      return defaults;
    }

    let saveData = loadSave();

    function persistSave() {
      try {
        saveData.invertY = state.invertKeyboardY;
        saveData.mouseSteer = state.mouseSteerEnabled;
        saveData.speed = state.speedMultiplier;
        saveData.coins = state.coins;
        saveData.unlockedStage = Math.max(saveData.unlockedStage, state.unlockedStage);
        localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
      } catch {
        // Ignore storage quota errors
      }
    }

    /* ========================================================================
       2. RENDERER, SCENE, CAMERA & LIGHTING RIG
       ======================================================================== */
    const container = document.getElementById('canvas-container');
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.5, 2900);

    const lights = {
      hemi: new THREE.HemisphereLight(0x9ad3f5, 0xe89962, 0.86),
      sun: new THREE.DirectionalLight(0xfff0cc, 2.35),
      rim: new THREE.DirectionalLight(0x7ac7ea, 0.58),
      bounce: new THREE.DirectionalLight(0xff9e5e, 0.42)
    };
    lights.sun.castShadow = true;
    lights.sun.shadow.mapSize.set(2048, 2048);
    lights.sun.shadow.camera.near = 60;
    lights.sun.shadow.camera.far = 1100;
    const shadowSpan = 340;
    lights.sun.shadow.camera.left = -shadowSpan;
    lights.sun.shadow.camera.right = shadowSpan;
    lights.sun.shadow.camera.top = shadowSpan;
    lights.sun.shadow.camera.bottom = -shadowSpan;
    lights.sun.shadow.bias = -0.0005;
    lights.sun.shadow.normalBias = 0.04;
    lights.bounce.position.set(0, -180, 0);
    scene.add(lights.hemi, lights.sun, lights.sun.target, lights.rim, lights.bounce);

    /* ========================================================================
       3. CORE ENGINE MODULES
       ======================================================================== */
    const sound = new SoundEngine();
    const bird = createRealisticBird(scene);
    const leftTrail = new RibbonTrail(scene, 48);
    const rightTrail = new RibbonTrail(scene, 48);
    const world = new LevelWorld(scene);
    const bubbles = new BubbleManager(scene, bird.auraTex);
    const effects = new EffectsManager(scene);
    const sideQuests = new SideQuestManager(THREE, scene, bird.auraTex);

    function applyEquippedLoadout() {
      const skin = getSkinById(saveData.equipped.skin);
      bird.applySkin(skin);
      bird.applyClothing(saveData.equipped);
    }
    applyEquippedLoadout();

    /* ========================================================================
       4. GAME STATE & DOM REFERENCES
       ======================================================================== */
    const state = {
      // 'welcome' | 'title' | 'briefing' | 'playing' | 'paused' | 'inspect' | 'shop' | 'journal' | 'dialogue' | 'cutscene' | 'ascending' | 'finale'
      mode: 'welcome',
      returnMode: 'title',
      seenBriefing: false,
      hasPlayedOnce: false,
      wantsFullscreen: true,
      wasFullscreen: false,

      invertKeyboardY: saveData.invertY,
      mouseSteerEnabled: saveData.mouseSteer,
      speedMultiplier: saveData.speed,

      levelIndex: 0,
      unlockedStage: saveData.unlockedStage,
      levelPops: 0,
      levelCompleted: false,

      coins: saveData.coins,
      coinStreak: 0,
      coinStreakTimer: 0,

      combo: 0,
      comboTimer: 0,
      comboWindow: 6.2,
      growth: 0,
      tierIndex: 0,

      // Smooth Aerodynamic Flight State
      pos: new THREE.Vector3(86, 52, 0),
      velDir: new THREE.Vector3(0, 0, -1),
      yaw: 0,
      pitch: 0,
      roll: 0,
      yawVel: 0,
      pitchVel: 0,
      smoothYawIn: 0,
      smoothPitchIn: 0,
      pitchHoldTimer: 0,
      targetAligned: false,
      speed: 32,
      scale: 1.0,
      targetScale: 1.0,

      // Boost System (Dedicated Button + Shift + Right-Click + Gamepad!)
      boostEnergy: 100, // 0..100
      boostHeld: false,
      boostButtonHeld: false,
      boostRightClickHeld: false,
      boostTapTimer: 0,
      boostBlend: 0,
      wasBoosting: false,

      flapTimer: 0,
      flapCooldown: 0,
      barrelTimer: 0,
      barrelDir: 1,
      barrelCooldown: 0,
      glideCycle: 0,
      diveBlend: 0,
      boostFov: 0,
      skimTimer: 0,
      evoShowcaseTimer: 0,
      ascension: null,
      finaleFanfareTimer: 0,
      fanfareWaveTimer: 0,
      fanfareFlapTimer: 0,
      shakeTrauma: 0,
      titleAngle: 0.4,
      playTransition: 0,
      bannerTimer: 0,

      // Active Interactions, Dialogue, Shop & Cutscene
      nearInteractable: null,
      activeDialogueNpc: null,
      shopTab: 'level',
      shopSelected: null, // { category, item }
      shopPreviewLoadout: null,
      journalTab: 'story',
      cutscene: null // { chapter, beatIndex, charIndex, fullText, replayMode, elapsed, bonusGranted }
    };

    const camState = {
      pos: new THREE.Vector3(105, 66, 36),
      lookAt: new THREE.Vector3(74, 52, 0),
      up: new THREE.Vector3(0, 1, 0),
      fov: 58
    };

    const orbitCam = {
      dragging: false,
      lastX: 0,
      lastY: 0,
      yaw: 0.65,
      pitch: 0.16,
      dist: 10.8
    };

    const dom = {
      sunGlare: document.getElementById('sun-glare'),
      speedVignette: document.getElementById('speed-vignette'),
      enlightenmentGlow: document.getElementById('enlightenment-glow'),
      realmTransition: document.getElementById('realm-transition'),
      flightReticle: document.getElementById('flight-reticle'),
      aimCursor: document.getElementById('aim-cursor'),
      wayfinder: document.getElementById('wayfinder'),
      worldMarkers: document.getElementById('world-markers'),

      welcomeScreen: document.getElementById('welcome-screen'),
      welcomePortrait: document.getElementById('welcome-tristan-portrait'),
      welcomeStoryText: document.getElementById('welcome-story-text'),
      welcomeReadyBtn: document.getElementById('welcome-ready-btn'),
      welcomeLaterBtn: document.getElementById('welcome-later-btn'),

      titleScreen: document.getElementById('title-screen'),
      titlePlayBtn: document.getElementById('play-btn'),
      titleShopBtn: document.getElementById('title-shop-btn'),
      titleRulesBtn: document.getElementById('title-rules-btn'),
      titleJournalBtn: document.getElementById('title-journal-btn'),

      briefingScreen: document.getElementById('briefing-screen'),
      briefingStartBtn: document.getElementById('briefing-start-btn'),
      briefingBackBtn: document.getElementById('briefing-back-btn'),
      briefingRealmGrid: document.getElementById('briefing-realm-grid'),
      briefingInvertBtn: document.getElementById('briefing-invert-btn'),
      briefingInvertHint: document.getElementById('briefing-invert-hint'),
      briefingMouseBtn: document.getElementById('briefing-mouse-btn'),
      briefingMouseHint: document.getElementById('briefing-mouse-hint'),
      briefingSpeedSlider: document.getElementById('briefing-speed-slider'),
      briefingSpeedLabel: document.getElementById('briefing-speed-label'),

      hud: document.getElementById('hud'),
      hudCoinPill: document.getElementById('hud-coin-pill'),
      hudCoins: document.getElementById('hud-coins'),
      coinFloatLayer: document.getElementById('coin-float-layer'),
      hudRealmPill: document.getElementById('hud-realm-pill'),
      hudQuestPill: document.getElementById('hud-quest-pill'),
      hudQuestText: document.getElementById('hud-quest-text'),
      hudShopBtn: document.getElementById('hud-shop-btn'),
      hudJournalBtn: document.getElementById('hud-journal-btn'),
      fullscreenBtn: document.getElementById('fullscreen-btn'),
      pauseBtn: document.getElementById('pause-btn'),

      raceHud: document.getElementById('race-hud'),
      raceTitle: document.getElementById('race-title'),
      raceCancelBtn: document.getElementById('race-cancel-btn'),
      racePos: document.getElementById('race-pos'),
      raceGates: document.getElementById('race-gates'),
      raceTimer: document.getElementById('race-timer'),
      raceCountdown: document.getElementById('race-countdown'),

      interactPrompt: document.getElementById('interact-prompt'),
      interactPromptKey: document.getElementById('interact-prompt-key'),
      interactPromptText: document.getElementById('interact-prompt-text'),

      targetSpherePic: document.getElementById('target-sphere-pic'),
      tierLabel: document.getElementById('tier-label'),
      tierNext: document.getElementById('tier-next'),
      growthFill: document.getElementById('growth-fill'),

      boostBtn: document.getElementById('boost-btn'),
      boostFill: document.getElementById('boost-fill'),

      pauseScreen: document.getElementById('pause-screen'),
      pauseRealmTitle: document.getElementById('pause-realm-title'),
      pauseGoalStatus: document.getElementById('pause-goal-status'),
      pauseCoinStatus: document.getElementById('pause-coin-status'),
      pauseSkinStatus: document.getElementById('pause-skin-status'),
      pauseInvertBtn: document.getElementById('pause-invert-btn'),
      pauseInvertHint: document.getElementById('pause-invert-hint'),
      pauseMouseBtn: document.getElementById('pause-mouse-btn'),
      pauseMouseHint: document.getElementById('pause-mouse-hint'),
      pauseSpeedSlider: document.getElementById('pause-speed-slider'),
      pauseSpeedLabel: document.getElementById('pause-speed-label'),
      pauseResumeBtn: document.getElementById('pause-resume-btn'),
      pauseShopBtn: document.getElementById('pause-shop-btn'),
      pauseJournalBtn: document.getElementById('pause-journal-btn'),
      pauseInspectBtn: document.getElementById('pause-inspect-btn'),
      pauseRulesBtn: document.getElementById('pause-rules-btn'),
      pauseRestartBtn: document.getElementById('pause-restart-btn'),
      pauseFullscreenBtn: document.getElementById('pause-fullscreen-btn'),
      pauseMuteBtn: document.getElementById('pause-mute-btn'),
      pauseTitleBtn: document.getElementById('pause-title-btn'),
      pauseRealmGrid: document.getElementById('pause-realm-grid'),

      inspectBar: document.getElementById('inspect-bar'),
      inspectDoneBtn: document.getElementById('inspect-done-btn'),

      shopScreen: document.getElementById('shop-screen'),
      shopLevelTag: document.getElementById('shop-level-tag'),
      shopTitle: document.getElementById('shop-title'),
      shopWallet: document.getElementById('shop-wallet'),
      shopKeeperPortrait: document.getElementById('shop-keeper-portrait'),
      shopGreeting: document.getElementById('shop-greeting'),
      shopItemsGrid: document.getElementById('shop-items-grid'),
      shopPreviewName: document.getElementById('shop-preview-name'),
      shopPreviewDesc: document.getElementById('shop-preview-desc'),
      shopBuyBtn: document.getElementById('shop-buy-btn'),
      shopCloseBtn: document.getElementById('shop-close-btn'),

      journalScreen: document.getElementById('journal-screen'),
      journalShards: document.getElementById('journal-shards'),
      journalRaces: document.getElementById('journal-races'),
      journalQuests: document.getElementById('journal-quests'),
      journalCoins: document.getElementById('journal-coins'),
      journalList: document.getElementById('journal-list'),
      journalResetBtn: document.getElementById('journal-reset-btn'),
      journalCloseBtn: document.getElementById('journal-close-btn'),

      dialogueScreen: document.getElementById('dialogue-screen'),
      dialoguePortrait: document.getElementById('dialogue-portrait'),
      dialogueName: document.getElementById('dialogue-name'),
      dialogueSpecies: document.getElementById('dialogue-species'),
      dialogueBadge: document.getElementById('dialogue-badge'),
      dialogueText: document.getElementById('dialogue-text'),
      dialogueActions: document.getElementById('dialogue-actions'),

      cutsceneScreen: document.getElementById('cutscene-screen'),
      cutsceneChapter: document.getElementById('cutscene-chapter'),
      cutsceneShardPill: document.getElementById('cutscene-shard-pill'),
      cutsceneSkipBtn: document.getElementById('cutscene-skip-btn'),
      cutscenePortrait: document.getElementById('cutscene-portrait'),
      cutsceneSpeakerName: document.getElementById('cutscene-speaker-name'),
      cutsceneSpeakerTitle: document.getElementById('cutscene-speaker-title'),
      cutsceneText: document.getElementById('cutscene-text'),
      cutsceneDots: document.getElementById('cutscene-dots'),
      cutsceneActions: document.getElementById('cutscene-actions'),

      finaleScreen: document.getElementById('enlightenment-screen'),
      finalePetals: document.getElementById('enlightenment-petals'),
      finalePortrait: document.getElementById('finale-tristan-portrait'),
      finaleShards: document.getElementById('finale-shards'),
      finaleCoins: document.getElementById('finale-coins'),
      finaleRaces: document.getElementById('finale-races'),
      finaleWardrobe: document.getElementById('finale-wardrobe'),
      finaleFreeflyBtn: document.getElementById('enlightenment-freefly-btn'),
      finaleShopBtn: document.getElementById('enlightenment-shop-btn'),
      finaleNewBtn: document.getElementById('enlightenment-new-btn'),

      tierBanner: document.getElementById('tier-banner'),
      tierBannerTitle: document.getElementById('tier-banner-title'),
      tierBannerSub: document.getElementById('tier-banner-sub')
    };

    // Populate initial SVG portraits
    if (dom.welcomePortrait) dom.welcomePortrait.innerHTML = getCharacterPortraitSVG('tristan');
    if (dom.welcomeStoryText && STORY_PROLOGUE) dom.welcomeStoryText.textContent = STORY_PROLOGUE.text;
    if (dom.shopKeeperPortrait) dom.shopKeeperPortrait.innerHTML = getCharacterPortraitSVG('pippin');
    if (dom.finalePortrait) dom.finalePortrait.innerHTML = getCharacterPortraitSVG('tristan');

    /* ========================================================================
       5. EXACT COINS SYSTEM & SIDE-QUEST OBJECTIVE PROGRESS
       ======================================================================== */
    let coinPulseTimer = null;

    function addCoins(exactAmount, burstPos = null, playChime = true) {
      const amt = Math.floor(Number(exactAmount) || 0);
      if (amt <= 0) return;

      state.coins += amt;
      saveData.coins = state.coins;
      persistSave();

      if (playChime) {
        state.coinStreak = state.coinStreakTimer > 0 ? state.coinStreak + 1 : 0;
        state.coinStreakTimer = 1.6;
        sound.playCoinPickup(state.coinStreak);
      }

      if (burstPos) {
        effects.emitDroplets(burstPos, amt >= 10 ? 24 : 10, new THREE.Color(0xffde64), 8, 26, 0.85);
      }

      // Crisp floating exact +N coin indicator right next to the wallet
      if (dom.coinFloatLayer) {
        const pop = document.createElement('div');
        pop.className = 'coin-float-pop';
        pop.textContent = `+${amt}`;
        dom.coinFloatLayer.appendChild(pop);
        setTimeout(() => pop.remove(), 1060);
      }

      if (dom.hudCoinPill) {
        dom.hudCoinPill.classList.add('pulse');
        clearTimeout(coinPulseTimer);
        coinPulseTimer = setTimeout(() => dom.hudCoinPill.classList.remove('pulse'), 180);
      }

      updateHUD(false);
    }

    function advanceSideQuests(questType, delta = 1) {
      const defs = REALM_NPCS[state.levelIndex] || [];
      for (let i = 0; i < defs.length; i++) {
        const d = defs[i];
        if (d.role !== 'quest' || d.questType !== questType) continue;
        if (saveData.questsCompleted.includes(d.id)) continue;
        if (saveData.activeQuests[d.id] === undefined) continue;

        saveData.activeQuests[d.id] = Math.min(d.questGoal, (saveData.activeQuests[d.id] || 0) + delta);
        if (saveData.activeQuests[d.id] >= d.questGoal) {
          saveData.questsCompleted.push(d.id);
          delete saveData.activeQuests[d.id];
          addCoins(d.rewardCoins, state.pos, false);
          sound.playRaceVictory();
          effects.spawnShockRing(state.pos, state.scale * 2.5, state.scale * 24, 0.9, new THREE.Color(0xffe078), 0.95);
          showBannerToast(`QUEST COMPLETE · ${d.name.toUpperCase()}`, `${d.questTitle} · +${d.rewardCoins} Exact Coins!`);
        } else {
          persistSave();
        }
        updateHUD(false);
      }
    }

    /* ========================================================================
       6. TARGET SPHERE HUD ART & LEVEL LOADING
       ======================================================================== */
    function getTitleOrbitPos(a, out = new THREE.Vector3()) {
      const rx = 86 + Math.sin(a * 2) * 20;
      const rz = 84 + Math.cos(a * 1.5) * 18;
      return out.set(Math.cos(a) * rx, 50 + Math.sin(a * 2.2) * 14, Math.sin(a) * rz);
    }

    function getForwardVector(yaw, pitch, out = new THREE.Vector3()) {
      const cp = Math.cos(pitch);
      out.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
      return out.normalize();
    }

    function placeBirdOnOpenOrbit() {
      const p0 = getTitleOrbitPos(state.titleAngle);
      const p1 = getTitleOrbitPos(state.titleAngle + 0.02);
      const dir = p1.clone().sub(p0).normalize();

      state.pos.copy(p0);
      state.velDir.copy(dir);
      state.yaw = Math.atan2(-dir.x, -dir.z);
      state.pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
      state.roll = 0;
      state.yawVel = 0;
      state.pitchVel = 0;
      state.smoothYawIn = 0;
      state.smoothPitchIn = 0;
      state.speed = getCurrentTier().cruiseSpeed * state.speedMultiplier;

      bird.root.position.copy(state.pos);
      bird.root.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
      bird.root.scale.setScalar(state.scale);
      bird.root.updateMatrixWorld(true);

      const tmpL = new THREE.Vector3();
      const tmpR = new THREE.Vector3();
      bird.leftWing.tipAnchor.getWorldPosition(tmpL);
      bird.rightWing.tipAnchor.getWorldPosition(tmpR);
      leftTrail.reset(tmpL);
      rightTrail.reset(tmpR);

      const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      const scaleFactor = Math.pow(state.scale, 0.85);
      camState.pos.copy(p0).addScaledVector(dir, -19 * scaleFactor).addScaledVector(side, 5).add(new THREE.Vector3(0, 6 * scaleFactor, 0));
      camState.lookAt.copy(p0).addScaledVector(dir, 14 * scaleFactor);
      camera.position.copy(camState.pos);
      camera.lookAt(camState.lookAt);
    }

    const TARGET_SPHERE_ART = {
      pearl: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="hud-pearl-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffe599" stop-opacity="0.72"/><stop offset="100%" stop-color="#ffaa55" stop-opacity="0"/></radialGradient><radialGradient id="hud-pearl-core" cx="35%" cy="32%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="38%" stop-color="#ffd57a"/><stop offset="78%" stop-color="#ff8b66"/><stop offset="100%" stop-color="#c95b7a"/></radialGradient></defs><circle cx="32" cy="32" r="30" fill="url(#hud-pearl-glow)"/><ellipse cx="32" cy="32" rx="23" ry="8.5" transform="rotate(-18 32 32)" fill="none" stroke="#fff3c4" stroke-width="1.8" stroke-opacity="0.82"/><circle cx="32" cy="32" r="16" fill="url(#hud-pearl-core)" stroke="#fff7dc" stroke-width="1.4"/></svg>`,
      ringed: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="hud-ring-core" cx="34%" cy="30%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="38%" stop-color="#ff76e8"/><stop offset="75%" stop-color="#58eaff"/><stop offset="100%" stop-color="#6b38cc"/></radialGradient></defs><ellipse cx="32" cy="32" rx="26" ry="9" transform="rotate(-24 32 32)" fill="none" stroke="#ffadf6" stroke-width="3.2" stroke-opacity="0.9"/><circle cx="32" cy="32" r="14.5" fill="url(#hud-ring-core)" stroke="#ffffff" stroke-width="1.3"/></svg>`,
      crystal: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="hud-crys-core" cx="35%" cy="32%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#9ee9ff"/><stop offset="100%" stop-color="#3c73a8"/></radialGradient></defs><circle cx="32" cy="32" r="14.5" fill="url(#hud-crys-core)"/><polygon points="32,12 49,22 49,42 32,52 15,42 15,22" fill="none" stroke="#fff6d4" stroke-width="1.8"/></svg>`,
      orbital: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="hud-orb-core" cx="34%" cy="30%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="40%" stop-color="#6ae8ff"/><stop offset="85%" stop-color="#3757c8"/><stop offset="100%" stop-color="#19286e"/></radialGradient></defs><ellipse cx="32" cy="32" rx="26" ry="9" transform="rotate(-28 32 32)" fill="none" stroke="#ffe49e" stroke-width="2.2"/><ellipse cx="32" cy="32" rx="26" ry="9" transform="rotate(32 32 32)" fill="none" stroke="#7ef8ff" stroke-width="2.2"/><circle cx="32" cy="32" r="13.5" fill="url(#hud-orb-core)"/></svg>`,
      ember: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="hud-emb-core" cx="36%" cy="32%" r="68%"><stop offset="0%" stop-color="#fffce0"/><stop offset="40%" stop-color="#ffc542"/><stop offset="80%" stop-color="#ff5a18"/><stop offset="100%" stop-color="#8c1608"/></radialGradient></defs><circle cx="32" cy="32" r="15" fill="url(#hud-emb-core)" stroke="#ffe89c" stroke-width="1.5"/></svg>`,
      seaPearl: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="hud-seap-core" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="42%" stop-color="#ffe785"/><stop offset="80%" stop-color="#ff945e"/><stop offset="100%" stop-color="#c44d7e"/></radialGradient></defs><circle cx="32" cy="32" r="22" fill="none" stroke="#ffe896" stroke-width="2"/><circle cx="32" cy="32" r="13.5" fill="url(#hud-seap-core)"/></svg>`,
      starlight: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="hud-star-core" cx="36%" cy="32%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#fff4c4"/><stop offset="100%" stop-color="#a6e6ff"/></radialGradient></defs><circle cx="32" cy="32" r="23" fill="none" stroke="#fff4c4" stroke-width="1.8"/><circle cx="32" cy="32" r="13.5" fill="url(#hud-star-core)"/></svg>`
    };

    function renderTargetSpherePicture(cfg) {
      if (!dom.targetSpherePic) return;
      const style = cfg.objective ? cfg.objective.targetStyle : 'pearl';
      dom.targetSpherePic.innerHTML = TARGET_SPHERE_ART[style] || TARGET_SPHERE_ART.pearl;
    }

    function applyLevelAccentTheme(cfg) {
      document.documentElement.style.setProperty('--accent', cfg.accentHex);
      document.documentElement.style.setProperty('--accent-glow', cfg.accentGlow);
    }

    function renderRealmButtons(containerEl, onSelect) {
      containerEl.innerHTML = '';
      LEVELS.forEach((lvl, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const done = saveData.completedRealms.includes(idx);
        btn.className = 'realm-chip' + (idx === state.levelIndex ? ' active' : '');
        btn.style.setProperty('--chip-accent', lvl.accentHex);
        btn.innerHTML = `<span class="chip-num">${lvl.numeral}${done ? ' ✓' : ''}</span><span class="chip-name">${lvl.name}</span>`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          onSelect(idx);
        });
        containerEl.appendChild(btn);
      });
    }

    function refreshRealmSelectors() {
      renderRealmButtons(dom.briefingRealmGrid, (idx) => {
        loadLevel(idx, { keepGrowth: true, flash: true, showBanner: false, evoSwoop: false });
        refreshRealmSelectors();
      });

      renderRealmButtons(dom.pauseRealmGrid, (idx) => {
        loadLevel(idx, { keepGrowth: true, flash: true, showBanner: true, evoSwoop: false });
        resumeFromPause();
      });
    }

    function loadLevel(idx, options = {}) {
      const { keepGrowth = true, flash = true, showBanner = true, evoSwoop = false, onLoaded = null } = options;
      const clampedIdx = clamp(idx, 0, LEVELS.length - 1);
      const cfg = LEVELS[clampedIdx];
      state.levelIndex = clampedIdx;
      state.levelPops = 0;
      state.levelCompleted = false;
      state.boostEnergy = 100;

      if (clampedIdx > state.unlockedStage) {
        state.unlockedStage = clampedIdx;
        persistSave();
      }

      if (!keepGrowth) {
        state.combo = 0;
        state.comboTimer = 0;
        state.growth = 0;
        state.tierIndex = 0;
        state.scale = 1.0;
        state.targetScale = 1.0;
        bubbles.setPlayerTier(0);
      }

      const minTier = cfg.objective.minTier || 0;
      if (state.tierIndex < minTier) {
        state.tierIndex = minTier;
        state.growth = Math.max(state.growth, TIERS[minTier].minGrowth);
        const info = computeScaleForGrowth(state.growth);
        state.scale = info.scale;
        state.targetScale = info.scale;
        bubbles.setPlayerTier(state.tierIndex);
      }

      const doLoad = () => {
        effects.clearAll();
        world.loadLevel(cfg, lights, renderer);
        bubbles.resetForLevel(cfg, world);
        bubbles.setPlayerTier(state.tierIndex);
        sideQuests.resetForLevel(cfg, world);
        dom.raceHud.classList.add('hidden');
        dom.raceCountdown.classList.add('hidden');

        bird.setEvolutionStage(cfg.evolution.stage);
        applyEquippedLoadout();
        sound.setLevelAudio(cfg.audio);
        applyLevelAccentTheme(cfg);
        renderTargetSpherePicture(cfg);
        placeBirdOnOpenOrbit();
        updateHUD(false);

        if (evoSwoop) {
          state.evoShowcaseTimer = 2.0;
          const accentCol = new THREE.Color(cfg.accentHex);
          effects.spawnShockRing(state.pos, state.scale * 2.2, state.scale * 22, 0.9, accentCol, 0.95);
          effects.emitDroplets(state.pos, 40, accentCol, 14, 40, 1.2);
        }

        if (showBanner) {
          showBannerToast(
            `${cfg.numeral} · ${cfg.name.toUpperCase()}`,
            `Clear ${cfg.objective.count} ${cfg.objective.targetLabel} · Meet birds & visit the Sky Shop!`
          );
        }
        if (typeof onLoaded === 'function') onLoaded();
      };

      if (flash) {
        dom.realmTransition.classList.add('active');
        setTimeout(() => {
          doLoad();
          requestAnimationFrame(() => dom.realmTransition.classList.remove('active'));
        }, 220);
      } else {
        doLoad();
      }
    }

    /* ========================================================================
       7. OVERLAYS, LEVEL SKY SHOP, STORY CUTSCENES, BIRD DIALOGUE & JOURNAL
       ======================================================================== */
    function hideAllOverlays() {
      dom.welcomeScreen.classList.add('hidden');
      dom.titleScreen.classList.add('hidden');
      dom.briefingScreen.classList.add('hidden');
      dom.pauseScreen.classList.add('hidden');
      dom.shopScreen.classList.add('hidden');
      dom.journalScreen.classList.add('hidden');
      dom.dialogueScreen.classList.add('hidden');
      dom.cutsceneScreen.classList.add('hidden');
      dom.finaleScreen.classList.add('hidden');
      dom.inspectBar.classList.add('hidden');
      dom.wayfinder.style.opacity = '0';
      dom.flightReticle.style.opacity = '0';
      dom.worldMarkers.innerHTML = '';
      dom.interactPrompt.classList.add('hidden');
    }

    function openBriefing(returnMode = 'title') {
      state.returnMode = returnMode;
      state.mode = 'briefing';
      hideAllOverlays();
      dom.hud.classList.remove('visible');
      dom.aimCursor.style.opacity = '0';
      dom.speedVignette.style.opacity = '0';
      dom.briefingScreen.classList.remove('hidden');

      dom.briefingStartBtn.textContent = returnMode === 'paused' || state.hasPlayedOnce ? 'Resume' : 'Fly';
      syncInvertToggleUI();
      syncMouseToggleUI();
      syncSpeedUI();
      syncFullscreenUI();
      refreshRealmSelectors();
    }

    function beginPlaying() {
      sound.init();
      sound.setPaused(false);
      const firstLaunch = !state.hasPlayedOnce;
      state.hasPlayedOnce = true;
      state.seenBriefing = true;
      state.mode = 'playing';
      state.playTransition = 0.25;

      mouse.active = false;
      mouse.blend = 0;
      dom.aimCursor.style.opacity = '0';

      hideAllOverlays();
      dom.hud.classList.add('visible');
      updateHUD(false);

      state.speed = getCurrentTier().cruiseSpeed * state.speedMultiplier;
      state.flapTimer = 0.72;
      state.flapCooldown = 0.25;
      sound.playWingFlap(state.tierIndex);

      if (firstLaunch) {
        sound.playArchChime();
        const cfg = LEVELS[state.levelIndex];
        showBannerToast(
          `${cfg.numeral} · ${cfg.name.toUpperCase()}`,
          `Clear ${cfg.objective.count} ${cfg.objective.targetLabel} · Press [T] near birds · [B] Shop`
        );
      }
    }

    function pauseGame() {
      if (state.mode !== 'playing') return;
      state.mode = 'paused';
      sound.setPaused(true);
      keys.clear();
      state.boostHeld = false;
      state.boostButtonHeld = false;
      state.boostRightClickHeld = false;
      mouse.active = false;
      mouse.blend = 0;
      dom.aimCursor.style.opacity = '0';
      dom.flightReticle.style.opacity = '0';
      dom.speedVignette.style.opacity = '0';
      dom.wayfinder.style.opacity = '0';
      dom.interactPrompt.classList.add('hidden');

      const cfg = LEVELS[state.levelIndex];
      dom.pauseRealmTitle.textContent = `${cfg.numeral} · ${cfg.name}`;
      dom.pauseGoalStatus.textContent = `${cfg.objective.targetIcon} ${Math.min(state.levelPops, cfg.objective.count)}/${cfg.objective.count}`;
      dom.pauseCoinStatus.textContent = `● ${state.coins} Coins`;
      dom.pauseSkinStatus.textContent = getSkinById(saveData.equipped.skin).name;
      dom.pauseMuteBtn.textContent = sound.muted ? 'Unmute' : 'Mute';

      syncInvertToggleUI();
      syncMouseToggleUI();
      syncSpeedUI();
      syncFullscreenUI();
      refreshRealmSelectors();
      dom.pauseScreen.classList.remove('hidden');
    }

    function resumeFromPause() {
      applyEquippedLoadout();
      state.mode = 'playing';
      mouse.active = false;
      mouse.blend = 0;
      dom.aimCursor.style.opacity = '0';
      sound.init();
      sound.setPaused(false);
      hideAllOverlays();
      dom.hud.classList.add('visible');
      updateHUD(false);
      clock.getDelta();
    }

    function openInspectMode() {
      state.mode = 'inspect';
      hideAllOverlays();
      dom.hud.classList.remove('visible');
      dom.inspectBar.classList.remove('hidden');
      orbitCam.yaw = state.yaw + Math.PI - 0.55;
      orbitCam.pitch = 0.16;
      orbitCam.dist = 10.8 * Math.pow(state.scale, 0.85);
    }

    function returnToTitle() {
      applyEquippedLoadout();
      sideQuests.cancelRace();
      dom.raceHud.classList.add('hidden');
      dom.raceCountdown.classList.add('hidden');
      state.mode = 'title';
      state.finaleFanfareTimer = 0;
      if (dom.enlightenmentGlow) dom.enlightenmentGlow.classList.remove('active');
      sound.setPaused(false);
      keys.clear();
      mouse.active = false;
      hideAllOverlays();
      dom.hud.classList.remove('visible');
      dom.aimCursor.style.opacity = '0';
      dom.speedVignette.style.opacity = '0';
      dom.titlePlayBtn.textContent = state.hasPlayedOnce ? 'Resume' : 'Play';
      dom.titleScreen.classList.remove('hidden');
    }

    /* ------------------------------------------------------------------------
       7A. LEVEL SKY SHOP & LIVE 360° 3D WARDROBE
       ------------------------------------------------------------------------ */
    function isItemOwned(category, id) {
      if (category === 'skins') return saveData.ownedSkins.includes(id);
      if (category === 'hats') return saveData.ownedHats.includes(id);
      if (category === 'outfits') return saveData.ownedOutfits.includes(id);
      if (category === 'eyewear') return saveData.ownedEyewear.includes(id);
      return false;
    }

    function isItemEquipped(category, id) {
      if (category === 'skins') return saveData.equipped.skin === id;
      if (category === 'hats') return saveData.equipped.hat === id;
      if (category === 'outfits') return saveData.equipped.outfit === id;
      if (category === 'eyewear') return saveData.equipped.eyewear === id;
      return false;
    }

    function getCategoryOwnedList(category) {
      if (category === 'skins') return saveData.ownedSkins;
      if (category === 'hats') return saveData.ownedHats;
      if (category === 'outfits') return saveData.ownedOutfits;
      return saveData.ownedEyewear;
    }

    function getEquipSlotKey(category) {
      if (category === 'skins') return 'skin';
      if (category === 'hats') return 'hat';
      if (category === 'outfits') return 'outfit';
      return 'eyewear';
    }

    function previewShopItem(category, item) {
      state.shopSelected = { category, item };
      const preview = { ...saveData.equipped };
      preview[getEquipSlotKey(category)] = item.id;
      state.shopPreviewLoadout = preview;

      bird.applySkin(getSkinById(preview.skin));
      bird.applyClothing(preview);
      renderShop();
    }

    function openShop(returnMode = 'playing') {
      state.returnMode = returnMode;
      state.mode = 'shop';
      state.shopTab = 'level';
      state.shopPreviewLoadout = { ...saveData.equipped };
      state.shopSelected = null;

      keys.clear();
      state.boostHeld = false;
      state.boostButtonHeld = false;
      state.boostRightClickHeld = false;
      mouse.active = false;
      dom.aimCursor.style.opacity = '0';
      dom.speedVignette.style.opacity = '0';

      hideAllOverlays();
      dom.hud.classList.remove('visible');

      orbitCam.yaw = state.yaw + Math.PI - 0.55;
      orbitCam.pitch = 0.14;
      orbitCam.dist = 10.4 * Math.pow(state.scale, 0.85);

      const theme = getShopThemeForLevel(state.levelIndex);
      const cfg = LEVELS[state.levelIndex];
      dom.shopLevelTag.textContent = `Realm ${cfg.numeral} Sky Shop · ${cfg.name}`;
      dom.shopTitle.textContent = theme.shopName;
      dom.shopGreeting.textContent = theme.greeting;

      sound.init();
      sound.playBirdChirp(0.2);

      renderShop();
      dom.shopScreen.classList.remove('hidden');
    }

    function renderShop() {
      dom.shopWallet.textContent = `${state.coins}`;
      const maxRealm = Math.max(state.levelIndex, state.unlockedStage);

      document.querySelectorAll('.shop-tab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === state.shopTab);
      });

      let entries = [];
      if (state.shopTab === 'level') {
        const feat = getFeaturedItemsForLevel(state.levelIndex);
        feat.skins.forEach((it) => entries.push({ category: 'skins', tag: 'Bird', item: it }));
        feat.hats.forEach((it) => entries.push({ category: 'hats', tag: 'Hat', item: it }));
        feat.outfits.forEach((it) => entries.push({ category: 'outfits', tag: 'Outfit', item: it }));
        feat.eyewear.forEach((it) => entries.push({ category: 'eyewear', tag: 'Eyewear', item: it }));
      } else if (state.shopTab === 'skins') {
        entries = BIRD_SKINS.map((it) => ({ category: 'skins', tag: `Realm ${LEVELS[it.unlockLevel].numeral}`, item: it }));
      } else if (state.shopTab === 'hats') {
        entries = CLOTHING_HATS.map((it) => ({ category: 'hats', tag: it.id === 'none' ? 'Default' : `Realm ${LEVELS[it.unlockLevel].numeral}`, item: it }));
      } else if (state.shopTab === 'outfits') {
        entries = CLOTHING_OUTFITS.map((it) => ({ category: 'outfits', tag: it.id === 'none' ? 'Default' : `Realm ${LEVELS[it.unlockLevel].numeral}`, item: it }));
      } else {
        entries = CLOTHING_EYEWEAR.map((it) => ({ category: 'eyewear', tag: it.id === 'none' ? 'Default' : `Realm ${LEVELS[it.unlockLevel].numeral}`, item: it }));
      }

      if (!state.shopSelected && entries.length > 0) {
        state.shopSelected = { category: entries[0].category, item: entries[0].item };
      }

      dom.shopItemsGrid.innerHTML = '';
      entries.forEach(({ category, tag, item }) => {
        const owned = isItemOwned(category, item.id);
        const equipped = isItemEquipped(category, item.id);
        const unlocked = item.unlockLevel <= maxRealm || owned;
        const isSel = state.shopSelected && state.shopSelected.category === category && state.shopSelected.item.id === item.id;

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'shop-card' + (isSel ? ' selected' : '') + (!unlocked ? ' locked' : '');

        const swatches = (item.swatch || [])
          .map((hex) => `<span class="shop-swatch" style="background:${hex}"></span>`)
          .join('');

        let badgeClass = '';
        let badgeText = `${item.price} ●`;
        if (equipped) { badgeClass = 'equipped'; badgeText = 'Equipped'; }
        else if (owned) { badgeClass = 'owned'; badgeText = 'Owned'; }
        else if (!unlocked) { badgeClass = 'locked'; badgeText = `Realm ${LEVELS[item.unlockLevel].numeral}`; }

        card.innerHTML = `
          <div class="shop-card-top">
            <span class="shop-swatches">${swatches}</span>
            <span class="shop-card-badge ${badgeClass}">${badgeText}</span>
          </div>
          <div class="shop-card-name">${item.name}</div>
          <div class="shop-card-sub">${tag}</div>
        `;

        card.addEventListener('click', (e) => {
          e.stopPropagation();
          previewShopItem(category, item);
        });
        dom.shopItemsGrid.appendChild(card);
      });

      // Sync bottom Buy / Equip bar
      if (state.shopSelected) {
        const { category, item } = state.shopSelected;
        const owned = isItemOwned(category, item.id);
        const equipped = isItemEquipped(category, item.id);
        const unlocked = item.unlockLevel <= maxRealm || owned;

        dom.shopPreviewName.textContent = item.name;
        dom.shopPreviewDesc.textContent = item.desc;

        if (equipped) {
          dom.shopBuyBtn.textContent = 'Equipped';
          dom.shopBuyBtn.disabled = true;
        } else if (owned) {
          dom.shopBuyBtn.textContent = 'Equip';
          dom.shopBuyBtn.disabled = false;
        } else if (!unlocked) {
          dom.shopBuyBtn.textContent = `Reach Realm ${LEVELS[item.unlockLevel].numeral}`;
          dom.shopBuyBtn.disabled = true;
        } else if (state.coins >= item.price) {
          dom.shopBuyBtn.textContent = `Buy · ${item.price} Coins`;
          dom.shopBuyBtn.disabled = false;
        } else {
          dom.shopBuyBtn.textContent = `Need ${item.price} Coins`;
          dom.shopBuyBtn.disabled = true;
        }
      }
    }

    function handleShopBuyOrEquip() {
      if (!state.shopSelected) return;
      const { category, item } = state.shopSelected;
      const owned = isItemOwned(category, item.id);
      const maxRealm = Math.max(state.levelIndex, state.unlockedStage);

      if (!owned) {
        if (item.unlockLevel > maxRealm) return;
        if (state.coins < item.price) return;
        state.coins -= item.price;
        saveData.coins = state.coins;
        getCategoryOwnedList(category).push(item.id);
        saveData.equipped[getEquipSlotKey(category)] = item.id;
        persistSave();
        sound.playShopPurchase();
        effects.spawnShockRing(state.pos, state.scale * 1.4, state.scale * 11, 0.55, new THREE.Color(0xffe27a), 0.9);
        effects.emitDroplets(state.pos, 24, new THREE.Color(0xffe27a), 6, 22, 0.9);
      } else {
        saveData.equipped[getEquipSlotKey(category)] = item.id;
        persistSave();
        sound.playShopEquip();
        effects.spawnShockRing(state.pos, state.scale * 1.2, state.scale * 8, 0.42, new THREE.Color(0x88f4ff), 0.75);
      }

      applyEquippedLoadout();
      updateHUD(false);
      renderShop();
    }

    function closeShop() {
      applyEquippedLoadout();
      if (state.returnMode === 'playing') {
        resumeFromPause();
      } else if (state.returnMode === 'paused') {
        state.mode = 'paused';
        hideAllOverlays();
        dom.pauseScreen.classList.remove('hidden');
      } else if (state.returnMode === 'cutscene' && state.cutscene) {
        state.mode = 'cutscene';
        hideAllOverlays();
        dom.cutsceneScreen.classList.remove('hidden');
      } else if (state.returnMode === 'finale') {
        state.mode = 'finale';
        hideAllOverlays();
        dom.finaleScreen.classList.remove('hidden');
      } else {
        returnToTitle();
      }
    }

    /* ------------------------------------------------------------------------
       7B. STORY JOURNAL & SIDE QUESTS LOG
       ------------------------------------------------------------------------ */
    function openJournal(returnMode = 'playing') {
      state.returnMode = returnMode;
      state.mode = 'journal';
      keys.clear();
      mouse.active = false;
      hideAllOverlays();
      dom.hud.classList.remove('visible');
      renderJournal();
      dom.journalScreen.classList.remove('hidden');
    }

    function renderJournal() {
      dom.journalShards.textContent = `${saveData.completedRealms.length} / ${LEVELS.length}`;
      dom.journalRaces.textContent = `${saveData.racesWon.length} / ${LEVELS.length}`;
      dom.journalQuests.textContent = `${saveData.questsCompleted.length} / ${LEVELS.length}`;
      dom.journalCoins.textContent = `${state.coins}`;

      document.querySelectorAll('.journal-tab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.jtab === state.journalTab);
      });

      dom.journalList.innerHTML = '';

      if (state.journalTab === 'story') {
        CHAPTER_CUTSCENES.forEach((ch, idx) => {
          const unlocked = saveData.completedRealms.includes(idx);
          const card = document.createElement('div');
          card.className = 'journal-card' + (unlocked ? ' done' : '');
          card.innerHTML = `
            <div class="journal-card-body">
              <div class="journal-card-title">${ch.chapterLabel}</div>
              <div class="journal-card-sub">${unlocked ? `${ch.shardName} — ${ch.beats[0].text}` : `Clear Realm ${LEVELS[idx].numeral} (${LEVELS[idx].name}) to unlock this story cutscene.`}</div>
            </div>
          `;
          if (unlocked) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-ghost';
            btn.textContent = 'Watch';
            btn.addEventListener('click', (e) => {
              e.stopPropagation();
              openStoryCutscene(idx, true);
            });
            card.appendChild(btn);
          }
          dom.journalList.appendChild(card);
        });
      } else {
        REALM_NPCS.forEach((pair, rIdx) => {
          const lvl = LEVELS[rIdx];
          pair.forEach((npc) => {
            const isRace = npc.role === 'race';
            const done = isRace ? saveData.racesWon.includes(npc.id) : saveData.questsCompleted.includes(npc.id);
            const bestT = saveData.raceBestTimes[npc.id];
            const prog = saveData.activeQuests[npc.id];

            const card = document.createElement('div');
            card.className = 'journal-card' + (done ? ' done' : '');
            const statusText = isRace
              ? (done ? `✓ Won${bestT ? ` · Best ${bestT.toFixed(1)}s` : ''}` : `Race · +${npc.rewardCoins} Coins`)
              : (done ? `✓ Complete · +${npc.rewardCoins} Coins` : prog !== undefined ? `Active ${prog}/${npc.questGoal} · +${npc.rewardCoins} Coins` : `Side Quest · +${npc.rewardCoins} Coins`);

            card.innerHTML = `
              <div class="journal-card-body">
                <div class="journal-card-title">${lvl.numeral} · ${npc.name} (${npc.species}) — ${isRace ? npc.raceTitle : npc.questTitle}</div>
                <div class="journal-card-sub">${statusText}</div>
              </div>
            `;
            dom.journalList.appendChild(card);
          });
        });
      }
    }

    function closeJournal() {
      if (state.returnMode === 'playing') resumeFromPause();
      else if (state.returnMode === 'paused') {
        state.mode = 'paused';
        hideAllOverlays();
        dom.pauseScreen.classList.remove('hidden');
      } else {
        returnToTitle();
      }
    }

    /* ------------------------------------------------------------------------
       7C. SPEAKING TO DIFFERENT BIRDS & LIVE 3D BIRD RACES!
       ------------------------------------------------------------------------ */
    function openNpcDialogue(npcEntry, overrideMode = null) {
      state.activeDialogueNpc = npcEntry;
      state.mode = 'dialogue';
      keys.clear();
      state.boostHeld = false;
      state.boostButtonHeld = false;
      state.boostRightClickHeld = false;
      mouse.active = false;
      dom.aimCursor.style.opacity = '0';
      dom.speedVignette.style.opacity = '0';

      hideAllOverlays();
      dom.hud.classList.remove('visible');

      const d = npcEntry.def;
      sound.init();
      sound.playBirdChirp(d.role === 'race' ? 0.35 : -0.15);

      dom.dialoguePortrait.innerHTML = getCharacterPortraitSVG(d.charId);
      dom.dialogueName.textContent = d.name;
      dom.dialogueSpecies.textContent = d.species;

      const isRace = d.role === 'race';
      const alreadyDone = isRace ? saveData.racesWon.includes(d.id) : saveData.questsCompleted.includes(d.id);
      const isQuestActive = !isRace && saveData.activeQuests[d.id] !== undefined;

      if (overrideMode === 'raceWin' || overrideMode === 'raceLose') {
        const fwdNow = getForwardVector(state.yaw, 0);
        const sideNow = new THREE.Vector3(-fwdNow.z, 0, fwdNow.x).normalize();
        npcEntry.pos.copy(state.pos).addScaledVector(fwdNow, 15).addScaledVector(sideNow, 4.5);
        npcEntry.bird.root.position.copy(npcEntry.pos);
        npcEntry.bird.root.lookAt(state.pos);
      }

      if (overrideMode === 'raceWin') {
        dom.dialogueBadge.textContent = `Victory!`;
        dom.dialogueText.textContent = d.winQuote;
      } else if (overrideMode === 'raceLose') {
        dom.dialogueBadge.textContent = `2nd Place`;
        dom.dialogueText.textContent = d.loseQuote;
      } else if (overrideMode === 'lore') {
        dom.dialogueBadge.textContent = `Sky Lore`;
        dom.dialogueText.textContent = d.chatLore;
      } else if (alreadyDone) {
        dom.dialogueBadge.textContent = isRace ? `Race Won · +${d.repeatCoins} Repeat` : `Quest Complete ✓`;
        dom.dialogueText.textContent = isRace
          ? `Back for another friendly flight, Tristan? Beat me through the ${d.gateCount} gates again for a ${d.repeatCoins}-coin racing purse!`
          : d.completeQuote;
      } else if (isQuestActive) {
        const prog = saveData.activeQuests[d.id] || 0;
        dom.dialogueBadge.textContent = `In Progress: ${prog}/${d.questGoal}`;
        dom.dialogueText.textContent = `${d.questPrompt} (Progress: ${prog} / ${d.questGoal})`;
      } else {
        dom.dialogueBadge.textContent = isRace ? `Race · +${d.rewardCoins} Coins` : `Side Quest · +${d.rewardCoins} Coins`;
        dom.dialogueText.textContent = `${d.greeting} ${isRace ? d.challengePrompt : d.questPrompt}`;
      }

      dom.dialogueActions.innerHTML = '';

      if (isRace) {
        const raceBtn = document.createElement('button');
        raceBtn.type = 'button';
        raceBtn.className = 'btn-primary';
        raceBtn.textContent = overrideMode === 'raceLose' ? 'Rematch!' : alreadyDone ? 'Race Again!' : 'Accept Race!';
        raceBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          beginBirdRace(npcEntry);
        });
        dom.dialogueActions.appendChild(raceBtn);
      } else if (!alreadyDone && !isQuestActive) {
        const acceptBtn = document.createElement('button');
        acceptBtn.type = 'button';
        acceptBtn.className = 'btn-primary';
        acceptBtn.textContent = 'Accept Side Quest!';
        acceptBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          saveData.activeQuests[d.id] = 0;
          if (d.questType === 'collectCoins') {
            sideQuests.replenishCoinsForQuest(d.questGoal + 6);
          }
          persistSave();
          sound.playShopEquip();
          showBannerToast('SIDE QUEST ACCEPTED', `${d.questTitle} · Reward: ${d.rewardCoins} Coins`);
          closeDialogue();
        });
        dom.dialogueActions.appendChild(acceptBtn);
      }

      if (overrideMode !== 'lore') {
        const loreBtn = document.createElement('button');
        loreBtn.type = 'button';
        loreBtn.className = 'btn-ghost';
        loreBtn.textContent = 'Chat About Story';
        loreBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openNpcDialogue(npcEntry, 'lore');
        });
        dom.dialogueActions.appendChild(loreBtn);
      }

      const leaveBtn = document.createElement('button');
      leaveBtn.type = 'button';
      leaveBtn.className = 'btn-ghost';
      leaveBtn.textContent = 'Back to Sky';
      leaveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeDialogue();
      });
      dom.dialogueActions.appendChild(leaveBtn);

      dom.dialogueScreen.classList.remove('hidden');
    }

    function closeDialogue() {
      state.activeDialogueNpc = null;
      resumeFromPause();
    }

    function beginBirdRace(npcEntry) {
      const startPlacement = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 };
      const race = sideQuests.startRace(npcEntry, world, startPlacement);

      state.pos.copy(startPlacement.pos);
      state.yaw = startPlacement.yaw;
      state.pitch = startPlacement.pitch;
      state.roll = 0;
      state.yawVel = 0;
      state.pitchVel = 0;
      state.smoothYawIn = 0;
      state.smoothPitchIn = 0;
      state.velDir.copy(getForwardVector(state.yaw, state.pitch));
      state.speed = getCurrentTier().cruiseSpeed * state.speedMultiplier;
      state.boostEnergy = 100;

      // Snap camera cleanly behind Tristan facing Gate 1!
      const fwd = getForwardVector(state.yaw, state.pitch);
      const sc = Math.pow(state.scale, 0.85);
      camState.pos.copy(state.pos).addScaledVector(fwd, -16 * sc).add(new THREE.Vector3(0, 4 * sc, 0));
      camState.lookAt.copy(state.pos).addScaledVector(fwd, 32 * sc);

      state.activeDialogueNpc = null;
      hideAllOverlays();
      state.mode = 'playing';
      dom.hud.classList.add('visible');

      dom.raceTitle.textContent = `${race.def.raceTitle} vs ${race.def.name}`;
      dom.raceGates.textContent = `GATE 1 / ${race.gates.length}`;
      dom.raceTimer.textContent = `0.0s`;
      dom.racePos.textContent = 'READY';
      dom.racePos.classList.remove('second');
      dom.raceHud.classList.remove('hidden');

      dom.raceCountdown.textContent = '3';
      dom.raceCountdown.classList.remove('hidden');
      clock.getDelta();
    }

    /* ------------------------------------------------------------------------
       7D. LIVE 3D CINEMATIC STORY CUTSCENES (AFTER EVERY LEVEL + GRAND FINALE!)
       ------------------------------------------------------------------------ */
    function openStoryCutscene(realmIdx, replayMode = false) {
      const chapter = CHAPTER_CUTSCENES[clamp(realmIdx, 0, CHAPTER_CUTSCENES.length - 1)];
      state.mode = 'cutscene';
      state.levelCompleted = true;
      sideQuests.cancelRace();
      dom.raceHud.classList.add('hidden');
      dom.raceCountdown.classList.add('hidden');
      keys.clear();
      state.boostHeld = false;
      state.boostButtonHeld = false;
      state.boostRightClickHeld = false;
      mouse.active = false;
      dom.aimCursor.style.opacity = '0';
      dom.speedVignette.style.opacity = '0';

      hideAllOverlays();
      dom.hud.classList.remove('visible');

      const firstClear = !replayMode && !saveData.completedRealms.includes(realmIdx);
      if (firstClear) {
        saveData.completedRealms.push(realmIdx);
        if (realmIdx + 1 < LEVELS.length) {
          state.unlockedStage = Math.max(state.unlockedStage, realmIdx + 1);
        }
        addCoins(chapter.coinBonus, state.pos, false);
        persistSave();
      }

      sound.playLevelComplete();

      dom.cutsceneChapter.textContent = chapter.chapterLabel;
      dom.cutsceneShardPill.textContent = firstClear
        ? `✦ ${chapter.shardName} · +${chapter.coinBonus} Exact Coins`
        : `✦ ${chapter.shardName}`;

      state.cutscene = {
        chapter,
        beatIndex: 0,
        charIndex: 0,
        fullText: chapter.beats[0].text,
        replayMode,
        elapsed: 0
      };

      renderCutsceneBeat();
      dom.cutsceneScreen.classList.remove('hidden');
    }

    function renderCutsceneBeat() {
      const cs = state.cutscene;
      if (!cs) return;
      const beat = cs.chapter.beats[cs.beatIndex];
      const speaker = STORY_CHARACTERS[beat.speaker] || STORY_CHARACTERS.tristan;
      const isLastBeat = cs.beatIndex >= cs.chapter.beats.length - 1;

      cs.fullText = beat.text;
      cs.charIndex = 0;

      dom.cutscenePortrait.innerHTML = getCharacterPortraitSVG(speaker.id);
      dom.cutsceneSpeakerName.textContent = speaker.name;
      dom.cutsceneSpeakerTitle.textContent = speaker.title;
      dom.cutsceneText.textContent = '';

      sound.playCutsceneBeat();

      // Sparkle burst in the live 3D sky on each dramatic beat!
      const accentCol = new THREE.Color(speaker.accent || '#ffe08a');
      effects.spawnShockRing(state.pos, state.scale * 1.8, state.scale * 22, 0.95, accentCol, 0.85);
      effects.emitDroplets(state.pos, 26, accentCol, 10, 34, 1.1);

      // Progress dots
      dom.cutsceneDots.innerHTML = cs.chapter.beats
        .map((_, i) => `<span class="cutscene-dot ${i === cs.beatIndex ? 'active' : ''}"></span>`)
        .join('');

      // Action buttons
      dom.cutsceneActions.innerHTML = '';
      if (!isLastBeat) {
        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'btn-primary';
        nextBtn.textContent = 'Next →';
        nextBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          advanceCutsceneBeat();
        });
        dom.cutsceneActions.appendChild(nextBtn);
      } else if (cs.replayMode) {
        const doneBtn = document.createElement('button');
        doneBtn.type = 'button';
        doneBtn.className = 'btn-primary';
        doneBtn.textContent = 'Back to Journal';
        doneBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.cutscene = null;
          openJournal('playing');
        });
        dom.cutsceneActions.appendChild(doneBtn);
      } else if (cs.chapter.isFinale) {
        const endBtn = document.createElement('button');
        endBtn.type = 'button';
        endBtn.className = 'btn-primary';
        endBtn.textContent = 'Crown of the Sun-Wind ✦';
        endBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.cutscene = null;
          openStoryEndingFinale();
        });
        dom.cutsceneActions.appendChild(endBtn);
      } else {
        const shopBtn = document.createElement('button');
        shopBtn.type = 'button';
        shopBtn.className = 'btn-ghost';
        shopBtn.textContent = 'Visit Sky Shop';
        shopBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openShop('cutscene');
        });

        const stayBtn = document.createElement('button');
        stayBtn.type = 'button';
        stayBtn.className = 'btn-ghost';
        stayBtn.textContent = 'Stay in Realm';
        stayBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.cutscene = null;
          resumeFromPause();
        });

        const nextIdx = cs.chapter.realmIndex + 1;
        const nextLvl = LEVELS[nextIdx];
        const nextRealmBtn = document.createElement('button');
        nextRealmBtn.type = 'button';
        nextRealmBtn.className = 'btn-primary';
        nextRealmBtn.textContent = `${nextLvl.numeral} · ${nextLvl.name} →`;
        nextRealmBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.cutscene = null;
          startAscensionSequence(nextIdx);
        });

        dom.cutsceneActions.append(shopBtn, stayBtn, nextRealmBtn);
      }
    }

    function advanceCutsceneBeat() {
      const cs = state.cutscene;
      if (!cs) return;
      if (cs.charIndex < cs.fullText.length) {
        cs.charIndex = cs.fullText.length;
        dom.cutsceneText.textContent = cs.fullText;
        return;
      }
      if (cs.beatIndex < cs.chapter.beats.length - 1) {
        cs.beatIndex++;
        renderCutsceneBeat();
      }
    }

    function startAscensionSequence(nextIdx) {
      const curCfg = LEVELS[state.levelIndex];
      const nextCfg = LEVELS[nextIdx];
      hideAllOverlays();
      dom.hud.classList.remove('visible');
      dom.aimCursor.style.opacity = '0';
      dom.flightReticle.style.opacity = '0';
      dom.speedVignette.style.opacity = '0';
      dom.wayfinder.style.opacity = '0';

      state.mode = 'ascending';
      state.flapTimer = 0.88;
      state.ascension = {
        elapsed: 0,
        duration: 2.35,
        nextIdx,
        transformed: false,
        finishing: false
      };

      sound.playAscensionShift(curCfg.audio, nextCfg.audio);
    }

    const FANFARE_COLORS = [
      new THREE.Color(0xffe285),
      new THREE.Color(0x9ff6ff),
      new THREE.Color(0xffb0e6),
      new THREE.Color(0xffffff),
      new THREE.Color(0xffc864)
    ];

    function spawnFanfareFirework(center, isGrand = false) {
      const colA = FANFARE_COLORS[Math.floor(Math.random() * FANFARE_COLORS.length)];
      const colB = FANFARE_COLORS[Math.floor(Math.random() * FANFARE_COLORS.length)];
      const sc = state.scale;
      effects.spawnShockRing(center, sc * 2.2, sc * (isGrand ? 36 : 24), isGrand ? 1.25 : 0.88, colA, 0.96);
      effects.emitDroplets(center, isGrand ? 72 : 40, colA, 16, isGrand ? 60 : 44, 1.35 * Math.sqrt(sc));
      effects.emitCrystalShards(center, isGrand ? 22 : 10, colB, sc * 3.0);
    }

    function populateFinalePetals() {
      if (!dom.finalePetals) return;
      dom.finalePetals.innerHTML = '';
      const palette = ['#ffe494', '#fff8dc', '#a8f6ff', '#ffd0ec', '#ffcb6b'];
      for (let i = 0; i < 34; i++) {
        const el = document.createElement('span');
        el.className = 'light-petal';
        const size = 6 + (i % 5) * 2.5;
        el.style.width = `${size}px`;
        el.style.height = `${size * 1.35}px`;
        el.style.left = `${(i / 34) * 98 + Math.sin(i * 4.1) * 2}%`;
        el.style.background = palette[i % palette.length];
        el.style.setProperty('--dur', `${5.2 + (i % 6) * 1.15}s`);
        el.style.setProperty('--delay', `${-(i * 0.37).toFixed(2)}s`);
        el.style.setProperty('--drift', `${(i % 2 === 0 ? 1 : -1) * (24 + (i % 5) * 14)}px`);
        dom.finalePetals.appendChild(el);
      }
    }

    function openStoryEndingFinale() {
      state.mode = 'finale';
      state.finaleFanfareTimer = 14.0;
      state.fanfareWaveTimer = 0.5;
      state.fanfareFlapTimer = 0.2;
      saveData.storyFinished = true;

      // Gift & equip the legendary Crown of the Sun-Wind for completing Tristan's story!
      if (!saveData.ownedHats.includes('sunwind-crown')) {
        saveData.ownedHats.push('sunwind-crown');
      }
      saveData.equipped.hat = 'sunwind-crown';
      persistSave();
      applyEquippedLoadout();

      hideAllOverlays();
      dom.hud.classList.remove('visible');
      if (dom.enlightenmentGlow) dom.enlightenmentGlow.classList.add('active');

      sound.playEnlightenmentFanfare();
      spawnFanfareFirework(state.pos, true);
      state.flapTimer = 1.0;

      const totalWardrobe =
        saveData.ownedSkins.length +
        saveData.ownedHats.filter((x) => x !== 'none').length +
        saveData.ownedOutfits.filter((x) => x !== 'none').length +
        saveData.ownedEyewear.filter((x) => x !== 'none').length;

      dom.finaleShards.textContent = `${saveData.completedRealms.length} / 7`;
      dom.finaleCoins.textContent = `${state.coins}`;
      dom.finaleRaces.textContent = `${saveData.racesWon.length} / 7`;
      dom.finaleWardrobe.textContent = `${totalWardrobe}`;

      populateFinalePetals();
      dom.finaleScreen.classList.remove('hidden');
    }

    /* ========================================================================
       8. SETTINGS SYNC & BUTTON HANDLERS
       ======================================================================== */
    function getSpeedDescriptor(mult) {
      if (mult <= 0.65) return 'Calm Drift';
      if (mult <= 0.88) return 'Gentle';
      if (mult <= 1.12) return 'Standard';
      if (mult <= 1.45) return 'Swift';
      return 'Gale Rush';
    }

    function syncSpeedUI() {
      const m = state.speedMultiplier;
      const label = `${m.toFixed(2)}× · ${getSpeedDescriptor(m)}`;
      const valStr = m.toFixed(2);
      const pctStr = `${clamp(((m - 0.5) / 1.5) * 100, 0, 100).toFixed(1)}%`;
      dom.briefingSpeedSlider.value = valStr;
      dom.pauseSpeedSlider.value = valStr;
      dom.briefingSpeedSlider.style.setProperty('--slider-pct', pctStr);
      dom.pauseSpeedSlider.style.setProperty('--slider-pct', pctStr);
      dom.briefingSpeedLabel.textContent = label;
      dom.pauseSpeedLabel.textContent = label;
    }

    function setSpeedMultiplier(nextVal, showToast = false) {
      state.speedMultiplier = Math.round(clamp(nextVal, 0.5, 2.0) * 20) / 20;
      persistSave();
      syncSpeedUI();
      if (showToast) {
        showBannerToast('FLIGHT SPEED', `${state.speedMultiplier.toFixed(2)}× · ${getSpeedDescriptor(state.speedMultiplier)}`);
        state.bannerTimer = 1.4;
      }
    }

    function syncInvertToggleUI() {
      const on = state.invertKeyboardY;
      const hint = on ? 'Inverted (W / ↑ dives)' : 'Standard (W / ↑ climbs)';
      [
        [dom.briefingInvertBtn, dom.briefingInvertHint],
        [dom.pauseInvertBtn, dom.pauseInvertHint]
      ].forEach(([btn, hintEl]) => {
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        const st = btn.querySelector('.toggle-state');
        if (st) st.textContent = on ? 'On' : 'Off';
        if (hintEl) hintEl.textContent = hint;
      });
    }

    function syncMouseToggleUI() {
      const on = state.mouseSteerEnabled;
      const hint = on ? 'Enabled' : 'Keyboard Only';
      [
        [dom.briefingMouseBtn, dom.briefingMouseHint],
        [dom.pauseMouseBtn, dom.pauseMouseHint]
      ].forEach(([btn, hintEl]) => {
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        const st = btn.querySelector('.toggle-state');
        if (st) st.textContent = on ? 'On' : 'Off';
        if (hintEl) hintEl.textContent = hint;
      });
      if (!on) {
        mouse.active = false;
        dom.aimCursor.style.opacity = '0';
      }
    }

    dom.briefingSpeedSlider.addEventListener('input', (e) => { e.stopPropagation(); setSpeedMultiplier(parseFloat(e.target.value), false); });
    dom.pauseSpeedSlider.addEventListener('input', (e) => { e.stopPropagation(); setSpeedMultiplier(parseFloat(e.target.value), false); });
    dom.briefingInvertBtn.addEventListener('click', (e) => { e.stopPropagation(); state.invertKeyboardY = !state.invertKeyboardY; saveData.invertUserSet = true; persistSave(); syncInvertToggleUI(); });
    dom.pauseInvertBtn.addEventListener('click', (e) => { e.stopPropagation(); state.invertKeyboardY = !state.invertKeyboardY; saveData.invertUserSet = true; persistSave(); syncInvertToggleUI(); });
    dom.briefingMouseBtn.addEventListener('click', (e) => { e.stopPropagation(); state.mouseSteerEnabled = !state.mouseSteerEnabled; persistSave(); syncMouseToggleUI(); });
    dom.pauseMouseBtn.addEventListener('click', (e) => { e.stopPropagation(); state.mouseSteerEnabled = !state.mouseSteerEnabled; persistSave(); syncMouseToggleUI(); });

    function isFullscreen() {
      return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    }

    function enterFullscreen() {
      if (isFullscreen()) return;
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (typeof req === 'function') {
        try {
          const p = req.call(el);
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch {}
      }
    }

    function exitFullscreen() {
      if (!isFullscreen()) return;
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (typeof ex === 'function') {
        try {
          const p = ex.call(document);
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch {}
      }
    }

    function ensureDefaultFullscreen() {
      if (state.wantsFullscreen && !isFullscreen()) enterFullscreen();
    }

    function syncFullscreenUI() {
      const fs = isFullscreen();
      if (dom.fullscreenBtn) {
        dom.fullscreenBtn.classList.toggle('is-fs', fs);
        dom.fullscreenBtn.setAttribute('aria-label', fs ? 'Exit Fullscreen' : 'Enter Fullscreen');
      }
      if (dom.pauseFullscreenBtn) {
        dom.pauseFullscreenBtn.textContent = fs ? 'Exit Fullscreen' : 'Fullscreen';
      }
    }

    function toggleFullscreen() {
      if (isFullscreen()) {
        state.wantsFullscreen = false;
        exitFullscreen();
      } else {
        state.wantsFullscreen = true;
        enterFullscreen();
      }
      syncFullscreenUI();
    }

    // Wire UI buttons
    dom.welcomeReadyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      ensureDefaultFullscreen();
      sound.init();
      sound.playArchChime();
      openBriefing('title');
    });
    dom.welcomeLaterBtn.addEventListener('click', (e) => { e.stopPropagation(); returnToTitle(); });

    dom.titlePlayBtn.addEventListener('click', (e) => { e.stopPropagation(); ensureDefaultFullscreen(); sound.init(); if (!state.seenBriefing) openBriefing('title'); else beginPlaying(); });
    dom.titleShopBtn.addEventListener('click', (e) => { e.stopPropagation(); ensureDefaultFullscreen(); openShop('title'); });
    dom.titleRulesBtn.addEventListener('click', (e) => { e.stopPropagation(); ensureDefaultFullscreen(); openBriefing('title'); });
    dom.titleJournalBtn.addEventListener('click', (e) => { e.stopPropagation(); ensureDefaultFullscreen(); openJournal('title'); });

    dom.briefingStartBtn.addEventListener('click', (e) => { e.stopPropagation(); ensureDefaultFullscreen(); if (state.returnMode === 'paused') resumeFromPause(); else beginPlaying(); });
    dom.briefingBackBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.returnMode === 'paused') {
        state.mode = 'paused';
        dom.briefingScreen.classList.add('hidden');
        dom.pauseScreen.classList.remove('hidden');
      } else {
        returnToTitle();
      }
    });

    dom.hudShopBtn.addEventListener('click', (e) => { e.stopPropagation(); if (state.mode === 'playing') openShop('playing'); });
    dom.hudJournalBtn.addEventListener('click', (e) => { e.stopPropagation(); if (state.mode === 'playing') openJournal('playing'); });
    dom.fullscreenBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleFullscreen(); });
    dom.pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); pauseGame(); });
    dom.raceCancelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sideQuests.cancelRace();
      dom.raceHud.classList.add('hidden');
      dom.raceCountdown.classList.add('hidden');
    });

    dom.interactPrompt.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerNearbyInteraction();
    });

    // Dedicated On-Screen BOOST Button (supports BOTH hold AND quick tap-click!)
    const startButtonBoost = (e) => {
      e.stopPropagation();
      if (state.mode !== 'playing') return;
      state.boostButtonHeld = true;
      state.boostTapTimer = 1.5; // Clicking/tapping fires a crisp 1.5s boost burst!
    };
    const endButtonBoost = (e) => {
      e.stopPropagation();
      state.boostButtonHeld = false;
    };
    dom.boostBtn.addEventListener('mousedown', startButtonBoost);
    dom.boostBtn.addEventListener('touchstart', startButtonBoost, { passive: true });
    window.addEventListener('mouseup', () => { state.boostButtonHeld = false; });
    window.addEventListener('touchend', () => { state.boostButtonHeld = false; });
    dom.boostBtn.addEventListener('mouseleave', () => { state.boostButtonHeld = false; });

    dom.pauseResumeBtn.addEventListener('click', (e) => { e.stopPropagation(); ensureDefaultFullscreen(); resumeFromPause(); });
    dom.pauseShopBtn.addEventListener('click', (e) => { e.stopPropagation(); openShop('paused'); });
    dom.pauseJournalBtn.addEventListener('click', (e) => { e.stopPropagation(); openJournal('paused'); });
    dom.pauseInspectBtn.addEventListener('click', (e) => { e.stopPropagation(); openInspectMode(); });
    dom.pauseRulesBtn.addEventListener('click', (e) => { e.stopPropagation(); openBriefing('paused'); });
    dom.pauseRestartBtn.addEventListener('click', (e) => { e.stopPropagation(); loadLevel(state.levelIndex, { keepGrowth: true, flash: true, showBanner: true }); resumeFromPause(); });
    dom.pauseFullscreenBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleFullscreen(); });
    dom.pauseMuteBtn.addEventListener('click', (e) => { e.stopPropagation(); sound.init(); dom.pauseMuteBtn.textContent = sound.toggleMute() ? 'Unmute' : 'Mute'; });
    dom.pauseTitleBtn.addEventListener('click', (e) => { e.stopPropagation(); returnToTitle(); });

    dom.inspectDoneBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.mode = 'paused';
      dom.inspectBar.classList.add('hidden');
      dom.pauseScreen.classList.remove('hidden');
    });

    // Shop tabs & actions
    document.querySelectorAll('.shop-tab').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.shopTab = btn.dataset.tab;
        state.shopSelected = null;
        renderShop();
      });
    });
    dom.shopBuyBtn.addEventListener('click', (e) => { e.stopPropagation(); handleShopBuyOrEquip(); });
    dom.shopCloseBtn.addEventListener('click', (e) => { e.stopPropagation(); closeShop(); });

    // Journal tabs & actions
    document.querySelectorAll('.journal-tab').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.journalTab = btn.dataset.jtab;
        renderJournal();
      });
    });
    dom.journalCloseBtn.addEventListener('click', (e) => { e.stopPropagation(); closeJournal(); });
    dom.journalResetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      saveData = createDefaultSave();
      state.coins = 0;
      state.unlockedStage = 0;
      persistSave();
      applyEquippedLoadout();
      updateHUD(false);
      renderJournal();
    });

    // Cutscene Skip
    dom.cutsceneSkipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!state.cutscene) return;
      state.cutscene.beatIndex = state.cutscene.chapter.beats.length - 1;
      renderCutsceneBeat();
      state.cutscene.charIndex = state.cutscene.fullText.length;
      dom.cutsceneText.textContent = state.cutscene.fullText;
    });

    // Finale Ending Buttons
    dom.finaleFreeflyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.finaleFanfareTimer = 0;
      if (dom.enlightenmentGlow) dom.enlightenmentGlow.classList.remove('active');
      resumeFromPause();
    });
    dom.finaleShopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openShop('finale');
    });
    dom.finaleNewBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.finaleFanfareTimer = 0;
      if (dom.enlightenmentGlow) dom.enlightenmentGlow.classList.remove('active');
      hideAllOverlays();
      dom.hud.classList.add('visible');
      state.mode = 'playing';
      loadLevel(0, { keepGrowth: false, flash: true, showBanner: true, evoSwoop: false });
    });

    /* ========================================================================
       9. INPUT HANDLING (SMOOTH KEYBOARD, MOUSE, BOOST, TALK, SHOP & GAMEPAD)
       ======================================================================== */
    const keys = new Set();
    const mouse = { nx: 0, ny: 0, lastX: 0, lastY: 0, active: false, blend: 0 };

    function triggerNearbyInteraction() {
      if (state.mode !== 'playing' || !state.nearInteractable) return;
      if (state.nearInteractable.type === 'shop') {
        openShop('playing');
      } else if (state.nearInteractable.type === 'npc') {
        openNpcDialogue(state.nearInteractable.npc);
      }
    }

    function triggerBarrelRoll(dir) {
      if (state.barrelCooldown > 0 || state.barrelTimer > 0) return;
      state.barrelDir = dir;
      state.barrelTimer = 1.0;
      state.barrelCooldown = 0.72;
      state.speed = Math.min(state.speed + 14 * state.speedMultiplier, getCurrentTier().maxSpeed * 1.24 * state.speedMultiplier);
      state.boostFov = Math.max(state.boostFov, 6.0);
      sound.playBarrelRoll();
      effects.emitDroplets(state.pos, 18, bird.getTrailColor(), 8, 26, 0.85 * Math.sqrt(state.scale));

      // Advance Barrel Roll side quests!
      advanceSideQuests('barrelRoll', 1);

      const sweepR = 13.5 * state.scale;
      for (let i = 0; i < bubbles.bubbles.length; i++) {
        const b = bubbles.bubbles[i];
        if (!b.alive) continue;
        if (b.group.position.distanceTo(state.pos) < sweepR + b.radius && b.isTarget) {
          popBubble(b, true);
        }
      }
    }

    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      const wasHeld = keys.has(e.code);
      keys.add(e.code);

      if (e.code === 'KeyM') {
        sound.init();
        dom.pauseMuteBtn.textContent = sound.toggleMute() ? 'Unmute' : 'Mute';
      }
      if (e.code === 'KeyF' && !e.repeat) {
        toggleFullscreen();
      }
      if (e.code === 'BracketLeft' || e.code === 'Minus') {
        setSpeedMultiplier(state.speedMultiplier - 0.1, state.mode === 'playing');
      } else if (e.code === 'BracketRight' || e.code === 'Equal') {
        setSpeedMultiplier(state.speedMultiplier + 0.1, state.mode === 'playing');
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (state.mode === 'playing') { pauseGame(); return; }
        if (state.mode === 'paused') { resumeFromPause(); return; }
        if (state.mode === 'shop') { closeShop(); return; }
        if (state.mode === 'journal') { closeJournal(); return; }
        if (state.mode === 'dialogue') { closeDialogue(); return; }
        if (state.mode === 'inspect') {
          state.mode = 'paused';
          dom.inspectBar.classList.add('hidden');
          dom.pauseScreen.classList.remove('hidden');
          return;
        }
        if (state.mode === 'briefing' && state.returnMode === 'paused') {
          state.mode = 'paused';
          dom.briefingScreen.classList.add('hidden');
          dom.pauseScreen.classList.remove('hidden');
          return;
        }
      }

      if (state.mode === 'playing') {
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          mouse.active = false;
          mouse.blend = 0;
          dom.aimCursor.style.opacity = '0';
        }
        if (e.code === 'Space' && !e.repeat) triggerWingFlap();
        if (!wasHeld) {
          if (e.code === 'KeyQ') triggerBarrelRoll(1);
          else if (e.code === 'KeyE') triggerBarrelRoll(-1);
          else if (e.code === 'KeyT') triggerNearbyInteraction();
          else if (e.code === 'KeyB') openShop('playing');
          else if (e.code === 'KeyJ') openJournal('playing');
        }
      } else if (state.mode === 'cutscene' && (e.code === 'Space' || e.code === 'Enter')) {
        advanceCutsceneBeat();
      } else if (state.mode === 'welcome' && (e.code === 'Space' || e.code === 'Enter')) {
        ensureDefaultFullscreen();
        sound.init();
        openBriefing('title');
      } else if (state.mode === 'briefing' && (e.code === 'Space' || e.code === 'Enter')) {
        ensureDefaultFullscreen();
        if (state.returnMode === 'paused') resumeFromPause();
        else beginPlaying();
      }
    });

    window.addEventListener('keyup', (e) => keys.delete(e.code));

    window.addEventListener('mousemove', (e) => {
      if (orbitCam.dragging && (state.mode === 'inspect' || state.mode === 'shop')) {
        const dx = e.clientX - orbitCam.lastX;
        const dy = e.clientY - orbitCam.lastY;
        orbitCam.lastX = e.clientX;
        orbitCam.lastY = e.clientY;
        orbitCam.yaw -= dx * 0.0085;
        orbitCam.pitch = clamp(orbitCam.pitch + dy * 0.007, -1.05, 1.15);
        return;
      }

      const moveDist = Math.hypot(e.clientX - mouse.lastX, e.clientY - mouse.lastY);
      mouse.nx = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.ny = (e.clientY / window.innerHeight) * 2 - 1;

      if (state.mode === 'playing' && state.mouseSteerEnabled) {
        if (mouse.active || moveDist > 16) {
          mouse.active = true;
          mouse.lastX = e.clientX;
          mouse.lastY = e.clientY;
          const inNeutral = Math.hypot(mouse.nx, mouse.ny) <= 0.14;
          dom.aimCursor.classList.toggle('neutral', inNeutral);
          dom.aimCursor.style.opacity = inNeutral ? '0.4' : '0.74';
          dom.aimCursor.style.transform = `translate(${e.clientX - window.innerWidth * 0.5}px, ${e.clientY - window.innerHeight * 0.5}px)`;
        }
      } else {
        mouse.lastX = e.clientX;
        mouse.lastY = e.clientY;
      }
    });

    window.addEventListener('mousedown', (e) => {
      if ((state.mode === 'inspect' || state.mode === 'shop') && e.button === 0) {
        if (e.target === renderer.domElement || e.target === dom.shopScreen) {
          orbitCam.dragging = true;
          orbitCam.lastX = e.clientX;
          orbitCam.lastY = e.clientY;
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      orbitCam.dragging = false;
      if (e.button === 2) state.boostRightClickHeld = false;
    });

    window.addEventListener('wheel', (e) => {
      if (state.mode === 'inspect' || state.mode === 'shop') {
        orbitCam.dist = clamp(orbitCam.dist + e.deltaY * 0.012, 5.5 * state.scale, 26 * state.scale);
      }
    }, { passive: true });

    window.addEventListener('mouseleave', () => {
      orbitCam.dragging = false;
      state.boostRightClickHeld = false;
      mouse.active = false;
      mouse.blend = 0;
      dom.aimCursor.style.opacity = '0';
    });

    renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
    renderer.domElement.addEventListener('mousedown', (e) => {
      ensureDefaultFullscreen();
      if (state.mode === 'playing') {
        if (e.button === 0) triggerWingFlap();
        else if (e.button === 2) state.boostRightClickHeld = true;
      }
    });

    // Gamepad polling
    const gpPrev = { flap: false, pause: false, lb: false, rb: false, talk: false, shop: false };
    function pollGamepad() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const gp = pads && pads[0];
      if (!gp) return null;

      const dead = (v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86);
      const lx = dead(gp.axes[0] || 0);
      const ly = dead(gp.axes[1] || 0);
      const flapBtn = Boolean(gp.buttons[0] && gp.buttons[0].pressed);
      const boostBtn = Boolean((gp.buttons[1] && gp.buttons[1].pressed) || (gp.buttons[7] && gp.buttons[7].value > 0.25));
      const talkBtn = Boolean(gp.buttons[2] && gp.buttons[2].pressed);
      const shopBtn = Boolean(gp.buttons[3] && gp.buttons[3].pressed);
      const lbBtn = Boolean(gp.buttons[4] && gp.buttons[4].pressed);
      const rbBtn = Boolean(gp.buttons[5] && gp.buttons[5].pressed);
      const diveBtn = Boolean(gp.buttons[6] && gp.buttons[6].value > 0.25);
      const pauseBtn = Boolean(gp.buttons[9] && gp.buttons[9].pressed);

      if (pauseBtn && !gpPrev.pause) {
        if (state.mode === 'playing') pauseGame();
        else if (state.mode === 'paused') resumeFromPause();
      }
      if (state.mode === 'playing') {
        if (flapBtn && !gpPrev.flap) triggerWingFlap();
        if (lbBtn && !gpPrev.lb) triggerBarrelRoll(1);
        if (rbBtn && !gpPrev.rb) triggerBarrelRoll(-1);
        if (talkBtn && !gpPrev.talk) triggerNearbyInteraction();
        if (shopBtn && !gpPrev.shop) openShop('playing');
      }

      gpPrev.flap = flapBtn;
      gpPrev.pause = pauseBtn;
      gpPrev.lb = lbBtn;
      gpPrev.rb = rbBtn;
      gpPrev.talk = talkBtn;
      gpPrev.shop = shopBtn;

      return { yaw: -lx, pitch: (state.invertKeyboardY ? 1 : -1) * ly, dive: diveBtn, boost: boostBtn };
    }

    /* ========================================================================
       10. GROWTH, HUD, ORB POPPING & BOOST FEEDBACK
       ======================================================================== */
    function getCurrentTier() {
      return TIERS[state.tierIndex];
    }

    function computeScaleForGrowth(g) {
      let idx = 0;
      for (let i = TIERS.length - 1; i >= 0; i--) {
        if (g >= TIERS[i].minGrowth) { idx = i; break; }
      }
      const tier = TIERS[idx];
      const frac = clamp((g - tier.minGrowth) / (tier.maxGrowth - tier.minGrowth), 0, 1);
      return { tierIdx: idx, frac, scale: lerp(tier.minScale, tier.maxScale, frac) };
    }

    let orbBumpTimeout = null;

    function updateHUD(bumpOrb = false) {
      if (bumpOrb && dom.targetSpherePic) {
        dom.targetSpherePic.classList.add('pulse');
        clearTimeout(orbBumpTimeout);
        orbBumpTimeout = setTimeout(() => dom.targetSpherePic.classList.remove('pulse'), 180);
      }

      const cfg = LEVELS[state.levelIndex];
      const obj = cfg.objective;
      const cleared = Math.min(state.levelPops, obj.count);

      dom.hudCoins.textContent = `${state.coins}`;
      dom.hudRealmPill.textContent = `${cfg.numeral} · ${cfg.name}`;

      dom.tierLabel.textContent = obj.targetLabel;
      dom.tierNext.textContent = state.levelCompleted ? 'Shard Restored!' : `${cleared} / ${obj.count} Cleared`;
      const pct = clamp((cleared / Math.max(1, obj.count)) * 100, 0, 100);
      dom.growthFill.style.width = `${pct.toFixed(1)}%`;
      dom.growthFill.classList.toggle('titan-glow', cleared >= obj.count);

      // Sync Active Side Quest Tracker Pill for this realm
      const defs = REALM_NPCS[state.levelIndex] || [];
      const activeQuestDef = defs.find((d) => d.role === 'quest' && saveData.activeQuests[d.id] !== undefined && !saveData.questsCompleted.includes(d.id));
      if (activeQuestDef) {
        const p = saveData.activeQuests[activeQuestDef.id] || 0;
        dom.hudQuestText.textContent = `${activeQuestDef.questTitle}: ${p} / ${activeQuestDef.questGoal} (+${activeQuestDef.rewardCoins} Coins)`;
        dom.hudQuestPill.classList.remove('hidden');
      } else {
        dom.hudQuestPill.classList.add('hidden');
      }
    }

    function showBannerToast(title, subtitle) {
      dom.tierBannerTitle.textContent = title;
      dom.tierBannerSub.textContent = subtitle;
      dom.tierBanner.classList.add('show');
      state.bannerTimer = 3.0;
    }

    function checkLevelObjective() {
      if (state.levelCompleted || state.mode !== 'playing') return;
      const obj = LEVELS[state.levelIndex].objective;
      if (state.levelPops >= obj.count) {
        effects.spawnShockRing(state.pos, state.scale * 3, state.scale * 28, 1.0, new THREE.Color(LEVELS[state.levelIndex].accentHex), 0.95);
        effects.emitDroplets(state.pos, 52, new THREE.Color(LEVELS[state.levelIndex].accentHex), 18, 56, 1.4);
        openStoryCutscene(state.levelIndex, false);
      }
    }

    function addOrbProgress(coinReward, growthAmount) {
      state.combo = Math.min(state.combo + 1, 99);
      state.comboTimer = state.comboWindow;
      state.levelPops++;
      state.growth += growthAmount;
      state.boostEnergy = Math.min(100, state.boostEnergy + 14);

      addCoins(coinReward, null, false);

      const info = computeScaleForGrowth(state.growth);
      state.targetScale = info.scale;
      if (info.tierIdx > state.tierIndex) {
        state.tierIndex = info.tierIdx;
        bubbles.setPlayerTier(state.tierIndex);
        const newTier = TIERS[state.tierIndex];
        sound.playTierUpChime(state.tierIndex);
        showBannerToast(newTier.name.toUpperCase(), newTier.subtitle);
        effects.spawnShockRing(state.pos, state.scale * 3, state.scale * 24, 0.95, newTier.glowColor, 0.95);
        state.boostFov = Math.max(state.boostFov, 9);
      }

      updateHUD(true);
      checkLevelObjective();
    }

    function triggerWindGust(origin, radius, strength = 1.0) {
      if (radius <= 0) return;
      const gustColor = bird.getTrailColor();
      effects.emitDroplets(origin, 16, gustColor, 14, 34, 0.9 * Math.sqrt(state.scale));
      for (let i = 0; i < bubbles.bubbles.length; i++) {
        const b = bubbles.bubbles[i];
        if (!b.alive) continue;
        const dist = b.group.position.distanceTo(origin);
        if (dist < radius + b.radius) {
          if (b.isTarget) {
            if (dist < radius * 0.65 + b.radius) popBubble(b, true);
            else {
              const toBird = origin.clone().sub(b.group.position).normalize();
              b.vel.addScaledVector(toBird, 16 * strength);
            }
          } else {
            popBubble(b, true);
          }
        }
      }
    }

    function findNearestTargetBubble(origin, maxRange, exclude) {
      let best = null;
      let bestD2 = maxRange * maxRange;
      for (let i = 0; i < bubbles.bubbles.length; i++) {
        const b = bubbles.bubbles[i];
        if (!b.alive || b === exclude || !b.isTarget) continue;
        const d2 = b.group.position.distanceToSquared(origin);
        if (d2 < bestD2 && d2 > 9) { bestD2 = d2; best = b; }
      }
      return best;
    }

    function popBubble(b) {
      if (!b.alive) return;
      b.alive = false;
      const pos = b.group.position.clone();
      scene.remove(b.group);

      const birdVel = getForwardVector(state.yaw, state.pitch).multiplyScalar(state.speed);

      if (!b.isTarget) {
        sound.playAmbientBubblePop();
        effects.emitDroplets(pos, 7, b.color, 6, 15, 0.52, birdVel);
        return;
      }

      const style = b.style || 'pearl';
      const isHeavy = style === 'crystal' || style === 'ember' || style === 'starlight';
      const isMid = style === 'ringed' || style === 'orbital' || style === 'seaPearl';

      // Exact, transparent coin payouts per orb!
      if (isHeavy) {
        addOrbProgress(10, 48);
        sound.playCrystalShatter(state.combo);
        effects.emitCrystalShards(pos, 24, b.color, b.radius);
        effects.emitDroplets(pos, 44, b.color, 18, 48, 1.4, birdVel);
        effects.spawnShockRing(pos, b.radius * 0.65, b.radius * 4.4, 0.72, b.color, 0.95);
        state.shakeTrauma = Math.max(state.shakeTrauma, 0.48);
        state.boostFov = Math.max(state.boostFov, 8.5);
      } else if (isMid) {
        addOrbProgress(7, 26);
        sound.playBubblePop(state.combo, 1);
        effects.emitDroplets(pos, 28, b.color, 14, 36, 1.15, birdVel);
        effects.spawnShockRing(pos, b.radius * 0.7, b.radius * 3.6, 0.52, b.color, 0.88);
        state.shakeTrauma = Math.max(state.shakeTrauma, 0.18);
        state.boostFov = Math.max(state.boostFov, 4.0);
      } else {
        addOrbProgress(5, 16);
        sound.playBubblePop(state.combo, 0);
        effects.emitDroplets(pos, 18, b.color, 10, 26, 0.95, birdVel);
        effects.spawnShockRing(pos, b.radius * 0.7, b.radius * 3.4, 0.44, b.color, 0.84);
      }

      const mech = LEVELS[state.levelIndex].mechanics;
      if (mech && (mech.type === 'chromaticEcho' || mech.type === 'resonance')) {
        const nearest = findNearestTargetBubble(pos, 260, b);
        if (nearest) {
          effects.spawnLightArc(pos, nearest.group.position, b.color, 1.2);
          if (mech.type === 'resonance') {
            nearest.vel.addScaledVector(state.pos.clone().sub(nearest.group.position).normalize(), 18);
          }
        }
      }
    }

    function triggerWingFlap(silentGust = false) {
      if (state.flapCooldown > 0) return;
      const tier = getCurrentTier();
      const spdMult = state.speedMultiplier;

      state.flapTimer = 1.0;
      state.flapCooldown = 0.40;
      state.speed = Math.min(state.speed + tier.boostBonus * 0.68 * spdMult, (tier.maxSpeed + 14) * spdMult);
      state.pitchVel += 0.06;
      state.boostFov = Math.max(state.boostFov, 5.5);

      sound.playWingFlap(state.tierIndex);
      effects.emitDroplets(state.pos, 8 + state.tierIndex * 3, bird.getTrailColor(), 6, 18, 0.65 * Math.sqrt(state.scale));

      if (!silentGust && state.tierIndex >= 1) triggerWindGust(state.pos, tier.gustRadius, 1.0);
    }

    /* ========================================================================
       11. ULTRA-SMOOTH FLIGHT PHYSICS, BOOST, WAYFINDER, WORLD MARKERS & CAMERA
       ======================================================================== */
    const _worldUp = new THREE.Vector3(0, 1, 0);
    const _fwd = new THREE.Vector3();
    const _right = new THREE.Vector3();
    const _tmpL = new THREE.Vector3();
    const _tmpR = new THREE.Vector3();
    const _projVec = new THREE.Vector3();

    function updateFlightReticle() {
      if (state.mode !== 'playing' || state.evoShowcaseTimer > 0) {
        dom.flightReticle.style.opacity = '0';
        return;
      }
      const fwd = getForwardVector(state.yaw, state.pitch, _fwd);
      _projVec.copy(state.pos).addScaledVector(fwd, 72).project(camera);
      if (_projVec.z >= 1.0) {
        dom.flightReticle.style.opacity = '0';
        return;
      }
      const rx = (_projVec.x * 0.5 + 0.5) * window.innerWidth;
      const ry = (-_projVec.y * 0.5 + 0.5) * window.innerHeight;
      dom.flightReticle.classList.toggle('aligned', state.targetAligned);
      dom.flightReticle.style.opacity = state.targetAligned ? '0.82' : '0.35';
      dom.flightReticle.style.transform = `translate(${rx.toFixed(1)}px, ${ry.toFixed(1)}px) scale(${state.targetAligned ? 1.3 : 1})`;
    }

    function updateSunGlare() {
      const cfg = LEVELS[state.levelIndex];
      if (!cfg) { dom.sunGlare.style.opacity = '0'; return; }
      const camFwd = new THREE.Vector3();
      camera.getWorldDirection(camFwd);
      const sunDot = camFwd.dot(cfg.sunDir);
      const glare = smoothstep(0.58, 0.98, sunDot) * (cfg.skyType === 'bleak' ? 0.32 : 0.88);

      if (glare > 0.01) {
        _projVec.copy(camera.position).addScaledVector(cfg.sunDir, 1000).project(camera);
        dom.sunGlare.style.setProperty('--sun-x', `${clamp((_projVec.x * 0.5 + 0.5) * 100, -10, 110).toFixed(1)}%`);
        dom.sunGlare.style.setProperty('--sun-y', `${clamp((-_projVec.y * 0.5 + 0.5) * 100, -10, 110).toFixed(1)}%`);
        dom.sunGlare.style.opacity = glare.toFixed(3);
      } else {
        dom.sunGlare.style.opacity = '0';
      }
    }

    function updateWayfinder() {
      if (state.mode !== 'playing') {
        dom.wayfinder.style.opacity = '0';
        return;
      }

      // During a Race, always guide straight to the active Race Gate!
      const raceGatePos = sideQuests.getActiveRaceGatePos();
      let targetPos = null;

      if (raceGatePos) {
        _projVec.copy(raceGatePos).project(camera);
        if (!(_projVec.z < 1.0 && Math.abs(_projVec.x) < 0.8 && Math.abs(_projVec.y) < 0.78)) {
          targetPos = raceGatePos;
        }
      } else if (!state.levelCompleted) {
        let bestD2 = Infinity;
        let anyOnScreen = false;
        for (let i = 0; i < bubbles.bubbles.length; i++) {
          const b = bubbles.bubbles[i];
          if (!b.alive || !b.isTarget) continue;
          _projVec.copy(b.group.position).project(camera);
          if (_projVec.z < 1.0 && Math.abs(_projVec.x) < 0.84 && Math.abs(_projVec.y) < 0.8) {
            anyOnScreen = true;
            break;
          }
          const d2 = b.group.position.distanceToSquared(state.pos);
          if (d2 < bestD2) { bestD2 = d2; targetPos = b.group.position; }
        }
        if (anyOnScreen) targetPos = null;
      }

      if (!targetPos) {
        dom.wayfinder.style.opacity = '0';
        return;
      }

      _projVec.copy(targetPos).project(camera);
      const inFront = _projVec.z < 1.0;
      let nx = _projVec.x;
      let ny = -_projVec.y;
      if (!inFront) { nx = -nx; ny = -ny; }
      const len = Math.max(0.0001, Math.hypot(nx, ny));
      nx /= len;
      ny /= len;

      const pad = 44;
      const halfW = window.innerWidth * 0.5 - pad;
      const halfH = window.innerHeight * 0.5 - pad;
      const distEdge = Math.min(Math.abs(nx) > 0.001 ? halfW / Math.abs(nx) : 9999, Math.abs(ny) > 0.001 ? halfH / Math.abs(ny) : 9999);
      const px = window.innerWidth * 0.5 + nx * distEdge;
      const py = window.innerHeight * 0.5 + ny * distEdge;
      const angleDeg = (Math.atan2(ny, nx) * 180) / Math.PI + 90;

      dom.wayfinder.style.opacity = '0.9';
      dom.wayfinder.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${angleDeg.toFixed(1)}deg)`;
    }

    function updateWorldMarkers() {
      if (state.mode !== 'playing') {
        dom.worldMarkers.innerHTML = '';
        dom.interactPrompt.classList.add('hidden');
        return;
      }

      const tags = [];
      const addProjected = (worldPos, label, cls, maxDist = 360) => {
        const dist = worldPos.distanceTo(state.pos);
        if (dist > maxDist) return;
        _projVec.copy(worldPos).project(camera);
        if (_projVec.z >= 1.0 || Math.abs(_projVec.x) > 0.94 || Math.abs(_projVec.y) > 0.9) return;
        const x = (_projVec.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-_projVec.y * 0.5 + 0.5) * window.innerHeight;
        const opacity = clamp(1.25 - dist / maxDist, 0.35, 0.95);
        tags.push(`<div class="world-marker ${cls}" style="transform:translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -135%);opacity:${opacity.toFixed(2)}">${label} · ${Math.round(dist)}m</div>`);
      };

      // Sky Shop marker
      if (sideQuests.shopGroup && !sideQuests.race) {
        addProjected(sideQuests.shopPos.clone().add(new THREE.Vector3(0, 14, 0)), '✦ Sky Shop', 'shop', 380);
      }

      // NPC Bird markers
      for (let i = 0; i < sideQuests.npcs.length; i++) {
        const n = sideQuests.npcs[i];
        if (n.inRace) {
          addProjected(n.pos.clone().add(new THREE.Vector3(0, 6, 0)), `🏁 ${n.def.name}`, 'race', 440);
          continue;
        }
        const isRace = n.def.role === 'race';
        const done = isRace ? saveData.racesWon.includes(n.def.id) : saveData.questsCompleted.includes(n.def.id);
        const icon = done ? '✓' : isRace ? '🏁' : '💬';
        const label = `${icon} ${n.def.name} (${isRace ? 'Race' : 'Quest'})`;
        addProjected(n.pos.clone().add(new THREE.Vector3(0, 7, 0)), label, done ? 'done' : isRace ? 'race' : '', 380);
      }

      // Active Race Gate marker
      const gatePos = sideQuests.getActiveRaceGatePos();
      if (gatePos && sideQuests.race) {
        addProjected(gatePos.clone().add(new THREE.Vector3(0, 13, 0)), `GATE ${sideQuests.race.currentGate + 1}`, 'shop', 650);
      }

      dom.worldMarkers.innerHTML = tags.join('');

      // Nearby Interaction Prompt
      state.nearInteractable = sideQuests.getNearestInteractable(state.pos, 46);
      if (state.nearInteractable && !sideQuests.race) {
        if (state.nearInteractable.type === 'shop') {
          const theme = getShopThemeForLevel(state.levelIndex);
          dom.interactPromptKey.textContent = 'B';
          dom.interactPromptText.textContent = `Enter ${theme.shopName}`;
        } else {
          const d = state.nearInteractable.npc.def;
          dom.interactPromptKey.textContent = 'T';
          dom.interactPromptText.textContent = `Speak with ${d.name} (${d.species})`;
        }
        dom.interactPrompt.classList.remove('hidden');
      } else {
        dom.interactPrompt.classList.add('hidden');
      }
    }

    function updateOrbitInspectCamera(dt, offsetRight = false) {
      const dist = orbitCam.dist;
      const cp = Math.cos(orbitCam.pitch);
      const offX = Math.sin(orbitCam.yaw) * cp * dist;
      const offY = Math.sin(orbitCam.pitch) * dist;
      const offZ = Math.cos(orbitCam.yaw) * cp * dist;

      const desiredPos = state.pos.clone().add(new THREE.Vector3(offX, offY, offZ));
      const lookTarget = state.pos.clone();
      if (offsetRight) {
        const camRight = new THREE.Vector3().subVectors(lookTarget, desiredPos).cross(_worldUp).normalize();
        lookTarget.addScaledVector(camRight, -dist * 0.24);
      }

      camState.pos.lerp(desiredPos, 1 - Math.exp(-8.5 * dt));
      camState.lookAt.lerp(lookTarget, 1 - Math.exp(-10 * dt));
      camState.up.lerp(_worldUp, 1 - Math.exp(-8 * dt)).normalize();
      camState.fov = damp(camState.fov, 48, 6, dt);

      camera.position.copy(camState.pos);
      camera.up.copy(camState.up);
      camera.lookAt(camState.lookAt);
      if (Math.abs(camera.fov - camState.fov) > 0.02) {
        camera.fov = camState.fov;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
    }

    function updateFlight(dt, elapsed, gp) {
      const tier = getCurrentTier();
      const cfg = LEVELS[state.levelIndex];
      const mech = cfg.mechanics || { type: 'none', dragScale: 1, gravityScale: 1 };

      state.scale = damp(state.scale, state.targetScale, 3.6, dt);
      bird.root.scale.setScalar(state.scale);

      if (state.flapTimer > 0) state.flapTimer = Math.max(0, state.flapTimer - dt * 2.1);
      if (state.barrelCooldown > 0) state.barrelCooldown = Math.max(0, state.barrelCooldown - dt);
      if (state.coinStreakTimer > 0) state.coinStreakTimer = Math.max(0, state.coinStreakTimer - dt);

      let barrelSpin = 0;
      if (state.barrelTimer > 0) {
        state.barrelTimer = Math.max(0, state.barrelTimer - dt * 1.75);
        barrelSpin = state.barrelDir * smoothstep(0, 1, 1 - state.barrelTimer) * Math.PI * 2;
      }

      state.glideCycle += dt * (2.5 + clamp(state.speed / tier.cruiseSpeed, 0.5, 2.2) * 1.05);

      // 1. Live 360° Shop Wardrobe Display Mode
      if (state.mode === 'shop') {
        bird.root.position.copy(state.pos);
        bird.root.rotation.set(0.05, state.yaw, 0, 'YXZ');
        bird.updateAnimation(dt, elapsed, {
          tier, tierIndex: state.tierIndex, speed: tier.cruiseSpeed,
          flapTimer: 0, glideCycle: state.glideCycle, diveBlend: 0,
          boostBlend: 0, yawVel: 0, pitchVel: 0, roll: 0, barrelSpin: 0
        });
        updateOrbitInspectCamera(dt, true);
        return;
      }

      // 2. Live 3D Bird Dialogue Camera (frames Tristan & the talking NPC bird side by side!)
      if (state.mode === 'dialogue' && state.activeDialogueNpc) {
        const npcPos = state.activeDialogueNpc.pos;
        const mid = state.pos.clone().lerp(npcPos, 0.5);
        const dirToNpc = npcPos.clone().sub(state.pos).normalize();
        const side = new THREE.Vector3(-dirToNpc.z, 0, dirToNpc.x).normalize();
        const desiredCam = mid.clone().addScaledVector(side, 18).add(new THREE.Vector3(0, 5.5, 0));

        bird.root.position.copy(state.pos);
        bird.root.rotation.set(0.04, Math.atan2(-dirToNpc.x, -dirToNpc.z), 0, 'YXZ');
        bird.updateAnimation(dt, elapsed, {
          tier, tierIndex: state.tierIndex, speed: tier.cruiseSpeed * 0.75,
          flapTimer: 0, glideCycle: state.glideCycle, diveBlend: 0,
          boostBlend: 0, yawVel: 0, pitchVel: 0, roll: 0, barrelSpin: 0
        });

        camState.pos.lerp(desiredCam, 1 - Math.exp(-5.5 * dt));
        camState.lookAt.lerp(mid.clone().add(new THREE.Vector3(0, -1.5, 0)), 1 - Math.exp(-6.5 * dt));
        camState.up.lerp(_worldUp, 1 - Math.exp(-6 * dt)).normalize();
        camState.fov = damp(camState.fov, 50, 5, dt);
        camera.position.copy(camState.pos);
        camera.up.copy(camState.up);
        camera.lookAt(camState.lookAt);
        if (Math.abs(camera.fov - camState.fov) > 0.02) { camera.fov = camState.fov; camera.updateProjectionMatrix(); }
        camera.updateMatrixWorld();
        return;
      }

      // 3. Live 3D Cinematic Story Cutscene Camera & Smooth Hero Flight!
      if (state.mode === 'cutscene' && state.cutscene) {
        const cs = state.cutscene;
        cs.elapsed += dt;

        // Smooth typewriter reveal (~58 chars/sec)
        if (cs.charIndex < cs.fullText.length) {
          cs.charIndex = Math.min(cs.fullText.length, cs.charIndex + dt * 58);
          dom.cutsceneText.textContent = cs.fullText.slice(0, Math.floor(cs.charIndex));
        }

        // Majestic hero orbit soaring cleanly above the realm
        state.titleAngle += dt * 0.24;
        const nextPos = getTitleOrbitPos(state.titleAngle);
        nextPos.y += 14;
        const moveDir = nextPos.clone().sub(state.pos);
        if (moveDir.lengthSq() > 0.0001) {
          const ty = Math.atan2(-moveDir.x, -moveDir.z);
          const tp = Math.atan2(moveDir.y, Math.max(0.001, Math.hypot(moveDir.x, moveDir.z)));
          const dy = angleDelta(state.yaw, ty);
          state.yaw += dy * clamp(dt * 4.2, 0, 1);
          state.pitch = damp(state.pitch, tp, 4.2, dt);
          state.roll = damp(state.roll, clamp(dy * 5.2, -0.35, 0.35), 3.8, dt);
        }
        state.pos.copy(nextPos);
        bird.root.position.copy(state.pos);
        bird.root.rotation.set(state.pitch, state.yaw, state.roll, 'YXZ');
        bird.updateAnimation(dt, elapsed, {
          tier, tierIndex: state.tierIndex, speed: tier.cruiseSpeed,
          flapTimer: state.flapTimer, glideCycle: state.glideCycle,
          diveBlend: 0, boostBlend: 0.15, yawVel: 0.18, pitchVel: 0, roll: state.roll, barrelSpin: 0
        });

        // Cinematic camera angle varies gracefully with beat index!
        const fwd = getForwardVector(state.yaw, state.pitch, _fwd);
        const side = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
        const angleOff = cs.beatIndex * 1.15 + cs.elapsed * 0.22;
        const dist = 14.5 * Math.pow(state.scale, 0.85);
        const camDesired = state.pos.clone()
          .addScaledVector(fwd, Math.cos(angleOff) * dist * 0.85 - dist * 0.3)
          .addScaledVector(side, Math.sin(angleOff) * dist * 0.92)
          .add(new THREE.Vector3(0, 4.0, 0));
        const lookDesired = state.pos.clone().addScaledVector(fwd, 3.0);

        camState.pos.lerp(camDesired, 1 - Math.exp(-3.4 * dt));
        camState.lookAt.lerp(lookDesired, 1 - Math.exp(-4.8 * dt));
        camState.up.lerp(_worldUp, 1 - Math.exp(-5 * dt)).normalize();
        camState.fov = damp(camState.fov, 50, 4, dt);
      } else if (state.mode === 'ascending' && state.ascension) {
        const asc = state.ascension;
        asc.elapsed += dt;
        const nextCfg = LEVELS[asc.nextIdx];

        state.yaw += 0.24 * dt;
        state.pitch = damp(state.pitch, 0.24, 3.2, dt);
        state.roll = damp(state.roll, -0.14, 3.2, dt);
        const climbSpeed = tier.cruiseSpeed * (asc.transformed ? 1.38 : 1.08) * state.speedMultiplier;
        state.speed = damp(state.speed, climbSpeed, 3.8, dt);
        const fwd = getForwardVector(state.yaw, state.pitch, _fwd);
        state.pos.addScaledVector(fwd, state.speed * dt);

        if (!asc.transformed && asc.elapsed >= 0.88) {
          asc.transformed = true;
          bird.setEvolutionStage(nextCfg.evolution.stage);
          applyEquippedLoadout();
          sound.setLevelAudio(nextCfg.audio);
          const nextCol = new THREE.Color(nextCfg.accentHex);
          effects.emitFeatherBurst(state.pos, 42, new THREE.Color(cfg.accentHex), nextCol, state.scale * 1.2, fwd.clone().multiplyScalar(state.speed));
          effects.spawnShockRing(state.pos, state.scale * 1.8, state.scale * 26, 0.95, nextCol, 0.95, fwd);
          state.flapTimer = 1.0;
          state.boostFov = 9.0;
        }

        bird.root.position.copy(state.pos);
        bird.root.rotation.set(state.pitch, state.yaw, state.roll, 'YXZ');
        bird.updateAnimation(dt, elapsed, {
          tier, tierIndex: state.tierIndex, speed: state.speed,
          flapTimer: state.flapTimer, glideCycle: state.glideCycle,
          diveBlend: 0, boostBlend: asc.transformed ? 0.6 : 0, yawVel: 0.24, pitchVel: 0, roll: state.roll, barrelSpin: 0
        });

        const sf = Math.pow(state.scale, 0.88);
        const side = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
        const camDesired = state.pos.clone().addScaledVector(fwd, -19 * sf).addScaledVector(side, 8 * sf).add(new THREE.Vector3(0, 5.2 * sf, 0));
        camState.pos.lerp(camDesired, 1 - Math.exp(-4.5 * dt));
        camState.lookAt.lerp(state.pos.clone().addScaledVector(fwd, 5 * sf), 1 - Math.exp(-6.5 * dt));
        camState.fov = damp(camState.fov, 62 + state.boostFov, 4.5, dt);
        state.boostFov = damp(state.boostFov, 0, 3.2, dt);

        if (!asc.finishing && asc.elapsed >= asc.duration) {
          asc.finishing = true;
          loadLevel(asc.nextIdx, {
            keepGrowth: true, flash: true, showBanner: true, evoSwoop: false,
            onLoaded: () => {
              state.ascension = null;
              state.mode = 'playing';
              state.playTransition = 0.2;
              dom.hud.classList.add('visible');
            }
          });
        }
      } else if (state.mode !== 'playing') {
        // Graceful autonomous orbit for Welcome, Title, Briefing, Journal, Finale
        state.speed = tier.cruiseSpeed * state.speedMultiplier;
        state.titleAngle += dt * 0.22;
        const nextPos = getTitleOrbitPos(state.titleAngle);
        const moveDir = nextPos.clone().sub(state.pos);
        if (moveDir.lengthSq() > 0.0001) {
          const targetYaw = Math.atan2(-moveDir.x, -moveDir.z);
          const targetPitch = Math.atan2(moveDir.y, Math.max(0.001, Math.hypot(moveDir.x, moveDir.z)));
          const dy = angleDelta(state.yaw, targetYaw);
          state.yaw += dy * clamp(dt * 4.2, 0, 1);
          state.pitch = damp(state.pitch, targetPitch, 4.2, dt);
          state.roll = damp(state.roll, clamp(dy * 5.8, -0.46, 0.46), 3.8, dt);
        }
        state.pos.copy(nextPos);
        bird.root.position.copy(state.pos);
        bird.root.rotation.set(state.pitch, state.yaw, state.roll, 'YXZ');
        bird.updateAnimation(dt, elapsed, {
          tier, tierIndex: state.tierIndex, speed: state.speed,
          flapTimer: state.flapTimer, glideCycle: state.glideCycle,
          diveBlend: 0, boostBlend: 0, yawVel: 0, pitchVel: 0, roll: state.roll, barrelSpin: 0
        });

        const fwd = getForwardVector(state.yaw, state.pitch, _fwd);
        const side = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
        const isCelebration = state.mode === 'finale';
        const camDist = (isCelebration ? 15.2 : 18.5) * Math.pow(state.scale, 0.85);
        const camDesired = state.pos.clone()
          .addScaledVector(fwd, -camDist)
          .addScaledVector(side, Math.sin(elapsed * 0.25) * 7 + 5)
          .add(new THREE.Vector3(0, 5.5, 0));
        camState.pos.lerp(camDesired, 1 - Math.exp(-3.2 * dt));
        camState.lookAt.lerp(state.pos.clone().addScaledVector(fwd, 12), 1 - Math.exp(-4.5 * dt));
        camState.up.lerp(_worldUp, 1 - Math.exp(-4 * dt)).normalize();
        camState.fov = damp(camState.fov, 56, 4, dt);
      } else {
        /* ====================================================================
           ACTIVE ULTRA-SMOOTH FLIGHT & SKY BOOST ENGINE!
           ==================================================================== */
        const inRaceCountdown = Boolean(sideQuests.race && sideQuests.race.countdown > 0);
        state.playTransition = Math.min(1, state.playTransition + dt * 1.5);
        state.flapCooldown = Math.max(0, state.flapCooldown - dt);

        if (state.boostTapTimer > 0) state.boostTapTimer = Math.max(0, state.boostTapTimer - dt);

        const isDiving = !inRaceCountdown && (keys.has('KeyC') || Boolean(gp && gp.dive));
        const wantsBoost = !inRaceCountdown && (
          keys.has('ShiftLeft') ||
          keys.has('ShiftRight') ||
          state.boostButtonHeld ||
          state.boostRightClickHeld ||
          state.boostTapTimer > 0 ||
          Boolean(gp && gp.boost)
        );

        const isBoosting = wantsBoost && state.boostEnergy > 2.5;
        if (isBoosting) {
          if (!state.wasBoosting) {
            sound.playBoostStart();
            const fwdNow = getForwardVector(state.yaw, state.pitch);
            effects.spawnShockRing(state.pos, state.scale * 1.8, state.scale * 16, 0.45, new THREE.Color(0x7ef7ff), 0.9, fwdNow);
            state.boostFov = Math.max(state.boostFov, 9.5);
            state.shakeTrauma = Math.max(state.shakeTrauma, 0.16);
            advanceSideQuests('useBoost', 1);
          }
          state.boostEnergy = Math.max(0, state.boostEnergy - 30 * dt);
          if (state.boostEnergy <= 0.5) state.boostTapTimer = 0;
          if (Math.random() < dt * 28) {
            effects.emitDroplets(state.pos, 2, new THREE.Color(0x88f7ff), 6, 20, 0.72 * Math.sqrt(state.scale));
          }
        } else {
          // Silky recharge (faster while diving!)
          const rechargeRate = isDiving ? 30 : 21;
          state.boostEnergy = Math.min(100, state.boostEnergy + rechargeRate * dt);
        }
        state.wasBoosting = isBoosting;
        state.boostBlend = damp(state.boostBlend, isBoosting ? 1 : 0, 7.5, dt);
        state.diveBlend = damp(state.diveBlend, isDiving ? 1 : 0, 6.2, dt);

        // Update Boost HUD Button & Energy Meter
        dom.boostFill.style.width = `${state.boostEnergy.toFixed(1)}%`;
        dom.boostBtn.classList.toggle('boosting', isBoosting);
        dom.boostBtn.classList.toggle('depleted', state.boostEnergy < 12);

        // Filtered Ultra-Smooth Steering Inputs
        let rawYaw = 0;
        let rawPitch = 0;
        const pitchDir = state.invertKeyboardY ? -1 : 1;
        if (!inRaceCountdown) {
          if (keys.has('KeyA') || keys.has('ArrowLeft')) rawYaw += 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) rawYaw -= 1;
          if (keys.has('KeyW') || keys.has('ArrowUp')) rawPitch += pitchDir;
          if (keys.has('KeyS') || keys.has('ArrowDown')) rawPitch -= pitchDir;

          if (rawYaw === 0 && rawPitch === 0 && gp && (gp.yaw !== 0 || gp.pitch !== 0)) {
            rawYaw = gp.yaw;
            rawPitch = gp.pitch;
            mouse.active = false;
            mouse.blend = 0;
            dom.aimCursor.style.opacity = '0';
          } else if (rawYaw === 0 && rawPitch === 0 && mouse.active && state.mouseSteerEnabled) {
            mouse.blend = Math.min(1, mouse.blend + dt * 3.0);
            const dist = Math.hypot(mouse.nx, mouse.ny);
            const deadzone = 0.14;
            if (dist > deadzone) {
              const mag = clamp((dist - deadzone) / (0.88 - deadzone), 0, 1);
              // Silky cubic S-curve for buttery micro-adjustments & sweeping banks!
              const curved = (mag * mag * (3 - 2 * mag)) * Math.pow(mag, 0.45) * mouse.blend;
              rawYaw = -(mouse.nx / dist) * curved;
              rawPitch = -(mouse.ny / dist) * curved * 0.72;
            }
          } else {
            mouse.blend = Math.max(0, mouse.blend - dt * 4.5);
          }
        }

        // Exponentially filtered input -> silky organic banking with zero twitchiness!
        state.smoothYawIn = damp(state.smoothYawIn, rawYaw, rawYaw !== 0 ? 9.5 : 12.5, dt);
        state.smoothPitchIn = damp(state.smoothPitchIn, rawPitch, rawPitch !== 0 ? 9.5 : 12.5, dt);

        const boostTurnEase = lerp(1.0, 0.88, state.boostBlend);
        const targetYawRate = state.smoothYawIn * tier.turnSpeed * boostTurnEase;
        const divePitchBias = isDiving ? -0.40 : 0;
        const targetPitchRate = (state.smoothPitchIn + divePitchBias * 0.52) * tier.pitchSpeed;

        state.yawVel = damp(state.yawVel, targetYawRate, 7.6, dt);
        state.pitchVel = damp(state.pitchVel, targetPitchRate, 8.2, dt);

        state.yaw += state.yawVel * dt;
        state.pitch = clamp(state.pitch + state.pitchVel * dt, -1.02, 0.96);

        if (Math.abs(rawPitch) > 0.05 || isDiving) {
          state.pitchHoldTimer = 0.62;
        } else if (state.pitchHoldTimer > 0) {
          state.pitchHoldTimer = Math.max(0, state.pitchHoldTimer - dt);
        } else {
          state.pitch = damp(state.pitch, 0.01, 0.42 * mech.gravityScale, dt);
        }

        // Smooth coordinated aerodynamic roll into turns
        const targetRoll = clamp(state.yawVel * 0.40, -0.78, 0.78);
        state.roll = damp(state.roll, targetRoll, 5.6, dt);

        const spdMult = state.speedMultiplier;
        const effCruise = tier.cruiseSpeed * spdMult;
        const effMax = tier.maxSpeed * spdMult;
        const sinPitch = Math.sin(state.pitch);

        if (inRaceCountdown) {
          state.speed = damp(state.speed, 0, 12, dt);
        } else if (isBoosting) {
          const boostTarget = Math.max(effCruise * 1.85, effMax * 1.18);
          state.speed = damp(state.speed, boostTarget, 4.8, dt);
        } else if (isDiving) {
          state.speed += (26 + Math.max(0, -sinPitch) * 48) * spdMult * dt;
          state.speed = Math.min(state.speed, effMax * 1.24);
        } else {
          state.speed += -sinPitch * 20 * mech.gravityScale * spdMult * dt;
          const dragRate = (state.speed > effCruise ? 0.72 : 1.9) * mech.dragScale;
          state.speed = damp(state.speed, effCruise, dragRate, dt);
          state.speed = clamp(state.speed, effCruise * 0.75, effMax * 1.48);
        }

        // Smooth aerodynamic velocity-vector alignment (silky glide feel!)
        const desiredFwd = getForwardVector(state.yaw, state.pitch, _fwd);
        state.velDir.lerp(desiredFwd, 1 - Math.exp(-8.5 * dt)).normalize();
        if (!inRaceCountdown) {
          state.pos.addScaledVector(state.velDir, state.speed * dt);
        }

        // REALM MECHANICS (Thermals, Storm Headwinds, Low-G, Whirlpools)
        for (let i = 0; i < world.thermals.length; i++) {
          const th = world.thermals[i];
          if (state.pos.y >= th.yMin && state.pos.y <= th.yMax) {
            const hd = Math.hypot(state.pos.x - th.x, state.pos.z - th.z);
            if (hd < th.radius + state.scale * 2.5) {
              const strength = 1 - smoothstep(0, th.radius + state.scale * 2.5, hd);
              state.pos.y += th.lift * (0.42 + strength * 0.68) * dt;
              state.pitch = damp(state.pitch, Math.max(state.pitch, 0.2), 2.2, dt);
              state.speed = Math.min(state.speed + 12 * dt, effMax * 1.2);
              state.boostEnergy = Math.min(100, state.boostEnergy + 16 * dt);
              sound.playThermalLift();
            }
          }
        }

        if (mech.type === 'stormWinds' && world.stormGustStrength > 0.15) {
          const gustDot = desiredFwd.dot(world.stormGustDir);
          state.pos.addScaledVector(world.stormGustDir, world.stormGustStrength * 6.5 * dt);
          if (gustDot < -0.25) {
            const headLift = (-gustDot) * world.stormGustStrength;
            state.pos.y += headLift * 12 * dt;
            state.speed = Math.min(state.speed + headLift * 16 * dt, effMax * 1.2);
          }
        }

        if (mech.type === 'lowGravity') {
          for (let i = 0; i < world.islandColliders.length; i++) {
            const c = world.islandColliders[i];
            const d = Math.hypot(state.pos.x - c.x, state.pos.y - c.y, state.pos.z - c.z);
            if (d > c.rx + 4 && d < c.rx + 26) state.speed = Math.min(state.speed + 12 * dt, effMax * 1.25);
          }
        }

        if (world.whirlpools && world.whirlpools.length) {
          for (let i = 0; i < world.whirlpools.length; i++) {
            const wp = world.whirlpools[i];
            if (state.pos.y >= wp.yMin && state.pos.y <= wp.yMax) {
              const dx = state.pos.x - wp.x;
              const dz = state.pos.z - wp.z;
              const hd = Math.hypot(dx, dz);
              if (hd < wp.pullRadius && hd > 0.5) {
                const strength = 1 - smoothstep(6, wp.pullRadius, hd);
                state.pos.x += ((-dz / hd) * wp.dir) * 22 * strength * dt;
                state.pos.z += ((dx / hd) * wp.dir) * 22 * strength * dt;
                state.yaw += wp.dir * 0.55 * strength * dt;
                state.speed = Math.min(state.speed + 16 * strength * dt, effMax * 1.2);
                sound.playWhirlpoolSwirl();
              }
            }
          }
        }

        // Gentle altitude ceiling & buoyancy floor
        const minY = cfg.isUndersea ? -46 : -18;
        const maxY = cfg.isUndersea ? 186 : 235;
        if (state.pos.y < minY) {
          state.pos.y = damp(state.pos.y, minY + 4, 2.8, dt);
          if (state.pitch < 0.14) state.pitch = damp(state.pitch, 0.22, 3.2, dt);
        }
        if (state.pos.y > maxY) {
          state.pos.y = damp(state.pos.y, maxY - 4, 3.2, dt);
          if (state.pitch > -0.05) state.pitch = damp(state.pitch, -0.15, 2.8, dt);
        }

        // Gentle inward valley breeze at far horizon
        const horizDist = Math.hypot(state.pos.x, state.pos.z);
        if (horizDist > 425) {
          const toCenterYaw = Math.atan2(state.pos.x, state.pos.z);
          const turnBack = angleDelta(state.yaw, toCenterYaw);
          const pull = smoothstep(425, 495, horizDist) * 2.2;
          state.yaw += turnBack * pull * dt;
        }

        // Silky tangential sliding deflection around floating islands (zero harsh snaps!)
        const bodyPad = 3.2 * state.scale;
        for (let i = 0; i < world.islandColliders.length; i++) {
          const c = world.islandColliders[i];
          const nx = (state.pos.x - c.x) / (c.rx + bodyPad);
          const ny = (state.pos.y - c.y) / (c.ry + bodyPad);
          const nz = (state.pos.z - c.z) / (c.rz + bodyPad);
          const d2 = nx * nx + ny * ny + nz * nz;
          if (d2 < 1.15 && d2 > 0.00001) {
            const surfN = new THREE.Vector3(nx / c.rx, ny / c.ry, nz / c.rz).normalize();
            if (d2 < 1.0) {
              const invD = 1.0 / Math.sqrt(d2);
              const targetX = c.x + nx * invD * (c.rx + bodyPad);
              const targetY = c.y + ny * invD * (c.ry + bodyPad);
              const targetZ = c.z + nz * invD * (c.rz + bodyPad);
              state.pos.x = lerp(state.pos.x, targetX, clamp(dt * 18, 0, 1));
              state.pos.y = lerp(state.pos.y, targetY, clamp(dt * 18, 0, 1));
              state.pos.z = lerp(state.pos.z, targetZ, clamp(dt * 18, 0, 1));
            }
            if (surfN.y > 0.35 && state.pitch < 0.28) {
              state.pitch = damp(state.pitch, 0.34, 7.5, dt);
            } else {
              const awayYaw = Math.atan2(-surfN.x, -surfN.z);
              state.yaw += angleDelta(state.yaw, awayYaw) * Math.min(1, dt * 4.8);
            }
          }
        }

        // Playful Hot Air Balloon bounce in Sunlit Sanctuary
        for (let i = 0; i < world.balloons.length; i++) {
          const b = world.balloons[i];
          const bp = b.group.position;
          const sp = { cx: bp.x, cy: bp.y + b.envOffsetY, cz: bp.z, r: b.envRadius };
          const dx = state.pos.x - sp.cx;
          const dy = state.pos.y - sp.cy;
          const dz = state.pos.z - sp.cz;
          const minR = sp.r + bodyPad;
          if (dx * dx + dy * dy + dz * dz < minR * minR && b.cooldown <= 0) {
            const surfN = new THREE.Vector3(dx, dy, dz).normalize();
            const refl = desiredFwd.clone().addScaledVector(surfN, -2 * Math.min(desiredFwd.dot(surfN), -0.45)).normalize();
            state.yaw = Math.atan2(-refl.x, -refl.z);
            state.pitch = Math.asin(clamp(refl.y, -0.65, 0.65));
            state.velDir.copy(refl);
            b.wobble = 1.0;
            b.cooldown = 0.4;
            sound.playBalloonBounce();
            effects.spawnShockRing(state.pos, 2, 14, 0.5, new THREE.Color(0xfff1c9), 0.9, surfN);
          }
        }

        bird.root.position.copy(state.pos);
        bird.root.rotation.set(state.pitch, state.yaw, state.roll, 'YXZ');
        bird.updateAnimation(dt, elapsed, {
          tier, tierIndex: state.tierIndex, speed: state.speed,
          flapTimer: state.flapTimer, glideCycle: state.glideCycle,
          diveBlend: state.diveBlend, boostBlend: state.boostBlend,
          yawVel: state.yawVel, pitchVel: state.pitchVel, roll: state.roll, barrelSpin
        });

        // Silky Spring-Damped Chase Camera (zero jitter, dynamic boost pull-back!)
        const sc = Math.pow(state.scale, 0.88);
        const speedPull = clamp((state.speed - effCruise) * 0.075, -1.2, 7.5) + state.boostBlend * 2.4;
        const camDist = 14.8 * sc + speedPull;
        const camHeight = (3.4 - state.boostBlend * 0.5) * sc;
        const lookAhead = (30.0 + state.boostBlend * 8.0) * sc;
        const camDesired = state.pos.clone().addScaledVector(state.velDir, -camDist).add(new THREE.Vector3(0, camHeight, 0));
        const lookDesired = state.pos.clone().addScaledVector(state.velDir, lookAhead).add(new THREE.Vector3(0, 1.4 * sc, 0));

        const followRate = lerp(4.6, 8.2, smoothstep(0, 1, state.playTransition));
        camState.pos.lerp(camDesired, 1 - Math.exp(-followRate * dt));
        camState.lookAt.lerp(lookDesired, 1 - Math.exp(-(followRate * 1.35) * dt));

        const birdUp = new THREE.Vector3(0, 1, 0).applyEuler(bird.root.rotation);
        const desiredUp = _worldUp.clone().lerp(birdUp, 0.11).normalize();
        camState.up.lerp(desiredUp, 1 - Math.exp(-5.0 * dt)).normalize();

        state.boostFov = damp(state.boostFov, 0, 3.0, dt);
        const speedFov = clamp((state.speed - effCruise) / Math.max(1, effCruise), 0, 1.1) * 10.5 + state.boostBlend * 8.5;
        camState.fov = damp(camState.fov, clamp(58 + speedFov + state.boostFov + state.diveBlend * 4.5, 56, 78), 5.2, dt);

        const vigOp = clamp((state.speed - effCruise * 1.08) / Math.max(1, effCruise * 0.72) + state.boostBlend * 0.45, 0, 1);
        dom.speedVignette.style.opacity = (vigOp * 0.85).toFixed(3);

        sound.updateWind(state.speed / 50 + state.boostBlend * 0.45, Math.max(state.diveBlend, state.boostBlend * 0.8), state.tierIndex);
        sound.updateFlightAudioState(clamp((state.pos.y + 20) / 220, 0, 1), state.combo);

        if (state.combo > 0) {
          state.comboTimer -= dt;
          if (state.comboTimer <= 0) state.combo = 0;
        }
      }

      // Apply Subtle Camera Shake & Commit Transform
      camera.position.copy(camState.pos);
      if (state.shakeTrauma > 0.001) {
        state.shakeTrauma = Math.max(0, state.shakeTrauma - dt * 2.1);
        const shakeAmt = state.shakeTrauma * state.shakeTrauma * 1.15;
        camera.position.x += Math.sin(elapsed * 53.1) * shakeAmt;
        camera.position.y += Math.cos(elapsed * 47.3) * shakeAmt;
      }
      camera.up.copy(camState.up);
      camera.lookAt(camState.lookAt);
      if (Math.abs(camera.fov - camState.fov) > 0.02) {
        camera.fov = camState.fov;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();

      lights.sun.position.copy(state.pos).addScaledVector(cfg.sunDir, 420);
      lights.sun.target.position.copy(state.pos);
      lights.sun.target.updateMatrixWorld();

      // Wingtip Ribbon Trails
      bird.root.updateMatrixWorld(true);
      bird.leftWing.tipAnchor.getWorldPosition(_tmpL);
      bird.rightWing.tipAnchor.getWorldPosition(_tmpR);

      if (state.mode === 'playing' && state.pos.y < -2) {
        state.skimTimer -= dt;
        if (state.skimTimer <= 0) {
          state.skimTimer = 0.055;
          const wakeCol = new THREE.Color(cfg.seaColors[1]);
          effects.emitDroplets(_tmpL, 2, wakeCol, 4, 14, 0.72 * Math.sqrt(state.scale));
          effects.emitDroplets(_tmpR, 2, wakeCol, 4, 14, 0.72 * Math.sqrt(state.scale));
        }
      }

      const birdRight = _right.set(1, 0, 0).applyEuler(bird.root.rotation).normalize();
      const speedTrailBoost = clamp((state.speed - 24) / 52, 0.25, 1.45);
      const trailWidth = (0.24 + state.tierIndex * 0.12 + state.flapTimer * 0.15 + state.boostBlend * 0.28) * state.scale;
      const trailOpacity = clamp(0.28 + speedTrailBoost * 0.25 + state.boostBlend * 0.35, 0.24, 0.9);
      const trailCol = state.boostBlend > 0.2
        ? bird.getTrailColor().clone().lerp(new THREE.Color(0x88f7ff), state.boostBlend * 0.65)
        : bird.getTrailColor();
      leftTrail.update(_tmpL, birdRight, trailWidth, trailOpacity, trailCol);
      rightTrail.update(_tmpR, birdRight, trailWidth, trailOpacity, trailCol);
    }

    function updateInteractions(dt, elapsed) {
      const tier = getCurrentTier();
      const isPlaying = state.mode === 'playing';
      const birdHitRadius = 4.2 * state.scale;
      const fwd = getForwardVector(state.yaw, state.pitch, _fwd);

      state.targetAligned = bubbles.update(
        dt, elapsed, isPlaying && !sideQuests.race, state.pos, birdHitRadius, tier,
        {
          onPop: (b) => popBubble(b),
          onDeflect: (b) => {
            sound.playDeflect();
            const push = state.pos.clone().sub(b.group.position).normalize();
            state.pos.addScaledVector(push, 3.0);
          }
        },
        fwd
      );

      // Update 3D Sky Coins, Sky Shop Pavilion, NPC Birds & Live 3D Bird Races!
      sideQuests.update(dt, elapsed, isPlaying, state.pos, state.scale, state.speedMultiplier, {
        onCollectCoin: (amt, pos) => {
          addCoins(amt, pos, true);
          state.boostEnergy = Math.min(100, state.boostEnergy + 8);
          advanceSideQuests('collectCoins', amt);
        },
        onRaceCountdown: (step) => {
          sound.playRaceCountdown(step);
          dom.raceCountdown.classList.remove('hidden');
          dom.raceCountdown.textContent = step > 0 ? `${step}` : 'FLY!';
          dom.raceCountdown.style.animation = 'none';
          void dom.raceCountdown.offsetWidth;
          dom.raceCountdown.style.animation = '';
          if (step <= 0) {
            setTimeout(() => dom.raceCountdown.classList.add('hidden'), 650);
          }
        },
        onRaceGate: (clearedCount, total, gatePos) => {
          sound.playRaceGate(clearedCount);
          state.boostEnergy = Math.min(100, state.boostEnergy + 45);
          state.speed = Math.min(state.speed + 24 * state.speedMultiplier, tier.maxSpeed * 1.38 * state.speedMultiplier);
          state.boostFov = Math.max(state.boostFov, 7.5);
          effects.spawnShockRing(gatePos, 8, 26, 0.55, new THREE.Color(0xffe066), 0.92, fwd);
          effects.emitDroplets(gatePos, 24, new THREE.Color(0xffe066), 12, 34, 1.1);
        },
        onRaceFinish: (race) => {
          dom.raceHud.classList.add('hidden');
          dom.raceCountdown.classList.add('hidden');
          const d = race.def;
          const npcEntry = race.npcEntry;
          sideQuests.cancelRace();

          if (race.playerWon) {
            const firstWin = !saveData.racesWon.includes(d.id);
            const prize = firstWin ? d.rewardCoins : d.repeatCoins;
            if (firstWin) saveData.racesWon.push(d.id);
            const prevBest = saveData.raceBestTimes[d.id];
            if (!prevBest || race.elapsed < prevBest) saveData.raceBestTimes[d.id] = race.elapsed;
            addCoins(prize, state.pos, false);
            sound.playRaceVictory();
            showBannerToast(`1ST PLACE · ${race.elapsed.toFixed(1)}s`, `Beat ${d.name} · +${prize} Exact Coins!`);
            openNpcDialogue(npcEntry, 'raceWin');
          } else {
            sound.playDeflect();
            showBannerToast(`2ND PLACE · ${race.elapsed.toFixed(1)}s`, `${d.name} edged ahead — rematch anytime!`);
            openNpcDialogue(npcEntry, 'raceLose');
          }
        }
      });

      // Live Race HUD Sync
      if (sideQuests.race && !sideQuests.race.finished) {
        const r = sideQuests.race;
        dom.raceGates.textContent = `GATE ${Math.min(r.currentGate + 1, r.gates.length)} / ${r.gates.length}`;
        dom.raceTimer.textContent = `${r.elapsed.toFixed(1)}s`;
        if (r.countdown <= 0) {
          const curGate = r.gates[r.currentGate];
          const playerFrac = (r.currentGate + (curGate ? clamp(1 - state.pos.distanceTo(curGate.pos) / 140, 0, 0.95) : 0)) / r.gates.length;
          const rivalFrac = r.rivalDist / Math.max(1, r.totalDist);
          const leading = !r.rivalFinished && playerFrac >= rivalFrac;
          dom.racePos.textContent = leading ? '1ST' : '2ND';
          dom.racePos.classList.toggle('second', !leading);
        }
      }

      // Wind Rings -> Boost Refill + Exact +3 Coins!
      for (let i = 0; i < world.windRings.length; i++) {
        const wr = world.windRings[i];
        wr.wisps.rotation.z += dt * 1.85;
        wr.uniforms.uTime.value = elapsed;
        wr.uniforms.uBoostGlow.value = damp(wr.uniforms.uBoostGlow.value, 0, 2.8, dt);

        if (wr.cooldown > 0) {
          wr.cooldown -= dt;
          wr.group.scale.setScalar(0.86 + clamp(1 - wr.cooldown / 3.8, 0.25, 1) * 0.14);
        } else if (isPlaying && state.pos.distanceTo(wr.position) < wr.radius + birdHitRadius * 0.55) {
          wr.cooldown = 3.8;
          wr.uniforms.uBoostGlow.value = 1.6;
          state.boostEnergy = Math.min(100, state.boostEnergy + 45);
          state.speed = Math.max(state.speed + 32 * state.speedMultiplier, tier.maxSpeed * 1.18 * state.speedMultiplier);
          state.boostFov = Math.max(state.boostFov, 10.5);
          addCoins(3, wr.position, false);
          sound.playWindRingBoost();
          effects.spawnShockRing(wr.position, wr.radius * 0.7, wr.radius * 2.8, 0.65, new THREE.Color(LEVELS[state.levelIndex].accentHex), 0.92, fwd);
        }
      }

      // Ancient Arches -> Boost Refill + Exact +3 Coins!
      for (let i = 0; i < world.ancientArches.length; i++) {
        const arch = world.ancientArches[i];
        if (arch.cooldown > 0) arch.cooldown -= dt;
        arch.glowBoost = damp(arch.glowBoost, 0, 2.0, dt);
        arch.runeMat.emissiveIntensity = 0.72 + Math.sin(elapsed * 2 + i) * 0.16 + arch.glowBoost * 2.4;

        if (isPlaying && arch.cooldown <= 0) {
          const rel = state.pos.clone().sub(arch.center);
          const planeDist = Math.abs(rel.dot(arch.normal));
          const radialDist = rel.clone().addScaledVector(arch.normal, -rel.dot(arch.normal)).length();
          if (planeDist < 6.8 && radialDist < arch.radius * 0.96) {
            arch.cooldown = 4.0;
            arch.glowBoost = 1.0;
            state.boostEnergy = Math.min(100, state.boostEnergy + 35);
            state.speed = Math.min(state.speed + 18 * state.speedMultiplier, tier.maxSpeed * 1.18 * state.speedMultiplier);
            state.boostFov = Math.max(state.boostFov, 5.5);
            addCoins(3, state.pos, false);
            sound.playArchChime();
            effects.emitDroplets(state.pos, 16, new THREE.Color(LEVELS[state.levelIndex].accentHex), 10, 26, 0.95);
          }
        }
      }

      if (Math.random() < dt * 2.2) {
        bubbles.replenish(world, state.pos);
      }
    }

    /* ========================================================================
       12. INITIALIZATION & MAIN 60FPS ANIMATION LOOP
       ======================================================================== */
    function handleResize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    }

    window.addEventListener('resize', handleResize);
    const onFullscreenChange = () => {
      const fs = isFullscreen();
      if (state.wasFullscreen && !fs) state.wantsFullscreen = false;
      state.wasFullscreen = fs;
      syncFullscreenUI();
      handleResize();
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    loadLevel(0, { keepGrowth: false, flash: false, showBanner: false, evoSwoop: false });
    syncInvertToggleUI();
    syncMouseToggleUI();
    syncSpeedUI();
    syncFullscreenUI();
    refreshRealmSelectors();

    const clock = new THREE.Clock();
    let elapsed = 0;

    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const gp = pollGamepad();

      if (state.mode === 'inspect') {
        updateOrbitInspectCamera(dt, false);
        updateSunGlare();
        renderer.render(scene, camera);
        return;
      }

      const isPaused = state.mode === 'paused' || state.mode === 'journal' || (state.mode === 'briefing' && state.returnMode === 'paused');
      if (!isPaused) {
        elapsed += dt;
        updateFlight(dt, elapsed, gp);
        if (state.mode !== 'shop' && state.mode !== 'dialogue' && state.mode !== 'cutscene') {
          updateInteractions(dt, elapsed);
        }
        world.update(dt, elapsed, state.pos, lights.sun, sound, camera);
        effects.update(dt, elapsed, camera);
        updateSunGlare();
        updateWayfinder();
        updateFlightReticle();
        updateWorldMarkers();

        if (state.finaleFanfareTimer > 0) {
          state.finaleFanfareTimer = Math.max(0, state.finaleFanfareTimer - dt);
          state.fanfareWaveTimer -= dt;
          if (state.fanfareWaveTimer <= 0) {
            state.fanfareWaveTimer = 0.65 + Math.random() * 0.35;
            const ang = Math.random() * Math.PI * 2;
            const rad = (14 + Math.random() * 24) * Math.sqrt(state.scale);
            spawnFanfareFirework(
              state.pos.clone().add(new THREE.Vector3(Math.cos(ang) * rad, 4 + Math.random() * 18, Math.sin(ang) * rad)),
              Math.random() < 0.35
            );
          }
        }

        if (state.bannerTimer > 0) {
          state.bannerTimer -= dt;
          if (state.bannerTimer <= 0) dom.tierBanner.classList.remove('show');
        }
      }

      renderer.render(scene, camera);
    }

    animate();
  };
})(window.GaleGame = window.GaleGame || {});
