/* Les 27 os de la main, en 3D, calés sur les articulations suivies.
   Modèles : BodyParts3D, (c) The Database Center for Life Science, CC BY-SA 2.1 Japan (voir vendor/os/preparer.py). */
const OsMain = (() => {
  const v = { moins: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], plus: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], pt: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], croix: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n: a => Math.hypot(a[0], a[1], a[2]) };
  const unite = a => { const l = v.n(a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; }, ortho = (a, u) => unite(v.plus(a, u, -v.pt(a, u)));
  let gl = null, toile = null, tete = null, prog = null, U = {}, vao = null;

  function preparer(octets, w, h) {
    const vue = new DataView(octets.buffer, octets.byteOffset), lt = vue.getUint32(0, true); tete = JSON.parse(new TextDecoder().decode(octets.subarray(4, 4 + lt)));
    toile = document.createElement('canvas'); toile.width = w; toile.height = h; gl = toile.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!gl) throw new Error('webgl2 indisponible');
    const ombre = (t, c) => { const s = gl.createShader(t); gl.shaderSource(s, c); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, ombre(gl.VERTEX_SHADER, `#version 300 es
      in vec3 p; in vec3 n; uniform mat4 M; uniform vec2 T; uniform float E; out vec3 N; out vec3 Q;
      void main(){ vec4 q = M * vec4(p * E, 1.); N = mat3(M) * n; Q = p * E; gl_Position = vec4(q.x / T.x * 2. - 1., 1. - q.y / T.y * 2., clamp(q.z / 2600., -.98, .98), 1.); }`));
    gl.attachShader(prog, ombre(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float; in vec3 N; in vec3 Q; uniform float A; out vec4 c;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); }
      float b(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){ vec3 n = normalize(N); float v = abs(n.z), l = max(0., dot(n, normalize(vec3(-.45, -.65, -.62)))), g = b(Q * 1.1) * .6 + b(Q * 3.) * .4;
        float d = .20 + .85 * l; vec3 os = mix(vec3(.60, .74, .62), vec3(.95, 1., .93), .45 + .55 * g) * d; os += vec3(.8, 1., .85) * pow(l, 24.) * .35;
        float r = pow(1. - v, 2.4); os = mix(os, vec3(.05, 1., .30), r * .75); float a = A * mix(.86, 1., r); c = vec4(os * a, a); }`));
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    let o = octets.byteOffset + 4 + lt; const copie = l => { const r = octets.slice(o - octets.byteOffset, o - octets.byteOffset + l); o += l; return r; };
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const tampon = (cible, d) => { gl.bindBuffer(cible, gl.createBuffer()); gl.bufferData(cible, d, gl.STATIC_DRAW); };
    tampon(gl.ARRAY_BUFFER, copie(tete.nv * 8)); let a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.SHORT, false, 8, 0);
    tampon(gl.ARRAY_BUFFER, copie(tete.nv * 4)); a = gl.getAttribLocation(prog, 'n'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.BYTE, true, 4, 0);
    tampon(gl.ELEMENT_ARRAY_BUFFER, copie(tete.ni * 2)); ['M', 'T', 'E', 'A'].forEach(k => { U[k] = gl.getUniformLocation(prog, k); });
    const J = tete.J, c = J[2][1]; tete.axe = unite(c); tete.lat = ortho(v.moins(J[4][1], J[1][1]), tete.axe); tete.long = v.n(c); tete.large = v.n(v.moins(J[4][1], J[1][1]));
    return true;
  }

  // la transformation qui envoie l'os du modèle (de p0 à p1, travers l0) sur l'os suivi (de P0 à P1, travers l1)
  function matrice(p0, u0, l0, P0, u1, l1, sens, su, sl, sw) {
    const w0 = v.croix(u0, l0), w1 = v.croix(u1, l1).map(x => x * sens), m = new Float32Array(16);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 4 + r] = u1[r] * su * u0[c] + l1[r] * sl * l0[c] + w1[r] * sw * w0[c];
    for (let r = 0; r < 3; r++) m[12 + r] = P0[r] - (m[r] * p0[0] + m[4 + r] * p0[1] + m[8 + r] * p0[2]); m[15] = 1; return m;
  }
  const appliquer = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);

  /* p : 21 points [x, y, z] en pixels ; droite : main droite de la personne (image en miroir) */
  function poser(p, droite) {
    const J = tete.J, sens = droite ? -1 : 1, axe = unite(v.moins(p[9], p[0])), lat = ortho(v.moins(p[17], p[5]), axe), sL = v.n(v.moins(p[9], p[0])) / tete.long, sl = v.n(v.moins(p[17], p[5])) / tete.large, s = Math.sqrt(sL * Math.max(sl, sL * 0.75));
    const paume = matrice([0, 0, 0], tete.axe, tete.lat, p[0], axe, lat, sens, sL, sl, s), sorties = [];
    const latR = v.moins(J[4][1], J[1][1]), latT = v.moins(p[17], p[5]);
    const cibles = J.map((j, k) => { const b = 1 + k * 4, base = appliquer(paume, j[0]); if (!k) { const q = p[1]; return [base.map((x, i) => x * 0.65 + q[i] * 0.35), p[2], p[3], v.plus(p[3], v.moins(p[4], p[3]), 0.90)]; } return [base, p[b], p[b + 1], p[b + 2], v.plus(p[b + 2], v.moins(p[b + 3], p[b + 2]), 0.90)]; });
    for (const o of tete.pieces) {
      if (o.carpe) { sorties.push([o, paume]); continue; }
      const k = o.doigt, i = o.rang, a = J[k][i], b = J[k][i + 1], A = cibles[k][i], B = cibles[k][i + 1], u0 = unite(v.moins(b, a)), u1 = unite(v.moins(B, A)), l0 = k ? ortho(latR, u0) : unite(v.croix(v.moins(J[1][1], J[0][0]), u0)), l1 = k ? ortho(latT, u1) : unite(v.croix(v.moins(p[5], cibles[0][0]), u1)).map(x => x * sens);
      const L = v.n(v.moins(B, A)) / v.n(v.moins(b, a)), e = Math.max(s * 0.8, Math.min(s * 1.15, Math.sqrt(s * L))); sorties.push([o, matrice(a, u0, l0, A, u1, l1, sens, L, e, e)]);
    }
    return sorties;
  }

  /* dessine une ou deux mains et renvoie la toile à poser sur la scène */
  function rendre(mains, opacite) {
    if (!gl) return null;
    gl.viewport(0, 0, toile.width, toile.height); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.useProgram(prog); gl.bindVertexArray(vao); gl.uniform2f(U.T, toile.width, toile.height); gl.uniform1f(U.E, tete.ech); gl.uniform1f(U.A, opacite);
    mains.forEach(m => poser(m.pts, m.droite).forEach(([o, M]) => { gl.uniformMatrix4fv(U.M, false, M); gl.drawElements(gl.TRIANGLES, o.n, gl.UNSIGNED_SHORT, o.i0 * 2); }));
    return toile;
  }
  /* la main au repos, sous forme de 21 points : sert à l'écran d'accueil */
  function repos() { const J = tete.J; return [[0, 0, 0], ...J[0], ...[1, 2, 3, 4].flatMap(k => J[k].slice(1))]; }
  return { preparer, rendre, repos, pret: () => !!gl };
})();
