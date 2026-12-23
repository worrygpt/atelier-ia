/* Le squelette en 3D, calé sur les articulations suivies : 183 pièces pour le corps, 27 os par main.
   Modèles : BodyParts3D, (c) The Database Center for Life Science, CC BY-SA 2.1 Japan (voir vendor/os/preparer.py et preparer_corps.py). */
const Os3D = (() => {
  const v = { moins: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], plus: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], pt: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], croix: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n: a => Math.hypot(a[0], a[1], a[2]) };
  const unite = a => { const l = v.n(a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; }, ortho = (a, u) => unite(v.plus(a, u, -v.pt(a, u)));
  let gl = null, toile = null, tete = null, prog = null, U = {}; const mailles = {};

  function preparer(w, h) {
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
        if (n.z > 0.) os *= .32; float r = n.z > 0. ? 0. : pow(1. - v, 2.4); os = mix(os, vec3(.05, 1., .30), r * .75); float a = A * mix(.86, 1., r); c = vec4(os * a, a); }`));
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    ['M', 'T', 'E', 'A'].forEach(k => { U[k] = gl.getUniformLocation(prog, k); });
  }
  function charger(nom, octets) {
    const lt = new DataView(octets.buffer, octets.byteOffset).getUint32(0, true), t = JSON.parse(new TextDecoder().decode(octets.subarray(4, 4 + lt))); let o = 4 + lt; const copie = l => { const r = octets.slice(o, o + l); o += l; return r; };
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const tampon = (cible, d) => { gl.bindBuffer(cible, gl.createBuffer()); gl.bufferData(cible, d, gl.STATIC_DRAW); };
    tampon(gl.ARRAY_BUFFER, copie(t.nv * 8)); let a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.SHORT, false, 8, 0);
    tampon(gl.ARRAY_BUFFER, copie(t.nv * 4)); a = gl.getAttribLocation(prog, 'n'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.BYTE, true, 4, 0);
    tampon(gl.ELEMENT_ARRAY_BUFFER, copie(t.ni * (t.gros ? 4 : 2))); mailles[nom] = { t, vao }; if (nom !== 'main') return;
    tete = t;
    const J = tete.J, c = J[2][1]; tete.axe = unite(c); tete.lat = ortho(v.moins(J[4][1], J[1][1]), tete.axe); tete.long = v.n(c); tete.large = v.n(v.moins(J[4][1], J[1][1]));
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

  /* main lointaine, pas suivie doigt par doigt : la main au repos, orientée comme le poignet */
  function mainSimple(W, u, l, droite, s) { const M = matrice([0, 0, 0], tete.axe, tete.lat, W, u, ortho(l, u), droite ? -1 : 1, s, s, s); return tete.pieces.map(o => [o, M]); }

  /* ----- le corps ----- */
  const melange = (A, B, t) => A.map((x, i) => x + (B[i] - x) * t), entre = (x, a, b) => Math.max(a, Math.min(b, x)), mi = (a, b) => [0, 1, 2].map(i => (a[i] + b[i]) / 2), fois = (a, k) => a.map(x => x * k);
  /* p : 33 points [x, y, z] ; vu(i) : point visible ; visage : 478 points ou null ; prises : mains suivies au bout de chaque bras */
  function poserCorps(p, vu, visage, prises) {
    const R = mailles.corps.t.J, X = [1, 0, 0], Z = [0, 0, 1], sens = -1, m = {}, mains = [];       // image en miroir : sens = -1
    const SM = mi(p[11], p[12]), LS = v.moins(p[11], p[12]), hanches = vu(23) && vu(24), rS = mi(R.epauleG, R.epauleD), rH = mi(R.hancheG, R.hancheD), tronc = v.n(v.moins(rS, rH)); let HM, LH;
    if (hanches) { HM = mi(p[23], p[24]); LH = v.moins(p[23], p[24]); }
    else { let bas = unite([-LS[1], LS[0], 0]); if (bas[1] < 0) bas = fois(bas, -1); HM = v.plus(SM, bas, v.n(LS) * 1.5); LH = LS; }
    const u = unite(v.moins(SM, HM)), sT = v.n(v.moins(SM, HM)) / tronc, sS = v.n(LS) / v.n(v.moins(R.epauleG, R.epauleD)), sl = entre(sS, sT * 0.82, sT * 1.18), s = Math.sqrt(sT * sl), lT = ortho(LS, u), lB = ortho(LH, u);
    const T = m.thorax = matrice(rS, Z, X, SM, u, lT, sens, sT, sl, s), B = m.bassin = matrice(rH, Z, X, HM, u, lB, sens, sT, entre(v.n(LH) / v.n(v.moins(R.hancheG, R.hancheD)), sT * 0.85, sT * 1.15), s);
    // tête : yeux et bouche donnent la place, l'inclinaison et la taille du crâne
    let yG, yD, bo, lat, ouvre = 0;
    if (visage) { const dz = p[0][2] - visage[1][2], q = i => [visage[i][0], visage[i][1], visage[i][2] + dz]; yG = mi(q(263), q(362)); yD = mi(q(33), q(133)); bo = q(13); lat = v.moins(q(454), q(234)); ouvre = Math.hypot(visage[14][0] - visage[13][0], visage[14][1] - visage[13][1]); }
    else { yG = p[2]; yD = p[5]; bo = mi(p[9], p[10]); lat = v.moins(p[7], p[8]); }
    const E = mi(yG, yD), E0 = [0, R.orbiteG[1] - 24, R.orbiteG[2]], u0 = unite(v.moins(E0, R.dents)), uC = unite(v.moins(E, bo)), hC = v.n(v.moins(E, bo)) / v.n(v.moins(E0, R.dents)), lC = v.n(v.moins(yG, yD)) / 64, a = visage ? 0.6 : 0.82, b = visage ? 1.6 : 1.15, sC = entre(Math.sqrt(hC * Math.max(lC, hC * 0.7)), s * a, s * b);
    const C = m.crane = matrice(E0, u0, X, E, uC, ortho(lat, uC), sens, visage ? hC : sC, visage ? Math.max(lC, hC * 0.8) : sC, sC);
    const th = entre(ouvre / Math.max(1, v.n(v.moins(E, bo))) * 0.62, 0, 0.6), co = Math.cos(th), si = Math.sin(th), ax = [0, R.oreilleG[1] - 12, R.condyleG[2]], rot = new Float32Array([1, 0, 0, 0, 0, co, si, 0, 0, -si, co, 0, 0, ax[1] - (co * ax[1] - si * ax[2]), ax[2] - (si * ax[1] + co * ax[2]), 1]);
    m.machoire = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) { let x = 0; for (let k = 0; k < 4; k++) x += C[k * 4 + l] * rot[c * 4 + k]; m.machoire[c * 4 + l] = x; }
    // un os long : u le long de l'os, l en travers
    const long = (r0, r1, P0, P1, l0, l1, k) => { const a0 = unite(v.moins(r1, r0)), a1 = unite(v.moins(P1, P0)), L = v.n(v.moins(P1, P0)) / v.n(v.moins(r1, r0)), e = k || entre(Math.sqrt(s * L), s * 0.8, s * 1.15); return matrice(r0, a0, ortho(l0, a0), P0, a1, ortho(l1, a1), sens, L, e, e); };
    const charniere = (u1, f1, signe, defaut) => { const c = fois(v.croix(u1, f1), signe), k = Math.min(1, v.n(c) * 2.2); return unite(v.plus(fois(c, k / (v.n(c) || 1)), defaut, 1 - k)); };
    [['G', 0], ['D', 1]].forEach(([c, d]) => {
      const ep = p[11 + d], cou = p[13 + d], main = prises[d], po = main ? main.pts[0] : p[15 + d], q = R;
      const place = appliquer(T, q['epaule' + c]), ecart = v.moins(ep, place), O = m['omoplate' + c] = T.slice(); for (let i = 0; i < 3; i++) O[12 + i] += ecart[i];
      m['clavicule' + c] = long(q['clav0' + c], q['clav1' + c], appliquer(T, q['clav0' + c]), appliquer(O, q['clav1' + c]), Z, u, s);
      if (vu(13 + d)) {
        const bras = unite(v.moins(cou, ep)), av = unite(v.moins(po, cou)), poignet = main || vu(15 + d), l = poignet ? charniere(bras, av, -sens, lT) : lT, H = m['humerus' + c] = long(q['epaule' + c], q['coude' + c], ep, cou, X, l);
        if (poignet) {
          const ra = main ? v.moins(main.pts[5], main.pts[17]) : v.moins(p[19 + d], p[17 + d]), rd = v.n(ra) > 2 ? ortho(ra, av) : l, e = v.n(v.moins(q['radius1' + c], q['ulna1' + c])) * s / 2, trav = v.moins(q['radius1' + c], q['ulna1' + c]);
          m['radius' + c] = long(q['radius0' + c], q['radius1' + c], appliquer(H, q['radius0' + c]), v.plus(po, rd, e * 0.8), trav, rd); m['ulna' + c] = long(q['ulna0' + c], q['ulna1' + c], appliquer(H, q['ulna0' + c]), v.plus(po, rd, -e * 1.2), trav, rd);
          if (!main) { const bout = mi(p[19 + d], p[17 + d]), dir = v.n(v.moins(bout, po)) > 4 ? unite(v.moins(bout, po)) : av; mains.push(...mainSimple(po, dir, fois(rd, -1), d === 1, s)); }
        }
      }
      if (hanches && vu(25 + d)) {
        const ha = p[23 + d], ge = p[25 + d], ch = p[27 + d], cu = unite(v.moins(ge, ha)), bas = vu(27 + d), l = bas ? charniere(cu, unite(v.moins(ch, ge)), sens, lB) : lB, F = m['femur' + c] = long(q['hanche' + c], q['genou' + c], ha, ge, X, l);
        m['rotule' + c] = F;
        if (bas) {
          const G = m['tibia' + c] = long(q['genou' + c], q['cheville' + c], ge, ch, X, l); m['rotule' + c] = melange(F, G, 0.5);
          if (vu(31 + d)) { const f0 = unite(v.moins(q['orteil' + c], q['talon' + c])), f1 = unite(v.moins(p[31 + d], p[29 + d])), k = entre(v.n(v.moins(p[31 + d], p[29 + d])) / v.n(v.moins(q['orteil' + c], q['talon' + c])), s * 0.75, s * 1.15); m['pied' + c] = matrice(q['cheville' + c], f0, ortho(X, f0), ch, f1, ortho(l, f1), sens, k, s, s); }
        }
      }
    });
    if (!hanches) delete m.bassin;
    const corps = []; mailles.corps.t.pieces.forEach(o => { const M = o.g === 'cou' ? melange(C, T, entre((o.r - 0.3) / 7, 0, 1)) : o.g === 'lombes' ? melange(T, B, (o.r - 0.5) / 5) : m[o.g]; if (M) corps.push([o, M]); });
    return { corps, mains };
  }
  /* crâne seul, quand on ne voit que le visage */
  function poserTete(visage) { const large = v.n(v.moins(visage[454], visage[234])), p = Array.from({ length: 33 }, () => visage[1].slice()), c = visage[152]; p[11] = [c[0] - large, c[1] + large * 0.9, 0]; p[12] = [c[0] + large, c[1] + large * 0.9, 0]; const r = poserCorps(p, () => false, visage, [null, null]); return r.corps.filter(([o]) => o.g === 'crane' || o.g === 'machoire'); }

  /* dessine tout et renvoie la toile à poser sur la scène. scene : { mains, corps: { pts, vu, prises } | null, visage | null } */
  function rendre(scene, opacite) {
    if (!gl) return null;
    gl.viewport(0, 0, toile.width, toile.height); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.useProgram(prog); gl.uniform2f(U.T, toile.width, toile.height); gl.uniform1f(U.A, opacite);
    const tracer = (nom, liste) => { const k = mailles[nom]; if (!k || !liste.length) return; gl.bindVertexArray(k.vao); gl.uniform1f(U.E, k.t.ech); liste.forEach(([o, M]) => { gl.uniformMatrix4fv(U.M, false, M); gl.drawElements(gl.TRIANGLES, o.n, k.t.gros ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, o.i0 * (k.t.gros ? 4 : 2)); }); };
    if (mailles.main) scene.mains.forEach(h => tracer('main', poser(h.pts, h.droite)));
    if (mailles.corps && scene.corps) { const r = poserCorps(scene.corps.pts, scene.corps.vu, scene.visage, scene.corps.prises); tracer('corps', r.corps); if (mailles.main) tracer('main', r.mains); }
    else if (mailles.corps && scene.visage) tracer('corps', poserTete(scene.visage));
    return toile;
  }
  /* la main au repos, sous forme de 21 points : sert à l'écran d'accueil */
  function repos() { const J = tete.J; return [[0, 0, 0], ...J[0], ...[1, 2, 3, 4].flatMap(k => J[k].slice(1))]; }
  return { preparer, charger, rendre, repos, a: nom => !!mailles[nom] };
})();
