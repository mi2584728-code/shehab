/* ============================================================
   شهاب — meshes.js
   باني الأشكال + بناء كل أشكال اللعبة مرة واحدة عند الإقلاع.
   كل الأشكال مولّدة رأس برأس (vertices/indices) — مفيش أي ملف موديل.
   ============================================================ */
(function (SH) {
  'use strict';

  function Builder() {
    this.v = [];
    this.i = [];
    this.cr = 1; this.cg = 1; this.cb = 1;
  }

  Builder.prototype.color = function (r, g, b) { this.cr = r; this.cg = g; this.cb = b; return this; };

  Builder.prototype.vert = function (x, y, z, nx, ny, nz) {
    this.v.push(x, y, z, nx, ny, nz, this.cr, this.cg, this.cb);
    return (this.v.length / 9) - 1;
  };

  /* مثلث مع تصحيح اتجاه اللف حسب اتجاه "البرّه" — يضمن إن الوجه يبان من برّه */
  Builder.prototype.tri = function (a, b, c, ox, oy, oz) {
    const v = this.v;
    const ax = v[a * 9], ay = v[a * 9 + 1], az = v[a * 9 + 2];
    const bx = v[b * 9], by = v[b * 9 + 1], bz = v[b * 9 + 2];
    const cx = v[c * 9], cy = v[c * 9 + 1], cz = v[c * 9 + 2];
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - bx, e2y = cy - by, e2z = cz - bz;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    const mx = (ax + bx + cx) / 3 - ox, my = (ay + by + cy) / 3 - oy, mz = (az + bz + cz) / 3 - oz;
    if (nx * mx + ny * my + nz * mz < 0) this.i.push(a, c, b);
    else this.i.push(a, b, c);
    return this;
  };

  Builder.prototype.face = function (p0, p1, p2, p3, nx, ny, nz) {
    const a = this.vert(p0[0], p0[1], p0[2], nx, ny, nz);
    const b = this.vert(p1[0], p1[1], p1[2], nx, ny, nz);
    const c = this.vert(p2[0], p2[1], p2[2], nx, ny, nz);
    const d = this.vert(p3[0], p3[1], p3[2], nx, ny, nz);
    this.i.push(a, b, c, a, c, d);
    return this;
  };

  /* صندوق بحواف حادة: 6 أوجه × 4 رؤوس */
  Builder.prototype.box = function (cx, cy, cz, w, h, d, rotY) {
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const cs = Math.cos(rotY || 0), sn = Math.sin(rotY || 0);
    const P = (x, y, z) => [cx + x * cs - z * sn, cy + y, cz + x * sn + z * cs];
    const N = (x, y, z) => [x * cs - z * sn, y, x * sn + z * cs];
    const faces = [
      { p: [P(hw, -hh, hd), P(hw, -hh, -hd), P(hw, hh, -hd), P(hw, hh, hd)], n: N(1, 0, 0) },
      { p: [P(-hw, -hh, -hd), P(-hw, -hh, hd), P(-hw, hh, hd), P(-hw, hh, -hd)], n: N(-1, 0, 0) },
      { p: [P(-hw, hh, hd), P(hw, hh, hd), P(hw, hh, -hd), P(-hw, hh, -hd)], n: N(0, 1, 0) },
      { p: [P(-hw, -hh, -hd), P(hw, -hh, -hd), P(hw, -hh, hd), P(-hw, -hh, hd)], n: N(0, -1, 0) },
      { p: [P(-hw, -hh, hd), P(hw, -hh, hd), P(hw, hh, hd), P(-hw, hh, hd)], n: N(0, 0, 1) },
      { p: [P(hw, -hh, -hd), P(-hw, -hh, -hd), P(-hw, hh, -hd), P(hw, hh, -hd)], n: N(0, 0, -1) }
    ];
    for (let k = 0; k < 6; k++) {
      const f = faces[k];
      this.face(f.p[0], f.p[1], f.p[2], f.p[3], f.n[0], f.n[1], f.n[2]);
    }
    return this;
  };

  /* كرة UV — معدل طبيعي = اتجاه الوضع */
  Builder.prototype.sphere = function (r, seg, rings, oy, squash) {
    const y0 = oy || 0;
    const sq = squash || 1;
    const base = this.v.length / 9;
    for (let i = 0; i <= rings; i++) {
      const th = i / rings * Math.PI;
      const st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j <= seg; j++) {
        const ph = j / seg * Math.PI * 2;
        const x = st * Math.cos(ph), y = ct, z = st * Math.sin(ph);
        this.vert(x * r, y * r * sq + y0, z * r, x, y, z);
      }
    }
    const row = seg + 1;
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < seg; j++) {
        const a = base + i * row + j;
        const b = a + row;
        this.tri(a, b, a + 1, 0, y0, 0);
        this.tri(b, b + 1, a + 1, 0, y0, 0);
      }
    }
    return this;
  };

  /* أسطوانة بجسم + غطاءين */
  Builder.prototype.cylinder = function (r, h, seg, oy) {
    const y0 = oy || 0;
    const hh = h / 2;
    const base = this.v.length / 9;
    for (let j = 0; j <= seg; j++) {
      const ph = j / seg * Math.PI * 2;
      const x = Math.cos(ph), z = Math.sin(ph);
      this.vert(x * r, y0 - hh, z * r, x, 0, z);
      this.vert(x * r, y0 + hh, z * r, x, 0, z);
    }
    for (let j = 0; j < seg; j++) {
      const a = base + j * 2;
      this.tri(a, a + 1, a + 2, 0, y0, 0);
      this.tri(a + 1, a + 3, a + 2, 0, y0, 0);
    }
    // الأغطية
    for (const sgn of [1, -1]) {
      const cIdx = this.vert(0, y0 + hh * sgn, 0, 0, sgn, 0);
      const ring = [];
      for (let j = 0; j <= seg; j++) {
        const ph = j / seg * Math.PI * 2;
        ring.push(this.vert(Math.cos(ph) * r, y0 + hh * sgn, Math.sin(ph) * r, 0, sgn, 0));
      }
      for (let j = 0; j < seg; j++) this.tri(cIdx, ring[j], ring[j + 1], 0, y0, 0);
    }
    return this;
  };

  /* حلقة (torus) — للبوابات والكواكب */
  Builder.prototype.torus = function (R, r, seg, sides) {
    const base = this.v.length / 9;
    for (let i = 0; i <= seg; i++) {
      const u = i / seg * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= sides; j++) {
        const v = j / sides * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const nx = cu * cv, ny = sv, nz = su * cv;
        this.vert(cu * R + nx * r, ny * r, su * R + nz * r, nx, ny, nz);
      }
    }
    const row = sides + 1;
    for (let i = 0; i < seg; i++) {
      for (let j = 0; j < sides; j++) {
        const a = base + i * row + j;
        const b = a + row;
        this.tri(a, b, a + 1, 0, 0, 0);
        this.tri(b, b + 1, a + 1, 0, 0, 0);
      }
    }
    return this;
  };

  /* صخرة: كرة مشوّهة بإزاحة راديالية (شكل غير منتظم) */
  Builder.prototype.rock = function (r, seg, rings, seed) {
    const base = this.v.length / 9;
    const s = seed || 1;
    for (let i = 0; i <= rings; i++) {
      const th = i / rings * Math.PI;
      const st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j <= seg; j++) {
        const ph = j / seg * Math.PI * 2;
        const x = st * Math.cos(ph), y = ct, z = st * Math.sin(ph);
        const bump = 1 + 0.19 * Math.sin(x * 3.1 + s) * Math.cos(y * 2.7 + s * 1.7) + 0.11 * Math.sin(z * 4.3 + s * 2.3);
        this.vert(x * r * bump, y * r * bump, z * r * bump, x, y, z);
      }
    }
    const row = seg + 1;
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < seg; j++) {
        const a = base + i * row + j;
        const b = a + row;
        this.tri(a, b, a + 1, 0, 0, 0);
        this.tri(b, b + 1, a + 1, 0, 0, 0);
      }
    }
    return this;
  };

  /* مستطيل مسطح في مستوى XZ بمعدل لأعلى (للأرض والظل) */
  Builder.prototype.planeXZ = function (w, d, cz, cx) {
    const hw = w / 2, hd = d / 2;
    const z0 = (cz || 0) - hd, z1 = (cz || 0) + hd;
    const x0 = (cx || 0) - hw, x1 = (cx || 0) + hw;
    this.face([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], 0, 1, 0);
    return this;
  };

  /* مستطيل ظل: UV في aNormal.xy، لون أسود، في مستوى XZ */
  Builder.prototype.shadowPlane = function () {
    const pts = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
    const idx = [0, 1, 2, 0, 2, 3];
    for (let i = 0; i < 4; i++) {
      const p = pts[i];
      this.v.push(p[0], 0, p[1], p[2], p[3], 1, 0, 0, 0);
    }
    for (let i = 0; i < idx.length; i++) this.i.push(idx[i]);
    return this;
  };

  /* مربع ملء الشاشة في إحداثيات القطع (للسماء) — UV في aNormal.xy */
  Builder.prototype.skyQuad = function () {
    const a = this.vert(-1, -1, 0.999, 0, 0, 0);
    const b = this.vert(1, -1, 0.999, 1, 0, 0);
    const c = this.vert(1, 1, 0.999, 1, 1, 0);
    const d = this.vert(-1, 1, 0.999, 0, 1, 0);
    this.i.push(a, b, c, a, c, d);
    return this;
  };

  /* مجسّم ثماني الوجوه (باور أب) */
  Builder.prototype.octa = function (r) {
    const top = this.vert(0, r, 0, 0, 1, 0);
    const bot = this.vert(0, -r, 0, 0, -1, 0);
    const eq = [
      this.vert(r, 0, 0, 1, 0, 0), this.vert(0, 0, r, 0, 0, 1),
      this.vert(-r, 0, 0, -1, 0, 0), this.vert(0, 0, -r, 0, 0, -1)
    ];
    for (let i = 0; i < 4; i++) {
      const a = eq[i], b = eq[(i + 1) % 4];
      this.tri(top, a, b, 0, 0, 0);
      this.tri(bot, b, a, 0, 0, 0);
    }
    return this;
  };

  Builder.prototype.mesh = function () {
    return SH.GL.mesh(new Float32Array(this.v), new Uint16Array(this.i));
  };

  /* ---------------- بناء كل أشكال اللعبة ---------------- */
  const M = {};

  M.build = function () {
    // مكعب وحدة أبيض — بيخدم كل جسم بسيط مع تلوين
    M.cube = new Builder().box(0, 0, 0, 1, 1, 1).mesh();

    // كرات
    M.sphere = new Builder().sphere(1, 14, 10).mesh();
    M.sphereLow = new Builder().sphere(1, 9, 7).mesh();

    // أسطوانة وحدة
    M.cyl = new Builder().cylinder(0.5, 1, 14, 0).mesh();

    // حلقة
    M.ring = new Builder().torus(1, 0.11, 26, 8).mesh();

    // مجسّم ثماني (باور أب)
    M.octa = new Builder().octa(1).mesh();

    // ثلاث صخور مختلفة
    M.rock1 = new Builder().rock(1, 11, 8, 1.3).mesh();
    M.rock2 = new Builder().rock(1, 11, 8, 4.7).mesh();
    M.rock3 = new Builder().rock(1, 11, 8, 9.1).mesh();

    // حاجز منخفض (بيتقفز فوقه): جسم + شريط مضيء
    {
      const b = new Builder();
      b.color(0.16, 0.20, 0.34).box(0, 0.36, 0, 2.1, 0.72, 0.5);
      b.color(0.10, 0.95, 1.0).box(0, 0.70, 0, 2.16, 0.10, 0.54);
      b.color(0.75, 0.25, 1.0).box(0, 0.06, 0, 2.2, 0.08, 0.56);
      M.barrier = b.mesh();
    }

    // بوابة عالية (بتنزل تحتها بالانزلاق): عمودين + عارضة
    {
      const b = new Builder();
      b.color(0.18, 0.22, 0.36);
      b.box(-2.35, 1.7, 0, 0.30, 3.4, 0.42);
      b.box(2.35, 1.7, 0, 0.30, 3.4, 0.42);
      b.box(0, 3.25, 0, 5.0, 0.42, 0.42);
      b.color(1.0, 0.35, 0.15);
      b.box(0, 1.32, 0, 5.0, 0.20, 0.30);
      b.color(1.0, 0.85, 0.25);
      b.box(0, 3.25, 0.24, 5.0, 0.10, 0.06);
      M.arch = b.mesh();
    }

    // عمود ضوء جانبي
    {
      const b = new Builder();
      b.color(0.13, 0.16, 0.28).box(0, 1.6, 0, 0.22, 3.2, 0.22);
      b.color(0.25, 0.95, 1.0).box(0, 3.24, 0, 0.30, 0.16, 0.30);
      b.color(0.55, 0.25, 1.0).box(0, 1.7, 0, 0.24, 0.10, 0.24);
      M.pylon = b.mesh();
    }

    // درون: جسم + 4 مراوح + عين حمراء
    {
      const b = new Builder();
      b.color(0.22, 0.24, 0.34).box(0, 0, 0, 0.9, 0.34, 0.9);
      b.color(0.10, 0.12, 0.20);
      b.box(-0.62, 0.1, -0.62, 0.5, 0.10, 0.5);
      b.box(0.62, 0.1, -0.62, 0.5, 0.10, 0.5);
      b.box(-0.62, 0.1, 0.62, 0.5, 0.10, 0.5);
      b.box(0.62, 0.1, 0.62, 0.5, 0.10, 0.5);
      b.color(0.45, 0.50, 0.62).box(-0.62, 0.18, -0.62, 0.42, 0.06, 0.42);
      b.box(0.62, 0.18, -0.62, 0.42, 0.06, 0.42);
      b.box(-0.62, 0.18, 0.62, 0.42, 0.06, 0.42);
      b.box(0.62, 0.18, 0.62, 0.42, 0.06, 0.42);
      b.color(1.0, 0.12, 0.22).box(0, -0.12, 0.48, 0.36, 0.18, 0.10);
      M.drone = b.mesh();
    }

    // عمود ليزر (بوابة ليزر)
    {
      const b = new Builder();
      b.color(0.20, 0.22, 0.30);
      b.box(-2.5, 1.5, 0, 0.28, 3.0, 0.28);
      b.box(2.5, 1.5, 0, 0.28, 3.0, 0.28);
      b.color(1.0, 0.15, 0.30);
      b.box(0, 2.4, 0, 5.0, 0.12, 0.12);
      b.box(0, 1.2, 0, 5.0, 0.12, 0.12);
      M.laser = b.mesh();
    }

    // شهاب — جسم اللاعب (مدمج من صناديق = رسمة واحدة)
    {
      const b = new Builder();
      // الهيكل الأساسي
      b.color(0.34, 0.42, 0.60).box(0, 0, 0.05, 0.66, 0.30, 2.1);
      // ظهر مرتفع
      b.color(0.42, 0.52, 0.72).box(0, 0.17, 0.12, 0.34, 0.14, 1.3);
      // المقدمة المدببة
      b.color(0.70, 0.80, 0.95).box(0, -0.01, -1.15, 0.40, 0.22, 0.62);
      b.color(0.90, 0.97, 1.0).box(0, -0.01, -1.48, 0.18, 0.14, 0.22);
      // كابينة زجاجية مضيئة
      b.color(0.18, 0.90, 1.0).box(0, 0.24, -0.22, 0.40, 0.16, 0.78);
      b.color(0.55, 0.98, 1.0).box(0, 0.24, -0.62, 0.30, 0.10, 0.14);
      // شرائط مضيئة على الجانبين
      b.color(0.30, 0.95, 1.0);
      b.box(-0.34, 0.02, 0.1, 0.05, 0.10, 1.9);
      b.box(0.34, 0.02, 0.1, 0.05, 0.10, 1.9);
      // الجنحان (مائلة للخلف)
      b.color(0.20, 0.26, 0.40);
      b.box(-0.62, -0.04, 0.42, 0.62, 0.08, 1.05, 0.22);
      b.box(0.62, -0.04, 0.42, 0.62, 0.08, 1.05, -0.22);
      // أطراف الجنحان المضيئة
      b.color(0.35, 0.95, 1.0);
      b.box(-0.92, -0.04, 0.36, 0.07, 0.12, 1.02, 0.22);
      b.box(0.92, -0.04, 0.36, 0.07, 0.12, 1.02, -0.22);
      // زعانف علوية
      b.color(0.28, 0.90, 1.0);
      b.box(-0.24, 0.20, 0.82, 0.05, 0.26, 0.40, 0.3);
      b.box(0.24, 0.20, 0.82, 0.05, 0.26, 0.40, -0.3);
      // المحركات
      b.color(0.26, 0.30, 0.44);
      b.box(-0.28, -0.02, 1.02, 0.28, 0.28, 0.46);
      b.box(0.28, -0.02, 1.02, 0.28, 0.28, 0.46);
      b.color(1.0, 0.55, 0.15);
      b.box(-0.28, -0.02, 1.26, 0.20, 0.20, 0.05);
      b.box(0.28, -0.02, 1.26, 0.20, 0.20, 0.05);
      M.ship = b.mesh();
    }

    // الأرضية: مستطيل واحد كبير (مش شرائح)
    M.ground = new Builder().planeXZ(220, 470, -205).mesh();

    // ظل مسطح 1×1 بتدرّج ناعم (UV حقيقي)
    M.shadow = new Builder().shadowPlane().mesh();

    // مربع السماء
    M.sky = new Builder().skyQuad().mesh();

    // كوكب بعيد + حلقة
    M.planet = new Builder().sphere(1, 20, 14).mesh();

    M.count = Object.keys(M).filter(k => M[k] && M[k].vbo).length;
    return M;
  };

  SH.Meshes = M;
  SH.Builder = Builder;
})(window.SH = window.SH || {});
