/* ===========================================================
   شهاب — math.js
   رياضيات الرسومات مكتوبة يدويًا: متجهات 3D ومصفوفات 4×4.
   الترتيب column-major (زي WebGL): العنصر (صف r، عمود c) في m[c*4+r].
   مفيش أي مكتبة هنا — كل دالة محسوبة بالمعادلة بتاعتها.
   =========================================================== */
(function (SH) {
  'use strict';

  const V3 = {
    create(x, y, z) { return new Float32Array([x || 0, y || 0, z || 0]); },
    set(o, x, y, z) { o[0] = x; o[1] = y; o[2] = z; return o; },
    copy(o, a) { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; },
    add(o, a, b) { o[0] = a[0] + b[0]; o[1] = a[1] + b[1]; o[2] = a[2] + b[2]; return o; },
    sub(o, a, b) { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; return o; },
    scale(o, a, s) { o[0] = a[0] * s; o[1] = a[1] * s; o[2] = a[2] * s; return o; },
    dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
    cross(o, a, b) {
      const x = a[1] * b[2] - a[2] * b[1];
      const y = a[2] * b[0] - a[0] * b[2];
      const z = a[0] * b[1] - a[1] * b[0];
      o[0] = x; o[1] = y; o[2] = z; return o;
    },
    len(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); },
    dist(a, b) {
      const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
      return Math.sqrt(dx * dx + dy * dy + dz * dz);
    },
    norm(o, a) {
      const l = V3.len(a);
      if (l < 1e-6) { o[0] = 0; o[1] = 0; o[2] = 0; return o; }
      return V3.scale(o, a, 1 / l);
    },
    lerp(o, a, b, t) {
      o[0] = a[0] + (b[0] - a[0]) * t;
      o[1] = a[1] + (b[1] - a[1]) * t;
      o[2] = a[2] + (b[2] - a[2]) * t;
      return o;
    }
  };

  const M4 = {
    create() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    identity(o) {
      o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0;
      o[4] = 0; o[5] = 1; o[6] = 0; o[7] = 0;
      o[8] = 0; o[9] = 0; o[10] = 1; o[11] = 0;
      o[12] = 0; o[13] = 0; o[14] = 0; o[15] = 1;
      return o;
    },

    /* ضرب مصفوفتين: out = a × b (ترتيب التطبيق: b الأول ثم a) */
    multiply(o, a, b) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
      for (let i = 0; i < 4; i++) {
        const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
        o[i * 4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        o[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        o[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        o[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      }
      return o;
    },

    /* مصفوفة الإسقاط المنظوري: زاوية الرؤية fovy بالراديان */
    perspective(o, fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2);
      const nf = 1 / (near - far);
      o[0] = f / aspect; o[1] = 0; o[2] = 0; o[3] = 0;
      o[4] = 0; o[5] = f; o[6] = 0; o[7] = 0;
      o[8] = 0; o[9] = 0; o[10] = (far + near) * nf; o[11] = -1;
      o[12] = 0; o[13] = 0; o[14] = 2 * far * near * nf; o[15] = 0;
      return o;
    },

    /* مصفوفة الكاميرا: تحوّل العالم لإحداثيات الكاميرا (eye تنظر لـ center) */
    lookAt(o, eye, center, up) {
      const z = V3.norm(V3.create(), V3.sub(V3.create(), eye, center));
      const x = V3.norm(V3.create(), V3.cross(V3.create(), up, z));
      const y = V3.cross(V3.create(), z, x);
      o[0] = x[0]; o[1] = y[0]; o[2] = z[0]; o[3] = 0;
      o[4] = x[1]; o[5] = y[1]; o[6] = z[1]; o[7] = 0;
      o[8] = x[2]; o[9] = y[2]; o[10] = z[2]; o[11] = 0;
      o[12] = -V3.dot(x, eye); o[13] = -V3.dot(y, eye); o[14] = -V3.dot(z, eye); o[15] = 1;
      return o;
    },

    translation(o, x, y, z) {
      M4.identity(o); o[12] = x; o[13] = y; o[14] = z; return o;
    },
    scaling(o, x, y, z) {
      M4.identity(o); o[0] = x; o[5] = y; o[10] = z; return o;
    },
    rotationX(o, r) {
      const c = Math.cos(r), s = Math.sin(r);
      M4.identity(o); o[5] = c; o[6] = s; o[9] = -s; o[10] = c; return o;
    },
    rotationY(o, r) {
      const c = Math.cos(r), s = Math.sin(r);
      M4.identity(o); o[0] = c; o[2] = -s; o[8] = s; o[10] = c; return o;
    },
    rotationZ(o, r) {
      const c = Math.cos(r), s = Math.sin(r);
      M4.identity(o); o[0] = c; o[1] = s; o[4] = -s; o[5] = c; return o;
    },

    /* تركيب: T × Ry × Rx × Rz × S — بنستخدم ضرب المصفوفات نفسه بدل معادلة طويلة */
    compose(o, tx, ty, tz, rx, ry, rz, sx, sy, sz) {
      M4.translation(_tmpA, tx, ty, tz);
      M4.rotationY(_tmpB, ry);
      M4.multiply(_tmpC, _tmpA, _tmpB);
      M4.rotationX(_tmpB, rx);
      M4.multiply(_tmpA, _tmpC, _tmpB);
      M4.rotationZ(_tmpB, rz);
      M4.multiply(_tmpC, _tmpA, _tmpB);
      M4.scaling(_tmpB, sx, sy, sz);
      return M4.multiply(o, _tmpC, _tmpB);
    },

    /* مصفوفة المعدلات الطبيعية = منقول معكوس الجزء 3×3 (عشان الإضاءة تفضل صح مع التحجيم) */
    normalMatrix(out9, m) {
      const a00 = m[0], a01 = m[1], a02 = m[2];
      const a10 = m[4], a11 = m[5], a12 = m[6];
      const a20 = m[8], a21 = m[9], a22 = m[10];
      const b01 = a22 * a11 - a12 * a21;
      const b11 = -a22 * a10 + a12 * a20;
      const b21 = a21 * a10 - a11 * a20;
      let det = a00 * b01 + a01 * b11 + a02 * b21;
      if (Math.abs(det) < 1e-9) {
        out9[0] = 1; out9[1] = 0; out9[2] = 0; out9[3] = 0; out9[4] = 1;
        out9[5] = 0; out9[6] = 0; out9[7] = 0; out9[8] = 1; return out9;
      }
      det = 1 / det;
      const i0 = b01 * det, i1 = (-a22 * a01 + a02 * a21) * det, i2 = (a12 * a01 - a02 * a11) * det;
      const i3 = b11 * det, i4 = (a22 * a00 - a02 * a20) * det, i5 = (-a12 * a00 + a02 * a10) * det;
      const i6 = b21 * det, i7 = (-a21 * a00 + a01 * a20) * det, i8 = (a11 * a00 - a01 * a10) * det;
      // منقول
      out9[0] = i0; out9[1] = i3; out9[2] = i6;
      out9[3] = i1; out9[4] = i4; out9[5] = i7;
      out9[6] = i2; out9[7] = i5; out9[8] = i8;
      return out9;
    },

    /* تحويل نقطة بـ مصفوفة (لازم للتصادم مع الكاميرا/الشاشة) */
    transformPoint(o, m, p) {
      const x = p[0], y = p[1], z = p[2];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
      o[0] = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
      o[1] = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
      o[2] = (m[2] * x + m[6] * y + m[10] * z + m[14]) / w;
      return o;
    }
  };

  const _tmpA = M4.create(), _tmpB = M4.create(), _tmpC = M4.create();

  const U = {
    clamp(v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp(a, b, t) { return a + (b - a) * t; },
    /* تنعيم مستقل عن معدل الإطارات: t = 1 - e^(-k·dt) */
    damp(a, b, k, dt) { return U.lerp(a, b, 1 - Math.exp(-k * dt)); },
    smoothstep(e0, e1, x) {
      const t = U.clamp((x - e0) / (e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    },
    rand(a, b) { return a + Math.random() * (b - a); },
    randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    toDeg(r) { return r * 180 / Math.PI; },
    toRad(d) { return d * Math.PI / 180; }
  };

  SH.V3 = V3;
  SH.M4 = M4;
  SH.U = U;
})(window.SH = window.SH || {});
