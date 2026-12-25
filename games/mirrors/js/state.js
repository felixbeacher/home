(function () {
  'use strict';

  function createGameState(dataModule) {
    const Data = dataModule || (typeof window !== 'undefined' ? window.MirrorsData : null);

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
        invertKeyboardPitch: false
      },

      cheats: {
        showAnswers: false,
        blackHolesDisabled: false
      }
    };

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
    }

    function setStage(stageNum) {
      const clamped = Math.max(1, Math.min(3, stageNum));
      state.stageNum = clamped;
      if (clamped >= 2) state.discoveredName = true;
      if (clamped >= 3) state.discoveredEra = true;
      resetStageProgress();
    }

    function collectImpression(impressionId) {
      const stage = getStage();
      const exists = stage.impressions.some((i) => i.id === impressionId);
      if (!exists) return false;
      if (state.collectedOrder.includes(impressionId)) return false;
      state.collectedOrder.push(impressionId);
      return true;
    }

    function loseLastImpression() {
      if (state.collectedOrder.length === 0) return null;
      const lostId = state.collectedOrder.pop();
      state.lockedIds.delete(lostId);
      delete state.userSorts[lostId];
      return lostId;
    }

    function setSort(impressionId, category) {
      if (state.lockedIds.has(impressionId)) return false;
      if (!['past', 'now', 'future', 'dream'].includes(category)) return false;
      state.userSorts[impressionId] = category;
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

    function canAnswerStage() {
      const stage = getStage();
      if (stage.id === 3) return false;
      return state.collectedOrder.length >= stage.minToAnswer;
    }

    function submitStageAnswer(answers) {
      const stage = getStage();
      if (stage.id === 3) {
        return { correct: false, message: 'Fly through the distant ring to reach Enlightenment.' };
      }
      if (!canAnswerStage()) {
        const needed = stage.minToAnswer - state.collectedOrder.length;
        return {
          correct: false,
          message: `Gather at least ${needed} more impression${needed === 1 ? '' : 's'} before answering.`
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

      const allRight = stage.fields.every((field) => answers[field.key] === field.answer);
      if (!allRight) {
        return {
          correct: false,
          message:
            'Not quite — check your vivid, grounded Present impressions and watch out for faded past memories, friends, or impossible dreams.'
        };
      }

      if (stage.id === 1) {
        state.discoveredName = true;
      } else if (stage.id === 2) {
        state.discoveredEra = true;
      }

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
      canAnswerStage,
      submitStageAnswer,
      completeEnlightenment,
      gatherAllInStage,
      getDisplayIdentity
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
