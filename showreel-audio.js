/* ==========================================================================
   SHOWREEL 2026 — MULTI-TRACK PROCEDURAL MUSIC ENGINE (DEFAULT: HEAVY METAL)
   - 4 full procedural arrangements:
     1) "heavy-metal"   (138 BPM high-gain distorted power chords, palm-mute chugs & double-kick drums)
     2) "swiss-pulse"   (120 BPM crisp editorial electronic groove)
     3) "cinema-future" (108 BPM lush melodic future-academic beat)
     4) "minimal-focus" (96 BPM deep ambient Rhodes & sub pulse)
   - Exposes beat callbacks + live AnalyserNode spectrum for visual sync
   ========================================================================== */

(function (global) {
  'use strict';

  function makeDistortionCurve(amount = 90) {
    const k = typeof amount === 'number' ? amount : 90;
    const nSamples = 44100;
    const curve = new Float32Array(nSamples);
    const deg = Math.PI / 180;
    for (let i = 0; i < nSamples; ++i) {
      const x = (i * 2) / nSamples - 1;
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  class ShowreelAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.analyser = null;
      this.freqData = null;
      this.noiseBuffer = null;
      this.distortionCurve = makeDistortionCurve(95);

      this.isPlaying = false;
      this.trackId = 'custom-song';
      this.polarity = 'dark';
      this.step = 0;
      this.timer = null;
      this.onBeatListeners = [];
      this.onStateListeners = [];
      this.customAudioEl = null;
      this.customSourceNode = null;
      this.customObjectUrl = null;
      this.customSongName = '';
      this.customBeatTimer = null;
      this.lastBassPeak = 0;

      // Drop-D / E-Minor heavy metal riff frequencies (Hz)
      // D2 = 73.42, F2 = 87.31, G2 = 98.00, Ab2 = 103.83, A2 = 110.00, Bb2 = 116.54, C3 = 130.81
      this.metalRiffDark = [
        // Bar 1: Driving Drop-D palm-mute chug + F5/G5 power chord accents
        { root: 73.42, mute: false, dur: 0.22 }, // 0: D5!
        null,
        { root: 73.42, mute: true, dur: 0.09 },  // 2: chug
        { root: 73.42, mute: true, dur: 0.09 },  // 3: chug
        { root: 87.31, mute: false, dur: 0.22 }, // 4: F5!
        null,
        { root: 73.42, mute: true, dur: 0.09 },  // 6: chug
        { root: 73.42, mute: true, dur: 0.09 },  // 7: chug
        { root: 98.0, mute: false, dur: 0.22 },  // 8: G5!
        null,
        { root: 73.42, mute: true, dur: 0.09 },  // 10: chug
        { root: 73.42, mute: true, dur: 0.09 },  // 11: chug
        { root: 103.83, mute: false, dur: 0.2 }, // 12: Ab5!
        null,
        { root: 98.0, mute: false, dur: 0.18 },  // 14: G5
        { root: 87.31, mute: false, dur: 0.16 }  // 15: F5
      ];

      this.metalRiffLight = [
        // Melodic Power Metal lift (A2 / C3 / D3 / G2)
        { root: 110.0, mute: false, dur: 0.24 }, // 0: A5!
        null,
        { root: 110.0, mute: true, dur: 0.09 },  // 2: chug
        { root: 110.0, mute: true, dur: 0.09 },  // 3: chug
        { root: 130.81, mute: false, dur: 0.24 },// 4: C5!
        null,
        { root: 110.0, mute: true, dur: 0.09 },  // 6: chug
        { root: 110.0, mute: true, dur: 0.09 },  // 7: chug
        { root: 146.83, mute: false, dur: 0.24 },// 8: D5!
        null,
        { root: 130.81, mute: true, dur: 0.09 }, // 10: chug
        { root: 130.81, mute: true, dur: 0.09 }, // 11: chug
        { root: 98.0, mute: false, dur: 0.26 },  // 12: G5!
        null,
        { root: 110.0, mute: false, dur: 0.18 }, // 14: A5
        null
      ];

      this.tracks = {
        'heavy-metal': {
          label: 'Heavy Metal',
          bpm: 138
        },
        'swiss-pulse': {
          label: 'Swiss Pulse',
          bpm: 120,
          darkChords: [
            [146.83, 220.0, 261.63, 329.63],
            [130.81, 196.0, 246.94, 293.66],
            [116.54, 174.61, 220.0, 261.63],
            [110.0, 164.81, 220.0, 261.63]
          ],
          lightChords: [
            [174.61, 261.63, 329.63, 392.0],
            [196.0, 293.66, 369.99, 440.0],
            [164.81, 246.94, 293.66, 392.0],
            [146.83, 220.0, 261.63, 349.23]
          ],
          arpOrder: [0, 2, 1, 3, 2, 3, 1, 2]
        },
        'cinema-future': {
          label: 'Cinema Future',
          bpm: 108,
          darkChords: [
            [130.81, 196.0, 233.08, 293.66],
            [103.83, 155.56, 196.0, 246.94],
            [116.54, 174.61, 220.0, 261.63],
            [98.0, 146.83, 196.0, 233.08]
          ],
          lightChords: [
            [155.56, 233.08, 293.66, 349.23],
            [174.61, 261.63, 311.13, 392.0],
            [130.81, 196.0, 246.94, 311.13],
            [116.54, 174.61, 233.08, 293.66]
          ],
          arpOrder: [0, 1, 2, 3, 2, 1, 3, 0]
        },
        'minimal-focus': {
          label: 'Minimal Focus',
          bpm: 96,
          darkChords: [
            [110.0, 164.81, 220.0, 261.63],
            [98.0, 146.83, 196.0, 246.94],
            [87.31, 130.81, 174.61, 220.0],
            [82.41, 123.47, 164.81, 196.0]
          ],
          lightChords: [
            [146.83, 220.0, 261.63, 329.63],
            [164.81, 246.94, 293.66, 392.0],
            [174.61, 261.63, 329.63, 392.0],
            [196.0, 293.66, 349.23, 440.0]
          ],
          arpOrder: [0, 2, 3, 1, 0, 3, 2, 1]
        }
      };
    }

    onBeat(fn) {
      if (typeof fn === 'function') this.onBeatListeners.push(fn);
    }

    onStateChange(fn) {
      if (typeof fn === 'function') this.onStateListeners.push(fn);
    }

    emitState(playing) {
      for (const fn of this.onStateListeners) fn(playing);
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.ratio.value = 5;

        this.master = this.ctx.createGain();
        this.master.gain.value = 0.72;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 64;
        this.analyser.smoothingTimeConstant = 0.74;
        this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

        this.analyser.connect(this.compressor);
        this.compressor.connect(this.master);
        this.master.connect(this.ctx.destination);

        const len = Math.floor(this.ctx.sampleRate * 0.4);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    setPolarity(polarity) {
      this.polarity = polarity === 'light' ? 'light' : 'dark';
    }

    attachCustomElement(audioEl) {
      this.customAudioEl = audioEl;
    }

    loadCustomFile(file) {
      if (!file || !this.customAudioEl) return false;
      this.ensureContext();
      if (this.customObjectUrl) {
        URL.revokeObjectURL(this.customObjectUrl);
      }
      this.customObjectUrl = URL.createObjectURL(file);
      this.customSongName = file.name.replace(/\.[^.]+$/, '');
      this.customAudioEl.src = this.customObjectUrl;
      this.connectCustomMediaSource();
      this.setTrack('custom-song');
      return this.customSongName;
    }

    async tryLoadLocalFile(url = 'its-my-life.mp3') {
      if (!this.customAudioEl) return false;
      try {
        const res = await fetch(url, { method: 'HEAD' });
        if (!res.ok) return false;
        const ct = res.headers.get('content-type') || '';
        if (!ct.startsWith('audio/') && !ct.includes('octet-stream')) return false;
        this.customSongName = "It's My Life";
        this.customAudioEl.src = url;
        return true;
      } catch (_e) {
        return false;
      }
    }

    connectCustomMediaSource() {
      if (!this.ctx || !this.customAudioEl || this.customSourceNode) return;
      // Avoid CORS/taint silencing when opened directly via file:// unless loaded via blob URL
      if (window.location.protocol === 'file:' && !this.customObjectUrl) return;
      try {
        this.customSourceNode = this.ctx.createMediaElementSource(this.customAudioEl);
        this.customSourceNode.connect(this.analyser);
      } catch (_e) {}
    }

    setTrack(trackId) {
      if (trackId !== 'custom-song' && !this.tracks[trackId]) return;
      this.trackId = trackId;
      if (this.isPlaying) {
        this.stop();
        this.start();
      }
    }

    start() {
      if (!this.ensureContext()) return false;
      if (this.isPlaying) return true;
      this.isPlaying = true;

      if (this.trackId === 'custom-song' && this.customAudioEl && this.customAudioEl.getAttribute('src')) {
        this.connectCustomMediaSource();
        this.customAudioEl.volume = 0.85;
        const p = this.customAudioEl.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            this.stop();
            this.emitState(false);
          });
        }
        let fallbackBeatTick = 0;
        this.customBeatTimer = setInterval(() => {
          if (this.customSourceNode && this.analyser && this.freqData) {
            this.analyser.getByteFrequencyData(this.freqData);
            const bass = (this.freqData[0] + this.freqData[1] + this.freqData[2]) / 3;
            if (bass > 175 && bass - this.lastBassPeak > 18) {
              for (const fn of this.onBeatListeners) fn(0, 0);
            }
            this.lastBassPeak = bass * 0.85;
          } else {
            // Smooth ~128 BPM pulse fallback for file:// playback
            fallbackBeatTick++;
            if (fallbackBeatTick % 5 === 0) {
              for (const fn of this.onBeatListeners) fn(0, 0);
            }
          }
        }, 92);
        return true;
      }

      this.step = 0;
      const track = this.tracks[this.trackId] || this.tracks['heavy-metal'];
      const stepMs = (60 / track.bpm / 4) * 1000;
      this.tickStep();
      this.timer = setInterval(() => this.tickStep(), stepMs);
      return true;
    }

    stop() {
      this.isPlaying = false;
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      if (this.customBeatTimer) {
        clearInterval(this.customBeatTimer);
        this.customBeatTimer = null;
      }
      if (this.customAudioEl && !this.customAudioEl.paused) {
        this.customAudioEl.pause();
      }
    }

    toggle() {
      if (this.isPlaying) {
        this.stop();
        return false;
      }
      return this.start();
    }

    tickStep() {
      if (!this.ctx || !this.isPlaying) return;
      const now = this.ctx.currentTime;
      const stepInBar = this.step % 16;
      const barIndex = Math.floor(this.step / 16) % 4;

      if (this.trackId === 'heavy-metal') {
        this.tickMetalStep(now, stepInBar, barIndex);
      } else {
        this.tickElectronicStep(now, stepInBar, barIndex);
      }

      if (stepInBar % 4 === 0) {
        for (const fn of this.onBeatListeners) {
          fn(stepInBar, barIndex);
        }
      }

      this.step++;
    }

    /* ----------------------------------------------------------------------
       HEAVY METAL / DJENT RIFF ENGINE (138 BPM)
       ---------------------------------------------------------------------- */
    tickMetalStep(now, stepInBar, barIndex) {
      const riff = this.polarity === 'light' ? this.metalRiffLight : this.metalRiffDark;
      const hit = riff[stepInBar];

      // 1. Heavy Distorted Power-Chord Guitar + Picked Metal Bass
      if (hit) {
        this.triggerMetalGuitar(now, hit.root, hit.dur, hit.mute);
        this.triggerMetalBass(now, hit.root, hit.dur);
      }

      // 2. Double-Kick Bass Drum (fast syncopated bursts on bar 2 & 4)
      const doubleKickSteps = barIndex % 2 === 1
        ? [0, 2, 3, 6, 8, 10, 11, 14, 15]
        : [0, 2, 3, 6, 8, 10, 14];
      if (doubleKickSteps.includes(stepInBar)) {
        this.triggerMetalKick(now, stepInBar === 0 ? 0.5 : 0.4);
      }

      // 3. Heavy Cracking Metal Snare on 4 & 12
      if (stepInBar === 4 || stepInBar === 12) {
        this.triggerMetalSnare(now);
      }

      // 4. Crash Cymbal on Bar 0 Downbeat, Driving China/Hat on 8th notes
      if (stepInBar === 0 && barIndex % 2 === 0) {
        this.triggerCrashCymbal(now);
      } else if (stepInBar % 2 === 0) {
        this.triggerHat(now, stepInBar % 4 === 0 ? 0.085 : 0.05, 0.065);
      }

      // 5. High-Octave Shred Lead Accent on Bar 3
      if (barIndex === 3 && stepInBar % 2 === 0) {
        const shredScale = this.polarity === 'light'
          ? [440, 523.25, 587.33, 659.25, 587.33, 523.25, 783.99, 659.25]
          : [293.66, 349.23, 392.0, 415.3, 392.0, 349.23, 587.33, 440.0];
        const leadHz = shredScale[(stepInBar / 2) % shredScale.length];
        this.triggerLeadGuitar(now, leadHz, 0.14);
      }
    }

    triggerMetalGuitar(now, rootFreq, dur, palmMute) {
      // Power chord = Root + Fifth (1.498x) + Octave (2x)
      const ratios = palmMute ? [1, 1.498] : [1, 1.498, 2.0];
      const shaper = this.ctx.createWaveShaper();
      shaper.curve = this.distortionCurve;
      shaper.oversample = '2x';

      // Guitar Cabinet Tone Stack
      const cabLow = this.ctx.createBiquadFilter();
      cabLow.type = 'lowpass';
      cabLow.frequency.setValueAtTime(palmMute ? 1150 : 3100, now);
      cabLow.Q.value = palmMute ? 3.2 : 1.1;

      const cabHigh = this.ctx.createBiquadFilter();
      cabHigh.type = 'highpass';
      cabHigh.frequency.setValueAtTime(95, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(palmMute ? 0.22 : 0.2, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      shaper.connect(cabHigh);
      cabHigh.connect(cabLow);
      cabLow.connect(g);
      g.connect(this.analyser);

      ratios.forEach((ratio, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(rootFreq * ratio, now);
        osc.detune.setValueAtTime(idx === 0 ? -5 : 5, now);
        osc.connect(shaper);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      });
    }

    triggerLeadGuitar(now, freq, dur) {
      const osc = this.ctx.createOscillator();
      const shaper = this.ctx.createWaveShaper();
      const cab = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      shaper.curve = this.distortionCurve;

      cab.type = 'bandpass';
      cab.frequency.setValueAtTime(1650, now);
      cab.Q.value = 1.4;

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(shaper);
      shaper.connect(cab);
      cab.connect(g);
      g.connect(this.analyser);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    triggerMetalBass(now, rootFreq, dur) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(rootFreq * 0.5, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360, now);

      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.11, dur));

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.analyser);
      osc.start(now);
      osc.stop(now + Math.max(0.12, dur) + 0.02);
    }

    triggerMetalKick(now, amp) {
      // Sub thump + sharp metal beater click
      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(155, now);
      sub.frequency.exponentialRampToValueAtTime(44, now + 0.09);
      subG.gain.setValueAtTime(amp, now);
      subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
      sub.connect(subG);
      subG.connect(this.analyser);
      sub.start(now);
      sub.stop(now + 0.21);

      const click = this.ctx.createOscillator();
      const clickG = this.ctx.createGain();
      click.type = 'triangle';
      click.frequency.setValueAtTime(2400, now);
      click.frequency.exponentialRampToValueAtTime(600, now + 0.018);
      clickG.gain.setValueAtTime(0.16, now);
      clickG.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
      click.connect(clickG);
      clickG.connect(this.analyser);
      click.start(now);
      click.stop(now + 0.025);
    }

    triggerMetalSnare(now) {
      // Snare body
      const body = this.ctx.createOscillator();
      const bodyG = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(205, now);
      body.frequency.exponentialRampToValueAtTime(112, now + 0.09);
      bodyG.gain.setValueAtTime(0.28, now);
      bodyG.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      body.connect(bodyG);
      bodyG.connect(this.analyser);
      body.start(now);
      body.stop(now + 0.14);

      // Snare wires
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.Q.value = 0.9;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.analyser);
      src.start(now);
      src.stop(now + 0.18);
    }

    triggerCrashCymbal(now) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(5200, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.analyser);
      src.start(now);
      src.stop(now + 0.4);
    }

    /* ----------------------------------------------------------------------
       ELECTRONIC / AMBIENT TRACKS (OPTIONAL SWITCHER)
       ---------------------------------------------------------------------- */
    tickElectronicStep(now, stepInBar, barIndex) {
      const track = this.tracks[this.trackId];
      const chordSet = this.polarity === 'light' ? track.lightChords : track.darkChords;
      const chord = chordSet[barIndex];

      const isKick = stepInBar % 4 === 0 || (this.trackId === 'cinema-future' && stepInBar === 10);
      if (isKick) {
        this.triggerKick(now, stepInBar === 0 ? 0.42 : 0.34);
      }

      if (stepInBar === 4 || stepInBar === 12) {
        this.triggerSnareClap(now);
      }

      if (stepInBar % 2 === 0 || this.trackId === 'swiss-pulse') {
        const open = stepInBar % 4 === 2;
        this.triggerHat(now, open ? 0.08 : 0.032, open ? 0.09 : 0.03);
      }

      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 14) {
        const rootHz = chord[0] * 0.5;
        this.triggerBass(now, stepInBar === 14 ? rootHz * 1.125 : rootHz, 0.28);
      }

      if (stepInBar === 0) {
        this.triggerPad(now, chord, (60 / track.bpm) * 3.8);
      }

      if (stepInBar % 2 === 0 && (this.trackId !== 'minimal-focus' || stepInBar % 4 === 0)) {
        const noteIdx = track.arpOrder[(stepInBar / 2) % track.arpOrder.length];
        const freq = chord[noteIdx] * (stepInBar >= 8 ? 2 : 1);
        this.triggerPluck(now, freq);
      }
    }

    triggerKick(now, amp) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(132, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(g);
      g.connect(this.analyser);
      osc.start(now);
      osc.stop(now + 0.28);
    }

    triggerSnareClap(now) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1850, now);
      filter.Q.value = 1.1;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.analyser);
      src.start(now);
      src.stop(now + 0.15);
    }

    triggerHat(now, amp, dur) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(7200, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.analyser);
      src.start(now);
      src.stop(now + dur + 0.02);
    }

    triggerBass(now, freq, dur) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);

      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.analyser);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    triggerPad(now, chord, dur) {
      chord.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();

        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime((idx - 1.5) * 7, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(this.polarity === 'light' ? 1200 : 780, now);

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.055, now + 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(filter);
        filter.connect(g);
        g.connect(this.analyser);
        osc.start(now);
        osc.stop(now + dur + 0.05);
      });
    }

    triggerPluck(now, freq) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2600, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.22);

      g.gain.setValueAtTime(0.085, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.analyser);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    playTransition(polarity) {
      if (!this.ensureContext()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = this.trackId === 'heavy-metal' ? 'sawtooth' : 'sine';
      if (polarity === 'light') {
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.1);
      } else {
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.12);
      }
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc.connect(g);
      g.connect(this.analyser);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    getSpectrumData() {
      if (this.isPlaying && this.trackId === 'custom-song' && !this.customSourceNode) {
        const t = performance.now() / 1000;
        const arr = new Uint8Array(32);
        for (let i = 0; i < 32; i++) {
          arr[i] = Math.min(255, Math.max(24, Math.floor(110 + Math.sin(t * 8.5 + i * 0.6) * 75 + Math.cos(t * 4.2 - i * 0.3) * 40)));
        }
        return arr;
      }
      if (!this.analyser || !this.freqData) return new Uint8Array(32);
      this.analyser.getByteFrequencyData(this.freqData);
      return this.freqData;
    }

    getEnergy() {
      if (!this.isPlaying) return 0.08;
      if (this.trackId === 'custom-song' && !this.customSourceNode) {
        const t = performance.now() / 1000;
        return 0.35 + Math.abs(Math.sin(t * 4.25)) * 0.45;
      }
      if (!this.analyser || !this.freqData) return 0.08;
      this.analyser.getByteFrequencyData(this.freqData);
      let sum = 0;
      for (let i = 0; i < this.freqData.length; i++) sum += this.freqData[i];
      return Math.min(1, sum / (this.freqData.length * 145));
    }
  }

  global.ShowreelAudio = ShowreelAudio;
})(window);
