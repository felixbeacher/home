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
      getWisdomRank,
      SoundEngine,
      createRealisticBird,
      RibbonTrail,
      LevelWorld,
      BubbleManager,
      EffectsManager
    } = G;

    const TIERS = createTiers(THREE);
    const LEVELS = createLevels(THREE);

    // Build lookup of genuine wisdom insights (1- & 2-point riddle answers only) for clear Codex display
    const INSIGHT_CATALOG = new Map();
    LEVELS.forEach((lvl) => {
      (lvl.conundrums || []).forEach((con) => {
        (con.choices || []).forEach((ch) => {
          if (ch.ep >= 1 && ch.insight) {
            INSIGHT_CATALOG.set(ch.insight, {
              insight: ch.insight,
              reflection: ch.reflection,
              ep: ch.ep,
              realmNumeral: lvl.numeral,
              realmName: lvl.name,
              accentHex: lvl.accentHex
            });
          }
        });
      });
    });

    window.__GALE_BOOTED = true;

    /* ========================================================================
       1. PERSISTENT PROGRESS & SETTINGS (localStorage)
       ======================================================================== */
    const SAVE_KEY = 'gale_sphere_save_v2';

    function loadSave() {
      const defaults = {
        invertY: true,
        invertUserSet: false,
        epScaleV3: true,
        mouseSteer: true,
        speed: 1.0,
        enlightenment: 0,
        bestScore: 0,
        unlockedStage: 0,
        insights: [],
        riddleCounts: [0, 0, 0, 0, 0, 0, 0, 0],
        solvedTitles: []
      };
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const hasExplicitInvert = parsed.invertUserSet === true;
          const migratedEP = parsed.epScaleV3 === true ? (Number(parsed.enlightenment) || 0) : 0;
          const migratedRiddleCounts =
            Array.isArray(parsed.riddleCounts) && parsed.riddleCounts.length === LEVELS.length
              ? parsed.riddleCounts
              : Array.isArray(parsed.riddleCounts) && parsed.riddleCounts.length === 7
                ? [...parsed.riddleCounts.slice(0, 6), 0, parsed.riddleCounts[6]]
                : Array.isArray(parsed.riddleCounts) && parsed.riddleCounts.length === 6
                  ? [...parsed.riddleCounts.slice(0, 5), 0, 0, parsed.riddleCounts[5]]
                  : [0, 0, 0, 0, 0, 0, 0, 0];
          return {
            ...defaults,
            ...parsed,
            invertY: hasExplicitInvert ? Boolean(parsed.invertY) : true,
            invertUserSet: hasExplicitInvert,
            epScaleV3: true,
            enlightenment: migratedEP,
            speed: clamp(Number(parsed.speed) || 1.0, 0.5, 2.0),
            insights: Array.isArray(parsed.insights) ? parsed.insights : [],
            riddleCounts: migratedRiddleCounts,
            solvedTitles: Array.isArray(parsed.solvedTitles) ? parsed.solvedTitles : []
          };
        }
        // Migrate earlier simple settings keys if present
        const oldSpd = parseFloat(localStorage.getItem('gale_sphere_speed'));
        if (!Number.isNaN(oldSpd)) defaults.speed = clamp(oldSpd, 0.5, 2.0);
      } catch {
        // Safe fallback when storage is unavailable
      }
      return defaults;
    }

    const saveData = loadSave();

    function persistSave() {
      try {
        saveData.invertY = state.invertKeyboardY;
        saveData.mouseSteer = state.mouseSteerEnabled;
        saveData.speed = state.speedMultiplier;
        saveData.enlightenment = Math.max(saveData.enlightenment, state.enlightenment);
        saveData.bestScore = Math.max(saveData.bestScore, state.score);
        saveData.unlockedStage = Math.max(saveData.unlockedStage, state.unlockedStage);
        localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
      } catch {
        // Ignore restricted storage errors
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
    const leftTrail = new RibbonTrail(scene, 46);
    const rightTrail = new RibbonTrail(scene, 46);
    const world = new LevelWorld(scene);
    const bubbles = new BubbleManager(scene, bird.auraTex);
    const effects = new EffectsManager(scene);

    /* ========================================================================
       4. GAME STATE & DOM REFERENCES
       ======================================================================== */
    const ENLIGHTENMENT_MAX = 16;

    const state = {
      mode: 'welcome', // 'welcome' | 'title' | 'briefing' | 'playing' | 'paused' | 'inspect' | 'codex' | 'levelComplete' | 'ascending' | 'enlightenment'
      briefingReturnMode: 'title',
      codexReturnMode: 'title',
      codexPreviewStage: 0,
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
      levelCrystals: 0,
      levelCompleted: false,
      riddlePassed: false,

      score: 0,
      realmEP: [0, 0, 0, 0, 0, 0, 0, 0],
      enlightenment: 0,
      combo: 0,
      comboTimer: 0,
      comboWindow: 6.2,
      growth: 0,
      tierIndex: 0,

      pos: new THREE.Vector3(86, 52, 0),
      yaw: 0,
      pitch: 0,
      roll: 0,
      yawVel: 0,
      pitchVel: 0,
      pitchHoldTimer: 0,
      targetAligned: false,
      speed: 32,
      scale: 1.0,
      targetScale: 1.0,

      flapTimer: 0,
      flapCooldown: 0,
      barrelTimer: 0,
      barrelDir: 1,
      barrelCooldown: 0,
      beamHitCooldown: 0,
      glideCycle: 0,
      diveBlend: 0,
      boostFov: 0,
      sonicTimer: 0,
      skimTimer: 0,
      evoShowcaseTimer: 0,
      ascension: null,
      enlightenmentFanfareTimer: 0,
      fanfareWaveTimer: 0,
      fanfareFlapTimer: 0,
      shakeTrauma: 0,
      titleAngle: 0.4,
      playTransition: 0,
      bannerTimer: 0
    };

    const camState = {
      pos: new THREE.Vector3(105, 66, 36),
      lookAt: new THREE.Vector3(74, 52, 0),
      up: new THREE.Vector3(0, 1, 0),
      fov: 58
    };

    // 360° Orbital Inspection / Codex Camera State
    const orbitCam = {
      dragging: false,
      lastX: 0,
      lastY: 0,
      yaw: 0.65,
      pitch: 0.18,
      dist: 11.5
    };

    const dom = {
      sunGlare: document.getElementById('sun-glare'),
      speedVignette: document.getElementById('speed-vignette'),
      enlightenmentGlow: document.getElementById('enlightenment-glow'),
      realmTransition: document.getElementById('realm-transition'),
      flightReticle: document.getElementById('flight-reticle'),
      aimCursor: document.getElementById('aim-cursor'),
      wayfinder: document.getElementById('wayfinder'),

      welcomeScreen: document.getElementById('welcome-screen'),
      welcomeReadyBtn: document.getElementById('welcome-ready-btn'),
      welcomeLaterBtn: document.getElementById('welcome-later-btn'),

      titleScreen: document.getElementById('title-screen'),
      titlePlayBtn: document.getElementById('play-btn'),
      titleRulesBtn: document.getElementById('title-rules-btn'),
      titleCodexBtn: document.getElementById('title-codex-btn'),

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
      fullscreenBtn: document.getElementById('fullscreen-btn'),
      pauseBtn: document.getElementById('pause-btn'),
      targetSpherePic: document.getElementById('target-sphere-pic'),
      tierLabel: document.getElementById('tier-label'),
      tierNext: document.getElementById('tier-next'),
      growthFill: document.getElementById('growth-fill'),
      epMedallion: document.getElementById('ep-medallion'),
      epBarLabel: document.getElementById('ep-bar-label'),
      epBarCount: document.getElementById('ep-bar-count'),
      epBarFill: document.getElementById('ep-bar-fill'),

      pauseScreen: document.getElementById('pause-screen'),
      pauseRealmTitle: document.getElementById('pause-realm-title'),
      pauseGoalStatus: document.getElementById('pause-goal-status'),
      pauseWisdomStatus: document.getElementById('pause-wisdom-status'),
      pauseEvoStatus: document.getElementById('pause-evo-status'),
      pauseInvertBtn: document.getElementById('pause-invert-btn'),
      pauseInvertHint: document.getElementById('pause-invert-hint'),
      pauseMouseBtn: document.getElementById('pause-mouse-btn'),
      pauseMouseHint: document.getElementById('pause-mouse-hint'),
      pauseSpeedSlider: document.getElementById('pause-speed-slider'),
      pauseSpeedLabel: document.getElementById('pause-speed-label'),
      pauseResumeBtn: document.getElementById('pause-resume-btn'),
      pauseInspectBtn: document.getElementById('pause-inspect-btn'),
      pauseCodexBtn: document.getElementById('pause-codex-btn'),
      pauseRulesBtn: document.getElementById('pause-rules-btn'),
      pauseRestartBtn: document.getElementById('pause-restart-btn'),
      pauseFullscreenBtn: document.getElementById('pause-fullscreen-btn'),
      pauseMuteBtn: document.getElementById('pause-mute-btn'),
      pauseTitleBtn: document.getElementById('pause-title-btn'),
      pauseRealmGrid: document.getElementById('pause-realm-grid'),

      inspectBar: document.getElementById('inspect-bar'),
      inspectDoneBtn: document.getElementById('inspect-done-btn'),

      codexScreen: document.getElementById('codex-screen'),
      codexRank: document.getElementById('codex-rank'),
      codexEp: document.getElementById('codex-ep'),
      codexCount: document.getElementById('codex-count'),
      codexEvoList: document.getElementById('codex-evo-list'),
      codexInsights: document.getElementById('codex-insights'),
      codexResetBtn: document.getElementById('codex-reset-btn'),
      codexCloseBtn: document.getElementById('codex-close-btn'),

      levelCompleteScreen: document.getElementById('level-complete-screen'),
      conundrumShell: document.getElementById('conundrum-shell'),
      buddhaPortraitRing: document.getElementById('buddha-portrait-ring'),
      completeRealmDone: document.getElementById('complete-realm-done'),
      conundrumQuestion: document.getElementById('conundrum-question'),
      outcomeVerdict: document.getElementById('outcome-verdict'),
      conundrumChoices: document.getElementById('conundrum-choices'),
      conundrumOutcome: document.getElementById('conundrum-outcome'),
      outcomeScoreRow: document.getElementById('outcome-score-row'),
      outcomePips: document.getElementById('outcome-pips'),
      outcomeEpBadge: document.getElementById('outcome-ep-badge'),
      outcomeReflection: document.getElementById('outcome-reflection'),
      outcomeRankLine: document.getElementById('outcome-rank-line'),
      completeNextBtn: document.getElementById('complete-next-btn'),
      completeStayBtn: document.getElementById('complete-stay-btn'),

      enlightenmentScreen: document.getElementById('enlightenment-screen'),
      enlightenmentPetals: document.getElementById('enlightenment-petals'),
      enlightenmentTitle: document.getElementById('enlightenment-title'),
      enlightenmentRiddlePill: document.getElementById('enlightenment-riddle-pill'),
      enlightenmentPips: document.getElementById('enlightenment-pips'),
      enlightenmentEpDelta: document.getElementById('enlightenment-ep-delta'),
      enlightenmentBlessing: document.getElementById('enlightenment-blessing'),
      enlightenmentFinalRank: document.getElementById('enlightenment-final-rank'),
      enlightenmentFinalCount: document.getElementById('enlightenment-final-count'),
      enlightenmentFinalFill: document.getElementById('enlightenment-final-fill'),
      enlightenmentStatEp: document.getElementById('enlightenment-stat-ep'),
      enlightenmentStatRank: document.getElementById('enlightenment-stat-rank'),
      enlightenmentSoarBtn: document.getElementById('enlightenment-soar-btn'),
      enlightenmentCodexBtn: document.getElementById('enlightenment-codex-btn'),
      enlightenmentNewBtn: document.getElementById('enlightenment-new-btn'),

      tierBanner: document.getElementById('tier-banner'),
      tierBannerTitle: document.getElementById('tier-banner-title'),
      tierBannerSub: document.getElementById('tier-banner-sub')
    };

    /* ========================================================================
       5. LEVEL LOADING, REALM SELECTORS & EVOLUTION SWOOP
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
      const cfg = LEVELS[state.levelIndex];
      if (cfg && cfg.isWormhole) {
        state.pos.set(0, 0, 0);
        state.yaw = 0;
        state.pitch = 0;
        state.roll = 0;
        state.yawVel = 0;
        state.pitchVel = 0;
        state.speed = getCurrentTier().cruiseSpeed * state.speedMultiplier;

        bird.root.position.copy(state.pos);
        bird.root.rotation.set(0, 0, 0, 'YXZ');
        bird.root.scale.setScalar(state.scale);
        bird.root.updateMatrixWorld(true);

        const tmpL = new THREE.Vector3();
        const tmpR = new THREE.Vector3();
        bird.leftWing.tipAnchor.getWorldPosition(tmpL);
        bird.rightWing.tipAnchor.getWorldPosition(tmpR);
        leftTrail.reset(tmpL);
        rightTrail.reset(tmpR);

        const scaleFactor = Math.pow(state.scale, 0.85);
        camState.pos.set(0, 4.2 * scaleFactor, 16.5 * scaleFactor);
        camState.lookAt.set(0, 0, -28 * scaleFactor);
        camera.position.copy(camState.pos);
        camera.lookAt(camState.lookAt);
        return;
      }

      const p0 = getTitleOrbitPos(state.titleAngle);
      const p1 = getTitleOrbitPos(state.titleAngle + 0.02);
      const dir = p1.clone().sub(p0).normalize();

      state.pos.copy(p0);
      state.yaw = Math.atan2(-dir.x, -dir.z);
      state.pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
      state.roll = 0;
      state.yawVel = 0;
      state.pitchVel = 0;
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
      pearl: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="hud-pearl-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffe599" stop-opacity="0.72"/><stop offset="100%" stop-color="#ffaa55" stop-opacity="0"/></radialGradient>
          <radialGradient id="hud-pearl-core" cx="35%" cy="32%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="38%" stop-color="#ffd57a"/><stop offset="78%" stop-color="#ff8b66"/><stop offset="100%" stop-color="#c95b7a"/></radialGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#hud-pearl-glow)"/>
        <ellipse cx="32" cy="32" rx="23" ry="8.5" transform="rotate(-18 32 32)" fill="none" stroke="#fff3c4" stroke-width="1.8" stroke-opacity="0.82"/>
        <circle cx="32" cy="32" r="16" fill="url(#hud-pearl-core)" stroke="#fff7dc" stroke-width="1.4"/>
        <ellipse cx="26" cy="25" rx="5.5" ry="3.2" transform="rotate(-32 26 25)" fill="#ffffff" opacity="0.85"/>
      </svg>`,
      ringed: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="hud-ring-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ff7af0" stop-opacity="0.68"/><stop offset="100%" stop-color="#30f0ff" stop-opacity="0"/></radialGradient>
          <radialGradient id="hud-ring-core" cx="34%" cy="30%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="38%" stop-color="#ff76e8"/><stop offset="75%" stop-color="#58eaff"/><stop offset="100%" stop-color="#6b38cc"/></radialGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#hud-ring-glow)"/>
        <ellipse cx="32" cy="32" rx="26" ry="9" transform="rotate(-24 32 32)" fill="none" stroke="#ffadf6" stroke-width="3.2" stroke-opacity="0.9"/>
        <circle cx="32" cy="32" r="14.5" fill="url(#hud-ring-core)" stroke="#ffffff" stroke-width="1.3"/>
        <path d="M9.5 41.5 A26 9 -24 0 0 54.5 22.5" fill="none" stroke="#fff0fd" stroke-width="3.2" stroke-linecap="round"/>
        <ellipse cx="26.5" cy="26" rx="4.8" ry="2.8" transform="rotate(-30 26.5 26)" fill="#ffffff" opacity="0.88"/>
      </svg>`,
      crystal: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="hud-crys-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#9ee8ff" stop-opacity="0.7"/><stop offset="100%" stop-color="#4088c8" stop-opacity="0"/></radialGradient>
          <radialGradient id="hud-crys-core" cx="35%" cy="32%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#9ee9ff"/><stop offset="100%" stop-color="#3c73a8"/></radialGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#hud-crys-glow)"/>
        <circle cx="32" cy="32" r="14.5" fill="url(#hud-crys-core)"/>
        <polygon points="32,12 49,22 49,42 32,52 15,42 15,22" fill="none" stroke="#fff6d4" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M32 12 L24 32 L32 52 L40 32 Z M15 22 L49 22 M15 42 L49 42" fill="none" stroke="#d8f6ff" stroke-width="1.1" stroke-opacity="0.85"/>
        <polygon points="32,4 35,9 32,12 29,9" fill="#fff5cc"/>
        <polygon points="57,32 52,35 49,32 52,29" fill="#fff5cc"/>
        <polygon points="32,60 35,55 32,52 29,55" fill="#fff5cc"/>
        <polygon points="7,32 12,35 15,32 12,29" fill="#fff5cc"/>
      </svg>`,
      orbital: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="hud-orb-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#6af4ff" stop-opacity="0.65"/><stop offset="100%" stop-color="#2c4ec8" stop-opacity="0"/></radialGradient>
          <radialGradient id="hud-orb-core" cx="34%" cy="30%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="40%" stop-color="#6ae8ff"/><stop offset="85%" stop-color="#3757c8"/><stop offset="100%" stop-color="#19286e"/></radialGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#hud-orb-glow)"/>
        <ellipse cx="32" cy="32" rx="26" ry="9" transform="rotate(-28 32 32)" fill="none" stroke="#ffe49e" stroke-width="2.2"/>
        <ellipse cx="32" cy="32" rx="26" ry="9" transform="rotate(32 32 32)" fill="none" stroke="#7ef8ff" stroke-width="2.2"/>
        <circle cx="32" cy="32" r="13.5" fill="url(#hud-orb-core)" stroke="#dff9ff" stroke-width="1.3"/>
        <circle cx="53" cy="21" r="3.2" fill="#fff3c4"/>
        <circle cx="13" cy="20" r="2.8" fill="#8efbff"/>
        <ellipse cx="27" cy="27" rx="4.2" ry="2.4" transform="rotate(-30 27 27)" fill="#ffffff" opacity="0.82"/>
      </svg>`,
      ember: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="hud-emb-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ff9938" stop-opacity="0.78"/><stop offset="100%" stop-color="#c42608" stop-opacity="0"/></radialGradient>
          <radialGradient id="hud-emb-core" cx="36%" cy="32%" r="68%"><stop offset="0%" stop-color="#fffce0"/><stop offset="40%" stop-color="#ffc542"/><stop offset="80%" stop-color="#ff5a18"/><stop offset="100%" stop-color="#8c1608"/></radialGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#hud-emb-glow)"/>
        <g fill="#ffd46b" stroke="#fff3c2" stroke-width="0.7">
          <polygon points="32,4 35.5,16 28.5,16"/>
          <polygon points="32,60 35.5,48 28.5,48"/>
          <polygon points="56,18 46,27 42.5,21"/>
          <polygon points="8,46 18,37 21.5,43"/>
          <polygon points="56,46 42.5,43 46,37"/>
          <polygon points="8,18 21.5,21 18,27"/>
        </g>
        <circle cx="32" cy="32" r="14.5" fill="url(#hud-emb-core)" stroke="#ffe89c" stroke-width="1.5"/>
        <ellipse cx="27" cy="26.5" rx="4.6" ry="2.6" transform="rotate(-30 27 26.5)" fill="#ffffff" opacity="0.84"/>
      </svg>`,
      vortex: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="hud-vort-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffe966" stop-opacity="0.82"/><stop offset="60%" stop-color="#5efcff" stop-opacity="0.34"/><stop offset="100%" stop-color="#c44dff" stop-opacity="0"/></radialGradient>
          <radialGradient id="hud-vort-core" cx="36%" cy="32%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="42%" stop-color="#ffe959"/><stop offset="82%" stop-color="#ffaa22"/><stop offset="100%" stop-color="#d45800"/></radialGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#hud-vort-glow)"/>
        <ellipse cx="32" cy="32" rx="26" ry="9.5" transform="rotate(-30 32 32)" fill="none" stroke="#5efcff" stroke-width="2.2" stroke-opacity="0.92"/>
        <ellipse cx="32" cy="32" rx="25" ry="9.5" transform="rotate(30 32 32)" fill="none" stroke="#ffe85c" stroke-width="2.2" stroke-opacity="0.92"/>
        <circle cx="32" cy="32" r="13.5" fill="url(#hud-vort-core)" stroke="#fff9d6" stroke-width="1.5"/>
        <g fill="#fff8c4">
          <polygon points="32,4 35,10 32,14 29,10"/>
          <polygon points="32,60 35,54 32,50 29,54"/>
          <polygon points="60,32 54,35 50,32 54,29"/>
          <polygon points="4,32 10,35 14,32 10,29"/>
        </g>
        <ellipse cx="27" cy="27" rx="4.4" ry="2.5" transform="rotate(-30 27 27)" fill="#ffffff" opacity="0.88"/>
      </svg>`,
      seaPearl: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="hud-seap-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffe57a" stop-opacity="0.78"/><stop offset="62%" stop-color="#4ef5e6" stop-opacity="0.34"/><stop offset="100%" stop-color="#0d6e82" stop-opacity="0"/></radialGradient>
          <radialGradient id="hud-seap-core" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="42%" stop-color="#ffe785"/><stop offset="80%" stop-color="#ff945e"/><stop offset="100%" stop-color="#c44d7e"/></radialGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#hud-seap-glow)"/>
        <circle cx="32" cy="32" r="22" fill="none" stroke="#ffe896" stroke-width="2" stroke-opacity="0.9"/>
        <ellipse cx="32" cy="32" rx="25" ry="9" transform="rotate(-24 32 32)" fill="none" stroke="#62fff0" stroke-width="1.9" stroke-opacity="0.88"/>
        <circle cx="32" cy="32" r="13.5" fill="url(#hud-seap-core)" stroke="#fff8d6" stroke-width="1.4"/>
        <g fill="#fff5cc">
          <circle cx="32" cy="10" r="2.7"/><circle cx="51" cy="21" r="2.7"/><circle cx="51" cy="43" r="2.7"/>
          <circle cx="32" cy="54" r="2.7"/><circle cx="13" cy="43" r="2.7"/><circle cx="13" cy="21" r="2.7"/>
        </g>
        <ellipse cx="26.5" cy="26" rx="4.4" ry="2.6" transform="rotate(-30 26.5 26)" fill="#ffffff" opacity="0.88"/>
      </svg>`,
      starlight: `<svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="hud-star-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff8d6" stop-opacity="0.82"/><stop offset="100%" stop-color="#a8e8ff" stop-opacity="0"/></radialGradient>
          <radialGradient id="hud-star-core" cx="36%" cy="32%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#fff4c4"/><stop offset="100%" stop-color="#a6e6ff"/></radialGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="url(#hud-star-glow)"/>
        <circle cx="32" cy="32" r="23" fill="none" stroke="#fff4c4" stroke-width="1.8" stroke-opacity="0.88"/>
        <ellipse cx="32" cy="32" rx="25" ry="9.5" transform="rotate(-22 32 32)" fill="none" stroke="#d4fbff" stroke-width="1.8" stroke-opacity="0.82"/>
        <circle cx="32" cy="32" r="13.5" fill="url(#hud-star-core)" stroke="#ffffff" stroke-width="1.5"/>
        <g fill="#ffffff">
          <circle cx="32" cy="9" r="2.4"/><circle cx="32" cy="55" r="2.4"/>
          <circle cx="9" cy="32" r="2.4"/><circle cx="55" cy="32" r="2.4"/>
          <circle cx="16" cy="16" r="1.8"/><circle cx="48" cy="48" r="1.8"/>
          <circle cx="48" cy="16" r="1.8"/><circle cx="16" cy="48" r="1.8"/>
        </g>
      </svg>`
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
        btn.className = 'realm-chip' + (idx === state.levelIndex ? ' active' : '');
        btn.style.setProperty('--chip-accent', lvl.accentHex);
        btn.innerHTML = `<span class="chip-num">${lvl.numeral}</span><span class="chip-name">${lvl.name}</span>`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          onSelect(idx);
        });
        containerEl.appendChild(btn);
      });
    }

    function refreshRealmSelectors() {
      renderRealmButtons(dom.briefingRealmGrid, (idx) => {
        loadLevel(idx, { keepGrowth: false, flash: true, showBanner: false, evoSwoop: false });
        refreshRealmSelectors();
      });

      renderRealmButtons(dom.pauseRealmGrid, (idx) => {
        loadLevel(idx, { keepGrowth: true, flash: true, showBanner: true, evoSwoop: idx > 0 });
        resumeFromPause();
      });
    }

    function loadLevel(idx, options = {}) {
      const { keepGrowth = true, flash = true, showBanner = true, evoSwoop = false, onLoaded = null } = options;
      const clampedIdx = clamp(idx, 0, LEVELS.length - 1);
      const cfg = LEVELS[clampedIdx];
      state.levelIndex = clampedIdx;
      state.levelPops = 0;
      state.levelCrystals = 0;
      state.levelCompleted = false;
      state.riddlePassed = false;
      state.beamHitCooldown = 0;

      if (clampedIdx > state.unlockedStage) {
        state.unlockedStage = clampedIdx;
        persistSave();
      }

      if (!keepGrowth) {
        state.score = 0;
        state.realmEP.fill(0);
        state.enlightenment = 0;
        state.combo = 0;
        state.comboTimer = 0;
        state.growth = 0;
        state.tierIndex = 0;
        state.scale = 1.0;
        state.targetScale = 1.0;
        bubbles.setPlayerTier(0);
      }

      // Ensure the bird's growth tier can always pop this realm's Target Sphere type (zero softlocks)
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
        bird.setEvolutionStage(cfg.evolution.stage);
        sound.setLevelAudio(cfg.audio);
        applyLevelAccentTheme(cfg);
        renderTargetSpherePicture(cfg);
        placeBirdOnOpenOrbit();
        updateHUD(false, false);

        if (evoSwoop) {
          // Live 2.3s cinematic front-orbit metamorphosis burst showing off your newly evolved bird!
          state.evoShowcaseTimer = 2.3;
          const accentCol = new THREE.Color(cfg.accentHex);
          effects.spawnShockRing(state.pos, state.scale * 2.2, state.scale * 22, 0.9, accentCol, 0.95);
          effects.emitDroplets(state.pos, 48, accentCol, 14, 42, 1.25 * Math.sqrt(state.scale));
        }

        if (showBanner) {
          showBannerToast(
            `${cfg.numeral} · ${cfg.name.toUpperCase()}`,
            cfg.isWormhole
              ? `Collect ${cfg.objective.count} ${cfg.objective.targetIcon} ${cfg.objective.targetLabel} · Avoid Saucer Beams`
              : cfg.hasSeaCave
                ? `Clear all ${cfg.objective.count} ${cfg.objective.targetIcon} ${cfg.objective.targetLabel} · Explore the Sea Cave`
                : `Clear all ${cfg.objective.count} ${cfg.objective.targetIcon} ${cfg.objective.targetLabel}`
          );
        }
        if (typeof onLoaded === 'function') onLoaded();
      };

      if (flash) {
        dom.realmTransition.classList.add('active');
        setTimeout(() => {
          doLoad();
          requestAnimationFrame(() => dom.realmTransition.classList.remove('active'));
        }, 230);
      } else {
        doLoad();
      }
    }

    /* ========================================================================
       6. SCREEN NAVIGATION, PAUSE, INSPECT MODE & WISDOM CODEX
       ======================================================================== */
    function hideAllOverlays() {
      if (dom.welcomeScreen) dom.welcomeScreen.classList.add('hidden');
      dom.titleScreen.classList.add('hidden');
      dom.briefingScreen.classList.add('hidden');
      dom.pauseScreen.classList.add('hidden');
      dom.codexScreen.classList.add('hidden');
      dom.levelCompleteScreen.classList.add('hidden');
      if (dom.enlightenmentScreen) dom.enlightenmentScreen.classList.add('hidden');
      dom.inspectBar.classList.add('hidden');
      dom.wayfinder.style.opacity = '0';
      dom.flightReticle.style.opacity = '0';
    }

    function openBriefing(returnMode = 'title') {
      state.briefingReturnMode = returnMode;
      state.mode = 'briefing';
      hideAllOverlays();
      dom.hud.classList.remove('visible');
      dom.aimCursor.style.opacity = '0';
      dom.speedVignette.style.opacity = '0';
      dom.briefingScreen.classList.remove('hidden');

      dom.briefingStartBtn.textContent = returnMode === 'paused' || state.hasPlayedOnce ? 'Resume' : 'Fly';
      dom.briefingBackBtn.textContent = 'Back';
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

      // Reset mouse steering cleanly on launch so clicking Play/Fly never jerks the bird off-course
      mouse.active = false;
      mouse.blend = 0;
      dom.aimCursor.style.opacity = '0';

      hideAllOverlays();
      dom.hud.classList.add('visible');
      updateHUD(false, false);

      // Smooth calm launch at cruising speed with a gentle visual wingbeat (no sudden speed spike or nose jerk)
      state.speed = getCurrentTier().cruiseSpeed * state.speedMultiplier;
      state.flapTimer = 0.72;
      state.flapCooldown = 0.25;
      sound.playWingFlap(state.tierIndex);

      if (firstLaunch) {
        sound.playArchChime();
        const cfg = LEVELS[state.levelIndex];
        showBannerToast(
          `${cfg.numeral} · ${cfg.name.toUpperCase()}`,
          cfg.isWormhole
            ? `Collect ${cfg.objective.count} ${cfg.objective.targetIcon} ${cfg.objective.targetLabel} · Avoid Saucer Beams`
            : cfg.hasSeaCave
              ? `Clear all ${cfg.objective.count} ${cfg.objective.targetIcon} ${cfg.objective.targetLabel} · Explore the Sea Cave`
              : `Clear all ${cfg.objective.count} ${cfg.objective.targetIcon} ${cfg.objective.targetLabel}`
        );
      }
    }

    function pauseGame() {
      if (state.mode !== 'playing') return;
      state.mode = 'paused';
      sound.setPaused(true);
      keys.clear();
      mouse.active = false;
      mouse.blend = 0;
      dom.aimCursor.style.opacity = '0';
      dom.flightReticle.style.opacity = '0';
      dom.speedVignette.style.opacity = '0';
      dom.wayfinder.style.opacity = '0';

      const cfg = LEVELS[state.levelIndex];
      dom.pauseRealmTitle.textContent = `${cfg.numeral} · ${cfg.name}`;
      dom.pauseGoalStatus.textContent = formatObjectiveProgress(cfg);
      dom.pauseWisdomStatus.textContent = `✦ ${state.enlightenment.toLocaleString()} · ${getWisdomRank(state.enlightenment)}`;
      dom.pauseEvoStatus.textContent = cfg.evolution.formName;
      dom.pauseMuteBtn.textContent = sound.muted ? 'Unmute' : 'Mute';

      syncInvertToggleUI();
      syncMouseToggleUI();
      syncSpeedUI();
      syncFullscreenUI();
      refreshRealmSelectors();
      dom.pauseScreen.classList.remove('hidden');
    }

    function resumeFromPause() {
      if (!['paused', 'briefing', 'inspect', 'codex'].includes(state.mode)) return;
      // Restore bird's active level evolution stage if previewed another in Codex
      bird.setEvolutionStage(LEVELS[state.levelIndex].evolution.stage);
      state.mode = 'playing';
      mouse.active = false;
      mouse.blend = 0;
      dom.aimCursor.style.opacity = '0';
      sound.init();
      sound.setPaused(false);
      hideAllOverlays();
      dom.hud.classList.add('visible');
      clock.getDelta();
    }

    function openInspectMode() {
      state.mode = 'inspect';
      hideAllOverlays();
      dom.hud.classList.remove('visible');
      dom.inspectBar.classList.remove('hidden');
      orbitCam.yaw = state.yaw + Math.PI - 0.55;
      orbitCam.pitch = 0.16;
      orbitCam.dist = 11.5 * Math.pow(state.scale, 0.85);
    }

    function openCodex(returnMode) {
      state.codexReturnMode = returnMode;
      state.codexPreviewStage = LEVELS[state.levelIndex].evolution.stage;
      state.mode = 'codex';
      hideAllOverlays();
      dom.hud.classList.remove('visible');
      dom.aimCursor.style.opacity = '0';
      dom.speedVignette.style.opacity = '0';

      orbitCam.yaw = state.yaw + Math.PI - 0.52;
      orbitCam.pitch = 0.14;
      orbitCam.dist = 10.5 * Math.pow(state.scale, 0.85);

      renderCodex();
      dom.codexScreen.classList.remove('hidden');
    }

    function renderCodex() {
      // Filter out any legacy 0-point tags so Collected Insights strictly holds real wisdom from passed riddles
      const validInsights = saveData.insights.filter((name) => INSIGHT_CATALOG.has(name));
      if (validInsights.length !== saveData.insights.length) {
        saveData.insights = validInsights;
        persistSave();
      }

      const bestEP = Math.min(ENLIGHTENMENT_MAX, Math.max(saveData.enlightenment, state.enlightenment));
      dom.codexRank.textContent = getWisdomRank(bestEP);
      dom.codexEp.textContent = `✦ ${bestEP} / ${ENLIGHTENMENT_MAX}`;
      dom.codexCount.textContent = `${validInsights.length}`;

      dom.codexEvoList.innerHTML = '';
      LEVELS.forEach((lvl) => {
        const s = lvl.evolution.stage;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'codex-evo-btn' + (s === state.codexPreviewStage ? ' active' : '');
        const tag = s <= state.unlockedStage ? lvl.themeTag : 'Preview';
        btn.innerHTML = `<strong>${lvl.numeral} · ${lvl.evolution.formName}</strong><span>${tag}</span>`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.codexPreviewStage = s;
          bird.setEvolutionStage(s);
          effects.spawnShockRing(state.pos, state.scale * 1.5, state.scale * 10, 0.5, new THREE.Color(lvl.accentHex), 0.75);
          renderCodex();
        });
        dom.codexEvoList.appendChild(btn);
      });

      dom.codexInsights.innerHTML = '';
      if (validInsights.length === 0) {
        dom.codexInsights.innerHTML =
          '<span class="insight-empty">Give good or reasonable answers to the Buddha’s riddles to collect their wisdom here.</span>';
      } else {
        validInsights.forEach((name) => {
          const entry = INSIGHT_CATALOG.get(name);
          const card = document.createElement('div');
          card.className = 'insight-card';
          card.style.setProperty('--insight-accent', entry.accentHex);
          const stars = entry.ep >= 2 ? '✦✦' : '✦';
          card.innerHTML = `
            <div class="insight-card-head">
              <span class="insight-card-title">✦ ${entry.insight}</span>
              <span class="insight-card-meta">${entry.realmNumeral} · ${entry.realmName} · ${stars}</span>
            </div>
            <div class="insight-card-quote">“${entry.reflection}”</div>
          `;
          dom.codexInsights.appendChild(card);
        });
      }
    }

    function closeCodex() {
      bird.setEvolutionStage(LEVELS[state.levelIndex].evolution.stage);
      if (state.codexReturnMode === 'paused') {
        state.mode = 'paused';
        hideAllOverlays();
        dom.pauseScreen.classList.remove('hidden');
      } else if (state.codexReturnMode === 'enlightenment') {
        state.mode = 'enlightenment';
        hideAllOverlays();
        if (dom.enlightenmentScreen) dom.enlightenmentScreen.classList.remove('hidden');
      } else {
        returnToTitle();
      }
    }

    function returnToTitle() {
      bird.setEvolutionStage(LEVELS[state.levelIndex].evolution.stage);
      state.mode = 'title';
      state.enlightenmentFanfareTimer = 0;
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

    function openLevelCompleteOverlay() {
      state.mode = 'levelComplete';
      state.levelCompleted = true;
      keys.clear();
      mouse.active = false;
      mouse.blend = 0;
      dom.aimCursor.style.opacity = '0';
      dom.flightReticle.style.opacity = '0';
      dom.speedVignette.style.opacity = '0';
      dom.wayfinder.style.opacity = '0';
      sound.playLevelComplete();

      const cur = LEVELS[state.levelIndex];
      const hasNext = state.levelIndex < LEVELS.length - 1;
      const next = hasNext ? LEVELS[state.levelIndex + 1] : LEVELS[0];

      // Rotate between each realm's Zen riddles across visits and shuffle choice order
      const visitIdx = saveData.riddleCounts[state.levelIndex] || 0;
      const con = cur.conundrums[visitIdx % cur.conundrums.length];
      const shuffledChoices = con.choices.slice();
      for (let i = shuffledChoices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = shuffledChoices[i];
        shuffledChoices[i] = shuffledChoices[j];
        shuffledChoices[j] = tmp;
      }

      dom.completeRealmDone.textContent = `${cur.numeral} · ${cur.name}`;
      dom.conundrumQuestion.textContent = `“${con.question}”`;
      dom.conundrumShell.classList.remove('answered');
      dom.outcomeVerdict.className = 'outcome-verdict hidden';
      if (dom.buddhaPortraitRing) dom.buddhaPortraitRing.classList.remove('answered');

      dom.conundrumOutcome.classList.add('hidden');
      dom.conundrumChoices.innerHTML = '';

      const letters = ['I', 'II', 'III'];
      shuffledChoices.forEach((choice, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'choice-btn';
        btn.innerHTML = `<span class="choice-letter">${letters[idx]}</span><span>${choice.label}</span>`;

        btn.addEventListener('click', (e) => {
          e.stopPropagation();

          const earnedEP = choice.ep; // 2 (good), 1 (reasonable), or 0 (must try again to progress)
          const passed = earnedEP >= 1;
          state.riddlePassed = passed;

          if (passed) {
            if (!saveData.solvedTitles.includes(con.title)) saveData.solvedTitles.push(con.title);
            if (!saveData.insights.includes(choice.insight)) saveData.insights.push(choice.insight);
          }
          saveData.riddleCounts[state.levelIndex] = visitIdx + 1;

          const prevEP = state.enlightenment;
          addEnlightenment(earnedEP, state.levelIndex);
          if (passed && hasNext) state.unlockedStage = Math.max(state.unlockedStage, state.levelIndex + 1);
          persistSave();

          // GRAND ENLIGHTENMENT FINALE FANFARE when Realm VI's final Buddha riddle is passed!
          if (passed && !hasNext) {
            openEnlightenmentFinale(earnedEP);
            return;
          }

          if (passed) {
            const reachedFullEP = prevEP < ENLIGHTENMENT_MAX && state.enlightenment >= ENLIGHTENMENT_MAX;
            if (reachedFullEP) {
              sound.playEnlightenmentFanfare();
              state.enlightenmentFanfareTimer = Math.max(state.enlightenmentFanfareTimer, 7.5);
              state.fanfareWaveTimer = 0.1;
              showBannerToast('ENLIGHTENMENT AWAKENED', `${state.enlightenment} / ${ENLIGHTENMENT_MAX} ✦ · Peak Wisdom Reached`);
            } else {
              sound.playWisdomChime(earnedEP === 2);
            }
            const accentCol = new THREE.Color(cur.accentHex);
            effects.spawnShockRing(state.pos, state.scale * 2.5, state.scale * 24, 0.9, accentCol, 0.95);
            effects.emitDroplets(state.pos, earnedEP === 2 ? 42 : 24, accentCol, 16, 48, 1.35);
          }

          // Encouraging yet unmistakable Buddha verdict (good = 2, reasonable = 1, not yet = 0)
          const verdictTitle =
            earnedEP === 2 ? 'Well done' : earnedEP === 1 ? 'A reasonable answer' : 'Not quite yet';
          const buddhaGuidance =
            earnedEP === 2
              ? 'You are progressing well on the path.'
              : earnedEP === 1
                ? 'You are on the right track — look a little deeper and greater stillness awaits.'
                : 'Keep flying with an open heart — you still have much to learn, or unlearn. Give a good or reasonable answer to progress.';

          dom.conundrumShell.classList.add('answered');
          dom.outcomeVerdict.textContent = verdictTitle;
          dom.outcomeVerdict.className = `outcome-verdict ep-${earnedEP}`;

          dom.outcomeScoreRow.className = `outcome-score-row ep-${earnedEP}`;
          dom.outcomePips.textContent = earnedEP === 2 ? '✦ ✦' : earnedEP === 1 ? '✦ ◇' : '◇ ◇';
          dom.outcomeEpBadge.textContent =
            earnedEP === 2
              ? '+2 Enlightenment Points'
              : earnedEP === 1
                ? '+1 Enlightenment Point'
                : '0 Enlightenment Points';
          dom.outcomeReflection.textContent = buddhaGuidance;
          dom.outcomeRankLine.textContent = passed
            ? `Insight gained: ✦ ${choice.insight} · ${state.enlightenment} / ${ENLIGHTENMENT_MAX} Points`
            : `Enlightenment Points: ${state.enlightenment} / ${ENLIGHTENMENT_MAX}`;

          if (passed) {
            dom.completeStayBtn.textContent = 'Stay';
            dom.completeNextBtn.textContent = `${next.numeral} · ${next.name} →`;
          } else {
            dom.completeStayBtn.textContent = 'Replay Realm';
            dom.completeNextBtn.textContent = 'Try Another Riddle';
          }

          if (dom.buddhaPortraitRing) dom.buddhaPortraitRing.classList.toggle('answered', passed);
          dom.conundrumOutcome.classList.remove('hidden');
        });

        dom.conundrumChoices.appendChild(btn);
      });

      dom.levelCompleteScreen.classList.remove('hidden');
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
      effects.spawnShockRing(center, sc * 1.4, sc * (isGrand ? 24 : 16), isGrand ? 0.95 : 0.65, colB, 0.88);
      effects.emitDroplets(center, isGrand ? 78 : 44, colA, 16, isGrand ? 64 : 46, (isGrand ? 1.55 : 1.2) * Math.sqrt(sc));
      effects.emitCrystalShards(center, isGrand ? 26 : 12, colB, sc * 3.2);
    }

    function populateEnlightenmentPetals() {
      if (!dom.enlightenmentPetals) return;
      dom.enlightenmentPetals.innerHTML = '';
      const palette = ['#ffe494', '#fff8dc', '#a8f6ff', '#ffd0ec', '#ffcb6b'];
      for (let i = 0; i < 34; i++) {
        const el = document.createElement('span');
        el.className = 'light-petal';
        const size = 6 + (i % 5) * 2.5;
        el.style.width = `${size}px`;
        el.style.height = `${size * 1.35}px`;
        el.style.left = `${(i / 34) * 98 + (Math.sin(i * 4.1) * 2)}%`;
        el.style.background = palette[i % palette.length];
        el.style.setProperty('--dur', `${5.2 + (i % 6) * 1.15}s`);
        el.style.setProperty('--delay', `${-(i * 0.37).toFixed(2)}s`);
        el.style.setProperty('--drift', `${((i % 2 === 0 ? 1 : -1) * (24 + (i % 5) * 14))}px`);
        dom.enlightenmentPetals.appendChild(el);
      }
    }

    function openEnlightenmentFinale(earnedEP) {
      state.mode = 'enlightenment';
      state.enlightenmentFanfareTimer = 12.0;
      state.fanfareWaveTimer = 0.55;
      state.fanfareFlapTimer = 0.2;
      state.shakeTrauma = Math.max(state.shakeTrauma, 0.35);

      hideAllOverlays();
      dom.hud.classList.remove('visible');
      if (dom.enlightenmentGlow) dom.enlightenmentGlow.classList.add('active');

      // Majestic celestial fanfare symphony + triple grand opening sky burst!
      sound.playEnlightenmentFanfare();
      spawnFanfareFirework(state.pos, true);
      effects.spawnShockRing(state.pos, state.scale * 1.0, state.scale * 44, 1.5, new THREE.Color(0xfff5cf), 0.98);
      state.flapTimer = 1.0;

      const isSupreme = state.enlightenment >= ENLIGHTENMENT_MAX;
      const rank = getWisdomRank(state.enlightenment);
      const pct = clamp((state.enlightenment / ENLIGHTENMENT_MAX) * 100, 0, 100);

      dom.enlightenmentTitle.textContent = isSupreme ? 'Supreme Enlightenment' : 'Enlightenment Attained';
      dom.enlightenmentRiddlePill.className = `outcome-score-row ep-${earnedEP}`;
      dom.enlightenmentPips.textContent = earnedEP === 2 ? '✦ ✦' : '✦ ◇';
      dom.enlightenmentEpDelta.textContent =
        earnedEP === 2 ? '+2 Enlightenment Points' : '+1 Enlightenment Point';
      dom.enlightenmentBlessing.textContent = isSupreme
        ? 'You have cleared all eight realms and answered with luminous clarity. Wing, wind, and boundless sky move as one.'
        : 'You have crossed all eight realms and passed every trial of the Buddha. The open sky welcomes your awakened wings.';
      dom.enlightenmentFinalRank.textContent = 'Enlightenment Points';
      dom.enlightenmentFinalCount.textContent = `${state.enlightenment} / ${ENLIGHTENMENT_MAX} Points`;
      dom.enlightenmentStatEp.textContent = `✦ ${state.enlightenment} / ${ENLIGHTENMENT_MAX}`;
      if (dom.enlightenmentStatRank) dom.enlightenmentStatRank.textContent = rank;

      populateEnlightenmentPetals();
      dom.enlightenmentFinalFill.classList.toggle('awakened-glow', isSupreme);
      dom.enlightenmentFinalFill.style.width = '0%';
      dom.enlightenmentScreen.classList.remove('hidden');

      // Smooth celebratory fill sweep of the final Enlightenment bar
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          dom.enlightenmentFinalFill.style.width = `${pct.toFixed(1)}%`;
        });
      });
    }

    /* ========================================================================
       7. SETTINGS SYNC & BUTTON HANDLERS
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
        } catch {
          // Ignore browser restrictions if fullscreen isn't allowed
        }
      }
    }

    function exitFullscreen() {
      if (!isFullscreen()) return;
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (typeof ex === 'function') {
        try {
          const p = ex.call(document);
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch {
          // Ignore exit errors
        }
      }
    }

    function ensureDefaultFullscreen() {
      if (state.wantsFullscreen && !isFullscreen()) {
        enterFullscreen();
      }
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

    function acceptBuddhaInvitation() {
      ensureDefaultFullscreen();
      sound.init();
      sound.playBuddhaBlessing();
      openBriefing('title');
    }

    if (dom.welcomeReadyBtn) {
      dom.welcomeReadyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        acceptBuddhaInvitation();
      });
    }
    if (dom.welcomeLaterBtn) {
      dom.welcomeLaterBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        returnToTitle();
      });
    }

    dom.titlePlayBtn.addEventListener('click', (e) => { e.stopPropagation(); ensureDefaultFullscreen(); sound.init(); if (!state.seenBriefing) openBriefing('title'); else beginPlaying(); });
    dom.titleRulesBtn.addEventListener('click', (e) => { e.stopPropagation(); ensureDefaultFullscreen(); openBriefing('title'); });
    dom.titleCodexBtn.addEventListener('click', (e) => { e.stopPropagation(); ensureDefaultFullscreen(); openCodex('title'); });

    dom.briefingStartBtn.addEventListener('click', (e) => { e.stopPropagation(); ensureDefaultFullscreen(); if (state.briefingReturnMode === 'paused') resumeFromPause(); else beginPlaying(); });
    dom.briefingBackBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.briefingReturnMode === 'paused') {
        state.mode = 'paused';
        dom.briefingScreen.classList.add('hidden');
        dom.pauseScreen.classList.remove('hidden');
      } else {
        returnToTitle();
      }
    });

    if (dom.fullscreenBtn) {
      dom.fullscreenBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleFullscreen(); });
    }
    dom.pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); pauseGame(); });
    dom.pauseResumeBtn.addEventListener('click', (e) => { e.stopPropagation(); ensureDefaultFullscreen(); resumeFromPause(); });
    dom.pauseInspectBtn.addEventListener('click', (e) => { e.stopPropagation(); openInspectMode(); });
    dom.pauseCodexBtn.addEventListener('click', (e) => { e.stopPropagation(); openCodex('paused'); });
    dom.pauseRulesBtn.addEventListener('click', (e) => { e.stopPropagation(); openBriefing('paused'); });
    dom.pauseRestartBtn.addEventListener('click', (e) => { e.stopPropagation(); loadLevel(state.levelIndex, { keepGrowth: true, flash: true, showBanner: true }); resumeFromPause(); });
    if (dom.pauseFullscreenBtn) {
      dom.pauseFullscreenBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleFullscreen(); });
    }
    dom.pauseMuteBtn.addEventListener('click', (e) => { e.stopPropagation(); sound.init(); dom.pauseMuteBtn.textContent = sound.toggleMute() ? 'Unmute' : 'Mute'; });
    dom.pauseTitleBtn.addEventListener('click', (e) => { e.stopPropagation(); returnToTitle(); });

    dom.inspectDoneBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.mode = 'paused';
      dom.inspectBar.classList.add('hidden');
      dom.pauseScreen.classList.remove('hidden');
    });

    dom.codexCloseBtn.addEventListener('click', (e) => { e.stopPropagation(); closeCodex(); });
    dom.codexResetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.realmEP.fill(0);
      state.enlightenment = 0;
      state.unlockedStage = 0;
      saveData.enlightenment = 0;
      saveData.bestScore = 0;
      saveData.unlockedStage = 0;
      saveData.insights = [];
      saveData.solvedTitles = [];
      saveData.riddleCounts = [0, 0, 0, 0, 0, 0, 0, 0];
      persistSave();
      updateHUD(false, false);
      renderCodex();
    });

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
        duration: 2.55,
        nextIdx,
        transformed: false,
        finishing: false
      };

      // Begin the harmonic audio motif shift immediately so it crests right at the feather burst (t = 0.95s)
      sound.playAscensionShift(curCfg.audio, nextCfg.audio);
    }

    dom.completeNextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!state.riddlePassed) {
        // Must give a good (2) or reasonable (1) answer to progress — present another riddle!
        openLevelCompleteOverlay();
        return;
      }
      const nextIdx = state.levelIndex < LEVELS.length - 1 ? state.levelIndex + 1 : 0;
      startAscensionSequence(nextIdx);
    });

    dom.completeStayBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hideAllOverlays();
      dom.hud.classList.add('visible');
      state.mode = 'playing';
      state.playTransition = 0;
      if (!state.riddlePassed) {
        loadLevel(state.levelIndex, { keepGrowth: true, flash: true, showBanner: true, evoSwoop: false });
      }
    });

    if (dom.enlightenmentSoarBtn) {
      dom.enlightenmentSoarBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        hideAllOverlays();
        dom.hud.classList.add('visible');
        state.mode = 'playing';
        state.playTransition = 0.2;
        state.enlightenmentFanfareTimer = Math.max(state.enlightenmentFanfareTimer, 8.0);
        state.fanfareWaveTimer = 0.25;
        spawnFanfareFirework(state.pos, true);
        updateHUD(false, false);
      });
    }

    if (dom.enlightenmentCodexBtn) {
      dom.enlightenmentCodexBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openCodex('enlightenment');
      });
    }

    if (dom.enlightenmentNewBtn) {
      dom.enlightenmentNewBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.enlightenmentFanfareTimer = 0;
        if (dom.enlightenmentGlow) dom.enlightenmentGlow.classList.remove('active');
        hideAllOverlays();
        dom.hud.classList.add('visible');
        state.mode = 'playing';
        state.playTransition = 0;
        loadLevel(0, { keepGrowth: false, flash: true, showBanner: true, evoSwoop: false });
      });
    }

    /* ========================================================================
       8. INPUT HANDLING (KEYBOARD, MOUSE, BARREL ROLL, ORBIT DRAG & GAMEPAD)
       ======================================================================== */
    const keys = new Set();
    const mouse = { nx: 0, ny: 0, lastX: 0, lastY: 0, active: false, blend: 0 };

    function triggerBarrelRoll(dir) {
      if (state.barrelCooldown > 0 || state.barrelTimer > 0) return;
      state.barrelDir = dir; // +1 left spin, -1 right spin
      state.barrelTimer = 1.0;
      state.barrelCooldown = 0.78;
      state.speed = Math.min(state.speed + 14 * state.speedMultiplier, getCurrentTier().maxSpeed * 1.18 * state.speedMultiplier);
      state.boostFov = Math.max(state.boostFov, 6.0);
      sound.playBarrelRoll();
      effects.emitDroplets(state.pos, 18, getCurrentTier().trailColor, 8, 26, 0.85 * Math.sqrt(state.scale));

      // Barrel roll sweeps nearby target spheres cleanly into your wings!
      const sweepR = 13.5 * state.scale;
      for (let i = 0; i < bubbles.bubbles.length; i++) {
        const b = bubbles.bubbles[i];
        if (!b.alive) continue;
        const dist = b.group.position.distanceTo(state.pos);
        if (dist < sweepR + b.radius && b.isTarget) {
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
        if (state.mode === 'inspect') {
          state.mode = 'paused';
          dom.inspectBar.classList.add('hidden');
          dom.pauseScreen.classList.remove('hidden');
          return;
        }
        if (state.mode === 'codex') { closeCodex(); return; }
        if (state.mode === 'briefing' && state.briefingReturnMode === 'paused') {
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
        if (e.code === 'Space' && !e.repeat) {
          triggerWingFlap();
        }
        if (!wasHeld) {
          if (e.code === 'KeyQ') triggerBarrelRoll(1);
          else if (e.code === 'KeyE') triggerBarrelRoll(-1);
        }
      } else if (state.mode === 'welcome' && (e.code === 'Space' || e.code === 'Enter')) {
        acceptBuddhaInvitation();
      } else if (state.mode === 'briefing' && (e.code === 'Space' || e.code === 'Enter')) {
        ensureDefaultFullscreen();
        if (state.briefingReturnMode === 'paused') resumeFromPause();
        else beginPlaying();
      }
    });

    window.addEventListener('keyup', (e) => keys.delete(e.code));

    window.addEventListener('mousemove', (e) => {
      if (orbitCam.dragging && (state.mode === 'inspect' || state.mode === 'codex')) {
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
        // Require deliberate mouse motion (>16px) to wake mouse steering after keyboard / buttons
        if (mouse.active || moveDist > 16) {
          mouse.active = true;
          mouse.lastX = e.clientX;
          mouse.lastY = e.clientY;
          const inNeutral = Math.hypot(mouse.nx, mouse.ny) <= 0.13;
          dom.aimCursor.classList.toggle('neutral', inNeutral);
          dom.aimCursor.style.opacity = inNeutral ? '0.45' : '0.78';
          dom.aimCursor.style.transform = `translate(${e.clientX - window.innerWidth * 0.5}px, ${e.clientY - window.innerHeight * 0.5}px)`;
        }
      } else {
        mouse.lastX = e.clientX;
        mouse.lastY = e.clientY;
      }
    });

    window.addEventListener('mousedown', (e) => {
      if ((state.mode === 'inspect' || state.mode === 'codex') && e.button === 0) {
        if (e.target === renderer.domElement || e.target === dom.codexScreen) {
          orbitCam.dragging = true;
          orbitCam.lastX = e.clientX;
          orbitCam.lastY = e.clientY;
        }
      }
    });

    window.addEventListener('mouseup', () => { orbitCam.dragging = false; });

    window.addEventListener('wheel', (e) => {
      if (state.mode === 'inspect' || state.mode === 'codex') {
        orbitCam.dist = clamp(orbitCam.dist + e.deltaY * 0.012, 5.5 * state.scale, 28 * state.scale);
      }
    }, { passive: true });

    window.addEventListener('mouseleave', () => {
      orbitCam.dragging = false;
      mouse.active = false;
      mouse.blend = 0;
      dom.aimCursor.style.opacity = '0';
    });

    renderer.domElement.addEventListener('mousedown', (e) => {
      if (state.mode === 'playing' && e.button === 0) {
        triggerWingFlap();
      }
    });

    // Native Browser Gamepad API polling
    const gpPrev = { flap: false, pause: false, lb: false, rb: false };
    function pollGamepad() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const gp = pads && pads[0];
      if (!gp) return null;

      const dead = (v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86);
      const lx = dead(gp.axes[0] || 0);
      const ly = dead(gp.axes[1] || 0);
      const flapBtn = Boolean(gp.buttons[0] && gp.buttons[0].pressed);
      const lbBtn = Boolean(gp.buttons[4] && gp.buttons[4].pressed);
      const rbBtn = Boolean(gp.buttons[5] && gp.buttons[5].pressed);
      const diveBtn = Boolean((gp.buttons[6] && gp.buttons[6].value > 0.25) || (gp.buttons[7] && gp.buttons[7].value > 0.25));
      const pauseBtn = Boolean(gp.buttons[9] && gp.buttons[9].pressed);

      if (pauseBtn && !gpPrev.pause) {
        if (state.mode === 'playing') pauseGame();
        else if (state.mode === 'paused') resumeFromPause();
      }
      if (state.mode === 'playing') {
        if (flapBtn && !gpPrev.flap) triggerWingFlap();
        if (lbBtn && !gpPrev.lb) triggerBarrelRoll(1);
        if (rbBtn && !gpPrev.rb) triggerBarrelRoll(-1);
      }

      gpPrev.flap = flapBtn;
      gpPrev.pause = pauseBtn;
      gpPrev.lb = lbBtn;
      gpPrev.rb = rbBtn;

      return { yaw: -lx, pitch: (state.invertKeyboardY ? 1 : -1) * ly, dive: diveBtn };
    }

    /* ========================================================================
       9. GROWTH, ENLIGHTENMENT, WIND GUSTS & SPHERE POP MECHANICS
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

    function formatObjectiveProgress(cfg) {
      const obj = cfg.objective;
      const p = Math.min(state.levelPops, obj.count);
      return `${obj.targetIcon} ${obj.targetShort} ${p}/${obj.count}`;
    }

    let scoreBumpTimeout = null;
    let epBumpTimeout = null;

    function addEnlightenment(amount, realmIdx = state.levelIndex) {
      if (amount <= 0) return;
      const idx = clamp(realmIdx, 0, state.realmEP.length - 1);
      state.realmEP[idx] = Math.max(state.realmEP[idx], clamp(amount, 0, 2));
      state.enlightenment = state.realmEP.reduce((sum, v) => sum + v, 0);
      if (dom.epMedallion) dom.epMedallion.classList.add('pulse');
      updateHUD(false, false);
      clearTimeout(epBumpTimeout);
      epBumpTimeout = setTimeout(() => {
        if (dom.epMedallion) dom.epMedallion.classList.remove('pulse');
      }, 240);
    }

    function updateHUD(bumpScore = false) {
      if (bumpScore) {
        if (dom.targetSpherePic) dom.targetSpherePic.classList.add('pulse');
        clearTimeout(scoreBumpTimeout);
        scoreBumpTimeout = setTimeout(() => {
          if (dom.targetSpherePic) dom.targetSpherePic.classList.remove('pulse');
        }, 180);
      }

      const cfg = LEVELS[state.levelIndex];
      const obj = cfg.objective;
      const cleared = Math.min(state.levelPops, obj.count);

      // Bar 1: Current realm's special Target Spheres completion
      dom.tierLabel.textContent = obj.targetLabel;
      const doneVerb = cfg.isWormhole ? 'Collected' : 'Cleared';
      dom.tierNext.textContent = state.levelCompleted
        ? (cfg.isWormhole ? `${obj.count} / ${obj.count} Collected` : 'All Cleared')
        : `${cleared} / ${obj.count} ${doneVerb}`;

      const pct = clamp((cleared / Math.max(1, obj.count)) * 100, 0, 100);
      dom.growthFill.style.width = `${pct.toFixed(1)}%`;
      dom.growthFill.classList.toggle('titan-glow', cleared >= obj.count);

      // Bar 2: Enlightenment Points earned across the eight realms (0..16 Points)
      if (dom.epBarFill) {
        const ep = state.enlightenment;
        const epPct = clamp((ep / ENLIGHTENMENT_MAX) * 100, 0, 100);
        const isAwakened = ep >= ENLIGHTENMENT_MAX;
        dom.epBarLabel.textContent = 'Enlightenment Points';
        dom.epBarCount.textContent = `${ep} / ${ENLIGHTENMENT_MAX} Points`;
        dom.epBarFill.style.width = `${epPct.toFixed(1)}%`;
        dom.epBarFill.classList.toggle('awakened-glow', isAwakened);
        if (dom.epMedallion) dom.epMedallion.classList.toggle('awakened', isAwakened);
      }
    }

    function showBannerToast(title, subtitle) {
      dom.tierBannerTitle.textContent = title;
      dom.tierBannerSub.textContent = subtitle;
      dom.tierBanner.classList.add('show');
      state.bannerTimer = 2.8;
    }

    function checkLevelObjective() {
      if (state.levelCompleted || state.mode !== 'playing') return;
      const obj = LEVELS[state.levelIndex].objective;
      if (state.levelPops >= obj.count) {
        persistSave();
        effects.spawnShockRing(state.pos, state.scale * 3, state.scale * 28, 1.0, new THREE.Color(LEVELS[state.levelIndex].accentHex), 0.95);
        effects.emitDroplets(state.pos, 52, new THREE.Color(LEVELS[state.levelIndex].accentHex), 18, 56, 1.4);
        openLevelCompleteOverlay();
      }
    }

    function addGrowthAndScore(basePoints, growthAmount, isCrystal = false) {
      state.combo = Math.min(state.combo + 1, 99);
      state.comboTimer = state.comboWindow;
      state.levelPops++;
      if (isCrystal) state.levelCrystals++;

      state.score += Math.round(basePoints * state.combo);
      state.growth += growthAmount;
      if (state.score > saveData.bestScore) saveData.bestScore = state.score;

      const info = computeScaleForGrowth(state.growth);
      state.targetScale = info.scale;

      if (info.tierIdx > state.tierIndex) {
        state.tierIndex = info.tierIdx;
        bubbles.setPlayerTier(state.tierIndex);
        const newTier = TIERS[state.tierIndex];

        persistSave();
        sound.playTierUpChime(state.tierIndex);
        showBannerToast(newTier.name.toUpperCase(), newTier.subtitle);

        effects.spawnShockRing(state.pos, state.scale * 3, state.scale * 24, 0.95, newTier.glowColor, 0.95);
        effects.spawnShockRing(state.pos, state.scale * 2, state.scale * 16, 0.72, new THREE.Color(0xffffff), 0.8);
        effects.emitDroplets(state.pos, 48, newTier.glowColor, 18, 52, 1.35 * Math.sqrt(state.scale));
        state.boostFov = Math.max(state.boostFov, 11);
        state.shakeTrauma = Math.max(state.shakeTrauma, 0.42);
      }

      updateHUD(true, true);
      checkLevelObjective();
    }

    const _worldUp = new THREE.Vector3(0, 1, 0);

    function triggerWindGust(origin, radius, strength = 1.0) {
      if (radius <= 0) return;
      const gustColor = state.tierIndex >= 2 ? new THREE.Color(0xb8faf4) : new THREE.Color(0xffe9b5);
      effects.emitDroplets(origin, 18, gustColor, 14, 34, 0.9 * Math.sqrt(state.scale));

      for (let i = 0; i < bubbles.bubbles.length; i++) {
        const b = bubbles.bubbles[i];
        if (!b.alive) continue;
        const dist = b.group.position.distanceTo(origin);
        if (dist < radius + b.radius) {
          if (b.isTarget) {
            if (dist < radius * 0.65 + b.radius) {
              popBubble(b, true);
            } else {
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
        if (d2 < bestD2 && d2 > 9) {
          bestD2 = d2;
          best = b;
        }
      }
      return best;
    }

    function popBubble(b, fromGust = false) {
      if (!b.alive) return;
      b.alive = false;
      const pos = b.group.position.clone();
      scene.remove(b.group);

      const birdVel = getForwardVector(state.yaw, state.pitch).multiplyScalar(state.speed);

      // Non-target background bubbles pop softly without scoring, combo, bar progress, or chime
      if (!b.isTarget) {
        sound.playAmbientBubblePop();
        effects.emitDroplets(pos, 7, b.color, 6, 15, 0.52, birdVel);
        return;
      }

      const style = b.style || 'pearl';
      const isHeavy = style === 'crystal' || style === 'ember' || style === 'starlight';
      const isMid = style === 'ringed' || style === 'orbital' || style === 'vortex' || style === 'seaPearl';

      if (isHeavy) {
        addGrowthAndScore(220, 48, true);
        sound.playCrystalShatter(state.combo);
        effects.emitCrystalShards(pos, 26, b.color, b.radius);
        effects.emitDroplets(pos, 52, b.color, 18, 52, 1.45, birdVel);
        effects.spawnShockRing(pos, b.radius * 0.65, b.radius * 4.4, 0.72, b.color, 0.95);
        effects.spawnShockRing(pos, b.radius * 0.4, b.radius * 3.0, 0.52, new THREE.Color(0xfff6d6), 0.88);
        state.shakeTrauma = Math.max(state.shakeTrauma, 0.65);
        state.boostFov = Math.max(state.boostFov, 9.5);
      } else if (isMid) {
        addGrowthAndScore(110, 26, false);
        sound.playBubblePop(state.combo, 1);
        effects.emitDroplets(pos, 30, b.color, 14, 38, 1.2, birdVel);
        effects.spawnShockRing(pos, b.radius * 0.7, b.radius * 3.8, 0.52, b.color, 0.88);
        effects.spawnShockRing(pos, b.radius * 0.4, b.radius * 2.4, 0.36, new THREE.Color(0xffffff), 0.75);
        state.shakeTrauma = Math.max(state.shakeTrauma, 0.22);
        state.boostFov = Math.max(state.boostFov, 4.5);
      } else {
        addGrowthAndScore(60, 16, false);
        sound.playBubblePop(state.combo, 0);
        effects.emitDroplets(pos, 18, b.color, 10, 28, 0.95, birdVel);
        effects.spawnShockRing(pos, b.radius * 0.7, b.radius * 3.5, 0.44, b.color, 0.84);
      }

      // Realm-specific Special Pop Mechanics (always linking to the next remaining Target Sphere!)
      const mech = LEVELS[state.levelIndex].mechanics;
      if (mech && (mech.type === 'chromaticEcho' || mech.type === 'resonance')) {
        const nearest = findNearestTargetBubble(pos, 260, b);
        if (nearest) {
          effects.spawnLightArc(pos, nearest.group.position, b.color, 1.25);
          if (mech.type === 'resonance') {
            const pull = state.pos.clone().sub(nearest.group.position).normalize();
            nearest.vel.addScaledVector(pull, 20);
          }
        }
      }
    }

    function triggerWingFlap(silentGust = false) {
      if (state.flapCooldown > 0) return;
      const tier = getCurrentTier();
      const spdMult = state.speedMultiplier;

      state.flapTimer = 1.0;
      state.flapCooldown = 0.42;
      state.speed = Math.min(state.speed + tier.boostBonus * 0.72 * spdMult, (tier.maxSpeed + 14) * spdMult);
      state.pitchVel += 0.08;
      state.boostFov = Math.max(state.boostFov, 6.5 + state.tierIndex * 1.2);

      sound.playWingFlap(state.tierIndex);
      effects.emitDroplets(state.pos, 8 + state.tierIndex * 3, tier.trailColor, 6, 18, 0.65 * Math.sqrt(state.scale));

      if (!silentGust && state.tierIndex >= 1) {
        triggerWindGust(state.pos, tier.gustRadius, 1.0);
      }
      if (!silentGust && state.tierIndex >= 3) {
        sound.playSonicPulse();
      }
    }

    /* ========================================================================
       10. FLIGHT SIMULATION, REALM PHYSICS, WAYFINDER, SUN GLARE & CAMERA
       ======================================================================== */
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
      const aligned = state.targetAligned;
      dom.flightReticle.classList.toggle('aligned', aligned);
      dom.flightReticle.style.opacity = aligned ? '0.82' : '0.38';
      dom.flightReticle.style.transform = `translate(${rx.toFixed(1)}px, ${ry.toFixed(1)}px) scale(${aligned ? 1.32 : 1})`;
    }

    function updateSunGlare() {
      const cfg = LEVELS[state.levelIndex];
      if (!cfg || cfg.isWormhole) {
        dom.sunGlare.style.opacity = '0';
        return;
      }
      const camFwd = new THREE.Vector3();
      camera.getWorldDirection(camFwd);
      const sunDot = camFwd.dot(cfg.sunDir);
      const glare = smoothstep(0.58, 0.98, sunDot) * (cfg.skyType === 'bleak' ? 0.35 : 0.92);

      if (glare > 0.01) {
        _projVec.copy(camera.position).addScaledVector(cfg.sunDir, 1000).project(camera);
        const sx = clamp((_projVec.x * 0.5 + 0.5) * 100, -10, 110);
        const sy = clamp((-_projVec.y * 0.5 + 0.5) * 100, -10, 110);
        dom.sunGlare.style.setProperty('--sun-x', `${sx.toFixed(1)}%`);
        dom.sunGlare.style.setProperty('--sun-y', `${sy.toFixed(1)}%`);
        dom.sunGlare.style.opacity = glare.toFixed(3);
      } else {
        dom.sunGlare.style.opacity = '0';
      }
    }

    function updateWayfinder() {
      if (state.mode !== 'playing' || state.levelCompleted) {
        dom.wayfinder.style.opacity = '0';
        return;
      }

      let target = null;
      let bestD2 = Infinity;
      let anyOnScreen = false;

      const isWormhole = Boolean(LEVELS[state.levelIndex] && LEVELS[state.levelIndex].isWormhole);
      for (let i = 0; i < bubbles.bubbles.length; i++) {
        const b = bubbles.bubbles[i];
        if (!b.alive || !b.isTarget) continue;
        if (isWormhole && b.group.position.z > state.pos.z - 12) continue;

        _projVec.copy(b.group.position).project(camera);
        if (_projVec.z < 1.0 && Math.abs(_projVec.x) < 0.84 && Math.abs(_projVec.y) < 0.8) {
          anyOnScreen = true;
          break;
        }

        const d2 = b.group.position.distanceToSquared(state.pos);
        if (d2 < bestD2) {
          bestD2 = d2;
          target = b;
        }
      }

      if (anyOnScreen || !target) {
        dom.wayfinder.style.opacity = '0';
        return;
      }

      _projVec.copy(target.group.position).project(camera);
      const inFront = _projVec.z < 1.0;

      let nx = _projVec.x;
      let ny = -_projVec.y;
      if (!inFront) { nx = -nx; ny = -ny; }
      const len = Math.max(0.0001, Math.hypot(nx, ny));
      nx /= len;
      ny /= len;

      const pad = 42;
      const halfW = window.innerWidth * 0.5 - pad;
      const halfH = window.innerHeight * 0.5 - pad;
      const tX = Math.abs(nx) > 0.001 ? halfW / Math.abs(nx) : 9999;
      const tY = Math.abs(ny) > 0.001 ? halfH / Math.abs(ny) : 9999;
      const distEdge = Math.min(tX, tY);

      const px = window.innerWidth * 0.5 + nx * distEdge;
      const py = window.innerHeight * 0.5 + ny * distEdge;
      const angleDeg = (Math.atan2(ny, nx) * 180) / Math.PI + 90;

      dom.wayfinder.style.opacity = '0.88';
      dom.wayfinder.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${angleDeg.toFixed(1)}deg)`;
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
        // Shift bird smoothly to the right half of screen in Codex mode!
        const camRight = new THREE.Vector3().subVectors(lookTarget, desiredPos).cross(_worldUp).normalize();
        lookTarget.addScaledVector(camRight, -dist * 0.22);
      }

      camState.pos.lerp(desiredPos, 1 - Math.exp(-8 * dt));
      camState.lookAt.lerp(lookTarget, 1 - Math.exp(-10 * dt));
      camState.up.lerp(_worldUp, 1 - Math.exp(-8 * dt)).normalize();
      camState.fov = damp(camState.fov, 50, 6, dt);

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

      if (state.flapTimer > 0) state.flapTimer = Math.max(0, state.flapTimer - dt * 2.15);
      if (state.barrelCooldown > 0) state.barrelCooldown = Math.max(0, state.barrelCooldown - dt);
      let barrelSpin = 0;
      if (state.barrelTimer > 0) {
        state.barrelTimer = Math.max(0, state.barrelTimer - dt * 1.75);
        const bt = 1 - state.barrelTimer;
        barrelSpin = state.barrelDir * smoothstep(0, 1, bt) * Math.PI * 2;
      }

      state.glideCycle += dt * (2.6 + clamp(state.speed / tier.cruiseSpeed, 0.5, 2.2) * 1.1);

      if (state.mode === 'codex') {
        // Gentle hovering display animation in Codex while user orbits 360° around bird!
        bird.root.position.copy(state.pos);
        bird.root.rotation.set(0.06, state.yaw, 0, 'YXZ');
        bird.updateAnimation(dt, elapsed, {
          tier,
          tierIndex: state.tierIndex,
          speed: tier.cruiseSpeed,
          flapTimer: 0,
          glideCycle: state.glideCycle,
          diveBlend: 0,
          yawVel: 0,
          pitchVel: 0,
          roll: 0,
          barrelSpin: 0
        });
        updateOrbitInspectCamera(dt, true);
        return;
      }

      if (state.mode === 'ascending' && state.ascension) {
        // Earned Realm-Completion Metamorphosis: short camera pull-back, feather/gust burst & audio motif shift before ascending!
        const asc = state.ascension;
        asc.elapsed += dt;
        const nextCfg = LEVELS[asc.nextIdx];

        // Bird climbs steadily upward in an open sky arc (or glides straight down the wormhole center)
        if (cfg.isWormhole) {
          state.yaw = damp(state.yaw, 0, 3.2, dt);
          state.pitch = damp(state.pitch, 0.04, 3.2, dt);
          state.roll = damp(state.roll, Math.sin(asc.elapsed * 2.4) * 0.16, 3.2, dt);
          state.yawVel = 0;
          state.pitchVel = 0;
          state.pos.x = damp(state.pos.x, 0, 1.8, dt);
          state.pos.y = damp(state.pos.y, 0, 1.8, dt);
        } else {
          state.yaw += 0.24 * dt;
          state.pitch = damp(state.pitch, 0.22, 3.2, dt);
          state.roll = damp(state.roll, -0.14, 3.2, dt);
          state.yawVel = 0.24;
          state.pitchVel = 0;
        }
        const climbSpeed = tier.cruiseSpeed * (asc.transformed ? 1.32 : 1.05) * state.speedMultiplier;
        state.speed = damp(state.speed, climbSpeed, 3.8, dt);
        const fwd = getForwardVector(state.yaw, state.pitch, _fwd);
        state.pos.addScaledVector(fwd, state.speed * dt);
        state.diveBlend = damp(state.diveBlend, 0, 5, dt);

        // Swirling wind-gust gathering wisps just before metamorphosis
        if (!asc.transformed && Math.random() < dt * 28) {
          const gatherCol = new THREE.Color(nextCfg.accentHex);
          effects.emitDroplets(state.pos, 2, gatherCol, 8, 22, 0.85 * Math.sqrt(state.scale));
        }

        // t = 0.95s: Earned live bird transformation + sculpted feather & wind-gust burst!
        if (!asc.transformed && asc.elapsed >= 0.95) {
          asc.transformed = true;
          bird.setEvolutionStage(nextCfg.evolution.stage);
          sound.setLevelAudio(nextCfg.audio);

          const curCol = new THREE.Color(cfg.accentHex);
          const nextCol = new THREE.Color(nextCfg.accentHex);
          const fwdVel = fwd.clone().multiplyScalar(state.speed);

          effects.emitFeatherBurst(state.pos, 46, curCol, nextCol, state.scale * 1.25, fwdVel);
          effects.spawnShockRing(state.pos, state.scale * 1.8, state.scale * 28, 0.95, nextCol, 0.96, fwd);
          effects.spawnShockRing(state.pos, state.scale * 1.4, state.scale * 22, 0.78, new THREE.Color(0xffffff), 0.9);
          effects.emitDroplets(state.pos, 58, nextCol, 14, 48, 1.3 * Math.sqrt(state.scale), fwdVel);

          state.flapTimer = 1.0;
          state.boostFov = 9.5;
          state.shakeTrauma = 0.38;
          showBannerToast(nextCfg.evolution.formName.toUpperCase(), nextCfg.evolution.visualSummary);
        }

        // Soft post-transformation wingbeat to show off newly evolved plumage & halos
        if (asc.transformed && asc.elapsed > 1.75 && state.flapTimer <= 0.05) {
          state.flapTimer = 0.82;
        }

        bird.root.position.copy(state.pos);
        bird.root.rotation.set(state.pitch, state.yaw, state.roll, 'YXZ');
        bird.updateAnimation(dt, elapsed, {
          tier,
          tierIndex: state.tierIndex,
          speed: state.speed,
          flapTimer: state.flapTimer,
          glideCycle: state.glideCycle,
          diveBlend: 0,
          yawVel: state.yawVel,
          pitchVel: 0,
          roll: state.roll,
          barrelSpin: 0
        });

        // Cinematic short camera pull-back & graceful 3/4 side sweep framing the metamorphosis
        const scaleFactor = Math.pow(state.scale, 0.88);
        const pullT = smoothstep(0.0, 0.95, asc.elapsed);
        const admireT = smoothstep(0.95, 2.35, asc.elapsed);
        const camDist = lerp(15.2, 24.6, pullT) * scaleFactor - admireT * 2.2 * scaleFactor;
        const side = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
        const sideOff = lerp(3.5, 11.2, pullT) * Math.cos(admireT * 0.55) * scaleFactor;
        const heightOff = lerp(4.0, 6.8, pullT) * scaleFactor;

        const camDesired = state.pos
          .clone()
          .addScaledVector(fwd, -camDist)
          .addScaledVector(side, sideOff)
          .add(new THREE.Vector3(0, heightOff, 0));
        const lookDesired = state.pos.clone().addScaledVector(fwd, 5.5 * scaleFactor);

        camState.pos.lerp(camDesired, 1 - Math.exp(-4.8 * dt));
        camState.lookAt.lerp(lookDesired, 1 - Math.exp(-7.0 * dt));
        camState.up.lerp(_worldUp, 1 - Math.exp(-5 * dt)).normalize();
        state.boostFov = damp(state.boostFov, 0, 3.2, dt);
        camState.fov = damp(camState.fov, 58 + pullT * 7.5 + state.boostFov, 5.0, dt);

        // Seamless ascension into the next realm once the transformation beat completes!
        if (!asc.finishing && asc.elapsed >= asc.duration) {
          asc.finishing = true;
          const targetIdx = asc.nextIdx;
          loadLevel(targetIdx, {
            keepGrowth: true,
            flash: true,
            showBanner: true,
            evoSwoop: false,
            onLoaded: () => {
              state.ascension = null;
              state.mode = 'playing';
              state.playTransition = 0.15;
              dom.hud.classList.add('visible');
            }
          });
        }
      } else if (state.mode !== 'playing') {
        // Autonomous graceful cinematic orbit (or hypnotic forward glide down the Phantasm Wormhole)
        state.speed = tier.cruiseSpeed * state.speedMultiplier;
        if (cfg.isWormhole) {
          state.pos.z -= state.speed * dt;
          const targetX = Math.sin(elapsed * 0.58) * 14;
          const targetY = Math.cos(elapsed * 0.44) * 10;
          const vx = (targetX - state.pos.x) * 2.2;
          const vy = (targetY - state.pos.y) * 2.2;
          state.pos.x += vx * dt;
          state.pos.y += vy * dt;
          const targetYaw = clamp(Math.atan2(-vx, state.speed), -0.45, 0.45);
          const targetPitch = clamp(Math.atan2(vy, state.speed), -0.35, 0.35);
          state.yaw = damp(state.yaw, targetYaw, 4.2, dt);
          state.pitch = damp(state.pitch, targetPitch, 4.2, dt);
          state.roll = damp(state.roll, clamp(-vx * 0.028, -0.45, 0.45), 4.0, dt);
          state.yawVel = 0;
          state.pitchVel = 0;
        } else {
          state.titleAngle += dt * 0.22;
          const nextPos = getTitleOrbitPos(state.titleAngle);
          const moveDir = nextPos.clone().sub(state.pos);
          if (moveDir.lengthSq() > 0.0001) {
            const targetYaw = Math.atan2(-moveDir.x, -moveDir.z);
            const targetPitch = Math.atan2(moveDir.y, Math.max(0.001, Math.hypot(moveDir.x, moveDir.z)));
            const dy = angleDelta(state.yaw, targetYaw);
            state.yaw += dy * clamp(dt * 4.5, 0, 1);
            state.pitch = damp(state.pitch, targetPitch, 4.5, dt);
            state.roll = damp(state.roll, clamp(dy * 6.5, -0.5, 0.5), 4.0, dt);
            state.yawVel = dy * 2.2;
            state.pitchVel = 0;
          }
          state.pos.copy(nextPos);
        }
        state.diveBlend = damp(state.diveBlend, 0, 5, dt);
        state.boostFov = damp(state.boostFov, 0, 4, dt);

        bird.root.position.copy(state.pos);
        bird.root.rotation.set(state.pitch, state.yaw, state.roll, 'YXZ');
        bird.updateAnimation(dt, elapsed, {
          tier,
          tierIndex: state.tierIndex,
          speed: state.speed,
          flapTimer: state.flapTimer,
          glideCycle: state.glideCycle,
          diveBlend: state.diveBlend,
          yawVel: state.yawVel,
          pitchVel: state.pitchVel,
          roll: state.roll,
          barrelSpin: 0
        });

        const fwd = getForwardVector(state.yaw, state.pitch, _fwd);
        const side = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
        const isCelebration = state.mode === 'enlightenment';
        if (isCelebration) {
          state.fanfareFlapTimer -= dt;
          if (state.fanfareFlapTimer <= 0) {
            state.fanfareFlapTimer = 2.1;
            state.flapTimer = 0.95;
          }
        }
        const camDist = (isCelebration ? 15.5 : 19) * Math.pow(state.scale, 0.85);
        const camDesired = isCelebration
          ? state.pos
              .clone()
              .addScaledVector(fwd, Math.sin(elapsed * 0.55) * camDist * 0.72 - camDist * 0.52)
              .addScaledVector(side, Math.cos(elapsed * 0.55) * camDist * 0.92)
              .add(new THREE.Vector3(0, 4.6 * Math.pow(state.scale, 0.78), 0))
          : state.pos
              .clone()
              .addScaledVector(fwd, -camDist)
              .addScaledVector(side, Math.sin(elapsed * 0.25) * 8 + 5.5)
              .add(new THREE.Vector3(0, 6.0 * Math.pow(state.scale, 0.78), 0));
        const lookDesired = isCelebration
          ? state.pos.clone().add(new THREE.Vector3(0, 1.4 * state.scale, 0))
          : state.pos.clone().addScaledVector(fwd, 13 * Math.pow(state.scale, 0.78));

        camState.pos.lerp(camDesired, 1 - Math.exp(-3.2 * dt));
        camState.lookAt.lerp(lookDesired, 1 - Math.exp(-4.5 * dt));
        camState.up.lerp(_worldUp, 1 - Math.exp(-4 * dt)).normalize();
        camState.fov = damp(camState.fov, isCelebration ? 60 : 56, 4, dt);
      } else {
        // Active Arcade Flight Controls (Keyboard + Mouse + Gamepad)
        state.playTransition = Math.min(1, state.playTransition + dt * 1.65);
        state.flapCooldown = Math.max(0, state.flapCooldown - dt);

        const isDiving = keys.has('ShiftLeft') || keys.has('ShiftRight') || Boolean(gp && gp.dive);
        state.diveBlend = damp(state.diveBlend, isDiving ? 1 : 0, 7.0, dt);

        let yawInput = 0;
        let pitchInput = 0;
        const pitchDir = state.invertKeyboardY ? -1 : 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) yawInput += 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) yawInput -= 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) pitchInput += pitchDir;
        if (keys.has('KeyS') || keys.has('ArrowDown')) pitchInput -= pitchDir;

        if (yawInput === 0 && pitchInput === 0 && gp && (gp.yaw !== 0 || gp.pitch !== 0)) {
          yawInput = gp.yaw;
          pitchInput = gp.pitch;
          mouse.active = false;
          mouse.blend = 0;
          dom.aimCursor.style.opacity = '0';
        } else if (yawInput === 0 && pitchInput === 0 && mouse.active && state.mouseSteerEnabled) {
          mouse.blend = Math.min(1, mouse.blend + dt * 3.6);
          const dist = Math.hypot(mouse.nx, mouse.ny);
          const deadzone = 0.13;
          if (dist > deadzone) {
            const mag = clamp((dist - deadzone) / (0.86 - deadzone), 0, 1);
            const curved = Math.pow(mag, 1.85) * mouse.blend;
            yawInput = -(mouse.nx / dist) * curved;
            pitchInput = -(mouse.ny / dist) * curved * 0.76;
          }
        } else {
          mouse.blend = Math.max(0, mouse.blend - dt * 5.0);
        }

        const targetYawRate = yawInput * tier.turnSpeed;
        const divePitchBias = isDiving ? -0.42 : 0;
        const targetPitchRate = (pitchInput + divePitchBias * 0.55) * tier.pitchSpeed;

        // Asymmetric damping: organic turn-in, snappy crisp lock-on when releasing controls (zero overshoot!)
        const yawLambda = Math.abs(yawInput) > 0.04 ? 7.2 : 13.5;
        const pitchLambda = Math.abs(pitchInput) > 0.04 || isDiving ? 7.5 : 14.0;
        state.yawVel = damp(state.yawVel, targetYawRate, yawLambda, dt);
        state.pitchVel = damp(state.pitchVel, targetPitchRate, pitchLambda, dt);

        state.yaw += state.yawVel * dt;
        state.pitch = clamp(state.pitch + state.pitchVel * dt, cfg.isWormhole ? -0.62 : -1.04, cfg.isWormhole ? 0.62 : 0.98);

        if (cfg.isWormhole) {
          // Strict forward-only steerable wormhole tunnel: never turns backward, gently re-centers heading
          state.yaw = clamp(state.yaw, -0.74, 0.74);
          if (Math.abs(yawInput) < 0.05) {
            state.yaw = damp(state.yaw, 0, 1.35, dt);
          }
        }

        // Hold chosen climb/descent angle briefly while lining up spheres before gently leveling
        if (Math.abs(pitchInput) > 0.05 || isDiving) {
          state.pitchHoldTimer = cfg.isWormhole ? 0.36 : 0.55;
        } else if (state.pitchHoldTimer > 0) {
          state.pitchHoldTimer = Math.max(0, state.pitchHoldTimer - dt);
        } else {
          state.pitch = damp(state.pitch, cfg.isWormhole ? 0 : 0.01, cfg.isWormhole ? 0.95 : 0.38 * mech.gravityScale, dt);
        }

        const targetRoll = clamp(state.yawVel * 0.42, -0.86, 0.86);
        state.roll = damp(state.roll, targetRoll, 6.4, dt);

        const spdMult = state.speedMultiplier;
        const effCruise = tier.cruiseSpeed * spdMult;
        const effMax = tier.maxSpeed * spdMult;
        const sinPitch = Math.sin(state.pitch);

        if (isDiving) {
          state.speed += (24 + Math.max(0, -sinPitch) * 48) * spdMult * dt;
          state.speed = Math.min(state.speed, effMax * 1.2);
        } else {
          state.speed += -sinPitch * 22 * mech.gravityScale * spdMult * dt;
          const dragRate = (state.speed > effCruise ? 0.62 : 1.7) * mech.dragScale;
          state.speed = damp(state.speed, effCruise, dragRate, dt);
          state.speed = clamp(state.speed, effCruise * 0.72, effMax * 1.22);
        }

        const fwd = getForwardVector(state.yaw, state.pitch, _fwd);
        state.pos.addScaledVector(fwd, state.speed * dt);

        // REALM-SPECIFIC MECHANIC 1: Thermal Updraft Columns (Sunlit Sanctuary & Crimson Caldera)
        for (let i = 0; i < world.thermals.length; i++) {
          const th = world.thermals[i];
          if (state.pos.y >= th.yMin && state.pos.y <= th.yMax) {
            const hd = Math.hypot(state.pos.x - th.x, state.pos.z - th.z);
            if (hd < th.radius + state.scale * 2.5) {
              const strength = 1 - smoothstep(0, th.radius + state.scale * 2.5, hd);
              state.pos.y += th.lift * (0.42 + strength * 0.68) * dt;
              state.pitch = damp(state.pitch, Math.max(state.pitch, 0.2), 2.2, dt);
              state.speed = Math.min(state.speed + 12 * dt, effMax * 1.15);
              sound.playThermalLift();
              if (Math.random() < dt * 16) {
                const col = new THREE.Color(mech.type === 'magmaThermals' ? 0xff9238 : 0xfff3b8);
                effects.emitDroplets(state.pos, 2, col, 4, 14, 0.7);
              }
            }
          }
        }

        // REALM-SPECIFIC MECHANIC 2: Living Storm Headwinds & Crosswinds (Ashen Bastion)
        if (mech.type === 'stormWinds' && world.stormGustStrength > 0.15) {
          const gustDot = fwd.dot(world.stormGustDir); // < 0 means flying INTO the headwind!
          state.pos.addScaledVector(world.stormGustDir, world.stormGustStrength * 7.5 * dt);
          if (gustDot < -0.25) {
            // Leaning into the headwind generates authentic upward lift & surge (echoing the riddle!)
            const headLift = (-gustDot) * world.stormGustStrength;
            state.pos.y += headLift * 14 * dt;
            state.speed = Math.min(state.speed + headLift * 18 * dt, effMax * 1.16);
          }
        }

        // REALM-SPECIFIC MECHANIC 3: Low-G Orbital Slingshot near Asteroids (Saturnine Drift)
        if (mech.type === 'lowGravity') {
          for (let i = 0; i < world.islandColliders.length; i++) {
            const c = world.islandColliders[i];
            const d = Math.hypot(state.pos.x - c.x, state.pos.y - c.y, state.pos.z - c.z);
            if (d > c.rx + 4 && d < c.rx + 26) {
              state.speed = Math.min(state.speed + 14 * dt, effMax * 1.22);
            }
          }
        }

        // REALM-SPECIFIC MECHANIC 4: Underwater Spinning Whirlpools (Abyssal Deep)
        if (world.whirlpools && world.whirlpools.length) {
          for (let i = 0; i < world.whirlpools.length; i++) {
            const wp = world.whirlpools[i];
            if (state.pos.y >= wp.yMin && state.pos.y <= wp.yMax) {
              const dx = state.pos.x - wp.x;
              const dz = state.pos.z - wp.z;
              const hd = Math.hypot(dx, dz);
              if (hd < wp.pullRadius && hd > 0.5) {
                const strength = 1 - smoothstep(6, wp.pullRadius, hd);
                const tx = (-dz / hd) * wp.dir;
                const tz = (dx / hd) * wp.dir;
                state.pos.x += tx * 24 * strength * dt;
                state.pos.z += tz * 24 * strength * dt;
                if (hd > 15) {
                  state.pos.x -= (dx / hd) * 7.2 * strength * dt;
                  state.pos.z -= (dz / hd) * 7.2 * strength * dt;
                }
                state.yaw += wp.dir * 0.65 * strength * dt;
                state.roll = damp(state.roll, clamp(wp.dir * 0.52, -0.82, 0.82), 3.0, dt);
                state.speed = Math.min(state.speed + 18 * strength * dt, effMax * 1.18);
                state.shakeTrauma = Math.max(state.shakeTrauma, 0.14 * strength);
                sound.playWhirlpoolSwirl();
                if (Math.random() < dt * 20 * strength) {
                  effects.emitDroplets(state.pos, 2, new THREE.Color(0x9ffeff), 6, 20, 0.8);
                }
              }
            }
          }
        }

        if (cfg.isWormhole) {
          // Soft circular energy cushion keeping the bird gliding cleanly inside the wormhole corridor
          const wallR = Math.hypot(state.pos.x, state.pos.y);
          if (wallR > 38.5) {
            const nx = state.pos.x / wallR;
            const ny = state.pos.y / wallR;
            const pushWeight = smoothstep(38.5, 42.0, wallR);
            const inwardYaw = clamp(nx * 0.44, -0.58, 0.58);
            const inwardPitch = clamp(-ny * 0.38, -0.46, 0.46);
            state.yaw = damp(state.yaw, inwardYaw, 2.5 + pushWeight * 6.0, dt);
            state.pitch = damp(state.pitch, inwardPitch, 2.5 + pushWeight * 6.0, dt);
            if (wallR > 41.5) {
              const s = 41.5 / wallR;
              state.pos.x *= s;
              state.pos.y *= s;
            }
          }
        } else {
          // Gentle buoyancy floor & ceiling (deeper dive allowance in Abyssal Deep!)
          const minY = cfg.isUndersea ? -46 : -20;
          const maxY = cfg.isUndersea ? 186 : 235;
          if (state.pos.y < minY) {
            state.pos.y += (minY - state.pos.y) * 2.2 * dt;
            if (state.pitch < 0.15) state.pitch = damp(state.pitch, 0.22, 3.2, dt);
          }
          if (state.pos.y > maxY) {
            state.pos.y = damp(state.pos.y, maxY - 3, 3.5, dt);
            if (state.pitch > -0.05) state.pitch = damp(state.pitch, -0.15, 2.8, dt);
          }

          // Gentle inward valley current far near perimeter
          const horizDist = Math.hypot(state.pos.x, state.pos.z);
          if (horizDist > 425) {
            const toCenterYaw = Math.atan2(state.pos.x, state.pos.z);
            const turnBack = angleDelta(state.yaw, toCenterYaw);
            const pull = smoothstep(425, 495, horizDist) * 2.4;
            state.yaw += turnBack * pull * dt;
            state.roll = damp(state.roll, clamp(turnBack * 0.65, -0.7, 0.7), 3.0, dt);
          }
        }

        // Soft deflection around floating islands / asteroids
        const bodyPad = 2.6 * state.scale;
        for (let i = 0; i < world.islandColliders.length; i++) {
          const c = world.islandColliders[i];
          const nx = (state.pos.x - c.x) / (c.rx + bodyPad);
          const ny = (state.pos.y - c.y) / (c.ry + bodyPad);
          const nz = (state.pos.z - c.z) / (c.rz + bodyPad);
          const d2 = nx * nx + ny * ny + nz * nz;
          if (d2 < 1.0 && d2 > 0.00001) {
            const invD = 1.0 / Math.sqrt(d2);
            state.pos.x = c.x + nx * invD * (c.rx + bodyPad);
            state.pos.y = c.y + ny * invD * (c.ry + bodyPad);
            state.pos.z = c.z + nz * invD * (c.rz + bodyPad);

            const surfN = new THREE.Vector3(nx / c.rx, ny / c.ry, nz / c.rz).normalize();
            if (surfN.y > 0.35 && state.pitch < 0.25) {
              state.pitch = damp(state.pitch, 0.35, 9, dt);
            } else {
              const awayYaw = Math.atan2(-surfN.x, -surfN.z);
              state.yaw += angleDelta(state.yaw, awayYaw) * Math.min(1, dt * 6);
            }
          }
        }

        // Hot Air Balloons (Sunlit Sanctuary): crisp elastic bounce straight off the inflated envelope or basket!
        for (let i = 0; i < world.balloons.length; i++) {
          const b = world.balloons[i];
          const bp = b.group.position;
          const spheres = [
            { cx: bp.x, cy: bp.y + b.envOffsetY, cz: bp.z, r: b.envRadius },
            { cx: bp.x, cy: bp.y + 4.2 * b.scale, cz: bp.z, r: 3.8 * b.scale },
            { cx: bp.x, cy: bp.y + b.basketOffsetY, cz: bp.z, r: b.basketRadius }
          ];
          for (let s = 0; s < spheres.length; s++) {
            const sp = spheres[s];
            const dx = state.pos.x - sp.cx;
            const dy = state.pos.y - sp.cy;
            const dz = state.pos.z - sp.cz;
            const distSq = dx * dx + dy * dy + dz * dz;
            const minR = sp.r + bodyPad;
            if (distSq < minR * minR) {
              const dist = Math.sqrt(distSq);
              const surfN =
                dist > 0.001
                  ? new THREE.Vector3(dx / dist, dy / dist, dz / dist)
                  : fwd.clone().negate();

              // Push bird cleanly outside the balloon surface immediately
              state.pos.set(
                sp.cx + surfN.x * (minR + 2.2),
                sp.cy + surfN.y * (minR + 2.2),
                sp.cz + surfN.z * (minR + 2.2)
              );

              if (b.cooldown <= 0) {
                // Crisp mirror-reflection bounce straight off the hot air balloon!
                const inDot = Math.min(fwd.dot(surfN), -0.45);
                const refl = fwd.clone().addScaledVector(surfN, -2 * inDot).normalize();
                refl.y = clamp(refl.y, -0.72, 0.72);
                refl.normalize();

                state.yaw = Math.atan2(-refl.x, -refl.z);
                state.pitch = Math.asin(clamp(refl.y, -0.72, 0.72));
                state.yawVel = 0;
                state.pitchVel = 0;
                state.pitchHoldTimer = 0.42;
                state.roll = clamp(state.roll + (Math.random() < 0.5 ? 0.55 : -0.55), -0.86, 0.86);
                state.speed = clamp(Math.max(state.speed * 1.12, effCruise * 1.24), effCruise * 0.9, effMax * 1.22);
                state.boostFov = Math.max(state.boostFov, 7.5);
                state.shakeTrauma = Math.max(state.shakeTrauma, 0.34);

                b.wobble = 1.0;
                b.wobblePhase = 0;
                b.cooldown = 0.38;
                sound.playBalloonBounce();

                const impactPt = new THREE.Vector3(
                  sp.cx + surfN.x * sp.r,
                  sp.cy + surfN.y * sp.r,
                  sp.cz + surfN.z * sp.r
                );
                effects.spawnShockRing(impactPt, 2.2, 14 * b.scale, 0.52, new THREE.Color(0xfff1c9), 0.92, surfN);
                effects.emitDroplets(impactPt, 20, new THREE.Color(0xffe094), 10, 32, 0.95);
              }
              break;
            }
          }
        }

        // Quiet serene temple blessing when gliding close past a realm's landscape Buddha
        if (world.buddhaLandmark && !world.buddhaLandmark.blessed) {
          const bl = world.buddhaLandmark;
          if (state.pos.distanceTo(bl.pos) < bl.blessRadius) {
            bl.blessed = true;
            sound.playBuddhaBlessing();
            const haloCol = new THREE.Color(cfg.buddhaStyle ? cfg.buddhaStyle.halo : cfg.accentHex);
            effects.spawnShockRing(bl.pos, 6, 36, 1.3, haloCol, 0.88);
            effects.emitDroplets(bl.pos, 42, haloCol, 8, 28, 1.25);
          }
        }

        bird.root.position.copy(state.pos);
        bird.root.rotation.set(state.pitch, state.yaw, state.roll, 'YXZ');
        bird.updateAnimation(dt, elapsed, {
          tier,
          tierIndex: state.tierIndex,
          speed: state.speed,
          flapTimer: state.flapTimer,
          glideCycle: state.glideCycle,
          diveBlend: state.diveBlend,
          yawVel: state.yawVel,
          pitchVel: state.pitchVel,
          roll: state.roll,
          barrelSpin
        });

        // Dynamic Third-Person Camera (or brief cinematic Front-Arc Evolution Showcase!)
        const scaleCamFactor = Math.pow(state.scale, 0.88);
        let camDesired, lookDesired;

        if (state.evoShowcaseTimer > 0) {
          state.evoShowcaseTimer = Math.max(0, state.evoShowcaseTimer - dt);
          const p = 1 - state.evoShowcaseTimer / 2.3;
          const swoopAngle = lerp(-0.55, Math.PI, smoothstep(0, 1, p)); // sweeps from front-side gracefully to rear chase!
          const sideVec = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
          const dist = 14.5 * scaleCamFactor;
          camDesired = state.pos
            .clone()
            .addScaledVector(fwd, Math.cos(swoopAngle) * dist)
            .addScaledVector(sideVec, Math.sin(swoopAngle) * dist * 0.88)
            .add(new THREE.Vector3(0, 3.8 * scaleCamFactor, 0));
          lookDesired = state.pos.clone();
        } else {
          // Low-parallax chase camera aligned closely with the bird's true flight vector
          const speedExtraDist = clamp((state.speed - effCruise) * 0.08, -1.5, 8);
          const camDist = 14.8 * scaleCamFactor + speedExtraDist;
          const camHeight = 3.3 * scaleCamFactor;
          const lookAhead = 30.0 * scaleCamFactor;
          camDesired = state.pos.clone().addScaledVector(fwd, -camDist).add(new THREE.Vector3(0, camHeight, 0));
          lookDesired = state.pos.clone().addScaledVector(fwd, lookAhead).add(new THREE.Vector3(0, 1.5 * scaleCamFactor, 0));
        }

        const followRate = lerp(4.8, 9.2, smoothstep(0, 1, state.playTransition));
        camState.pos.lerp(camDesired, 1 - Math.exp(-followRate * dt));
        camState.lookAt.lerp(lookDesired, 1 - Math.exp(-followRate * 1.45 * dt));

        const birdUp = new THREE.Vector3(0, 1, 0).applyEuler(bird.root.rotation);
        const desiredUp = _worldUp.clone().lerp(birdUp, 0.14).normalize();
        camState.up.lerp(desiredUp, 1 - Math.exp(-5.0 * dt)).normalize();

        state.boostFov = damp(state.boostFov, 0, 3.2, dt);
        const speedFov = clamp((state.speed - effCruise) / Math.max(1, effCruise), 0, 1.0) * 11.0;
        const targetFov = 58 + speedFov + state.boostFov + state.diveBlend * 5.0;
        camState.fov = damp(camState.fov, clamp(targetFov, 56, 76), 5.5, dt);

        const speedVignetteOpacity = clamp(
          (state.speed - effCruise * 1.1) / Math.max(1, effCruise * 0.78) + state.diveBlend * 0.35,
          0,
          1
        );
        dom.speedVignette.style.opacity = (speedVignetteOpacity * 0.85).toFixed(3);

        sound.updateWind(state.speed / 54, state.diveBlend, state.tierIndex);
        sound.updateFlightAudioState(clamp((state.pos.y + 20) / 220, 0, 1), state.combo);

        if (state.combo > 0) {
          state.comboTimer -= dt;
          if (state.comboTimer <= 0) {
            state.combo = 0;
            state.comboTimer = 0;
          }
        }
      }

      // Apply Gentle Procedural Screen Shake
      camera.position.copy(camState.pos);
      if (state.shakeTrauma > 0.001) {
        state.shakeTrauma = Math.max(0, state.shakeTrauma - dt * 1.85);
        const shakeAmt = state.shakeTrauma * state.shakeTrauma * 1.45 * Math.pow(state.scale, 0.45);
        camera.position.x += (Math.sin(elapsed * 53.1) * 0.7 + (Math.random() - 0.5) * 0.6) * shakeAmt;
        camera.position.y += (Math.cos(elapsed * 47.3) * 0.7 + (Math.random() - 0.5) * 0.6) * shakeAmt;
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

      // Wingtip Ribbon Trails & Low-Altitude Sea-Skimming Mist/Ember Wake
      bird.root.updateMatrixWorld(true);
      bird.leftWing.tipAnchor.getWorldPosition(_tmpL);
      bird.rightWing.tipAnchor.getWorldPosition(_tmpR);

      if (state.mode === 'playing' && !cfg.isWormhole && state.pos.y < -2) {
        state.skimTimer -= dt;
        if (state.skimTimer <= 0) {
          state.skimTimer = 0.055;
          const wakeCol = new THREE.Color(cfg.seaColors[1]);
          effects.emitDroplets(_tmpL, 2, wakeCol, 4, 14, 0.72 * Math.sqrt(state.scale));
          effects.emitDroplets(_tmpR, 2, wakeCol, 4, 14, 0.72 * Math.sqrt(state.scale));
        }
      }

      const birdRight = _right.set(1, 0, 0).applyEuler(bird.root.rotation).normalize();
      const speedTrailBoost = clamp((state.speed - 24) / 52, 0.25, 1.35);
      const trailWidth = (0.24 + state.tierIndex * 0.14 + state.flapTimer * 0.16 + (state.barrelTimer > 0 ? 0.2 : 0)) * state.scale;
      const trailOpacity = clamp(0.28 + state.tierIndex * 0.12 + speedTrailBoost * 0.25 + state.flapTimer * 0.2, 0.25, 0.85);
      leftTrail.update(_tmpL, birdRight, trailWidth, trailOpacity, tier.trailColor);
      rightTrail.update(_tmpR, birdRight, trailWidth, trailOpacity, tier.trailColor);
    }

    const _beamAB = new THREE.Vector3();
    const _beamAP = new THREE.Vector3();
    const _beamClosest = new THREE.Vector3();
    const _beamPush = new THREE.Vector3();

    function updateInteractions(dt, elapsed) {
      const tier = getCurrentTier();
      const cfg = LEVELS[state.levelIndex];
      const isPlaying = state.mode === 'playing';
      const birdHitRadius = 4.2 * state.scale;
      const fwd = getForwardVector(state.yaw, state.pitch, _fwd);

      if (state.beamHitCooldown > 0) {
        state.beamHitCooldown = Math.max(0, state.beamHitCooldown - dt);
      }

      if (cfg && cfg.isWormhole) {
        bubbles.maintainWormholeStream(world, state.pos);
      }

      state.targetAligned = bubbles.update(
        dt,
        elapsed,
        isPlaying,
        state.pos,
        birdHitRadius,
        tier,
        {
          onPop: (b, fromGust) => popBubble(b, fromGust),
          onDeflect: (b) => {
            sound.playDeflect();
            const push = state.pos.clone().sub(b.group.position).normalize();
            state.pos.addScaledVector(push, 3.2);
            effects.spawnShockRing(
              b.group.position.clone().addScaledVector(push, b.radius),
              1.5,
              b.radius * 1.45,
              0.45,
              new THREE.Color(0xcff4ff),
              0.65,
              push
            );
          }
        },
        fwd
      );

      for (let i = 0; i < world.windRings.length; i++) {
        const wr = world.windRings[i];
        wr.wisps.rotation.z += dt * 1.85;
        wr.uniforms.uTime.value = elapsed;
        wr.uniforms.uBoostGlow.value = damp(wr.uniforms.uBoostGlow.value, 0, 2.8, dt);

        if (wr.cooldown > 0) {
          wr.cooldown -= dt;
          wr.group.scale.setScalar(0.86 + clamp(1 - wr.cooldown / 3.8, 0.25, 1) * 0.14);
        } else if (isPlaying) {
          if (state.pos.distanceTo(wr.position) < wr.radius + birdHitRadius * 0.55) {
            wr.cooldown = 3.8;
            wr.uniforms.uBoostGlow.value = 1.6;
            state.speed = Math.max(state.speed + 34 * state.speedMultiplier, tier.maxSpeed * 1.16 * state.speedMultiplier);
            state.boostFov = Math.max(state.boostFov, 11.5);
            state.comboTimer = Math.max(state.comboTimer, state.comboWindow);
            sound.playWindRingBoost();

            const fwd = getForwardVector(state.yaw, state.pitch);
            const ringTint = new THREE.Color(LEVELS[state.levelIndex].accentHex);
            effects.spawnShockRing(wr.position, wr.radius * 0.7, wr.radius * 2.8, 0.65, ringTint, 0.92, fwd);
            effects.emitDroplets(wr.position, 28, ringTint, 18, 48, 1.2, fwd.clone().multiplyScalar(state.speed));
          }
        }
      }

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
            state.speed = Math.min(state.speed + 18 * state.speedMultiplier, tier.maxSpeed * 1.15 * state.speedMultiplier);
            state.boostFov = Math.max(state.boostFov, 5.5);
            state.score += 50;
            updateHUD(true, false);
            sound.playArchChime();
            effects.emitDroplets(state.pos, 16, new THREE.Color(LEVELS[state.levelIndex].accentHex), 10, 26, 0.95);
          }
        }
      }

      // Flying Saucer Sweeping Tractor Beams & Hull Avoidance (Realm VI · Phantasm Wormhole)
      if (isPlaying && !state.levelCompleted && cfg && cfg.isWormhole && state.beamHitCooldown <= 0 && world.ufoBeams.length) {
        for (let i = 0; i < world.ufoBeams.length; i++) {
          const u = world.ufoBeams[i];
          if (Math.abs(u.baseZ - state.pos.z) > 48) continue;

          _beamAB.subVectors(u.beamEnd, u.beamStart);
          const abLenSq = Math.max(0.0001, _beamAB.lengthSq());
          _beamAP.subVectors(state.pos, u.beamStart);
          const t = clamp(_beamAP.dot(_beamAB) / abLenSq, 0, 1);
          _beamClosest.copy(u.beamStart).addScaledVector(_beamAB, t);

          const beamDist = state.pos.distanceTo(_beamClosest);
          const hitBeam = beamDist < lerp(u.rStart, u.rEnd, t) + state.scale * 1.9;
          const hitHull = state.pos.distanceTo(u.saucerGroup.position) < 9.5 + state.scale * 2.0;

          if (hitBeam || hitHull) {
            state.beamHitCooldown = 1.25;
            sound.playBeamHit();

            // Shove laterally clear of the beam without ever pushing the bird backward
            if (hitBeam) {
              _beamPush.subVectors(state.pos, _beamClosest);
            } else {
              _beamPush.subVectors(state.pos, u.saucerGroup.position);
            }
            _beamPush.z = 0;
            if (_beamPush.lengthSq() < 0.01) {
              _beamPush.set(-u.beamStart.x, -u.beamStart.y, 0);
            }
            if (_beamPush.lengthSq() < 0.01) _beamPush.set(1, 0, 0);
            _beamPush.normalize();

            state.pos.x += _beamPush.x * 11.5;
            state.pos.y += _beamPush.y * 11.5;
            const postR = Math.hypot(state.pos.x, state.pos.y);
            if (postR > 39.0) {
              state.pos.x *= 39.0 / postR;
              state.pos.y *= 39.0 / postR;
            }

            state.speed = Math.max(tier.cruiseSpeed * 0.68 * state.speedMultiplier, state.speed * 0.66);
            state.roll = clamp(state.roll + (_beamPush.x >= 0 ? -0.68 : 0.68), -0.86, 0.86);
            state.shakeTrauma = Math.max(state.shakeTrauma, 0.68);
            state.combo = 0;
            state.comboTimer = 0;

            const beamCol = new THREE.Color(u.beamColor);
            effects.spawnShockRing(state.pos, state.scale * 2.0, state.scale * 19, 0.62, beamCol, 0.96);
            effects.emitDroplets(state.pos, 34, beamCol, 14, 44, 1.25 * Math.sqrt(state.scale));

            const lostOrb = state.levelPops > 0;
            if (lostOrb) {
              state.levelPops = Math.max(0, state.levelPops - 1);
              updateHUD(false);
            }
            showBannerToast(
              'SAUCER BEAM!',
              lostOrb ? 'Beam struck your wings · −1 Vortex Orb' : 'Weave around the flying saucer beams'
            );
            state.bannerTimer = 1.65;
            break;
          }
        }
      }

      if (Math.random() < dt * 2.5) {
        bubbles.replenish(world, state.pos);
      }
    }

    /* ========================================================================
       11. INITIALIZATION & MAIN 60FPS ANIMATION LOOP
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
      // If the user explicitly left fullscreen (e.g. via Esc), respect that until they toggle it back on
      if (state.wasFullscreen && !fs) {
        state.wantsFullscreen = false;
      }
      state.wasFullscreen = fs;
      syncFullscreenUI();
      handleResize();
      requestAnimationFrame(handleResize);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    // Also try entering default fullscreen on the first canvas click if not opted out
    renderer.domElement.addEventListener('mousedown', () => {
      ensureDefaultFullscreen();
    });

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
        // Frozen 3D world while freely orbiting 360° around the paused bird!
        updateOrbitInspectCamera(dt, false);
        updateSunGlare();
        renderer.render(scene, camera);
        return;
      }

      const isPaused = state.mode === 'paused' || (state.mode === 'briefing' && state.briefingReturnMode === 'paused');
      if (!isPaused) {
        elapsed += dt;
        updateFlight(dt, elapsed, gp);
        if (state.mode !== 'codex') {
          updateInteractions(dt, elapsed);
        }
        world.update(dt, elapsed, state.pos, lights.sun, sound, camera);
        effects.update(dt, elapsed, camera);
        updateSunGlare();
        updateWayfinder();
        updateFlightReticle();

        if (state.enlightenmentFanfareTimer > 0) {
          state.enlightenmentFanfareTimer = Math.max(0, state.enlightenmentFanfareTimer - dt);
          state.fanfareWaveTimer -= dt;
          if (state.fanfareWaveTimer <= 0) {
            state.fanfareWaveTimer = 0.62 + Math.random() * 0.34;
            const ang = Math.random() * Math.PI * 2;
            const rad = (14 + Math.random() * 24) * Math.sqrt(state.scale);
            const burstPos = state.pos.clone().add(
              new THREE.Vector3(Math.cos(ang) * rad, 4 + Math.random() * 18, Math.sin(ang) * rad)
            );
            spawnFanfareFirework(burstPos, Math.random() < 0.35);
          }
          if (state.enlightenmentFanfareTimer <= 0 && state.mode !== 'enlightenment' && dom.enlightenmentGlow) {
            dom.enlightenmentGlow.classList.remove('active');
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
