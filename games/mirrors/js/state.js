(function () {
  'use strict';

  function createGameState(dataModule) {
    const Data = dataModule || (typeof window !== 'undefined' ? window.MirrorsData : null);
    const SAVE_KEY = 'mirrors_save_v1';
    const MIN_LOCKED_TO_ANSWER = 3;

    const state = {
      lifeId: 'mozart',
      stageNum: 1,
      mode: 'title', // title | flying | mirror | journal | falling | stageComplete | enlightened
      activeImpressionId: null,
      mirrorReturnMode: 'flying', // 'flying' or 'journal' when revisiting from journal

      discoveredName: false,
      discoveredEra: false,
      completedLives: new Set(),

      collectedOrder: [], // impression ids collected in current stage, in order
      userSorts: {}, // impressionId -> 'past'|'now'|'future'|'dream'
      lockedIds: new Set(), // impressionIds locked in gold
      snapshots: {}, // impressionId -> dataURL
      selectedAnswers: {}, // field.key -> chosen option string

      settings: {
        effectsIntensity: 0.75, // 0.0 to 1.0
        lookSensitivity: 1.0, // 0.25 to 2.5
        soundEnabled: true,
        invertKeyboardPitch: false,
        mouseHoverSteering: true
      },

      cheats: {
        showAnswers: false,
        blackHolesDisabled: false
      }
    };

    function serializeState() {
      return {
        v: 1,
        lifeId: state.lifeId,
        stageNum: state.stageNum,
        discoveredName: state.discoveredName,
        discoveredEra: state.discoveredEra,
        completedLives: Array.from(state.completedLives),
        collectedOrder: state.collectedOrder.slice(),
        userSorts: Object.assign({}, state.userSorts),
        lockedIds: Array.from(state.lockedIds),
        selectedAnswers: Object.assign({}, state.selectedAnswers),
        settings: Object.assign({}, state.settings)
      };
    }

    function saveProgress() {
      if (typeof localStorage === 'undefined') return false;
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(serializeState()));
        return true;
      } catch (_) {
        return false;
      }
    }

    function loadSavedProgress() {
      if (typeof localStorage === 'undefined') return false;
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return false;

        if (parsed.settings && typeof parsed.settings === 'object') {
          if (typeof parsed.settings.effectsIntensity === 'number') {
            state.settings.effectsIntensity = Math.max(0, Math.min(1, parsed.settings.effectsIntensity));
          }
          if (typeof parsed.settings.lookSensitivity === 'number') {
            state.settings.lookSensitivity = Math.max(0.25, Math.min(2.5, parsed.settings.lookSensitivity));
          }
          if (typeof parsed.settings.soundEnabled === 'boolean') {
            state.settings.soundEnabled = parsed.settings.soundEnabled;
          }
          if (typeof parsed.settings.invertKeyboardPitch === 'boolean') {
            state.settings.invertKeyboardPitch = parsed.settings.invertKeyboardPitch;
          }
          if (typeof parsed.settings.mouseHoverSteering === 'boolean') {
            state.settings.mouseHoverSteering = parsed.settings.mouseHoverSteering;
          }
        }

        if (parsed.lifeId && Data.LIVES[parsed.lifeId]) {
          state.lifeId = parsed.lifeId;
        }
        if (typeof parsed.stageNum === 'number') {
          state.stageNum = Math.max(1, Math.min(3, Math.floor(parsed.stageNum)));
        }
        state.discoveredName = Boolean(parsed.discoveredName || state.stageNum >= 2);
        state.discoveredEra = Boolean(parsed.discoveredEra || state.stageNum >= 3);
        state.completedLives = new Set(
          Array.isArray(parsed.completedLives)
            ? parsed.completedLives.filter((id) => Boolean(Data.LIVES[id]))
            : []
        );

        const stage = getStage();
        const validIds = new Set((stage.impressions || []).map((i) => i.id));
        state.collectedOrder = Array.isArray(parsed.collectedOrder)
          ? parsed.collectedOrder.filter((id) => validIds.has(id))
          : [];
        state.userSorts = {};
        if (parsed.userSorts && typeof parsed.userSorts === 'object') {
          for (const id of state.collectedOrder) {
            const cat = parsed.userSorts[id];
            if (['past', 'now', 'future', 'dream'].includes(cat)) {
              state.userSorts[id] = cat;
            }
          }
        }
        state.lockedIds = new Set(
          Array.isArray(parsed.lockedIds)
            ? parsed.lockedIds.filter((id) => state.collectedOrder.includes(id))
            : []
        );
        state.selectedAnswers =
          parsed.selectedAnswers && typeof parsed.selectedAnswers === 'object'
            ? Object.assign({}, parsed.selectedAnswers)
            : {};

        return hasSavedProgress();
      } catch (_) {
        return false;
      }
    }

    function hasSavedProgress() {
      return (
        state.lifeId !== 'mozart' ||
        state.stageNum > 1 ||
        state.collectedOrder.length > 0 ||
        state.completedLives.size > 0
      );
    }

    function clearSavedProgress() {
      state.completedLives = new Set();
      startLife('mozart');
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.removeItem(SAVE_KEY);
        } catch (_) {}
      }
      saveProgress();
    }

    function getLife() {
      return Data.getLife(state.lifeId);
    }

    function getStage() {
      return Data.getStage(state.lifeId, state.stageNum);
    }

    function resetStageProgress() {
      state.collectedOrder = [];
      state.userSorts = {};
      state.lockedIds = new Set();
      state.selectedAnswers = {};
      state.activeImpressionId = null;
      state.mirrorReturnMode = 'flying';
    }

    function startLife(lifeId) {
      state.lifeId = Data.LIVES[lifeId] ? lifeId : 'mozart';
      state.stageNum = 1;
      state.discoveredName = false;
      state.discoveredEra = false;
      state.snapshots = {};
      resetStageProgress();
      saveProgress();
    }

    function setStage(stageNum) {
      const clamped = Math.max(1, Math.min(3, stageNum));
      state.stageNum = clamped;
      if (clamped >= 2) state.discoveredName = true;
      if (clamped >= 3) state.discoveredEra = true;
      resetStageProgress();
      saveProgress();
    }

    function collectImpression(impressionId) {
      const stage = getStage();
      const exists = stage.impressions.some((i) => i.id === impressionId);
      if (!exists) return false;
      if (state.collectedOrder.includes(impressionId)) return false;
      state.collectedOrder.push(impressionId);
      saveProgress();
      return true;
    }

    function loseLastImpression() {
      if (state.collectedOrder.length === 0) return null;
      const lostId = state.collectedOrder.pop();
      state.lockedIds.delete(lostId);
      delete state.userSorts[lostId];
      saveProgress();
      return lostId;
    }

    function setSort(impressionId, category) {
      if (state.lockedIds.has(impressionId)) return false;
      if (!['past', 'now', 'future', 'dream'].includes(category)) return false;
      state.userSorts[impressionId] = category;
      saveProgress();
      return true;
    }

    function setSnapshot(impressionId, dataUrl) {
      if (impressionId && dataUrl) {
        state.snapshots[impressionId] = dataUrl;
      }
    }

    function getCollectedImpressions() {
      const stage = getStage();
      const byId = new Map(stage.impressions.map((imp) => [imp.id, imp]));
      return state.collectedOrder.map((id) => byId.get(id)).filter(Boolean);
    }

    function testSorting() {
      const stage = getStage();
      const collected = getCollectedImpressions();
      if (collected.length === 0) {
        return {
          lockedNow: [],
          status: 'empty',
          message: 'Fly into glowing mushrooms first to gather impressions.'
        };
      }

      const unlocked = collected.filter((imp) => !state.lockedIds.has(imp.id));
      if (unlocked.length === 0) {
        return {
          lockedNow: [],
          status: 'all_locked',
          message: 'All of your collected impressions are already locked in gold.'
        };
      }

      const correctUnlocked = unlocked.filter(
        (imp) => state.userSorts[imp.id] === imp.category
      );

      // Rule: lock correct answers in gold in threes;
      // the last few (< 3 remaining unlocked once >= minToAnswer collected,
      // or when all remaining impressions in the stage are right) lock when all remaining are right.
      const totalStageCount = stage.impressions.length;
      const remainingInStage = totalStageCount - state.lockedIds.size;
      const allRemainingCollectedCorrect =
        correctUnlocked.length === unlocked.length &&
        (collected.length >= stage.minToAnswer || unlocked.length === remainingInStage);

      let toLockCount = 0;
      if (allRemainingCollectedCorrect && (collected.length >= stage.minToAnswer || unlocked.length >= 3 || remainingInStage < 3)) {
        toLockCount = correctUnlocked.length;
      } else if (correctUnlocked.length >= 3) {
        toLockCount = Math.floor(correctUnlocked.length / 3) * 3;
      }

      if (toLockCount > 0) {
        const newlyLocked = correctUnlocked.slice(0, toLockCount).map((imp) => imp.id);
        for (const id of newlyLocked) {
          state.lockedIds.add(id);
        }
        saveProgress();
        const allNowLocked = state.lockedIds.size === collected.length;
        return {
          lockedNow: newlyLocked,
          status: 'locked',
          message: allNowLocked
            ? `${newlyLocked.length} impression${newlyLocked.length === 1 ? '' : 's'} locked in gold! Every gathered memory rings true.`
            : `${newlyLocked.length} impressions locked in gold!`
        };
      }

      if (collected.length < 3) {
        return {
          lockedNow: [],
          status: 'need_more',
          message: 'Gather at least 3 impressions to test and lock a triad in gold.'
        };
      }

      const assignedUnlocked = unlocked.filter((imp) => Boolean(state.userSorts[imp.id])).length;
      if (unlocked.length >= 3 && assignedUnlocked < 3) {
        return {
          lockedNow: [],
          status: 'unassigned',
          message: 'Assign Past, Present, Future, or Dream to at least 3 unlocked impressions first.'
        };
      }

      if (unlocked.length < 3 && collected.length >= stage.minToAnswer) {
        return {
          lockedNow: [],
          status: 'remaining_wrong',
          message:
            'Your remaining unlocked impressions are not all right yet. Tap any snapshot to revisit its 3D miniworld.'
        };
      }

      return {
        lockedNow: [],
        status: 'not_enough_correct',
        message:
          'Fewer than 3 unlocked impressions are sorted correctly. Check the Time Code — and look closely inside each miniworld for impossibilities.'
      };
    }

    function hasEnoughCollected() {
      const stage = getStage();
      if (stage.id === 3) return false;
      return state.collectedOrder.length >= stage.minToAnswer;
    }

    function canAnswerStage() {
      const stage = getStage();
      if (stage.id === 3) return false;
      return state.collectedOrder.length >= stage.minToAnswer && state.lockedIds.size >= MIN_LOCKED_TO_ANSWER;
    }

    function submitStageAnswer(answers) {
      const stage = getStage();
      if (stage.id === 3) {
        return { correct: false, message: 'Fly through the distant ring to reach Enlightenment.' };
      }
      if (!hasEnoughCollected()) {
        const needed = stage.minToAnswer - state.collectedOrder.length;
        return {
          correct: false,
          message: `Gather at least ${needed} more impression${needed === 1 ? '' : 's'} before answering.`
        };
      }
      if (state.lockedIds.size < MIN_LOCKED_TO_ANSWER) {
        const needLock = MIN_LOCKED_TO_ANSWER - state.lockedIds.size;
        return {
          correct: false,
          message: `Sort and lock at least ${MIN_LOCKED_TO_ANSWER} memories in gold first (${needLock} more needed) — it sharpens your Present clues.`
        };
      }

      for (const field of stage.fields) {
        if (!answers || !answers[field.key]) {
          return {
            correct: false,
            message: 'Choose an answer for every question before declaring your truth.'
          };
        }
      }

      const rightCount = stage.fields.filter((field) => answers[field.key] === field.answer).length;
      if (rightCount < stage.fields.length) {
        const msg =
          rightCount === 1
            ? 'Half of your truth rings clear — check the other choice carefully against your vivid Present memories.'
            : 'Not quite — inspect your vivid Present impressions and beware faded Past memories, friends, or impossible Dreams.';
        return {
          correct: false,
          partial: rightCount === 1,
          message: msg
        };
      }

      if (stage.id === 1) {
        state.discoveredName = true;
      } else if (stage.id === 2) {
        state.discoveredEra = true;
      }
      saveProgress();

      return {
        correct: true,
        rewardLabel: stage.rewardLabel,
        rewardValue: stage.rewardValue,
        rewardText: stage.rewardText
      };
    }

    function completeEnlightenment() {
      state.completedLives.add(state.lifeId);
      state.mode = 'enlightened';
      saveProgress();
    }

    function gatherAllInStage() {
      const stage = getStage();
      const added = [];
      for (const imp of stage.impressions) {
        if (!state.collectedOrder.includes(imp.id)) {
          state.collectedOrder.push(imp.id);
          added.push(imp.id);
        }
      }
      saveProgress();
      return added;
    }

    function getDisplayIdentity() {
      const life = getLife();
      if (state.discoveredName && state.discoveredEra) {
        return `${life.fullName} · ${life.eraSummary}`;
      }
      if (state.discoveredName) {
        return life.fullName;
      }
      return 'Forgotten Life';
    }

    return {
      state,
      MIN_LOCKED_TO_ANSWER,
      getLife,
      getStage,
      startLife,
      setStage,
      resetStageProgress,
      collectImpression,
      loseLastImpression,
      setSort,
      setSnapshot,
      getCollectedImpressions,
      testSorting,
      hasEnoughCollected,
      canAnswerStage,
      submitStageAnswer,
      completeEnlightenment,
      gatherAllInStage,
      getDisplayIdentity,
      saveProgress,
      loadSavedProgress,
      hasSavedProgress,
      clearSavedProgress
    };
  }

  const api = { createGameState };
  if (typeof window !== 'undefined') {
    window.MirrorsState = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
