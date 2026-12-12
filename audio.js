/* ===========================================================
   شهاب — audio.js
   كل الأصوات مولّدة بالكود بـ Web Audio API: مفيش ملفات صوت.
   محرك بسيط: مذبذبات + مرشّح + ضوضاء بيضاء.
   =========================================================== */
(function (SH) {
  'use strict';

  const A = {
    ctx: null,
    master: null,
    engineGain: null,
    engineOsc1: null,
    engineOsc2: null,
    engineFilter: null,
    noiseBuf: null,
    muted: false,
    started: false,

    /* لازم يبدأ من لمسة/ضغطة المستخدم (سياسة المتصفحات) */
    init() {
      if (A.started) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      try { A.ctx = new Ctx(); } catch (e) { return; }
      A.started = true;
      const ctx = A.ctx;
      A.master = ctx.createGain();
      A.master.gain.value = A.muted ? 0 : 0.5;
      A.master.connect(ctx.destination);

      // ضوضاء بيضاء جاهزة للاصطدام
      const len = Math.floor(ctx.sampleRate * 0.6);
      A.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = A.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

      // صوت المحرك: مذبذبان + مرشح منخفض الترددات
      A.engineFilter = ctx.createBiquadFilter();
      A.engineFilter.type = 'lowpass';
      A.engineFilter.frequency.value = 700;
      A.engineFilter.Q.value = 6;
      A.engineGain = ctx.createGain();
      A.engineGain.gain.value = 0;
      A.engineOsc1 = ctx.createOscillator();
      A.engineOsc1.type = 'sawtooth';
      A.engineOsc1.frequency.value = 60;
      A.engineOsc2 = ctx.createOscillator();
      A.engineOsc2.type = 'square';
      A.engineOsc2.frequency.value = 91;
      A.engineOsc1.connect(A.engineFilter);
      A.engineOsc2.connect(A.engineFilter);
      A.engineFilter.connect(A.engineGain);
      A.engineGain.connect(A.master);
      A.engineOsc1.start();
      A.engineOsc2.start();
    },

    resume() {
      if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume();
    },

    setMuted(m) {
      A.muted = !!m;
      if (A.master) A.master.gain.value = A.muted ? 0 : 0.5;
    },

    /* سرعة 0..1 بتحكم في تردد المحرك */
    engine(on, speed01) {
      if (!A.started || !A.engineGain) return;
      const t = A.ctx.currentTime;
      const target = on ? 0.055 + speed01 * 0.05 : 0;
      A.engineGain.gain.setTargetAtTime(target, t, 0.12);
      A.engineOsc1.frequency.setTargetAtTime(48 + speed01 * 90, t, 0.15);
      A.engineOsc2.frequency.setTargetAtTime(72 + speed01 * 137, t, 0.15);
      A.engineFilter.frequency.setTargetAtTime(500 + speed01 * 1500, t, 0.15);
    },

    tone(freq, dur, type, vol, slideTo) {
      if (!A.started) return;
      const ctx = A.ctx, t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(A.master);
      o.start(t); o.stop(t + dur + 0.02);
    },

    noise(dur, vol, freq) {
      if (!A.started || !A.noiseBuf) return;
      const ctx = A.ctx, t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = A.noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(freq || 1200, t);
      f.frequency.exponentialRampToValueAtTime(180, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol || 0.4, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(A.master);
      src.start(t); src.stop(t + dur + 0.02);
    },

    play(name) {
      if (!A.started || A.muted) return;
      switch (name) {
        case 'coin': A.tone(880, 0.10, 'triangle', 0.22, 1320); break;
        case 'shield': A.tone(520, 0.22, 'sine', 0.22, 980); break;
        case 'jump': A.tone(300, 0.16, 'sine', 0.16, 720); break;
        case 'slide': A.noise(0.18, 0.18, 2200); break;
        case 'move': A.tone(420, 0.05, 'square', 0.05, 520); break;
        case 'crash':
          A.noise(0.45, 0.5, 1800);
          A.tone(120, 0.35, 'sawtooth', 0.25, 42);
          break;
        case 'bump': A.tone(150, 0.16, 'square', 0.16, 90); break;
        case 'over':
          A.tone(330, 0.30, 'sawtooth', 0.2, 110);
          setTimeout(function () { A.tone(220, 0.45, 'sawtooth', 0.18, 70); }, 160);
          break;
        case 'win':
          [523, 659, 784, 1046].forEach(function (f, i) {
            setTimeout(function () { A.tone(f, 0.22, 'triangle', 0.2); }, i * 130);
          });
          break;
        case 'ui': A.tone(660, 0.05, 'square', 0.08); break;
        case 'warn': A.tone(240, 0.12, 'square', 0.12, 200); break;
      }
    }
  };

  SH.Audio = A;
})(window.SH = window.SH || {});
