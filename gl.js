/* ===========================================================
   شهاب — gl.js
   الغلاف الرقيق حول WebGL: شيدر واحد لكل حالات الرسم، مخازن
   بتنسيق واحد (9 أرقام لكل رأس)، ملمس توهج، وحالة الرسم.
   شيدر واحد = تبديل أقل = أسرع على الموبايل.
   =========================================================== */
(function (SH) {
  'use strict';

  const VS = `
    attribute vec3 aPos;
    attribute vec3 aNormal;   // معدل طبيعي، أو إحداثيات ملمس للسبرايت
    attribute vec3 aColor;
    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;
    uniform mat3 uNormalMat;
    varying vec3 vNormal;
    varying vec3 vWorld;
    varying vec3 vColor;
    varying vec2 vUV;
    void main() {
      vec4 world = uModel * vec4(aPos, 1.0);
      vWorld = world.xyz;
      vNormal = uNormalMat * aNormal;
      vUV = aNormal.xy;
      vColor = aColor;
      gl_Position = uProj * uView * world;
    }`;

  const FS = `
    precision mediump float;
    varying vec3 vNormal;
    varying vec3 vWorld;
    varying vec3 vColor;
    varying vec2 vUV;
    uniform vec3 uLightDir;
    uniform vec3 uCamPos;
    uniform vec3 uTint;
    uniform vec3 uEmissive;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform float uEmissiveAmount;
    uniform float uAlpha;
    uniform float uTime;
    uniform float uMode;      // 0 عادي، 1 أرضية، 2 نبض، 3 بدون إضاءة، 4 سبرايت
    uniform float uLaneWidth;
    uniform float uScroll;
    uniform sampler2D uTex;

    void main() {
      vec3 col;
      if (uMode > 3.5) {
        vec4 t = texture2D(uTex, vUV);
        gl_FragColor = vec4(uTint * t.rgb, uAlpha * t.a);
        return;
      } else if (uMode > 2.5) {
        col = vColor * uTint;
      } else {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(uCamPos - vWorld);
        vec3 L = normalize(uLightDir);
        vec3 base = vColor * uTint;
        float diff = max(dot(N, L), 0.0);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 42.0) * 0.45;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        col = base * (0.38 + 0.95 * diff) + vec3(spec) + rim * base * 1.1;
        col += uEmissive * base * uEmissiveAmount;

        if (uMode > 0.5 && uMode < 1.5) {
          // خطوط الحارات: محسوبة رياضياً من إحداثيات العالم (بدون صورة)
          float cell = mod(vWorld.x + uLaneWidth * 0.5, uLaneWidth) - uLaneWidth * 0.5;
          float edge = 1.0 - smoothstep(0.02, 0.075, abs(abs(cell) - uLaneWidth * 0.5));
          float dash = step(0.55, fract((vWorld.z + uScroll) * 0.09));
          col += vec3(0.10, 0.85, 1.0) * edge * dash * 1.35;
          col += vec3(0.55, 0.10, 0.85) * 0.06 * (0.5 + 0.5 * sin(vWorld.z * 0.4 - uTime * 6.0));
          // شبكة خفيفة كل 8 متر بتدي إحساس بالسرعة
          col += vec3(0.07, 0.10, 0.19) * step(0.985, fract((vWorld.z + uScroll) * 0.125));
        } else if (uMode > 1.5 && uMode < 2.5) {
          col += uEmissive * base * (0.45 + 0.55 * sin(uTime * 4.0 + vWorld.z * 0.5));
        }
      }

      float d = length(uCamPos - vWorld);
      float fog = 1.0 - exp(-pow(d * uFogDensity, 2.0));
      col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
      gl_FragColor = vec4(col, uAlpha);
    }`;

  function compile(gl, type, src, label) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      console.error('[شيدر] خطأ في ' + label + ': ' + log);
      throw new Error('shader ' + label + ': ' + log);
    }
    return sh;
  }

  function program(gl, vsSrc, fsSrc, label) {
    const vs = compile(gl, gl.VERTEX_SHADER, vsSrc, label + '.vs');
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc, label + '.fs');
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.bindAttribLocation(p, 1, 'aNormal');
    gl.bindAttribLocation(p, 2, 'aColor');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('link ' + label + ': ' + gl.getProgramInfoLog(p));
    }
    gl.deleteShader(vs); gl.deleteShader(fs);
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      const nm = info.name.replace(/\[0\]$/, '');
      u[nm] = gl.getUniformLocation(p, nm);
    }
    return { id: p, u: u };
  }

  /* ملمس التوهج: دايرة بيضاء بتدرّج شفافية — بتتعمل في مصفوفة بايتات */
  function glowTexture(gl, size) {
    const s = size || 64;
    const data = new Uint8Array(s * s * 4);
    const c = (s - 1) / 2;
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const dx = (x - c) / c, dy = (y - c) / c;
        let a = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
        a = a * a * a;
        const i = (y * s + x) * 4;
        data[i] = 255; data[i + 1] = 255; data[i + 2] = 255;
        data[i + 3] = Math.round(a * 255);
      }
    }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, s, s, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  const EMPTY = {};
  const WHITE = new Float32Array([1, 1, 1]);
  const BLACK = new Float32Array([0, 0, 0]);

  function init(canvas, opts) {
    const attrs = {
      alpha: false, depth: true, stencil: false,
      antialias: !!(opts && opts.antialias),
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
      premultipliedAlpha: false
    };
    let gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
    if (!gl) return null;

    const prog = program(gl, VS, FS, 'main');
    const u = prog.u;

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clearColor(0.02, 0.024, 0.05, 1);

    const R = {
      gl: gl,
      canvas: canvas,
      prog: prog,
      glowTex: glowTexture(gl),
      proj: new Float32Array(16),
      view: new Float32Array(16),
      normal9: new Float32Array(9),
      camPos: new Float32Array(3),
      stats: { draws: 0, tris: 0 },
      _bound: null,

      /* كل المخازن بنفس التنسيق: موضع(3) + معدل طبيعي(3) + لون(3) */
      createMesh(verts, indices) {
        const vbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
        const ibo = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        return { vbo: vbo, ibo: ibo, count: indices.length };
      },

      bindMesh(mesh) {
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      },

      setCamera(proj, view, camPos) {
        R.proj.set(proj);
        R.view.set(view);
        R.camPos.set(camPos);
      },

      beginFrame(fogColor, fogDensity, time, laneWidth, scroll) {
        gl.useProgram(prog.id);
        gl.uniformMatrix4fv(u.uProj, false, R.proj);
        gl.uniformMatrix4fv(u.uView, false, R.view);
        gl.uniform3fv(u.uCamPos, R.camPos);
        gl.uniform3fv(u.uFogColor, fogColor);
        gl.uniform1f(u.uFogDensity, fogDensity);
        gl.uniform1f(u.uTime, time);
        gl.uniform1f(u.uLaneWidth, laneWidth || 2.4);
        gl.uniform1f(u.uScroll, scroll || 0);
        gl.uniform3f(u.uLightDir, 0.35, 0.9, 0.25);
        gl.uniform1i(u.uTex, 0);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, R.glowTex);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.enable(gl.CULL_FACE);
        R.stats.draws = 0; R.stats.tris = 0;
        R._bound = null;
      },

      /* رسم جسم مضاء: o = {tint, emissive, emissiveAmount, alpha, mode} */
      drawLit(mesh, model, o) {
        o = o || EMPTY;
        R.bindMesh(mesh);
        gl.uniformMatrix4fv(u.uModel, false, model);
        SH.M4.normalMatrix(R.normal9, model);
        gl.uniformMatrix3fv(u.uNormalMat, false, R.normal9);
        gl.uniform3fv(u.uTint, o.tint || WHITE);
        gl.uniform3fv(u.uEmissive, o.emissive || BLACK);
        gl.uniform1f(u.uEmissiveAmount, o.emissiveAmount === undefined ? 0.55 : o.emissiveAmount);
        gl.uniform1f(u.uAlpha, o.alpha === undefined ? 1 : o.alpha);
        gl.uniform1f(u.uMode, o.mode || 0);
        const blended = o.alpha !== undefined && o.alpha < 1;
        if (blended) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
        }
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
        R.stats.draws++;
        R.stats.tris += mesh.count / 3;
        if (blended) {
          gl.disable(gl.BLEND);
          gl.depthMask(true);
        }
      },

      /* رسم بدون إضاءة: o = {tint, alpha, additive} */
      drawFlat(mesh, model, o) {
        o = o || EMPTY;
        R.bindMesh(mesh);
        gl.uniformMatrix4fv(u.uModel, false, model);
        gl.uniform3fv(u.uTint, o.tint || WHITE);
        gl.uniform1f(u.uAlpha, o.alpha === undefined ? 1 : o.alpha);
        gl.uniform1f(u.uMode, 3);
        if (o.additive) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.depthMask(false);
        } else if (o.alpha !== undefined && o.alpha < 1) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
        } else {
          gl.disable(gl.BLEND);
        }
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
        R.stats.draws++;
        R.stats.tris += mesh.count / 3;
        if (o.additive || (o.alpha !== undefined && o.alpha < 1)) {
          gl.disable(gl.BLEND);
          gl.depthMask(true);
        }
      },

      /* بِل بورد متوهج: color = [r,g,b,a] */
      drawSprite(mesh, model, color, blend) {
        R.bindMesh(mesh);
        gl.uniformMatrix4fv(u.uModel, false, model);
        gl.uniform3f(u.uTint, color[0], color[1], color[2]);
        gl.uniform1f(u.uAlpha, color[3]);
        gl.uniform1f(u.uMode, 4);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, blend === 'normal' ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
        gl.depthMask(false);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        R.stats.draws++;
        R.stats.tris += mesh.count / 3;
      },

      clear(r, g, b) {
        gl.clearColor(r, g, b, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      },

      resize(cssW, cssH, pixelRatio) {
        const w = Math.max(1, Math.floor(cssW * pixelRatio));
        const h = Math.max(1, Math.floor(cssH * pixelRatio));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w; canvas.height = h;
        }
        gl.viewport(0, 0, w, h);
        return { w: w, h: h, aspect: w / h };
      }
    };
    return R;
  }

  SH.GL = { init: init };
})(window.SH = window.SH || {});
