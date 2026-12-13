/* ============================================================
   شهاب — gl.js
   غلاف رقيق حول WebGL 1: شيدر واحد لكل حالات الرسم، مخازن بتنسيق
   واحد (9 أرقام لكل رأس)، ملمس توهج مولّد، دفعات سبرايت، حالة الرسم.
   ============================================================ */
(function (SH) {
  'use strict';

  const VS = `
    attribute vec3 aPos;
    attribute vec3 aNormal;   // معدل طبيعي، أو إحداثيات ملمس للسبرايت
    attribute vec3 aColor;    // لون الرأس (للسبرايت: rgb + alpha في aNormal.z)
    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;
    uniform mat3 uNormalMat;
    varying vec3 vNormal;
    varying vec3 vWorld;
    varying vec3 vColor;
    varying vec2 vUV;
    varying float vAlpha;
    void main() {
      vec4 world = uModel * vec4(aPos, 1.0);
      vWorld = world.xyz;
      vNormal = uNormalMat * aNormal;
      vUV = aNormal.xy;
      vColor = aColor;
      vAlpha = aNormal.z;
      gl_Position = uProj * uView * world;
    }`;

  const FS = `
    precision mediump float;
    varying vec3 vNormal;
    varying vec3 vWorld;
    varying vec3 vColor;
    varying vec2 vUV;
    varying float vAlpha;
    uniform vec3 uLightDir;
    uniform vec3 uCamPos;
    uniform vec3 uTint;
    uniform vec3 uEmissive;
    uniform vec3 uFogColor;
    uniform vec3 uSkyTop;
    uniform vec3 uSkyBottom;
    uniform vec3 uSkyAccent;
    uniform float uFogDensity;
    uniform float uEmissiveAmt;
    uniform float uAlpha;
    uniform float uTime;
    uniform float uMode;      // 0 عادي، 1 أرضية، 2 نبض، 3 مسطح، 4 سبرايت جمعي، 5 سبرايت عادي، 6 سماء
    uniform float uLaneWidth;
    uniform float uScroll;
    uniform float uProgress;
    uniform sampler2D uTex;

    void main() {
      // ---- سماء متدرجة (مربع ملء الشاشة، vUV من 0..1) ----
      if (uMode > 5.5) {
        float y = vUV.y;
        vec3 col = mix(uSkyBottom, uSkyTop, smoothstep(0.0, 1.0, y));
        // شريط سديم بعيد بيتحرك ببطء
        float band = sin(vUV.x * 5.2 + uTime * 0.07) * 0.5 + 0.5;
        float band2 = sin(vUV.x * 2.1 - uTime * 0.05 + 1.7) * 0.5 + 0.5;
        col += uSkyAccent * (band * band2) * 0.28 * smoothstep(0.1, 0.85, y);
        // وهج أفق قريب من الأسفل
        col += uSkyAccent * 0.5 * pow(1.0 - y, 6.0);
        gl_FragColor = vec4(col, 1.0);
        return;
      }
      // ---- سبرايتات ----
      if (uMode > 3.5) {
        vec4 t = texture2D(uTex, vUV);
        if (uMode < 4.5) {
          // جمعي: rgb × الملمس × الشفافية
          gl_FragColor = vec4(vColor * t.a * vAlpha * uAlpha, 1.0);
        } else {
          // عادي (ظل): أسود بشفافية الملمس
          gl_FragColor = vec4(vColor, t.a * vAlpha * uAlpha);
        }
        return;
      }

      vec3 base = vColor * uTint;
      vec3 col;
      if (uMode > 2.5) {
        col = base;
      } else {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(uCamPos - vWorld);
        vec3 L = normalize(uLightDir);
        float diff = max(dot(N, L), 0.0);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 42.0) * 0.35;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        col = base * (0.30 + 0.70 * diff) + vec3(spec) * 0.45 + rim * base * 0.5;
        col += uEmissive * base * uEmissiveAmt;
        if (uMode > 1.5 && uMode < 2.5) {
          // نبض: الإضاءة الذاتية بتتنفس
          float pulse = 0.5 + 0.5 * sin(uTime * 3.4 + vWorld.z * 0.35);
          col += base * uEmissiveAmt * pulse * 0.6;
        }
        if (uMode > 0.5 && uMode < 1.5) {
          // ---- أرضية الطريق: خطوط الحارات والشبكة محسوبة رياضيًا ----
          float halfW = uLaneWidth * 2.5;
          float fade = 1.0 - smoothstep(60.0, 190.0, abs(vWorld.z));
          float cell = mod(vWorld.x + uLaneWidth * 0.5, uLaneWidth) - uLaneWidth * 0.5;
          float lineW = 0.012 + 0.0017 * abs(vWorld.z);
          float edge = 1.0 - smoothstep(lineW, lineW * 2.2, abs(cell));
          float dash = step(0.42, fract((vWorld.z + uScroll) * 0.055));
          col += vec3(0.12, 0.86, 1.0) * edge * dash * 0.95 * fade;
          // حدود الطريق
          float side = 1.0 - smoothstep(0.05, 0.14, abs(abs(vWorld.x) - halfW));
          col += vec3(0.85, 0.25, 1.0) * side * 1.2 * (0.35 + 0.65 * fade);
          // شبكة عرضية خفيفة = إحساس بالسرعة
          col += vec3(0.07, 0.10, 0.22) * step(0.988, fract((vWorld.z + uScroll) * 0.0625)) * fade;
          // توهج بنفسجي ماشي مع الطريق
          col += vec3(0.42, 0.10, 0.85) * 0.05 * (0.5 + 0.5 * sin(vWorld.z * 0.35 - uTime * 5.0));
        }
      }
      // ---- ضباب أسّي تربيعي ----
      float d = length(uCamPos - vWorld) * uFogDensity;
      float fog = 1.0 - exp(-d * d);
      col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
      gl_FragColor = vec4(col, uAlpha);
    }`;

  const MAX_SPRITES = 900;
  const FLOATS_PER_VERT = 9;
  const VERTS_PER_SPRITE = 6;

  const GL = {
    gl: null, canvas: null, prog: null, u: {}, tex: null,
    mode: 0, drawCalls: 0, tris: 0, proj: null, view: null, normalMat: null,
    camRight: [1, 0, 0], camUp: [0, 1, 0],
    glow: null, shadow: null,

    compile(type, src) {
      const gl = this.gl;
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        throw new Error('فشل تجميع الشيدر: ' + log);
      }
      return s;
    },

    init(canvas) {
      this.canvas = canvas;
      const opts = { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
      const gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
      if (!gl) return false;
      this.gl = gl;
      const vs = this.compile(gl.VERTEX_SHADER, VS);
      const fs = this.compile(gl.FRAGMENT_SHADER, FS);
      const p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.bindAttribLocation(p, 0, 'aPos');
      gl.bindAttribLocation(p, 1, 'aNormal');
      gl.bindAttribLocation(p, 2, 'aColor');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('فشل ربط البرنامج: ' + gl.getProgramInfoLog(p));
      gl.useProgram(p);
      this.prog = p;
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        const name = info.name.replace('[0]', '');
        this.u[name] = gl.getUniformLocation(p, info.name);
      }
      this.tex = this.makeGlowTexture(64);
      this.proj = SH.M4.create();
      this.view = SH.M4.create();
      this.normalMat = new Float32Array(9);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.clearColor(0.02, 0.02, 0.06, 1);
      this.glow = this.makeBatch(MAX_SPRITES);
      this.shadow = this.makeBatch(120);
      return true;
    },

    /* ملمس توهج دائري 64×64 مولّد في مصفوفة بايتات (مفيش أي صورة مستوردة) */
    makeGlowTexture(size) {
      const gl = this.gl;
      const data = new Uint8Array(size * size * 4);
      const c = (size - 1) / 2;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = (x - c) / c, dy = (y - c) / c;
          const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
          const a = Math.pow(1 - d, 3);
          const i = (y * size + x) * 4;
          data[i] = 255; data[i + 1] = 255; data[i + 2] = 255;
          data[i + 3] = Math.round(a * 255);
        }
      }
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    },

    /* مخزن ثابت: تنسيق واحد لكل الأشكال (موضع 3 + معدل/UV 3 + لون 3) */
    mesh(verts, indices) {
      const gl = this.gl;
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      let maxIndex = 0;
      for (let i = 0; i < indices.length; i++) if (indices[i] > maxIndex) maxIndex = indices[i];
      return { vbo, ibo, count: indices.length, verts: verts.length / FLOATS_PER_VERT, maxIndex: maxIndex };
    },

    makeBatch(max) {
      const gl = this.gl;
      const data = new Float32Array(max * VERTS_PER_SPRITE * FLOATS_PER_VERT);
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      return { data, vbo, n: 0, max };
    },

    beginBatch(batch) { batch.n = 0; },

    /* سبرايت بِل بورد في العالم: موضع، مقاس، لون، شفافية */
    push(batch, x, y, z, size, r, g, b, a) {
      if (batch.n >= batch.max) return;
      const d = batch.data;
      const r3 = this.camRight, u3 = this.camUp;
      const sx = size, sy = size;
      const ax = r3[0] * sx, ay = r3[1] * sx, az = r3[2] * sx;
      const bx = u3[0] * sy, by = u3[1] * sy, bz = u3[2] * sy;
      const corners = [
        [-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1],
        [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]
      ];
      let o = batch.n * VERTS_PER_SPRITE * FLOATS_PER_VERT;
      for (let i = 0; i < 6; i++) {
        const c = corners[i];
        d[o] = x + ax * c[0] + bx * c[1];
        d[o + 1] = y + ay * c[0] + by * c[1];
        d[o + 2] = z + az * c[0] + bz * c[1];
        d[o + 3] = c[2];
        d[o + 4] = c[3];
        d[o + 5] = a;
        d[o + 6] = r; d[o + 7] = g; d[o + 8] = b;
        o += FLOATS_PER_VERT;
      }
      batch.n++;
    },

    flushBatch(batch, additive) {
      if (!batch.n) return;
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, batch.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch.data.subarray(0, batch.n * VERTS_PER_SPRITE * FLOATS_PER_VERT));
      this.bindAttribs();
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      if (additive) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(this.u.uMode, additive ? 4 : 5);
      gl.uniformMatrix4fv(this.u.uModel, false, IDENT);
      gl.drawArrays(gl.TRIANGLES, 0, batch.n * VERTS_PER_SPRITE);
      this.drawCalls++;
      this.tris += batch.n * 2;
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
    },

    bindAttribs() {
      const gl = this.gl;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, FLOATS_PER_VERT * 4, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, FLOATS_PER_VERT * 4, 3 * 4);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, FLOATS_PER_VERT * 4, 6 * 4);
    },

    /* تمرير الحالة المشتركة مرة واحدة في الإطار */
    setCommon(o) {
      const gl = this.gl;
      gl.uniformMatrix4fv(this.u.uProj, false, this.proj);
      gl.uniformMatrix4fv(this.u.uView, false, this.view);
      gl.uniform3fv(this.u.uCamPos, o.camPos);
      gl.uniform3fv(this.u.uLightDir, o.lightDir);
      gl.uniform3fv(this.u.uFogColor, o.fogColor);
      gl.uniform3fv(this.u.uSkyTop, o.skyTop);
      gl.uniform3fv(this.u.uSkyBottom, o.skyBottom);
      gl.uniform3fv(this.u.uSkyAccent, o.skyAccent);
      gl.uniform1f(this.u.uFogDensity, o.fogDensity);
      gl.uniform1f(this.u.uTime, o.time);
      gl.uniform1f(this.u.uLaneWidth, o.laneWidth);
      gl.uniform1f(this.u.uScroll, o.scroll);
      gl.uniform1f(this.u.uProgress, o.progress);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(this.u.uTex, 0);
      this.drawCalls = 0;
      this.tris = 0;
      // محاور الكاميرا للسبرايتات (من صفوف مصفوفة العرض)
      const v = this.view;
      this.camRight[0] = v[0]; this.camRight[1] = v[4]; this.camRight[2] = v[8];
      this.camUp[0] = v[1]; this.camUp[1] = v[5]; this.camUp[2] = v[9];
    },

    /* رسم جسم واحد بمصفوفة نموذج */
    draw(mesh, model, mode, tint, emissive, emissiveAmt, alpha) {
      const gl = this.gl;
      gl.uniform1f(this.u.uMode, mode || 0);
      gl.uniformMatrix4fv(this.u.uModel, false, model);
      SH.M4.normalMatrix(this.normalMat, model);
      gl.uniformMatrix3fv(this.u.uNormalMat, false, this.normalMat);
      gl.uniform3fv(this.u.uTint, tint || WHITE);
      gl.uniform3fv(this.u.uEmissive, emissive || ZERO3);
      gl.uniform1f(this.u.uEmissiveAmt, emissiveAmt === undefined ? 0.0 : emissiveAmt);
      gl.uniform1f(this.u.uAlpha, alpha === undefined ? 1.0 : alpha);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      this.bindAttribs();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      this.drawCalls++;
      this.tris += mesh.count / 3;
    },

    /* السماء: مربع في إحداثيات القطع — بيتفرض له مصفوفة وحدة مؤقتًا */
    drawSky(mesh, time) {
      const gl = this.gl;
      gl.uniformMatrix4fv(this.u.uProj, false, IDENT);
      gl.uniformMatrix4fv(this.u.uView, false, IDENT);
      gl.uniformMatrix4fv(this.u.uModel, false, IDENT);
      gl.uniformMatrix3fv(this.u.uNormalMat, false, IDENT3);
      gl.uniform1f(this.u.uMode, 6);
      gl.uniform1f(this.u.uAlpha, 1);
      gl.uniform1f(this.u.uTime, time);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      this.bindAttribs();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      this.drawCalls++;
      this.tris += mesh.count / 3;
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      // نرجّع مصفوفات الكاميرا الحقيقية
      gl.uniformMatrix4fv(this.u.uProj, false, this.proj);
      gl.uniformMatrix4fv(this.u.uView, false, this.view);
    },

    /* سبرايت مسطح (ظل) على الأرض: مستطيل أفقي */
    shadowQuad(mesh, x, z, sx, sz, alpha) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.tex); // ملمس ناعم: الظل بيخفّ عند الحواف
      gl.uniform1f(this.u.uMode, 5);
      SH.M4.compose(this.modelTmp || (this.modelTmp = SH.M4.create()), x, 0.02, z, 0, 0, 0, sx, 1, sz);
      gl.uniformMatrix4fv(this.u.uModel, false, this.modelTmp);
      SH.M4.normalMatrix(this.normalMat, this.modelTmp);
      gl.uniformMatrix3fv(this.u.uNormalMat, false, this.normalMat);
      gl.uniform3fv(this.u.uTint, ZERO3);
      gl.uniform1f(this.u.uAlpha, alpha);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      this.bindAttribs();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      this.drawCalls++;
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
    },

    resize(w, h, dpr) {
      const gl = this.gl;
      const c = this.canvas;
      const pw = Math.max(1, Math.floor(w * dpr));
      const ph = Math.max(1, Math.floor(h * dpr));
      if (c.width !== pw || c.height !== ph) {
        c.width = pw; c.height = ph;
        c.style.width = w + 'px';
        c.style.height = h + 'px';
      }
      gl.viewport(0, 0, pw, ph);
    },

    clear(r, g, b) {
      const gl = this.gl;
      gl.clearColor(r, g, b, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }
  };

  const IDENT = SH.M4.create();
  const IDENT3 = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const WHITE = new Float32Array([1, 1, 1]);
  const ZERO3 = new Float32Array([0, 0, 0]);

  SH.GL = GL;
})(window.SH = window.SH || {});
