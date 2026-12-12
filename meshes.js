/* ===========================================================
   شهاب — meshes.js
   كل الأشكال الهندسية بتتبني بالكود: مكعب، أسطوانة، كرة، مستطيل.
   مفيش أي ملف موديل مستورد — كل رأس (vertex) محسوب هنا.
   =========================================================== */
(function (SH) {
  'use strict';

  /* ---------- باني الأشكال ----------
     بيجمع رؤوس (9 أرقام: موضع 3 + معدل طبيعي 3 + لون 3) وفهارس،
     فالشكل الواحد (زي المتسابق) بيتعمل من كذا صندوق في رسمة واحدة. */
  function Builder() { this.v = []; this.i = []; }

  Builder.prototype.box = function (cx, cy, cz, sx, sy, sz, color, ry) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const c = Math.cos(ry || 0), s = Math.sin(ry || 0);
    const rot = function (x, z) { return [x * c + z * s, -x * s + z * c]; };
    const faces = [
      [[0, 0, 1], [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]]],
      [[0, 0, -1], [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]]],
      [[1, 0, 0], [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]]],
      [[-1, 0, 0], [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]]],
      [[0, 1, 0], [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]]],
      [[0, -1, 0], [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]]]
    ];
    for (let f = 0; f < 6; f++) {
      const n = faces[f][0], cs = faces[f][1];
      const nn = rot(n[0], n[2]);
      const base = this.v.length / 9;
      for (let k = 0; k < 4; k++) {
        const r = rot(cs[k][0], cs[k][2]);
        this.v.push(cx + r[0], cy + cs[k][1], cz + r[1],
          nn[0], n[1], nn[1],
          color[0], color[1], color[2]);
      }
      this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return this;
  };

  /* كرة بنظام خطوط الطول والعرض (UV sphere) */
  Builder.prototype.sphere = function (cx, cy, cz, r, segU, segV, color) {
    segU = segU || 10; segV = segV || 8;
    const base = this.v.length / 9;
    for (let y = 0; y <= segV; y++) {
      const phi = y / segV * Math.PI;
      for (let x = 0; x <= segU; x++) {
        const th = x / segU * Math.PI * 2;
        const nx = Math.sin(phi) * Math.cos(th);
        const ny = Math.cos(phi);
        const nz = Math.sin(phi) * Math.sin(th);
        this.v.push(cx + nx * r, cy + ny * r, cz + nz * r, nx, ny, nz, color[0], color[1], color[2]);
      }
    }
    for (let y = 0; y < segV; y++) {
      for (let x = 0; x < segU; x++) {
        const a = base + y * (segU + 1) + x;
        const b = a + segU + 1;
        this.i.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    return this;
  };

  /* أسطوانة رأسية (جسم، عمود، عجلة) */
  Builder.prototype.cyl = function (cx, cy, cz, r, h, seg, color) {
    seg = seg || 10;
    const base = this.v.length / 9;
    for (let s = 0; s < seg; s++) {
      const t0 = s / seg * Math.PI * 2, t1 = (s + 1) / seg * Math.PI * 2;
      const x0 = Math.cos(t0) * r, z0 = Math.sin(t0) * r;
      const x1 = Math.cos(t1) * r, z1 = Math.sin(t1) * r;
      const n0 = [Math.cos(t0), 0, Math.sin(t0)];
      const n1 = [Math.cos(t1), 0, Math.sin(t1)];
      const y0 = cy - h / 2, y1 = cy + h / 2;
      const idx = this.v.length / 9;
      this.v.push(cx + x0, y0, cz + z0, n0[0], 0, n0[2], color[0], color[1], color[2]);
      this.v.push(cx + x1, y0, cz + z1, n1[0], 0, n1[2], color[0], color[1], color[2]);
      this.v.push(cx + x1, y1, cz + z1, n1[0], 0, n1[2], color[0], color[1], color[2]);
      this.v.push(cx + x0, y1, cz + z0, n0[0], 0, n0[2], color[0], color[1], color[2]);
      this.i.push(idx, idx + 1, idx + 2, idx, idx + 2, idx + 3);
      // الغطاء العلوي
      const capTop = this.v.length / 9;
      this.v.push(cx, y1, cz, 0, 1, 0, color[0], color[1], color[2]);
      this.v.push(cx + x0, y1, cz + z0, 0, 1, 0, color[0], color[1], color[2]);
      this.v.push(cx + x1, y1, cz + z1, 0, 1, 0, color[0], color[1], color[2]);
      this.i.push(capTop, capTop + 1, capTop + 2);
      const capBot = this.v.length / 9;
      this.v.push(cx, y0, cz, 0, -1, 0, color[0], color[1], color[2]);
      this.v.push(cx + x1, y0, cz + z1, 0, -1, 0, color[0], color[1], color[2]);
      this.v.push(cx + x0, y0, cz + z0, 0, -1, 0, color[0], color[1], color[2]);
      this.i.push(capBot, capBot + 1, capBot + 2);
    }
    return this;
  };

  Builder.prototype.build = function () {
    return { verts: new Float32Array(this.v), indices: new Uint16Array(this.i) };
  };

  /* مستطيل مسطّح (9 أرقام للرأس زي أي شكل تاني: موضع + معدل طبيعي + لون) */
  function flatQuad(w, h) {
    const v = new Float32Array([
      -w / 2, -h / 2, 0, 0, 0, 1, 1, 1, 1,
      w / 2, -h / 2, 0, 0, 0, 1, 1, 1, 1,
      w / 2, h / 2, 0, 0, 0, 1, 1, 1, 1,
      -w / 2, h / 2, 0, 0, 0, 1, 1, 1, 1
    ]);
    return { verts: v, indices: new Uint16Array([0, 1, 2, 0, 2, 3]) };
  }

  /* مستطيل البِل بورد المتوهج: المكان الرابع والخامس إحداثيات الملمس */
  function spriteQuad() {
    const v = new Float32Array([
      -0.5, -0.5, 0, 0, 1, 0, 1, 1, 1,
      0.5, -0.5, 0, 1, 1, 0, 1, 1, 1,
      0.5, 0.5, 0, 1, 0, 0, 1, 1, 1,
      -0.5, 0.5, 0, 0, 0, 0, 1, 1, 1
    ]);
    return { verts: v, indices: new Uint16Array([0, 1, 2, 0, 2, 3]) };
  }

  /* ---------- بناء كل الأشكال مرة واحدة ---------- */
  function build(R) {
    const B = new Builder();
    B.box(0, 0, 0, 1, 1, 1, [1, 1, 1]);
    const unitBox = R.createMesh(B.v.length ? new Float32Array(B.v) : null, new Uint16Array(B.i));

    const S = new Builder();
    S.sphere(0, 0, 0, 0.5, 12, 8, [1, 1, 1]);
    const unitSphere = R.createMesh(new Float32Array(S.v), new Uint16Array(S.i));

    /* الأرضية: مستطيل طويل جدًا، بيتحرك مع اللاعب بالتكرار */
    const G = new Builder();
    const w = 14, z0 = 24, z1 = -420;
    const gb = G.v.length / 9;
    const c = [1.0, 1.0, 1.0];
    G.v.push(-w / 2, 0, z0, 0, 1, 0, c[0], c[1], c[2]);
    G.v.push(w / 2, 0, z0, 0, 1, 0, c[0], c[1], c[2]);
    G.v.push(w / 2, 0, z1, 0, 1, 0, c[0], c[1], c[2]);
    G.v.push(-w / 2, 0, z1, 0, 1, 0, c[0], c[1], c[2]);
    G.i.push(gb, gb + 1, gb + 2, gb, gb + 2, gb + 3);
    const road = R.createMesh(new Float32Array(G.v), new Uint16Array(G.i));

    /* المتسابق: جسم مركّب من صناديق — رسمة واحدة لكل الجسم */
    const P = new Builder();
    const hull = [0.10, 0.30, 0.55], dark = [0.03, 0.05, 0.10], cyan = [0.15, 0.85, 1.0];
    const magenta = [1.0, 0.20, 0.75], glass = [0.35, 0.85, 1.0];
    P.box(0, 0.52, 0.0, 0.90, 0.26, 2.00, hull);          // الجسم
    P.box(0, 0.50, -1.05, 0.55, 0.20, 0.55, hull);        // المقدمة
    P.box(0, 0.40, -1.32, 0.30, 0.12, 0.22, cyan);        // أنف مضيء
    P.box(0.78, 0.46, 0.10, 0.62, 0.10, 0.95, dark);      // الجنحان
    P.box(-0.78, 0.46, 0.10, 0.62, 0.10, 0.95, dark);
    P.box(0.95, 0.46, 0.10, 0.10, 0.14, 0.95, magenta);   // أطراف النيون
    P.box(-0.95, 0.46, 0.10, 0.10, 0.14, 0.95, magenta);
    P.box(0, 0.70, -0.25, 0.44, 0.20, 0.85, glass);       // الكابينة
    P.box(0, 0.50, 0.88, 0.66, 0.30, 0.48, dark);         // المحرك
    P.box(0, 0.50, 1.14, 0.44, 0.22, 0.10, cyan);         // فوهة مضيئة
    P.box(0.30, 0.68, 0.75, 0.08, 0.26, 0.34, magenta);   // زعانف
    P.box(-0.30, 0.68, 0.75, 0.08, 0.26, 0.34, magenta);
    P.box(0, 0.30, 0.0, 0.55, 0.10, 1.6, cyan);           // قاع مضيء
    const player = R.createMesh(new Float32Array(P.v), new Uint16Array(P.i));

    return {
      box: unitBox,
      sphere: unitSphere,
      road: road,
      player: player,
      sky: R.createMesh(flatQuad(2, 2).verts, flatQuad(2, 2).indices),
      shadow: R.createMesh(flatQuad(1, 1).verts, flatQuad(1, 1).indices),
      sprite: R.createMesh(spriteQuad().verts, spriteQuad().indices)
    };
  }

  SH.Meshes = { build: build, Builder: Builder };
})(window.SH = window.SH || {});
