/* ===========================================================
   شهاب — game.js
   منطق اللعبة: الحارات، القفز والانزلاق، توليد العقبات، التصادم،
   الصعوبة التصاعدية، النقاط، الفوز والخسارة. مفيش أي رسم هنا.
   =========================================================== */
(function (SH) {
  'use strict';

  const LANE_W = 2.4;
  const LANES = 5;
  const GOAL = 3000;          // متر — مسافة الفوز
  const START_SPEED = 19;     // متر/ثانية
  const MAX_SPEED = 46;
  const SHIELDS = 3;
  const SPAWN_Z = -170;       // مكان ظهور العقبات
  const GRAVITY = 34;
  const JUMP_V = 8.4;
  const SLIDE_TIME = 0.55;
  const INVULN = 1.3;

  function laneX(i) { return (i - (LANES - 1) / 2) * LANE_W; }

  function Game() {
    const g = {
      state: 'menu',        // menu | playing | paused | over | win
      distance: 0,
      speed: START_SPEED,
      score: 0,
      orbs: 0,
      shields: SHIELDS,
      combo: 1,
      comboTime: 0,
      elapsed: 0,
      reason: '',
      obstacles: [],
      pickups: [],
      particles: [],
      nextSpawn: 40,
      shake: 0,
      flash: 0,
      onEvent: null,
      difficulty: 0,

      player: {
        lane: 2, x: laneX(2), y: 0, vy: 0,
        onGround: true, slide: 0, invuln: 0, tilt: 0, bank: 0
      }
    };

    /* ---------- إعادة الضبط ---------- */
    g.reset = function () {
      g.distance = 0; g.speed = START_SPEED; g.score = 0; g.orbs = 0;
      g.shields = SHIELDS; g.combo = 1; g.comboTime = 0; g.elapsed = 0;
      g.reason = ''; g.obstacles.length = 0; g.pickups.length = 0;
      g.particles.length = 0; g.nextSpawn = 55; g.shake = 0; g.flash = 0;
      g.difficulty = 0;
      const p = g.player;
      p.lane = 2; p.x = laneX(2); p.y = 0; p.vy = 0; p.onGround = true;
      p.slide = 0; p.invuln = 0; p.tilt = 0; p.bank = 0;
    };

    g.start = function () {
      g.reset();
      g.state = 'playing';
      emit('start');
    };

    function emit(name, data) { if (g.onEvent) g.onEvent(name, data); }

    /* ---------- التحكم ---------- */
    g.input = function (action) {
      if (g.state !== 'playing') return;
      const p = g.player;
      if (action === 'left' && p.lane > 0) {
        p.lane--; emit('move'); emit('sfx', 'move');
      } else if (action === 'right' && p.lane < LANES - 1) {
        p.lane++; emit('move'); emit('sfx', 'move');
      } else if (action === 'jump') {
        if (p.onGround) {
          p.vy = JUMP_V; p.onGround = false; p.slide = 0;
          emit('sfx', 'jump');
        }
      } else if (action === 'slide') {
        if (p.onGround) { p.slide = SLIDE_TIME; emit('sfx', 'slide'); }
        else { p.vy = Math.min(p.vy, -14); }   // نزول سريع في الهوا
      }
    };

    /* ---------- توليد الأنماط ---------- */
    function addObstacle(kind, lane, z) {
      let w = LANE_W * 0.86, h = 2.2, d = 1.1, y = 0, color = [0.62, 0.12, 0.30];
      if (kind === 'low') { h = 0.75; d = 1.0; color = [0.85, 0.42, 0.08]; }
      else if (kind === 'high') { y = 1.05; h = 1.7; d = 1.0; color = [0.45, 0.18, 0.85]; }
      else if (kind === 'moving') { color = [0.85, 0.10, 0.65]; }
      g.obstacles.push({
        kind: kind, lane: lane, x: laneX(lane), z: z,
        y: y, h: h, w: w, d: d, color: color,
        phase: Math.random() * Math.PI * 2, dir: Math.random() < 0.5 ? -1 : 1, alive: true
      });
    }

    function addOrb(lane, z, y) {
      g.pickups.push({
        lane: lane, x: laneX(lane), z: z, y: (y === undefined ? 0.85 : y),
        taken: false, phase: Math.random() * Math.PI * 2
      });
    }

    function freeLane(exclude) {
      const pool = [];
      for (let i = 0; i < LANES; i++) if (exclude.indexOf(i) < 0) pool.push(i);
      return pool[Math.floor(Math.random() * pool.length)];
    }

    /* مكتبة الأنماط: كل نمط بيحط عقبات على مسافة z */
    const PATTERNS = [
      function (z) {                                   // حاجز واحد
        addObstacle('block', randLane(), z);
        addOrb(randLane(), z - 5);
      },
      function (z) {                                   // حاجزان
        const a = randLane(); const b = freeLane([a]);
        addObstacle('block', a, z);
        addObstacle('block', b, z);
      },
      function (z) {                                   // حاجز منخفض بعرض الطريق: اقفز
        for (let i = 0; i < LANES; i++) addObstacle('low', i, z);
        addOrb(2, z - 6, 1.5);
      },
      function (z) {                                   // بوابة عالية: انزلق
        for (let i = 0; i < LANES; i++) addObstacle('high', i, z);
      },
      function (z) {                                   // زجزاج
        const a = randLane();
        addObstacle('block', a, z);
        addObstacle('block', Math.min(LANES - 1, Math.max(0, a + (Math.random() < 0.5 ? -1 : 1))), z - 14);
      },
      function (z) {                                   // حاجز متحرك
        addObstacle('moving', randLane(), z);
      },
      function (z) {                                   // ممر: حارتين فاضيتين متجاورتين
        const keep = Math.floor(Math.random() * (LANES - 1));
        for (let i = 0; i < LANES; i++) if (i !== keep && i !== keep + 1) addObstacle('block', i, z);
        addOrb(keep, z - 4); addOrb(keep + 1, z - 4);
      },
      function (z) {                                   // حاجز + منخفض: اقفز واتنقل
        addObstacle('block', randLane(), z);
        addObstacle('low', randLane(), z - 12);
      },
      function (z) {                                   // خط طاقة
        const l = randLane();
        for (let k = 0; k < 5; k++) addOrb(l, z - k * 7);
      },
      function (z) {                                   // حاجزان + بوابة
        addObstacle('block', 0, z);
        addObstacle('block', LANES - 1, z);
        addObstacle('high', 2, z - 16);
        addOrb(2, z - 16, 0.6);
      }
    ];

    function randLane() { return Math.floor(Math.random() * LANES); }

    function spawnPattern() {
      const t = g.difficulty;
      let idx;
      if (t < 0.25) idx = Math.floor(Math.random() * 3);            // بداية سهلة
      else idx = Math.floor(Math.random() * PATTERNS.length);
      PATTERNS[idx](SPAWN_Z);
      // كل ما الصعوبة تزيد، المسافة بين الأنماط تقل
      const gap = SH.U.lerp(46, 20, t) + Math.random() * 10;
      g.nextSpawn = gap;
    }

    /* ---------- جزيئات ---------- */
    function burst(x, y, z, color, n, power) {
      for (let i = 0; i < n; i++) {
        if (g.particles.length > 160) break;
        g.particles.push({
          x: x, y: y, z: z,
          vx: SH.U.rand(-1, 1) * power,
          vy: SH.U.rand(0.4, 1.6) * power,
          vz: SH.U.rand(-1, 1) * power,
          life: 0.55 + Math.random() * 0.4, max: 1,
          color: color, size: 0.5 + Math.random() * 0.7
        });
      }
    }

    /* ---------- التحديث ---------- */
    g.update = function (dt) {
      if (g.state !== 'playing') {
        // نكمل حركة الجزيئات بس عشان الشاشة تفضل حية
        updateParticles(dt);
        g.shake = Math.max(0, g.shake - dt * 2.5);
        g.flash = Math.max(0, g.flash - dt * 2.2);
        return;
      }
      const p = g.player;
      g.elapsed += dt;

      /* الصعوبة والسرعة */
      g.difficulty = SH.U.clamp(g.distance / GOAL, 0, 1);
      const targetSpeed = SH.U.lerp(START_SPEED, MAX_SPEED, Math.pow(g.difficulty, 0.85));
      g.speed = SH.U.damp(g.speed, targetSpeed, 1.6, dt);

      /* الحركة للأمام: المسافة بتزيد بسرعة اللعبة */
      const move = g.speed * dt;
      g.distance += move;
      g.score += move * 1.0;

      /* حركة اللاعب بين الحارات */
      const targetX = laneX(p.lane);
      const prevX = p.x;
      p.x = SH.U.damp(p.x, targetX, 14, dt);
      p.bank = SH.U.damp(p.bank, SH.U.clamp((p.x - prevX) / Math.max(dt, 0.001) * 0.09, -0.5, 0.5), 9, dt);

      /* القفز والجاذبية */
      if (!p.onGround || p.y > 0) {
        p.vy -= GRAVITY * dt;
        p.y += p.vy * dt;
        if (p.y <= 0) { p.y = 0; p.vy = 0; p.onGround = true; }
      }
      /* الانزلاق */
      if (p.slide > 0) {
        p.slide -= dt;
        if (p.slide <= 0) p.slide = 0;
      }
      if (p.invuln > 0) p.invuln -= dt;

      /* حركة العقبات */
      for (let i = g.obstacles.length - 1; i >= 0; i--) {
        const o = g.obstacles[i];
        o.z += move;
        if (o.kind === 'moving') {
          o.phase += dt * 1.6;
          o.x = laneX(o.lane) + Math.sin(o.phase) * LANE_W * 0.9;
        }
        if (o.z > 14) { g.obstacles.splice(i, 1); continue; }
        collideObstacle(o);
      }

      /* حركة المكافآت */
      for (let i = g.pickups.length - 1; i >= 0; i--) {
        const c = g.pickups[i];
        c.z += move;
        c.phase += dt * 4;
        if (c.z > 12) { g.pickups.splice(i, 1); continue; }
        const dx = Math.abs(c.x - p.x);
        const dy = Math.abs(c.y - (p.y + (p.slide > 0 ? 0.35 : 0.75)));
        const dz = Math.abs(c.z - 0);
        if (dx < 1.0 && dy < 1.25 && dz < 1.6) {
          g.pickups.splice(i, 1);
          g.orbs++;
          g.combo = Math.min(5, g.combo + 1);
          g.comboTime = 3.2;
          g.score += 25 * g.combo;
          burst(c.x, c.y, c.z, [0.2, 1, 1], 10, 3);
          emit('sfx', 'coin');
          emit('orb', { combo: g.combo });
        }
      }

      /* الكومبو بينزل لو مفيش لقط */
      if (g.comboTime > 0) {
        g.comboTime -= dt;
        if (g.comboTime <= 0 && g.combo > 1) { g.combo = 1; emit('comboEnd'); }
      }

      /* توليد العقبات */
      g.nextSpawn -= move;
      if (g.nextSpawn <= 0) spawnPattern();

      updateParticles(dt);
      g.shake = Math.max(0, g.shake - dt * 2.5);
      g.flash = Math.max(0, g.flash - dt * 2.2);

      /* الفوز */
      if (g.distance >= GOAL) {
        g.state = 'win';
        g.reason = 'أكملت ' + GOAL + ' متر';
        emit('win');
      }
    };

    function updateParticles(dt) {
      for (let i = g.particles.length - 1; i >= 0; i--) {
        const q = g.particles[i];
        q.life -= dt;
        if (q.life <= 0) { g.particles.splice(i, 1); continue; }
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        q.vy -= 6 * dt;
      }
    }

    /* ---------- التصادم ---------- */
    function collideObstacle(o) {
      const p = g.player;
      const pz = 0.95;                                   // نصف طول اللاعب
      const px = 0.42;                                   // نصف عرضه
      const pHeight = p.slide > 0 ? 0.5 : 1.15;
      const py0 = p.y, py1 = p.y + pHeight;

      const zHit = Math.abs(o.z - 0) < (o.d * 0.5 + pz);
      if (!zHit) return;
      const xHit = Math.abs(o.x - p.x) < (o.w * 0.5 + px);
      if (!xHit) return;
      const yHit = (py0 < o.y + o.h) && (py1 > o.y);
      if (!yHit) return;
      if (!o.alive) return;
      o.alive = false;

      if (p.invuln > 0) return;
      hit(o);
    }

    function hit(o) {
      const p = g.player;
      g.shields--;
      p.invuln = INVULN;
      g.combo = 1; g.comboTime = 0;
      g.shake = 0.9;
      g.flash = 0.8;
      g.speed = Math.max(START_SPEED * 0.75, g.speed * 0.72);
      burst(p.x, p.y + 0.8, 0, [1, 0.3, 0.35], 22, 5);
      emit('sfx', 'crash');
      emit('hit', { shields: g.shields });
      if (g.shields <= 0) {
        g.state = 'over';
        g.reason = o.kind === 'high' ? 'خبطت في البوابة' :
          (o.kind === 'low' ? 'اتلخبطت في الحاجز المنخفض' : 'اصطدمت بحاجز');
        emit('sfx', 'over');
        emit('over');
      } else {
        emit('sfx', 'bump');
      }
    }

    /* ---------- بيانات للواجهة ---------- */
    g.hud = function () {
      return {
        score: Math.floor(g.score),
        distance: Math.floor(g.distance),
        speed: Math.round(g.speed * 3.6),
        shields: g.shields,
        combo: g.combo,
        progress: SH.U.clamp(g.distance / GOAL, 0, 1)
      };
    };

    /* مساعدات للاختبار الآلي */
    g.debug = function () {
      return {
        state: g.state, score: Math.floor(g.score), distance: +g.distance.toFixed(1),
        speed: +g.speed.toFixed(2), shields: g.shields, combo: g.combo,
        obstacles: g.obstacles.length, pickups: g.pickups.length,
        lane: g.player.lane, y: +g.player.y.toFixed(2), slide: +g.player.slide.toFixed(2),
        difficulty: +g.difficulty.toFixed(3), reason: g.reason
      };
    };

    g.LANE_W = LANE_W; g.LANES = LANES; g.GOAL = GOAL; g.laneX = laneX;
    return g;
  }

  SH.Game = Game;
})(window.SH = window.SH || {});
