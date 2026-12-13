/* ============================================================
   شهاب — ui.js
   الشاشات والواجهة: القائمة، الشرح، الإعدادات، الإنجازات، الإحصائيات،
   شاشة الإيقاف، النهاية، الفوز، والـ HUD. كل التحديثات على DOM
   بتحصل بس لما الرقم يتغيّر فعليًا.
   ============================================================ */
(function (SH) {
  'use strict';

  const $ = id => document.getElementById(id);

  const UI = {
    el: {},
    cache: {},
    screen: 'loading',
    hooks: {},
    toastTimer: 0,

    init(hooks) {
      this.hooks = hooks || {};
      const ids = ['hud', 'hud-score', 'hud-distance', 'hud-speed', 'hud-shields', 'hud-combo',
        'hud-combo-val', 'hud-progress-fill', 'hud-stage', 'hud-powers', 'hud-best', 'flash', 'toast',
        'touch-controls', 'btn-pause', 'scr-loading', 'scr-menu', 'scr-howto', 'scr-settings',
        'scr-achievements', 'scr-stats', 'scr-pause', 'scr-over', 'scr-win', 'load-bar', 'load-msg',
        'over-reason', 'over-score', 'over-distance', 'over-combo', 'over-time', 'over-record',
        'win-score', 'win-distance', 'win-combo', 'win-time', 'menu-best', 'ach-list', 'stats-list',
        'records-list', 'stage-name', 'btn-share', 'touch-hint', 'fps', 'err-box'];
      ids.forEach(id => { this.el[id] = $(id); });
      this.cache = {};
      this.bindButtons();
      this.syncSettings(SH.Store.settings);
      SH.I18n.apply();
    },

    bindButtons() {
      const on = (id, fn) => {
        const el = $(id);
        if (el) el.addEventListener('click', (e) => { e.preventDefault(); SH.Audio.play('click'); fn(e); });
      };
      on('btn-play', () => this.hooks.onPlay && this.hooks.onPlay());
      on('btn-how', () => this.show('howto'));
      on('btn-settings', () => this.show('settings'));
      on('btn-ach', () => { this.renderAchievements(); this.show('achievements'); });
      on('btn-stats', () => { this.renderStats(); this.show('stats'); });
      on('btn-how-close', () => this.show(this.hooks.lastScreen || 'menu'));
      on('btn-set-back', () => this.show('menu'));
      on('btn-ach-back', () => this.show('menu'));
      on('btn-stats-back', () => this.show('menu'));
      on('btn-pause', () => this.hooks.onPause && this.hooks.onPause());
      on('btn-resume', () => this.hooks.onResume && this.hooks.onResume());
      on('btn-restart', () => this.hooks.onRestart && this.hooks.onRestart());
      on('btn-pause-menu', () => this.hooks.onMenu && this.hooks.onMenu());
      on('btn-retry', () => this.hooks.onRestart && this.hooks.onRestart());
      on('btn-over-menu', () => this.hooks.onMenu && this.hooks.onMenu());
      on('btn-win-again', () => this.hooks.onRestart && this.hooks.onRestart());
      on('btn-win-menu', () => this.hooks.onMenu && this.hooks.onMenu());
      on('btn-share', () => this.shareScore());
      on('btn-reset', () => {
        if (window.confirm(SH.I18n.t('stats.reset.confirm'))) {
          SH.Store.reset();
          this.renderStats();
          this.renderAchievements();
        }
      });
      // الإعدادات
      const bindToggle = (id, key, fn) => {
        const el = $(id);
        if (!el) return;
        el.addEventListener('change', () => {
          SH.Store.setSetting(key, el.checked);
          if (fn) fn(el.checked);
          SH.Audio.play('click');
        });
      };
      bindToggle('set-sound', 'sound', v => { SH.Audio.setSfx(v); });
      bindToggle('set-music', 'music', v => { SH.Audio.setMusic(v); });
      bindToggle('set-motion', 'reducedMotion', v => { document.body.classList.toggle('reduced-motion', v); });
      bindToggle('set-haptics', 'haptics');
      const vol = $('set-volume');
      if (vol) vol.addEventListener('input', () => {
        const v = Number(vol.value) / 100;
        SH.Store.setSetting('volume', v);
        SH.Audio.setVolume(v);
      });
      const q = $('set-quality');
      if (q) q.addEventListener('change', () => {
        SH.Store.setSetting('quality', q.value);
        if (this.hooks.onQuality) this.hooks.onQuality(q.value);
        SH.Audio.play('click');
      });
      const lang = $('set-lang');
      if (lang) lang.addEventListener('change', () => {
        SH.Store.setSetting('lang', lang.value);
        SH.I18n.setLang(lang.value);
        this.cache = {};
        if (this.hooks.onLang) this.hooks.onLang(lang.value);
      });
      const pal = $('set-palette');
      if (pal) pal.addEventListener('change', () => {
        SH.Store.setSetting('palette', pal.value);
        document.body.classList.toggle('contrast', pal.value === 'contrast');
        SH.Audio.play('click');
      });
    },

    syncSettings(s) {
      const set = (id, v) => { const el = $(id); if (el) el.checked = !!v; };
      set('set-sound', s.sound);
      set('set-music', s.music);
      set('set-motion', s.reducedMotion);
      set('set-haptics', s.haptics);
      const vol = $('set-volume'); if (vol) vol.value = Math.round((s.volume === undefined ? 0.8 : s.volume) * 100);
      const q = $('set-quality'); if (q) q.value = s.quality || 'balanced';
      const lang = $('set-lang'); if (lang) lang.value = s.lang || 'ar';
      const pal = $('set-palette'); if (pal) pal.value = s.palette || 'neon';
      document.body.classList.toggle('reduced-motion', !!s.reducedMotion);
      document.body.classList.toggle('contrast', s.palette === 'contrast');
    },

    /* ---------------- الشاشات ---------------- */
    show(name) {
      const screens = ['loading', 'menu', 'howto', 'settings', 'achievements', 'stats', 'pause', 'over', 'win'];
      screens.forEach(s => {
        const el = this.el['scr-' + s];
        if (el) el.classList.toggle('hidden', s !== name);
      });
      const hud = this.el.hud;
      if (hud) hud.classList.toggle('hidden', name !== 'playing');
      const tc = this.el['touch-controls'];
      if (tc) tc.classList.toggle('hidden', name !== 'playing');
      if (name !== 'playing' && name !== 'loading') this.hooks.lastScreen = name;
      this.screen = name;
      const active = this.el['scr-' + name];
      if (active) {
        const first = active.querySelector('button');
        if (first && name !== 'playing') setTimeout(() => { try { first.focus({ preventScroll: true }); } catch (e) { } }, 60);
      }
    },

    setLoading(pct, msgKey) {
      const bar = this.el['load-bar'];
      if (bar) bar.style.width = Math.round(pct * 100) + '%';
      const msg = this.el['load-msg'];
      if (msg && msgKey) msg.textContent = SH.I18n.t(msgKey);
    },

    /* ---------------- HUD ---------------- */
    hud(game, best) {
      const h = game.hud();
      const c = this.cache;
      if (c.score !== h.score) { c.score = h.score; this.el['hud-score'].textContent = SH.U.fmt(h.score); }
      if (c.distance !== h.distance) { c.distance = h.distance; this.el['hud-distance'].textContent = SH.U.fmt(h.distance); }
      if (c.speed !== h.speed) { c.speed = h.speed; this.el['hud-speed'].textContent = h.speed; }
      if (c.progress === undefined || Math.abs(c.progress - h.progress) > 0.001) {
        c.progress = h.progress;
        this.el['hud-progress-fill'].style.width = (h.progress * 100).toFixed(1) + '%';
      }
      if (c.shields !== h.shields) {
        c.shields = h.shields;
        const box = this.el['hud-shields'];
        if (box) {
          let html = '';
          for (let i = 0; i < h.maxShields; i++) {
            html += '<i class="' + (i < h.shields ? 'on' : 'off') + '"></i>';
          }
          box.innerHTML = html;
          box.setAttribute('aria-label', SH.I18n.t('hud.shields') + ': ' + h.shields + '/' + h.maxShields);
        }
      }
      if (c.combo !== h.combo) {
        c.combo = h.combo;
        const cb = this.el['hud-combo'];
        if (cb) {
          cb.classList.toggle('hidden', h.combo < 2);
          if (h.combo >= 2) {
            this.el['hud-combo-val'].textContent = h.combo;
            cb.classList.remove('pop');
            void cb.offsetWidth;
            cb.classList.add('pop');
          }
        }
      }
      if (c.stage !== h.stage) {
        c.stage = h.stage;
        const names = ['stage.1', 'stage.2', 'stage.3'];
        const label = SH.I18n.t(names[h.stage] || 'stage.1');
        if (this.el['hud-stage']) this.el['hud-stage'].textContent = label;
        if (this.el['stage-name']) this.el['stage-name'].textContent = label;
      }
      if (c.best !== best) { c.best = best; if (this.el['hud-best']) this.el['hud-best'].textContent = SH.U.fmt(best); }
      // الباور أب
      const pw = [];
      if (h.power.magnet > 0) pw.push(['magnet', h.power.magnet, '🧲']);
      if (h.power.slow > 0) pw.push(['slow', h.power.slow, '⏳']);
      if (h.power.x2 > 0) pw.push(['x2', h.power.x2, '×٢']);
      if (h.power.ghost > 0) pw.push(['ghost', h.power.ghost, '🛡']);
      const key = pw.map(p => p[0] + Math.ceil(p[1])).join(',');
      if (c.powers !== key) {
        c.powers = key;
        const box = this.el['hud-powers'];
        if (box) {
          box.innerHTML = pw.map(p => '<span class="chip ' + p[0] + '"><b>' + p[2] + '</b>' + Math.ceil(p[1]) + '</span>').join('');
        }
      }
    },

    flash(strength) {
      const el = this.el.flash;
      if (!el) return;
      el.style.opacity = String(Math.min(0.85, strength));
      el.classList.remove('go');
      void el.offsetWidth;
      el.classList.add('go');
    },

    toast(text, kind) {
      const el = this.el.toast;
      if (!el) return;
      el.textContent = text;
      el.className = 'show ' + (kind || '');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => { el.className = ''; }, 2200);
    },

    /* ---------------- النتائج ---------------- */
    showOver(game, res) {
      const d = game.debug();
      this.el['over-reason'].textContent = SH.I18n.t('over.reason.' + (res.kind || 'rock'));
      this.el['over-score'].textContent = SH.U.fmt(d.score);
      this.el['over-distance'].textContent = SH.U.fmt(Math.round(d.distance)) + ' ' + SH.I18n.t('hud.meter');
      this.el['over-combo'].textContent = '×' + game.bestCombo;
      this.el['over-time'].textContent = Math.round(d.time) + ' ' + SH.I18n.t('unit.sec');
      this.el['over-record'].classList.toggle('hidden', !res.record);
      this.show('over');
    },

    showWin(game, res) {
      const d = game.debug();
      this.el['win-score'].textContent = SH.U.fmt(d.score);
      this.el['win-distance'].textContent = SH.U.fmt(Math.round(d.distance)) + ' ' + SH.I18n.t('hud.meter');
      this.el['win-combo'].textContent = '×' + game.bestCombo;
      this.el['win-time'].textContent = Math.round(d.time) + ' ' + SH.I18n.t('unit.sec');
      this.show('win');
    },

    renderAchievements() {
      const box = this.el['ach-list'];
      if (!box) return;
      const unlocked = SH.Store.data.achievements;
      const lang = SH.I18n.lang;
      box.innerHTML = SH.Store.ACH.map(a => {
        const on = !!unlocked[a.id];
        const title = lang === 'en' ? a.en : a.ar;
        const desc = lang === 'en' ? a.den : a.dar;
        return '<li class="' + (on ? 'on' : 'off') + '"><span class="mark">' + (on ? '✓' : '•') + '</span>' +
          '<span class="txt"><b>' + title + '</b><small>' + desc + '</small></span></li>';
      }).join('');
      const head = $('ach-count');
      if (head) head.textContent = SH.Store.unlockedCount() + ' / ' + SH.Store.ACH.length;
    },

    renderStats() {
      const box = this.el['stats-list'];
      if (!box) return;
      const s = SH.Store.stats;
      const rows = [
        ['stats.games', SH.U.fmt(s.games)],
        ['stats.best', SH.U.fmt(s.best)],
        ['stats.distance', SH.U.fmt(s.distance) + ' ' + SH.I18n.t('hud.meter')],
        ['stats.combo', '×' + s.bestCombo],
        ['stats.wins', SH.U.fmt(s.wins)],
        ['stats.time', Math.round(s.playtime / 60) + ' ' + (SH.I18n.lang === 'en' ? 'min' : 'دقيقة')]
      ];
      box.innerHTML = rows.map(r => '<li><span>' + SH.I18n.t(r[0]) + '</span><b>' + r[1] + '</b></li>').join('');
      const rec = this.el['records-list'];
      if (rec) {
        if (!SH.Store.data.records.length) rec.innerHTML = '<li class="empty">' + SH.I18n.t('stats.empty') + '</li>';
        else rec.innerHTML = SH.Store.data.records.map((r, i) =>
          '<li><span>' + (i + 1) + '. ' + SH.U.fmt(r.score) + '</span><small>' +
          SH.U.fmt(r.distance) + ' ' + SH.I18n.t('hud.meter') + (r.won ? ' ★' : '') + '</small></li>').join('');
      }
    },

    shareScore() {
      const d = SH.Game.debug();
      const text = SH.I18n.t('share.text', {
        score: SH.U.fmt(Math.round(d.score)),
        km: SH.U.fmt(Math.round(d.distance))
      });
      const done = () => {
        const b = this.el['btn-share'];
        if (b) { const old = b.textContent; b.textContent = SH.I18n.t('win.copied'); setTimeout(() => { b.textContent = old; }, 1600); }
      };
      if (navigator.share) {
        navigator.share({ text: text, url: location.href }).catch(() => { });
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => { });
      } else {
        const ta = document.createElement('textarea');
        ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { }
        document.body.removeChild(ta);
      }
    },

    showError(msg) {
      const box = this.el['err-box'];
      if (box) {
        box.classList.remove('hidden');
        box.querySelector('.msg').textContent = msg;
      }
      this.show('loading');
    },

    setFps(v) { if (this.el.fps) this.el.fps.textContent = v + ' FPS'; }
  };

  SH.UI = UI;
})(window.SH = window.SH || {});
