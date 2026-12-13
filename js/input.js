/* ============================================================
   شهاب — input.js
   الإدخال: كيبورد، لمس (سحب + أزرار)، ماوس، ويد (Gamepad).
   كله بينادي على SH.Game.input(action) أو على شاشة معيّنة.
   ============================================================ */
(function (SH) {
  'use strict';

  const I = {
    touchStartX: 0, touchStartY: 0, touchStartT: 0, touchActive: false, touchMoved: false,
    keys: {},
    hooks: {},

    init(hooks) {
      this.hooks = hooks || {};
      this.bindKeyboard();
      this.bindTouch();
      this.bindButtons();
      this.bindGamepad();
      this.bindVisibility();
      document.addEventListener('contextmenu', (e) => {
        if (e.target && e.target.id === 'view') e.preventDefault();
      });
    },

    /* ---------------- كيبورد ---------------- */
    bindKeyboard() {
      const map = {
        ArrowLeft: 'left', KeyA: 'left',
        ArrowRight: 'right', KeyD: 'right',
        ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
        ArrowDown: 'slide', KeyS: 'slide'
      };
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        const code = e.code;
        // منع تمرير الصفحة بأزرار اللعب
        if (map[code] || code === 'Enter') e.preventDefault();
        const g = SH.Game;
        if (map[code]) {
          this.keys[code] = true;
          if (g.mode === 'playing') {
            g.input(map[code]);
          } else if (code === 'Space' || code === 'Enter') {
            if (g.mode === 'menu') this.hooks.onPlay && this.hooks.onPlay();
          }
          return;
        }
        switch (code) {
          case 'Enter':
            if (g.mode === 'menu') this.hooks.onPlay && this.hooks.onPlay();
            else if (g.mode === 'over' || g.mode === 'win') this.hooks.onRestart && this.hooks.onRestart();
            else if (g.mode === 'paused') this.hooks.onResume && this.hooks.onResume();
            break;
          case 'Escape':
          case 'KeyP':
            if (g.mode === 'playing') this.hooks.onPause && this.hooks.onPause();
            else if (g.mode === 'paused') this.hooks.onResume && this.hooks.onResume();
            break;
          case 'KeyM':
            this.hooks.onMute && this.hooks.onMute();
            break;
          case 'KeyF':
            this.hooks.onFullscreen && this.hooks.onFullscreen();
            break;
          default: break;
        }
      });
      window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
      window.addEventListener('blur', () => { this.keys = {}; });
    },

    /* ---------------- لمس ---------------- */
    bindTouch() {
      const view = document.getElementById('view');
      if (!view) return;
      const start = (e) => {
        const t = e.changedTouches ? e.changedTouches[0] : e;
        this.touchStartX = t.clientX; this.touchStartY = t.clientY;
        this.touchStartT = performance.now();
        this.touchActive = true; this.touchMoved = false;
        SH.Audio.init();
        SH.Audio.resume();
      };
      const move = (e) => {
        if (!this.touchActive || this.touchMoved) return;
        const t = e.changedTouches ? e.changedTouches[0] : e;
        const dx = t.clientX - this.touchStartX;
        const dy = t.clientY - this.touchStartY;
        const TH = 26;
        if (Math.abs(dx) > TH || Math.abs(dy) > TH) {
          this.touchMoved = true;
          const g = SH.Game;
          if (Math.abs(dx) > Math.abs(dy)) g.input(dx > 0 ? 'right' : 'left');
          else g.input(dy > 0 ? 'slide' : 'jump');
        }
      };
      const end = (e) => {
        if (!this.touchActive) return;
        const dt = performance.now() - this.touchStartT;
        if (!this.touchMoved && dt < 300) {
          const g = SH.Game;
          if (g.mode === 'playing') g.input('jump');
          else if (g.mode === 'menu') this.hooks.onPlay && this.hooks.onPlay();
        }
        this.touchActive = false;
      };
      view.addEventListener('touchstart', start, { passive: true });
      view.addEventListener('touchmove', move, { passive: true });
      view.addEventListener('touchend', end, { passive: true });
      view.addEventListener('touchcancel', () => { this.touchActive = false; }, { passive: true });
      // ماوس (للاختبار على الكمبيوتر)
      view.addEventListener('mousedown', start);
      view.addEventListener('mousemove', move);
      view.addEventListener('mouseup', end);
    },

    /* ---------------- أزرار اللمس ---------------- */
    bindButtons() {
      const acts = document.querySelectorAll('#touch-controls [data-act]');
      const press = (el) => {
        const act = el.getAttribute('data-act');
        SH.Audio.init(); SH.Audio.resume();
        SH.Game.input(act);
        this.vibrate(act === 'jump' || act === 'slide' ? 12 : 8);
        el.classList.add('down');
        setTimeout(() => el.classList.remove('down'), 110);
      };
      acts.forEach(el => {
        el.addEventListener('touchstart', (e) => { e.preventDefault(); press(el); }, { passive: false });
        el.addEventListener('mousedown', (e) => { e.preventDefault(); press(el); });
      });
    },

    vibrate(ms) {
      if (!SH.Store.settings.haptics) return;
      if (!navigator.vibrate) return;
      const act = navigator.userActivation;
      if (act && !act.hasBeenActive) return;
      try { navigator.vibrate(ms); } catch (e) { }
    },

    /* ---------------- يد التحكم ---------------- */
    bindGamepad() {
      this.padPrev = {};
      const poll = () => {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        for (let i = 0; i < pads.length; i++) {
          const p = pads[i];
          if (!p) continue;
          const ax = p.axes[0] || 0;
          const ay = p.axes[1] || 0;
          const btn = k => p.buttons[k] && p.buttons[k].pressed;
          const fire = (name, on) => {
            const key = 'p' + i + name;
            if (on && !this.padPrev[key]) { this.padPrev[key] = true; SH.Game.input(name); }
            else if (!on) this.padPrev[key] = false;
          };
          fire('left', ax < -0.55 || btn(14));
          fire('right', ax > 0.55 || btn(15));
          fire('jump', btn(0) || btn(12) || ay < -0.6);
          fire('slide', btn(1) || btn(13) || ay > 0.6);
          if (btn(9) && !this.padPrev['p' + i + 'start']) {
            this.padPrev['p' + i + 'start'] = true;
            if (SH.Game.mode === 'playing') this.hooks.onPause && this.hooks.onPause();
            else if (SH.Game.mode === 'paused') this.hooks.onResume && this.hooks.onResume();
          } else if (!btn(9)) this.padPrev['p' + i + 'start'] = false;
        }
        requestAnimationFrame(poll);
      };
      if (navigator.getGamepads) requestAnimationFrame(poll);
    },

    /* ---------------- إخفاء التاب ---------------- */
    bindVisibility() {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && SH.Game.mode === 'playing') {
          this.hooks.onPause && this.hooks.onPause();
        }
      });
    }
  };

  SH.Input = I;
})(window.SH = window.SH || {});
