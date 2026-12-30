window.WhitePeak = window.WhitePeak || {};

(function (WP) {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.master = null;
      this.noiseBuffer = null;
      this.windGain = null;
      this.windFilter = null;
      this.windRunning = false;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.65;
        this.master.connect(this.ctx.destination);
        this._buildNoiseBuffer();
        this._startWindLoop();
      } catch (e) {
        this.ctx = null;
      }
    }

    _buildNoiseBuffer() {
      const sr = this.ctx.sampleRate;
      const length = sr * 2;
      const buffer = this.ctx.createBuffer(1, length, sr);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    _startWindLoop() {
      if (!this.ctx || !this.noiseBuffer || this.windRunning) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 2.6;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.05;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();

      this.windFilter = filter;
      this.windGain = gain;
      this.windRunning = true;
    }

    setWind(intensity = 0.25, pitch = 360) {
      if (!this.ctx || !this.windGain || !this.windFilter) return;
      const t = this.ctx.currentTime;
      this.windGain.gain.setTargetAtTime(Math.max(0.01, intensity * 0.14), t, 0.25);
      this.windFilter.frequency.setTargetAtTime(pitch, t, 0.25);
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.65, this.ctx.currentTime, 0.04);
      }
      return this.muted;
    }

    _playNoise(duration, filterType, freqStart, freqEnd, gainPeak, delay = 0, q = 1.2) {
      if (!this.ctx || !this.noiseBuffer || this.muted) return;
      const t = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(freqStart, t);
      if (freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
      }

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.015, duration * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(t);
      src.stop(t + duration + 0.02);
    }

    _playTone(type, freqStart, freqEnd, duration, gainPeak, delay = 0) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t + duration);
      }

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gainPeak, t + Math.min(0.012, duration * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    }

    playIceAxeHit(surface = 'solid') {
      this.init();
      if (surface === 'rock') {
        // Metallic ricochet clink
        this._playTone('triangle', 1750, 920, 0.13, 0.22);
        this._playTone('sine', 2900, 2200, 0.09, 0.14);
        this._playNoise(0.07, 'highpass', 2400, 1200, 0.15);
      } else if (surface === 'brittle') {
        // High crystalline crack
        this._playNoise(0.14, 'bandpass', 3200, 1100, 0.28, 0, 2.2);
        this._playTone('triangle', 980, 420, 0.1, 0.15);
      } else {
        // Solid glacial bite — punchy thwack + crisp ice crunch
        this._playTone('sine', 210, 68, 0.11, 0.34);
        this._playNoise(0.12, 'bandpass', 1800, 650, 0.3, 0, 1.4);
        this._playTone('triangle', 620, 260, 0.06, 0.12, 0.01);
      }
    }

    playIcicleBreak() {
      this._playNoise(0.22, 'highpass', 2600, 900, 0.24);
      this._playTone('sine', 2100, 1300, 0.14, 0.12);
      this._playTone('sine', 1650, 980, 0.15, 0.1, 0.04);
    }

    playScopeToggle(zoomed) {
      this.init();
      this._playTone('sine', zoomed ? 520 : 780, zoomed ? 860 : 480, 0.07, 0.11);
      this._playNoise(0.04, 'bandpass', 2200, 1800, 0.08);
    }

    playHeartbeat() {
      this._playTone('sine', 72, 42, 0.12, 0.2);
      this._playTone('sine', 64, 38, 0.12, 0.14, 0.16);
    }

    playSniperShot() {
      this.init();
      // High-caliber crack + deep body + alpine echo
      this._playNoise(0.28, 'lowpass', 3600, 260, 0.65);
      this._playTone('sawtooth', 180, 36, 0.32, 0.45);
      this._playNoise(0.55, 'bandpass', 1100, 320, 0.24, 0.18, 1.8);
      this._playNoise(0.75, 'bandpass', 780, 220, 0.14, 0.45, 2.2);
    }

    playAlarmSiren() {
      for (let i = 0; i < 3; i++) {
        this._playTone('sawtooth', 520, 860, 0.34, 0.12, i * 0.55);
        this._playTone('sawtooth', 860, 500, 0.2, 0.08, i * 0.55 + 0.34);
      }
    }

    playPistolShot() {
      this.init();
      this._playNoise(0.11, 'bandpass', 2600, 520, 0.44, 0, 0.9);
      this._playTone('triangle', 320, 75, 0.085, 0.3);
      this._playTone('sine', 1800, 950, 0.035, 0.08, 0.02);
    }

    playEnemyShot() {
      this._playNoise(0.09, 'bandpass', 1600, 480, 0.18, 0, 1.4);
      this._playTone('square', 230, 88, 0.07, 0.1);
    }

    playReload() {
      this._playTone('triangle', 920, 620, 0.06, 0.12, 0);
      this._playTone('triangle', 1200, 1500, 0.07, 0.14, 0.18);
    }

    playSkiJump() {
      this._playNoise(0.18, 'bandpass', 850, 2200, 0.18, 0, 1.5);
      this._playTone('sine', 240, 480, 0.16, 0.12);
    }

    playTrickWhoosh(kind = 'backflip') {
      if (kind === '360') {
        this._playNoise(0.28, 'bandpass', 600, 2600, 0.22, 0, 2.0);
        this._playTone('sine', 380, 760, 0.22, 0.14);
      } else {
        this._playNoise(0.3, 'bandpass', 480, 1900, 0.24, 0, 1.8);
        this._playTone('triangle', 300, 640, 0.24, 0.15);
      }
    }

    playTrickLand(combo = 1) {
      const base = 440 * Math.pow(1.12, Math.min(combo - 1, 4));
      this._playTone('triangle', base, base * 1.02, 0.18, 0.18, 0);
      this._playTone('triangle', base * 1.25, base * 1.26, 0.22, 0.16, 0.06);
      this._playTone('sine', base * 1.5, base * 1.51, 0.28, 0.16, 0.12);
      this._playNoise(0.15, 'lowpass', 1400, 450, 0.2);
    }

    playEnemyHit() {
      this._playTone('square', 980, 520, 0.06, 0.16);
      this._playNoise(0.06, 'highpass', 1800, 900, 0.14);
    }

    playEnemyDown() {
      this._playTone('sine', 640, 960, 0.1, 0.16, 0);
      this._playTone('triangle', 960, 1280, 0.14, 0.14, 0.07);
      this._playNoise(0.24, 'lowpass', 900, 220, 0.22, 0.04);
    }

    playPlayerHit() {
      this._playTone('sawtooth', 160, 52, 0.22, 0.34);
      this._playNoise(0.18, 'lowpass', 720, 180, 0.32);
    }

    playRadioBeep() {
      this._playTone('sine', 1240, 1240, 0.045, 0.08, 0);
      this._playTone('sine', 1580, 1580, 0.055, 0.08, 0.055);
    }

    playTargetLock() {
      this._playTone('sine', 880, 1320, 0.09, 0.13);
      this._playTone('sine', 1320, 1760, 0.1, 0.12, 0.09);
    }

    playVictory() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, i) => {
        this._playTone('triangle', n, n, 0.36, 0.18, i * 0.11);
      });
    }
  }

  WP.audio = new SoundEngine();
})(window.WhitePeak);
