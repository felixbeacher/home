(function (G) {
  const { clamp } = G;

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.reverbNode = null;
      this.windGain = null;
      this.windFilter1 = null;
      this.windFilter2 = null;
      this.droneGain = null;
      this.droneFilter = null;
      this.droneShimmerGain = null;
      this.droneOscs = [];
      this.noiseBuffer = null;

      this.muted = false;
      this.paused = false;
      this.ready = false;
      this.lastPopTime = 0;

      // Per-realm Zen soundtrack scheduler & flight-responsive musical state
      this.musicStyle = 'sanctuary';
      this.zenTimerId = null;
      this.zenLastIdx = 0;
      this.zenPhraseCount = 0;
      this.altitudeNorm = 0.45; // 0 = low sea skim, 1 = high sunlit peak
      this.comboEnergy = 0;     // 0..1 gentle rhythmic lift during combos
      this.lastThermalSound = 0;

      this.windBaseFreq = 320;
      // Pure Zen pentatonic melody & chime scale (updated smoothly per realm)
      this.scaleFreqs = [
        523.25, 587.33, 659.25, 783.99, 880.0,
        1046.5, 1174.66, 1318.51, 1567.98, 1760.0
      ];
      this.zenNotes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
      this.padFreqs = [130.81, 196.0]; // Pure serene open fifth
    }

    init() {
      if (this.ready) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 3.5;
        comp.attack.value = 0.008;
        comp.release.value = 0.25;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.001;
        this.masterGain.connect(comp);
        comp.connect(this.ctx.destination);

        // Spacious cathedral / mountain-valley stereo reverb for Zen warmth
        this.reverbNode = this.createReverb(3.4, 2.5);
        const reverbSend = this.ctx.createGain();
        reverbSend.gain.value = 0.52;
        this.reverbNode.connect(reverbSend);
        reverbSend.connect(this.masterGain);

        this.setupWindAmbience();
        this.setupZenDrone();

        this.ready = true;
        this._applyMasterVolume();
        this._startZenLoop();
      } catch {
        // Safe fallback if browser blocks Web Audio
      }
    }

    _applyMasterVolume() {
      if (!this.ready || !this.masterGain) return;
      const target = this.muted ? 0.0001 : this.paused ? 0.14 : 0.74;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
    }

    setPaused(isPaused) {
      this.paused = isPaused;
      this._applyMasterVolume();
    }

    toggleMute() {
      this.muted = !this.muted;
      this._applyMasterVolume();
      return this.muted;
    }

    setLevelAudio(audioCfg) {
      if (!audioCfg) return;
      const prevStyle = this.musicStyle;
      this.musicStyle = audioCfg.musicStyle || 'sanctuary';
      this.scaleFreqs = audioCfg.scaleFreqs;
      this.padFreqs = audioCfg.padFreqs;
      this.zenNotes = audioCfg.zenNotes || this.zenNotes;
      this.windBaseFreq = audioCfg.windBaseFreq || 320;
      this.zenPhraseCount = 0;
      this.zenLastIdx = 0;

      if (this.ready && this.droneOscs.length > 0) {
        this._applyDroneStyle(0.9);

        // Immediately cue the new realm's signature musical motif when switching realms
        if (prevStyle !== this.musicStyle) {
          this._startZenLoop(680);
        }
      }
    }

    _applyDroneStyle(rampSec = 0.9) {
      if (!this.ctx || this.droneOscs.length === 0) return;
      const now = this.ctx.currentTime;
      const styleDrone = {
        sanctuary: { lp: 360, thirdMult: 2.0,   shimmer: 0.14, gain: 0.036, wave2: 'sine' },
        prism:     { lp: 680, thirdMult: 2.5,   shimmer: 0.28, gain: 0.042, wave2: 'triangle' },
        ashen:     { lp: 210, thirdMult: 1.2,   shimmer: 0.16, gain: 0.044, wave2: 'sawtooth' },
        saturnine: { lp: 520, thirdMult: 3.0,   shimmer: 0.30, gain: 0.044, wave2: 'triangle' },
        caldera:   { lp: 270, thirdMult: 1.5,   shimmer: 0.20, gain: 0.046, wave2: 'sawtooth' },
        undersea:  { lp: 330, thirdMult: 1.5,   shimmer: 0.24, gain: 0.048, wave2: 'sine' },
        astral:    { lp: 840, thirdMult: 2.5,   shimmer: 0.34, gain: 0.044, wave2: 'triangle' }
      };
      const dCfg = styleDrone[this.musicStyle] || styleDrone.sanctuary;
      const rootF = this.padFreqs[0] || 130.81;
      const fifthF = this.padFreqs[1] || rootF * 1.5;

      this.droneOscs[0].frequency.setTargetAtTime(rootF, now, rampSec);
      if (this.droneOscs[1]) this.droneOscs[1].frequency.setTargetAtTime(fifthF, now, rampSec);
      if (this.droneOscs[2]) {
        this.droneOscs[2].type = dCfg.wave2;
        this.droneOscs[2].frequency.setTargetAtTime(rootF * dCfg.thirdMult, now, rampSec);
      }
      if (this.droneFilter) {
        this.droneFilter.frequency.setTargetAtTime(dCfg.lp, now, rampSec);
      }
      if (this.droneShimmerGain) {
        this.droneShimmerGain.gain.setTargetAtTime(dCfg.shimmer, now, rampSec);
      }
      if (this.droneGain) {
        this.droneGain.gain.setTargetAtTime(dCfg.gain, now, rampSec);
      }
    }

    createReverb(duration, decay) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const impulse = this.ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          const env = Math.pow(1 - i / length, decay);
          data[i] = (Math.random() * 2 - 1) * env;
        }
      }
      const conv = this.ctx.createConvolver();
      conv.buffer = impulse;
      return conv;
    }

    createNoiseBuffer(seconds = 4) {
      const length = Math.floor(this.ctx.sampleRate * seconds);
      const buffer = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const out = buffer.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        }
      }
      return buffer;
    }

    /* Rushing wind ambience (scales organically with airspeed & diving) */
    setupWindAmbience() {
      this.noiseBuffer = this.createNoiseBuffer(4);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      this.windFilter1 = this.ctx.createBiquadFilter();
      this.windFilter1.type = 'bandpass';
      this.windFilter1.frequency.value = this.windBaseFreq;
      this.windFilter1.Q.value = 1.05;

      this.windFilter2 = this.ctx.createBiquadFilter();
      this.windFilter2.type = 'lowpass';
      this.windFilter2.frequency.value = 920;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.085;

      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.18;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 48;
      lfo.connect(lfoGain);
      lfoGain.connect(this.windFilter1.frequency);
      lfo.start();

      src.connect(this.windFilter1);
      this.windFilter1.connect(this.windFilter2);
      this.windFilter2.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      src.start();
    }

    /* Realm-sculpted slow-breathing harmonic foundation drone */
    setupZenDrone() {
      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 360;
      this.droneFilter.Q.value = 0.85;

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.036;

      // Ultra-slow meditative breath LFO (~12.5 second cycle)
      const breathLfo = this.ctx.createOscillator();
      breathLfo.type = 'sine';
      breathLfo.frequency.value = 0.08;
      const breathDepth = this.ctx.createGain();
      breathDepth.gain.value = 0.013;
      breathLfo.connect(breathDepth);
      breathDepth.connect(this.droneGain.gain);
      breathLfo.start();

      // Gentle slow filter drift so cosmic/psychedelic drones subtly shimmer
      const filterLfo = this.ctx.createOscillator();
      filterLfo.type = 'sine';
      filterLfo.frequency.value = 0.11;
      const filterDepth = this.ctx.createGain();
      filterDepth.gain.value = 85;
      filterLfo.connect(filterDepth);
      filterDepth.connect(this.droneFilter.frequency);
      filterLfo.start();

      this.droneOscs = [];
      const rootF = this.padFreqs[0] || 130.81;
      const fifthF = this.padFreqs[1] || 196.0;

      // Voice 0: Deep root
      const osc0 = this.ctx.createOscillator();
      osc0.type = 'sine';
      osc0.frequency.value = rootF;
      osc0.detune.value = -2;
      const g0 = this.ctx.createGain();
      g0.gain.value = 0.56;
      osc0.connect(g0);
      g0.connect(this.droneFilter);
      osc0.start();

      // Voice 1: Warm fifth
      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = fifthF;
      osc1.detune.value = 2;
      const g1 = this.ctx.createGain();
      g1.gain.value = 0.34;
      osc1.connect(g1);
      g1.connect(this.droneFilter);
      osc1.start();

      // Voice 2: Realm-colored upper harmonic shimmer (re-voiced per realm in setLevelAudio)
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = rootF * 2.0;
      osc2.detune.value = 4;
      this.droneShimmerGain = this.ctx.createGain();
      this.droneShimmerGain.gain.value = 0.14;
      osc2.connect(this.droneShimmerGain);
      this.droneShimmerGain.connect(this.droneFilter);
      osc2.start();

      this.droneOscs.push(osc0, osc1, osc2);

      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.reverbNode);
      this.droneGain.connect(this.masterGain);
      this._applyDroneStyle(0.2);
    }

    _routeWithPan(node, panPos = 0, sendReverb = true) {
      if (typeof this.ctx.createStereoPanner === 'function') {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = clamp(panPos, -0.7, 0.7);
        node.connect(panner);
        if (sendReverb) panner.connect(this.reverbNode);
        panner.connect(this.masterGain);
      } else {
        if (sendReverb) node.connect(this.reverbNode);
        node.connect(this.masterGain);
      }
    }

    /* Per-realm distinct generative soundtrack loop */
    _startZenLoop(initialDelayMs = 1000) {
      if (this.zenTimerId) clearTimeout(this.zenTimerId);

      const styleDelays = {
        sanctuary: [2400, 1700],
        prism:     [1650, 1150],
        ashen:     [3300, 2100],
        saturnine: [2150, 1350],
        caldera:   [1950, 1050],
        undersea:  [2550, 1550],
        astral:    [2250, 1300]
      };

      const tick = () => {
        if (this.ready && !this.paused && !this.muted && this.ctx && this.ctx.state === 'running') {
          this._playZenPhrase();
        }
        const [baseMs, jitterMs] = styleDelays[this.musicStyle] || styleDelays.sanctuary;
        const pauseExtra = this.zenPhraseCount % 4 === 0 ? 1150 : 0;
        const comboTighten = 1 - this.comboEnergy * 0.22;
        const delayMs = (baseMs + Math.random() * jitterMs + pauseExtra) * comboTighten;
        this.zenTimerId = setTimeout(tick, delayMs);
      };

      this.zenTimerId = setTimeout(tick, initialDelayMs);
    }

    _playZenTone(freq, startTime, duration, volume, panPos = 0) {
      const now = startTime;
      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);

      const osc2 = this.ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2.0, now);

      const g1 = this.ctx.createGain();
      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(volume, now + 0.055);
      g1.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.0001, now);
      g2.gain.linearRampToValueAtTime(volume * 0.16, now + 0.025);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.55);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, now);
      lp.frequency.exponentialRampToValueAtTime(620, now + duration * 0.8);

      osc1.connect(g1);
      osc2.connect(g2);
      g1.connect(lp);
      g2.connect(lp);
      this._routeWithPan(lp, panPos, true);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration + 0.12);
      osc2.stop(now + duration * 0.65 + 0.12);
    }

    /* Instrument 1 (Realm I): Plucked Silk Koto / Guzheng */
    _playKotoPluck(freq, startTime, duration, volume, panPos = 0) {
      const now = startTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      // Authentic slight string-pluck pitch settle
      osc.frequency.setValueAtTime(freq * 1.018, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.055);

      const harm = this.ctx.createOscillator();
      harm.type = 'sine';
      harm.frequency.setValueAtTime(freq * 2.0, now);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.6;
      lp.frequency.setValueAtTime(Math.min(4200, freq * 6.5), now);
      lp.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 1.4), now + duration * 0.72);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(volume, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      const gh = this.ctx.createGain();
      gh.gain.setValueAtTime(0.0001, now);
      gh.gain.linearRampToValueAtTime(volume * 0.28, now + 0.005);
      gh.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.42);

      osc.connect(g);
      harm.connect(gh);
      g.connect(lp);
      gh.connect(lp);
      this._routeWithPan(lp, panPos, true);

      osc.start(now);
      harm.start(now);
      osc.stop(now + duration + 0.08);
      harm.stop(now + duration * 0.5 + 0.08);
    }

    /* Instrument 2 (Realm I): Airy Bamboo Shakuhachi Flute */
    _playBambooFlute(freq, startTime, duration, volume, panPos = 0) {
      const now = startTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.985, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.24);

      const vib = this.ctx.createOscillator();
      vib.frequency.value = 4.6;
      const vibG = this.ctx.createGain();
      vibG.gain.setValueAtTime(0.01, now);
      vibG.gain.linearRampToValueAtTime(freq * 0.012, now + 0.75);
      vib.connect(vibG);
      vibG.connect(osc.frequency);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(volume, now + 0.48);
      g.gain.setValueAtTime(volume * 0.88, now + duration * 0.62);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(g);
      this._routeWithPan(g, panPos, true);

      // Soft breath chiff through bandpass-filtered noise
      if (this.noiseBuffer) {
        const breath = this.ctx.createBufferSource();
        breath.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq * 2.0;
        bp.Q.value = 6.5;
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime(0.0001, now);
        bg.gain.linearRampToValueAtTime(volume * 0.24, now + 0.22);
        bg.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(duration * 0.75, 1.4));
        breath.connect(bp);
        bp.connect(bg);
        this._routeWithPan(bg, panPos, true);
        breath.start(now, Math.random() * 1.5, duration);
      }

      osc.start(now);
      vib.start(now);
      osc.stop(now + duration + 0.1);
      vib.stop(now + duration + 0.1);
    }

    /* Instrument 3 (Realm II): Sparkling Glass Celesta / Dream Kalimba with Stereo Echo */
    _playCrystalCelesta(freq, startTime, duration, volume, panPos = 0, withEcho = true) {
      const strike = (t, vol, pan) => {
        const o1 = this.ctx.createOscillator();
        o1.type = 'sine';
        o1.frequency.setValueAtTime(freq, t);
        const o2 = this.ctx.createOscillator();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(freq * 2.756, t); // authentic glass bar overtone

        const g1 = this.ctx.createGain();
        g1.gain.setValueAtTime(0.0001, t);
        g1.gain.linearRampToValueAtTime(vol, t + 0.004);
        g1.gain.exponentialRampToValueAtTime(0.0001, t + duration);

        const g2 = this.ctx.createGain();
        g2.gain.setValueAtTime(0.0001, t);
        g2.gain.linearRampToValueAtTime(vol * 0.22, t + 0.003);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + duration * 0.32);

        o1.connect(g1);
        o2.connect(g2);
        this._routeWithPan(g1, pan, true);
        this._routeWithPan(g2, pan, true);
        o1.start(t);
        o2.start(t);
        o1.stop(t + duration + 0.08);
        o2.stop(t + duration * 0.38 + 0.08);
      };

      strike(startTime, volume, panPos);
      if (withEcho) {
        strike(startTime + 0.28, volume * 0.48, -panPos * 0.85);
        strike(startTime + 0.56, volume * 0.22, panPos * 0.7);
      }
    }

    /* Instrument 4 (Realm III): Solitary Bowed Cello / Erhu */
    _playBowedString(freq, startTime, duration, volume, panPos = 0) {
      const now = startTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      const vib = this.ctx.createOscillator();
      vib.frequency.value = 3.8;
      const vibG = this.ctx.createGain();
      vibG.gain.setValueAtTime(0.01, now);
      vibG.gain.linearRampToValueAtTime(freq * 0.009, now + 0.9);
      vib.connect(vibG);
      vibG.connect(osc.frequency);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 2.1;
      lp.frequency.setValueAtTime(freq * 1.6, now);
      lp.frequency.linearRampToValueAtTime(Math.min(1150, freq * 3.1), now + duration * 0.42);
      lp.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.2), now + duration);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(volume, now + 0.82);
      g.gain.setValueAtTime(volume * 0.86, now + duration * 0.62);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(lp);
      lp.connect(g);
      this._routeWithPan(g, panPos, true);

      osc.start(now);
      vib.start(now);
      osc.stop(now + duration + 0.12);
      vib.stop(now + duration + 0.12);
    }

    /* Instrument 5 (Realm III): Distant Minor Iron Temple Bell */
    _playIronBell(freq, startTime, duration, volume, panPos = 0) {
      const partials = [
        { r: 1.0,  g: 1.0,  d: 1.0 },
        { r: 2.0,  g: 0.36, d: 0.72 },
        { r: 2.4,  g: 0.24, d: 0.56 }, // melancholic minor third bell partial
        { r: 3.01, g: 0.14, d: 0.40 }
      ];
      partials.forEach((p) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * p.r, startTime);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, startTime);
        g.gain.linearRampToValueAtTime(volume * p.g, startTime + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * p.d);
        osc.connect(g);
        this._routeWithPan(g, panPos, true);
        osc.start(startTime);
        osc.stop(startTime + duration * p.d + 0.1);
      });
    }

    /* Instrument 6 (Realm IV): Ethereal Cosmic FM Glass Pulsar */
    _playCosmicPulse(freq, startTime, duration, volume, panPos = 0) {
      const now = startTime;
      const carrier = this.ctx.createOscillator();
      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(freq, now);

      const mod = this.ctx.createOscillator();
      mod.type = 'sine';
      mod.frequency.setValueAtTime(freq * 2.0, now);

      const modGain = this.ctx.createGain();
      modGain.gain.setValueAtTime(freq * 0.9, now);
      modGain.gain.exponentialRampToValueAtTime(0.5, now + Math.min(0.65, duration * 0.45));
      mod.connect(modGain);
      modGain.connect(carrier.frequency);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(volume, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      carrier.connect(g);
      this._routeWithPan(g, panPos, true);

      carrier.start(now);
      mod.start(now);
      carrier.stop(now + duration + 0.1);
      mod.stop(now + duration + 0.1);
    }

    /* Instrument 7 (Realm IV): Lush Floating Nebula Synth Chord */
    _playNebulaChord(freqs, startTime, duration, volume) {
      const now = startTime;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.4;
      lp.frequency.setValueAtTime(320, now);
      lp.frequency.linearRampToValueAtTime(1250, now + duration * 0.45);
      lp.frequency.exponentialRampToValueAtTime(360, now + duration);

      const mix = this.ctx.createGain();
      mix.gain.setValueAtTime(0.0001, now);
      mix.gain.linearRampToValueAtTime(volume, now + duration * 0.34);
      mix.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.detune.value = (idx - 1.5) * 6;
        osc.connect(lp);
        osc.start(now);
        osc.stop(now + duration + 0.12);
      });

      lp.connect(mix);
      this._routeWithPan(mix, 0, true);
    }

    /* Instrument 8 (Realm V): Warm Meditative Frame Drum / Taiko Heartbeat */
    _playFrameDrum(startTime, volume, pitchMult = 1.0) {
      const now = startTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92 * pitchMult, now);
      osc.frequency.exponentialRampToValueAtTime(48 * pitchMult, now + 0.24);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(volume, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

      osc.connect(g);
      g.connect(this.masterGain);
      g.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 0.62);
    }

    /* Instrument 9 (Realm V & Fanfare): Resonant Bronze Temple Gong */
    _playBronzeGong(freq, startTime, duration, volume, panPos = 0) {
      const partials = [
        { r: 1.0,  g: 0.9,  d: 1.0,  atk: 0.03 },
        { r: 1.5,  g: 0.45, d: 0.82, atk: 0.06 },
        { r: 2.02, g: 0.34, d: 0.68, atk: 0.09 },
        { r: 2.71, g: 0.18, d: 0.48, atk: 0.04 }
      ];
      partials.forEach((p) => {
        const osc = this.ctx.createOscillator();
        osc.type = p.r > 2.0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq * p.r, startTime);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, startTime);
        g.gain.linearRampToValueAtTime(volume * p.g, startTime + p.atk);
        g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * p.d);
        osc.connect(g);
        this._routeWithPan(g, panPos, true);
        osc.start(startTime);
        osc.stop(startTime + duration * p.d + 0.12);
      });
    }

    /* Instrument 10 (Realm VI & Fanfare): Ethereal Angelic Choir Formant Pad */
    _playChoirPad(freqs, startTime, duration, volume) {
      const now = startTime;
      const formant1 = this.ctx.createBiquadFilter();
      formant1.type = 'bandpass';
      formant1.frequency.value = 520;
      formant1.Q.value = 2.4;

      const formant2 = this.ctx.createBiquadFilter();
      formant2.type = 'bandpass';
      formant2.frequency.value = 1280;
      formant2.Q.value = 3.2;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(volume, now + Math.min(1.15, duration * 0.32));
      env.gain.setValueAtTime(volume * 0.9, now + duration * 0.68);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        osc.detune.value = (idx - 1.5) * 5;
        osc.connect(formant1);
        osc.connect(formant2);
        osc.start(now);
        osc.stop(now + duration + 0.15);
      });

      const f2Gain = this.ctx.createGain();
      f2Gain.gain.value = 0.52;
      formant1.connect(env);
      formant2.connect(f2Gain);
      f2Gain.connect(env);
      this._routeWithPan(env, 0, true);
    }

    /* Instrument 11 (Realm VI & Fanfare): Golden Temple Harp Cascade */
    _playHarpCascade(freqs, startTime, stepSec, volume, panStart = -0.5, panEnd = 0.5) {
      const n = Math.max(1, freqs.length - 1);
      freqs.forEach((f, i) => {
        const pan = panStart + (panEnd - panStart) * (i / n);
        this._playKotoPluck(f, startTime + i * stepSec, 3.2, volume, pan);
      });
    }

    updateFlightAudioState(altitudeNorm, combo) {
      this.altitudeNorm = clamp(altitudeNorm, 0, 1);
      this.comboEnergy = clamp((combo - 1) / 10, 0, 1);
    }

    _playZenPhrase() {
      const notes = this.zenNotes;
      if (!notes || notes.length === 0) return;
      const now = this.ctx.currentTime + 0.04;
      this.zenPhraseCount++;

      // Smooth melodic stepwise walk across this realm's unique scale/mode
      const stepChoices = [-2, -1, -1, 1, 1, 2];
      const step = stepChoices[Math.floor(Math.random() * stepChoices.length)];
      let idx = clamp(this.zenLastIdx + step, 0, notes.length - 1);
      if (Math.random() < 0.24) idx = Math.floor(Math.random() * notes.length);
      this.zenLastIdx = idx;

      const pick = (offset) => notes[clamp(idx + offset, 0, notes.length - 1)];
      const pan = (Math.random() - 0.5) * 0.78;
      const altOct = this.altitudeNorm > 0.7 ? 2.0 : this.altitudeNorm < 0.24 ? 0.5 : 1.0;

      if (this.musicStyle === 'sanctuary') {
        // REALM I · Sunlit Sanctuary: Warm Silk Koto Ripples + Airy Bamboo Flute
        const n0 = pick(0) * (altOct === 0.5 ? 1 : altOct);
        const n1 = pick(1) * (altOct === 0.5 ? 1 : altOct);
        const n2 = pick(2) * (altOct === 0.5 ? 1 : altOct);
        this._playKotoPluck(n0, now, 3.4, 0.072, pan);
        this._playKotoPluck(n1, now + 0.32, 3.2, 0.062, pan * 0.4);
        if (Math.random() < 0.72) {
          this._playKotoPluck(n2, now + 0.68, 3.6, 0.056, -pan * 0.5);
        }
        if (this.zenPhraseCount % 2 === 1) {
          const fluteF = pick(Math.random() < 0.5 ? 0 : 2) * 2.0;
          this._playBambooFlute(fluteF, now + 0.45, 3.1, 0.042, -pan * 0.65);
        }

      } else if (this.musicStyle === 'prism') {
        // REALM II · Prism Dreamscape: Sparkling Lydian Glass Celesta & Stereo Dream Echoes
        const count = 3 + (this.zenPhraseCount % 3);
        const dir = this.zenPhraseCount % 2 === 0 ? 1 : -1;
        for (let k = 0; k < count; k++) {
          const f = notes[(idx + k * dir + notes.length * 2) % notes.length] * (k === count - 1 ? 2.0 : 1.0);
          const p = clamp(-0.55 + (k / Math.max(1, count - 1)) * 1.1, -0.6, 0.6) * dir;
          this._playCrystalCelesta(f, now + k * 0.22, 2.3, 0.048, p, k === count - 1);
        }
        if (this.zenPhraseCount % 3 === 0) {
          const root = this.padFreqs[0] * 2;
          this._playNebulaChord([root, root * 1.25, root * 1.414, root * 1.5], now + 0.1, 4.4, 0.026);
        }

      } else if (this.musicStyle === 'ashen') {
        // REALM III · Ashen Bastion: Solitary Bowed Minor Cello + Distant Iron Temple Bell
        const celloF = pick(0) * (this.altitudeNorm < 0.35 ? 0.5 : 1.0);
        this._playBowedString(celloF, now, 4.2, 0.052, pan * 0.5);
        if (Math.random() < 0.65) {
          const ansF = pick(Math.random() < 0.55 ? -1 : 2) * (this.altitudeNorm < 0.35 ? 0.5 : 1.0);
          this._playBowedString(ansF, now + 1.55, 3.8, 0.042, -pan * 0.5);
        }
        if (this.zenPhraseCount % 2 === 0) {
          const bellF = this.padFreqs[0] * 2.0;
          this._playIronBell(bellF, now + 0.35, 5.4, 0.056, (Math.random() - 0.5) * 0.5);
        }

      } else if (this.musicStyle === 'saturnine') {
        // REALM IV · Saturnine Drift: Cosmic FM Pulsar Arpeggios + Suspended Space-Synth Chords
        const arpLen = 4;
        const mult = this.altitudeNorm > 0.6 ? 2.0 : 1.0;
        for (let k = 0; k < arpLen; k++) {
          const f = notes[(idx + k * 2) % notes.length] * mult;
          this._playCosmicPulse(f, now + k * 0.24, 2.6, 0.048, -0.48 + k * 0.32);
        }
        if (this.zenPhraseCount % 2 === 1) {
          const r = this.padFreqs[0] * 2.0;
          // Lush suspended Fmaj9 space pad
          this._playNebulaChord([r, r * 1.125, r * 1.5, r * 1.875], now + 0.05, 5.2, 0.036);
        }

      } else if (this.musicStyle === 'caldera') {
        // REALM V · Crimson Caldera: Meditative Frame Drum Heartbeat + Bronze Gong + In-sen Lute
        this._playFrameDrum(now, 0.13, 1.0);
        this._playFrameDrum(now + 0.52, 0.085, 1.18);
        if (this.zenPhraseCount % 2 === 0) {
          this._playFrameDrum(now + 0.82, 0.06, 0.94);
        }
        // Fiery In-sen / Phrygian plucked motif
        const f0 = pick(0) * 1.0;
        const f1 = pick(1) * 1.0;
        const f2 = pick(-1) * 2.0;
        this._playKotoPluck(f0, now + 0.14, 2.4, 0.068, pan);
        this._playKotoPluck(f1, now + 0.44, 2.2, 0.058, -pan * 0.5);
        if (Math.random() < 0.62) {
          this._playKotoPluck(f2, now + 0.92, 2.8, 0.046, pan * 0.4);
        }
        if (this.zenPhraseCount % 3 === 1) {
          this._playBronzeGong(this.padFreqs[0] * 2.0, now + 0.08, 5.4, 0.058, 0);
        }

      } else if (this.musicStyle === 'undersea') {
        // REALM VI · Abyssal Deep: Liquid Aquatic Glass-Harp Droplets + Distant Haunting Whale Song!
        const drops = 3 + Math.floor(Math.random() * 2);
        for (let k = 0; k < drops; k++) {
          const nIdx = (idx + k * 2) % notes.length;
          const p = (k - (drops - 1) * 0.5) * 0.42;
          const oct = k === drops - 1 ? 2.0 : 1.0;
          this._playCrystalCelesta(notes[nIdx] * oct, now + k * 0.34, 2.8, 0.042, p, true);
        }
        if (this.zenPhraseCount % 2 === 0) {
          const r = this.padFreqs[0] * 2.0;
          this._playNebulaChord([r, r * 1.5, r * 2.0, r * 2.25], now + 0.06, 5.4, 0.036);
        }
        if (this.zenPhraseCount % 3 === 1) {
          this._playWhaleSong(now + 0.55, (Math.random() - 0.5) * 0.9);
        }

      } else {
        // REALM VII · Astral Infinite: Ethereal Angelic Choir Swells + Golden Harp Cascades + Star Bells
        const harpCount = 5;
        const asc = this.zenPhraseCount % 2 === 1;
        const harpFreqs = [];
        for (let k = 0; k < harpCount; k++) {
          const stepIdx = asc ? idx + k : idx + (harpCount - 1 - k);
          const wrap = ((stepIdx % notes.length) + notes.length) % notes.length;
          const oct = stepIdx >= notes.length ? 2.0 : 1.0;
          harpFreqs.push(notes[wrap] * oct);
        }
        this._playHarpCascade(harpFreqs, now, 0.16, 0.056, asc ? -0.52 : 0.52, asc ? 0.52 : -0.52);

        if (this.zenPhraseCount % 2 === 1) {
          const r = this.padFreqs[0]; // G3
          // Radiant G-major9 angelic choir bloom
          this._playChoirPad([r, r * 1.25, r * 1.5, r * 2.25], now + 0.25, 4.8, 0.042);
        }
        if (Math.random() < 0.7) {
          const starF = pick(2) * 2.0;
          this._playCrystalCelesta(starF, now + 0.95, 3.2, 0.036, pan * 0.6, false);
        }
      }
    }

    playBarrelRoll() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.4;
        bp.frequency.setValueAtTime(280, now);
        bp.frequency.exponentialRampToValueAtTime(1150, now + 0.22);
        bp.frequency.exponentialRampToValueAtTime(360, now + 0.46);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        g.connect(this.reverbNode);
        src.start(now, Math.random() * 2, 0.54);
      }
      const f = this.zenNotes[Math.min(4, this.zenNotes.length - 1)] * 2;
      this._playZenTone(f, now + 0.04, 0.85, 0.06, 0.25);
    }

    playThermalLift() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      if (now - this.lastThermalSound < 1.6) return;
      this.lastThermalSound = now;
      const n0 = this.zenNotes[0] * 2;
      const n1 = this.zenNotes[2] * 2;
      this._playZenTone(n0, now, 1.8, 0.055, -0.2);
      this._playZenTone(n1, now + 0.16, 2.0, 0.05, 0.2);
    }

    updateWind(speedRatio, diveBlend, tierIdx) {
      if (!this.ready || !this.windGain) return;
      const now = this.ctx.currentTime;
      const s = clamp(speedRatio, 0, 1.8);
      const targetGain = 0.08 + s * 0.23 + diveBlend * 0.14 + tierIdx * 0.022;
      const targetFreq1 = this.windBaseFreq * 0.8 + s * 510 + diveBlend * 330;
      const targetFreq2 = this.windBaseFreq * 2.2 + s * 1600 + diveBlend * 880;

      this.windGain.gain.setTargetAtTime(clamp(targetGain, 0.06, 0.55), now, 0.08);
      this.windFilter1.frequency.setTargetAtTime(targetFreq1, now, 0.09);
      this.windFilter2.frequency.setTargetAtTime(targetFreq2, now, 0.09);
    }

    playBubblePop(combo, bubbleTier) {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      if (now - this.lastPopTime < 0.028) return;
      this.lastPopTime = now;

      const scaleIdx = Math.min(Math.max(0, combo - 1), this.scaleFreqs.length - 1);
      let baseFreq = this.scaleFreqs[scaleIdx];
      // Keep sphere "bing" in the bright, crisp bell register across all realms
      while (baseFreq < 560) baseFreq *= 2;
      if (bubbleTier === 1) baseFreq *= 0.85;

      // 1. Pure resonant bell fundamental ("-ing" body)
      const fundOsc = this.ctx.createOscillator();
      const fundGain = this.ctx.createGain();
      fundOsc.type = 'sine';
      fundOsc.frequency.setValueAtTime(baseFreq, now);
      fundGain.gain.setValueAtTime(0.0001, now);
      fundGain.gain.linearRampToValueAtTime(bubbleTier === 1 ? 0.25 : 0.22, now + 0.003);
      fundGain.gain.exponentialRampToValueAtTime(0.0001, now + (bubbleTier === 1 ? 0.92 : 0.68));
      fundOsc.connect(fundGain);
      fundGain.connect(this.masterGain);
      fundGain.connect(this.reverbNode);
      fundOsc.start(now);
      fundOsc.stop(now + 0.98);

      // 2. Bright octave shimmer (gives crisp glass/bell brilliance)
      const octOsc = this.ctx.createOscillator();
      const octGain = this.ctx.createGain();
      octOsc.type = 'sine';
      octOsc.frequency.setValueAtTime(baseFreq * 2.0, now);
      octGain.gain.setValueAtTime(0.0001, now);
      octGain.gain.linearRampToValueAtTime(bubbleTier === 1 ? 0.13 : 0.11, now + 0.002);
      octGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      octOsc.connect(octGain);
      octGain.connect(this.masterGain);
      octGain.connect(this.reverbNode);
      octOsc.start(now);
      octOsc.stop(now + 0.34);

      // 3. Crisp bell-strike attack partial ("b-" chime ping)
      const pingOsc = this.ctx.createOscillator();
      const pingGain = this.ctx.createGain();
      pingOsc.type = 'triangle';
      pingOsc.frequency.setValueAtTime(baseFreq * 3.0, now);
      pingGain.gain.setValueAtTime(0.0001, now);
      pingGain.gain.linearRampToValueAtTime(0.068, now + 0.0015);
      pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      pingOsc.connect(pingGain);
      pingGain.connect(this.masterGain);
      pingOsc.start(now);
      pingOsc.stop(now + 0.12);

      // 4. Warm harmonic fifth ring on Medium spheres or high combos
      if (bubbleTier >= 1 || combo >= 5) {
        const fifthOsc = this.ctx.createOscillator();
        const fifthGain = this.ctx.createGain();
        fifthOsc.type = 'sine';
        fifthOsc.frequency.setValueAtTime(baseFreq * 1.5, now + 0.012);
        fifthGain.gain.setValueAtTime(0.0001, now + 0.012);
        fifthGain.gain.linearRampToValueAtTime(bubbleTier >= 1 ? 0.11 : 0.075, now + 0.016);
        fifthGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
        fifthOsc.connect(fifthGain);
        fifthGain.connect(this.masterGain);
        fifthGain.connect(this.reverbNode);
        fifthOsc.start(now + 0.012);
        fifthOsc.stop(now + 0.76);
      }
    }

    // Soft muted soap-bubble "bloop" for non-scoring background spheres (zero bell ring!)
    playAmbientBubblePop() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(245 + Math.random() * 45, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.095);
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playCrystalShatter(combo) {
      if (!this.ready) return;
      const now = this.ctx.currentTime;

      // Bright unmistakable scoring "BING" bell right at the impact of a Target Crystal
      this.lastPopTime = 0;
      this.playBubblePop(combo, 1);

      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(145, now);
      subOsc.frequency.exponentialRampToValueAtTime(42, now + 0.45);
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.36, now + 0.012);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      subOsc.connect(subGain);
      subGain.connect(this.masterGain);
      subOsc.start(now);
      subOsc.stop(now + 0.68);

      const chord = this.scaleFreqs.slice(0, 7);
      const transpose = 1 + Math.min(combo, 12) * 0.02;
      chord.forEach((freq, i) => {
        const t = now + i * 0.024 + Math.random() * 0.014;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * transpose * (i > 4 ? 1.5 : 1.0), t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.088, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.95 + Math.random() * 0.35);
        osc.connect(gain);
        gain.connect(this.masterGain);
        gain.connect(this.reverbNode);
        osc.start(t);
        osc.stop(t + 1.35);
      });

      if (this.noiseBuffer) {
        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2600;
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.001, now);
        nGain.gain.linearRampToValueAtTime(0.22, now + 0.015);
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        noiseSrc.connect(hp);
        hp.connect(nGain);
        nGain.connect(this.reverbNode);
        noiseSrc.start(now, Math.random() * 1.5, 0.4);
      }
    }

    playDeflect() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(195, now + 0.14);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.1, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      osc.connect(g);
      g.connect(this.reverbNode);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    playWingFlap(tierIdx) {
      if (!this.ready || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const pitchScale = 1 - tierIdx * 0.15;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(420 * pitchScale, now);
      bp.frequency.exponentialRampToValueAtTime(185 * pitchScale, now + 0.16);
      bp.frequency.exponentialRampToValueAtTime(320 * pitchScale, now + 0.32);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.24 + tierIdx * 0.05, now + 0.055);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain);
      gain.connect(this.reverbNode);
      src.start(now, Math.random() * 2, 0.42);

      if (tierIdx >= 1) {
        const thump = this.ctx.createOscillator();
        const tg = this.ctx.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime(115 * pitchScale, now);
        thump.frequency.exponentialRampToValueAtTime(48 * pitchScale, now + 0.18);
        tg.gain.setValueAtTime(0.001, now);
        tg.gain.linearRampToValueAtTime(0.08 + tierIdx * 0.035, now + 0.03);
        tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        thump.connect(tg);
        tg.connect(this.masterGain);
        thump.start(now);
        thump.stop(now + 0.26);
      }
    }

    playWindRingBoost() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.2;
        bp.frequency.setValueAtTime(320, now);
        bp.frequency.exponentialRampToValueAtTime(1450, now + 0.42);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.3, now + 0.09);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        g.connect(this.reverbNode);
        src.start(now, Math.random() * 1.8, 0.7);
      }

      const notes = [this.scaleFreqs[0], this.scaleFreqs[2], this.scaleFreqs[4], this.scaleFreqs[5] || this.scaleFreqs[0] * 2];
      notes.forEach((f, i) => {
        this._playZenTone(f, now + i * 0.065, 1.35, 0.085, (i - 1.5) * 0.25);
      });
    }

    playSonicPulse() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.28);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      osc.connect(g);
      g.connect(this.reverbNode);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.36);
    }

    playArchChime() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      const notes = [this.zenNotes[0] * 2, this.zenNotes[2] * 2, this.zenNotes[3] * 2];
      notes.forEach((f, i) => {
        this._playZenTone(f, now + i * 0.075, 1.8, 0.07, (i - 1) * 0.22);
      });
    }

    playTierUpChime(tierIdx) {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      const root = this.padFreqs[0] * (tierIdx === 3 ? 1.5 : tierIdx === 2 ? 1.25 : 1.0);
      const partials = [
        { mult: 0.5, gain: 0.2, dur: 3.8, delay: 0 },
        { mult: 1.0, gain: 0.18, dur: 3.6, delay: 0.03 },
        { mult: 1.5, gain: 0.13, dur: 3.2, delay: 0.1 },
        { mult: 2.0, gain: 0.12, dur: 2.9, delay: 0.18 },
        { mult: 3.0, gain: 0.08, dur: 2.5, delay: 0.28 },
        { mult: 4.0, gain: 0.06, dur: 2.2, delay: 0.38 }
      ];
      partials.forEach((p) => {
        this._playZenTone(root * p.mult, now + p.delay, p.dur, p.gain, 0);
      });
    }

    playLevelComplete() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      const arp = [
        this.padFreqs[0] * 2,
        this.zenNotes[1],
        this.zenNotes[2],
        this.zenNotes[3],
        this.zenNotes[5] || this.zenNotes[0] * 2
      ];
      arp.forEach((f, i) => {
        this._playZenTone(f, now + i * 0.13, 3.2, 0.1, (i - 2) * 0.18);
      });
    }

    playWisdomChime(isDeepest = true) {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      const root = this.padFreqs[0] * 2;
      const ratios = isDeepest ? [1, 1.5, 2, 2.5, 3, 4] : [1, 1.5, 2, 3];
      ratios.forEach((r, i) => {
        this._playZenTone(root * r, now + i * 0.1, 3.8, isDeepest ? 0.11 : 0.085, (i - 2) * 0.15);
      });
    }

    /* Grand multi-movement celestial fanfare when Enlightenment is finally reached! */
    playEnlightenmentFanfare() {
      if (!this.ready) return;
      const now = this.ctx.currentTime + 0.04;

      // 1. Deep golden temple gong & sunlit bass fifth foundation
      this._playBronzeGong(98.0, now, 6.8, 0.18, 0);        // G2 resonant gong
      this._playBronzeGong(146.83, now + 0.06, 5.6, 0.11, 0); // D3 warm fifth

      // 2. Sweeping 2-octave ascending golden harp glissando
      const gliss1 = [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99];
      this._playHarpCascade(gliss1, now + 0.14, 0.095, 0.095, -0.65, 0.65);

      // 3. Triumphant ascending celestial brass/choir chord fanfare (D -> Em7 -> Radiant Gmaj9 climax!)
      this._playChoirPad([293.66, 369.99, 440.0, 587.33], now + 0.95, 1.65, 0.082); // D major lift
      this._playChoirPad([329.63, 392.0, 493.88, 659.25], now + 1.85, 1.55, 0.088); // Em7 rise
      this._playChoirPad([196.0, 293.66, 392.0, 493.88, 587.33, 880.0], now + 2.65, 5.4, 0.105); // Radiant Gmaj9!

      // 4. Celebratory fanfare horn / singing-bowl melody line (D5 -> E5 -> G5 — B5 -> A5 -> G5!)
      const fanfareLead = [
        { f: 587.33, t: 0.98, d: 0.72, v: 0.11 }, // D5
        { f: 659.25, t: 1.48, d: 0.65, v: 0.11 }, // E5
        { f: 783.99, t: 1.92, d: 0.95, v: 0.12 }, // G5
        { f: 987.77, t: 2.68, d: 1.95, v: 0.13 }, // B5 triumphant apex!
        { f: 880.0,  t: 3.55, d: 1.45, v: 0.10 }, // A5
        { f: 783.99, t: 4.18, d: 3.4,  v: 0.12 }  // G5 serene golden home
      ];
      fanfareLead.forEach((n, idx) => {
        this._playZenTone(n.f, now + n.t, n.d + 1.2, n.v, (idx % 2 === 0 ? -0.22 : 0.22));
        this._playBambooFlute(n.f, now + n.t - 0.08, n.d + 0.8, n.v * 0.45, idx % 2 === 0 ? 0.25 : -0.25);
      });

      // 5. Second cascading golden harp flourish at the climax + sparkling temple bells!
      this._playBronzeGong(196.0, now + 2.65, 6.2, 0.16, 0);
      const gliss2 = [392.0, 493.88, 587.33, 783.99, 880.0, 987.77, 1174.66, 1567.98];
      this._playHarpCascade(gliss2, now + 2.72, 0.085, 0.082, 0.6, -0.6);

      // 6. Joyful starlight bell shimmer bursting left & right
      const bells = [783.99, 987.77, 1174.66, 1318.51, 1567.98, 1760.0, 1567.98, 1174.66];
      bells.forEach((f, i) => {
        const pan = (i % 2 === 0 ? -0.58 : 0.58) * (0.65 + (i % 3) * 0.15);
        this._playCrystalCelesta(f, now + 3.05 + i * 0.24, 2.8, 0.068, pan, false);
      });
    }

    /* Playful, unmistakable elastic "BOOP!" when bouncing off a hot air balloon */
    playBalloonBounce() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;

      // Primary hollow rubbery "boooop!" pitch chirp (upward pop then cute bounce settle)
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(215, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.055);
      osc.frequency.exponentialRampToValueAtTime(295, now + 0.165);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.23);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.52, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.18, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      osc.connect(g);
      g.connect(this.masterGain);
      g.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 0.3);

      // Bright bubbly harmonic octave "boop" pop so it cuts cleanly above the wind
      const over = this.ctx.createOscillator();
      over.type = 'triangle';
      over.frequency.setValueAtTime(430, now);
      over.frequency.exponentialRampToValueAtTime(880, now + 0.048);
      over.frequency.exponentialRampToValueAtTime(510, now + 0.15);

      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.linearRampToValueAtTime(0.22, now + 0.008);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

      over.connect(og);
      og.connect(this.masterGain);
      over.start(now);
      over.stop(now + 0.19);

      // Gentle hollow balloon-skin tap right at impact
      const tap = this.ctx.createOscillator();
      tap.type = 'sine';
      tap.frequency.setValueAtTime(165, now);
      tap.frequency.exponentialRampToValueAtTime(92, now + 0.065);

      const tg = this.ctx.createGain();
      tg.gain.setValueAtTime(0.0001, now);
      tg.gain.linearRampToValueAtTime(0.30, now + 0.005);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

      tap.connect(tg);
      tg.connect(this.masterGain);
      tap.start(now);
      tap.stop(now + 0.09);
    }

    /* Warm serene singing-bowl chord when flying respectfully near a realm's Buddha statue */
    playBuddhaBlessing() {
      if (!this.ready) return;
      const now = this.ctx.currentTime;
      const root = this.padFreqs[0] * 2;
      this._playBronzeGong(root, now, 4.6, 0.095, 0);
      this._playZenTone(root * 1.5, now + 0.12, 3.8, 0.075, -0.25);
      this._playZenTone(root * 2.0, now + 0.26, 3.6, 0.065, 0.25);
    }

    /* Earned metamorphosis audio motif shift: gathering gust -> harmonic pivot -> next realm's signature motif at t = 0.95s */
    playAscensionShift(fromAudio, toAudio) {
      if (!this.ready || !toAudio) return;
      const now = this.ctx.currentTime + 0.02;
      const burstT = now + 0.95;

      // 1. Gathering wind-gust swell peaking right at the feather burst (0.0s -> 0.95s -> release)
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.9;
        bp.frequency.setValueAtTime(220, now);
        bp.frequency.exponentialRampToValueAtTime(1420, burstT);
        bp.frequency.exponentialRampToValueAtTime(420, burstT + 1.15);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.18, now + 0.55);
        g.gain.linearRampToValueAtTime(0.38, burstT);
        g.gain.exponentialRampToValueAtTime(0.0001, burstT + 1.25);

        src.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        g.connect(this.reverbNode);
        src.start(now, Math.random() * 1.5, 2.3);
      }

      // 2. Current realm farewell root -> rising bridge intervals into the new realm's key
      const fromRoot = ((fromAudio && fromAudio.padFreqs && fromAudio.padFreqs[0]) || this.padFreqs[0] || 130.81) * 2;
      const toNotes = toAudio.zenNotes || this.zenNotes;
      const toRoot = ((toAudio.padFreqs && toAudio.padFreqs[0]) || 146.83) * 2;

      this._playZenTone(fromRoot, now, 1.5, 0.09, -0.2);
      this._playZenTone(fromRoot * 1.25, now + 0.3, 1.4, 0.08, 0.15);
      this._playZenTone(toRoot * 0.75, now + 0.62, 1.5, 0.085, 0);

      // 3. Soft sub-bass wing-gust thump right at transformation (t = 0.95s)
      const sub = this.ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(132, burstT);
      sub.frequency.exponentialRampToValueAtTime(48, burstT + 0.42);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.0001, burstT);
      sg.gain.linearRampToValueAtTime(0.24, burstT + 0.025);
      sg.gain.exponentialRampToValueAtTime(0.0001, burstT + 0.58);
      sub.connect(sg);
      sg.connect(this.masterGain);
      sub.start(burstT);
      sub.stop(burstT + 0.64);

      // 4. Signature motif bloom in the NEXT realm's unique instrumentation & harmonic world!
      const style = toAudio.musicStyle || 'sanctuary';
      if (style === 'prism') {
        const arp = [toNotes[0], toNotes[2], toNotes[3], toNotes[4], toNotes[6] || toNotes[0] * 2];
        arp.forEach((f, i) => {
          this._playCrystalCelesta(f * (i === arp.length - 1 ? 2 : 1), burstT + i * 0.11, 2.6, 0.072, -0.5 + i * 0.25, i === arp.length - 1);
        });
        this._playNebulaChord([toRoot, toRoot * 1.25, toRoot * 1.414, toRoot * 1.5], burstT, 3.4, 0.048);
      } else if (style === 'ashen') {
        this._playIronBell(toRoot, burstT, 4.6, 0.095, 0);
        this._playBowedString(toNotes[0], burstT + 0.06, 3.2, 0.065, -0.25);
        this._playBowedString(toNotes[2] || toNotes[0] * 1.2, burstT + 0.28, 3.0, 0.058, 0.25);
      } else if (style === 'saturnine') {
        this._playNebulaChord([toRoot, toRoot * 1.125, toRoot * 1.5, toRoot * 1.875], burstT, 3.8, 0.058);
        [0, 2, 4, 6].forEach((nIdx, i) => {
          const f = toNotes[nIdx % toNotes.length] * 2;
          this._playCosmicPulse(f, burstT + i * 0.14, 2.5, 0.065, -0.45 + i * 0.3);
        });
      } else if (style === 'caldera') {
        this._playFrameDrum(burstT, 0.22, 0.92);
        this._playFrameDrum(burstT + 0.34, 0.14, 1.12);
        this._playBronzeGong(toRoot, burstT + 0.02, 4.6, 0.11, 0);
        [0, 1, 3, 5].forEach((nIdx, i) => {
          this._playKotoPluck(toNotes[nIdx % toNotes.length] * 2, burstT + 0.12 + i * 0.13, 2.4, 0.072, -0.4 + i * 0.26);
        });
      } else if (style === 'undersea') {
        this._playWhaleSong(burstT, 0);
        this._playNebulaChord([toRoot, toRoot * 1.5, toRoot * 2.0, toRoot * 2.25], burstT, 4.4, 0.06);
        [0, 2, 4, 6].forEach((nIdx, i) => {
          this._playCrystalCelesta(toNotes[nIdx % toNotes.length] * 2, burstT + 0.1 + i * 0.16, 2.8, 0.062, -0.45 + i * 0.3, true);
        });
      } else if (style === 'astral') {
        const r = toAudio.padFreqs[0];
        this._playChoirPad([r, r * 1.25, r * 1.5, r * 2.25], burstT, 4.0, 0.078);
        const harp = [toNotes[0], toNotes[2], toNotes[3], toNotes[5], toNotes[6], toNotes[8] || toNotes[0] * 4];
        this._playHarpCascade(harp, burstT + 0.04, 0.1, 0.075, -0.58, 0.58);
      } else {
        const arp = [toNotes[0], toNotes[1], toNotes[2], toNotes[4], toNotes[5] || toNotes[0] * 2];
        this._playHarpCascade(arp, burstT, 0.12, 0.078, -0.45, 0.45);
        this._playBambooFlute((toNotes[4] || toRoot * 1.5) * 2, burstT + 0.18, 2.8, 0.062, 0.2);
      }
    }

    /* Haunting distant underwater humpback whale song gliding smoothly through deep reverb */
    _playWhaleSong(startTime, panPos = 0) {
      if (!this.ready) return;
      const baseF = 118 + Math.random() * 44;
      const dur = 3.8 + Math.random() * 1.4;

      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(baseF * 0.85, startTime);
      osc1.frequency.exponentialRampToValueAtTime(baseF * 1.72, startTime + dur * 0.38);
      osc1.frequency.exponentialRampToValueAtTime(baseF * 1.18, startTime + dur * 0.76);
      osc1.frequency.exponentialRampToValueAtTime(baseF * 0.72, startTime + dur);

      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(baseF * 1.70, startTime);
      osc2.frequency.exponentialRampToValueAtTime(baseF * 3.44, startTime + dur * 0.38);
      osc2.frequency.exponentialRampToValueAtTime(baseF * 2.36, startTime + dur * 0.76);
      osc2.frequency.exponentialRampToValueAtTime(baseF * 1.44, startTime + dur);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, startTime);
      lp.frequency.linearRampToValueAtTime(780, startTime + dur * 0.4);
      lp.frequency.linearRampToValueAtTime(280, startTime + dur);

      const g1 = this.ctx.createGain();
      g1.gain.value = 0.068;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.024;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(1.0, startTime + dur * 0.25);
      env.gain.setValueAtTime(0.9, startTime + dur * 0.62);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

      osc1.connect(g1);
      osc2.connect(g2);
      g1.connect(lp);
      g2.connect(lp);
      lp.connect(env);
      this._route(env, panPos, true);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + dur + 0.08);
      osc2.stop(startTime + dur + 0.08);
    }

    /* Swirling bubbly vortex rush when riding or brushing an underwater whirlpool! */
    playWhirlpoolSwirl() {
      if (!this.ready || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      if (this._lastWhirlTime && now - this._lastWhirlTime < 0.38) return;
      this._lastWhirlTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 3.2;
      bp.frequency.setValueAtTime(260, now);
      bp.frequency.exponentialRampToValueAtTime(920, now + 0.22);
      bp.frequency.exponentialRampToValueAtTime(340, now + 0.44);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.09);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      g.connect(this.reverbNode);
      src.start(now);
      src.stop(now + 0.48);

      // Sparkling rising bubble blips
      for (let i = 0; i < 3; i++) {
        const t = now + i * 0.09;
        const bOsc = this.ctx.createOscillator();
        bOsc.type = 'sine';
        const f0 = 360 + i * 160 + Math.random() * 90;
        bOsc.frequency.setValueAtTime(f0, t);
        bOsc.frequency.exponentialRampToValueAtTime(f0 * 1.85, t + 0.08);
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(0.075, t + 0.014);
        bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
        bOsc.connect(bg);
        bg.connect(this.masterGain);
        bOsc.start(t);
        bOsc.stop(t + 0.1);
      }
    }

    playDistantThunder(isClose = false) {
      if (!this.ready || !this.noiseBuffer || this.paused) return;
      const now = this.ctx.currentTime;

      // 1. Sharp electric lightning crack / snap right on strike (crisper when close)
      const crackSrc = this.ctx.createBufferSource();
      crackSrc.buffer = this.noiseBuffer;
      const crackBp = this.ctx.createBiquadFilter();
      crackBp.type = 'bandpass';
      crackBp.Q.value = 0.85;
      crackBp.frequency.setValueAtTime(isClose ? 2400 : 1250, now);
      crackBp.frequency.exponentialRampToValueAtTime(220, now + (isClose ? 0.34 : 0.24));
      const crackGain = this.ctx.createGain();
      crackGain.gain.setValueAtTime(0.0001, now);
      crackGain.gain.linearRampToValueAtTime(isClose ? 0.52 : 0.22, now + 0.012);
      crackGain.gain.exponentialRampToValueAtTime(0.0001, now + (isClose ? 0.42 : 0.28));
      crackSrc.connect(crackBp);
      crackBp.connect(crackGain);
      crackGain.connect(this.reverbNode);
      crackGain.connect(this.masterGain);
      crackSrc.start(now, Math.random() * 1.5, 0.5);

      // 2. Deep cinematic storm thunderclap boom + pressure sub-thump
      const boomDelay = isClose ? 0.08 : 0.28;
      const boomT = now + boomDelay;
      const subOsc = this.ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(isClose ? 78 : 62, boomT);
      subOsc.frequency.exponentialRampToValueAtTime(28, boomT + 0.95);
      const subG = this.ctx.createGain();
      subG.gain.setValueAtTime(0.0001, boomT);
      subG.gain.linearRampToValueAtTime(isClose ? 0.34 : 0.18, boomT + 0.06);
      subG.gain.exponentialRampToValueAtTime(0.0001, boomT + 1.25);
      subOsc.connect(subG);
      subG.connect(this.masterGain);
      subOsc.start(boomT);
      subOsc.stop(boomT + 1.3);

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.2;
      lp.frequency.setValueAtTime(isClose ? 440 : 250, boomT);
      lp.frequency.exponentialRampToValueAtTime(72, boomT + 1.8);
      lp.frequency.exponentialRampToValueAtTime(42, boomT + 3.4);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, boomT);
      g.gain.linearRampToValueAtTime(isClose ? 0.68 : 0.44, boomT + 0.12);
      g.gain.linearRampToValueAtTime(isClose ? 0.36 : 0.24, boomT + 0.72);
      // Secondary canyon-rolling thunder swell!
      g.gain.linearRampToValueAtTime(isClose ? 0.46 : 0.28, boomT + 1.18);
      g.gain.exponentialRampToValueAtTime(0.0001, boomT + 3.5);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.reverbNode);
      g.connect(this.masterGain);
      src.start(boomT, Math.random() * 0.4, 3.6);
    }

    playCoinPickup(streak = 0) {
      if (!this.ready || this.paused) return;
      const now = this.ctx.currentTime;
      const shift = Math.min(streak, 10) * 0.035;
      const f1 = 1046.5 * (1 + shift);
      const f2 = 1567.98 * (1 + shift);
      [
        { freq: f1, t: now, dur: 0.14, v: 0.11 },
        { freq: f2, t: now + 0.055, dur: 0.24, v: 0.12 }
      ].forEach((n) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, n.t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, n.t);
        g.gain.linearRampToValueAtTime(n.v, n.t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, n.t + n.dur);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(n.t);
        osc.stop(n.t + n.dur + 0.02);
      });
    }

    playBoostStart() {
      if (!this.ready || !this.noiseBuffer || this.paused) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(320, now);
      bp.frequency.exponentialRampToValueAtTime(1450, now + 0.24);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.72);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now, Math.random() * 0.8, 0.85);

      // Rising bright harmonic turbine gleam
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(293.66, now);
      osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.34);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.0001, now);
      og.gain.linearRampToValueAtTime(0.085, now + 0.05);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(og);
      og.connect(this.reverbNode);
      og.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.48);
    }

    playShopPurchase() {
      if (!this.ready || this.paused) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._playZenTone(f, now + i * 0.065, 0.9, 0.10, (i - 1.5) * 0.2);
      });
    }

    playShopEquip() {
      if (!this.ready || this.paused) return;
      const now = this.ctx.currentTime;
      this._playZenTone(659.25, now, 0.45, 0.075, -0.15);
      this._playZenTone(987.77, now + 0.05, 0.55, 0.08, 0.15);
    }

    playBirdChirp(pitchOffset = 0) {
      if (!this.ready || this.paused) return;
      const now = this.ctx.currentTime;
      const base = 920 + pitchOffset * 140;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.42, now + 0.075);
      osc.frequency.exponentialRampToValueAtTime(base * 1.12, now + 0.15);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(g);
      g.connect(this.reverbNode);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    playRaceCountdown(step) {
      if (!this.ready || this.paused) return;
      const now = this.ctx.currentTime;
      const isGo = step <= 0;
      const freq = isGo ? 880 : 440;
      const dur = isGo ? 0.48 : 0.22;
      const osc = this.ctx.createOscillator();
      osc.type = isGo ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (isGo) osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(isGo ? 0.18 : 0.12, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    playRaceGate(gateIdx = 0) {
      if (!this.ready || this.paused) return;
      const now = this.ctx.currentTime;
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];
      const f = scale[gateIdx % scale.length];
      this._playZenTone(f, now, 0.9, 0.11, 0);
      this._playZenTone(f * 1.5, now + 0.05, 0.75, 0.075, 0.22);
    }

    playRaceVictory() {
      if (!this.ready || this.paused) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this._playZenTone(f, now + i * 0.085, 1.8, 0.11, (i - 2) * 0.18);
      });
    }

    playCutsceneBeat() {
      if (!this.ready || this.paused) return;
      const now = this.ctx.currentTime;
      const notes = this.zenNotes || [261.63, 329.63, 392.0, 523.25];
      this._playHarpCascade([notes[0], notes[2] || notes[0] * 1.25, notes[4] || notes[0] * 1.5], now, 0.09, 0.065, -0.35, 0.35);
    }
  }

  G.SoundEngine = SoundEngine;
})(window.GaleGame = window.GaleGame || {});
