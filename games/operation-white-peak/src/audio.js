class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.noiseBuffer = null;
    this.windGain = null;
    this.windFilter = null;
    this.skiGain = null;
    this.skiFilter = null;
    this.windRunning = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.68;
      this.master.connect(this.ctx.destination);
      this._buildNoiseBuffer();
      this._startLoops();
    } catch (_) {
      this.ctx = null;
    }
  }

  _buildNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  _startLoops() {
    if (!this.ctx || !this.noiseBuffer || this.windRunning) return;
    // Mountain wind ambience
    const wSrc = this.ctx.createBufferSource();
    wSrc.buffer = this.noiseBuffer;
    wSrc.loop = true;
    const wFilt = this.ctx.createBiquadFilter();
    wFilt.type = 'bandpass';
    wFilt.frequency.value = 340;
    wFilt.Q.value = 2.4;
    const wGain = this.ctx.createGain();
    wGain.gain.value = 0.04;
    wSrc.connect(wFilt);
    wFilt.connect(wGain);
    wGain.connect(this.master);
    wSrc.start();
    this.windFilter = wFilt;
    this.windGain = wGain;

    // Continuous snow ski carving hiss
    const sSrc = this.ctx.createBufferSource();
    sSrc.buffer = this.noiseBuffer;
    sSrc.loop = true;
    const sFilt = this.ctx.createBiquadFilter();
    sFilt.type = 'bandpass';
    sFilt.frequency.value = 1400;
    sFilt.Q.value = 1.1;
    const sGain = this.ctx.createGain();
    sGain.gain.value = 0.0001;
    sSrc.connect(sFilt);
    sFilt.connect(sGain);
    sGain.connect(this.master);
    sSrc.start();
    this.skiFilter = sFilt;
    this.skiGain = sGain;

    this.windRunning = true;
  }

  setWind(intensity = 0.25, pitch = 360) {
    if (!this.ctx || !this.windGain) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(Math.max(0.005, intensity * 0.14), t, 0.22);
    this.windFilter.frequency.setTargetAtTime(pitch, t, 0.22);
  }

  setSkiCarve(intensity = 0, edgeSharpness = 0) {
    if (!this.ctx || !this.skiGain) return;
    const t = this.ctx.currentTime;
    this.skiGain.gain.setTargetAtTime(Math.max(0.0001, intensity * 0.17), t, 0.08);
    this.skiFilter.frequency.setTargetAtTime(950 + edgeSharpness * 1500, t, 0.08);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.68, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  _noise(dur, fType, fStart, fEnd, peak, delay = 0, q = 1.2) {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = fType;
    f.Q.value = q;
    f.frequency.setValueAtTime(fStart, t);
    if (fEnd !== fStart) f.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(0.014, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  _tone(type, fStart, fEnd, dur, peak, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, t);
    if (fEnd !== fStart) osc.frequency.exponentialRampToValueAtTime(Math.max(25, fEnd), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  playIceAxeHit(surface = 'ice') {
    this.init();
    if (surface === 'rock') {
      this._tone('triangle', 1950, 980, 0.14, 0.22);
      this._noise(0.08, 'highpass', 2400, 1200, 0.18);
    } else {
      // Heavy glacial pick THWACK + crystalline crunch
      this._tone('sine', 210, 58, 0.13, 0.38);
      this._noise(0.14, 'bandpass', 2000, 620, 0.34, 0, 1.3);
      this._tone('triangle', 740, 310, 0.07, 0.14, 0.01);
    }
  }

  playSnowStep() {
    this._noise(0.095, 'bandpass', 1420, 540, 0.16, 0, 1.4);
    this._tone('sine', 115, 62, 0.06, 0.09);
  }

  playWoodStep() {
    this._tone('triangle', 155, 78, 0.075, 0.18);
    this._noise(0.055, 'bandpass', 720, 340, 0.14, 0, 1.6);
  }

  playExplosion() {
    this.init();
    this._noise(0.85, 'lowpass', 950, 90, 0.65);
    this._tone('sawtooth', 120, 26, 0.72, 0.48);
    this._noise(0.9, 'bandpass', 480, 160, 0.25, 0.22, 1.5);
  }

  playPickup() {
    this.init();
    this._tone('triangle', 520, 740, 0.07, 0.16, 0);
    this._noise(0.06, 'bandpass', 2400, 1600, 0.16, 0.04);
    this._tone('triangle', 840, 1080, 0.09, 0.18, 0.11);
  }

  playIcicleBreak() {
    this._noise(0.24, 'highpass', 2800, 900, 0.24);
    this._tone('sine', 2100, 1250, 0.14, 0.12);
    this._tone('sine', 1620, 950, 0.15, 0.1, 0.04);
  }

  playScopeToggle(zoomed) {
    this.init();
    this._tone('sine', zoomed ? 540 : 800, zoomed ? 880 : 490, 0.07, 0.12);
    this._noise(0.04, 'bandpass', 2300, 1800, 0.09);
  }

  playHeartbeat() {
    this._tone('sine', 70, 40, 0.12, 0.22);
    this._tone('sine', 62, 36, 0.12, 0.16, 0.16);
  }

  playSniperShot() {
    this.init();
    this._noise(0.32, 'lowpass', 3800, 240, 0.68);
    this._tone('sawtooth', 185, 34, 0.34, 0.48);
    // Alpine canyon echo!
    this._noise(0.58, 'bandpass', 1150, 310, 0.26, 0.18, 1.8);
    this._noise(0.8, 'bandpass', 760, 210, 0.16, 0.46, 2.2);
  }

  playAlarmSiren() {
    for (let i = 0; i < 3; i++) {
      this._tone('sawtooth', 520, 860, 0.34, 0.12, i * 0.56);
      this._tone('sawtooth', 860, 500, 0.2, 0.08, i * 0.56 + 0.34);
    }
  }

  playPistolShot() {
    this.init();
    this._noise(0.11, 'bandpass', 2700, 540, 0.45, 0, 0.9);
    this._tone('triangle', 330, 74, 0.085, 0.32);
    this._tone('sine', 1850, 960, 0.035, 0.08, 0.02);
  }

  playEnemyShot() {
    this._noise(0.09, 'bandpass', 1650, 480, 0.18, 0, 1.4);
    this._tone('square', 235, 86, 0.07, 0.11);
  }

  playReload() {
    this._tone('triangle', 920, 620, 0.06, 0.13, 0);
    this._tone('triangle', 1240, 1520, 0.07, 0.15, 0.19);
  }

  playSkiJump() {
    this._noise(0.2, 'bandpass', 900, 2400, 0.22, 0, 1.4);
    this._tone('sine', 240, 490, 0.17, 0.13);
  }

  playTrickWhoosh(kind = 'backflip') {
    if (kind === '360') {
      this._noise(0.32, 'bandpass', 620, 2700, 0.26, 0, 2.0);
      this._tone('sine', 380, 780, 0.24, 0.15);
    } else {
      this._noise(0.34, 'bandpass', 480, 2000, 0.28, 0, 1.8);
      this._tone('triangle', 300, 660, 0.26, 0.16);
    }
  }

  playTrickLand(combo = 1) {
    const base = 440 * Math.pow(1.12, Math.min(combo - 1, 4));
    this._tone('triangle', base, base * 1.02, 0.18, 0.2, 0);
    this._tone('triangle', base * 1.25, base * 1.26, 0.22, 0.18, 0.06);
    this._tone('sine', base * 1.5, base * 1.51, 0.28, 0.18, 0.12);
    this._noise(0.18, 'lowpass', 1500, 420, 0.24);
  }

  playEnemyHit() {
    this._tone('square', 1020, 540, 0.06, 0.18);
    this._noise(0.06, 'highpass', 1800, 900, 0.15);
  }

  playEnemyDown() {
    this._tone('sine', 640, 960, 0.1, 0.18, 0);
    this._tone('triangle', 960, 1280, 0.14, 0.16, 0.07);
    this._noise(0.24, 'lowpass', 920, 220, 0.24, 0.04);
  }

  playPlayerHit() {
    this._tone('sawtooth', 165, 50, 0.24, 0.36);
    this._noise(0.18, 'lowpass', 720, 180, 0.34);
  }

  playRadioBeep() {
    this._tone('sine', 1240, 1240, 0.045, 0.08, 0);
    this._tone('sine', 1580, 1580, 0.055, 0.08, 0.055);
  }

  playTargetLock() {
    this._tone('sine', 880, 1320, 0.09, 0.14);
    this._tone('sine', 1320, 1760, 0.1, 0.13, 0.09);
  }

  playVictory() {
    [440, 554.37, 659.25, 880].forEach((n, i) => {
      this._tone('triangle', n, n, 0.38, 0.19, i * 0.11);
    });
  }
}

export const audio = new SoundEngine();
