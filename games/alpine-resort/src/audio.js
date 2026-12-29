// Procedural Web Audio sound engine for skiing, grinding, wind, pop, stomp, and chairlift

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.initialized = false;
    this.noiseBuffer = null;

    this.snowGain = null;
    this.snowFilter = null;
    this.windGain = null;
    this.windFilter = null;
    this.railGain = null;
    this.railFilter = null;
    this.liftGain = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Create reusable 2-second white noise buffer
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      // 1. Snow carve hiss loop
      const snowSrc = this.ctx.createBufferSource();
      snowSrc.buffer = buf;
      snowSrc.loop = true;
      this.snowFilter = this.ctx.createBiquadFilter();
      this.snowFilter.type = 'bandpass';
      this.snowFilter.frequency.value = 1200;
      this.snowFilter.Q.value = 0.8;
      this.snowGain = this.ctx.createGain();
      this.snowGain.gain.value = 0;
      snowSrc.connect(this.snowFilter).connect(this.snowGain).connect(this.ctx.destination);
      snowSrc.start();

      // 2. Wind rush loop
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'lowpass';
      this.windFilter.frequency.value = 420;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      windSrc.connect(this.windFilter).connect(this.windGain).connect(this.ctx.destination);
      windSrc.start();

      // 3. Metallic rail grind loop
      const railSrc = this.ctx.createBufferSource();
      railSrc.buffer = buf;
      railSrc.loop = true;
      this.railFilter = this.ctx.createBiquadFilter();
      this.railFilter.type = 'bandpass';
      this.railFilter.frequency.value = 2600;
      this.railFilter.Q.value = 6.5;
      this.railGain = this.ctx.createGain();
      this.railGain.gain.value = 0;
      railSrc.connect(this.railFilter).connect(this.railGain).connect(this.ctx.destination);
      railSrc.start();

      // 4. Gentle chairlift mechanical hum
      const liftOsc = this.ctx.createOscillator();
      liftOsc.type = 'triangle';
      liftOsc.frequency.value = 74;
      const liftFilter = this.ctx.createBiquadFilter();
      liftFilter.type = 'lowpass';
      liftFilter.frequency.value = 160;
      this.liftGain = this.ctx.createGain();
      this.liftGain.gain.value = 0;
      liftOsc.connect(liftFilter).connect(this.liftGain).connect(this.ctx.destination);
      liftOsc.start();

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.muted && this.initialized) {
      const now = this.ctx.currentTime;
      this.snowGain.gain.setTargetAtTime(0, now, 0.05);
      this.windGain.gain.setTargetAtTime(0, now, 0.05);
      this.railGain.gain.setTargetAtTime(0, now, 0.05);
      this.liftGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  updateContinuous({ grounded, grinding, onLift, speed, carveIntensity }) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const normSpeed = Math.min(1, speed / 34);

    if (onLift) {
      this.snowGain.gain.setTargetAtTime(0, now, 0.08);
      this.railGain.gain.setTargetAtTime(0, now, 0.05);
      this.windGain.gain.setTargetAtTime(0.025, now, 0.12);
      this.liftGain.gain.setTargetAtTime(0.04, now, 0.12);
      return;
    }

    this.liftGain.gain.setTargetAtTime(0, now, 0.08);

    // Snow carving sound
    const targetSnow = grounded && !grinding ? (0.02 + normSpeed * 0.08 + carveIntensity * 0.08) * (speed > 1.2 ? 1 : 0) : 0;
    this.snowGain.gain.setTargetAtTime(targetSnow, now, 0.06);
    this.snowFilter.frequency.setTargetAtTime(900 + normSpeed * 1200 + carveIntensity * 900, now, 0.06);

    // Wind rush
    const targetWind = (grounded ? 0.015 : 0.065) * normSpeed * normSpeed;
    this.windGain.gain.setTargetAtTime(targetWind, now, 0.08);
    this.windFilter.frequency.setTargetAtTime(280 + normSpeed * 700, now, 0.08);

    // Rail metallic scrape
    const targetRail = grinding ? 0.065 + normSpeed * 0.06 : 0;
    this.railGain.gain.setTargetAtTime(targetRail, now, 0.04);
    this.railFilter.frequency.setTargetAtTime(2100 + normSpeed * 1400, now, 0.05);
  }

  playPop(big = false) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(big ? 190 : 150, now);
    osc.frequency.exponentialRampToValueAtTime(big ? 520 : 340, now + 0.12);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playRailClank() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [540, 1180, 2120].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.11);
      g.gain.setValueAtTime(0.09 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    });
  }

  playStomp(score = 500) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Deep snow punch thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);

    // Crisp celebratory chime scaled by trick points!
    if (score >= 400) {
      const notes = score >= 1800 ? [523.25, 659.25, 783.99, 1046.5] : score >= 900 ? [523.25, 659.25, 783.99] : [523.25, 659.25];
      notes.forEach((f, idx) => {
        const o = this.ctx.createOscillator();
        const gn = this.ctx.createGain();
        o.type = 'triangle';
        const t0 = now + idx * 0.055;
        o.frequency.setValueAtTime(f, t0);
        gn.gain.setValueAtTime(0.08, t0);
        gn.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
        o.connect(gn).connect(this.ctx.destination);
        o.start(t0);
        o.stop(t0 + 0.3);
      });
    }
  }

  playCrash() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Snow crash puff + low thud
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(650, now);
      flt.frequency.exponentialRampToValueAtTime(160, now + 0.35);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      src.connect(flt).connect(g).connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.38);
    }
    const osc = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.25);
    g2.gain.setValueAtTime(0.11, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g2).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playTick() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}
