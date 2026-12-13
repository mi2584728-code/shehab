/* ============================================================
   شهاب — game.js
   منطق اللعبة فقط: الحارات، القفز، الانزلاق، التصادم، التوليد، النقاط.
   الملف ده مبيعرفش حاجة عن WebGL ولا عن الـ DOM — بيبعت أحداث بس.
   ============================================================ */
(function (SH) {
  'use strict';

  const LANES = 5;
  const LANE_W = 2.4;
  const TARGET = 3500;          // المسافة المطلوبة للفوز
  const SPAWN_Z = -195;         // مكان توليد العقبات
  const DESPAWN_Z = 18;
  const GRAVITY = 30;
  const JUMP_V = 9.2;           // ارتفاع أقصى ≈ 1.4 متر
  const SLIDE_TIME = 0.55;
  const PLAYER_H = 1.1;
  const SLIDE_H = 0.45;
  const PLAYER_W = 0.9;
  const PLAYER_D = 1.7;
  const COMBO_MAX = 8;
  const COMBO_TIME = 3.2;
  const MAX_SHIELDS = 5;

  function laneX(lane) { return (lane - (LANES - 1) / 2) * LANE_W; }

  const G = {
    LANES, LANE_W, TARGET, laneX,
    mode: 'menu',           // menu | playing | paused | over | win
    time: 0, distance: 0, speed: 20, targetSpeed: 20, score: 0,
    combo: 1, comboTime: 0, bestCombo: 1,
    shields: 3, invuln: 0, hitFlash: 0, shake: 0, shakeT: 0,
    lane: 2, x: 0, vx: 0, y: 0, vy: 0, grounded: true,
    sliding: false, slideT: 0, bank: 0, pitch: 0,
    obstacles: [], orbs: [], powers: [], rings: [],
    spawnAt: 60, stage: 0,
    power: { magnet: 0, slow: 0, x2: 0, ghost: 0 },
    run: { hits: 0, orbs: 0, gates: 0, jumps: 0, slides: 0, powers: 0 },
    events: [],
    onEvent: null,
    seed: 1,
    rngState: 12345,

    /* عشوائية قابلة للتكرار عشان الاختبارات تبقى ثابتة */
    rand() {
      this.rngState = (this.rngState * 1103515245 + 12345) & 0x7fffffff;
      return this.rngState / 0x7fffffff;
    },
    randInt(a, b) { return a + Math.floor(this.rand() * (b - a + 1)); },
    pick(arr) { return arr[Math.floor(this.rand() * arr.length)]; },

    emit(name, data) {
      this.events.push({ name: name, data: data || null });
      if (this.onEvent) this.onEvent(name, data);
    },

    reset() {
      this.mode = 'menu';
      this.time = 0; this.distance = 0; this.speed = 20; this.targetSpeed = 20;
      this.score = 0; this.combo = 1; this.comboTime = 0; this.bestCombo = 1;
      this.shields = 3; this.invuln = 0; this.hitFlash = 0; this.shake = 0;
      this.lane = 2; this.x = 0; this.vx = 0; this.y = 0; this.vy = 0;
      this.grounded = true; this.sliding = false; this.slideT = 0;
      this.obstacles.length = 0; this.orbs.length = 0; this.powers.length = 0; this.rings.length = 0;
      this.spawnAt = 70; this.stage = 0;
      this.power.magnet = 0; this.power.slow = 0; this.power.x2 = 0; this.power.ghost = 0;
      this.run = { hits: 0, orbs: 0, gates: 0, jumps: 0, slides: 0, powers: 0 };
      this.events.length = 0;
    },

    start() {
      this.reset();
      this.mode = 'playing';
      this.rngState = (Date.now() % 2147483647) || 12345;
      this.emit('start', null);
    },

    pause() { if (this.mode === 'playing') { this.mode = 'paused'; this.emit('pause', null); } },
    resume() { if (this.mode === 'paused') { this.mode = 'playing'; this.emit('resume', null); } },
    toMenu() { this.mode = 'menu'; this.emit('menu', null); },

    /* ------------------------------ الإدخال ------------------------------ */
    input(action) {
      if (this.mode !== 'playing') return false;
      switch (action) {
        case 'left':
          if (this.lane > 0) { this.lane--; this.emit('lane', this.lane); return true; }
          return false;
        case 'right':
          if (this.lane < LANES - 1) { this.lane++; this.emit('lane', this.lane); return true; }
          return false;
        case 'jump':
          if (this.grounded) {
            this.vy = JUMP_V;
            this.grounded = false;
            this.sliding = false;
            this.slideT = 0;
            this.run.jumps++;
            this.emit('jump', null);
            return true;
          }
          return false;
        case 'slide':
          if (this.grounded) {
            this.sliding = true;
            this.slideT = SLIDE_TIME;
            this.run.slides++;
            this.emit('slide', null);
            return true;
          }
          // في الهوا: نزول سريع
          if (this.vy > -18) { this.vy = -18; this.emit('dive', null); }
          return true;
        default: return false;
      }
    },

    /* ------------------------------ التوليد ------------------------------ */
    difficulty() {
      return SH.U.clamp(this.distance / TARGET, 0, 1);
    },

    speedFor(distance) {
      const t = SH.U.clamp(distance / TARGET, 0, 1);
      return 20 + 32 * Math.pow(t, 0.85);
    },

    addRock(lane, z, size) {
      const s = size || SH.U.rand(0.85, 1.25);
      this.obstacles.push({
        kind: 'rock', lane: lane, x: laneX(lane), y: 0.85 * s, z: z,
        w: 1.5 * s, h: 1.7 * s, d: 1.5 * s, r: s, spin: this.rand() * 6.28,
        spinV: SH.U.rand(-0.6, 0.6), mesh: 1 + (this.randInt(0, 2)), alive: true
      });
    },
    addBarrier(z, lanes) {
      const list = lanes || [0, 1, 2, 3, 4];
      for (let i = 0; i < list.length; i++) {
        this.obstacles.push({
          kind: 'barrier', lane: list[i], x: laneX(list[i]), y: 0.4, z: z,
          w: LANE_W * 0.92, h: 0.8, d: 0.5, alive: true
        });
      }
    },
    addArch(z) {
      this.obstacles.push({
        kind: 'arch', lane: 2, x: 0, y: 1.2, z: z,
        w: LANE_W * LANES, h: 0.55, d: 0.42, alive: true
      });
    },
    addDrone(lane, z, dir) {
      this.obstacles.push({
        kind: 'drone', lane: lane, x: laneX(lane), y: 1.05, z: z,
        w: 1.0, h: 0.9, d: 1.0, alive: true,
        drift: dir || (this.rand() < 0.5 ? -1 : 1), phase: this.rand() * 6.28, baseX: laneX(lane)
      });
    },
    addLaser(z) {
      this.obstacles.push({
        kind: 'laser', lane: 2, x: 0, y: 1.35, z: z,
        w: LANE_W * LANES, h: 1.2, d: 0.24, alive: true,
        phase: this.rand() * 6.28
      });
    },
    addOrb(lane, z, y) {
      this.orbs.push({ lane: lane, x: laneX(lane), y: y === undefined ? 1.0 : y, z: z, alive: true, t: this.rand() * 6.28 });
    },
    addPower(type, lane, z) {
      this.powers.push({ type: type, lane: lane, x: laneX(lane), y: 1.15, z: z, alive: true, t: 0 });
    },
    addRing(lane, z) {
      this.rings.push({ lane: lane, x: laneX(lane), y: 1.35, z: z, alive: true, r: 1.5, spin: 0 });
    },

    /* 14 نمط توليد — كل نمط بيرجّع طوله بالمتر */
    spawnPattern(z) {
      const d = this.difficulty();
      const stage = this.stage;
      const easy = d < 0.22;
      const pool = easy ? [0, 1, 2, 3, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
      const kind = this.pick(pool);
      const openLane = () => this.randInt(0, LANES - 1);
      switch (kind) {
        case 0: { // صخرة واحدة
          this.addRock(openLane(), z);
          return 22;
        }
        case 1: { // صخرتين في حارتين مختلفتين
          const a = openLane();
          let b = openLane();
          let guard = 0;
          while (b === a && guard++ < 12) b = openLane();
          this.addRock(a, z);
          this.addRock(b, z + SH.U.rand(-2, 2));
          return 26;
        }
        case 2: { // حاجز منخفض بعرض الطريق (قفز)
          this.addBarrier(z);
          for (let i = 0; i < 3; i++) this.addOrb(2, z - 8 - i * 5, 1.5);
          return 30;
        }
        case 3: { // بوابة عالية بعرض الطريق (انزلاق)
          this.addArch(z);
          for (let i = 0; i < 3; i++) this.addOrb(2, z - 9 - i * 5, 0.8);
          return 30;
        }
        case 4: { // زجزاج
          const a = openLane();
          this.addRock(a, z);
          const b = a < 2 ? a + 1 : a - 1;
          this.addRock(b, z - 18);
          return 40;
        }
        case 5: { // درون متحرك
          this.addDrone(openLane(), z, this.rand() < 0.5 ? -1 : 1);
          return 26;
        }
        case 6: { // ممر: 3 حارات مسدودة و2 مفتوحة جنب بعض
          const start = this.randInt(0, 2);
          const blocked = [0, 1, 2, 3, 4].filter(l => l < start || l > start + 1);
          blocked.forEach(l => this.addRock(l, z));
          this.addOrb(start, z - 6, 1.0);
          this.addOrb(start + 1, z - 6, 1.0);
          return 34;
        }
        case 7: { // حاجز + صخرة
          const l = openLane();
          this.addBarrier(z, [l, (l + 1) % LANES]);
          this.addRock((l + 2) % LANES, z - 16);
          return 40;
        }
        case 8: { // خط تراب نجمي
          const l = openLane();
          for (let i = 0; i < 5; i++) this.addOrb(l, z - i * 4.5, 1.0);
          if (this.rand() < 0.4) this.addRock((l + 2) % LANES, z - 10);
          return 28;
        }
        case 9: { // صخرتين على الطرفين + بوابة في النص
          this.addRock(0, z);
          this.addRock(4, z);
          this.addArch(z - 12);
          return 40;
        }
        case 10: { // بوابة ليزر
          this.addLaser(z);
          return 30;
        }
        case 11: { // قوس تراب نجمي فوق قفزة
          this.addBarrier(z);
          for (let i = 0; i < 5; i++) {
            const t = i / 4;
            this.addOrb(2, z - 6 - i * 3.2, 0.9 + Math.sin(t * Math.PI) * 1.2);
          }
          return 34;
        }
        case 12: { // باور أب مجاني
          const l = openLane();
          const types = ['magnet', 'slow', 'x2', 'shield', 'ghost'];
          this.addPower(this.pick(types), l, z);
          if (stage >= 1) this.addRock((l + 2) % LANES, z - 14);
          return 30;
        }
        default: { // بوابة حلقة (مكافأة) + صخرة
          this.addRing(openLane(), z);
          this.addRock(openLane(), z - 18);
          return 40;
        }
      }
    },

    /* ------------------------------ التحديث ------------------------------ */
    update(dt) {
      if (this.mode !== 'playing') return;
      const slowK = this.power.slow > 0 ? 0.55 : 1;
      const sdt = dt * slowK;
      this.time += dt;

      // السرعة
      this.targetSpeed = this.speedFor(this.distance);
      this.speed = SH.U.damp(this.speed, this.targetSpeed, 1.6, dt);
      this.distance += this.speed * sdt;

      // الحركة الجانبية الناعمة + الميل
      const tx = laneX(this.lane);
      const px = this.x;
      this.x = SH.U.damp(this.x, tx, 14, dt);
      this.vx = (this.x - px) / Math.max(dt, 1e-4);
      this.bank = SH.U.clamp(this.vx * 0.05, -0.45, 0.45);

      // القفز
      if (!this.grounded) {
        this.vy -= GRAVITY * dt;
        this.y += this.vy * dt;
        if (this.y <= 0) { this.y = 0; this.vy = 0; this.grounded = true; this.emit('land', null); }
      }
      this.pitch = SH.U.clamp(-this.vy * 0.03, -0.3, 0.3);

      // الانزلاق
      if (this.sliding) {
        this.slideT -= dt;
        if (this.slideT <= 0) { this.sliding = false; this.emit('stand', null); }
      }

      // المؤقتات
      if (this.invuln > 0) this.invuln -= dt;
      if (this.hitFlash > 0) this.hitFlash -= dt * 2.2;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.4);
      for (const k in this.power) if (this.power[k] > 0) this.power[k] = Math.max(0, this.power[k] - dt);
      if (this.comboTime > 0) {
        this.comboTime -= dt;
        if (this.comboTime <= 0 && this.combo > 1) { this.combo = 1; this.emit('comboLost', null); }
      }

      // النقاط من المسافة
      const mult = this.power.x2 > 0 ? 2 : 1;
      this.score += this.speed * sdt * mult;

      // المرحلة
      const st = this.distance >= 2400 ? 2 : (this.distance >= 1200 ? 1 : 0);
      if (st !== this.stage) { this.stage = st; this.emit('stage', st); }

      // التوليد: كل نمط بيحجز طوله بالمتر، والعقبة بتتولد عند SPAWN_Z
      let guard = 0;
      while (this.distance >= this.spawnAt && guard++ < 8) {
        const late = this.distance - this.spawnAt;
        const z = SPAWN_Z + late;
        const len = this.spawnPattern(z);
        const gap = SH.U.rand(8, 20) * (1 - this.difficulty() * 0.5);
        this.spawnAt += len + gap;
      }

      // تحريك الأشياء
      const dz = this.speed * sdt;
      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        o.z += dz;
        if (o.kind === 'drone') {
          o.phase += dt * 1.6;
          o.x = o.baseX + Math.sin(o.phase) * LANE_W * 1.1 * o.drift;
        } else if (o.kind === 'rock') {
          o.spin += o.spinV * dt;
        }
      }
      for (let i = 0; i < this.orbs.length; i++) this.orbs[i].z += dz;
      for (let i = 0; i < this.powers.length; i++) { this.powers[i].z += dz; this.powers[i].t += dt; }
      for (let i = 0; i < this.rings.length; i++) { this.rings[i].z += dz; this.rings[i].spin += dt * 1.2; }

      // المغناطيس
      if (this.power.magnet > 0) {
        for (let i = 0; i < this.orbs.length; i++) {
          const o = this.orbs[i];
          if (o.alive && o.z > -22 && o.z < 6) {
            o.x = SH.U.damp(o.x, this.x, 6, dt);
            o.y = SH.U.damp(o.y, this.y + 0.7, 6, dt);
            o.z = SH.U.damp(o.z, 0, 3.5, dt);
          }
        }
      }

      // التصادم
      this.collide();

      // التنظيف
      this.obstacles = this.obstacles.filter(o => o.z < DESPAWN_Z && o.alive !== false);
      this.orbs = this.orbs.filter(o => o.z < DESPAWN_Z + 4 && o.alive !== false);
      this.powers = this.powers.filter(o => o.z < DESPAWN_Z + 4 && o.alive !== false);
      this.rings = this.rings.filter(o => o.z < DESPAWN_Z + 4 && o.alive !== false);

      // الفوز
      if (this.distance >= TARGET && this.mode === 'playing') {
        this.distance = TARGET;
        this.mode = 'win';
        this.score += 1000 + Math.round(this.shields * 250);
        this.emit('win', null);
      }
    },

    playerBox() {
      const h = this.sliding ? SLIDE_H : PLAYER_H;
      return { x: this.x, y: this.y + h / 2, z: 0, w: PLAYER_W, h: h, d: PLAYER_D };
    },

    overlap(a, b) {
      return Math.abs(a.x - b.x) * 2 < (a.w + b.w) &&
        Math.abs(a.y - b.y) * 2 < (a.h + b.h) &&
        Math.abs(a.z - b.z) * 2 < (a.d + b.d);
    },

    collide() {
      const p = this.playerBox();
      // العقبات
      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        if (!o.alive) continue;
        if (Math.abs(o.z) > 6) continue;
        if (o.kind === 'laser') {
          // الليزر بيقطع لما يكون شغال
          const on = Math.sin(this.time * 2.2 + o.phase) > -0.15;
          o.active = on;
          if (!on) continue;
        }
        const box = { x: o.x, y: o.y, z: o.z, w: o.w, h: o.h, d: o.d };
        if (this.overlap(p, box)) {
          if (this.power.ghost > 0 || this.invuln > 0) {
            o.alive = false;
            this.emit('ghostPass', o.kind);
            continue;
          }
          this.hit(o);
        }
      }
      // كرات التراب
      const magnet = this.power.magnet > 0;
      for (let i = 0; i < this.orbs.length; i++) {
        const o = this.orbs[i];
        if (!o.alive) continue;
        const dx = Math.abs(o.x - this.x);
        const dy = Math.abs(o.y - (this.y + 0.7));
        const dz = Math.abs(o.z);
        if ((dx < 1.15 && dy < 1.3 && dz < 1.7) || (magnet && dx < 2.2 && dz < 2.2 && dy < 2.2)) {
          this.collectOrb(o);
        }
      }
      // الباور أب
      for (let i = 0; i < this.powers.length; i++) {
        const o = this.powers[i];
        if (!o.alive) continue;
        if (Math.abs(o.x - this.x) < 1.3 && Math.abs(o.y - (this.y + 0.7)) < 1.5 && Math.abs(o.z) < 1.8) {
          o.alive = false;
          this.grabPower(o.type);
        }
      }
      // الحلقات
      for (let i = 0; i < this.rings.length; i++) {
        const o = this.rings[i];
        if (!o.alive) continue;
        if (Math.abs(o.z) < 1.2) {
          const dx = Math.abs(o.x - this.x);
          const dy = Math.abs(o.y - (this.y + 0.7));
          if (dx < o.r * 0.85 && dy < o.r * 0.85) {
            o.alive = false;
            this.run.gates++;
            this.score += 250 * (this.power.x2 > 0 ? 2 : 1);
            this.emit('gate', null);
          } else if (dx < o.r + 0.8 && dy < o.r + 0.8) {
            o.alive = false;
            this.emit('gateMiss', null);
          }
        }
      }
    },

    collectOrb(o) {
      o.alive = false;
      this.combo = Math.min(COMBO_MAX, this.combo + 1);
      this.comboTime = COMBO_TIME;
      if (this.combo > this.bestCombo) this.bestCombo = this.combo;
      const mult = this.power.x2 > 0 ? 2 : 1;
      this.score += 25 * this.combo * mult;
      this.run.orbs++;
      this.emit('orb', { combo: this.combo, x: o.x, y: o.y, z: o.z });
    },

    grabPower(type) {
      this.run.powers++;
      if (type === 'shield') {
        this.shields = Math.min(MAX_SHIELDS, this.shields + 1);
      } else if (type === 'magnet') {
        this.power.magnet = 8;
      } else if (type === 'slow') {
        this.power.slow = 5;
      } else if (type === 'x2') {
        this.power.x2 = 10;
      } else if (type === 'ghost') {
        this.power.ghost = 6;
      }
      this.emit('power', type);
    },

    hit(o) {
      o.alive = false;
      this.shields -= 1;
      this.run.hits++;
      this.combo = 1;
      this.comboTime = 0;
      this.invuln = 1.35;
      this.hitFlash = 1;
      this.shake = 1;
      this.speed *= 0.72;
      this.emit('hit', { kind: o.kind, shields: this.shields });
      if (this.shields <= 0) {
        this.shields = 0;
        this.mode = 'over';
        this.emit('lose', { kind: o.kind });
      }
    },

    /* واجهة الأرقام للعرض — كل التقريب في مكان واحد */
    hud() {
      return {
        score: Math.round(this.score),
        distance: Math.round(this.distance),
        speed: Math.round(this.speed * 3.6),
        shields: this.shields,
        maxShields: MAX_SHIELDS,
        combo: this.combo,
        comboTime: this.comboTime,
        progress: SH.U.clamp(this.distance / TARGET, 0, 1),
        stage: this.stage,
        power: {
          magnet: this.power.magnet, slow: this.power.slow,
          x2: this.power.x2, ghost: this.power.ghost
        }
      };
    },

    /* تقرير كامل للاختبار الآلي */
    debug() {
      return {
        mode: this.mode, distance: this.distance, speed: this.speed, score: this.score,
        shields: this.shields, combo: this.combo, lane: this.lane, x: this.x, y: this.y,
        grounded: this.grounded, sliding: this.sliding,
        obstacles: this.obstacles.length, orbs: this.orbs.length, powers: this.powers.length,
        rings: this.rings.length, stage: this.stage, time: this.time,
        run: Object.assign({}, this.run), power: Object.assign({}, this.power),
        target: TARGET, lanes: LANES, laneWidth: LANE_W
      };
    },

    /* محاكاة سريعة للاختبار: تشغيل المنطق بدون رسم */
    simulate(seconds, step) {
      const dt = step || 1 / 60;
      const n = Math.floor(seconds / dt);
      for (let i = 0; i < n; i++) this.update(dt);
      return this.debug();
    }
  };

  SH.Game = G;
})(window.SH = window.SH || {});
