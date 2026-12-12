/* ===========================================================
   شهاب — main.js
   التشغيل: الإدخال (كيبورد ولمس)، حلقة الرسم بخطوة زمنية ثابتة،
   الشاشات، الحفظ المحلي، وواجهة الاختبار.
   =========================================================== */
(function (SH) {
  'use strict';

  const canvas = document.getElementById('view');
  const el = function (id) { return document.getElementById(id); };
  const boot = el('boot'), bootFill = el('boot-fill'), bootTxt = el('boot-txt');
  const hud = el('hud'), touchBar = el('touch'), flashEl = el('flash');
  const screens = {
    start: el('screen-start'), pause: el('screen-pause'),
    over: el('screen-over'), win: el('screen-win'), error: el('screen-error')
  };

  const STORE = 'shehab.v1';
  const save = {
    best: 0, muted: false, quality: 'high'
  };
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) Object.assign(save, JSON.parse(raw));
  } catch (e) { /* التخزين ممكن يكون مقفول */ }
  function persist() {
    try { localStorage.setItem(STORE, JSON.stringify(save)); } catch (e) { }
  }

  function isTouch() {
    return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  }

  function pixelRatio() {
    const dpr = window.devicePixelRatio || 1;
    const cap = save.quality === 'low' ? 1 : (isTouch() ? 1.5 : 2);
    return Math.min(dpr, cap);
  }

  /* ---------- التهيئة ---------- */
  let R = null, renderer = null, game = null;
  let ready = false;
  let running = false;

  function fail(msg) {
    boot.classList.add('done');
    showScreen('error');
    console.error('[شهاب] ' + msg);
  }

  function boot3d() {
    try {
      R = SH.GL.init(canvas, { antialias: save.quality !== 'low' });
    } catch (e) {
      R = null;
      console.error(e);
    }
    if (!R) { fail('WebGL مش متاح'); return; }
    game = SH.Game();
    renderer = SH.Renderer(R, { particles: save.quality !== 'low' });
    game.onEvent = onGameEvent;
    resize();
    ready = true;
    showScreen('start');
    bootFill.style.width = '100%';
    bootTxt.textContent = 'جاهز!';
    setTimeout(function () { boot.classList.add('done'); }, 220);
  }

  function resize() {
    if (!R) return;
    const w = window.innerWidth, h = window.innerHeight;
    R.resize(w, h, pixelRatio());
  }

  /* ---------- الشاشات ---------- */
  function hideAll() {
    for (const k in screens) screens[k].classList.add('hidden');
  }
  function showScreen(name) {
    hideAll();
    if (screens[name]) screens[name].classList.remove('hidden');
    const playing = (name === null);
    hud.classList.toggle('hidden', !playing);
    touchBar.classList.toggle('hidden', !playing || !isTouch());
  }
  function showPlaying() {
    hideAll();
    hud.classList.remove('hidden');
    touchBar.classList.toggle('hidden', !isTouch());
  }

  function startGame() {
    SH.Audio.init(); SH.Audio.resume(); SH.Audio.setMuted(save.muted);
    game.start();
    showPlaying();
    updateHud(true);
  }

  function toMenu() {
    game.state = 'menu';
    game.reset();
    showScreen('start');
  }

  function pauseGame() {
    if (game.state !== 'playing') return;
    game.state = 'paused';
    showScreen('pause');
    SH.Audio.engine(false, 0);
  }

  function resumeGame() {
    if (game.state !== 'paused') return;
    game.state = 'playing';
    showPlaying();
  }

  /* ---------- أحداث اللعبة ---------- */
  function onGameEvent(name, data) {
    if (name === 'sfx') { SH.Audio.play(data); return; }
    if (name === 'hit') {
      flashEl.classList.add('on');
      setTimeout(function () { flashEl.classList.remove('on'); }, 140);
      if (navigator.vibrate) navigator.vibrate(60);
      return;
    }
    if (name === 'over') { setTimeout(showOver, 550); return; }
    if (name === 'win') { setTimeout(showWin, 450); return; }
  }

  function showOver() {
    const sc = Math.floor(game.score);
    const isBest = sc > save.best;
    if (isBest) { save.best = sc; persist(); }
    el('over-title').textContent = 'انتهت اللعبة';
    el('over-reason').textContent = game.reason || 'خلصت الدروع';
    el('over-score').textContent = sc;
    el('over-dist').textContent = Math.floor(game.distance) + 'م';
    el('over-best').textContent = save.best;
    el('over-newbest').classList.toggle('hidden', !isBest);
    showScreen('over');
    SH.Audio.engine(false, 0);
    updateBest();
  }

  function showWin() {
    const sc = Math.floor(game.score);
    const isBest = sc > save.best;
    if (isBest) { save.best = sc; persist(); }
    el('win-score').textContent = sc;
    el('win-time').textContent = Math.round(game.elapsed) + 'ث';
    el('win-best').textContent = save.best;
    el('win-reason').textContent = 'قطعت ' + game.GOAL + ' متر بدروع ' + game.shields;
    showScreen('win');
    SH.Audio.play('win');
    SH.Audio.engine(false, 0);
    updateBest();
  }

  /* ---------- HUD ---------- */
  let hudCache = { score: -1, dist: -1, speed: -1, shields: -1, combo: -1 };
  function updateBest() { el('hud-best-val').textContent = save.best; }

  function updateHud(force) {
    const h = game.hud();
    if (force || h.score !== hudCache.score) {
      el('hud-score').textContent = h.score;
      hudCache.score = h.score;
    }
    if (force || h.distance !== hudCache.dist) {
      el('hud-dist').innerHTML = h.distance + '<span class="hud-unit">م</span>';
      hudCache.dist = h.distance;
    }
    if (force || h.speed !== hudCache.speed) {
      el('hud-speed').innerHTML = h.speed + '<span class="hud-unit">كم/س</span>';
      hudCache.speed = h.speed;
    }
    if (force || h.shields !== hudCache.shields) {
      const box = el('hud-shields');
      box.innerHTML = '';
      for (let i = 0; i < 3; i++) {
        const s = document.createElement('span');
        s.className = 'shield' + (i < h.shields ? '' : ' off');
        box.appendChild(s);
      }
      hudCache.shields = h.shields;
    }
    if (force || h.combo !== hudCache.combo) {
      el('hud-combo').textContent = h.combo > 1 ? '×' + h.combo : '';
      hudCache.combo = h.combo;
    }
  }

  /* ---------- الإدخال ---------- */
  const KEYS = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
    ArrowDown: 'slide', KeyS: 'slide'
  };

  window.addEventListener('keydown', function (e) {
    if (!ready) return;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (game.state === 'playing') pauseGame();
      else if (game.state === 'paused') resumeGame();
      e.preventDefault(); return;
    }
    if (e.code === 'Enter') {
      if (game.state === 'menu' || game.state === 'over' || game.state === 'win') startGame();
      else if (game.state === 'paused') resumeGame();
      e.preventDefault(); return;
    }
    if (e.code === 'KeyM') { toggleSound(); e.preventDefault(); return; }
    const act = KEYS[e.code];
    if (act) {
      if (game.state === 'playing') {
        game.input(act);
        e.preventDefault();
      }
    }
  }, { passive: false });

  /* لمس: سحب للاتجاهات + ضغطة = قفز */
  let touchStart = null;
  canvas.addEventListener('touchstart', function (e) {
    if (!ready) return;
    const t = e.changedTouches[0] || e.touches[0];
    if (!t) return;
    touchStart = { x: t.clientX, y: t.clientY, lx: t.clientX, ly: t.clientY, t: Date.now() };
    SH.Audio.init(); SH.Audio.resume();
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('touchmove', function (e) {
    if (!touchStart) return;
    const t = e.changedTouches[0] || e.touches[0];
    if (t) { touchStart.lx = t.clientX; touchStart.ly = t.clientY; }
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('touchend', function (e) {
    if (!ready || !touchStart) return;
    const t = e.changedTouches[0] || e.touches[0];
    // لو المتصفح مبعتش نقطة النهاية، بنستخدم آخر نقطة معروفة
    const ex = t ? t.clientX : touchStart.lx;
    const ey = t ? t.clientY : touchStart.ly;
    const dx = ex - touchStart.x;
    const dy = ey - touchStart.y;
    const dt = Date.now() - touchStart.t;
    touchStart = null;
    if (game.state !== 'playing') { e.preventDefault(); return; }
    const TH = 26;
    if (Math.abs(dx) < TH && Math.abs(dy) < TH) {
      if (dt < 400) game.input('jump');
    } else if (Math.abs(dx) > Math.abs(dy)) {
      game.input(dx > 0 ? 'right' : 'left');
    } else {
      game.input(dy > 0 ? 'slide' : 'jump');
    }
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('touchcancel', function () { touchStart = null; }, { passive: true });

  /* أزرار اللمس */
  Array.prototype.forEach.call(document.querySelectorAll('.tbtn'), function (btn) {
    const act = btn.getAttribute('data-act');
    const fire = function (e) {
      e.preventDefault();
      SH.Audio.init(); SH.Audio.resume();
      game.input(act);
    };
    btn.addEventListener('touchstart', fire, { passive: false });
    btn.addEventListener('mousedown', fire);
  });

  /* ---------- الأزرار ---------- */
  el('btn-start').addEventListener('click', startGame);
  el('btn-retry').addEventListener('click', startGame);
  el('btn-again').addEventListener('click', startGame);
  el('btn-resume').addEventListener('click', resumeGame);
  el('btn-restart-p').addEventListener('click', startGame);
  el('btn-menu-p').addEventListener('click', toMenu);
  el('btn-menu-o').addEventListener('click', toMenu);
  el('btn-menu-w').addEventListener('click', toMenu);
  el('btn-pause').addEventListener('click', function () {
    if (game.state === 'playing') pauseGame(); else resumeGame();
  });

  function toggleSound() {
    save.muted = !save.muted; persist();
    SH.Audio.setMuted(save.muted);
    el('btn-sound').textContent = 'الصوت: ' + (save.muted ? 'مقفول' : 'مفتوح');
  }
  function toggleQuality() {
    save.quality = save.quality === 'high' ? 'low' : 'high';
    persist();
    el('btn-quality').textContent = 'الجودة: ' + (save.quality === 'high' ? 'عالية' : 'خفيفة');
    if (renderer) renderer.setQuality({ particles: save.quality !== 'low' });
    resize();
  }
  el('btn-sound').addEventListener('click', function () {
    SH.Audio.init(); SH.Audio.resume(); toggleSound();
  });
  el('btn-quality').addEventListener('click', toggleQuality);

  /* ---------- الحلقة الرئيسية ---------- */
  const STEP = 1 / 60;
  let last = 0, acc = 0, time = 0;
  let fps = 0, frames = 0, fpsTimer = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    if (!ready) return;
    if (!last) last = now;
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;              // بعد ما التاب يرجع
    time += dt;

    if (game.state === 'playing') {
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 5) { game.update(STEP); acc -= STEP; steps++; }
      if (steps === 5) acc = 0;
    } else {
      game.update(dt);                      // الجزيئات بتكمل بس
    }

    renderer.frame(game, time);
    if (game.state === 'playing' || game.state === 'paused') updateHud(false);
    SH.Audio.engine(game.state === 'playing', SH.U.clamp((game.speed - 19) / 27, 0, 1));

    frames++; fpsTimer += dt;
    if (fpsTimer >= 0.5) {
      fps = Math.round(frames / fpsTimer);
      frames = 0; fpsTimer = 0;
    }
  }

  /* ---------- أحداث المتصفح ---------- */
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && game && game.state === 'playing') pauseGame();
  });
  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    console.warn('[شهاب] فقدنا سياق WebGL');
  });
  canvas.addEventListener('webglcontextrestored', function () {
    console.log('[شهاب] استعدنا سياق WebGL — إعادة تحميل');
    location.reload();
  });

  /* ---------- الإقلاع ---------- */
  el('btn-sound').textContent = 'الصوت: ' + (save.muted ? 'مقفول' : 'مفتوح');
  el('btn-quality').textContent = 'الجودة: ' + (save.quality === 'high' ? 'عالية' : 'خفيفة');
  updateBest();
  bootFill.style.width = '35%';
  bootTxt.textContent = 'بنبني المضلعات...';
  requestAnimationFrame(loop);

  setTimeout(function () {
    bootFill.style.width = '70%';
    bootTxt.textContent = 'بنجهّز الشيدرز...';
    boot3d();
  }, 60);

  /* ---------- واجهة اختبار/تشخيص ---------- */
  window.SHEHAB = {
    version: '1.0.0',
    get ready() { return ready; },
    get gl() { return R ? R.gl : null; },
    get R() { return R; },
    get renderer() { return renderer; },
    get game() { return game; },
    get state() { return game ? game.state : 'boot'; },
    debug: function () {
      if (!game) return { state: 'boot' };
      const d = game.debug();
      d.fps = fps;
      d.draws = R ? R.stats.draws : 0;
      d.tris = R ? Math.round(R.stats.tris) : 0;
      d.pixels = canvas.width + 'x' + canvas.height;
      return d;
    },
    press: function (act) { if (game) game.input(act); },
    start: startGame,
    pause: pauseGame,
    resume: resumeGame,
    menu: toMenu,
    setBest: function (v) { save.best = v; persist(); updateBest(); }
  };
})(window.SH = window.SH || {});
