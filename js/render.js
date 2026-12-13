/* ============================================================
   شهاب — render.js
   الرسم فقط: الكاميرا، السماء، النجوم، الأرض، العقبات، اللاعب،
   الجزيئات. الملف ده بيقرأ حالة اللعبة ومبيعدّلهاش.
   ============================================================ */
(function (SH) {
  'use strict';

  const M4 = SH.M4, U = SH.U;

  /* لوحات الألوان لكل مرحلة */
  const PALETTES = [
    { // حزام الكويكبات
      skyTop: [0.02, 0.03, 0.10], skyBottom: [0.10, 0.05, 0.24], accent: [0.35, 0.22, 0.85],
      fog: [0.04, 0.04, 0.11], ground: [0.07, 0.08, 0.13], rock: [0.55, 0.60, 0.76],
      orb: [0.35, 1.0, 0.85], side: [0.20, 0.95, 1.0]
    },
    { // السديم البنفسجي
      skyTop: [0.05, 0.02, 0.13], skyBottom: [0.22, 0.05, 0.32], accent: [0.78, 0.25, 0.95],
      fog: [0.09, 0.03, 0.16], ground: [0.10, 0.05, 0.15], rock: [0.62, 0.50, 0.78],
      orb: [1.0, 0.75, 0.35], side: [0.85, 0.45, 1.0]
    },
    { // طريق الشمس
      skyTop: [0.09, 0.02, 0.05], skyBottom: [0.38, 0.13, 0.06], accent: [1.0, 0.45, 0.16],
      fog: [0.16, 0.05, 0.04], ground: [0.16, 0.08, 0.05], rock: [0.78, 0.48, 0.36],
      orb: [1.0, 0.95, 0.45], side: [1.0, 0.65, 0.25]
    }
  ];

  const QUALITY = {
    high: { dpr: 2.0, stars: 110, particles: 420, pylons: 18, nebula: 6, shadows: true },
    balanced: { dpr: 1.5, stars: 70, particles: 240, pylons: 14, nebula: 4, shadows: true },
    fast: { dpr: 1.0, stars: 34, particles: 110, pylons: 8, nebula: 2, shadows: false }
  };

  const R = {
    w: 0, h: 0, dpr: 1, quality: 'balanced',
    pal: null, palTarget: null,
    stars: [], nebula: [],
    particles: [],
    camPos: new Float32Array(3), camTarget: new Float32Array(3), up: new Float32Array([0, 1, 0]),
    fov: 62, speedNorm: 0,
    drawCalls: 0, tris: 0, particleCount: 0,
    trailTimer: 0, speedLineTimer: 0,
    model: null, tmp: null, tint: new Float32Array(3), emissive: new Float32Array(3),

    init() {
      this.pal = this.makePal(PALETTES[0]);
      this.palTarget = this.makePal(PALETTES[0]);
      this.model = M4.create();
      this.tmp = M4.create();
      this.buildStars();
      this.particles.length = 0;
    },

    makePal(src) {
      return {
        skyTop: new Float32Array(src.skyTop), skyBottom: new Float32Array(src.skyBottom),
        accent: new Float32Array(src.accent), fog: new Float32Array(src.fog),
        ground: new Float32Array(src.ground), rock: new Float32Array(src.rock),
        orb: new Float32Array(src.orb), side: new Float32Array(src.side)
      };
    },

    setQuality(q) { this.quality = QUALITY[q] ? q : 'balanced'; this.buildStars(); },
    get q() { return QUALITY[this.quality] || QUALITY.balanced; },

    buildStars() {
      const n = this.q.stars;
      this.stars.length = 0;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const rad = 70 + Math.random() * 130;
        this.stars.push({
          x: Math.cos(a) * rad,
          y: 4 + Math.random() * 90,
          z: -20 - Math.random() * 380,
          s: 0.35 + Math.random() * 1.5,
          ph: Math.random() * 6.28,
          c: Math.random() < 0.25 ? 1 : 0
        });
      }
      this.nebula.length = 0;
      const nb = this.q.nebula;
      for (let i = 0; i < nb; i++) {
        this.nebula.push({
          x: (Math.random() - 0.5) * 260,
          y: 20 + Math.random() * 70,
          z: -180 - Math.random() * 220,
          s: 60 + Math.random() * 90,
          c: [0.25 + Math.random() * 0.4, 0.12 + Math.random() * 0.2, 0.5 + Math.random() * 0.4],
          ph: Math.random() * 6.28
        });
      }
    },

    resize(w, h) {
      this.w = w; this.h = h;
      const qd = this.q.dpr;
      const cap = Math.min(qd, window.devicePixelRatio || 1);
      this.dpr = Math.max(1, Math.min(cap, 2));
      SH.GL.resize(w, h, this.dpr);
    },

    /* ---------------- الجزيئات ---------------- */
    spawn(kind, x, y, z, opt) {
      const max = this.q.particles;
      if (this.particles.length >= max) this.particles.shift();
      const o = opt || {};
      const p = {
        kind: kind, x: x, y: y, z: z,
        vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0,
        life: o.life || 0.7, max: o.life || 0.7,
        size: o.size || 0.5, grow: o.grow || 0,
        r: o.r === undefined ? 1 : o.r, g: o.g === undefined ? 1 : o.g, b: o.b === undefined ? 1 : o.b,
        drag: o.drag === undefined ? 2.2 : o.drag, grav: o.grav || 0
      };
      this.particles.push(p);
      return p;
    },

    burst(x, y, z, n, color, speed, life) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const e = (Math.random() - 0.3) * 1.6;
        const sp = speed * (0.4 + Math.random() * 0.9);
        this.spawn('spark', x, y, z, {
          vx: Math.cos(a) * sp, vy: e * sp, vz: Math.sin(a) * sp * 0.7,
          life: life || 0.6, size: 0.32 + Math.random() * 0.4,
          r: color[0], g: color[1], b: color[2], drag: 2.6, grav: -6
        });
      }
    },

    updateParticles(dt, gameSpeed) {
      const ps = this.particles;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.life -= dt;
        if (p.life <= 0) { ps.splice(i, 1); continue; }
        const d = Math.exp(-p.drag * dt);
        p.vx *= d; p.vy *= d; p.vz *= d;
        p.vy += p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt + gameSpeed * dt * (p.kind === 'trail' ? 1 : 0.85);
        p.size += p.grow * dt;
      }
      this.particleCount = ps.length;
    },

    /* ---------------- الإطار ---------------- */
    frame(game, dt, time) {
      const GL = SH.GL, M = SH.Meshes;
      this.drawCalls = 0;
      const speedNorm = U.clamp((game.speed - 18) / 36, 0, 1);
      this.speedNorm = speedNorm;

      // لوحة الألوان بتتنقل بنعومة بين المراحل
      this.palTarget = this.makePal(PALETTES[game.stage] || PALETTES[0]);
      for (const k in this.pal) {
        for (let i = 0; i < 3; i++) this.pal[k][i] = U.damp(this.pal[k][i], this.palTarget[k][i], 2.2, dt);
      }
      const pal = this.pal;

      // الكاميرا
      const shake = game.shake;
      const sx = (Math.random() - 0.5) * shake * 0.9;
      const sy = (Math.random() - 0.5) * shake * 0.7;
      const eyeY = 3.15 + game.y * 0.42 + (game.sliding ? -0.3 : 0);
      this.camPos[0] = game.x * 0.5 + sx;
      this.camPos[1] = eyeY + sy;
      this.camPos[2] = 7.1 - speedNorm * 0.7;
      this.camTarget[0] = game.x * 0.8;
      this.camTarget[1] = 1.15 + game.y * 0.55;
      this.camTarget[2] = -20;
      const roll = -game.bank * 0.35;
      this.up[0] = Math.sin(roll); this.up[1] = Math.cos(roll); this.up[2] = 0;

      this.fov = 62 + speedNorm * 20;
      const aspect = this.w / Math.max(1, this.h);
      M4.perspective(GL.proj, U.toRad(this.fov), aspect, 0.1, 520);
      M4.lookAt(GL.view, this.camPos, this.camTarget, this.up);

      this.fogColor = this.fogColor || new Float32Array(3);
      for (let i = 0; i < 3; i++) this.fogColor[i] = pal.skyBottom[i] * 0.55 + pal.fog[i] * 0.45;
      GL.clear(this.fogColor[0] * 0.6, this.fogColor[1] * 0.6, this.fogColor[2] * 0.6);
      GL.setCommon({
        camPos: this.camPos,
        lightDir: new Float32Array([0.32, 0.86, 0.38]),
        fogColor: this.fogColor, skyTop: pal.skyTop, skyBottom: pal.skyBottom, skyAccent: pal.accent,
        fogDensity: 0.0085 + speedNorm * 0.0016,
        time: time, laneWidth: SH.Game.LANE_W, scroll: game.distance, progress: U.clamp(game.distance / SH.Game.TARGET, 0, 1)
      });

      // 1) السماء (مربع ملء الشاشة)
      const gl = GL.gl;
      gl.disable(gl.CULL_FACE);
      GL.draw(M.sky, M4.identity(this.model), 6, [1, 1, 1], [0, 0, 0], 0, 1);
      gl.enable(gl.CULL_FACE);

      // 2) السديم والنجوم (دفعة جمعية واحدة)
      GL.beginBatch(GL.glow);
      for (let i = 0; i < this.nebula.length; i++) {
        const n = this.nebula[i];
        const tw = 0.5 + 0.5 * Math.sin(time * 0.35 + n.ph);
        GL.push(GL.glow, n.x, n.y, n.z, n.s, n.c[0], n.c[1], n.c[2], 0.16 + tw * 0.08);
      }
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const tw = 0.55 + 0.45 * Math.sin(time * 2.2 + s.ph);
        const z = s.z + ((game.distance * 0.35) % 380);
        const zz = z > 20 ? z - 400 : z;
        GL.push(GL.glow, s.x, s.y, zz, s.s * (0.8 + tw * 0.5),
          s.c ? 0.75 : 0.85, s.c ? 0.85 : 0.95, 1.0, 0.35 + tw * 0.45);
      }
      // ذيل الشهاب (خلف اللاعب)
      const trailN = 10;
      for (let i = 0; i < trailN; i++) {
        const k = i / trailN;
        GL.push(GL.glow, game.x * 0.9, game.y + 0.42 + k * 0.1, 1.1 + k * 3.6,
          0.75 - k * 0.5, 1.0 - k * 0.55, 0.75 - k * 0.4, 0.25 * (1 - k), 0.32 * (1 - k) * (0.6 + speedNorm));
      }
      GL.flushBatch(GL.glow, true);

      // 3) الكوكب البعيد + حلقته
      const planetX = -58, planetY = 40, planetZ = -155;
      M4.compose(this.model, planetX, planetY, planetZ, 0.2, time * 0.05, 0.1, 22, 22, 22);
      GL.draw(M.planet, this.model, 0, [0.62, 0.52, 0.92], pal.accent, 0.55, 1);
      M4.compose(this.model, planetX, planetY, planetZ, 1.15, time * 0.08, 0.2, 34, 34, 34);
      GL.draw(M.ring, this.model, 2, [0.75, 0.65, 0.95], pal.accent, 0.9, 1);

      // 4) الأرضية
      M4.identity(this.model);
      GL.draw(M.ground, this.model, 1, pal.ground, [0, 0, 0], 0, 1);

      // 5) أعمدة الضوء على الجانبين
      const pylonGap = 22;
      const nP = this.q.pylons;
      const scroll = game.distance % pylonGap;
      for (let i = 0; i < nP; i++) {
        const z = -i * pylonGap + scroll + 10;
        for (const side of [-1, 1]) {
          M4.compose(this.model, side * 7.6, 0, z, 0, 0, 0, 1, 1, 1);
          GL.draw(M.pylon, this.model, 2, pal.side, pal.side, 0.55, 1);
        }
      }

      // 6) العقبات
      const obs = game.obstacles;
      for (let i = 0; i < obs.length; i++) {
        const o = obs[i];
        if (o.z > 14 || o.z < -240) continue;
        if (o.kind === 'rock') {
          const mesh = o.mesh === 1 ? M.rock1 : (o.mesh === 2 ? M.rock2 : M.rock3);
          M4.compose(this.model, o.x, o.y, o.z, o.spin * 0.4, o.spin, o.spin * 0.2, o.r, o.r, o.r);
          GL.draw(mesh, this.model, 0, pal.rock, pal.accent, 0.12, 1);
          if (o.z > -80) this.addGlow(o.x, o.y + 0.2, o.z, o.r * 2.6, pal.accent[0], pal.accent[1], pal.accent[2], 0.16);
        } else if (o.kind === 'barrier') {
          M4.compose(this.model, o.x, 0, o.z, 0, 0, 0, 1, 1, 1);
          GL.draw(M.barrier, this.model, 0, [1, 1, 1], [0.1, 0.9, 1.0], 0.9, 1);
        } else if (o.kind === 'arch') {
          M4.compose(this.model, 0, 0, o.z, 0, 0, 0, 1, 1, 1);
          GL.draw(M.arch, this.model, 0, [1, 1, 1], [1.0, 0.45, 0.2], 0.8, 1);
        } else if (o.kind === 'drone') {
          M4.compose(this.model, o.x, o.y, o.z, 0, Math.sin(time * 2 + o.phase) * 0.25, 0, 1, 1, 1);
          GL.draw(M.drone, this.model, 0, [1, 1, 1], [1.0, 0.2, 0.3], 0.7, 1);
          this.addGlow(o.x, o.y, o.z, 2.2, 1.0, 0.2, 0.3, 0.2);
        } else if (o.kind === 'laser') {
          const on = o.active !== false;
          M4.compose(this.model, 0, 0, o.z, 0, 0, 0, 1, 1, 1);
          GL.draw(M.laser, this.model, 2, on ? [1, 0.15, 0.3] : [0.25, 0.1, 0.15], [1, 0.15, 0.3], on ? 1.6 : 0.1, 1);
          if (on) this.addGlow(0, 1.35, o.z, 5.5, 1.0, 0.2, 0.35, 0.16);
        }
      }

      // 7) الحلقات
      for (let i = 0; i < game.rings.length; i++) {
        const o = game.rings[i];
        if (o.z > 14 || o.z < -240) continue;
        M4.compose(this.model, o.x, o.y, o.z, 0, o.spin, 0, o.r, o.r, o.r);
        GL.draw(M.ring, this.model, 2, [0.4, 1.0, 0.9], [0.4, 1.0, 0.9], 1.4, 1);
        this.addGlow(o.x, o.y, o.z, o.r * 3.2, 0.4, 1.0, 0.9, 0.13);
      }

      // 8) كرات التراب النجمي
      for (let i = 0; i < game.orbs.length; i++) {
        const o = game.orbs[i];
        if (o.z > 14 || o.z < -200) continue;
        const bob = Math.sin(time * 3 + o.t) * 0.12;
        M4.compose(this.model, o.x, o.y + bob, o.z, 0, time * 2 + o.t, 0, 0.34, 0.34, 0.34);
        GL.draw(M.sphereLow, this.model, 2, pal.orb, pal.orb, 1.5, 1);
        this.addGlow(o.x, o.y + bob, o.z, 1.9, pal.orb[0], pal.orb[1], pal.orb[2], 0.5);
      }

      // 9) الباور أب
      for (let i = 0; i < game.powers.length; i++) {
        const o = game.powers[i];
        if (o.z > 14 || o.z < -200) continue;
        const col = this.powerColor(o.type);
        M4.compose(this.model, o.x, o.y + Math.sin(time * 2.4 + o.t) * 0.18, o.z, time * 1.2, time * 2.4, 0, 0.5, 0.5, 0.5);
        GL.draw(M.octa, this.model, 2, col, col, 1.7, 1);
        this.addGlow(o.x, o.y, o.z, 3.0, col[0], col[1], col[2], 0.42);
      }

      // 10) اللاعب
      const py = game.y;
      const px = game.x;
      M4.compose(this.model, px, py + 0.42, 0, game.pitch, -game.bank * 0.5, game.bank * 0.9, 1.15, 1.15, 1.15);
      GL.draw(M.ship, this.model, 0, [1, 1, 1], [0.25, 0.8, 1.0], 0.55, 1);
      // وهج المقدمة
      this.addGlow(px, py + 0.45, -1.7, 1.2, 0.7, 0.95, 1.0, 0.45);
      // وهج المحرك
      this.addGlow(px - 0.34, py + 0.4, 1.35, 1.5 + speedNorm * 0.7, 1.0, 0.6, 0.2, 0.55);
      this.addGlow(px + 0.34, py + 0.4, 1.35, 1.5 + speedNorm * 0.7, 1.0, 0.6, 0.2, 0.55);
      // هالة حول الشهاب
      if (game.invuln > 0) {
        const a = 0.25 + 0.25 * Math.sin(time * 22);
        this.addGlow(px, py + 0.5, 0, 4.2, 1.0, 0.35, 0.35, a);
      }
      if (game.power.ghost > 0) {
        this.addGlow(px, py + 0.5, 0, 4.6, 0.4, 1.0, 0.9, 0.3 + 0.15 * Math.sin(time * 9));
      }

      // 10.5) شمس بعيدة في المرحلة الأخيرة
      if (game.stage >= 2) {
        this.addGlow(0, 26, -230, 120, 1.0, 0.55, 0.18, 0.45);
        this.addGlow(0, 26, -230, 60, 1.0, 0.85, 0.5, 0.55);
      }

      // 11) الجزيئات + خطوط السرعة
      this.emitTrail(game, dt, time);
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const k = p.life / p.max;
        GL.push(GL.glow, p.x, p.y, p.z, p.size * (0.4 + k * 0.9), p.r, p.g, p.b, k * 0.85);
      }
      if (speedNorm > 0.25) {
        const n = Math.floor(speedNorm * 16);
        for (let i = 0; i < n; i++) {
          const side = i % 2 ? 1 : -1;
          const t = (time * 1.9 + i * 0.37) % 1;
          const z = 6 - t * 60;
          const x = side * (6 + Math.random() * 5);
          GL.push(GL.glow, x, 0.6 + Math.random() * 3, z, 1.6, 0.6, 0.85, 1.0, 0.10 * (1 - t));
        }
      }
      GL.flushBatch(GL.glow, true);

      // 12) الظلال
      if (this.q.shadows) {
        const gl2 = GL.gl;
        GL.shadowQuad(M.shadow, px, 0, 1.3, 1.7, 0.5 * (1 - U.clamp(py * 0.4, 0, 0.7)));
        for (let i = 0; i < obs.length; i++) {
          const o = obs[i];
          if (o.z > -30 && o.z < 8 && o.kind !== 'laser' && o.kind !== 'arch') {
            GL.shadowQuad(M.shadow, o.x, o.z, o.w * 0.55, o.d * 0.8, 0.34);
          }
        }
      }

      this.drawCalls = GL.drawCalls;
      this.tris = GL.tris;
      return { draws: this.drawCalls, tris: Math.round(this.tris), particles: this.particles.length };
    },

    addGlow(x, y, z, size, r, g, b, a) {
      SH.GL.push(SH.GL.glow, x, y, z, size, r, g, b, a);
    },

    powerColor(type) {
      switch (type) {
        case 'magnet': return [0.35, 0.9, 1.0];
        case 'slow': return [0.65, 0.45, 1.0];
        case 'x2': return [1.0, 0.85, 0.25];
        case 'shield': return [0.3, 1.0, 0.55];
        case 'ghost': return [1.0, 0.45, 0.85];
        default: return [1, 1, 1];
      }
    },

    emitTrail(game, dt, time) {
      if (game.mode !== 'playing') return;
      this.trailTimer -= dt;
      const rate = 0.035 / (0.4 + this.speedNorm);
      while (this.trailTimer <= 0) {
        this.trailTimer += rate;
        for (const s of [-0.34, 0.34]) {
          this.spawn('trail', game.x + s, game.y + 0.4, 1.4, {
            vx: (Math.random() - 0.5) * 0.6, vy: 0.4 + Math.random() * 0.5, vz: 2.5 + Math.random() * 3,
            life: 0.42, size: 0.45, r: 1.0, g: 0.62, b: 0.22, drag: 1.4
          });
        }
      }
    },

    /* انفجار عند الالتقاط / الضربة / البوابة */
    fx(kind, x, y, z, color) {
      if (kind === 'pickup') this.burst(x, y, z, 8, color || [0.4, 1.0, 0.9], 3.2, 0.45);
      else if (kind === 'hit') {
        this.burst(x, y, z, 26, color || [1.0, 0.45, 0.2], 7.5, 0.8);
        this.spawn('shock', x, y, z, { life: 0.5, size: 1.0, grow: 16, r: 1, g: 0.5, b: 0.2 });
      } else if (kind === 'gate') {
        this.burst(x, y, z, 18, color || [0.4, 1.0, 0.9], 5, 0.7);
        this.spawn('shock', x, y, z, { life: 0.6, size: 1.2, grow: 20, r: 0.4, g: 1.0, b: 0.9 });
      } else if (kind === 'power') {
        this.burst(x, y, z, 14, color || [1, 0.9, 0.4], 4, 0.6);
      }
    }
  };

  SH.Render = R;
  SH.PALETTES = PALETTES;
})(window.SH = window.SH || {});
