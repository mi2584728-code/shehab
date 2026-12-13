/* ============================================================
   شهاب — main.js
   التشغيل: الإقلاع، الحلقة الرئيسية بخطوة ثابتة، ربط الأحداث
   بالصوت والواجهة والجزيئات، الحفظ، وواجهة الاختبار window.SHEHAB.
   ============================================================ */
(function (SH) {
  'use strict';

  const STEP = 1 / 60;
  const Main = {
    canvas: null, last: 0, acc: 0, raf: 0, booted: false,
    fps: 0, frames: 0, fpsTime: 0, lowFps: 0, autoDowngraded: false,
    runFinished: true, best: 0, started: 0,

    boot() {
      this.bootLog = this.bootLog || { calls: 0, steps: [], err: null };
      this.bootLog.calls++;
      this.canvas = document.getElementById('view');
      const touchy = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
      document.body.classList.toggle('has-touch', touchy);
      SH.Store.load();
      const s = SH.Store.settings;
      this.best = SH.Store.stats.best;

      SH.I18n.setLang(s.lang || 'ar');
      SH.UI.init(this.hooks());
      SH.UI.setLoading(0.08, 'loading');
      SH.Audio.setVolume(s.volume);
      SH.Audio.setSfx(s.sound);
      SH.Audio.setMusic(s.music);

      // خطوات الإقلاع بتتنفذ بالترتيب؛ شريط التحميل بيتحرك معاها
      const steps = [
        { p: 0.15, msg: 'loading.shader', fn: () => this.initGL() },
        { p: 0.45, msg: 'loading.meshes', fn: () => this.initMeshes() },
        { p: 0.75, msg: 'loading.audio', fn: () => this.initRest() },
        { p: 1.0, msg: 'loading', fn: () => this.finishBoot() }
      ];
      for (let i = 0; i < steps.length; i++) {
        const st = steps[i];
        SH.UI.setLoading(st.p, st.msg);
        let ok = true;
        try { ok = st.fn() !== false; } catch (e) { ok = false; this.fail(e); }
        if (!ok) return;
      }
    },

    fail(e) {
      console.error(e);
      SH.UI.showError((e && e.message) ? e.message : SH.I18n.t('err.webgl'));
    },

    initGL() {
      let ok = false;
      try { ok = SH.GL.init(this.canvas); } catch (e) { this.fail(e); return false; }
      if (!ok) { SH.UI.showError(SH.I18n.t('err.webgl')); return false; }
      SH.Render.init();
      return true;
    },

    initMeshes() {
      SH.Meshes.build();
      return true;
    },

    initRest() {
      SH.Render.setQuality(SH.Store.settings.quality);
      SH.Game.onEvent = (name, data) => this.onGameEvent(name, data);
      SH.Game.reset();
      SH.Input.init(this.hooks());
      this.resize();
      window.addEventListener('resize', () => this.resize());
      if (window.ResizeObserver) {
        try { new ResizeObserver(() => this.resize()).observe(document.getElementById('stage')); } catch (e) { }
      }
      // أول تفاعل: نشغّل الصوت
      const unlock = () => {
        SH.Audio.init();
        SH.Audio.resume();
        SH.Audio.startAmbient();
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
      };
      window.addEventListener('pointerdown', unlock);
      window.addEventListener('keydown', unlock);
      window.addEventListener('touchstart', unlock);
      return true;
    },

    finishBoot() {
      this.booted = true;
      SH.UI.show('menu');
      this.updateMenuBest();
      this.last = performance.now();
      this.raf = requestAnimationFrame((t) => this.frame(t));
      if (location.search.indexOf('selftest') >= 0 && SH.Selftest) {
        SH.Selftest.runAndShow();
      }
      return true;
    },

    updateMenuBest() {
      const el = document.getElementById('menu-best');
      if (el) el.textContent = SH.U.fmt(SH.Store.stats.best);
    },

    resize() {
      const host = document.getElementById('stage') || document.body;
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      SH.Render.resize(w, h);
    },

    /* ---------------- ربط الأحداث ---------------- */
    onGameEvent(name, data) {
      const A = SH.Audio, Rn = SH.Render, G = SH.Game;
      switch (name) {
        case 'orb':
          A.play('pickup', { combo: (data && data.combo) || 1 });
          Rn.fx('pickup', data.x, data.y, data.z);
          SH.Input.vibrate(6);
          break;
        case 'hit':
          A.play('hit');
          Rn.fx('hit', G.x, G.y + 0.6, 0);
          SH.UI.flash(0.75);
          SH.Input.vibrate(90);
          break;
        case 'power':
          A.play('power');
          Rn.fx('power', G.x, G.y + 0.7, 0, Rn.powerColor(data));
          SH.UI.toast(this.powerName(data), 'power');
          SH.Input.vibrate(20);
          break;
        case 'gate':
          A.play('gate');
          Rn.fx('gate', G.x, G.y + 0.7, 0);
          break;
        case 'jump': A.play('jump'); break;
        case 'slide': A.play('slide'); break;
        case 'stage': {
          const names = ['stage.1', 'stage.2', 'stage.3'];
          SH.UI.toast(SH.I18n.t('level.up') + ' — ' + SH.I18n.t(names[data] || 'stage.1'), 'stage');
          A.play('level');
          break;
        }
        case 'win': this.finishRun(true); break;
        case 'lose': this.finishRun(false, data); break;
        case 'land': A.play('click'); break;
        default: break;
      }
    },

    powerName(type) {
      const ar = { magnet: 'مغناطيس', slow: 'تباطؤ الزمن', x2: 'نقاط مضاعفة', shield: 'درع إضافي', ghost: 'دروع مؤقتة' };
      const en = { magnet: 'Magnet', slow: 'Slow motion', x2: 'Double score', shield: 'Extra shield', ghost: 'Shield burst' };
      const d = SH.I18n.lang === 'en' ? en : ar;
      return d[type] || type;
    },

    finishRun(won, data) {
      if (this.runFinished) return;
      this.runFinished = true;
      const G = SH.Game;
      const run = {
        score: G.score, distance: G.distance, time: G.time, won: won,
        orbs: G.run.orbs, hits: G.run.hits, gates: G.run.gates, powers: G.run.powers,
        bestCombo: G.bestCombo
      };
      const res = SH.Store.finishRun(run);
      this.best = SH.Store.stats.best;
      this.updateMenuBest();
      if (won) {
        SH.Audio.play('win');
        if (res.record) SH.Audio.play('record');
        SH.UI.showWin(G, res);
      } else {
        SH.Audio.play('lose');
        SH.UI.showOver(G, { kind: (data && data.kind) || 'rock', record: res.record });
      }
      if (res.unlocked && res.unlocked.length) {
        const a = SH.Store.ACH.find(x => x.id === res.unlocked[0]);
        if (a) setTimeout(() => SH.UI.toast((SH.I18n.lang === 'en' ? a.en : a.ar) + ' ✓', 'ach'), 900);
      }
    },

    /* ---------------- الحلقة ---------------- */
    frame(now) {
      this.raf = requestAnimationFrame((t) => this.frame(t));
      let dt = (now - this.last) / 1000;
      this.last = now;
      if (!isFinite(dt) || dt < 0) dt = 0;
      dt = Math.min(0.25, dt);

      const G = SH.Game;
      if (G.mode === 'playing') {
        this.acc += dt;
        let steps = 0;
        while (this.acc >= STEP && steps < 5) {
          G.update(STEP);
          this.acc -= STEP;
          steps++;
        }
        if (steps >= 5) this.acc = 0;   // مفيش حلزون موت بعد رجوع التاب
        SH.Render.updateParticles(dt, G.speed);
      } else {
        this.acc = 0;
        SH.Render.updateParticles(dt * 0.6, 0);
      }

      const st = SH.Render.frame(G, dt, now / 1000);
      SH.UI.hud(G, this.best);
      SH.Audio.setEngine(G.speed, G.mode === 'playing');

      // قياس الأداء + تنزيل الجودة تلقائيًا لو الجهاز تعبان
      this.frames++;
      this.fpsTime += dt;
      if (this.fpsTime >= 1) {
        this.fps = Math.round(this.frames / this.fpsTime);
        this.frames = 0; this.fpsTime = 0;
        SH.UI.setFps(this.fps);
        if (this.fps < 34 && !this.autoDowngraded && G.mode === 'playing') {
          this.lowFps++;
          if (this.lowFps >= 3) {
            this.autoDowngraded = true;
            SH.Store.setSetting('quality', 'fast');
            SH.Render.setQuality('fast');
            SH.Render.resize(SH.Render.w, SH.Render.h);
            SH.UI.toast(SH.I18n.lang === 'en' ? 'Quality lowered for smoother play' : 'قلّلنا الجودة عشان اللعب يبقى أنعم', 'stage');
          }
        } else if (this.fps >= 40) this.lowFps = 0;
      }
      this.lastStats = st;
    },

    /* ---------------- أفعال ---------------- */
    play() {
      SH.Audio.init();
      SH.Audio.resume();
      SH.Audio.startEngine();
      SH.Audio.startAmbient();
      this.runFinished = false;
      this.acc = 0;
      SH.Game.start();
      SH.UI.cache = {};
      SH.UI.show('playing');
      SH.Audio.play('start');
    },
    pause() {
      if (SH.Game.mode !== 'playing') return;
      SH.Game.pause();
      SH.UI.show('pause');
      SH.Audio.setEngine(0, false);
    },
    resume() {
      if (SH.Game.mode !== 'paused') return;
      SH.Game.resume();
      SH.UI.show('playing');
      this.last = performance.now();
    },
    restart() {
      this.play();
    },
    menu() {
      SH.Game.toMenu();
      SH.Game.reset();
      SH.UI.show('menu');
      this.updateMenuBest();
      SH.Audio.setEngine(0, false);
    },
    mute() {
      const s = SH.Store.settings;
      const on = !s.sound;
      SH.Store.setSetting('sound', on);
      SH.Store.setSetting('music', on);
      SH.Audio.setSfx(on);
      SH.Audio.setMusic(on);
      SH.UI.syncSettings(SH.Store.settings);
      SH.UI.toast(on ? '🔊' : '🔇', 'stage');
    },
    fullscreen() {
      const el = document.getElementById('stage');
      if (!document.fullscreenElement) {
        (el.requestFullscreen || el.webkitRequestFullscreen || function () { }).call(el);
      } else {
        (document.exitFullscreen || document.webkitExitFullscreen || function () { }).call(document);
      }
    },
    setQuality(q) {
      SH.Render.setQuality(q);
      SH.Render.resize(SH.Render.w, SH.Render.h);
    },

    hooks() {
      return {
        onPlay: () => this.play(),
        onPause: () => this.pause(),
        onResume: () => this.resume(),
        onRestart: () => this.restart(),
        onMenu: () => this.menu(),
        onMute: () => this.mute(),
        onFullscreen: () => this.fullscreen(),
        onQuality: (q) => this.setQuality(q),
        onLang: () => { SH.UI.cache = {}; this.updateMenuBest(); },
        lastScreen: 'menu'
      };
    }
  };

  SH.Main = Main;

  /* واجهة التشغيل والاختبار */
  window.SHEHAB = {
    version: '2.0',
    boot: () => Main.boot(),
    start: () => Main.play(),
    pause: () => Main.pause(),
    resume: () => Main.resume(),
    menu: () => Main.menu(),
    debug: () => SH.Game.debug(),
    hud: () => SH.Game.hud(),
    settings: () => SH.Store.data.settings,
    stats: () => SH.Store.data.stats,
    achievements: () => SH.Store.data.achievements,
    records: () => SH.Store.data.records,
    simulate: (s) => SH.Game.simulate(s),
    selftest: () => SH.Selftest ? SH.Selftest.run() : null,
    perf: () => ({ fps: Main.fps, draws: SH.Render.drawCalls, tris: Math.round(SH.Render.tris), particles: SH.Render.particles.length, dpr: SH.Render.dpr }),
    quality: (q) => Main.setQuality(q),
    frame: () => SH.Render.frame(SH.Game, 1 / 60, performance.now() / 1000),
    bootLog: () => SH.Main.bootLog,
    refs: { game: SH.Game, render: SH.Render, gl: SH.GL, meshes: SH.Meshes, audio: SH.Audio, store: SH.Store, ui: SH.UI, input: SH.Input, i18n: SH.I18n }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => Main.boot());
  else Main.boot();
})(window.SH = window.SH || {});
