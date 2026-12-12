/* ===========================================================
   شهاب — render.js
   كل الرسم: الكاميرا، الأرضية، الحوائط، الأقواس، العقبات،
   المتسابق، الجزيئات. بيقرأ حالة اللعبة ومبيغيّرهاش.
   =========================================================== */
(function (SH) {
  'use strict';

  const M4 = SH.M4, U = SH.U;

  /* مستطيل بتدرّج لوني: تحت لون وفوق لون — بيتعمل بـ 4 رؤوس بألوان مختلفة */
  function gradientQuad(R, bottom, top) {
    const v = new Float32Array([
      -0.5, -0.5, 0, 0, 0, 1, bottom[0], bottom[1], bottom[2],
      0.5, -0.5, 0, 0, 0, 1, bottom[0], bottom[1], bottom[2],
      0.5, 0.5, 0, 0, 0, 1, top[0], top[1], top[2],
      -0.5, 0.5, 0, 0, 0, 1, top[0], top[1], top[2]
    ]);
    return R.createMesh(v, new Uint16Array([0, 1, 2, 0, 2, 3]));
  }

  function Renderer(R, opts) {
    opts = opts || {};
    const M = SH.Meshes.build(R);
    const proj = M4.create(), view = M4.create(), model = M4.create();
    const eye = SH.V3.create(0, 3.4, 7.6);
    const center = SH.V3.create(0, 1.2, -18);
    const up = SH.V3.create(0, 1, 0);
    const camPos = new Float32Array(3);
    const sky = gradientQuad(R, [0.10, 0.05, 0.22], [0.015, 0.02, 0.05]);
    const glowColor = new Float32Array(4);
    const SHADOW_COLOR = new Float32Array([0, 0, 0, 0.55]);

    const C = {
      road: [0.115, 0.125, 0.20],
      wall: [0.075, 0.085, 0.15],
      rail: [0.9, 0.15, 0.75],
      arch: [0.22, 0.55, 0.78],
      archGlow: [0.15, 0.85, 1.0],
      orb: [0.15, 1.0, 1.0],
      shadow: [0, 0, 0],
      finish: [0.4, 1.0, 0.35]
    };

    const quality = { particles: opts.particles !== false };

    function sprite(x, y, z, size, r, g, b, a) {
      M4.compose(model, x, y, z, 0, 0, 0, size, size, 1);
      glowColor[0] = r; glowColor[1] = g; glowColor[2] = b; glowColor[3] = a;
      R.drawSprite(M.sprite, model, glowColor);
    }

    function box(x, y, z, sx, sy, sz, tint, emissive, amount, mode, ry) {
      M4.compose(model, x, y, z, 0, ry || 0, 0, sx, sy, sz);
      R.drawLit(M.box, model, {
        tint: tint, emissive: emissive || tint,
        emissiveAmount: amount === undefined ? 0.35 : amount, mode: mode || 0
      });
    }

    /* ---------- رسم إطار واحد ---------- */
    function frame(g, time) {
      const p = g.player;
      const speed01 = U.clamp((g.speed - 19) / 27, 0, 1);
      const aspect = R.canvas.width / Math.max(1, R.canvas.height);

      /* الكاميرا: خلف اللاعب، بترتفع مع القفز، وبتتوسّع مع السرعة */
      const shakeX = (Math.random() - 0.5) * g.shake * 0.35;
      const shakeY = (Math.random() - 0.5) * g.shake * 0.35;
      // في الوضع الرأسي (الموبايل) الكاميرا بتبعد وترتفع عشان الطريق يبان
      const portrait = aspect < 1;
      const camZ = (portrait ? 10.2 : 6.9) - speed01 * 0.55;
      const camY = (portrait ? 4.0 : 3.05) + p.y * 0.42;
      eye[0] = p.x * (portrait ? 0.55 : 0.45) + shakeX;
      eye[1] = camY + shakeY;
      eye[2] = camZ;
      center[0] = p.x * 0.32;
      center[1] = (portrait ? 1.35 : 1.05) + p.y * 0.22;
      center[2] = -18;
      const fov = U.toRad((portrait ? 66 : 58) + speed01 * 12);
      M4.perspective(proj, fov, aspect, 0.1, 620);
      M4.lookAt(view, eye, center, up);
      camPos[0] = eye[0]; camPos[1] = eye[1]; camPos[2] = eye[2];
      R.setCamera(proj, view, camPos);

      /* لون الضباب بيغمق مع السرعة (إحساس بالاندفاع) */
      const fog = [0.035 - speed01 * 0.01, 0.038 - speed01 * 0.008, 0.085 - speed01 * 0.02];
      R.clear(fog[0], fog[1], fog[2]);
      R.beginFrame(new Float32Array(fog), 0.0072, time, g.LANE_W, g.distance);

      /* السماء: مستطيل متدرّج بعيد */
      M4.compose(model, 0, 60, -420, 0, 0, 0, 1500, 460, 1);
      R.drawFlat(sky, model, { tint: [1, 1, 1], alpha: 1 });

      /* توهج الأفق عند نقطة التلاشي */
      if (quality.particles) {
        sprite(0, 3.0, -200, 70, 0.35, 0.10, 0.65, 0.30);
        sprite(0, 1.2, -120, 34, 0.10, 0.55, 0.85, 0.20);
      }

      /* الأرضية */
      M4.compose(model, 0, 0, 0, 0, 0, 0, 1, 1, 1);
      R.drawLit(M.road, model, {
        tint: C.road, emissive: [0.15, 0.85, 1.0],
        emissiveAmount: 0.25, mode: 1
      });

      /* الحوائط + خطوط النيون */
      for (let s = -1; s <= 1; s += 2) {
        box(s * 7.05, 0.55, -180, 0.55, 1.1, 430, C.wall, C.rail, 0.16, 0);
        box(s * 7.05, 1.16, -180, 0.16, 0.16, 430, C.rail, C.rail, 1.6, 2);
        box(s * 7.05, 0.02, -180, 0.30, 0.04, 430, C.archGlow, C.archGlow, 1.2, 0);
      }

      /* أقواس النيون: تتكرر كل 26 متر وتقرب من الكاميرا */
      const span = 26, count = 8, total = span * count;
      const off = g.distance % total;
      for (let i = 0; i < count; i++) {
        let z = i * span - off;
        z = z - 175;
        if (z > 16 || z < -190) continue;
        box(-5.9, 2.6, z, 0.34, 5.2, 0.34, C.arch, C.archGlow, 1.4, 0);
        box(5.9, 2.6, z, 0.34, 5.2, 0.34, C.arch, C.archGlow, 1.4, 0);
        box(0, 5.3, z, 12.1, 0.34, 0.34, C.arch, C.archGlow, 2.0, 2);
        if (quality.particles) sprite(0, 5.3, z, 3.4, 0.2, 0.7, 1.0, 0.22);
      }

      /* خط النهاية لما نقرب من الهدف */
      const remain = g.GOAL - g.distance;
      if (remain < 150 && remain > -6) {
        const fz = -remain;
        for (let k = 0; k < 3; k++) {
          box(0, 0.9 + k * 1.5, fz, 13.0, 0.12, 0.12, C.finish, C.finish, 1.8, 2);
        }
        box(-6.2, 2.4, fz, 0.4, 4.8, 0.4, C.finish, C.finish, 1.2, 2);
        box(6.2, 2.4, fz, 0.4, 4.8, 0.4, C.finish, C.finish, 1.2, 2);
        sprite(0, 2.4, fz, 9, 0.35, 1.0, 0.4, 0.3);
      }

      /* العقبات */
      for (let i = 0; i < g.obstacles.length; i++) {
        const o = g.obstacles[i];
        if (!o.alive) continue;
        const pulse = o.kind === 'moving' ? 2 : 1;
        box(o.x, o.y + o.h / 2, o.z, o.w, o.h, o.d, o.color, o.color, 0.75 * pulse, pulse > 1 ? 2 : 0);
        // شريط نيون أعلى كل عقبة
        box(o.x, o.y + o.h + 0.06, o.z, o.w * 1.02, 0.10, o.d * 0.9, o.color, o.color, 2.2, 2);
        if (quality.particles) sprite(o.x, o.y + o.h * 0.6, o.z, o.w * 1.5, o.color[0], o.color[1], o.color[2], 0.16);
      }

      /* المكافآت (طاقة) */
      for (let i = 0; i < g.pickups.length; i++) {
        const c = g.pickups[i];
        const bob = Math.sin(c.phase) * 0.12;
        M4.compose(model, c.x, c.y + bob, c.z, 0, c.phase, 0, 0.62, 0.62, 0.62);
        R.drawLit(M.sphere, model, {
          tint: C.orb, emissive: C.orb, emissiveAmount: 1.6, mode: 2
        });
        if (quality.particles) sprite(c.x, c.y + bob, c.z, 2.1, 0.25, 1.0, 1.0, 0.34);
      }

      /* ظل ناعم تحت المتسابق (بِل بورد داكن بدمج عادي) */
      const shScale = U.clamp(1 - p.y * 0.22, 0.45, 1);
      M4.compose(model, p.x, 0.05, 0.1, -Math.PI / 2, 0, 0, 3.4 * shScale, 5.2 * shScale, 1);
      R.drawSprite(M.sprite, model, SHADOW_COLOR, 'normal');

      /* المتسابق */
      const roll = -p.bank * 0.9;
      const pitch = U.clamp(-p.vy * 0.016, -0.18, 0.18);
      M4.compose(model, p.x, 0.04 + p.y, 0, pitch, 0, roll, 1, 1, 1);
      R.drawLit(M.player, model, {
        tint: [1, 1, 1], emissive: [0.2, 0.9, 1.0],
        emissiveAmount: p.invuln > 0 ? (Math.sin(time * 30) > 0 ? 1.6 : 0.2) : 0.75, mode: 0
      });

      /* توهج المحرك */
      if (quality.particles) {
        const power = 1 + speed01 * 0.7;
        sprite(p.x, 0.55 + p.y, 1.15, 1.5 * power, 0.2, 0.9, 1.0, 0.5);
        sprite(p.x - 0.95, 0.46 + p.y, 0.1, 0.9 * power, 1.0, 0.25, 0.8, 0.35);
        sprite(p.x + 0.95, 0.46 + p.y, 0.1, 0.9 * power, 1.0, 0.25, 0.8, 0.35);
      }

      /* الجزيئات */
      for (let i = 0; i < g.particles.length; i++) {
        const q = g.particles[i];
        const a = U.clamp(q.life, 0, 1);
        sprite(q.x, q.y, q.z, q.size * (0.6 + a), q.color[0], q.color[1], q.color[2], a * 0.75);
      }
    }

    M.skyGrad = sky;
    return { frame: frame, meshes: M, setQuality: function (q) { quality.particles = q.particles !== false; } };
  }

  SH.Renderer = Renderer;
})(window.SH = window.SH || {});
