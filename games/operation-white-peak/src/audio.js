class RealisticFoleyAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.whiteBuf = null;
    this.brownBuf = null;
    this.loopsStarted = false;

    this.windGain = null;
    this.windFilter = null;
    this.skiGain = null;
    this.skiFilter = null;
    this.avLowGain = null;
    this.avMidGain = null;
    this.avFilter = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.75;
      this.master.connect(this.ctx.destination);
      this._buildNoiseBuffers();
      this._startAmbientLoops();
    } catch (_) {
      this.ctx = null;
    }
  }

  _buildNoiseBuffers() {
    const sr = this.ctx.sampleRate;
    const len = sr * 3;
    this.whiteBuf = this.ctx.createBuffer(1, len, sr);
    const wData = this.whiteBuf.getChannelData(0);
    for (let i = 0; i < len; i++) wData[i] = Math.random() * 2 - 1;

    // Warm organic brown/pink-weighted noise for realistic wind, thunder, snow & avalanche rumble
    this.brownBuf = this.ctx.createBuffer(1, len, sr);
    const bData = this.brownBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const wn = Math.random() * 2 - 1;
      last = (last + 0.045 * wn) / 1.045;
      bData[i] = Math.max(-1, Math.min(1, last * 4.2));
    }
  }

  _startAmbientLoops() {
    if (!this.ctx || this.loopsStarted) return;

    // 1. High-altitude howling alpine wind
    const wSrc = this.ctx.createBufferSource();
    wSrc.buffer = this.brownBuf;
    wSrc.loop = true;
    const wFilt = this.ctx.createBiquadFilter();
    wFilt.type = 'bandpass';
    wFilt.frequency.value = 320;
    wFilt.Q.value = 1.9;
    const wGain = this.ctx.createGain();
    wGain.gain.value = 0.06;
    wSrc.connect(wFilt);
    wFilt.connect(wGain);
    wGain.connect(this.master);
    wSrc.start();
    this.windFilter = wFilt;
    this.windGain = wGain;

    // 2. Realistic ski steel-edge & powder snow carve loop
    const sSrc = this.ctx.createBufferSource();
    sSrc.buffer = this.whiteBuf;
    sSrc.loop = true;
    const sFilt = this.ctx.createBiquadFilter();
    sFilt.type = 'bandpass';
    sFilt.frequency.value = 1450;
    sFilt.Q.value = 0.9;
    const sGain = this.ctx.createGain();
    sGain.gain.value = 0.0001;
    sSrc.connect(sFilt);
    sFilt.connect(sGain);
    sGain.connect(this.master);
    sSrc.start();
    this.skiFilter = sFilt;
    this.skiGain = sGain;

    // 3. Colossal Roaring Avalanche Loop (Sub-bass earth rumble + rushing wall of snow!)
    const avLowSrc = this.ctx.createBufferSource();
    avLowSrc.buffer = this.brownBuf;
    avLowSrc.loop = true;
    const avLowFilt = this.ctx.createBiquadFilter();
    avLowFilt.type = 'lowpass';
    avLowFilt.frequency.value = 135;
    const avLowGain = this.ctx.createGain();
    avLowGain.gain.value = 0.0001;
    avLowSrc.connect(avLowFilt);
    avLowFilt.connect(avLowGain);
    avLowGain.connect(this.master);
    avLowSrc.start();
    this.avLowGain = avLowGain;

    const avMidSrc = this.ctx.createBufferSource();
    avMidSrc.buffer = this.whiteBuf;
    avMidSrc.loop = true;
    const avMidFilt = this.ctx.createBiquadFilter();
    avMidFilt.type = 'bandpass';
    avMidFilt.frequency.value = 460;
    avMidFilt.Q.value = 0.7;
    const avMidGain = this.ctx.createGain();
    avMidGain.gain.value = 0.0001;
    avMidSrc.connect(avMidFilt);
    avMidFilt.connect(avMidGain);
    avMidGain.connect(this.master);
    avMidSrc.start();
    this.avMidGain = avMidGain;
    this.avFilter = avMidFilt;

    this.loopsStarted = true;
  }

  setWind(intensity = 0.28, pitch = 320) {
    if (!this.ctx || !this.windGain) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(Math.max(0.01, intensity * 0.2), t, 0.25);
    this.windFilter.frequency.setTargetAtTime(pitch, t, 0.25);
  }

  setSkiCarve(intensity = 0, edgeSharpness = 0) {
    if (!this.ctx || !this.skiGain) return;
    const t = this.ctx.currentTime;
    this.skiGain.gain.setTargetAtTime(Math.max(0.0001, intensity * 0.16), t, 0.08);
    this.skiFilter.frequency.setTargetAtTime(920 + edgeSharpness * 1750, t, 0.08);
  }

  setAvalancheRoar(proximity = 0) {
    if (!this.ctx || !this.avLowGain) return;
    const t = this.ctx.currentTime;
    const p = Math.max(0, Math.min(1, proximity));
    this.avLowGain.gain.setTargetAtTime(Math.max(0.0001, p * 0.62), t, 0.12);
    this.avMidGain.gain.setTargetAtTime(Math.max(0.0001, p * 0.26), t, 0.12);
    this.avFilter.frequency.setTargetAtTime(280 + p * 540, t, 0.15);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.75, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  _grain(buf, dur, fType, fStart, fEnd, peak, delay = 0, q = 1.2, attack = 0.004) {
    if (!this.ctx || !buf || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    // Start at random offset inside buffer so every crunch/hit sounds uniquely organic!
    const offset = Math.random() * Math.max(0.1, buf.duration - dur - 0.1);
    const f = this.ctx.createBiquadFilter();
    f.type = fType;
    f.Q.value = q;
    f.frequency.setValueAtTime(fStart, t);
    if (fEnd !== fStart) f.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), t + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(attack, dur * 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t, offset, dur + 0.03);
  }

  // AUTHENTIC ICE PICK DRIVING INTO SOLID GLACIER ICE (ZERO SYNTH BEEPS!)
  playIceAxeHit(surface = 'ice') {
    this.init();
    const jitter = 0.88 + Math.random() * 0.24;

    if (surface === 'rock') {
      // Sharp steel-on-granite scrape & dry rock chip ricochet
      this._grain(this.whiteBuf, 0.045, 'bandpass', 4200 * jitter, 2400 * jitter, 0.38, 0, 5.5, 0.002);
      this._grain(this.whiteBuf, 0.075, 'bandpass', 6100 * jitter, 3100, 0.22, 0.005, 4.0, 0.002);
      this._grain(this.brownBuf, 0.06, 'lowpass', 380, 140, 0.25, 0, 1.0, 0.003);
      // Tiny rock debris falling
      this._grain(this.whiteBuf, 0.035, 'highpass', 3000, 1800, 0.12, 0.045, 1.5, 0.003);
      return;
    }

    // 1. Razor-sharp steel pick entry crack biting hard glacial ice
    this._grain(this.whiteBuf, 0.022, 'highpass', 3600 * jitter, 2200, 0.44, 0, 1.1, 0.0015);
    // 2. Heavy solid glacier mass thud (filtered brown noise — ZERO sine beep!)
    this._grain(this.brownBuf, 0.095, 'lowpass', 340 * jitter, 85, 0.56, 0, 0.9, 0.003);
    // 3. Mid-frequency icy bite crunch as the serrated pick seats deep
    this._grain(this.whiteBuf, 0.085, 'bandpass', 1850 * jitter, 780 * jitter, 0.36, 0.006, 1.6, 0.004);
    // 4. Staggered crystalline ice splinters shearing and skittering down the glacier!
    for (let i = 0; i < 4; i++) {
      const d = 0.025 + i * 0.028 + Math.random() * 0.018;
      const freq = (2900 + Math.random() * 3400) * jitter;
      this._grain(this.whiteBuf, 0.026 + Math.random() * 0.022, 'bandpass', freq, freq * 0.65, 0.14 - i * 0.02, d, 2.8, 0.002);
    }
  }

  // Authentic crunchy dry alpine snow boot step (no beeps!)
  playSnowStep(sprinting = false) {
    const j = 0.88 + Math.random() * 0.24;
    const vol = sprinting ? 0.24 : 0.17;
    this._grain(this.whiteBuf, 0.075, 'bandpass', 1350 * j, 620 * j, vol, 0, 1.4, 0.01);
    this._grain(this.whiteBuf, 0.05, 'bandpass', 2900 * j, 1800, vol * 0.55, 0.022, 2.1, 0.008);
    this._grain(this.brownBuf, 0.065, 'lowpass', 210, 75, vol * 0.7, 0, 1.0, 0.006);
  }

  playWoodStep() {
    const j = 0.9 + Math.random() * 0.2;
    this._grain(this.brownBuf, 0.08, 'bandpass', 185 * j, 95, 0.34, 0, 2.8, 0.003);
    this._grain(this.whiteBuf, 0.05, 'bandpass', 880 * j, 420, 0.16, 0.005, 1.8, 0.003);
  }

  playPickup() {
    this.init();
    // Crisp metallic rifle sling & receiver clack
    this._grain(this.whiteBuf, 0.04, 'bandpass', 2800, 1900, 0.22, 0, 4.5, 0.002);
    this._grain(this.brownBuf, 0.07, 'lowpass', 420, 180, 0.24, 0.02, 1.0, 0.004);
    this._grain(this.whiteBuf, 0.05, 'bandpass', 3600, 2600, 0.2, 0.09, 5.2, 0.002);
  }

  playIcicleBreak() {
    for (let i = 0; i < 5; i++) {
      const freq = 3200 + Math.random() * 3600;
      this._grain(this.whiteBuf, 0.04 + Math.random() * 0.04, 'bandpass', freq, freq * 0.55, 0.18, i * 0.024, 3.8, 0.002);
    }
  }

  playScopeToggle(zoomed) {
    this.init();
    this._grain(this.whiteBuf, 0.032, 'bandpass', zoomed ? 2600 : 1900, zoomed ? 3200 : 1400, 0.14, 0, 3.5, 0.002);
  }

  playHeartbeat() {
    this._grain(this.brownBuf, 0.11, 'lowpass', 95, 45, 0.32, 0, 1.2, 0.015);
    this._grain(this.brownBuf, 0.10, 'lowpass', 85, 42, 0.22, 0.17, 1.2, 0.015);
  }

  playSniperShot() {
    this.init();
    // Supersonic muzzle crack + heavy rifle boom + rolling alpine valley canyon echoes!
    this._grain(this.whiteBuf, 0.045, 'highpass', 1800, 700, 0.72, 0, 0.9, 0.001);
    this._grain(this.brownBuf, 0.36, 'lowpass', 480, 58, 0.85, 0, 0.8, 0.002);
    this._grain(this.whiteBuf, 0.42, 'bandpass', 1100, 340, 0.34, 0.12, 1.4, 0.01);
    // Distant mountain echo reflections
    this._grain(this.brownBuf, 0.65, 'bandpass', 460, 160, 0.22, 0.34, 1.5, 0.04);
    this._grain(this.brownBuf, 0.85, 'bandpass', 320, 110, 0.14, 0.72, 1.6, 0.06);
  }

  playBoltCycle() {
    this._grain(this.whiteBuf, 0.035, 'bandpass', 3400, 2600, 0.16, 0.22, 5.0, 0.002);
    this._grain(this.whiteBuf, 0.045, 'bandpass', 2400, 1800, 0.18, 0.36, 4.0, 0.003);
    this._grain(this.whiteBuf, 0.035, 'bandpass', 3800, 2900, 0.17, 0.56, 5.2, 0.002);
  }

  playAvalancheCrack() {
    this.init();
    // Massive glacial cornice shear fracture & deep mountain thunder!
    this._grain(this.whiteBuf, 0.22, 'bandpass', 1600, 420, 0.52, 0, 1.2, 0.005);
    this._grain(this.brownBuf, 1.6, 'lowpass', 165, 38, 0.85, 0.06, 0.9, 0.04);
    this._grain(this.whiteBuf, 1.2, 'bandpass', 620, 240, 0.32, 0.28, 1.1, 0.08);
  }

  playExplosion() {
    this.init();
    this._grain(this.brownBuf, 0.95, 'lowpass', 340, 42, 0.82, 0, 0.8, 0.005);
    this._grain(this.whiteBuf, 0.55, 'bandpass', 920, 180, 0.48, 0.01, 0.9, 0.004);
  }

  playEnemyShot() {
    this._grain(this.whiteBuf, 0.055, 'bandpass', 2200, 680, 0.26, 0, 1.2, 0.002);
    this._grain(this.brownBuf, 0.09, 'lowpass', 280, 75, 0.24, 0, 0.9, 0.003);
  }

  playSkiJump() {
    this._grain(this.whiteBuf, 0.22, 'bandpass', 1100, 2400, 0.2, 0, 1.3, 0.02);
  }

  playTrickWhoosh(kind = 'backflip') {
    const f1 = kind === '360' ? 580 : 420;
    const f2 = kind === '360' ? 2300 : 1750;
    this._grain(this.whiteBuf, 0.34, 'bandpass', f1, f2, 0.22, 0, 1.7, 0.05);
  }

  playTrickLand() {
    // Crisp solid snow stomp landing crunch!
    this._grain(this.brownBuf, 0.14, 'lowpass', 260, 68, 0.42, 0, 0.9, 0.004);
    this._grain(this.whiteBuf, 0.18, 'bandpass', 1650, 560, 0.32, 0.005, 1.2, 0.008);
  }

  playPlayerHit() {
    this._grain(this.brownBuf, 0.2, 'lowpass', 240, 55, 0.48, 0, 0.9, 0.004);
    this._grain(this.whiteBuf, 0.12, 'bandpass', 950, 320, 0.24, 0, 1.4, 0.004);
  }

  playBodyDrop() {
    // Muffled heavy coat impact onto snow
    this._grain(this.brownBuf, 0.18, 'lowpass', 180, 58, 0.36, 0, 1.0, 0.006);
    this._grain(this.whiteBuf, 0.14, 'bandpass', 1100, 460, 0.22, 0.01, 1.2, 0.01);
  }

  playGuardAlert() {
    // Tense low percussive acoustic thump + sharp radio/whistle burst (realistic warning, no arcade beep)
    this._grain(this.brownBuf, 0.24, 'lowpass', 145, 52, 0.44, 0, 1.1, 0.006);
    this._grain(this.whiteBuf, 0.11, 'bandpass', 2350, 1650, 0.22, 0.02, 4.2, 0.004);
  }

  playRadioSquelch() {
    this._grain(this.whiteBuf, 0.055, 'bandpass', 2400, 2100, 0.11, 0, 2.5, 0.004);
  }

  // Dramatic comms jamming & dead-air static cutout!
  playRadioStaticCutout() {
    this.init();
    this._grain(this.whiteBuf, 0.18, 'bandpass', 2600, 1400, 0.22, 0, 1.6, 0.005);
    this._grain(this.whiteBuf, 0.26, 'bandpass', 3100, 1800, 0.26, 0.22, 1.4, 0.008);
    this._grain(this.whiteBuf, 0.55, 'bandpass', 2200, 900, 0.20, 0.52, 1.1, 0.02);
  }

  playVictory() {
    // Subtle heroic helicopter rotor wind-down & crisp relief chord
    this._grain(this.brownBuf, 0.6, 'lowpass', 180, 90, 0.25, 0, 1.0, 0.05);
    if (!this.ctx || this.muted) return;
    [329.63, 440, 554.37, 659.25].forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.11;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.52);
    });
  }
}

export const audio = new RealisticFoleyAudio();
