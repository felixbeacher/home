(function () {
  'use strict';

  class MirrorsAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.enabled = true;
      this.started = false;

      // Ambient nodes
      this.droneOscs = [];
      this.droneGain = null;
      this.droneFilter = null;

      // Wind / flight nodes
      this.windGain = null;
      this.windFilter = null;

      // Black hole rumble
      this.bhOsc1 = null;
      this.bhOsc2 = null;
      this.bhGain = null;

      // Mirror ambience
      this.mirrorGain = null;
      this.mirrorOscs = [];
      this.mirrorLfo = null;
      this.mirrorLfoGain = null;
      this.mirrorFilter = null;
      this.mirrorNoteTimer = null;
      this.mirrorStyle = null;

      // Ambient chime timer
      this.chimeTimer = 0;
      this.currentLifeId = 'mozart';
      this.stageChord = [146.83, 220.0, 293.66, 369.99]; // D3, A3, D4, F#4
    }

    unlock() {
      if (typeof window === 'undefined') return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        try {
          this.ctx = new AudioCtx();
          this._buildGraph();
        } catch (err) {
          console.warn('WebAudio init failed:', err);
          return;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.started = true;
      this._applyMute();
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      this._applyMute();
    }

    _applyMute() {
      if (!this.ctx || !this.master) return;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.enabled ? 0.42 : 0.0, now, 0.12);
    }

    _createNoiseBuffer(seconds) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const buf = this.ctx.createBuffer(1, length, rate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.03 * white) / 1.03;
        data[i] = last * 3.0;
      }
      return buf;
    }

    _buildGraph() {
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.enabled ? 0.42 : 0.0;
      this.master.connect(ctx.destination);

      // 1. Psychedelic ambient drone pad
      this.droneFilter = ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 540;
      this.droneFilter.Q.value = 1.4;

      const droneLfo = ctx.createOscillator();
      const droneLfoGain = ctx.createGain();
      droneLfo.type = 'sine';
      droneLfo.frequency.value = 0.07;
      droneLfoGain.gain.value = 210;
      droneLfo.connect(droneLfoGain);
      droneLfoGain.connect(this.droneFilter.frequency);
      droneLfo.start();

      this.droneGain = ctx.createGain();
      this.droneGain.gain.value = 0.12;
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.master);

      const detunes = [-5, 4, -2, 6];
      for (let i = 0; i < 4; i++) {
        const osc = ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = this.stageChord[i];
        osc.detune.value = detunes[i];
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.34 : 0.2;
        osc.connect(g);
        g.connect(this.droneFilter);
        osc.start();
        this.droneOscs.push(osc);
      }

      // 2. Soft flight wind rush
      const noiseBuf = this._createNoiseBuffer(3.0);
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;

      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 340;
      this.windFilter.Q.value = 1.2;

      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0.0;

      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      windSrc.start();

      // 3. Black hole proximity sub-bass
      this.bhGain = ctx.createGain();
      this.bhGain.gain.value = 0.0;
      const bhFilter = ctx.createBiquadFilter();
      bhFilter.type = 'lowpass';
      bhFilter.frequency.value = 140;
      bhFilter.connect(this.bhGain);
      this.bhGain.connect(this.master);

      this.bhOsc1 = ctx.createOscillator();
      this.bhOsc1.type = 'sine';
      this.bhOsc1.frequency.value = 46;
      this.bhOsc1.connect(bhFilter);
      this.bhOsc1.start();

      this.bhOsc2 = ctx.createOscillator();
      this.bhOsc2.type = 'triangle';
      this.bhOsc2.frequency.value = 69.5;
      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      this.bhOsc2.connect(g2);
      g2.connect(bhFilter);
      this.bhOsc2.start();

      // 4. Mirror room ambience bus
      this.mirrorFilter = ctx.createBiquadFilter();
      this.mirrorFilter.type = 'lowpass';
      this.mirrorFilter.frequency.value = 1200;

      this.mirrorGain = ctx.createGain();
      this.mirrorGain.gain.value = 0.0;
      this.mirrorFilter.connect(this.mirrorGain);
      this.mirrorGain.connect(this.master);

      this.mirrorLfo = ctx.createOscillator();
      this.mirrorLfo.type = 'sine';
      this.mirrorLfo.frequency.value = 0.65;
      this.mirrorLfoGain = ctx.createGain();
      this.mirrorLfoGain.gain.value = 0.0;
      this.mirrorLfo.connect(this.mirrorLfoGain);
      this.mirrorLfoGain.connect(this.mirrorGain.gain);
      this.mirrorLfo.start();

      const mirrorFreqs = [220, 277.18, 329.63, 440];
      for (let i = 0; i < mirrorFreqs.length; i++) {
        const osc = ctx.createOscillator();
        osc.type = i < 2 ? 'triangle' : 'sine';
        osc.frequency.value = mirrorFreqs[i];
        const g = ctx.createGain();
        g.gain.value = 0.16;
        osc.connect(g);
        g.connect(this.mirrorFilter);
        osc.start();
        this.mirrorOscs.push(osc);
      }
    }

    setStageMood(lifeId, stageNum) {
      this.currentLifeId = lifeId || 'mozart';
      const chords = {
        mozart: {
          1: [146.83, 220.0, 293.66, 369.99], // D Lydian warm
          2: [130.81, 196.0, 246.94, 329.63], // C maj7
          3: [164.81, 246.94, 329.63, 415.3] // E luminous
        },
        ada: {
          1: [138.59, 207.65, 277.18, 349.23], // C# / Db dreamy
          2: [146.83, 220.0, 261.63, 329.63], // D min9
          3: [174.61, 261.63, 329.63, 392.0] // F maj9
        }
      };
      this.stageChord = (chords[lifeId] && chords[lifeId][stageNum]) || chords.mozart[1];
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      for (let i = 0; i < this.droneOscs.length; i++) {
        this.droneOscs[i].frequency.setTargetAtTime(this.stageChord[i], now, 0.8);
      }
    }

    updateFlight(dt, speedNorm, blackHolePull, isFlying) {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;

      const targetWind = isFlying ? 0.03 + speedNorm * 0.11 : 0.0;
      const targetWindFreq = 260 + speedNorm * 580;
      this.windGain.gain.setTargetAtTime(targetWind, now, 0.12);
      this.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.15);

      const targetDrone = isFlying ? 0.13 : 0.07;
      this.droneGain.gain.setTargetAtTime(targetDrone, now, 0.25);

      const pull = isFlying ? Math.min(1, Math.max(0, blackHolePull)) : 0;
      this.bhGain.gain.setTargetAtTime(pull * 0.42, now, 0.12);
      this.bhOsc1.frequency.setTargetAtTime(46 - pull * 10, now, 0.15);
      this.bhOsc2.frequency.setTargetAtTime(69.5 - pull * 14, now, 0.15);

      // Gentle ambient psychedelic chimes while soaring (distinct timbre per Life!)
      if (isFlying) {
        this.chimeTimer -= dt;
        if (this.chimeTimer <= 0) {
          if (this.currentLifeId === 'ada') {
            // Life II: crisp crystalline clockwork-harpsichord arpeggio pairs
            this.chimeTimer = 2.6 + Math.random() * 3.8;
            const adaScale = [415.3, 466.16, 554.37, 622.25, 698.46, 830.61, 932.33, 1108.73];
            const idx = Math.floor(Math.random() * (adaScale.length - 1));
            this._playBell(adaScale[idx], 0.042, 1.35, 'triangle', 3400);
            setTimeout(() => {
              this._playBell(adaScale[idx + 1], 0.032, 1.45, 'sine', 4200);
            }, 130);
          } else {
            // Life I: warm Viennese bell & harp tones
            this.chimeTimer = 3.2 + Math.random() * 4.5;
            const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
            const freq = pentatonic[Math.floor(Math.random() * pentatonic.length)];
            this._playBell(freq, 0.045, 2.2, 'sine');
          }
        }
      }
    }

    playWingFlap(intensity) {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115 + intensity * 40, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.025 + intensity * 0.04, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    playHoopBoost() {
      if (!this.ctx || !this.enabled) return;
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
      notes.forEach((freq, idx) => {
        setTimeout(() => {
          this._playBell(freq, 0.11, 1.15, 'triangle');
        }, idx * 55);
      });
    }

    playBubblePop(poppedCount, totalBubbles) {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      const idx = Math.max(0, Math.min(4, (poppedCount || 1) - 1));

      // Crisp liquid soap-bubble pop chirp (quick upward resonant bloop)
      const popOsc = this.ctx.createOscillator();
      const popGain = this.ctx.createGain();
      popOsc.type = 'sine';
      const baseHz = 250 + idx * 42;
      popOsc.frequency.setValueAtTime(baseHz, now);
      popOsc.frequency.exponentialRampToValueAtTime(baseHz * 2.9, now + 0.068);
      popGain.gain.setValueAtTime(0.0001, now);
      popGain.gain.linearRampToValueAtTime(0.16, now + 0.012);
      popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      popOsc.connect(popGain);
      popGain.connect(this.master);
      popOsc.start(now);
      popOsc.stop(now + 0.095);

      // Ascending harmonic chime tracking progress 1 -> 5
      const mozartNotes = [523.25, 587.33, 659.25, 783.99, 1046.5];
      const adaNotes = [493.88, 587.33, 739.99, 880.0, 1174.66];
      const scale = this.currentLifeId === 'ada' ? adaNotes : mozartNotes;
      this._playBell(scale[idx], 0.11, 0.95, this.currentLifeId === 'ada' ? 'triangle' : 'sine', 3400);
      if (poppedCount >= (totalBubbles || 5)) {
        setTimeout(() => this._playBell(scale[idx] * 1.5, 0.09, 1.2, 'sine', 3800), 65);
      }
    }

    playMushroomAppear() {
      if (!this.ctx || !this.enabled) return;
      const chord =
        this.currentLifeId === 'ada'
          ? [369.99, 493.88, 739.99, 987.77, 1174.66]
          : [392.0, 493.88, 587.33, 783.99, 1046.5];
      chord.forEach((freq, i) => {
        setTimeout(() => {
          this._playBell(freq, 0.11, 1.85, i % 2 === 0 ? 'sine' : 'triangle', 3400);
        }, i * 75);
      });
    }

    playMushroomEnter() {
      if (!this.ctx || !this.enabled) return;
      this._playBell(440, 0.14, 1.8, 'sine');
      setTimeout(() => this._playBell(659.25, 0.12, 1.8, 'triangle'), 75);
      setTimeout(() => this._playBell(880, 0.1, 2.1, 'sine'), 155);
    }

    startMirrorAmbience(style) {
      this.stopMirrorAmbience();
      this.mirrorStyle = style;
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;

      if (style === 'past') {
        // Faded, muted, distant music box
        this.mirrorFilter.frequency.setTargetAtTime(520, now, 0.25);
        this.mirrorGain.gain.setTargetAtTime(0.055, now, 0.25);
        this.mirrorLfoGain.gain.setTargetAtTime(0.0, now, 0.2);
        const freqs = [196.0, 246.94, 293.66, 369.99];
        this.mirrorOscs.forEach((o, i) => o.frequency.setTargetAtTime(freqs[i], now, 0.2));
        this.mirrorNoteTimer = setInterval(() => {
          const notes = [392, 440, 493.88, 587.33];
          this._playBell(notes[Math.floor(Math.random() * notes.length)], 0.032, 1.5, 'sine', 600);
        }, 2300);
      } else if (style === 'now') {
        // Vivid and noticeably louder, rich resonant presence
        this.mirrorFilter.frequency.setTargetAtTime(2800, now, 0.2);
        this.mirrorGain.gain.setTargetAtTime(0.22, now, 0.2);
        this.mirrorLfoGain.gain.setTargetAtTime(0.0, now, 0.2);
        const freqs = [261.63, 329.63, 392.0, 523.25];
        this.mirrorOscs.forEach((o, i) => o.frequency.setTargetAtTime(freqs[i], now, 0.15));
        const pattern = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99];
        let step = 0;
        this._playBell(523.25, 0.14, 0.9, 'triangle', 3200);
        this.mirrorNoteTimer = setInterval(() => {
          this._playBell(pattern[step % pattern.length], 0.11, 0.85, 'triangle', 3200);
          step++;
        }, 720);
      } else {
        // Future: flickers gently, ethereal shimmering harmonics
        this.mirrorFilter.frequency.setTargetAtTime(1900, now, 0.25);
        this.mirrorGain.gain.setTargetAtTime(0.1, now, 0.25);
        this.mirrorLfo.frequency.setTargetAtTime(0.68, now, 0.1);
        this.mirrorLfoGain.gain.setTargetAtTime(0.045, now, 0.2);
        const freqs = [293.66, 440.0, 554.37, 659.25];
        this.mirrorOscs.forEach((o, i) => o.frequency.setTargetAtTime(freqs[i], now, 0.2));
        this.mirrorNoteTimer = setInterval(() => {
          const notes = [880, 1108.73, 1318.51, 987.77];
          this._playBell(notes[Math.floor(Math.random() * notes.length)], 0.05, 1.8, 'sine', 2400);
        }, 1650);
      }
    }

    stopMirrorAmbience() {
      if (this.mirrorNoteTimer) {
        clearInterval(this.mirrorNoteTimer);
        this.mirrorNoteTimer = null;
      }
      this.mirrorStyle = null;
      if (!this.ctx || !this.mirrorGain) return;
      const now = this.ctx.currentTime;
      this.mirrorGain.gain.setTargetAtTime(0.0, now, 0.18);
      this.mirrorLfoGain.gain.setTargetAtTime(0.0, now, 0.15);
    }

    playBlackHoleSwallow() {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(320, now);
      f.frequency.exponentialRampToValueAtTime(36, now + 2.1);

      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(24, now + 2.1);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

      osc.connect(f);
      f.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 2.3);
    }

    playSortTap() {
      if (!this.ctx || !this.enabled) return;
      this._playBell(660, 0.06, 0.28, 'sine', 1800);
    }

    playGoldLock() {
      if (!this.ctx || !this.enabled) return;
      const chord = [587.33, 739.99, 880.0, 1108.73, 1318.51];
      chord.forEach((freq, i) => {
        setTimeout(() => this._playBell(freq, 0.12, 1.9, 'triangle', 3200), i * 80);
      });
    }

    playSoftError() {
      if (!this.ctx || !this.enabled) return;
      this._playBell(260, 0.08, 0.32, 'sine', 700);
      setTimeout(() => this._playBell(220, 0.07, 0.42, 'sine', 600), 110);
    }

    playVictoryFanfare() {
      if (!this.ctx || !this.enabled) return;
      const notes = [392.0, 493.88, 587.33, 739.99, 880.0, 1174.66];
      notes.forEach((freq, i) => {
        setTimeout(() => this._playBell(freq, 0.13, 2.5, 'triangle', 3600), i * 110);
      });
    }

    playEdgeTurn() {
      if (!this.ctx || !this.enabled) return;
      this._playBell(523.25, 0.035, 0.9, 'sine', 1200);
    }

    playCardTimeCodeCue(style) {
      if (!this.ctx || !this.enabled) return;
      if (style === 'past') {
        // Distant, faded, muted music-box interval
        this._playBell(293.66, 0.038, 1.35, 'sine', 540);
        setTimeout(() => this._playBell(369.99, 0.028, 1.4, 'sine', 480), 90);
      } else if (style === 'now') {
        // Vivid, near, and noticeably fuller/louder major triad
        this._playBell(392.0, 0.13, 1.15, 'triangle', 3400);
        setTimeout(() => this._playBell(493.88, 0.12, 1.2, 'triangle', 3600), 55);
        setTimeout(() => this._playBell(587.33, 0.11, 1.35, 'triangle', 3800), 110);
      } else {
        // Future: airy gently shimmering harmonic pulse
        this._playBell(659.25, 0.055, 1.5, 'sine', 2400);
        setTimeout(() => this._playBell(880.0, 0.045, 1.6, 'sine', 2600), 120);
        setTimeout(() => this._playBell(1108.73, 0.035, 1.5, 'sine', 2400), 260);
      }
    }

    playGravityEscape() {
      if (!this.ctx || !this.enabled) return;
      this._playBell(493.88, 0.06, 0.85, 'sine', 2200);
      setTimeout(() => this._playBell(739.99, 0.07, 1.1, 'triangle', 2600), 90);
    }

    playFlankWhisper(pan) {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.9);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

      let out = g;
      if (typeof this.ctx.createStereoPanner === 'function') {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-0.9, Math.min(0.9, pan || 0));
        g.connect(panner);
        out = panner;
      }
      osc.connect(g);
      out.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.0);
    }

    _playBell(freq, peakGain, duration, waveType, cutoff) {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = waveType || 'sine';
      osc.frequency.setValueAtTime(freq, now);

      let out = osc;
      if (cutoff) {
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(cutoff, now);
        osc.connect(f);
        out = f;
      }

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peakGain, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      out.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    }
  }

  window.MirrorsAudio = MirrorsAudio;
})();
