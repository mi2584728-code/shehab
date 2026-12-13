/* ============================================================
   شهاب — math.js
   كل رياضيات الرسومات مكتوبة يدويًا: متجهات 3D، مصفوفات 4×4، أدوات.
   الترتيب column-major زي WebGL: العنصر (صف r، عمود c) في m[c*4+r].
   مفيش أي مكتبة هنا — كل دالة مكتوبة بمعادلتها.
   ============================================================ */
(function (SH) {
  'use strict';

  const V3 = {
    create(x, y, z) { const o = new Float32Array(3); o[0] = x || 0; o[1] = y || 0; o[2] = z || 0; return o; },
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
    len2(a) { return a[0] * a[0] + a[1] * a[1] + a[2] * a[2]; },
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
    create() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
    identity(o) {
      o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0;
      o[4] = 0; o[5] = 1; o[6] = 0; o[7] = 0;
      o[8] = 0; o[9] = 0; o[10] = 1; o[11] = 0;
      o[12] = 0; o[13] = 0; o[14] = 0; o[15] = 1;
      return o;
    },
    /* out = a × b — التطبيق: b الأول ثم a */
    multiply(o, a, b) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
      for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        o[c * 4] = a00 * b0 + a10 * b1 + a20 * b2 + a30 * b3;
        o[c * 4 + 1] = a01 * b0 + a11 * b1 + a21 * b2 + a31 * b3;
        o[c * 4 + 2] = a02 * b0 + a12 * b1 + a22 * b2 + a32 * b3;
        o[c * 4 + 3] = a03 * b0 + a13 * b1 + a23 * b2 + a33 * b3;
      }
      return o;
    },
    perspective(o, fovyRad, aspect, near, far) {
      const f = 1 / Math.tan(fovyRad / 2);
      const nf = 1 / (near - far);
      o[0] = f / aspect; o[1] = 0; o[2] = 0; o[3] = 0;
      o[4] = 0; o[5] = f; o[6] = 0; o[7] = 0;
      o[8] = 0; o[9] = 0; o[10] = (far + near) * nf; o[11] = -1;
      o[12] = 0; o[13] = 0; o[14] = 2 * far * near * nf; o[15] = 0;
      return o;
    },
    lookAt(o, eye, target, up) {
      let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
      let l = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1;
      zx /= l; zy /= l; zz /= l;
      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      l = Math.sqrt(xx * xx + xy * xy + xz * xz) || 1;
      xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;
      o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
      o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
      o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
      o[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      o[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      o[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      o[15] = 1;
      return o;
    },
    translation(o, x, y, z) {
      M4.identity(o); o[12] = x; o[13] = y; o[14] = z; return o;
    },
    scaling(o, x, y, z) {
      M4.identity(o); o[0] = x; o[5] = y; o[10] = z; return o;
    },
    rotationX(o, a) {
      const c = Math.cos(a), s = Math.sin(a);
      M4.identity(o); o[5] = c; o[6] = s; o[9] = -s; o[10] = c; return o;
    },
    rotationY(o, a) {
      const c = Math.cos(a), s = Math.sin(a);
      M4.identity(o); o[0] = c; o[2] = -s; o[8] = s; o[10] = c; return o;
    },
    rotationZ(o, a) {
      const c = Math.cos(a), s = Math.sin(a);
      M4.identity(o); o[0] = c; o[1] = s; o[4] = -s; o[5] = c; return o;
    },
    /* تركيب T × Ry × Rx × Rz × S — مصفوفات مؤقتة معاد استخدامها (بدون تخصيص) */
    compose(o, tx, ty, tz, rx, ry, rz, sx, sy, sz) {
      const cx = Math.cos(rx), sxx = Math.sin(rx);
      const cy = Math.cos(ry), syy = Math.sin(ry);
      const cz = Math.cos(rz), szz = Math.sin(rz);
      // R = Ry × Rx × Rz (بالحساب المباشر، بدون ضرب مصفوفات وسيطة)
      const r00 = cy * cz + syy * sxx * szz;
      const r01 = -cy * szz + syy * sxx * cz;
      const r02 = syy * cx;
      const r10 = cx * szz;
      const r11 = cx * cz;
      const r12 = -sxx;
      const r20 = -syy * cz + cy * sxx * szz;
      const r21 = syy * szz + cy * sxx * cz;
      const r22 = cy * cx;
      o[0] = r00 * sx; o[1] = r10 * sx; o[2] = r20 * sx; o[3] = 0;
      o[4] = r01 * sy; o[5] = r11 * sy; o[6] = r21 * sy; o[7] = 0;
      o[8] = r02 * sz; o[9] = r12 * sz; o[10] = r22 * sz; o[11] = 0;
      o[12] = tx; o[13] = ty; o[14] = tz; o[15] = 1;
      return o;
    },
    /* معكوس منقول الجزء 3×3 — عشان الإضاءة تفضل صح مع التحجيم غير المتساوي */
    normalMatrix(o3, m) {
      const a00 = m[0], a01 = m[1], a02 = m[2];
      const a10 = m[4], a11 = m[5], a12 = m[6];
      const a20 = m[8], a21 = m[9], a22 = m[10];
      const b01 = a22 * a11 - a12 * a21;
      const b11 = -a22 * a10 + a12 * a20;
      const b21 = a21 * a10 - a11 * a20;
      let det = a00 * b01 + a01 * b11 + a02 * b21;
      if (Math.abs(det) < 1e-9) { o3[0] = 1; o3[1] = 0; o3[2] = 0; o3[3] = 0; o3[4] = 1; o3[5] = 0; o3[6] = 0; o3[7] = 0; o3[8] = 1; return o3; }
      det = 1 / det;
      o3[0] = b01 * det;
      o3[1] = (-a22 * a01 + a02 * a21) * det;
      o3[2] = (a12 * a01 - a02 * a11) * det;
      o3[3] = b11 * det;
      o3[4] = (a22 * a00 - a02 * a20) * det;
      o3[5] = (-a12 * a00 + a02 * a10) * det;
      o3[6] = b21 * det;
      o3[7] = (-a21 * a00 + a01 * a20) * det;
      o3[8] = (a11 * a00 - a01 * a10) * det;
      return o3;
    },
    transformPoint(o, m, x, y, z) {
      const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
      o[0] = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
      o[1] = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
      o[2] = (m[2] * x + m[6] * y + m[10] * z + m[14]) / w;
      return o;
    }
  };

  const U = {
    clamp(v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp(a, b, t) { return a + (b - a) * t; },
    /* تنعيم مستقل عن معدل الإطارات */
    damp(a, b, k, dt) { return b + (a - b) * Math.exp(-k * dt); },
    smoothstep(a, b, x) { const t = U.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); },
    easeOutCubic(t) { const u = 1 - t; return 1 - u * u * u; },
    easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    rand(a, b) { return a + Math.random() * (b - a); },
    randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    toDeg(r) { return r * 180 / Math.PI; },
    toRad(d) { return d * Math.PI / 180; },
    /* تقريب لأقرب منزلة — للعرض في الواجهة */
    round(v, n) { const p = Math.pow(10, n || 0); return Math.round(v * p) / p; },
    /* رقم بنمط 1,234 */
    fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  };

  SH.V3 = V3; SH.M4 = M4; SH.U = U;
})(window.SH = window.SH || {});
