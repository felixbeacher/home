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
      this.droneOscs = [];
      this.noiseBuffer = null;

      this.muted = false;
      this.paused = false;
      this.ready = false;
      this.lastPopTime = 0;

      // Zen soundtrack scheduler & flight-responsive musical state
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
      this.scaleFreqs = audioCfg.scaleFreqs;
      this.padFreqs = audioCfg.padFreqs;
      this.zenNotes = audioCfg.zenNotes || this.zenNotes;
      this.windBaseFreq = audioCfg.windBaseFreq || 320;

      if (this.ready && this.droneOscs.length > 0) {
        const now = this.ctx.currentTime;
        this.droneOscs.forEach((osc, i) => {
          const f = this.padFreqs[i % this.padFreqs.length];
          osc.frequency.setTargetAtTime(f, now, 1.1);
        });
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

    /* Simple, warm, slow-breathing Zen open-fifth foundation drone */
    setupZenDrone() {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.036;

      // Ultra-slow meditative breath LFO (~12.5 second cycle)
      const breathLfo = this.ctx.createOscillator();
      breathLfo.type = 'sine';
      breathLfo.frequency.value = 0.08;
      const breathDepth = this.ctx.createGain();
      breathDepth.gain.value = 0.014;
      breathLfo.connect(breathDepth);
      breathDepth.connect(this.droneGain.gain);
      breathLfo.start();

      this.droneOscs = [];
      const basePair = [this.padFreqs[0] || 130.81, this.padFreqs[1] || 196.0];
      basePair.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.detune.value = idx === 0 ? -2 : 2;
        const g = this.ctx.createGain();
        g.gain.value = idx === 0 ? 0.55 : 0.34;
        osc.connect(g);
        g.connect(lp);
        osc.start();
        this.droneOscs.push(osc);
      });

      lp.connect(this.droneGain);
      this.droneGain.connect(this.reverbNode);
      this.droneGain.connect(this.masterGain);
    }

    /* Generative Zen pentatonic bell/koto soundtrack — sparse, calm, luminous */
    _startZenLoop() {
      if (this.zenTimerId) clearTimeout(this.zenTimerId);

      const tick = () => {
        if (this.ready && !this.paused && !this.muted && this.ctx && this.ctx.state === 'running') {
          this._playZenPhrase();
        }
        // Unhurried organic spacing gently quickening slightly during active combos
        const pauseExtra = this.zenPhraseCount % 4 === 0 ? 1600 : 0;
        const comboTighten = 1 - this.comboEnergy * 0.25;
        const delayMs = (2600 + Math.random() * 2300 + pauseExtra) * comboTighten;
        this.zenTimerId = setTimeout(tick, delayMs);
      };

      this.zenTimerId = setTimeout(tick, 1100);
    }

    _playZenTone(freq, startTime, duration, volume, panPos = 0) {
      const now = startTime;
      // Soft pure singing-bowl / muted-koto fundamental + delicate octave overtone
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

      if (typeof this.ctx.createStereoPanner === 'function') {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = clamp(panPos, -0.5, 0.5);
        lp.connect(panner);
        panner.connect(this.reverbNode);
        panner.connect(this.masterGain);
      } else {
        lp.connect(this.reverbNode);
        lp.connect(this.masterGain);
      }

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration + 0.12);
      osc2.stop(now + duration * 0.65 + 0.12);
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

      // Smooth melodic stepwise walk across the pentatonic scale
      const stepChoices = [-2, -1, -1, 1, 1, 2];
      const step = stepChoices[Math.floor(Math.random() * stepChoices.length)];
      let idx = clamp(this.zenLastIdx + step, 0, notes.length - 1);
      if (Math.random() < 0.22) idx = Math.floor(Math.random() * notes.length);
      this.zenLastIdx = idx;

      // Altitude-responsive octave coloring: airy upper chime high up, warm singing-bowl low near the sea!
      let octaveMult = 1.0;
      if (this.altitudeNorm > 0.68 && Math.random() < 0.6) octaveMult = 2.0;
      else if (this.altitudeNorm < 0.26 && Math.random() < 0.55) octaveMult = 0.5;

      const pan = (Math.random() - 0.5) * 0.72;
      const primaryFreq = notes[idx] * octaveMult;
      const vol = octaveMult > 1.5 ? 0.052 : 0.074;
      this._playZenTone(primaryFreq, now, 4.4, vol, pan);

      // Gentle answering second note
      if (Math.random() < 0.56 + this.comboEnergy * 0.2) {
        const idx2 = clamp(idx + (Math.random() < 0.55 ? 1 : -1), 0, notes.length - 1);
        const gap = 0.64 + Math.random() * 0.5;
        this._playZenTone(notes[idx2] * octaveMult, now + gap, 4.2, vol * 0.78, -pan * 0.6);
      }

      // Every 3rd phrase (or low sea skim), bloom a resonant singing-bowl root underneath
      if (this.zenPhraseCount % 3 === 0 || this.altitudeNorm < 0.2) {
        const bowlFreq = this.padFreqs[0] * (this.altitudeNorm < 0.25 ? 1 : 2);
        this._playZenTone(bowlFreq, now + 0.12, 5.8, 0.055, 0);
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

    playDistantThunder() {
      if (!this.ready || !this.noiseBuffer || this.paused) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(160, now);
      lp.frequency.exponentialRampToValueAtTime(52, now + 2.2);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.26, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.reverbNode);
      g.connect(this.masterGain);
      src.start(now, Math.random(), 2.7);
    }
  }

  G.SoundEngine = SoundEngine;
})(window.GaleGame = window.GaleGame || {});
