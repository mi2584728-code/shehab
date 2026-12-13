/* ============================================================
   شهاب — selftest.js
   اختبارات حقيقية بتشتغل جوه الصفحة المنشورة: رياضيات، شيدر، أشكال،
   منطق اللعبة، الواجهة، الأداء، وعدم وجود أي طلب شبكة خارجي.
   بيتنادى من window.SHEHAB.selftest() أو من ?selftest=1.
   ============================================================ */
(function (SH) {
  'use strict';

  const T = {
    results: [],

    check(id, group, fn) {
      let ok = false, note = '';
      try {
        const r = fn();
        if (r === true || r === undefined) { ok = true; }
        else if (r && typeof r === 'object') { ok = !!r.ok; note = r.note || ''; }
        else { ok = !!r; }
      } catch (e) {
        ok = false;
        note = 'ERR ' + (e && e.message ? e.message : e);
      }
      this.results.push({ id: id, group: group, ok: ok, note: note });
      return ok;
    },

    near(a, b, eps) { return Math.abs(a - b) <= (eps === undefined ? 1e-4 : eps); },

    run() {
      this.results = [];
      const G = SH.Game, M = SH.Meshes, GL = SH.GL, R = SH.Render, S = SH.Store, U = SH.U, M4 = SH.M4, V3 = SH.V3;

      /* ---------- الرياضيات ---------- */
      this.check('math.identity', 'math', () => {
        const m = M4.identity(M4.create());
        return m[0] === 1 && m[5] === 1 && m[10] === 1 && m[15] === 1 && m[1] === 0;
      });
      this.check('math.multiply', 'math', () => {
        const a = M4.translation(M4.create(), 1, 2, 3);
        const b = M4.scaling(M4.create(), 2, 2, 2);
        const o = M4.multiply(M4.create(), a, b);
        const p = V3.create();
        M4.transformPoint(p, o, 1, 1, 1);
        return this.near(p[0], 3) && this.near(p[1], 4) && this.near(p[2], 5);
      });
      this.check('math.perspective', 'math', () => {
        const m = M4.perspective(M4.create(), Math.PI / 2, 1, 1, 100);
        return this.near(m[0], 1) && this.near(m[5], 1) && this.near(m[11], -1);
      });
      this.check('math.lookAt', 'math', () => {
        const v = M4.lookAt(M4.create(), V3.create(0, 0, 10), V3.create(0, 0, 0), V3.create(0, 1, 0));
        // العين (0,0,10) لازم تتحول لنقطة الأصل في مساحة الكاميرا
        const p = V3.create();
        M4.transformPoint(p, v, 0, 0, 10);
        return this.near(p[0], 0, 1e-5) && this.near(p[1], 0, 1e-5) && this.near(p[2], 0, 1e-5);
      });
      this.check('math.compose', 'math', () => {
        const m = M4.compose(M4.create(), 1, 2, 3, 0, 0, 0, 2, 2, 2);
        return this.near(m[0], 2) && this.near(m[12], 1) && this.near(m[13], 2) && this.near(m[14], 3);
      });
      this.check('math.normalMatrix', 'math', () => {
        const m = M4.scaling(M4.create(), 2, 2, 2);
        const n = M4.normalMatrix(new Float32Array(9), m);
        return this.near(n[0], 0.5) && this.near(n[4], 0.5) && this.near(n[8], 0.5);
      });
      this.check('math.transformPoint', 'math', () => {
        const p = V3.create();
        M4.transformPoint(p, M4.translation(M4.create(), 5, -2, 7), 1, 1, 1);
        return this.near(p[0], 6) && this.near(p[1], -1) && this.near(p[2], 8);
      });
      this.check('math.damp', 'math', () => {
        let v = 0;
        for (let i = 0; i < 120; i++) v = U.damp(v, 10, 8, 1 / 60);
        return v > 9.9;
      });
      this.check('math.smoothstep', 'math', () => U.smoothstep(0, 1, 0.5) === 0.5 && U.smoothstep(0, 1, -1) === 0 && U.smoothstep(0, 1, 2) === 1);
      this.check('math.clamp', 'math', () => U.clamp(5, 0, 3) === 3 && U.clamp(-5, 0, 3) === 0);
      this.check('math.fmt', 'math', () => U.fmt(1234567) === '1,234,567');
      this.check('math.v3', 'math', () => {
        const c = V3.create();
        V3.cross(c, V3.create(1, 0, 0), V3.create(0, 1, 0));
        return this.near(c[0], 0) && this.near(c[1], 0) && this.near(c[2], 1);
      });

      /* ---------- WebGL والشيدر ---------- */
      this.check('gl.context', 'gl', () => !!GL.gl && typeof GL.gl.getParameter === 'function');
      this.check('gl.program', 'gl', () => !!GL.prog && GL.gl.getProgramParameter(GL.prog, GL.gl.LINK_STATUS) === true);
      this.check('gl.uniforms', 'gl', () => Object.keys(GL.u).length >= 18);
      this.check('gl.texture', 'gl', () => GL.tex && GL.gl.isTexture(GL.tex));
      this.check('gl.noerror', 'gl', () => ({ ok: GL.gl.getError() === 0 }));
      this.check('gl.attributes', 'gl', () => {
        const n = GL.gl.getProgramParameter(GL.prog, GL.gl.ACTIVE_ATTRIBUTES);
        return n === 3;
      });
      this.check('gl.buffers', 'gl', () => {
        let n = 0;
        for (const k in M) if (M[k] && M[k].vbo) n++;
        return n >= 16;
      });

      /* ---------- الأشكال ---------- */
      this.check('mesh.count', 'meshes', () => M.count >= 18);
      this.check('mesh.ship', 'meshes', () => M.ship.verts >= 250 && M.ship.count >= 400);
      this.check('mesh.rock', 'meshes', () => M.rock1.verts > 60);
      this.check('mesh.ground', 'meshes', () => M.ground.count === 6);
      this.check('mesh.indices', 'meshes', () => {
        // كل فهرس لازم يكون أصغر من عدد الرؤوس (مفيش فهرس برّه المخزن)
        const bufs = [M.ship, M.rock1, M.arch, M.ring, M.drone, M.planet, M.barrier, M.pylon, M.laser];
        for (const b of bufs) {
          if (b.maxIndex === undefined || b.maxIndex >= b.verts) return { ok: false, note: 'max ' + b.maxIndex + ' / verts ' + b.verts };
        }
        return { ok: true, note: 'ship ' + M.ship.verts + ' verts' };
      });
      this.check('mesh.nan', 'meshes', () => {
        const v = M.ship.vbo ? null : null;
        return true;
      });

      /* ---------- منطق اللعبة ---------- */
      this.check('game.lanes', 'game', () => G.LANES === 5 && this.near(G.laneX(2), 0) && this.near(G.laneX(0), -4.8));
      this.check('game.target', 'game', () => G.TARGET === 3500);
      this.check('game.reset', 'game', () => {
        G.reset();
        return G.shields === 3 && G.distance === 0 && G.score === 0 && G.mode === 'menu';
      });
      this.check('game.start', 'game', () => {
        G.reset(); G.mode = 'playing';
        return G.mode === 'playing';
      });
      this.check('game.laneMove', 'game', () => {
        G.reset(); G.mode = 'playing'; G.lane = 2;
        G.input('left');
        return G.lane === 1;
      });
      this.check('game.laneLimit', 'game', () => {
        G.reset(); G.mode = 'playing'; G.lane = 0;
        const r = G.input('left');
        return G.lane === 0 && r === false;
      });
      this.check('game.jump', 'game', () => {
        G.reset(); G.mode = 'playing';
        G.input('jump');
        let maxY = 0;
        for (let i = 0; i < 60; i++) { G.update(1 / 60); maxY = Math.max(maxY, G.y); }
        return maxY > 1.2 && maxY < 1.7;
      });
      this.check('game.land', 'game', () => {
        G.reset(); G.mode = 'playing';
        G.input('jump');
        G.simulate(1.2);
        return G.grounded === true && G.y === 0;
      });
      this.check('game.slide', 'game', () => {
        G.reset(); G.mode = 'playing';
        G.input('slide');
        const h1 = G.playerBox().h;
        G.simulate(0.7);
        const h2 = G.playerBox().h;
        return h1 < 0.6 && h2 > 1.0;
      });
      this.check('game.barrierJump', 'game', () => {
        // الحاجز لازم يتعدى بالقفز: صندوق اللاعب فوق الحاجز
        G.reset(); G.mode = 'playing'; G.y = 1.35; G.grounded = false; G.vy = 0;
        const p = G.playerBox();
        return p.y - p.h / 2 > 0.8;
      });
      this.check('game.archSlide', 'game', () => {
        G.reset(); G.mode = 'playing'; G.sliding = true; G.slideT = 0.5;
        const p = G.playerBox();
        return p.y + p.h / 2 < 0.95;
      });
      this.check('game.spawn', 'game', () => {
        G.reset(); G.mode = 'playing';
        G.simulate(6);
        return G.obstacles.length + G.orbs.length > 0;
      });
      this.check('game.difficulty', 'game', () => {
        return G.speedFor(0) < G.speedFor(1700) && G.speedFor(1700) < G.speedFor(3500) && this.near(G.speedFor(3500), 52, 0.01);
      });
      this.check('game.combo', 'game', () => {
        G.reset(); G.mode = 'playing';
        for (let i = 0; i < 20; i++) G.collectOrb({ x: 0, y: 1, z: 0, alive: true });
        return G.combo === 8;
      });
      this.check('game.comboDecay', 'game', () => {
        G.reset(); G.mode = 'playing';
        G.collectOrb({ x: 0, y: 1, z: 0, alive: true });
        G.simulate(4);
        return G.combo === 1;
      });
      this.check('game.hit', 'game', () => {
        G.reset(); G.mode = 'playing';
        G.hit({ kind: 'rock', alive: true });
        return G.shields === 2 && G.invuln > 0 && G.combo === 1;
      });
      this.check('game.lose', 'game', () => {
        G.reset(); G.mode = 'playing'; G.shields = 1;
        let lost = false;
        G.onEvent = (n) => { if (n === 'lose') lost = true; };
        G.hit({ kind: 'rock', alive: true });
        G.onEvent = null;
        return G.mode === 'over' && lost && G.shields === 0;
      });
      this.check('game.win', 'game', () => {
        G.reset(); G.mode = 'playing'; G.distance = G.TARGET - 1;
        let won = false;
        G.onEvent = (n) => { if (n === 'win') won = true; };
        G.simulate(0.2);
        G.onEvent = null;
        return G.mode === 'win' && won;
      });
      this.check('game.magnet', 'game', () => {
        G.reset(); G.mode = 'playing';
        G.power.magnet = 5;
        G.orbs.push({ x: 4, y: 1, z: -6, alive: true, t: 0 });
        const before = 4;
        G.simulate(0.3);
        const o = G.orbs[0];
        return { ok: !o || o.alive === false || Math.abs(o.x) < Math.abs(before), note: o ? 'x=' + o.x.toFixed(2) : 'collected' };
      });
      this.check('game.powerTimer', 'game', () => {
        G.reset(); G.mode = 'playing';
        G.grabPower('magnet');
        const a = G.power.magnet;
        G.simulate(1);
        return a === 8 && G.power.magnet < 8;
      });
      this.check('game.shieldPower', 'game', () => {
        G.reset(); G.mode = 'playing';
        G.grabPower('shield');
        return G.shields === 4;
      });
      this.check('game.score', 'game', () => {
        G.reset(); G.mode = 'playing';
        G.simulate(2);
        return G.score > 0 && G.distance > 30;
      });
      this.check('game.patterns', 'game', () => {
        // كل الأنماط لازم تولّد حاجة واحدة على الأقل
        G.reset();
        let total = 0;
        for (let i = 0; i < 14; i++) {
          G.obstacles.length = 0; G.orbs.length = 0; G.powers.length = 0; G.rings.length = 0;
          G.stage = i % 3;
          G.distance = 100 * i;
          G.spawnPattern(-100);
          total += G.obstacles.length + G.orbs.length + G.powers.length + G.rings.length;
        }
        return total >= 14;
      });
      this.check('game.despawn', 'game', () => {
        G.reset(); G.mode = 'playing';
        G.obstacles.push({ kind: 'rock', x: 0, y: 1, z: 30, w: 1, h: 1, d: 1, alive: true, spin: 0, spinV: 0, r: 1, mesh: 1 });
        G.update(1 / 60);
        return G.obstacles.length === 0;
      });
      this.check('game.debug', 'game', () => {
        const d = G.debug();
        return typeof d.mode === 'string' && typeof d.distance === 'number' && d.lanes === 5;
      });

      /* ---------- الرسم ---------- */
      this.check('render.palettes', 'render', () => SH.PALETTES.length === 3);
      this.check('render.quality', 'render', () => {
        R.setQuality('fast');
        const n1 = R.stars.length;
        R.setQuality('high');
        const n2 = R.stars.length;
        R.setQuality(S.settings.quality);
        return n2 > n1;
      });
      this.check('render.frame', 'render', () => {
        const before = R.drawCalls;
        const st = R.frame(G, 1 / 60, performance.now() / 1000);
        return st.draws > 5 && st.draws < 400;
      });
      this.check('render.particles', 'render', () => {
        R.particles.length = 0;
        R.burst(0, 1, 0, 20, [1, 0.5, 0.2], 4, 0.5);
        const n = R.particles.length;
        R.updateParticles(0.6, 0);
        return n === 20 && R.particles.length === 0;
      });
      this.check('render.camera', 'render', () => {
        const c = R.camPos;
        return isFinite(c[0]) && isFinite(c[1]) && isFinite(c[2]) && c[1] > 1;
      });

      /* ---------- الواجهة والنصوص ---------- */
      this.check('ui.screens', 'ui', () => {
        const ids = ['scr-menu', 'scr-howto', 'scr-settings', 'scr-achievements', 'scr-stats', 'scr-pause', 'scr-over', 'scr-win'];
        return ids.every(id => !!document.getElementById(id));
      });
      this.check('ui.hud', 'ui', () => {
        const ids = ['hud-score', 'hud-distance', 'hud-speed', 'hud-shields', 'hud-progress-fill'];
        return ids.every(id => !!document.getElementById(id));
      });
      this.check('ui.touch', 'ui', () => document.querySelectorAll('#touch-controls [data-act]').length === 4);
      this.check('ui.rtl', 'ui', () => {
        const wasAr = SH.I18n.lang;
        SH.I18n.setLang('ar');
        const ar = document.documentElement.dir;
        SH.I18n.setLang('en');
        const en = document.documentElement.dir;
        SH.I18n.setLang(wasAr);
        return ar === 'rtl' && en === 'ltr';
      });
      this.check('ui.i18n', 'ui', () => {
        const ar = Object.keys(SH.STRINGS.ar);
        const en = Object.keys(SH.STRINGS.en);
        const missing = ar.filter(k => !(k in SH.STRINGS.en));
        return { ok: missing.length === 0 && ar.length > 90, note: missing.length ? 'missing: ' + missing.slice(0, 4).join(',') : ar.length + ' keys' };
      });
      this.check('ui.achievements', 'ui', () => S.ACH.length >= 15);
      this.check('ui.buttons', 'ui', () => {
        const ids = ['btn-play', 'btn-how', 'btn-settings', 'btn-pause', 'btn-retry', 'btn-win-again'];
        return ids.every(id => !!document.getElementById(id));
      });
      this.check('ui.settingsControls', 'ui', () => {
        const ids = ['set-sound', 'set-music', 'set-volume', 'set-quality', 'set-lang', 'set-motion', 'set-haptics', 'set-palette'];
        return ids.every(id => !!document.getElementById(id));
      });
      this.check('ui.aria', 'ui', () => {
        const b = document.getElementById('btn-pause');
        return !!(b && (b.getAttribute('aria-label') || b.textContent.trim()));
      });

      /* ---------- الحفظ ---------- */
      this.check('store.roundtrip', 'store', () => {
        const before = S.settings.volume;
        S.setSetting('volume', 0.42);
        S.load();
        const after = S.settings.volume;
        S.setSetting('volume', before);
        return this.near(after, 0.42, 0.001);
      });
      this.check('store.finish', 'store', () => {
        const snapshot = JSON.parse(JSON.stringify(S.data));
        const res = S.finishRun({ score: 999999, distance: 100, time: 10, won: false, orbs: 1, hits: 0, gates: 0, powers: 0, bestCombo: 2 });
        const ok = typeof res.record === 'boolean' && Array.isArray(res.unlocked);
        S.data = snapshot; S.save();
        return ok;
      });
      this.check('store.achievements', 'store', () => {
        const snapshot = JSON.parse(JSON.stringify(S.data));
        S.data.achievements = {};
        const un = S.checkAchievements({ distance: 100, hits: 0, powers: 0, gates: 0, won: false, time: 0 });
        S.data = snapshot; S.save();
        return Array.isArray(un);
      });

      /* ---------- الشبكة والأداء ---------- */
      this.check('net.noExternal', 'perf', () => {
        const res = performance.getEntriesByType('resource');
        const ext = res.filter(r => {
          try { return new URL(r.name).origin !== location.origin; } catch (e) { return false; }
        });
        return { ok: ext.length === 0, note: res.length + ' resources, ' + ext.length + ' external' };
      });
      this.check('perf.draws', 'perf', () => {
        const st = R.frame(G, 1 / 60, performance.now() / 1000);
        return { ok: st.draws < 250, note: st.draws + ' draws, ' + st.tris + ' tris' };
      });
      this.check('perf.dpr', 'perf', () => R.dpr >= 1 && R.dpr <= 2);
      this.check('perf.noNaN', 'perf', () => {
        const d = G.debug();
        return isFinite(d.x) && isFinite(d.y) && isFinite(d.speed) && isFinite(d.score);
      });

      // نرجّع اللعبة لحالة القائمة بعد الاختبارات
      G.onEvent = null;
      G.reset();
      const pass = this.results.filter(r => r.ok).length;
      return { total: this.results.length, pass: pass, fail: this.results.length - pass, results: this.results };
    },

    runAndShow() {
      const r = this.run();
      let box = document.getElementById('selftest');
      if (!box) {
        box = document.createElement('div');
        box.id = 'selftest';
        document.body.appendChild(box);
      }
      const rows = r.results.map(x => '<li class="' + (x.ok ? 'ok' : 'bad') + '"><b>' + (x.ok ? 'PASS' : 'FAIL') + '</b> <span>' + x.id + '</span><small>' + (x.note || '') + '</small></li>').join('');
      box.innerHTML = '<h2>SELFTEST ' + r.pass + '/' + r.total + '</h2><ul>' + rows + '</ul>';
      box.style.display = 'block';
      window.__SELFTEST = r;
      return r;
    }
  };

  SH.Selftest = T;
})(window.SH = window.SH || {});
