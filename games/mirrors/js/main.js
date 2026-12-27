(function () {
  'use strict';

  function boot(THREE) {
    const Data = window.MirrorsData;
    const game = window.MirrorsState.createGameState(Data);
    const audio = new window.MirrorsAudio();

    // --- DOM REFERENCES ---
    const container = document.getElementById('canvas-container');
    const speedVignette = document.getElementById('speed-vignette');
    const gravityVignette = document.getElementById('gravity-vignette');
    const mirrorShimmer = document.getElementById('mirror-shimmer-overlay');
    const wayfinderLayer = document.getElementById('wayfinder-layer');
    const touchReticle = document.getElementById('touch-reticle');
    const steerIndicator = document.getElementById('steer-indicator');
    const steerDot = document.getElementById('steer-dot');
    const voidFade = document.getElementById('void-fade');
    const voidFadeText = document.getElementById('void-fade-text');
    const sceneFade = document.getElementById('scene-fade');

    const titleScreen = document.getElementById('title-screen');
    const btnStartFlight = document.getElementById('btn-start-flight');
    const btnStartFresh = document.getElementById('btn-start-fresh');
    const flightHud = document.getElementById('flight-hud');
    const mirrorOverlay = document.getElementById('mirror-overlay');
    const journalOverlay = document.getElementById('journal-overlay');
    const stageCompleteOverlay = document.getElementById('stage-complete-overlay');
    const enlightenmentOverlay = document.getElementById('enlightenment-overlay');
    const settingsModal = document.getElementById('settings-modal');
    const cheatPanel = document.getElementById('cheat-panel');

    const hudIdentityName = document.getElementById('hud-identity-name');
    const hudStageTitle = document.getElementById('hud-stage-title');
    const hudProgress = document.getElementById('hud-progress');
    const hudWhisper = document.getElementById('hud-whisper');
    const btnToggleFullscreen = document.getElementById('btn-toggle-fullscreen');
    const btnJournalFullscreen = document.getElementById('btn-journal-fullscreen');
    const btnSettingsFullscreen = document.getElementById('btn-settings-fullscreen');
    const btnTouchGlide = document.getElementById('btn-touch-glide');
    const btnTouchBoost = document.getElementById('btn-touch-boost');

    const mirrorTitle = document.getElementById('mirror-title');
    const mirrorClueText = document.getElementById('mirror-clue-text');
    const mirrorDevAnswer = document.getElementById('mirror-dev-answer');
    const mirrorQuickSort = document.getElementById('mirror-quick-sort');
    const mirrorLockStatus = document.getElementById('mirror-lock-status');

    const journalStageHeading = document.getElementById('journal-stage-heading');
    const journalMeta = document.getElementById('journal-meta');
    const journalFeedback = document.getElementById('journal-feedback');
    const journalAnswerView = document.getElementById('journal-answer-view');
    const hallBottomDock = document.getElementById('hall-bottom-dock');
    const hallCardStrip = document.getElementById('hall-card-strip');
    const btnHallPrev = document.getElementById('btn-hall-prev');
    const btnHallNext = document.getElementById('btn-hall-next');
    const tabSorting = document.getElementById('tab-sorting');
    const tabAnswer = document.getElementById('tab-answer');
    const answerTitle = document.getElementById('answer-title');
    const answerSubtitle = document.getElementById('answer-subtitle');
    const answerDevHint = document.getElementById('answer-dev-hint');
    const answerGoldInsight = document.getElementById('answer-gold-insight');
    const answerFields = document.getElementById('answer-fields');
    const answerFeedback = document.getElementById('answer-feedback');
    const btnSubmitAnswer = document.getElementById('btn-submit-answer');

    const fullCardModal = document.getElementById('full-card-modal');
    const fullCardDialog = document.getElementById('full-card-dialog');
    const fullCardIndex = document.getElementById('full-card-index');
    const fullCardGoldBadge = document.getElementById('full-card-gold-badge');
    const fullCardHero = document.getElementById('full-card-hero');
    const fullCardImg = document.getElementById('full-card-img');
    const btnFullCardInspect3D = document.getElementById('btn-full-card-inspect3d');
    const fullCardTitle = document.getElementById('full-card-title');
    const fullCardDev = document.getElementById('full-card-dev');
    const fullCardText = document.getElementById('full-card-text');
    const fullCardSortRow = document.getElementById('full-card-sort-row');
    const fullCardFeedback = document.getElementById('full-card-feedback');
    const btnFullCardPrev = document.getElementById('btn-full-card-prev');
    const btnFullCardNext = document.getElementById('btn-full-card-next');
    const btnFullCardTest = document.getElementById('btn-full-card-test');
    const btnFullCardDone = document.getElementById('btn-full-card-done');
    const btnCloseFullCard = document.getElementById('btn-close-full-card');

    const rewardEyebrow = document.getElementById('reward-eyebrow');
    const rewardValue = document.getElementById('reward-value');
    const rewardText = document.getElementById('reward-text');
    const btnNextStage = document.getElementById('btn-next-stage');

    const enlightenmentEyebrow = document.getElementById('enlightenment-eyebrow');
    const enlightenmentName = document.getElementById('enlightenment-name');
    const enlightenmentSummary = document.getElementById('enlightenment-summary');
    const enlightenmentQuestion = document.getElementById('enlightenment-question');
    const btnBeBornAgain = document.getElementById('btn-be-born-again');

    const sliderEffects = document.getElementById('slider-effects');
    const valEffects = document.getElementById('val-effects');
    const sliderSensitivity = document.getElementById('slider-sensitivity');
    const valSensitivity = document.getElementById('val-sensitivity');
    const btnToggleSound = document.getElementById('btn-toggle-sound');
    const btnToggleInvertPitch = document.getElementById('btn-toggle-invert-pitch');
    const btnToggleMouseSteer = document.getElementById('btn-toggle-mouse-steer');
    const settingRowFullscreen = document.getElementById('setting-row-fullscreen');
    const btnResetProgress = document.getElementById('btn-reset-progress');

    const cheatShowAnswersBtn = document.getElementById('cheat-show-answers');
    const cheatAnswersState = document.getElementById('cheat-answers-state');
    const cheatToggleBhBtn = document.getElementById('cheat-toggle-bh');
    const cheatBhState = document.getElementById('cheat-bh-state');
    const cheatLifeLabel = document.getElementById('cheat-life-label');

    // --- THREE.JS SETUP ---
    const renderer =
      typeof window.__TEST_RENDERER_FACTORY__ === 'function'
        ? window.__TEST_RENDERER_FACTORY__(THREE)
        : new THREE.WebGLRenderer({
            antialias: true,
            powerPreference: 'high-performance'
          });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const flightScene = new THREE.Scene();
    const flightCamera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1400
    );

    const bird = window.MirrorsBird.createBird(THREE, flightScene);
    const world = window.MirrorsWorld.createWorld(THREE, flightScene);
    const hall = window.MirrorsHall.createHallOfMirrors(THREE, window.MirrorsDioramas);
    hall.setAspect(window.innerWidth / window.innerHeight);

    // --- FLIGHT STATE ---
    const birdPos = new THREE.Vector3(0, 0, 24);
    let birdYaw = 0; // 0 = facing -Z
    let birdPitch = 0;
    let currentSpeed = 24;
    let boostBurst = 0; // decaying burst from kaleidoscope hoops
    let smoothedYawRate = 0;
    let smoothedPitchRate = 0;
    const camPos = new THREE.Vector3(0, 3, 34);
    const camLook = new THREE.Vector3(0, 0, 0);

    // Black hole falling sequence state
    let fallTimer = 0;
    let fallBlackHolePos = new THREE.Vector3();
    let fallSwapped = false;
    let fallMessage = '';
    let respawnGraceTimer = 0;

    // Whisper notification timer & flight audio cues
    let whisperTimer = null;
    let edgeTurnCooldown = 0;
    let gazeWhisperCooldown = 0;
    let peakPullInZone = 0;
    let gravityEscapeCooldown = 0;
    let flankWhisperCooldown = 0;
    let answerCooldownUntil = 0;
    let answerCooldownTimer = null;
    let notifiedSevenReady = false;
    let activeJournalTab = 'hall';
    let enteredHallViaDoor = false;
    let activeFullCardId = null;
    let hallDragMoved = 0;

    // Detect embedded automated test harness so boot starts cleanly on Life I Stage 1
    let isEmbeddedTest = Boolean(window.__HEADLESS_RENDERER_ACTIVE__);
    if (!isEmbeddedTest) {
      try {
        if (window.self !== window.top) isEmbeddedTest = true;
      } catch (_) {}
    }

    // --- INPUT STATE ---
    const keys = new Set();
    let touchGlideHeld = false;
    let touchBoostHeld = false;

    // Desktop gentle cursor steer (pauses when hovering HUD OR when keyboard steering is used)
    let mouseSteerX = 0;
    let mouseSteerY = 0;
    let mouseSteerActive = false;
    let mouseSteerSuppressedByKey = false;
    let suppressedMouseX = 0;
    let suppressedMouseY = 0;
    let lastKnownMouseX = 0;
    let lastKnownMouseY = 0;

    // Unified Pointer Drag (works on phone AND desktop, for both Flight steering and Hall of Mirrors orbit!)
    let activePointerId = null;
    let dragStartX = 0;
    let dragStartY = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let dragSteerX = 0;
    let dragSteerY = 0;
    const activeTouches = new Map();
    let lastPinchDist = null;

    // Wayfinder pip pool
    const pipPool = [];
    function ensurePipPool(count) {
      while (pipPool.length < count) {
        const el = document.createElement('div');
        el.className = 'wayfinder-pip';
        el.style.display = 'none';
        wayfinderLayer.appendChild(el);
        pipPool.push(el);
      }
    }

    function showWhisper(text, durationMs) {
      hudWhisper.textContent = text;
      hudWhisper.classList.add('visible');
      if (whisperTimer) clearTimeout(whisperTimer);
      whisperTimer = setTimeout(() => {
        hudWhisper.classList.remove('visible');
      }, durationMs || 3800);
    }

    function resetFlightTransform() {
      const stage = game.getStage();
      if (stage.id === 3) {
        birdPos.set(0, 0, 0);
        birdYaw = 0;
        birdPitch = 0.01;
      } else {
        birdPos.set(0, 0, 26);
        birdYaw = 0;
        birdPitch = 0;
      }
      currentSpeed = 24;
      boostBurst = 0;
      smoothedYawRate = 0;
      smoothedPitchRate = 0;
      camPos.set(birdPos.x, birdPos.y + 2.6, birdPos.z + 9.2);
      camLook.set(birdPos.x, birdPos.y, birdPos.z - 16);
      flightCamera.position.copy(camPos);
      flightCamera.lookAt(camLook);
      bird.root.position.copy(birdPos);
      bird.root.rotation.set(0, 0, 0, 'YXZ');
      bird.root.scale.setScalar(1.0);
      bird.resetTrail();
      mouseSteerActive = false;
      mouseSteerX = 0;
      mouseSteerY = 0;
      dragSteerX = 0;
      dragSteerY = 0;
      activePointerId = null;
    }

    function loadCurrentStageWorld() {
      const life = game.getLife();
      const stage = game.getStage();
      notifiedSevenReady = game.state.collectedOrder.length >= stage.minToAnswer;
      world.loadStage(life, stage, new Set(game.state.collectedOrder));
      if (hall.setRealm) hall.setRealm(life.id === 'ada' ? 1.0 : 0.0);
      world.setShowCheatLabels(game.state.cheats.showAnswers);
      audio.setStageMood(life.id, stage.id);
      resetFlightTransform();
      updateHud();
      updateCheatPanelUI();
      journalFeedback.textContent = 'Correct sorts lock in gold in threes.';
      journalFeedback.classList.remove('gold');
      answerFeedback.textContent = '';

      if (stage.id === 1) {
        showWhisper('Pop all 5 floating bubbles to make a glowing mushroom appear.', 5200);
      } else if (stage.id === 2) {
        showWhisper('Stage II — pop 5 bubbles to summon each clue of where and when you live.', 5200);
      } else {
        showWhisper('Look ahead. The voids grow whenever you gaze at them.', 5600);
      }
    }

    function updateHud() {
      const stage = game.getStage();
      hudIdentityName.textContent = game.getDisplayIdentity();
      hudStageTitle.textContent = stage.title;

      if (stage.id === 3) {
        hudProgress.textContent = 'Look ahead · Soar through the golden ring';
      } else {
        const count = game.state.collectedOrder.length;
        const total = stage.impressions.length;
        const ready = count >= stage.minToAnswer;
        const locked = game.state.lockedIds.size;
        const bp = world.getBubbleProgress ? world.getBubbleProgress() : null;

        if (bp && bp.hasActiveMushroom) {
          hudProgress.textContent = ready
            ? `Mushroom appeared! · ${count}/${total} (Door open)`
            : `Mushroom appeared! · ${count} / ${total}`;
        } else if (count >= total) {
          hudProgress.textContent =
            locked >= game.MIN_LOCKED_TO_ANSWER
              ? `${count} / ${total} · Front door open!`
              : `${count} / ${total} · Enter door to sort & lock`;
        } else if (bp) {
          const bStr = `Bubbles ${bp.popped}/${bp.total}`;
          if (ready && locked >= game.MIN_LOCKED_TO_ANSWER) {
            hudProgress.textContent = `${bStr} · ${count}/${total} · Door open!`;
          } else if (ready) {
            hudProgress.textContent = `${bStr} · ${count}/${total} · Door ready`;
          } else {
            hudProgress.textContent = `${bStr} · ${count} / ${total} (${stage.minToAnswer} needed)`;
          }
        } else {
          hudProgress.textContent = `${count} / ${total} (${stage.minToAnswer} needed)`;
        }
        if (world.updateDoorProgress) {
          world.updateDoorProgress(count, stage.minToAnswer);
        }
      }
    }

    function ensureCollectedSnapshots() {
      const collected = game.getCollectedImpressions();
      for (const imp of collected) {
        if (!game.state.snapshots[imp.id]) {
          const snap = hall.captureSnapshot(renderer, imp);
          game.setSnapshot(imp.id, snap);
        }
      }
    }

    function syncTitleActions() {
      const hasSave = game.hasSavedProgress();
      if (btnStartFlight) {
        btnStartFlight.textContent = hasSave ? 'Resume Flight' : 'Begin Flight';
      }
      if (btnStartFresh) {
        btnStartFresh.classList.toggle('hidden', !hasSave);
      }
    }

    function setActiveOverlays() {
      const m = game.state.mode;
      titleScreen.classList.toggle('hidden', m !== 'title');
      flightHud.classList.toggle('hidden', m !== 'flying');
      mirrorOverlay.classList.toggle('hidden', m !== 'mirror');
      journalOverlay.classList.toggle('hidden', m !== 'journal');
      stageCompleteOverlay.classList.toggle('hidden', m !== 'stageComplete');
      enlightenmentOverlay.classList.toggle('hidden', m !== 'enlightened');
      if (touchReticle) {
        touchReticle.classList.toggle('visible', m === 'flying');
      }

      if (m !== 'journal') {
        activeFullCardId = null;
        fullCardModal.classList.add('hidden');
        hall.setSelectedMirror(-1);
        hall.setHoveredMirror(-1);
        renderer.domElement.style.cursor = 'default';
      }
      if (m !== 'mirror') {
        renderer.domElement.style.filter = 'none';
        mirrorShimmer.classList.remove('active');
      }
      if (m !== 'flying') {
        speedVignette.style.opacity = '0';
        if (m !== 'falling') gravityVignette.style.opacity = '0';
        steerIndicator.classList.remove('visible');
        wayfinderLayer.style.display = 'none';
      } else {
        wayfinderLayer.style.display = 'block';
      }
    }

    // --- FRAME-ACCURATE CINEMATIC FADE-TO-BLACK CURTAIN ---
    const sceneFadeState = {
      phase: 'idle', // 'idle' | 'out' | 'hold' | 'in'
      timer: 0,
      outDur: 0.52,
      holdDur: 0.22,
      inDur: 0.58,
      alpha: 0,
      swapped: false,
      onBlack: null
    };
    let sceneFadeBusy = false;

    if (sceneFade) {
      sceneFade.style.position = 'fixed';
      sceneFade.style.inset = '0';
      sceneFade.style.zIndex = '48';
      sceneFade.style.background = '#000000';
      sceneFade.style.opacity = '0';
      sceneFade.style.pointerEvents = 'none';
    }

    function applySceneFadeVisual() {
      if (!sceneFade) return;
      const a = Math.max(0, Math.min(1, sceneFadeState.alpha));
      sceneFade.style.opacity = a.toFixed(3);
      sceneFade.style.pointerEvents =
        sceneFadeState.phase === 'out' || sceneFadeState.phase === 'hold' ? 'auto' : 'none';
      sceneFade.classList.toggle('visible', a > 0.02);
    }

    function cancelSceneFade() {
      sceneFadeState.phase = 'idle';
      sceneFadeState.timer = 0;
      sceneFadeState.alpha = 0;
      sceneFadeState.swapped = false;
      sceneFadeState.onBlack = null;
      sceneFadeBusy = false;
      applySceneFadeVisual();
    }

    function runFadeToBlackTransition(onBlack, outSec, holdSec, inSec) {
      if (sceneFadeBusy) return;
      sceneFadeBusy = true;
      sceneFadeState.phase = 'out';
      sceneFadeState.outDur = outSec || 0.52;
      sceneFadeState.holdDur = holdSec || 0.22;
      sceneFadeState.inDur = inSec || 0.58;
      // If called while still emerging from black, continue smoothly up from current alpha!
      const startAlpha = Math.max(0.04, sceneFadeState.alpha || 0);
      sceneFadeState.alpha = startAlpha;
      sceneFadeState.timer = startAlpha > 0.05 ? startAlpha * sceneFadeState.outDur * 0.5 : 0;
      sceneFadeState.swapped = false;
      sceneFadeState.onBlack = onBlack;
      applySceneFadeVisual();
    }

    function updateSceneFade(dt) {
      if (sceneFadeState.phase === 'idle') return;
      sceneFadeState.timer += dt;

      if (sceneFadeState.phase === 'out') {
        const p = Math.min(1, sceneFadeState.timer / sceneFadeState.outDur);
        sceneFadeState.alpha = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        if (p >= 1) {
          sceneFadeState.alpha = 1;
          sceneFadeState.phase = 'hold';
          sceneFadeState.timer = 0;
        }
      } else if (sceneFadeState.phase === 'hold') {
        sceneFadeState.alpha = 1;
        // Wait briefly at pure black so 100% black actually paints before swapping scenes
        if (!sceneFadeState.swapped && sceneFadeState.timer >= 0.04) {
          sceneFadeState.swapped = true;
          const cb = sceneFadeState.onBlack;
          sceneFadeState.onBlack = null;
          if (cb) {
            try {
              cb();
            } catch (err) {
              console.error(err);
            }
          }
        }
        if (sceneFadeState.timer >= sceneFadeState.holdDur && sceneFadeState.swapped) {
          sceneFadeState.phase = 'in';
          sceneFadeState.timer = 0;
          sceneFadeBusy = false; // Interactive as soon as the new scene starts emerging from black!
        }
      } else if (sceneFadeState.phase === 'in') {
        const p = Math.min(1, sceneFadeState.timer / sceneFadeState.inDur);
        sceneFadeState.alpha = Math.pow(1 - p, 2);
        if (p >= 1) {
          sceneFadeState.alpha = 0;
          sceneFadeState.phase = 'idle';
          sceneFadeState.timer = 0;
        }
      }

      applySceneFadeVisual();
    }

    // --- HALL OF MIRRORS ---
    function enterMirror(impression, returnMode, skipEnterChime) {
      game.state.mode = 'mirror';
      game.state.activeImpressionId = impression.id;
      game.state.mirrorReturnMode = returnMode || 'flying';
      activePointerId = null;
      dragSteerX = 0;
      dragSteerY = 0;

      hall.loadImpression(impression);

      // Capture real 3D snapshot immediately if not already cached
      if (!game.state.snapshots[impression.id]) {
        const snap = hall.captureSnapshot(renderer, impression);
        game.setSnapshot(impression.id, snap);
      }

      // Apply Time Code visual filter & gentle shimmer (NO rapid flashing)
      renderer.domElement.style.filter = hall.getCanvasCssFilter();
      mirrorShimmer.classList.toggle('active', impression.style === 'future');

      // Time Code acoustic ambience
      if (!skipEnterChime) audio.playMushroomEnter();
      audio.startMirrorAmbience(impression.style);

      // Populate UI
      mirrorTitle.textContent = impression.title;
      mirrorClueText.textContent = impression.text;
      updateMirrorSortUI();
      setActiveOverlays();
    }

    function updateMirrorSortUI() {
      const stage = game.getStage();
      const imp = stage.impressions.find((i) => i.id === game.state.activeImpressionId);
      if (!imp) return;

      const locked = game.state.lockedIds.has(imp.id);
      const chosen = game.state.userSorts[imp.id];

      mirrorQuickSort.querySelectorAll('.sort-btn').forEach((btn) => {
        const cat = btn.dataset.cat;
        btn.classList.toggle('selected', chosen === cat);
        btn.classList.toggle('locked-gold', locked && chosen === cat);
        btn.disabled = locked;
      });
      mirrorLockStatus.textContent = locked ? '✦ Locked in gold' : '';

      if (game.state.cheats.showAnswers) {
        mirrorDevAnswer.classList.remove('hidden');
        mirrorDevAnswer.textContent = imp.impossibility
          ? `DEV: ${imp.category.toUpperCase()} (Style: ${imp.style}) — ${imp.impossibility}`
          : `DEV: ${imp.category.toUpperCase()} (Style: ${imp.style})`;
      } else {
        mirrorDevAnswer.classList.add('hidden');
      }
    }

    function leaveMirror() {
      if (sceneFadeBusy || game.state.mode !== 'mirror') return;
      audio.stopMirrorAmbience();
      const returnTo = game.state.mirrorReturnMode;
      const lastImpId = game.state.activeImpressionId;

      runFadeToBlackTransition(() => {
        game.state.activeImpressionId = null;

        if (returnTo === 'journal') {
          openJournal(activeJournalTab);
          if (lastImpId) hall.focusMirror(lastImpId);
          return;
        }

        game.state.mode = 'flying';
        const spawnedWave = world.ensureNextWave ? world.ensureNextWave(birdPos) : false;
        setActiveOverlays();
        updateHud();

        const stage = game.getStage();
        if (!notifiedSevenReady && game.state.collectedOrder.length >= stage.minToAnswer) {
          notifiedSevenReady = true;
          showWhisper(`${stage.minToAnswer} impressions gathered — the front door stands open.`, 5200);
        } else if (spawnedWave) {
          showWhisper('5 new bubbles drift in the realm — pop them all for the next mushroom.', 3600);
        }
      }, 0.46, 0.18, 0.54);
    }

    // --- GRAND HALL OF MIRRORS & JOURNAL (BEHIND THE DOOR) ---
    function isHall3DInteractive() {
      return game.state.mode === 'journal' && activeJournalTab === 'hall' && !activeFullCardId;
    }

    function refreshGallery3D() {
      const stage = game.getStage();
      if (stage.id >= 3) return;
      hall.loadGallery(
        stage.impressions,
        new Set(game.state.collectedOrder),
        game.state.userSorts,
        game.state.lockedIds,
        stage.minToAnswer,
        game.state.snapshots,
        game.state.cheats.showAnswers
      );
    }

    function openFullCard(impId) {
      const stage = game.getStage();
      const collected = game.getCollectedImpressions();
      const imp = collected.find((i) => i.id === impId);
      if (!imp) return;
      activeFullCardId = imp.id;
      hall.focusMirror(imp.id);
      hall.setSelectedMirror(imp.id);
      hall.setHoveredMirror(-1);
      renderer.domElement.style.cursor = 'default';
      if (fullCardFeedback) {
        fullCardFeedback.textContent = '';
        fullCardFeedback.classList.remove('gold');
      }
      audio.playCardTimeCodeCue(imp.style);
      renderFullCard();
      fullCardModal.classList.remove('hidden');
      renderHallCardStrip();
    }

    function closeFullCard() {
      activeFullCardId = null;
      fullCardModal.classList.add('hidden');
      hall.setSelectedMirror(-1);
      renderHallCardStrip();
    }

    function stepFullCard(delta) {
      const collected = game.getCollectedImpressions();
      if (collected.length === 0) return;
      const idx = collected.findIndex((i) => i.id === activeFullCardId);
      const nextIdx =
        idx < 0
          ? 0
          : (((idx + (delta >= 0 ? 1 : -1)) % collected.length) + collected.length) % collected.length;
      openFullCard(collected[nextIdx].id);
    }

    function renderFullCard() {
      if (!activeFullCardId) return;
      const stage = game.getStage();
      const collected = game.getCollectedImpressions();
      const imp = collected.find((i) => i.id === activeFullCardId);
      if (!imp) {
        closeFullCard();
        return;
      }
      const slotIdx = stage.impressions.findIndex((i) => i.id === imp.id);
      const isLocked = game.state.lockedIds.has(imp.id);
      const chosen = game.state.userSorts[imp.id];

      fullCardDialog.classList.toggle('locked', isLocked);
      fullCardHero.dataset.style = imp.style || 'now';
      fullCardIndex.textContent = `Memory #${slotIdx >= 0 ? slotIdx + 1 : 1} of ${stage.impressions.length}`;
      fullCardGoldBadge.classList.toggle('hidden', !isLocked);
      fullCardImg.src = game.state.snapshots[imp.id] || '';
      fullCardImg.alt = imp.title;
      fullCardTitle.textContent = imp.title;
      fullCardText.textContent = imp.text;

      if (game.state.cheats.showAnswers) {
        fullCardDev.classList.remove('hidden');
        fullCardDev.textContent = imp.impossibility
          ? `DEV: ${(CAT_LABELS[imp.category] || imp.category).toUpperCase()} (${CAT_LABELS[imp.style] || imp.style}) — ${imp.impossibility}`
          : `DEV: ${(CAT_LABELS[imp.category] || imp.category).toUpperCase()} (${CAT_LABELS[imp.style] || imp.style})`;
      } else {
        fullCardDev.classList.add('hidden');
      }

      fullCardSortRow.querySelectorAll('.sort-btn').forEach((btn) => {
        const cat = btn.dataset.cat;
        btn.classList.toggle('selected', chosen === cat);
        btn.classList.toggle('locked-gold', isLocked && chosen === cat);
        btn.disabled = isLocked;
      });

      const multi = collected.length > 1;
      btnFullCardPrev.disabled = !multi;
      btnFullCardNext.disabled = !multi;
    }

    function openJournal(tabName) {
      if (game.getStage().id === 3) return;
      audio.stopMirrorAmbience();
      ensureCollectedSnapshots();
      game.state.mode = 'journal';
      closeFullCard();
      const normalizedTab = tabName === 'sorting' ? 'hall' : tabName;
      activeJournalTab = normalizedTab || activeJournalTab || 'hall';
      renderJournal();
      setActiveOverlays();
    }

    function closeJournalToFlight() {
      if (sceneFadeBusy || game.state.mode !== 'journal') return;
      closeFullCard();
      runFadeToBlackTransition(() => {
        if (enteredHallViaDoor) {
          enteredHallViaDoor = false;
          const door = world.getMirrorDoor ? world.getMirrorDoor() : null;
          if (door) {
            birdPos.set(door.pos.x, door.pos.y, door.pos.z + 24);
            birdYaw = Math.PI; // gracefully exit back into the open realm
            birdPitch = 0;
            world.setDoorCooldown(3.5);
          }
        }
        game.state.mode = 'flying';
        setActiveOverlays();
        updateHud();
      }, 0.42, 0.14, 0.46);
    }

    function switchJournalTab(tabName) {
      const tab = tabName === 'answer' ? 'answer' : 'hall';
      activeJournalTab = tab;
      if (tab === 'answer') {
        closeFullCard();
      }
      journalOverlay.classList.toggle('hall-live-mode', tab === 'hall');
      tabSorting.classList.toggle('active', tab === 'hall');
      tabAnswer.classList.toggle('active', tab === 'answer');
      journalAnswerView.classList.toggle('hidden', tab !== 'answer');
      hallBottomDock.classList.toggle('hidden', tab === 'answer');
      if (tab !== 'hall') {
        hall.setHoveredMirror(-1);
        renderer.domElement.style.cursor = 'default';
      }
    }

    const CAT_LABELS = { past: 'Past', now: 'Present', future: 'Future', dream: 'Dream' };

    function renderHallCardStrip() {
      const stage = game.getStage();
      const collected = game.getCollectedImpressions();
      hallCardStrip.innerHTML = '';

      if (collected.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'hall-strip-empty';
        empty.textContent =
          'The mirrors await your memories. Return to the void, pop 5 bubbles to summon each glowing mushroom, and touch it to fill this Hall.';
        hallCardStrip.appendChild(empty);
        return;
      }

      collected.forEach((imp) => {
        const isLocked = game.state.lockedIds.has(imp.id);
        const chosen = game.state.userSorts[imp.id];
        const slotIdx = stage.impressions.findIndex((x) => x.id === imp.id);

        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = `mini-card-pill${isLocked ? ' locked' : ''}${activeFullCardId === imp.id ? ' active-card' : ''}`;
        pill.dataset.impId = imp.id;
        pill.title = `Click to view full card: ${imp.title}`;

        const thumb = document.createElement('img');
        thumb.className = 'mini-card-thumb';
        thumb.alt = imp.title;
        thumb.src = game.state.snapshots[imp.id] || '';
        pill.appendChild(thumb);

        const info = document.createElement('div');
        info.className = 'mini-card-info';
        const title = document.createElement('div');
        title.className = 'mini-card-title';
        title.textContent = `#${slotIdx + 1} ${imp.title}`;
        const tag = document.createElement('div');
        tag.className = `mini-card-tag${isLocked ? ' gold' : ''}`;
        if (chosen) tag.dataset.cat = chosen;
        tag.textContent = isLocked ? '✦ Gold' : chosen ? CAT_LABELS[chosen] : 'Unsorted';
        info.append(title, tag);
        pill.appendChild(info);

        pill.addEventListener('click', () => {
          audio.unlock();
          openFullCard(imp.id);
        });
        hallCardStrip.appendChild(pill);
      });
    }

    function syncSubmitAnswerButton() {
      const ready = game.canAnswerStage();
      const inCooldown = performance.now() < answerCooldownUntil;
      btnSubmitAnswer.disabled = !ready || inCooldown;
      btnSubmitAnswer.style.opacity = ready && !inCooldown ? '1' : '0.45';
      btnSubmitAnswer.textContent = inCooldown ? 'Reflect on your memories…' : 'Declare My Truth';
    }

    function renderJournal() {
      const stage = game.getStage();
      const collected = game.getCollectedImpressions();
      const total = stage.impressions.length;
      const lockedCount = game.state.lockedIds.size;
      const enoughCollected = game.hasEnoughCollected();
      const ready = game.canAnswerStage();

      refreshGallery3D();

      journalStageHeading.textContent = `Hall of Mirrors · ${stage.title}`;
      journalMeta.textContent = `${collected.length} / ${total} collected · ${lockedCount} locked in gold`;

      if (ready) {
        tabAnswer.textContent = stage.id === 1 ? 'Recover Identity ✦' : 'Recover Present ✦';
      } else if (enoughCollected) {
        tabAnswer.textContent = `Recover (Lock ${lockedCount}/${game.MIN_LOCKED_TO_ANSWER} Gold)`;
      } else {
        tabAnswer.textContent = `Recover (${collected.length}/${stage.minToAnswer})`;
      }
      switchJournalTab(activeJournalTab);

      // Render Compact Bottom Card Strip for the live 3D Hall
      renderHallCardStrip();

      if (activeFullCardId) {
        renderFullCard();
      }

      // Render Answer Panel
      answerTitle.textContent = stage.questionTitle;
      if (ready) {
        answerSubtitle.textContent = stage.questionSubtitle;
      } else if (!enoughCollected) {
        answerSubtitle.textContent = `Collect at least ${stage.minToAnswer} impressions (currently ${collected.length} / ${total}) and lock at least ${game.MIN_LOCKED_TO_ANSWER} in gold to unlock your deduction.`;
      } else {
        answerSubtitle.textContent = `You have ${collected.length} impressions! Return to the Hall of Mirrors tab and sort & lock at least ${game.MIN_LOCKED_TO_ANSWER} memories in gold (${lockedCount} / ${game.MIN_LOCKED_TO_ANSWER} locked) to unlock your deduction.`;
      }

      if (game.state.cheats.showAnswers && stage.fields) {
        answerDevHint.classList.remove('hidden');
        answerDevHint.textContent =
          'DEV ANSWERS: ' + stage.fields.map((f) => `${f.label} → ${f.answer}`).join('  |  ');
      } else {
        answerDevHint.classList.add('hidden');
      }

      if (answerGoldInsight) {
        if (ready && collected.length > 0 && lockedCount === collected.length) {
          const presentTitles = collected
            .filter((imp) => imp.category === 'now')
            .map((imp) => `“${imp.title}”`)
            .join(', ');
          answerGoldInsight.textContent = presentTitles
            ? `✦ All ${lockedCount} memories locked in gold! Your vivid Present mirrors (${presentTitles}) hold your true answer — trust them over faded Past echoes and impossible Dreams.`
            : `✦ All ${lockedCount} memories locked in gold!`;
          answerGoldInsight.classList.remove('hidden');
        } else {
          answerGoldInsight.classList.add('hidden');
        }
      }

      answerFields.innerHTML = '';
      if (stage.fields) {
        stage.fields.forEach((field) => {
          const wrap = document.createElement('div');
          wrap.className = 'answer-field';
          const lbl = document.createElement('span');
          lbl.className = 'answer-field-label';
          lbl.textContent = field.label;
          wrap.appendChild(lbl);

          const optsWrap = document.createElement('div');
          optsWrap.className = 'answer-options';
          field.options.forEach((opt) => {
            const pill = document.createElement('button');
            pill.type = 'button';
            pill.className = 'choice-pill';
            pill.textContent = opt;
            if (game.state.selectedAnswers[field.key] === opt) {
              pill.classList.add('selected');
            }
            pill.disabled = !ready;
            pill.addEventListener('click', () => {
              audio.unlock();
              audio.playSortTap();
              game.state.selectedAnswers[field.key] = opt;
              answerFeedback.textContent = '';
              renderJournal();
            });
            optsWrap.appendChild(pill);
          });
          wrap.appendChild(optsWrap);
          answerFields.appendChild(wrap);
        });
      }

      syncSubmitAnswerButton();
    }

    function showStageComplete(result) {
      const stage = game.getStage();
      game.state.mode = 'stageComplete';
      rewardEyebrow.textContent = result.rewardLabel;
      rewardValue.textContent = result.rewardValue;
      rewardText.textContent = result.rewardText;
      btnNextStage.textContent =
        stage.id === 1 ? 'Continue to Stage II · When & Where' : 'Enter Stage III · Enlightenment';
      audio.playVictoryFanfare();
      updateHud();
      setActiveOverlays();
    }

    function advanceAfterStageComplete() {
      const nextStage = game.state.stageNum + 1;
      game.setStage(nextStage);
      game.state.mode = 'flying';
      loadCurrentStageWorld();
      setActiveOverlays();
    }

    function triggerEnlightenment() {
      const life = game.getLife();
      game.completeEnlightenment();
      if (world.setBloom) world.setBloom(1.0);
      audio.playVictoryFanfare();
      const allCompleted = game.state.completedLives.size >= Data.LIFE_ORDER.length;
      if (enlightenmentEyebrow) {
        enlightenmentEyebrow.textContent = allCompleted ? 'All Forgotten Lives Restored' : 'Life Re-Entered';
      }
      enlightenmentName.textContent = `${life.fullName}`;
      enlightenmentSummary.innerHTML = `<strong>${life.eraSummary}</strong><br/>${life.epilogue}`;
      if (enlightenmentQuestion && btnBeBornAgain) {
        if (allCompleted) {
          const nextLife = Data.getLife(Data.getNextLifeId(game.state.lifeId));
          enlightenmentQuestion.textContent =
            'You have reclaimed both Mozart in Vienna (1791) and Ada Lovelace in London (1843). Would you like to fly through another life again?';
          btnBeBornAgain.textContent = `Fly ${nextLife.shortName}'s Life`;
        } else {
          enlightenmentQuestion.textContent = 'Would you like to recover another life?';
          btnBeBornAgain.textContent = 'Yes — Recover Another Life';
        }
      }
      syncTitleActions();
      setActiveOverlays();
    }

    // --- BLACK HOLE SWALLOWING SEQUENCE ---
    function startBlackHoleFall(bh) {
      game.state.mode = 'falling';
      fallTimer = 0;
      fallSwapped = false;
      fallBlackHolePos.copy(bh.pos);
      activePointerId = null;
      dragSteerX = 0;
      dragSteerY = 0;
      audio.playBlackHoleSwallow();
      setActiveOverlays();

      const stage = game.getStage();
      if (stage.id < 3 && game.state.collectedOrder.length > 0) {
        const lastId = game.state.collectedOrder[game.state.collectedOrder.length - 1];
        const imp = stage.impressions.find((i) => i.id === lastId);
        fallMessage = `You fell into the infinite void. Your last impression — “${
          imp ? imp.title : 'Memory'
        }” — slipped away, and its mushroom grows back.`;
      } else if (stage.id === 3) {
        fallMessage = 'You fell into the infinite void. Keep your eyes ahead on the distant golden ring.';
      } else {
        fallMessage = 'You fell into the infinite void. Your flight begins anew.';
      }
      voidFadeText.textContent = '';
    }

    function updateBlackHoleFall(dt) {
      fallTimer += dt;

      if (!fallSwapped) {
        // Spiral bird inward & downward into the infinite dark vortex until fully faded to black
        const spiralAngle = fallTimer * 5.2;
        const shrink = Math.max(0.2, 1.0 - fallTimer * 0.45);
        birdPos.lerp(fallBlackHolePos, Math.min(1, dt * 3.4));
        birdPos.y -= dt * (6 + fallTimer * 12);
        bird.root.position.copy(birdPos);
        bird.root.rotation.z += dt * 4.2;
        bird.root.rotation.x -= dt * 1.6;
        bird.root.scale.setScalar(shrink);

        camPos.lerp(
          new THREE.Vector3(
            birdPos.x + Math.cos(spiralAngle) * 7 * shrink,
            birdPos.y + 4.5,
            birdPos.z + Math.sin(spiralAngle) * 7 * shrink
          ),
          Math.min(1, dt * 4.0)
        );
        flightCamera.position.copy(camPos);
        flightCamera.lookAt(birdPos);
        gravityVignette.style.opacity = String(Math.min(1, 0.5 + fallTimer * 0.5));
      } else {
        // Hold calmly at the fresh spawn transform while fading out of black
        audio.updateFlight(dt, 0, 0, false);
      }

      // Smooth fade to complete black
      if (fallTimer > 0.65 && !voidFade.classList.contains('visible')) {
        voidFade.classList.add('visible');
        voidFadeText.textContent = fallMessage;
      }

      // At peak darkness, apply memory loss & mushroom regrowth and reset flight cleanly to spawn
      if (fallTimer >= 1.85 && !fallSwapped) {
        fallSwapped = true;
        const lostId = game.loseLastImpression();
        if (lostId) {
          world.setMushroomCollected(lostId, false);
        }
        world.resetBlackHoleGrowth();
        resetFlightTransform();
        gravityVignette.style.opacity = '0';
        updateHud();
      }

      // Fade cleanly back into flight with post-respawn grace protection
      if (fallTimer >= 2.75) {
        voidFade.classList.remove('visible');
        gravityVignette.style.opacity = '0';
        respawnGraceTimer = 2.5;
        game.state.mode = 'flying';
        setActiveOverlays();
      }
    }

    // --- WAYFINDER STARLIGHT PIPS & LABELED LANDMARKS ---
    const projVec = new THREE.Vector3();
    function updateWayfinder() {
      const wps = world.getWaypoints();
      ensurePipPool(wps.length);
      const w = window.innerWidth;
      const h = window.innerHeight;

      for (let i = 0; i < pipPool.length; i++) {
        const el = pipPool[i];
        if (i >= wps.length) {
          el.style.display = 'none';
          continue;
        }
        const wp = wps[i];
        const dist = Math.round(wp.pos.distanceTo(birdPos));
        projVec.copy(wp.pos).project(flightCamera);
        const behind = projVec.z > 1.0;
        let sx = (projVec.x * 0.5 + 0.5) * w;
        let sy = (-projVec.y * 0.5 + 0.5) * h;

        const isLabeled = wp.type === 'ring' || wp.type === 'door' || wp.type === 'mushroom';
        const padX = isLabeled ? 78 : 26;
        const padY = isLabeled ? 40 : 26;

        const onScreen = !behind && sx > padX + 12 && sx < w - padX - 12 && sy > padY + 12 && sy < h - padY - 12;
        if (wp.type === 'bubble' && onScreen) {
          el.style.display = 'none';
          continue;
        }
        if (wp.type === 'mushroom' && onScreen && dist <= 45) {
          el.style.display = 'none';
          continue;
        }
        if (wp.type === 'door' && onScreen && dist <= 95) {
          el.style.display = 'none';
          continue;
        }
        if (wp.type === 'ring' && onScreen && dist <= 48) {
          el.style.display = 'none';
          continue;
        }
        if (behind) {
          sx = w - sx;
          sy = h - sy;
        }
        // Clamp cleanly inside viewport perimeter edges
        const cx = w * 0.5;
        const cy = h * 0.5;
        let dx = sx - cx;
        let dy = sy - cy;
        if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) dy = -1;
        const scaleX = Math.max(20, w * 0.5 - padX) / Math.max(1, Math.abs(dx));
        const scaleY = Math.max(20, h * 0.5 - padY) / Math.max(1, Math.abs(dy));
        const edgeScale = Math.min(scaleX, scaleY);
        if (behind || edgeScale < 1) {
          sx = cx + dx * edgeScale;
          sy = cy + dy * edgeScale;
        }
        sx = Math.max(padX, Math.min(w - padX, sx));
        sy = Math.max(padY, Math.min(h - padY, sy));

        if (wp.type === 'ring') {
          el.className = 'wayfinder-pip ring-pip';
          el.textContent = `RING · ${dist}m`;
          el.style.removeProperty('--pip-scale');
        } else if (wp.type === 'door') {
          el.className = wp.ready ? 'wayfinder-pip door-pip ready' : 'wayfinder-pip door-pip';
          el.textContent = wp.ready ? `DOOR OPEN · ${dist}m` : `DOOR · ${dist}m`;
          el.style.removeProperty('--pip-scale');
        } else if (wp.type === 'mushroom') {
          el.className = 'wayfinder-pip mushroom-pip';
          el.textContent = `MUSHROOM · ${dist}m`;
          el.style.removeProperty('--pip-scale');
        } else {
          el.className = 'wayfinder-pip bubble-pip';
          el.textContent = '';
          const proxScale = Math.max(0.75, Math.min(1.55, 1.65 - dist / 240));
          el.style.setProperty('--pip-scale', proxScale.toFixed(2));
        }
        el.style.left = `${sx}px`;
        el.style.top = `${sy}px`;
        el.style.display = 'block';
      }
    }

    // --- FLIGHT PHYSICS UPDATE ---
    const forwardVec = new THREE.Vector3();
    const camForwardVec = new THREE.Vector3();
    const idealCamPos = new THREE.Vector3();
    const idealCamLook = new THREE.Vector3();

    function updateFlight(dt, elapsed) {
      const sens = game.state.settings.lookSensitivity;
      const eff = game.state.settings.effectsIntensity;

      // Keyboard steering (respecting optional Up/Down pitch inversion)
      let keyYaw = 0;
      let keyPitch = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) keyYaw += 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) keyYaw -= 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) keyPitch += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) keyPitch -= 1;
      if (game.state.settings.invertKeyboardPitch) {
        keyPitch = -keyPitch;
      }

      // Combine steering sources cleanly (Drag > Keyboard > Gentle Mouse)
      let steerYaw = 0;
      let steerPitch = 0;
      if (activePointerId !== null) {
        steerYaw = -dragSteerX;
        steerPitch = -dragSteerY;
      } else if (keyYaw !== 0 || keyPitch !== 0) {
        steerYaw = keyYaw;
        steerPitch = keyPitch;
      } else if (mouseSteerActive) {
        steerYaw = -mouseSteerX;
        steerPitch = -mouseSteerY;
      }

      const maxTurnSpeed = 1.75 * sens;
      const maxPitchSpeed = 1.32 * sens;
      const targetYawRate = steerYaw * maxTurnSpeed;
      const targetPitchRate = steerPitch * maxPitchSpeed;

      smoothedYawRate += (targetYawRate - smoothedYawRate) * Math.min(1, dt * 8.5);
      smoothedPitchRate += (targetPitchRate - smoothedPitchRate) * Math.min(1, dt * 8.5);

      birdYaw += smoothedYawRate * dt;
      birdPitch = Math.max(-1.05, Math.min(1.05, birdPitch + smoothedPitchRate * dt));

      // Gentle auto-level pitch very slightly when no pitch input is given
      if (Math.abs(steerPitch) < 0.05) {
        birdPitch += (0 - birdPitch) * Math.min(1, dt * 0.45);
      }

      // Soft edge-of-world turn-back
      if (edgeTurnCooldown > 0) edgeTurnCooldown -= dt;
      const boundary = world.getBoundaryInfo(birdPos);
      if (boundary.outside && boundary.inwardDir) {
        const inwardYaw = Math.atan2(-boundary.inwardDir.x, -boundary.inwardDir.z);
        const inwardPitch = Math.asin(Math.max(-0.9, Math.min(0.9, boundary.inwardDir.y)));
        let dyaw = inwardYaw - birdYaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;

        const turnStrength = 0.85 + boundary.ratio * 3.1;
        birdYaw += dyaw * Math.min(1, dt * turnStrength);
        birdPitch += (inwardPitch - birdPitch) * Math.min(1, dt * turnStrength);

        if (edgeTurnCooldown <= 0 && boundary.ratio > 0.12) {
          edgeTurnCooldown = 5.5;
          audio.playEdgeTurn();
          showWhisper('The edge of the void gently turns you back.', 2800);
        }
      }

      // Speed: always flying, Space speeds up, Shift glides, Hoops give a speed burst
      const isBoost = keys.has('Space') || touchBoostHeld;
      const isGlide = (keys.has('ShiftLeft') || keys.has('ShiftRight') || touchGlideHeld) && !isBoost;

      boostBurst = Math.max(0, boostBurst - dt * 0.45);
      const baseTarget = isBoost ? 41.0 : isGlide ? 14.5 : 24.5;
      const targetSpeed = baseTarget + boostBurst * 26.0;
      currentSpeed += (targetSpeed - currentSpeed) * Math.min(1, dt * 5.0);

      // Compute forward direction (-Z rotated by YXZ euler)
      forwardVec.set(
        -Math.sin(birdYaw) * Math.cos(birdPitch),
        Math.sin(birdPitch),
        -Math.cos(birdYaw) * Math.cos(birdPitch)
      );
      forwardVec.normalize();

      // Advance bird position
      birdPos.addScaledVector(forwardVec, currentSpeed * dt);

      // Update world entities & forces
      flightCamera.getWorldDirection(camForwardVec);
      const worldResult = world.update(dt, elapsed, {
        birdPos,
        camera: flightCamera,
        cameraForward: camForwardVec,
        effectsIntensity: eff,
        blackHolesDisabled: game.state.cheats.blackHolesDisabled,
        showCheatLabels: game.state.cheats.showAnswers
      });

      if (respawnGraceTimer > 0) {
        respawnGraceTimer = Math.max(0, respawnGraceTimer - dt);
      }

      // Apply black hole gravitational pull (paused briefly after respawn)
      if (respawnGraceTimer <= 0 && worldResult.pullVector.lengthSq() > 0.001) {
        birdPos.addScaledVector(worldResult.pullVector, dt);
      }

      // Hoop speed burst
      if (worldResult.hoopTriggered) {
        boostBurst = 1.0;
        audio.playHoopBoost();
        showWhisper('Kaleidoscope burst!', 1500);
      }

      // Gravity escape relief chime (when pulling free from strong black hole gravity)
      if (gravityEscapeCooldown > 0) gravityEscapeCooldown -= dt;
      if (respawnGraceTimer <= 0) {
        if (worldResult.maxPullNorm > peakPullInZone) {
          peakPullInZone = worldResult.maxPullNorm;
        }
        if (worldResult.maxPullNorm < 0.14) {
          if (peakPullInZone >= 0.5 && gravityEscapeCooldown <= 0) {
            audio.playGravityEscape();
            gravityEscapeCooldown = 4.5;
          }
          peakPullInZone = 0;
        }
      } else {
        peakPullInZone = 0;
      }

      // Stage 3 gaze warning whisper & stereo flank presence whisper
      if (gazeWhisperCooldown > 0) gazeWhisperCooldown -= dt;
      if (flankWhisperCooldown > 0) flankWhisperCooldown -= dt;
      if (game.state.stageNum === 3 && worldResult.maxGazeIntensity > 0.42 && gazeWhisperCooldown <= 0) {
        gazeWhisperCooldown = 4.2;
        showWhisper('A black hole grows while you look at it — look ahead to the golden ring!', 2800);
      }
      if (
        game.state.stageNum === 3 &&
        !game.state.cheats.blackHolesDisabled &&
        worldResult.nearestBhDist < 125 &&
        flankWhisperCooldown <= 0
      ) {
        flankWhisperCooldown = 3.2;
        audio.playFlankWhisper(worldResult.nearestBhPan);
      }

      // Position & orient bird
      bird.root.position.copy(birdPos);
      bird.root.rotation.set(birdPitch, birdYaw, 0, 'YXZ');

      const speedNorm = Math.max(0, Math.min(1, (currentSpeed - 14) / 30));
      bird.update(dt, {
        speedNorm,
        isGliding: isGlide,
        turnRate: smoothedYawRate / Math.max(0.4, sens),
        pitchRate: smoothedPitchRate / Math.max(0.4, sens),
        boostBurst,
        effectsIntensity: eff,
        onFlap: (intensity) => audio.playWingFlap(intensity)
      });

      // Chase camera positioned smoothly just behind & slightly above the bird (pulling back gently on portrait phones)
      const portraitPull = flightCamera.aspect < 1 ? (1 - flightCamera.aspect) * 5.6 : 0;
      const camBackDist = 8.8 + portraitPull + boostBurst * 1.4;
      const camHeight = 2.35 + portraitPull * 0.28 - birdPitch * 0.9;
      idealCamPos.copy(birdPos).addScaledVector(forwardVec, -camBackDist);
      idealCamPos.y += camHeight;
      camPos.lerp(idealCamPos, Math.min(1, dt * 7.8));
      flightCamera.position.copy(camPos);

      idealCamLook.copy(birdPos).addScaledVector(forwardVec, 15.0);
      idealCamLook.y += 0.5;
      camLook.lerp(idealCamLook, Math.min(1, dt * 10.5));
      flightCamera.lookAt(camLook);

      // Gentle dynamic FOV on speed bursts (scaled by effects intensity)
      const targetFov = 60 + (speedNorm * 5 + boostBurst * 7) * (0.35 + eff * 0.65);
      if (Math.abs(flightCamera.fov - targetFov) > 0.05) {
        flightCamera.fov += (targetFov - flightCamera.fov) * Math.min(1, dt * 6);
        flightCamera.updateProjectionMatrix();
      }

      // Vignettes & audio
      speedVignette.style.opacity = String(
        Math.min(0.85, (Math.max(0, speedNorm - 0.55) * 0.7 + boostBurst * 0.65) * eff)
      );
      gravityVignette.style.opacity = String(
        Math.min(0.92, Math.max(worldResult.maxPullNorm * 0.88, worldResult.maxGazeIntensity * 0.52))
      );

      audio.updateFlight(dt, speedNorm, Math.max(worldResult.maxPullNorm, worldResult.maxGazeIntensity * 0.65), true);
      updateWayfinder();

      // Check collisions (Enlightenment Ring, Black Hole Swallow, Bubble Pop, Door to Hall of Mirrors, Mushroom Pickup)
      if (sceneFadeBusy) return;
      if (worldResult.reachedEnlightenment) {
        triggerEnlightenment();
        return;
      }
      if (respawnGraceTimer <= 0 && worldResult.swallowedBy) {
        startBlackHoleFall(worldResult.swallowedBy);
        return;
      }
      if (worldResult.bubblePopped) {
        const bp = worldResult.bubblePopped;
        audio.playBubblePop(bp.poppedCount, bp.totalBubbles);
        if (bp.allPopped && bp.mushroomAppeared) {
          audio.playMushroomAppear();
          showWhisper('All 5 bubbles popped — a glowing mushroom appears with a clue!', 4200);
        } else {
          const left = bp.totalBubbles - bp.poppedCount;
          showWhisper(
            left === 1
              ? `Bubble ${bp.poppedCount} / ${bp.totalBubbles} popped — 1 bubble left!`
              : `Bubble ${bp.poppedCount} / ${bp.totalBubbles} popped`,
            1700
          );
        }
        updateHud();
      }
      if (worldResult.mirrorDoorEntered) {
        audio.playMushroomEnter();
        enteredHallViaDoor = true;
        runFadeToBlackTransition(() => {
          openJournal('hall');
        }, 0.42, 0.14, 0.46);
        return;
      }
      if (worldResult.collectedMushroomHit) {
        const hit = worldResult.collectedMushroomHit;
        game.collectImpression(hit.id);
        world.setMushroomCollected(hit.id, true);
        updateHud();
        audio.playMushroomEnter();
        runFadeToBlackTransition(() => {
          enterMirror(hit.impression, 'flying', true);
        }, 0.52, 0.22, 0.58);
      }
    }

    // Idle title flight camera
    function updateTitlePreview(dt, elapsed) {
      birdPos.set(Math.sin(elapsed * 0.28) * 14, Math.sin(elapsed * 0.45) * 4, 24 - Math.cos(elapsed * 0.28) * 10);
      bird.root.position.copy(birdPos);
      bird.root.rotation.set(Math.cos(elapsed * 0.45) * 0.1, Math.atan2(-Math.cos(elapsed * 0.28), Math.sin(elapsed * 0.28)), 0, 'YXZ');
      bird.update(dt, {
        speedNorm: 0.45,
        isGliding: false,
        turnRate: 0.28,
        pitchRate: 0,
        boostBurst: 0,
        effectsIntensity: game.state.settings.effectsIntensity
      });

      flightCamera.position.set(birdPos.x + 4, birdPos.y + 3.2, birdPos.z + 10.5);
      flightCamera.lookAt(birdPos.x, birdPos.y + 0.2, birdPos.z - 6);
      flightCamera.getWorldDirection(camForwardVec);

      world.update(dt, elapsed, {
        birdPos: null,
        camera: flightCamera,
        cameraForward: camForwardVec,
        effectsIntensity: game.state.settings.effectsIntensity,
        blackHolesDisabled: game.state.cheats.blackHolesDisabled,
        showCheatLabels: false
      });
    }

    // --- SETTINGS & CHEAT PANEL ---
    function updateCheatPanelUI() {
      const life = game.getLife();
      cheatAnswersState.textContent = game.state.cheats.showAnswers ? 'ON' : 'OFF';
      cheatShowAnswersBtn.classList.toggle('active', game.state.cheats.showAnswers);

      cheatBhState.textContent = game.state.cheats.blackHolesDisabled ? 'OFF' : 'ON';
      cheatToggleBhBtn.classList.toggle('active', game.state.cheats.blackHolesDisabled);

      cheatLifeLabel.textContent = life.shortName;
    }

    function toggleCheatPanel(forceState) {
      const show = forceState !== undefined ? forceState : cheatPanel.classList.contains('hidden');
      cheatPanel.classList.toggle('hidden', !show);
      updateCheatPanelUI();
    }

    function cheatGatherEverything() {
      const stage = game.getStage();
      if (stage.id === 3) {
        showWhisper('Stage III has no mushrooms — fly through the distant ring (or use Skip Stage).', 3200);
        return;
      }
      const addedIds = game.gatherAllInStage();
      if (world.clearBubbles) world.clearBubbles();
      for (const imp of stage.impressions) {
        world.setMushroomCollected(imp.id, true);
        if (!game.state.snapshots[imp.id]) {
          const snap = hall.captureSnapshot(renderer, imp);
          game.setSnapshot(imp.id, snap);
        }
      }
      updateHud();
      if (game.state.mode === 'journal') {
        renderJournal();
      }
      showWhisper(
        addedIds.length > 0
          ? `Dev Cheat: Gathered all ${stage.impressions.length} impressions!`
          : 'All impressions in this stage are already gathered.',
        3000
      );
    }

    function cheatSkipStage() {
      cancelSceneFade();
      audio.stopMirrorAmbience();
      if (game.state.mode === 'title') {
        game.state.mode = 'flying';
      }
      if (game.state.stageNum === 1) {
        game.setStage(2);
        game.state.mode = 'flying';
        loadCurrentStageWorld();
        setActiveOverlays();
      } else if (game.state.stageNum === 2) {
        game.setStage(3);
        game.state.mode = 'flying';
        loadCurrentStageWorld();
        setActiveOverlays();
      } else {
        triggerEnlightenment();
      }
    }

    function cheatSwitchLife() {
      cancelSceneFade();
      audio.stopMirrorAmbience();
      const nextId = Data.getNextLifeId(game.state.lifeId);
      game.startLife(nextId);
      game.state.mode = 'flying';
      loadCurrentStageWorld();
      setActiveOverlays();
      showWhisper(`Dev Cheat: Switched life to ${game.getLife().fullName} (${game.getLife().eraSummary}).`, 3600);
    }

    // --- FULLSCREEN BY DEFAULT (gracefully hidden on browsers without Fullscreen API, e.g. iOS Safari) ---
    let userManuallyExitedFullscreen = false;
    let wasFullscreen = false;
    const hasFullscreenApi =
      typeof document.documentElement.requestFullscreen === 'function' ||
      typeof document.documentElement.webkitRequestFullscreen === 'function';
    const fullscreenSupported =
      hasFullscreenApi &&
      (isEmbeddedTest || document.fullscreenEnabled !== false || document.webkitFullscreenEnabled === true);

    if (!fullscreenSupported) {
      if (btnToggleFullscreen) btnToggleFullscreen.classList.add('hidden');
      if (btnJournalFullscreen) btnJournalFullscreen.classList.add('hidden');
      if (settingRowFullscreen) settingRowFullscreen.classList.add('hidden');
    }

    function isFullscreenActive() {
      return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    }

    function syncFullscreenUI() {
      if (!fullscreenSupported) return;
      const fs = isFullscreenActive();
      if (wasFullscreen && !fs) {
        userManuallyExitedFullscreen = true;
      }
      wasFullscreen = fs;
      if (btnToggleFullscreen) {
        btnToggleFullscreen.textContent = fs ? '⤢' : '⛶';
        btnToggleFullscreen.title = fs ? 'Exit Fullscreen (F)' : 'Enter Fullscreen (F)';
      }
      if (btnJournalFullscreen) {
        btnJournalFullscreen.textContent = fs ? '⤢' : '⛶';
        btnJournalFullscreen.title = fs ? 'Exit Fullscreen (F)' : 'Enter Fullscreen (F)';
      }
      if (btnSettingsFullscreen) {
        btnSettingsFullscreen.textContent = fs ? 'Exit Fullscreen' : 'Enter Fullscreen';
      }
    }

    function requestGameFullscreen(isAuto) {
      if (!fullscreenSupported || window.__HEADLESS_RENDERER_ACTIVE__) return;
      if (isAuto) {
        if (userManuallyExitedFullscreen) return;
        try {
          if (window.self !== window.top) return; // Keep embedded test iframes untouched on auto-start
        } catch (_) {}
      }
      if (isFullscreenActive()) return;
      const root = document.documentElement;
      const fn = root.requestFullscreen || root.webkitRequestFullscreen;
      if (typeof fn === 'function') {
        try {
          const p = fn.call(root, { navigationUI: 'hide' });
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_) {}
      }
    }

    function exitGameFullscreen() {
      userManuallyExitedFullscreen = true;
      if (!isFullscreenActive()) return;
      const fn = document.exitFullscreen || document.webkitExitFullscreen;
      if (typeof fn === 'function') {
        try {
          const p = fn.call(document);
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_) {}
      }
    }

    function toggleGameFullscreen() {
      if (!fullscreenSupported) return;
      if (isFullscreenActive()) {
        exitGameFullscreen();
      } else {
        userManuallyExitedFullscreen = false;
        requestGameFullscreen(false);
      }
    }

    document.addEventListener('fullscreenchange', () => {
      syncFullscreenUI();
      handleViewportResize();
    });
    document.addEventListener('webkitfullscreenchange', () => {
      syncFullscreenUI();
      handleViewportResize();
    });
    syncFullscreenUI();

    // Enter fullscreen immediately if permitted, and on the very first user gesture anywhere in the app
    requestGameFullscreen(true);
    function ensureDefaultFullscreenOnFirstGesture(e) {
      if (!fullscreenSupported || userManuallyExitedFullscreen || isFullscreenActive()) return;
      if (e && e.target && e.target.closest && e.target.closest('#btn-toggle-fullscreen, #btn-journal-fullscreen, #btn-settings-fullscreen')) {
        return;
      }
      if (e && e.code && (e.code === 'KeyF' || e.code === 'Escape')) return;
      requestGameFullscreen(true);
    }
    window.addEventListener('pointerdown', ensureDefaultFullscreenOnFirstGesture, { passive: true });
    window.addEventListener('keydown', ensureDefaultFullscreenOnFirstGesture, { passive: true });

    // --- EVENT BINDINGS ---
    btnStartFlight.addEventListener('click', () => {
      audio.unlock();
      requestGameFullscreen(true);
      game.state.mode = 'flying';
      loadCurrentStageWorld();
      setActiveOverlays();
    });

    if (btnStartFresh) {
      btnStartFresh.addEventListener('click', () => {
        audio.unlock();
        requestGameFullscreen(true);
        game.clearSavedProgress();
        syncTitleActions();
        game.state.mode = 'flying';
        loadCurrentStageWorld();
        setActiveOverlays();
      });
    }

    if (btnToggleFullscreen) btnToggleFullscreen.addEventListener('click', toggleGameFullscreen);
    if (btnJournalFullscreen) btnJournalFullscreen.addEventListener('click', toggleGameFullscreen);
    if (btnSettingsFullscreen) btnSettingsFullscreen.addEventListener('click', toggleGameFullscreen);

    document.getElementById('btn-close-journal').addEventListener('click', () => {
      audio.unlock();
      closeJournalToFlight();
    });

    btnHallPrev.addEventListener('click', () => {
      audio.unlock();
      hall.stepGalleryMirror(-1);
    });

    btnHallNext.addEventListener('click', () => {
      audio.unlock();
      hall.stepGalleryMirror(1);
    });

    // Full Card Spotlight Modal bindings
    btnCloseFullCard.addEventListener('click', closeFullCard);
    btnFullCardDone.addEventListener('click', closeFullCard);
    fullCardModal.addEventListener('click', (e) => {
      if (e.target === fullCardModal) closeFullCard();
    });
    btnFullCardPrev.addEventListener('click', () => {
      audio.unlock();
      stepFullCard(-1);
    });
    btnFullCardNext.addEventListener('click', () => {
      audio.unlock();
      stepFullCard(1);
    });

    function inspectFullCardIn3D() {
      if (!activeFullCardId || sceneFadeBusy) return;
      const imp = game.getCollectedImpressions().find((i) => i.id === activeFullCardId);
      if (!imp) return;
      audio.unlock();
      audio.playMushroomEnter();
      runFadeToBlackTransition(() => {
        closeFullCard();
        enterMirror(imp, 'journal', true);
      }, 0.42, 0.16, 0.48);
    }
    btnFullCardInspect3D.addEventListener('click', (e) => {
      e.stopPropagation();
      inspectFullCardIn3D();
    });
    fullCardHero.addEventListener('click', inspectFullCardIn3D);

    fullCardSortRow.querySelectorAll('.sort-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.unlock();
        if (!activeFullCardId) return;
        if (game.setSort(activeFullCardId, btn.dataset.cat)) {
          audio.playSortTap();
          renderJournal();
        }
      });
    });

    document.getElementById('btn-title-settings').addEventListener('click', openSettings);

    document.getElementById('btn-fly-on').addEventListener('click', () => {
      audio.unlock();
      leaveMirror();
    });

    mirrorQuickSort.querySelectorAll('.sort-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.unlock();
        if (!game.state.activeImpressionId) return;
        if (game.setSort(game.state.activeImpressionId, btn.dataset.cat)) {
          audio.playSortTap();
          updateMirrorSortUI();
        }
      });
    });

    tabSorting.addEventListener('click', () => switchJournalTab('hall'));
    tabAnswer.addEventListener('click', () => switchJournalTab('answer'));

    function runTestSorting() {
      audio.unlock();
      const res = game.testSorting();
      const isGold = res.status === 'locked' || res.status === 'all_locked';
      journalFeedback.textContent = res.message;
      journalFeedback.classList.toggle('gold', isGold);
      if (fullCardFeedback) {
        fullCardFeedback.textContent = res.message;
        fullCardFeedback.classList.toggle('gold', isGold);
      }
      if (res.status === 'locked') {
        audio.playGoldLock();
      } else if (res.status !== 'all_locked') {
        audio.playSoftError();
      }
      renderJournal();
      updateHud();
      if (res.status === 'locked' && res.lockedNow.length > 0 && !activeFullCardId) {
        hall.focusMirror(res.lockedNow[0]);
      }
    }

    document.getElementById('btn-test-sorting').addEventListener('click', runTestSorting);
    if (btnFullCardTest) {
      btnFullCardTest.addEventListener('click', runTestSorting);
    }

    btnSubmitAnswer.addEventListener('click', () => {
      audio.unlock();
      if (performance.now() < answerCooldownUntil) return;
      const res = game.submitStageAnswer(game.state.selectedAnswers);
      if (res.correct) {
        answerFeedback.textContent = '';
        answerCooldownUntil = 0;
        if (answerCooldownTimer) clearTimeout(answerCooldownTimer);
        showStageComplete(res);
      } else {
        audio.playSoftError();
        answerFeedback.textContent = res.message;
        if (game.canAnswerStage()) {
          answerCooldownUntil = performance.now() + 1200;
          syncSubmitAnswerButton();
          if (answerCooldownTimer) clearTimeout(answerCooldownTimer);
          answerCooldownTimer = setTimeout(() => {
            answerCooldownUntil = 0;
            syncSubmitAnswerButton();
          }, 1220);
        }
      }
    });

    btnNextStage.addEventListener('click', () => {
      audio.unlock();
      advanceAfterStageComplete();
    });

    document.getElementById('btn-be-born-again').addEventListener('click', () => {
      audio.unlock();
      const nextLife = Data.getNextLifeId(game.state.lifeId);
      game.startLife(nextLife);
      game.state.mode = 'flying';
      loadCurrentStageWorld();
      setActiveOverlays();
      showWhisper('You are born again into another forgotten life.', 4500);
    });

    document.getElementById('btn-replay-life').addEventListener('click', () => {
      audio.unlock();
      game.startLife(game.state.lifeId);
      game.state.mode = 'flying';
      loadCurrentStageWorld();
      setActiveOverlays();
    });

    // Settings Modal
    function openSettings() {
      settingsModal.classList.remove('hidden');
    }
    function closeSettings() {
      settingsModal.classList.add('hidden');
    }
    document.getElementById('btn-open-settings').addEventListener('click', openSettings);
    document.getElementById('btn-mirror-settings').addEventListener('click', openSettings);
    document.getElementById('btn-close-settings').addEventListener('click', closeSettings);

    function syncInvertPitchButton() {
      const inv = Boolean(game.state.settings.invertKeyboardPitch);
      btnToggleInvertPitch.textContent = inv ? 'Inverted: ON' : 'Inverted: OFF';
      btnToggleInvertPitch.classList.toggle('ready-glow', inv);
    }

    function syncMouseSteerButton() {
      if (!btnToggleMouseSteer) return;
      const enabled = Boolean(game.state.settings.mouseHoverSteering);
      btnToggleMouseSteer.textContent = enabled ? 'Hover: ON' : 'Hover: OFF';
      btnToggleMouseSteer.classList.toggle('ready-glow', enabled);
    }

    function syncSettingsUI() {
      const s = game.state.settings;
      sliderEffects.value = String(Math.round(s.effectsIntensity * 100));
      valEffects.textContent = `${Math.round(s.effectsIntensity * 100)}%`;
      sliderSensitivity.value = String(Math.round(s.lookSensitivity * 100));
      valSensitivity.textContent = `${s.lookSensitivity.toFixed(2)}×`;
      audio.setEnabled(s.soundEnabled);
      btnToggleSound.textContent = s.soundEnabled ? 'Sound: ON' : 'Sound: OFF';
      syncInvertPitchButton();
      syncMouseSteerButton();
    }

    sliderEffects.addEventListener('input', () => {
      const v = Number(sliderEffects.value) / 100;
      game.state.settings.effectsIntensity = v;
      valEffects.textContent = `${Math.round(v * 100)}%`;
      game.saveProgress();
    });

    sliderSensitivity.addEventListener('input', () => {
      const v = Number(sliderSensitivity.value) / 100;
      game.state.settings.lookSensitivity = v;
      valSensitivity.textContent = `${v.toFixed(2)}×`;
      game.saveProgress();
    });

    btnToggleSound.addEventListener('click', () => {
      audio.unlock();
      game.state.settings.soundEnabled = !game.state.settings.soundEnabled;
      audio.setEnabled(game.state.settings.soundEnabled);
      btnToggleSound.textContent = game.state.settings.soundEnabled ? 'Sound: ON' : 'Sound: OFF';
      game.saveProgress();
    });

    btnToggleInvertPitch.addEventListener('click', () => {
      audio.unlock();
      game.state.settings.invertKeyboardPitch = !game.state.settings.invertKeyboardPitch;
      syncInvertPitchButton();
      game.saveProgress();
      try {
        localStorage.setItem('mirrors_invert_kb_pitch', game.state.settings.invertKeyboardPitch ? '1' : '0');
      } catch (_) {}
    });

    if (btnToggleMouseSteer) {
      btnToggleMouseSteer.addEventListener('click', () => {
        audio.unlock();
        game.state.settings.mouseHoverSteering = !game.state.settings.mouseHoverSteering;
        if (!game.state.settings.mouseHoverSteering) {
          mouseSteerActive = false;
          mouseSteerX = 0;
          mouseSteerY = 0;
        }
        syncMouseSteerButton();
        game.saveProgress();
      });
    }

    if (btnResetProgress) {
      btnResetProgress.addEventListener('click', () => {
        audio.unlock();
        cancelSceneFade();
        audio.stopMirrorAmbience();
        const wasOnTitle = game.state.mode === 'title';
        game.clearSavedProgress();
        closeSettings();
        syncTitleActions();
        game.state.mode = wasOnTitle ? 'title' : 'flying';
        loadCurrentStageWorld();
        setActiveOverlays();
        if (!wasOnTitle) {
          showWhisper('Progress reset — beginning Life I anew.', 3400);
        }
      });
    }

    // Cheat Buttons
    document.getElementById('btn-toggle-cheat').addEventListener('click', () => toggleCheatPanel());
    document.getElementById('btn-mirror-cheat').addEventListener('click', () => toggleCheatPanel());
    document.getElementById('btn-journal-cheat').addEventListener('click', () => toggleCheatPanel());
    document.getElementById('btn-close-cheat').addEventListener('click', () => toggleCheatPanel(false));

    cheatShowAnswersBtn.addEventListener('click', () => {
      game.state.cheats.showAnswers = !game.state.cheats.showAnswers;
      world.setShowCheatLabels(game.state.cheats.showAnswers);
      updateCheatPanelUI();
      if (game.state.mode === 'mirror') updateMirrorSortUI();
      if (game.state.mode === 'journal') renderJournal();
    });

    document.getElementById('cheat-gather-all').addEventListener('click', cheatGatherEverything);
    document.getElementById('cheat-skip-stage').addEventListener('click', cheatSkipStage);

    cheatToggleBhBtn.addEventListener('click', () => {
      game.state.cheats.blackHolesDisabled = !game.state.cheats.blackHolesDisabled;
      updateCheatPanelUI();
      showWhisper(
        game.state.cheats.blackHolesDisabled ? 'Dev Cheat: Black holes disabled.' : 'Dev Cheat: Black holes enabled.',
        2200
      );
    });

    document.getElementById('cheat-switch-life').addEventListener('click', cheatSwitchLife);

    // Touch Boost / Glide Hold Buttons (works smoothly on phone & mouse!)
    function bindHoldButton(btn, onChange) {
      const start = (e) => {
        e.preventDefault();
        e.stopPropagation();
        audio.unlock();
        btn.classList.add('active');
        onChange(true);
      };
      const end = (e) => {
        e.preventDefault();
        btn.classList.remove('active');
        onChange(false);
      };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', end);
      btn.addEventListener('pointercancel', end);
      btn.addEventListener('pointerleave', end);
    }
    bindHoldButton(btnTouchGlide, (v) => {
      touchGlideHeld = v;
    });
    bindHoldButton(btnTouchBoost, (v) => {
      touchBoostHeld = v;
    });

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      audio.unlock();
      if (e.code === 'KeyK') {
        e.preventDefault();
        toggleCheatPanel();
        return;
      }

      if (e.code === 'KeyF') {
        e.preventDefault();
        toggleGameFullscreen();
        return;
      }

      if (!settingsModal.classList.contains('hidden')) {
        if (e.code === 'Escape') closeSettings();
        return;
      }

      if (game.state.mode === 'mirror') {
        if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          leaveMirror();
        }
        return;
      }

      if (game.state.mode === 'journal') {
        if (e.code === 'Escape') {
          if (activeFullCardId) {
            closeFullCard();
          } else {
            closeJournalToFlight();
          }
          return;
        }
        if (e.code === 'ArrowLeft') {
          e.preventDefault();
          if (activeFullCardId) {
            stepFullCard(-1);
          } else if (activeJournalTab === 'hall') {
            hall.stepGalleryMirror(-1);
          }
          return;
        }
        if (e.code === 'ArrowRight') {
          e.preventDefault();
          if (activeFullCardId) {
            stepFullCard(1);
          } else if (activeJournalTab === 'hall') {
            hall.stepGalleryMirror(1);
          }
          return;
        }
      }

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (
        game.state.mode === 'flying' &&
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
      ) {
        // Pause passive mouse hover steering until the user deliberately moves the mouse again
        mouseSteerSuppressedByKey = true;
        suppressedMouseX = lastKnownMouseX;
        suppressedMouseY = lastKnownMouseY;
        mouseSteerActive = false;
        mouseSteerX = 0;
        mouseSteerY = 0;
      }
      keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      keys.delete(e.code);
    });

    // Pointer / Mouse / Touch Steering & Hall of Mirrors Orbit
    const canvasEl = renderer.domElement;

    canvasEl.addEventListener('pointerdown', (e) => {
      audio.unlock();
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activeTouches.size === 2) {
        const pts = Array.from(activeTouches.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        return;
      }

      if (activePointerId === null) {
        activePointerId = e.pointerId;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        dragSteerX = 0;
        dragSteerY = 0;
        hallDragMoved = 0;
        try {
          canvasEl.setPointerCapture(e.pointerId);
        } catch (_) {}

        if (game.state.mode === 'flying') {
          steerIndicator.style.left = `${dragStartX}px`;
          steerIndicator.style.top = `${dragStartY}px`;
          steerDot.style.left = '50%';
          steerDot.style.top = '50%';
          steerIndicator.classList.add('visible');
        }
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (activeTouches.has(e.pointerId)) {
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // Two-finger pinch zoom inside Hall of Mirrors (miniworld OR live 3D gallery)
      if ((game.state.mode === 'mirror' || isHall3DInteractive()) && activeTouches.size === 2) {
        const pts = Array.from(activeTouches.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist !== null) {
          hall.zoomBy((lastPinchDist - dist) * 0.018);
        }
        lastPinchDist = dist;
        return;
      }

      // Active drag handling (Hall of Mirrors orbit OR Flight drag steering)
      if (activePointerId === e.pointerId) {
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        hallDragMoved += Math.hypot(dx, dy);

        if (game.state.mode === 'mirror' || isHall3DInteractive()) {
          hall.rotateBy(dx, dy, game.state.settings.lookSensitivity);
        } else if (game.state.mode === 'flying') {
          const maxR = 82;
          const offX = e.clientX - dragStartX;
          const offY = e.clientY - dragStartY;
          dragSteerX = Math.max(-1, Math.min(1, offX / maxR));
          dragSteerY = Math.max(-1, Math.min(1, offY / maxR));
          steerDot.style.left = `${50 + dragSteerX * 36}%`;
          steerDot.style.top = `${50 + dragSteerY * 36}%`;
        }
        return;
      }

      // Desktop hover highlight over 3D mirror cards inside the Hall of Mirrors
      if (e.pointerType === 'mouse' && isHall3DInteractive()) {
        if (e.target !== canvasEl) {
          hall.setHoveredMirror(-1);
          canvasEl.style.cursor = 'default';
        } else {
          const hit = hall.pickMirrorAt(e.clientX, e.clientY, canvasEl);
          if (hit && hit.collected) {
            hall.setHoveredMirror(hit.index);
            canvasEl.style.cursor = 'pointer';
          } else {
            hall.setHoveredMirror(-1);
            canvasEl.style.cursor = 'grab';
          }
        }
        return;
      }

      // Desktop gentle hover mouse steering while flying (pauses cleanly over HUD buttons & when keyboard steering)
      if (e.pointerType === 'mouse' && game.state.mode === 'flying') {
        lastKnownMouseX = e.clientX;
        lastKnownMouseY = e.clientY;
        if (!game.state.settings.mouseHoverSteering) {
          mouseSteerActive = false;
          mouseSteerX = 0;
          mouseSteerY = 0;
          return;
        }
        if (mouseSteerSuppressedByKey) {
          if (Math.hypot(e.clientX - suppressedMouseX, e.clientY - suppressedMouseY) < 8) {
            return;
          }
          mouseSteerSuppressedByKey = false;
        }
        if (e.target !== canvasEl) {
          mouseSteerActive = false;
          mouseSteerX = 0;
          mouseSteerY = 0;
          return;
        }
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = (e.clientY / window.innerHeight) * 2 - 1;
        const dead = 0.14;
        const applyDead = (v) => {
          const abs = Math.abs(v);
          if (abs < dead) return 0;
          return Math.sign(v) * Math.min(1, (abs - dead) / (1 - dead));
        };
        mouseSteerX = applyDead(nx) * 0.85;
        mouseSteerY = applyDead(ny) * 0.85;
        mouseSteerActive = true;
      }
    });

    function releasePointer(e) {
      activeTouches.delete(e.pointerId);
      if (activeTouches.size < 2) lastPinchDist = null;
      if (activePointerId === e.pointerId) {
        const wasTap = hallDragMoved < 10 && e.type === 'pointerup';
        activePointerId = null;
        dragSteerX = 0;
        dragSteerY = 0;
        steerIndicator.classList.remove('visible');

        // Direct click/tap on a 3D mirror card inside the Hall of Mirrors opens its Full Card!
        if (wasTap && isHall3DInteractive()) {
          const hit = hall.pickMirrorAt(e.clientX, e.clientY, canvasEl);
          if (hit && hit.impression) {
            if (hit.collected) {
              openFullCard(hit.impression.id);
            } else {
              journalFeedback.textContent = `Memory #${hit.index + 1} is still hidden in the void — pop 5 bubbles to summon its mushroom and uncover it.`;
              journalFeedback.classList.remove('gold');
            }
          }
        }
      }
    }
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);

    canvasEl.addEventListener(
      'wheel',
      (e) => {
        if (game.state.mode === 'mirror' || isHall3DInteractive()) {
          e.preventDefault();
          hall.zoomBy(e.deltaY * 0.005);
        }
      },
      { passive: false }
    );

    function handleViewportResize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      renderer.setSize(w, h);
      flightCamera.aspect = w / h;
      flightCamera.updateProjectionMatrix();
      hall.setAspect(w / h);
    }

    window.addEventListener('resize', handleViewportResize);

    // --- RESTORE SAVED PROGRESS & SETTINGS (skipped on automated test boot so tests start cleanly on Stage 1) ---
    if (!isEmbeddedTest) {
      game.loadSavedProgress();
      try {
        if (!localStorage.getItem('mirrors_save_v1') && localStorage.getItem('mirrors_invert_kb_pitch') === '1') {
          game.state.settings.invertKeyboardPitch = true;
        }
      } catch (_) {}
    }
    syncSettingsUI();
    syncTitleActions();

    // --- INITIAL WORLD LOAD (live behind title screen) ---
    loadCurrentStageWorld();
    setActiveOverlays();

    // --- MAIN RENDER LOOP ---
    let lastTime = performance.now();
    let elapsed = 0;

    function animate(now) {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      updateSceneFade(dt);

      const mode = game.state.mode;
      if (mode === 'title') {
        updateTitlePreview(dt, elapsed);
        renderer.render(flightScene, flightCamera);
      } else if (mode === 'flying') {
        updateFlight(dt, elapsed);
        renderer.render(flightScene, flightCamera);
      } else if (mode === 'falling') {
        updateBlackHoleFall(dt);
        renderer.render(flightScene, flightCamera);
      } else if (mode === 'mirror' || mode === 'journal') {
        hall.update(dt, game.state.settings.effectsIntensity);
        audio.updateFlight(dt, 0, 0, false);
        renderer.render(hall.scene, hall.camera);
      } else {
        // Stage Complete, Enlightenment — slow ambient void background
        audio.updateFlight(dt, 0, 0, false);
        world.update(dt * 0.35, elapsed, {
          birdPos: null,
          camera: flightCamera,
          cameraForward: camForwardVec,
          effectsIntensity: game.state.settings.effectsIntensity * 0.7,
          blackHolesDisabled: game.state.cheats.blackHolesDisabled,
          showCheatLabels: false
        });
        renderer.render(flightScene, flightCamera);
      }
    }

    requestAnimationFrame(animate);

    // Expose clean test/debug hooks for automated verification
    window.__MIRRORS_DEBUG__ = {
      game,
      world,
      hall,
      bird,
      getBirdPos: () => birdPos.clone(),
      teleportTo: (x, y, z) => {
        birdPos.set(x, y, z);
      },
      flyIntoFirstBubble: () => {
        const b = world.getFirstUnpoppedBubble();
        if (!b) return false;
        birdPos.copy(b.pos);
        return true;
      },
      flyIntoFirstMushroom: () => {
        const m = world.getFirstUncollectedMushroom();
        if (!m) return false;
        m.spawnGrace = 0;
        birdPos.copy(m.pos);
        return true;
      },
      triggerBlackHoleSwallow: () => {
        const bhs = world.getBlackHoles();
        if (bhs.length > 0) {
          startBlackHoleFall(bhs[0]);
          return true;
        }
        return false;
      },
      flyIntoMirrorDoor: () => {
        const door = world.getMirrorDoor();
        if (!door) return false;
        world.setDoorCooldown(0);
        birdPos.copy(door.pos);
        return true;
      },
      flyIntoEnlightenmentRing: () => {
        const ring = world.getEnlightenmentRing();
        if (!ring) return false;
        birdPos.copy(ring.pos);
        return true;
      },
      cheatGatherEverything,
      cheatSkipStage,
      cheatSwitchLife,
      openJournal,
      openFullCard,
      closeFullCard,
      getActiveFullCardId: () => activeFullCardId,
      getMouseSteerState: () => ({
        active: mouseSteerActive,
        suppressed: mouseSteerSuppressedByKey,
        x: mouseSteerX,
        y: mouseSteerY
      }),
      syncTitleActions,
      leaveMirror
    };
  }

  window.MirrorsGame = { boot };
})();
