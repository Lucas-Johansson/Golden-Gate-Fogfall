/* =========================================================================
   GOLDEN GATE: FOGFALL — procedural audio
   No samples. Ocean, rain, music, and every sound effect are synthesized.
   ========================================================================= */
(function () {
  'use strict';
  const GG = window.GG;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class GGAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicBus = null;
      this.sfxBus = null;
      this.noise = null;
      this.started = false;
      this.intensity = 0.35;
      this.vol = { master: 0.7, music: 0.55, sfx: 0.8 };
      this._nextNote = 0;
      this._step = 0;
      this._timer = null;
      this._last = Object.create(null);
      this._chords = [
        [146.83, 174.61, 220.00], // Dm
        [116.54, 146.83, 174.61], // Bb
        [98.00, 116.54, 146.83],  // G
        [110.00, 138.59, 164.81]  // A
      ];
      this._arp = [0, 2, 4, 7, 4, 2, 7, 9];
    }

    init() {
      if (this.started) {
        this.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch (e) {
        return;
      }
      this.started = true;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.vol.master;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.vol.music * 0.34;
      this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.vol.sfx * 0.7;
      this.sfxBus.connect(this.master);
      this._makeNoise();
      this._startOcean();
      this._nextNote = this.ctx.currentTime + 0.1;
      this._timer = setInterval(() => this._schedule(), 90);
      this.resume();
    }

    resume() {
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }

    setVolumes(master, music, sfx) {
      this.vol.master = clamp(master, 0, 1);
      this.vol.music = clamp(music, 0, 1);
      this.vol.sfx = clamp(sfx, 0, 1);
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this.vol.master, t, 0.05);
      this.musicBus.gain.setTargetAtTime(this.vol.music * 0.34, t, 0.05);
      this.sfxBus.gain.setTargetAtTime(this.vol.sfx * 0.7, t, 0.05);
    }

    setIntensity(v) {
      this.intensity = clamp(v, 0, 1);
    }

    _makeNoise() {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 4);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
      }
      this.noise = buf;
    }

    _startOcean() {
      const ctx = this.ctx;
      // Low surf
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      lp.Q.value = 0.4;
      const g = ctx.createGain();
      g.gain.value = 0.055;
      src.connect(lp); lp.connect(g); g.connect(this.musicBus);
      src.start();
      // Wind layer
      const src2 = ctx.createBufferSource();
      src2.buffer = this.noise;
      src2.loop = true;
      src2.playbackRate.value = 0.71;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 780;
      bp.Q.value = 0.55;
      const g2 = ctx.createGain();
      g2.gain.value = 0.022;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.06;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain); lfoGain.connect(g2.gain);
      src2.connect(bp); bp.connect(g2); g2.connect(this.musicBus);
      src2.start();
      lfo.start();
    }

    _schedule() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const ctx = this.ctx;
      const stepDur = 0.30;
      while (this._nextNote < ctx.currentTime + 0.45) {
        this._note(this._step, this._nextNote);
        this._nextNote += stepDur;
        this._step = (this._step + 1) % 64;
      }
    }

    _note(step, t) {
      const chordIndex = Math.floor(step / 16) % 4;
      const chord = this._chords[chordIndex];
      const intensity = this.intensity;
      if (step % 16 === 0) {
        // Low pad chord
        for (let i = 0; i < chord.length; i++) {
          const f = chord[i] * (i === 0 ? 0.5 : 1);
          this._tone(t, f, 4.9, 'sawtooth', 0.012 + intensity * 0.012, this.musicBus, 1200, 0.5);
        }
        // Sub pulse
        this._tone(t, chord[0] * 0.25, 2.2, 'sine', 0.075, this.musicBus, 300, 0.01);
      }
      // Sparse arpeggio
      const arpIndex = this._arp[Math.floor(step / 2) % this._arp.length];
      const base = chord[0] * 2;
      const scale = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];
      const semi = scale[arpIndex % scale.length];
      const freq = base * Math.pow(2, semi / 12);
      if (step % 2 === 0) {
        this._tone(t, freq, 0.38 + intensity * 0.15, 'triangle', 0.012 + intensity * 0.024, this.musicBus, 1600, 0.02);
      }
      if (intensity > 0.58 && step % 4 === 2) {
        this._tone(t, freq * 2, 0.22, 'sine', 0.018, this.musicBus, 4000, 0.01);
      }
      if (intensity > 0.72 && (step % 8 === 4 || step % 8 === 7)) {
        this._noiseHit(t, 0.055, 0.018, 'highpass', 7000, 0.7, this.musicBus);
      }
      if (intensity > 0.85 && step % 4 === 0) {
        this._tone(t, 58, 0.3, 'sine', 0.09, this.musicBus, 140, 0.005);
      }
    }

    _tone(t, freq, dur, type, gain, dest, cutoff, attack) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      const atk = Math.max(0.005, attack || 0.01);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let node = o;
      if (cutoff) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(cutoff, t);
        f.Q.value = 0.6;
        node.connect(f); node = f;
      }
      node.connect(g); g.connect(dest || this.sfxBus);
      o.start(t); o.stop(t + dur + 0.05);
    }

    _noiseHit(t, dur, gain, type, freq, q, dest) {
      if (!this.ctx || !this.noise) return;
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.playbackRate.value = 0.8 + Math.random() * 0.5;
      const f = ctx.createBiquadFilter();
      f.type = type || 'lowpass';
      f.frequency.setValueAtTime(freq || 1200, t);
      f.Q.value = q || 0.7;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(dest || this.sfxBus);
      src.start(t); src.stop(t + dur + 0.03);
    }

    _throttle(name, ms) {
      const now = performance.now();
      if (this._last[name] && now - this._last[name] < ms) return false;
      this._last[name] = now;
      return true;
    }

    play(name, opt) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const bus = this.sfxBus;
      switch (name) {
        case 'shoot':
          if (!this._throttle('shoot', 45)) return;
          this._tone(t, 480, 0.055, 'square', 0.05, bus, 1800, 0.002);
          this._tone(t, 160, 0.045, 'triangle', 0.035, bus, 900, 0.002);
          break;
        case 'cannon':
          if (!this._throttle('cannon', 90)) return;
          this._noiseHit(t, 0.12, 0.11, 'lowpass', 900, 0.7, bus);
          this._tone(t, 110, 0.12, 'triangle', 0.07, bus, 500, 0.003);
          break;
        case 'hit':
          if (!this._throttle('hit', 38)) return;
          this._noiseHit(t, 0.035, 0.038, 'highpass', 2600, 0.8, bus);
          break;
        case 'kill':
          if (!this._throttle('kill', 55)) return;
          this._noiseHit(t, 0.09, 0.045, 'bandpass', 620, 0.8, bus);
          this._tone(t, 95, 0.11, 'sine', 0.055, bus, 300, 0.003);
          break;
        case 'xp':
          if (!this._throttle('xp', 55)) return;
          this._tone(t, 760 + Math.random() * 220, 0.055, 'sine', 0.028, bus, 3000, 0.002);
          break;
        case 'pickup':
          this._tone(t, 520, 0.08, 'triangle', 0.06, bus, 2600, 0.004);
          this._tone(t, 780, 0.12, 'sine', 0.045, bus, 3200, 0.004);
          break;
        case 'level':
          [0, 4, 7, 12].forEach((s, i) => {
            this._tone(t + i * 0.075, 330 * Math.pow(2, s / 12), 0.34, 'triangle', 0.06, bus, 3000, 0.006);
          });
          break;
        case 'master':
          [0, 7, 12, 19].forEach((s, i) => {
            this._tone(t + i * 0.09, 392 * Math.pow(2, s / 12), 0.55, 'sine', 0.07, bus, 4000, 0.01);
          });
          break;
        case 'dash':
          this._noiseHit(t, 0.18, 0.07, 'bandpass', 1600, 0.9, bus);
          this._tone(t, 300, 0.16, 'sine', 0.03, bus, 900, 0.003);
          break;
        case 'pulse':
          this._tone(t, 70, 0.6, 'sine', 0.15, bus, 220, 0.01);
          this._noiseHit(t, 0.5, 0.1, 'lowpass', 900, 0.6, bus);
          [0, 5, 12].forEach((s, i) => this._tone(t + 0.02 + i * 0.03, 440 * Math.pow(2, s / 12), 0.5, 'sine', 0.04, bus, 4000, 0.01));
          break;
        case 'hurt':
          this._tone(t, 150, 0.25, 'sawtooth', 0.1, bus, 600, 0.003);
          this._tone(t, 62, 0.3, 'sine', 0.1, bus, 200, 0.003);
          this._noiseHit(t, 0.18, 0.1, 'lowpass', 700, 0.7, bus);
          break;
        case 'crit':
          if (!this._throttle('crit', 55)) return;
          this._tone(t, 1320, 0.07, 'square', 0.045, bus, 6000, 0.001);
          this._tone(t, 1760, 0.11, 'sine', 0.04, bus, 7000, 0.002);
          this._noiseHit(t, 0.05, 0.03, 'highpass', 4200, 0.8, bus);
          break;
        case 'heart':
          if (!this._throttle('heart', 650)) return;
          this._tone(t, 54, 0.16, 'sine', 0.12, bus, 130, 0.005);
          this._tone(t + 0.17, 48, 0.2, 'sine', 0.09, bus, 120, 0.005);
          break;
        case 'death':
          this._tone(t, 160, 1.8, 'sawtooth', 0.12, bus, 420, 0.02);
          this._tone(t + 0.1, 110, 2.0, 'sine', 0.14, bus, 260, 0.02);
          this._noiseHit(t, 1.6, 0.11, 'lowpass', 340, 0.7, bus);
          break;
        case 'boss':
          this._tone(t, 48, 1.8, 'sawtooth', 0.14, bus, 300, 0.08);
          this._tone(t + 0.1, 55, 1.6, 'sawtooth', 0.1, bus, 260, 0.1);
          this._noiseHit(t, 1.2, 0.08, 'lowpass', 420, 0.7, bus);
          break;
        case 'thunder':
          this._noiseHit(t + 0.08, 2.2, 0.13, 'lowpass', 220, 0.7, bus);
          this._tone(t + 0.08, 38, 2.0, 'sine', 0.11, bus, 120, 0.02);
          break;
        case 'mine':
          this._noiseHit(t, 0.38, 0.13, 'lowpass', 500, 0.8, bus);
          this._tone(t, 55, 0.35, 'sine', 0.12, bus, 180, 0.003);
          break;
        case 'zap':
          if (!this._throttle('zap', 110)) return;
          this._noiseHit(t, 0.11, 0.06, 'highpass', 3200, 0.9, bus);
          this._tone(t, 1200, 0.09, 'sawtooth', 0.03, bus, 5000, 0.002);
          break;
        case 'whip':
          this._noiseHit(t, 0.12, 0.075, 'bandpass', 1200, 0.7, bus);
          this._tone(t, 220, 0.1, 'triangle', 0.04, bus, 900, 0.002);
          break;
        case 'spawn':
          this._tone(t, 140, 0.3, 'sine', 0.03, bus, 500, 0.02);
          break;
        case 'victory':
          [0, 4, 7, 11, 14, 19].forEach((s, i) => {
            this._tone(t + i * 0.18, 261.63 * Math.pow(2, s / 12), 1.2, 'triangle', 0.07, bus, 5000, 0.02);
            this._tone(t + i * 0.18, 130.81 * Math.pow(2, s / 12), 1.2, 'sine', 0.04, bus, 3000, 0.02);
          });
          this._noiseHit(t, 1.8, 0.04, 'highpass', 5000, 0.5, bus);
          break;
        case 'click':
          this._tone(t, 900, 0.035, 'square', 0.02, bus, 3000, 0.001);
          break;
        case 'error':
          this._tone(t, 180, 0.16, 'square', 0.04, bus, 800, 0.002);
          this._tone(t + 0.08, 150, 0.18, 'square', 0.035, bus, 800, 0.002);
          break;
        case 'achievement':
          [0, 7, 12, 16, 19].forEach((s, i) => {
            this._tone(t + i * 0.08, 523.25 * Math.pow(2, s / 12), 0.6, 'sine', 0.055, bus, 5000, 0.01);
          });
          break;
        default:
          break;
      }
    }

    setPaused(paused) {
      this.setIntensity(paused ? 0.3 : 0.62);
    }
  }

  GG.audio = new GGAudio();
})();
