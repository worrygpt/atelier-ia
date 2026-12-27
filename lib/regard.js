/* Où regarde la personne ? Module pur (mesures et apprentissage), testable seul avec Node.
   On ne lit pas seulement la position de l'iris : l'image de chaque œil, redressée, dit aussi où en sont la pupille, les paupières et le blanc de l'œil. */
const Regard = (() => {
  const LX = 14, LY = 7;                         // chaque œil devient une petite image de 14 × 7
  /* place d'un œil : coins interne et externe -> repère redressé, x vers la droite de l'image */
  function repere(p, ext, int) { let a = p[ext], b = p[int]; if (a[0] > b[0]) [a, b] = [b, a]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], l }; }
  /* gris : image grise ; pts : 478 points en pixels de l'image entière (w × h). zone { x, y, w, h } : partie de l'image contenue dans gris (toute l'image si absente). */
  function traits(gris, w, h, pts, zone) {
    const zx = zone ? zone.x : 0, zy = zone ? zone.y : 0, zw = zone ? zone.w : w, zh = zone ? zone.h : h, ze = zone ? zone.zoom || 1 : 1;
    const yeux = [repere(pts, 33, 133), repere(pts, 263, 362)].sort((a, b) => a.c[0] - b.c[0]), iris = [pts[468], pts[473]].sort((a, b) => a[0] - b[0]), paup = [[159, 145], [386, 374]].map(([a, b]) => [pts[a], pts[b]]).sort((a, b) => a[0][0] - b[0][0]);
    const im = [], pos = []; let ouvert = 0;
    yeux.forEach((e, k) => {
      const [ux, uy] = e.u, lire = (a, b) => { const x = (e.c[0] + (a * ux - b * uy) * e.l - zx) * ze, y = (e.c[1] + (a * uy + b * ux) * e.l - zy) * ze, i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= zw - 1 || j >= zh - 1) return 128; const f = x - i, g = y - j, o = j * zw + i; return (gris[o] * (1 - f) + gris[o + 1] * f) * (1 - g) + (gris[o + zw] * (1 - f) + gris[o + zw + 1] * f) * g; };
      // moyenne sur de petites cases : insensible au grain de l'image
      const V = []; for (let y = 0; y < LY; y++) for (let x = 0; x < LX; x++) { let s = 0; for (let q = 0; q < 9; q++) s += lire(((x + (q % 3 + 0.5) / 3) / LX - 0.5) * 1.12, ((y + ((q / 3 | 0) + 0.5) / 3) / LY - 0.5) * 0.5); V.push(s / 9); }
      const m = V.reduce((a, b) => a + b, 0) / V.length, s = Math.sqrt(V.reduce((a, b) => a + (b - m) ** 2, 0) / V.length) || 1; V.forEach(v => im.push((v - m) / s));
      const d = [iris[k][0] - e.c[0], iris[k][1] - e.c[1]], px = (d[0] * e.u[0] + d[1] * e.u[1]) / e.l, py = (-d[0] * e.u[1] + d[1] * e.u[0]) / e.l, o = Math.hypot(paup[k][0][0] - paup[k][1][0], paup[k][0][1] - paup[k][1][1]) / e.l, hp = (-(paup[k][0][0] - e.c[0]) * e.u[1] + (paup[k][0][1] - e.c[1]) * e.u[0]) / e.l;
      // centre sombre de l'œil, recalculé sur l'image autour de l'iris
      let sx = 0, sy = 0, n = 1e-6; const R = 0.17; let haut = 0; const C = []; for (let b = -R; b <= R; b += R / 5) for (let a = -R; a <= R; a += R / 5) { const v = lire(px + a, py + b); C.push([a, b, v]); if (v > haut) haut = v; } let bas = 255; C.forEach(q => { if (q[2] < bas) bas = q[2]; }); C.forEach(([a, b, v]) => { const f = Math.max(0, 1 - (v - bas) / (0.45 * (haut - bas) + 1)) * Math.exp(-(a * a + b * b) / (2 * 0.1 * 0.1)); sx += a * f; sy += b * f; n += f; });
      pos.push(px, py, px + sx / n, py + sy / n, o, hp); ouvert += o / 2;
    });
    const G = pts[234], D = pts[454], g = G[0] < D[0] ? G : D, d = G[0] < D[0] ? D : G, larg = Math.hypot(d[0] - g[0], d[1] - g[1]) || 1, yy = (yeux[0].c[1] + yeux[1].c[1]) / 2, bas = pts[152], haut = pts[10], H = Math.hypot(bas[0] - haut[0], bas[1] - haut[1]) || 1;
    const tete = [(pts[1][0] - (g[0] + d[0]) / 2) / larg, (pts[1][1] - yy) / H, Math.atan2(d[1] - g[1], d[0] - g[0]), (pts[168][0] / w - 0.5), (pts[168][1] / h - 0.5), larg / w];
    return { im, pos, tete, ouvert };
  }

  /* Apprentissage : régression à noyau (processus gaussien simple) sur position + image + tête. Précise dès une centaine de regards. */
  function resoudre(A, B, n, k) {                 // Cholesky : A (n × n) symétrique définie positive, B (n × k)
    for (let j = 0; j < n; j++) { let s = A[j * n + j]; for (let q = 0; q < j; q++) s -= A[j * n + q] ** 2; const d = Math.sqrt(Math.max(s, 1e-9)); A[j * n + j] = d; for (let i = j + 1; i < n; i++) { let t = A[i * n + j]; for (let q = 0; q < j; q++) t -= A[i * n + q] * A[j * n + q]; A[i * n + j] = t / d; } }
    for (let c = 0; c < k; c++) { for (let i = 0; i < n; i++) { let t = B[i * k + c]; for (let q = 0; q < i; q++) t -= A[i * n + q] * B[q * k + c]; B[i * k + c] = t / A[i * n + i]; } for (let i = n - 1; i >= 0; i--) { let t = B[i * k + c]; for (let q = i + 1; q < n; q++) t -= A[q * n + i] * B[q * k + c]; B[i * k + c] = t / A[i * n + i]; } }
    return B;
  }
  const DEFAUT = { pPos: 1, pIm: 2, pTete: 0.3, lisse: 0.05, courbe: 0.3 };
  /* X : liste de traits, Y : [[x, y]]. Renvoie une fonction traits -> [x, y]. */
  function apprendre(X, Y, options) {
    const o = { ...DEFAUT, ...options }, bloc = (n, L) => { const d = L[0].length, m = Array(d).fill(0), e = Array(d).fill(0); L.forEach(v => v.forEach((x, i) => { m[i] += x / L.length; })); L.forEach(v => v.forEach((x, i) => { e[i] += (x - m[i]) ** 2 / L.length; })); const t = Math.sqrt(e.reduce((a, b) => a + b, 0)) || 1; return { d, m, e: e.map(v => Math.sqrt(v) + 0.02 * Math.sqrt(e.reduce((a, b) => a + b, 0) / d) + 1e-6), t }; };
    const S = { pos: bloc('pos', X.map(x => x.pos)), im: bloc('im', X.map(x => x.im)), tete: bloc('tete', X.map(x => x.tete)) }, poids = { pos: o.pPos, im: o.pIm, tete: o.pTete };
    const vec = x => { const v = []; for (const k of ['pos', 'im', 'tete']) { const b = S[k], w = Math.sqrt(poids[k] / b.d); for (let i = 0; i < b.d; i++) v.push(Math.max(-4, Math.min(4, (x[k][i] - b.m[i]) / (k === 'im' ? b.t / Math.sqrt(b.d) : b.e[i]))) * w); } return Float64Array.from(v); };
    const Z = X.map(vec), n = Z.length, noyau = (a, b) => { let p = 0, q = 0; for (let i = 0; i < a.length; i++) { p += a[i] * b[i]; q += (a[i] - b[i]) ** 2; } return 1 + p + o.courbe * Math.exp(-q / 2); }, my = [0, 1].map(k => Y.reduce((a, y) => a + y[k], 0) / n);
    const K = new Float64Array(n * n), B = new Float64Array(n * 2); for (let i = 0; i < n; i++) { for (let j = 0; j <= i; j++) K[i * n + j] = K[j * n + i] = noyau(Z[i], Z[j]); K[i * n + i] += o.lisse * (X[i].doute || 1); B[i * 2] = Y[i][0] - my[0]; B[i * 2 + 1] = Y[i][1] - my[1]; }
    resoudre(K, B, n, 2); return x => { const z = vec(x); let a = my[0], b = my[1]; for (let i = 0; i < n; i++) { const k = noyau(z, Z[i]); a += k * B[i * 2]; b += k * B[i * 2 + 1]; } return [a, b]; };
  }
  /* Le point regardé : immobile et calme tant que l'œil fixe, immédiat quand il saute ailleurs. */
  class Point {
    constructor() { this.p = null; this.h = []; this.v = [0, 0]; }
    passer(q, t) {
      this.h.push(q); if (this.h.length > 3) this.h.shift(); const m = [0, 1].map(k => this.h.map(a => a[k]).sort((a, b) => a - b)[this.h.length >> 1]);      // médiane de trois : une mesure folle ne compte pas
      if (!this.p || t - this.t > 500) { this.p = m; this.t = t; return this.p; }
      const dt = Math.max(1, t - this.t); this.t = t; const d = Math.hypot(m[0] - this.p[0], m[1] - this.p[1]), tau = d > 170 ? 18 : d > 80 ? 60 : 190, k = 1 - Math.exp(-dt / tau), a = this.p; this.p = [a[0] + (m[0] - a[0]) * k, a[1] + (m[1] - a[1]) * k]; return this.p;
    }
  }
  /* Regroupe les regards d'un même point de calibrage : on écarte ceux où l'œil n'était pas encore arrivé, puis on fait des moyennes. */
  function resumer(L, groupes) {
    if (L.length < 4) return []; const cle = x => [...x.pos, ...x.tete.slice(0, 2)], d = cle(L[0]).length, med = Array.from({ length: d }, (_, i) => L.map(x => cle(x)[i]).sort((a, b) => a - b)[L.length >> 1]), e = L.map(x => cle(x).reduce((a, v, i) => a + Math.abs(v - med[i]), 0)), seuil = e.slice().sort((a, b) => a - b)[Math.floor(L.length * 0.75)], B = L.filter((_, i) => e[i] <= seuil), n = Math.min(groupes || 6, B.length), S = [];
    for (let g = 0; g < n; g++) { const G = B.filter((_, i) => i % n === g), m = k => G[0][k].map((_, i) => G.reduce((a, x) => a + x[k][i], 0) / G.length); S.push({ im: m('im'), pos: m('pos'), tete: m('tete') }); } return S;
  }
  return { traits, apprendre, Point, resumer, LX, LY };
})();
if (typeof module !== 'undefined') module.exports = Regard;
