// Timberline Drive - Realistic Procedural Dirt Bike Engine & Forest Audio Synthesizer
// Physical combustion pulse modeling: custom harmonic PeriodicWaves, cylinder-firing AM exhaust roar,
// asymmetric header saturation (WaveShaper), dual muffler formant resonators, automatic 5-speed
// sequential shifting, organic cam idle lope, off-throttle decel burbles & pink/brown surface noise.
window.Timberline = window.Timberline || {};

(function (T) {
  'use strict';

  function makeSaturationCurve(drive) {
    const n = 512;
    const curve = new Float32Array(n);
    const k = drive || 3.2;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      // Asymmetric tube/exhaust header saturation (produces rich even + odd engine growl harmonics!)
      const shifted = x + 0.14 * x * x;
      curve[i] = Math.tanh(shifted * k) / Math.tanh(k);
    }
    return curve;
  }

  // Build authentic combustion pressure PeriodicWave (4-stroke thump, 2-stroke crisp reed, or 270-deg twin!)
  function createCombustionWave(ctx, style) {
    const count = 24;
    const real = new Float32Array(count);
    const imag = new Float32Array(count);
    if (style === 'two_stroke') {
      // Snappy 2-stroke reed-valve pulse: bright upper harmonics + strong expansion-chamber mids
      const amps = [0, 0.95, 0.88, 0.76, 0.64, 0.56, 0.45, 0.36, 0.28, 0.22, 0.18, 0.14, 0.11, 0.08, 0.06, 0.05];
      for (let i = 1; i < amps.length; i++) {
        imag[i] = amps[i] * (i % 2 === 0 ? 0.92 : 1.0);
        real[i] = amps[i] * 0.22 * (i % 3 === 0 ? -1 : 1);
      }
    } else if (style === 'twin') {
      // 750cc 270-deg parallel twin: massive low fundamental + syncopated warm mid-bass rumble
      const amps = [0, 1.0, 0.72, 0.85, 0.46, 0.38, 0.30, 0.20, 0.15, 0.11, 0.08, 0.06, 0.04, 0.03];
      for (let i = 1; i < amps.length; i++) {
        imag[i] = amps[i];
        real[i] = amps[i] * 0.30 * Math.cos(i * 1.15);
      }
    } else {
      // 450cc 4-stroke motocross single ("thumper"): deep asymmetric exhaust impulse + punchy bark
      const amps = [0, 1.0, 0.92, 0.74, 0.58, 0.42, 0.34, 0.25, 0.19, 0.14, 0.10, 0.08, 0.06, 0.04, 0.03];
      for (let i = 1; i < amps.length; i++) {
        imag[i] = amps[i];
        real[i] = amps[i] * 0.35 * Math.sin(i * 0.75);
      }
    }
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.muted = false;
      this.started = false;

      // Physical engine synthesis graph nodes
      this.combOsc1 = null;      // Primary cylinder firing oscillator (custom PeriodicWave)
      this.combOsc2 = null;      // Crank harmonic / 2nd cylinder voice
      this.thumpSub = null;      // Deep exhaust pressure thump sub-oscillator
      this.firePulseOsc = null;  // Firing-rate AM modulator that chops exhaust gas noise into braps!
      this.exhNoiseMod = null;   // GainNode modulated by firePulseOsc
      this.exhNoiseFilter = null;
      this.exhNoiseGain = null;

      this.shaper = null;        // Asymmetric exhaust saturation WaveShaper
      this.mufflerLow = null;    // Muffler body low resonance (peaking)
      this.mufflerMid = null;    // Pipe / expansion chamber bark resonance (peaking)
      this.exhaustLP = null;     // Dynamic throttle-opened exhaust lowpass
      this.engGain = null;

      // Surface / Wind / Nitro procedural pink & brown noise loops
      this.pinkBuffer = null;
      this.brownBuffer = null;
      this.tireFilter = null;
      this.tireGain = null;
      this.windFilter = null;
      this.windGain = null;
      this.nitroFilter = null;
      this.nitroGain = null;

      // Cached custom periodic waves
      this.waves = {};

      // Gearbox & realistic RPM / decel-pop state
      this.gear = 1;
      this.engineRpm = 1800;
      this.shiftTimer = 0;
      this.prevThrottle = 0;
      this.decelPopCooldown = 0;
      this.lopePhase = 0;
      this.lastUpdateMs = 0;
      this.currentVehicleId = 'enduro450';

      this.currentProfile = {
        style: 'thumper',
        idleRpm: 1850,
        redlineRpm: 10600,
        fireDiv: 120,      // 4-stroke single fires once every 2 revs (RPM / 120)
        harmRatio: 2.0,
        lowResHz: 135,
        midResHz: 560,
        midResQ: 2.2,
        drive: 3.1
      };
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

        // Warm master limiter/compressor prevents clipping during big landings, shifts & nitro!
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.12;

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.42;
        this.compressor.connect(this.master);
        this.master.connect(this.ctx.destination);

        // Generate seamless 3-second Pink Noise (Paul Kellet filter) & Brown Noise buffers!
        const sr = this.ctx.sampleRate;
        const len = sr * 3;
        this.pinkBuffer = this.ctx.createBuffer(1, len, sr);
        this.brownBuffer = this.ctx.createBuffer(1, len, sr);
        const pink = this.pinkBuffer.getChannelData(0);
        const brown = this.brownBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, lastOut = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          pink[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;

          lastOut = (lastOut + 0.045 * white) / 1.045;
          brown[i] = Math.max(-1, Math.min(1, lastOut * 3.4));
        }

        // Precompute realistic combustion periodic waves
        this.waves = {
          thumper: createCombustionWave(this.ctx, 'thumper'),
          two_stroke: createCombustionWave(this.ctx, 'two_stroke'),
          twin: createCombustionWave(this.ctx, 'twin')
        };

        // ---- PHYSICAL DIRT BIKE ENGINE AUDIO GRAPH ----
        const preMix = this.ctx.createGain();
        preMix.gain.value = 0.95;

        // 1. Primary cylinder combustion oscillator
        this.combOsc1 = this.ctx.createOscillator();
        this.combOsc1.setPeriodicWave(this.waves.thumper);
        this.combOsc1.frequency.value = 26;
        const gComb1 = this.ctx.createGain();
        gComb1.gain.value = 0.62;
        this.combOsc1.connect(gComb1);
        gComb1.connect(preMix);

        // 2. Second harmonic / crank-coupled resonance oscillator
        this.combOsc2 = this.ctx.createOscillator();
        this.combOsc2.setPeriodicWave(this.waves.thumper);
        this.combOsc2.frequency.value = 52;
        const gComb2 = this.ctx.createGain();
        gComb2.gain.value = 0.36;
        this.combOsc2.connect(gComb2);
        gComb2.connect(preMix);

        // 3. Chest-thumping exhaust sub-fundamental
        this.thumpSub = this.ctx.createOscillator();
        this.thumpSub.type = 'sine';
        this.thumpSub.frequency.value = 26;
        const gSub = this.ctx.createGain();
        gSub.gain.value = 0.55;
        this.thumpSub.connect(gSub);
        gSub.connect(preMix);

        // 4. Cylinder-firing AM-pulsed exhaust gas turbulence! (The key to sounding like an engine, not a synth!)
        const exhSrc = this.ctx.createBufferSource();
        exhSrc.buffer = this.brownBuffer;
        exhSrc.loop = true;

        this.exhNoiseFilter = this.ctx.createBiquadFilter();
        this.exhNoiseFilter.type = 'bandpass';
        this.exhNoiseFilter.frequency.value = 340;
        this.exhNoiseFilter.Q.value = 0.85;

        this.exhNoiseMod = this.ctx.createGain();
        this.exhNoiseMod.gain.value = 0.55;

        this.firePulseOsc = this.ctx.createOscillator();
        this.firePulseOsc.type = 'sawtooth';
        this.firePulseOsc.frequency.value = 26;
        const modDepth = this.ctx.createGain();
        modDepth.gain.value = 0.45;
        this.firePulseOsc.connect(modDepth);
        modDepth.connect(this.exhNoiseMod.gain);

        this.exhNoiseGain = this.ctx.createGain();
        this.exhNoiseGain.gain.value = 0.55;

        exhSrc.connect(this.exhNoiseFilter);
        this.exhNoiseFilter.connect(this.exhNoiseMod);
        this.exhNoiseMod.connect(this.exhNoiseGain);
        this.exhNoiseGain.connect(preMix);

        // 5. Exhaust Header Asymmetric Soft-Clip Saturation -> Dual Muffler Formant Resonators -> Throttle LP!
        this.shaper = this.ctx.createWaveShaper();
        this.shaper.curve = makeSaturationCurve(3.1);
        this.shaper.oversample = '2x';

        this.mufflerLow = this.ctx.createBiquadFilter();
        this.mufflerLow.type = 'peaking';
        this.mufflerLow.frequency.value = 135;
        this.mufflerLow.Q.value = 1.8;
        this.mufflerLow.gain.value = 7.5;

        this.mufflerMid = this.ctx.createBiquadFilter();
        this.mufflerMid.type = 'peaking';
        this.mufflerMid.frequency.value = 560;
        this.mufflerMid.Q.value = 2.2;
        this.mufflerMid.gain.value = 5.5;

        this.exhaustLP = this.ctx.createBiquadFilter();
        this.exhaustLP.type = 'lowpass';
        this.exhaustLP.frequency.value = 420;
        this.exhaustLP.Q.value = 1.2;

        // Subtle highpass removes DC offset from asymmetric waveshaper
        const dcBlock = this.ctx.createBiquadFilter();
        dcBlock.type = 'highpass';
        dcBlock.frequency.value = 28;

        this.engGain = this.ctx.createGain();
        this.engGain.gain.value = 0.0001;

        preMix.connect(this.shaper);
        this.shaper.connect(dcBlock);
        dcBlock.connect(this.mufflerLow);
        this.mufflerLow.connect(this.mufflerMid);
        this.mufflerMid.connect(this.exhaustLP);
        this.exhaustLP.connect(this.engGain);
        this.engGain.connect(this.compressor);

        this.combOsc1.start();
        this.combOsc2.start();
        this.thumpSub.start();
        this.firePulseOsc.start();
        exhSrc.start();

        // ---- TIRE / GRAVEL ROOST / CREEK SPLASH LOOP (Warm Pink Noise — Zero Static!) ----
        const tireNoise = this.ctx.createBufferSource();
        tireNoise.buffer = this.pinkBuffer;
        tireNoise.loop = true;
        this.tireFilter = this.ctx.createBiquadFilter();
        this.tireFilter.type = 'bandpass';
        this.tireFilter.frequency.value = 650;
        this.tireFilter.Q.value = 1.1;
        this.tireGain = this.ctx.createGain();
        this.tireGain.gain.value = 0.0001;
        tireNoise.connect(this.tireFilter);
        this.tireFilter.connect(this.tireGain);
        this.tireGain.connect(this.compressor);
        tireNoise.start();

        // ---- SPEED HELMET WIND RUSH LOOP (Soft Brown Noise) ----
        const windNoise = this.ctx.createBufferSource();
        windNoise.buffer = this.brownBuffer;
        windNoise.loop = true;
        this.windFilter = this.ctx.createBiquadFilter();
        this.windFilter.type = 'bandpass';
        this.windFilter.frequency.value = 320;
        this.windFilter.Q.value = 0.65;
        this.windGain = this.ctx.createGain();
        this.windGain.gain.value = 0.0001;
        windNoise.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.compressor);
        windNoise.start();

        // ---- NITRO EXHAUST AFTERBURNER ROAR (Filtered Brown + Pink Rumble) ----
        const nitroNoise = this.ctx.createBufferSource();
        nitroNoise.buffer = this.brownBuffer;
        nitroNoise.loop = true;
        this.nitroFilter = this.ctx.createBiquadFilter();
        this.nitroFilter.type = 'bandpass';
        this.nitroFilter.frequency.value = 380;
        this.nitroFilter.Q.value = 0.75;
        this.nitroGain = this.ctx.createGain();
        this.nitroGain.gain.value = 0.0001;
        nitroNoise.connect(this.nitroFilter);
        this.nitroFilter.connect(this.nitroGain);
        this.nitroGain.connect(this.compressor);
        nitroNoise.start();

        this.started = true;
        this.setVehicleProfile(this.currentVehicleId, 1);
      } catch (e) {
        // Audio gracefully disabled if blocked
      }
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
      }
    }

    setVehicleProfile(vehicleId, engineTier) {
      this.currentVehicleId = vehicleId || 'enduro450';
      const profiles = {
        // 450cc 4-Stroke Enduro Thumper: punchy deep single-cylinder bark
        enduro450: {
          style: 'thumper', idleRpm: 1850, redlineRpm: 10600, fireDiv: 120,
          harmRatio: 2.0, lowResHz: 132, midResHz: 540, midResQ: 2.2, drive: 3.2
        },
        // 450cc Factory Motocross Race 4-Stroke: higher revving, sharper titanium bark
        mx450: {
          style: 'thumper', idleRpm: 2050, redlineRpm: 11800, fireDiv: 120,
          harmRatio: 2.0, lowResHz: 148, midResHz: 680, midResQ: 2.6, drive: 3.6
        },
        // 250cc 2-Stroke Motocross Screamer: fires EVERY revolution -> classic metallic ring-ding!
        mx250: {
          style: 'two_stroke', idleRpm: 2300, redlineRpm: 12200, fireDiv: 68,
          harmRatio: 1.5, lowResHz: 210, midResHz: 1050, midResQ: 3.4, drive: 2.8
        },
        // 750cc Parallel Twin Scrambler: deep syncopated twin-cylinder rumble!
        scrambler750: {
          style: 'twin', idleRpm: 1450, redlineRpm: 8800, fireDiv: 112,
          harmRatio: 1.498, lowResHz: 104, midResHz: 420, midResQ: 1.9, drive: 3.4
        },
        // 650cc Dakar Rally Single: long-legged throaty rally endurance roar!
        rally650: {
          style: 'thumper', idleRpm: 1650, redlineRpm: 9800, fireDiv: 120,
          harmRatio: 2.0, lowResHz: 118, midResHz: 490, midResQ: 2.1, drive: 3.3
        }
      };
      const base = profiles[vehicleId] || profiles.enduro450;
      const tierBoost = 1 + (engineTier || 0) * 0.045;
      this.currentProfile = Object.assign({}, base, {
        redlineRpm: base.redlineRpm * tierBoost,
        drive: base.drive + (engineTier || 0) * 0.25
      });

      if (this.started && this.ctx) {
        const w = this.waves[base.style] || this.waves.thumper;
        if (this.combOsc1) this.combOsc1.setPeriodicWave(w);
        if (this.combOsc2) this.combOsc2.setPeriodicWave(w);
        if (this.shaper) this.shaper.curve = makeSaturationCurve(this.currentProfile.drive);
        if (this.mufflerLow) this.mufflerLow.frequency.setTargetAtTime(base.lowResHz, this.ctx.currentTime, 0.06);
        if (this.mufflerMid) {
          this.mufflerMid.frequency.setTargetAtTime(base.midResHz, this.ctx.currentTime, 0.06);
          this.mufflerMid.Q.setTargetAtTime(base.midResQ, this.ctx.currentTime, 0.06);
        }
      }
    }

    _triggerDecelPop() {
      if (!this.started || !this.ctx || this.muted || !this.brownBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.brownBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(160 + Math.random() * 140, now);
      flt.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.20 + Math.random() * 0.12, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.compressor);
      src.start(now, Math.random() * 1.5, 0.08);
    }

    updateDrive(rpmNorm, throttle, speedAbs, driftAmount, surface, boosting, inGarage) {
      if (!this.started || !this.ctx) return;
      const now = this.ctx.currentTime;
      const nowMs = performance.now();
      const dt = this.lastUpdateMs ? Math.min(0.05, Math.max(0.004, (nowMs - this.lastUpdateMs) / 1000)) : 0.016;
      this.lastUpdateMs = nowMs;

      const p = this.currentProfile;
      this.lopePhase += dt;
      if (this.shiftTimer > 0) this.shiftTimer = Math.max(0, this.shiftTimer - dt);
      if (this.decelPopCooldown > 0) this.decelPopCooldown = Math.max(0, this.decelPopCooldown - dt);

      // Authentic organic race-cam idle lope ("thump-da-thump-thump"!)
      const lope = Math.sin(this.lopePhase * 11.5) * 0.045 + Math.sin(this.lopePhase * 18.7) * 0.025;

      if (inGarage) {
        this.gear = 1;
        const idleTarget = p.idleRpm * (0.92 + lope);
        this.engineRpm += (idleTarget - this.engineRpm) * (1 - Math.exp(-4.8 * dt));
        const garageHz = Math.max(11, this.engineRpm / p.fireDiv);
        const blipLoad = Math.max(0, Math.min(1, (this.engineRpm - p.idleRpm) / 4500));
        this.combOsc1.frequency.setTargetAtTime(garageHz, now, 0.035);
        this.combOsc2.frequency.setTargetAtTime(garageHz * p.harmRatio, now, 0.035);
        this.thumpSub.frequency.setTargetAtTime(garageHz, now, 0.035);
        this.firePulseOsc.frequency.setTargetAtTime(garageHz, now, 0.035);
        this.exhNoiseFilter.frequency.setTargetAtTime(210 + blipLoad * 650, now, 0.05);
        this.exhNoiseGain.gain.setTargetAtTime(0.32 + blipLoad * 0.45, now, 0.05);
        this.exhaustLP.frequency.setTargetAtTime(290 + blipLoad * 1400, now, 0.05);
        this.engGain.gain.setTargetAtTime(0.085 + blipLoad * 0.14, now, 0.05);
        this.tireGain.gain.setTargetAtTime(0.0001, now, 0.08);
        this.windGain.gain.setTargetAtTime(0.0001, now, 0.08);
        this.nitroGain.gain.setTargetAtTime(0.0001, now, 0.08);
        return;
      }

      // ---- 5-SPEED SEQUENTIAL MOTOCROSS GEARBOX MODEL ----
      // Gear speed ratios (m/s per gear top out smoothly up to ~74 m/s!)
      const gearRatios = [0, 3.05, 2.22, 1.68, 1.32, 1.04];
      const maxBikeSpeed = 62.0;
      const wheelNorm = Math.min(1.35, speedAbs / maxBikeSpeed);
      let targetRpm;

      if (speedAbs < 1.2) {
        // Free-revving on Start Grid / stopped! Blipping gas revs cleanly up & down!
        this.gear = 1;
        const freeTarget = throttle > 0.1
          ? p.idleRpm + (p.redlineRpm - p.idleRpm) * (0.68 + (boosting ? 0.25 : 0))
          : p.idleRpm * (1.0 + lope);
        targetRpm = freeTarget;
      } else {
        // Wheel-coupled RPM in active sequential gear
        const coupledRpm = p.idleRpm * 0.85 + wheelNorm * gearRatios[this.gear] * (p.redlineRpm - p.idleRpm) * 0.78;
        // Shift UP cleanly near redline with brief realistic clutch-cut dip!
        if (coupledRpm > p.redlineRpm * 0.94 && this.gear < 5 && this.shiftTimer <= 0) {
          this.gear++;
          this.shiftTimer = 0.13;
        } else if (coupledRpm < p.redlineRpm * 0.44 && this.gear > 1 && this.shiftTimer <= 0) {
          // Shift DOWN entering tight hairpins!
          this.gear--;
          this.shiftTimer = 0.10;
        }
        const postShiftRpm = p.idleRpm * 0.85 + wheelNorm * gearRatios[this.gear] * (p.redlineRpm - p.idleRpm) * 0.78;
        const loadSlip = (throttle > 0.1 ? 450 : 0) + (boosting ? 850 : 0) + (surface === 'air' && throttle > 0.1 ? 1600 : 0);
        targetRpm = Math.min(p.redlineRpm * 1.04, Math.max(p.idleRpm * (1.0 + lope), postShiftRpm + loadSlip));
      }

      // Smooth inertial flywheel RPM response (revs up fast on throttle, coasts smoothly down!)
      const rpmRate = targetRpm > this.engineRpm ? 11.5 : 6.2;
      this.engineRpm += (targetRpm - this.engineRpm) * (1 - Math.exp(-rpmRate * dt));

      // Off-throttle exhaust decel pops & burbles when snapping shut from high RPM!
      if (this.prevThrottle > 0.25 && throttle <= 0 && this.engineRpm > p.redlineRpm * 0.48 && this.decelPopCooldown <= 0) {
        this._triggerDecelPop();
        this.decelPopCooldown = 0.24 + Math.random() * 0.26;
      }
      this.prevThrottle = throttle;

      // Rev-limiter gentle stutter when pinned at redline!
      let limiterCut = 1.0;
      if (this.engineRpm > p.redlineRpm * 0.985 && throttle > 0.2) {
        limiterCut = (Math.sin(this.lopePhase * 92.0) > 0.25) ? 0.42 : 1.0;
      }
      const shiftCut = this.shiftTimer > 0.04 ? 0.38 : 1.0;

      const normRpm = Math.max(0, Math.min(1.1, (this.engineRpm - p.idleRpm) / Math.max(1000, p.redlineRpm - p.idleRpm)));
      const fireHz = Math.max(11, this.engineRpm / p.fireDiv);
      const load = Math.max(0, throttle) * (boosting ? 1.25 : 1.0);

      // Update combustion oscillators & firing-rate exhaust noise modulator
      this.combOsc1.frequency.setTargetAtTime(fireHz, now, 0.025);
      this.combOsc2.frequency.setTargetAtTime(fireHz * p.harmRatio, now, 0.025);
      this.thumpSub.frequency.setTargetAtTime(fireHz, now, 0.025);
      this.firePulseOsc.frequency.setTargetAtTime(fireHz, now, 0.025);

      // Exhaust turbulence noise brightens & roars under load
      const exhNoiseHz = 220 + normRpm * 880 + load * 360;
      this.exhNoiseFilter.frequency.setTargetAtTime(exhNoiseHz, now, 0.035);
      this.exhNoiseGain.gain.setTargetAtTime(0.38 + load * 0.48 + normRpm * 0.24, now, 0.035);

      // Muffler bark & exhaust lowpass open wide when cracking open the throttle!
      const lpCutoff = 340 + normRpm * 1650 + load * 1150 + (boosting ? 750 : 0);
      this.exhaustLP.frequency.setTargetAtTime(lpCutoff, now, 0.032);
      this.mufflerMid.frequency.setTargetAtTime(p.midResHz * (0.85 + normRpm * 0.42), now, 0.04);

      const masterEngVol = (0.14 + load * 0.14 + normRpm * 0.08) * limiterCut * shiftCut;
      this.engGain.gain.setTargetAtTime(Math.max(0.001, masterEngVol), now, 0.028);

      // ---- NATURAL GRAVEL / DIRT ROOST / CREEK SPLASH (PINK NOISE) ----
      let tireTarget = 0.0001;
      let tireFreq = 620;
      let tireQ = 1.0;
      if (surface === 'water' && speedAbs > 1.5) {
        tireTarget = Math.min(0.32, speedAbs * 0.014);
        tireFreq = 520 + speedAbs * 14;
        tireQ = 0.65;
      } else if (driftAmount > 0.15 && speedAbs > 3.5 && surface !== 'air') {
        tireTarget = Math.min(0.22, driftAmount * 0.20);
        tireFreq = surface === 'road' ? 920 : 580;
        tireQ = surface === 'road' ? 1.8 : 0.95;
      } else if (speedAbs > 5 && surface !== 'air') {
        tireTarget = Math.min(0.085, speedAbs * 0.0020);
        tireFreq = surface === 'grass' ? 420 : 560;
        tireQ = 0.85;
      }
      this.tireFilter.frequency.setTargetAtTime(tireFreq, now, 0.05);
      this.tireFilter.Q.setTargetAtTime(tireQ, now, 0.05);
      this.tireGain.gain.setTargetAtTime(tireTarget, now, 0.06);

      // ---- HELMET WIND RUSH AT HIGH SPEED ----
      const windAmt = speedAbs > 14 ? Math.min(0.16, (speedAbs - 14) * 0.0032) : 0.0001;
      this.windFilter.frequency.setTargetAtTime(240 + speedAbs * 8.5, now, 0.08);
      this.windGain.gain.setTargetAtTime(windAmt, now, 0.08);

      // ---- NITRO EXHAUST AFTERBURNER ----
      this.nitroFilter.frequency.setTargetAtTime(boosting ? 320 + normRpm * 420 : 220, now, 0.05);
      this.nitroGain.gain.setTargetAtTime(boosting ? 0.26 : 0.0001, now, 0.05);
    }

    playThump(intensity) {
      if (!this.started || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(98 + intensity * 35, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.17);
      gain.gain.setValueAtTime(Math.min(0.48, 0.18 + intensity * 0.24), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.20);
    }

    playCrateSmash() {
      if (!this.started || !this.ctx || this.muted || !this.pinkBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.pinkBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(920, now);
      flt.frequency.exponentialRampToValueAtTime(260, now + 0.18);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.36, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
      src.connect(flt);
      flt.connect(gain);
      gain.connect(this.compressor);
      src.start(now, Math.random(), 0.22);
      this.playThump(0.5);
    }

    playLogCrush() {
      if (!this.started || !this.ctx || this.muted) return;
      this.playThump(0.85);
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.14);
      g.gain.setValueAtTime(0.20, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g); g.connect(this.compressor);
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
        g.gain.linearRampToValueAtTime(0.20, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
        osc.connect(g); g.connect(this.compressor);
        osc.start(t0); osc.stop(t0 + 0.36);
      });
    }

    // Pressing H / Rev Blip triggers an authentic crisp throttle bark + exhaust pop!
    playHorn() {
      this.init();
      if (!this.started || !this.ctx || this.muted) return;
      const p = this.currentProfile;
      // Kick engine RPM upward smoothly for an unmistakable real motocross throttle blip!
      this.engineRpm = Math.min(p.redlineRpm * 0.92, Math.max(this.engineRpm + 3400, p.redlineRpm * 0.72));
      setTimeout(() => this._triggerDecelPop(), 190);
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
        g.gain.linearRampToValueAtTime(isGo ? 0.20 : 0.22, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(g); g.connect(this.compressor);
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
        g.gain.linearRampToValueAtTime(0.22, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
        osc.connect(g); g.connect(this.compressor);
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
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g); g.connect(this.compressor);
      osc.start(now); osc.stop(now + 0.07);
    }
  }

  T.Audio = new SoundEngine();
})(window.Timberline);
