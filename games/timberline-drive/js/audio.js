// Timberline Drive - Procedural Web Audio Engine
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.started = false;

      // Engine nodes
      this.engOsc1 = null;
      this.engOsc2 = null;
      this.engSub = null;
      this.engFilter = null;
      this.engGain = null;

      // Tire / Surface / Nitro noise nodes
      this.noiseBuffer = null;
      this.tireFilter = null;
      this.tireGain = null;
      this.nitroFilter = null;
      this.nitroGain = null;

      this.currentProfile = { baseFreq: 55, maxFreq: 210, wave: 'sawtooth', detune: 8 };
    }

    init() {
      if (this.started) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.35;
        this.master.connect(this.ctx.destination);

        // Create reusable 2-second white noise buffer
        const sr = this.ctx.sampleRate;
        this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        // Engine graph
        this.engFilter = this.ctx.createBiquadFilter();
        this.engFilter.type = 'lowpass';
        this.engFilter.frequency.value = 260;
        this.engFilter.Q.value = 2.4;

        this.engGain = this.ctx.createGain();
        this.engGain.gain.value = 0.0001;

        this.engOsc1 = this.ctx.createOscillator();
        this.engOsc1.type = 'sawtooth';
        this.engOsc1.frequency.value = 55;

        this.engOsc2 = this.ctx.createOscillator();
        this.engOsc2.type = 'triangle';
        this.engOsc2.frequency.value = 110;

        this.engSub = this.ctx.createOscillator();
        this.engSub.type = 'sine';
        this.engSub.frequency.value = 27.5;

        const g1 = this.ctx.createGain(); g1.gain.value = 0.45;
        const g2 = this.ctx.createGain(); g2.gain.value = 0.35;
        const gSub = this.ctx.createGain(); gSub.gain.value = 0.5;

        this.engOsc1.connect(g1); g1.connect(this.engFilter);
        this.engOsc2.connect(g2); g2.connect(this.engFilter);
        this.engSub.connect(gSub); gSub.connect(this.engFilter);
        this.engFilter.connect(this.engGain);
        this.engGain.connect(this.master);

        this.engOsc1.start();
        this.engOsc2.start();
        this.engSub.start();

        // Tire / surface / splash loop
        const tireNoise = this.ctx.createBufferSource();
        tireNoise.buffer = this.noiseBuffer;
        tireNoise.loop = true;
        this.tireFilter = this.ctx.createBiquadFilter();
        this.tireFilter.type = 'bandpass';
        this.tireFilter.frequency.value = 900;
        this.tireFilter.Q.value = 1.4;
        this.tireGain = this.ctx.createGain();
        this.tireGain.gain.value = 0.0001;
        tireNoise.connect(this.tireFilter);
        this.tireFilter.connect(this.tireGain);
        this.tireGain.connect(this.master);
        tireNoise.start();

        // Nitro whoosh loop
        const nitroNoise = this.ctx.createBufferSource();
        nitroNoise.buffer = this.noiseBuffer;
        nitroNoise.loop = true;
        this.nitroFilter = this.ctx.createBiquadFilter();
        this.nitroFilter.type = 'bandpass';
        this.nitroFilter.frequency.value = 480;
        this.nitroFilter.Q.value = 0.9;
        this.nitroGain = this.ctx.createGain();
        this.nitroGain.gain.value = 0.0001;
        nitroNoise.connect(this.nitroFilter);
        this.nitroFilter.connect(this.nitroGain);
        this.nitroGain.connect(this.master);
        nitroNoise.start();

        this.started = true;
      } catch (e) {
        // Audio gracefully disabled if blocked
      }
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.35, this.ctx.currentTime, 0.04);
      }
    }

    setVehicleProfile(vehicleId, engineTier) {
      const profiles = {
        monster:    { baseFreq: 38, maxFreq: 135, wave: 'sawtooth', detune: 14 },
        sports:     { baseFreq: 76, maxFreq: 310, wave: 'sawtooth', detune: 5 },
        rally:      { baseFreq: 66, maxFreq: 260, wave: 'sawtooth', detune: 9 },
        suv:        { baseFreq: 48, maxFreq: 165, wave: 'triangle', detune: 10 },
        expedition: { baseFreq: 46, maxFreq: 160, wave: 'triangle', detune: 11 },
        buggy:      { baseFreq: 62, maxFreq: 245, wave: 'sawtooth', detune: 12 },
        muscle:     { baseFreq: 42, maxFreq: 175, wave: 'sawtooth', detune: 16 }
      };
      const p = profiles[vehicleId] || profiles.sports;
      const tierBoost = 1 + (engineTier || 0) * 0.08;
      this.currentProfile = {
        baseFreq: p.baseFreq * tierBoost,
        maxFreq: p.maxFreq * tierBoost,
        wave: p.wave,
        detune: p.detune
      };
      if (this.engOsc1) {
        this.engOsc1.type = p.wave;
      }
    }

    updateDrive(rpmNorm, throttle, speedAbs, driftAmount, surface, boosting, inGarage) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const p = this.currentProfile;

      if (inGarage) {
        // Quiet low purr idle in garage
        this.engOsc1.frequency.setTargetAtTime(p.baseFreq * 0.85, now, 0.08);
        this.engOsc2.frequency.setTargetAtTime(p.baseFreq * 1.7, now, 0.08);
        this.engSub.frequency.setTargetAtTime(p.baseFreq * 0.425, now, 0.08);
        this.engFilter.frequency.setTargetAtTime(160, now, 0.1);
        this.engGain.gain.setTargetAtTime(0.055, now, 0.1);
        this.tireGain.gain.setTargetAtTime(0.0001, now, 0.08);
        this.nitroGain.gain.setTargetAtTime(0.0001, now, 0.08);
        return;
      }

      const rpm = Math.max(0, Math.min(1.2, rpmNorm));
      const freq = p.baseFreq + (p.maxFreq - p.baseFreq) * rpm;
      const boostPitch = boosting ? 1.16 : 1.0;

      this.engOsc1.frequency.setTargetAtTime(freq * boostPitch, now, 0.045);
      this.engOsc2.frequency.setTargetAtTime(freq * 1.995 * boostPitch + p.detune * 0.2, now, 0.045);
      this.engSub.frequency.setTargetAtTime(freq * 0.5 * boostPitch, now, 0.045);

      const cutoff = 180 + rpm * 950 + Math.abs(throttle) * 320 + (boosting ? 450 : 0);
      this.engFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
      const gain = 0.12 + Math.abs(throttle) * 0.10 + rpm * 0.06;
      this.engGain.gain.setTargetAtTime(gain, now, 0.05);

      // Tire / Surface / Water noise
      let tireTarget = 0.0001;
      let tireFreq = 850;
      let tireQ = 1.4;
      if (surface === 'water' && speedAbs > 1.5) {
        tireTarget = Math.min(0.28, speedAbs * 0.015);
        tireFreq = 600 + speedAbs * 18;
        tireQ = 0.7;
      } else if (driftAmount > 0.15 && speedAbs > 3) {
        tireTarget = Math.min(0.24, driftAmount * 0.22);
        tireFreq = surface === 'road' ? 1450 : 750;
        tireQ = surface === 'road' ? 3.2 : 1.1;
      } else if (speedAbs > 5 && surface !== 'air') {
        tireTarget = Math.min(0.08, speedAbs * 0.0022);
        tireFreq = surface === 'grass' ? 520 : 720;
        tireQ = 0.9;
      }
      this.tireFilter.frequency.setTargetAtTime(tireFreq, now, 0.05);
      this.tireFilter.Q.setTargetAtTime(tireQ, now, 0.05);
      this.tireGain.gain.setTargetAtTime(tireTarget, now, 0.06);

      // Nitro sound
      this.nitroFilter.frequency.setTargetAtTime(boosting ? 620 + rpm * 500 : 300, now, 0.05);
      this.nitroGain.gain.setTargetAtTime(boosting ? 0.25 : 0.0001, now, 0.06);
    }

    playThump(intensity) {
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110 + intensity * 40, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);
      gain.gain.setValueAtTime(Math.min(0.5, 0.18 + intensity * 0.25), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.21);
    }

    playCrateSmash() {
      if (!this.started || !this.ctx || this.muted || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1100, now);
      flt.frequency.exponentialRampToValueAtTime(320, now + 0.18);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      src.connect(flt);
      flt.connect(gain);
      gain.connect(this.master);
      src.start(now);
      src.stop(now + 0.22);
      this.playThump(0.5);
    }

    playLogCrush() {
      if (!this.started || !this.ctx || this.muted) return;
      this.playThump(0.9);
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.14);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g); g.connect(this.master);
      osc.start(now); osc.stop(now + 0.16);
    }

    playCheckpoint(isFinish) {
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const notes = isFinish ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880.0];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + i * 0.075;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.22, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
        osc.connect(g); g.connect(this.master);
        osc.start(t0); osc.stop(t0 + 0.36);
      });
    }

    playHorn(vehicleId) {
      this.init();
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const chords = {
        monster:    [155, 196],
        muscle:     [196, 247],
        suv:        [261, 329],
        expedition: [246, 311],
        rally:      [392, 494],
        buggy:      [440, 554],
        sports:     [415, 523]
      };
      const freqs = chords[vehicleId] || [330, 415];
      freqs.forEach((f) => {
        const osc = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(1100, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.16, now + 0.02);
        g.gain.setValueAtTime(0.16, now + 0.24);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(flt); flt.connect(g); g.connect(this.master);
        osc.start(now); osc.stop(now + 0.36);
      });
    }

    playCountdownBeep(isGo) {
      this.init();
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const freqs = isGo ? [523.25, 659.25, 1046.5] : [440];
      const dur = isGo ? 0.48 : 0.20;
      freqs.forEach((f) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = isGo ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(isGo ? 0.22 : 0.24, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(g); g.connect(this.master);
        osc.start(now); osc.stop(now + dur + 0.02);
      });
    }

    playRaceFinish(rank) {
      this.init();
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const notes = rank <= 3
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : [440.0, 523.25, 659.25];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + i * 0.09;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.24, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
        osc.connect(g); g.connect(this.master);
        osc.start(t0); osc.stop(t0 + 0.58);
      });
    }

    playUIClick(pitch) {
      this.init();
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch || 540, now);
      osc.frequency.exponentialRampToValueAtTime((pitch || 540) * 1.25, now + 0.05);
      g.gain.setValueAtTime(0.10, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g); g.connect(this.master);
      osc.start(now); osc.stop(now + 0.07);
    }
  }

  T.Audio = new SoundEngine();
})(window.Timberline);
