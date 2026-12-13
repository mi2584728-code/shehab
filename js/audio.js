/* ============================================================
   شهاب — audio.js
   محرك صوت إجرائي بالكامل بـ Web Audio API: مفيش أي ملف صوت.
   كل الأصوات بتتولّد من مذبذبات وضجيج أبيض وقت التشغيل.
   ============================================================ */
(function (SH) {
  'use strict';

  const A = {
    ctx: null, master: null, sfx: null, music: null, ready: false,
    volume: 0.8, sfxOn: true, musicOn: true,
    engine: null, ambient: null, noiseBuf: null, lastPickup: 0,

    /* لازم يتنادى بعد أول تفاعل من المستخدم (سياسة المتصفحات) */
    init() {
      if (this.ready) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
      } catch (e) { return false; }
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(ctx.destination);
      this.sfx = ctx.createGain();
      this.sfx.gain.value = 0.9;
      this.sfx.connect(this.master);
      this.music = ctx.createGain();
      this.music.gain.value = 0.34;
      this.music.connect(this.master);
      this.noiseBuf = this.makeNoise(1.0);
      this.ready = true;
      return true;
    },

    resume() {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.master) this.master.gain.value = this.volume;
    },
    setSfx(on) { this.sfxOn = !!on; if (this.sfx) this.sfx.gain.value = on ? 0.9 : 0; },
    setMusic(on) { this.musicOn = !!on; if (this.music) this.music.gain.value = on ? 0.34 : 0; },

    /* ضجيج أبيض لمدة ثانية، بيتعاد استخدامه */
    makeNoise(sec) {
      const ctx = this.ctx;
      const len = Math.floor(ctx.sampleRate * sec);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;   // ضجيج مائل للاحمرار (أنعم)
        d[i] = last * 3.5;
      }
      return buf;
    },

    noise(dur, freq, q, gain, type) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type || 'lowpass';
      f.frequency.value = freq;
      f.Q.value = q || 1;
      const g = ctx.createGain();
      const t = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.sfx);
      src.start(t); src.stop(t + dur + 0.05);
    },

    tone(freq, dur, type, gain, freq2, dest) {
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = type || 'sine';
      const g = ctx.createGain();
      const t = ctx.currentTime;
      o.frequency.setValueAtTime(freq, t);
      if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest || this.sfx);
      o.start(t); o.stop(t + dur + 0.02);
    },

    /* الأصوات القصيرة */
    play(name, opt) {
      if (!this.ready || !this.sfxOn) return;
      this.resume();
      const o = opt || {};
      switch (name) {
        case 'pickup': {
          const now = this.ctx.currentTime;
          if (now - this.lastPickup < 0.02) return;
          this.lastPickup = now;
          const base = 620 * Math.pow(1.06, Math.min(o.combo || 0, 12));
          this.tone(base, 0.10, 'sine', 0.20, base * 2);
          this.tone(base * 2, 0.07, 'triangle', 0.07, base * 2.4);
          break;
        }
        case 'power': {
          const notes = [523, 659, 784, 1046];
          notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'triangle', 0.16), i * 55));
          break;
        }
        case 'hit':
          this.noise(0.35, 380, 1.2, 0.55);
          this.tone(160, 0.30, 'sawtooth', 0.22, 46);
          this.tone(80, 0.35, 'sine', 0.25, 40);
          break;
        case 'jump':
          this.tone(300, 0.16, 'sine', 0.14, 760);
          this.noise(0.10, 1800, 0.6, 0.10, 'highpass');
          break;
        case 'slide':
          this.noise(0.26, 900, 0.8, 0.20, 'bandpass');
          this.tone(420, 0.20, 'triangle', 0.08, 150);
          break;
        case 'click':
          this.tone(880, 0.045, 'square', 0.06, 660);
          break;
        case 'start':
          [392, 523, 659].forEach((f, i) => setTimeout(() => this.tone(f, 0.20, 'triangle', 0.16), i * 90));
          break;
        case 'win':
          [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 0.42, 'triangle', 0.17), i * 130));
          setTimeout(() => this.tone(1568, 0.9, 'sine', 0.10), 700);
          break;
        case 'lose':
          [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.34, 'sawtooth', 0.13), i * 150));
          break;
        case 'shield':
          this.tone(300, 0.5, 'sine', 0.12, 900);
          this.tone(450, 0.5, 'triangle', 0.08, 1200);
          break;
        case 'level':
          [523, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, 'sine', 0.14), i * 100));
          break;
        case 'gate':
          this.noise(0.18, 2400, 0.9, 0.14, 'bandpass');
          this.tone(1046, 0.12, 'sine', 0.10, 1568);
          break;
        case 'record':
          [659, 880, 1046, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.15), i * 110));
          break;
        default: break;
      }
    },

    /* محرك الشهاب: طبقتين مذبذب + فلتر + ريح */
    startEngine() {
      if (!this.ready || this.engine) return;
      const ctx = this.ctx;
      const g = ctx.createGain();
      g.gain.value = 0.0;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 700;
      f.Q.value = 4;
      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.value = 52;
      const o2 = ctx.createOscillator();
      o2.type = 'square';
      o2.frequency.value = 78;
      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g);
      g.connect(this.music);
      o1.start(); o2.start();
      // ريح السرعة
      const wind = ctx.createBufferSource();
      wind.buffer = this.noiseBuf; wind.loop = true;
      const wf = ctx.createBiquadFilter();
      wf.type = 'bandpass'; wf.frequency.value = 900; wf.Q.value = 0.7;
      const wg = ctx.createGain(); wg.gain.value = 0.0;
      wind.connect(wf); wf.connect(wg); wg.connect(this.music);
      wind.start();
      this.engine = { g, f, o1, o2, wg, wf };
    },

    setEngine(speed, on) {
      if (!this.engine) return;
      const t = this.ctx.currentTime;
      const k = Math.max(0, Math.min(1, (speed - 15) / 40));
      this.engine.o1.frequency.setTargetAtTime(46 + k * 60, t, 0.15);
      this.engine.o2.frequency.setTargetAtTime(70 + k * 92, t, 0.15);
      this.engine.f.frequency.setTargetAtTime(520 + k * 1700, t, 0.2);
      this.engine.g.gain.setTargetAtTime(on ? 0.10 + k * 0.10 : 0.0, t, 0.2);
      this.engine.wg.gain.setTargetAtTime(on ? 0.02 + k * 0.12 : 0.0, t, 0.25);
    },

    stopEngine() {
      if (!this.engine) return;
      this.setEngine(0, false);
    },

    /* خلفية هادئة: 3 نغمات + LFO */
    startAmbient() {
      if (!this.ready || this.ambient) return;
      const ctx = this.ctx;
      const g = ctx.createGain();
      g.gain.value = 0.0;
      g.gain.setTargetAtTime(0.075, ctx.currentTime, 1.5);
      g.connect(this.music);
      const oscs = [];
      [110, 164.81, 220, 329.63].forEach((f, i) => {
        const o = ctx.createOscillator();
        o.type = i % 2 ? 'sine' : 'triangle';
        o.frequency.value = f;
        const og = ctx.createGain();
        og.gain.value = 0.20 / (i + 1);
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.05 + i * 0.017;
        const lg = ctx.createGain();
        lg.gain.value = 0.09 / (i + 1);
        lfo.connect(lg); lg.connect(og.gain);
        o.connect(og); og.connect(g);
        o.start(); lfo.start();
        oscs.push(o, lfo);
      });
      this.ambient = { g, oscs };
    },

    stopAmbient() {
      if (!this.ambient) return;
      const a = this.ambient;
      a.g.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.4);
      const oscs = a.oscs;
      setTimeout(() => { oscs.forEach(o => { try { o.stop(); } catch (e) { } }); }, 900);
      this.ambient = null;
    },

    duck(on) {
      if (!this.music) return;
      this.music.gain.setTargetAtTime(on ? 0.10 : 0.34, this.ctx.currentTime, 0.25);
    }
  };

  SH.Audio = A;
})(window.SH = window.SH || {});
