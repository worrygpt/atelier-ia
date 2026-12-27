/* Reconnaître une feuille de papier : une surface claire, peu colorée, lisse, à quatre coins.
   Le détecteur d'objets ne connaît pas le papier : sans ce contrôle il le prend pour un livre, un ordinateur ou un téléphone.
   Module pur, testable seul avec Node. */
const Feuille = (() => {
  /* px : image RGBA de w × h (320 × 180 environ). geo : VoirFormes.geometrie. Renvoie les feuilles, la plus grande d'abord. */
  function chercher(px, w, h, geo) {
    const N = w * h, L = new Float32Array(N), C = new Float32Array(N), B = new Float32Array(N); let moy = 0;
    for (let i = 0, j = 0; i < N; i++, j += 4) { const r = px[j], v = px[j + 1], b = px[j + 2], M = Math.max(r, v, b), m = Math.min(r, v, b); L[i] = r * 0.3 + v * 0.59 + b * 0.11; C[i] = (M - m) / (M + 12); moy += L[i] / N; }
    // flou léger puis pente : les bords de la feuille arrêtent le remplissage
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; B[i] = (L[i - w - 1] + L[i - w + 1] + L[i + w - 1] + L[i + w + 1] + 2 * (L[i - 1] + L[i + 1] + L[i - w] + L[i + w]) + 4 * L[i]) / 16; }
    const G = new Float32Array(N); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; G[i] = Math.hypot(B[i + 1] - B[i - 1], B[i + w] - B[i - w]); }
    const sortie = [], pile = new Int32Array(N);
    for (const pente of [5, 9, 15]) {
      const lab = new Int32Array(N); let num = 0;
      for (let i0 = 0; i0 < N; i0++) {
        if (lab[i0] || G[i0] > pente || L[i0] < Math.max(70, moy * 0.8) || C[i0] > 0.3) continue;
        num++; let haut = 0, n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, s = 0, c = 0; pile[haut++] = i0; lab[i0] = num;
        while (haut) { const i = pile[--haut], x = i % w, y = (i - x) / w; n++; s += L[i]; c += C[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < 3 || y < 3 || x > w - 4 || y > h - 4) continue; for (const j of [i - 1, i + 1, i - w, i + w]) if (!lab[j] && G[j] <= pente && Math.abs(L[j] - L[i]) < 9 && L[j] > 60 && C[j] < 0.34) { lab[j] = num; pile[haut++] = j; } }
        const l = x1 - x0 + 1, k = y1 - y0 + 1; if (n < N * 0.008 || l < h * 0.1 || k < h * 0.1 || (l > w * 0.94 && k > h * 0.94)) continue;
        // contour par balayage : premiers et derniers pixels de chaque ligne et colonne ; les trous (texte, dessin, doigts) ne comptent pas
        const P = []; for (let y = y0; y <= y1; y++) { let a = -1, b = -1; for (let x = x0; x <= x1; x++) if (lab[y * w + x] === num) { if (a < 0) a = x; b = x; } if (a >= 0) { P.push([a, y], [b, y]); } } for (let x = x0; x <= x1; x++) { let a = -1, b = -1; for (let y = y0; y <= y1; y++) if (lab[y * w + x] === num) { if (a < 0) a = y; b = y; } if (a >= 0) P.push([x, a], [x, b]); }
        const Q = quatre(P, n); if (!Q || Q.plein < 0.68 || Q.t4 < 0.9 || Q.allonge < 0.42) continue;
        // clair par rapport à ce qui l'entoure, sur la plupart des côtés
        const clair = s / n; let bord = 0, vus = 0; const cx = (Q.p[0][0] + Q.p[1][0] + Q.p[2][0] + Q.p[3][0]) / 4, cy = (Q.p[0][1] + Q.p[1][1] + Q.p[2][1] + Q.p[3][1]) / 4;
        for (let q = 0; q < 4; q++) { const a = Q.p[q], b = Q.p[(q + 1) % 4], lg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / lg, ny = -(b[0] - a[0]) / lg; if (nx * (a[0] - cx) + ny * (a[1] - cy) < 0) { nx = -nx; ny = -ny; } for (let e = 0.1; e < 0.95; e += 0.1) { const x = a[0] + (b[0] - a[0]) * e, y = a[1] + (b[1] - a[1]) * e, X = Math.round(x + nx * 5), Y = Math.round(y + ny * 5), X2 = Math.round(x - nx * 5), Y2 = Math.round(y - ny * 5), X3 = Math.round(x + nx * 10), Y3 = Math.round(y + ny * 10); if (X < 0 || Y < 0 || X >= w || Y >= h || X2 < 0 || Y2 < 0 || X2 >= w || Y2 >= h) continue; vus++; const dedans = Y2 * w + X2, autre = i => L[dedans] - L[i] > 9 || Math.abs(C[i] - C[dedans]) > 0.12; if (autre(Y * w + X) && (X3 < 0 || Y3 < 0 || X3 >= w || Y3 >= h || autre(Y3 * w + X3))) bord++;      // plus loin aussi : sinon ce n'est qu'un trait dessiné sur la feuille
          } }
        if (vus < 12 || bord / vus < 0.6 || clair < moy * 0.9) continue;
        const note = Math.min(1, 0.35 + 0.35 * (bord / vus) + 0.3 * (Q.t4 - 0.9) / 0.08) * (1 - Math.max(0, c / n - 0.16) * 2.5); if (note < 0.55) continue;
        sortie.push({ coins: Q.p, note, aire: Q.aire, x: x0, y: y0, l, h: k });
      }
    }
    sortie.sort((a, b) => b.note * Math.sqrt(b.aire) - a.note * Math.sqrt(a.aire)); const garde = []; sortie.forEach(o => { if (!garde.some(k => { const X = Math.min(k.x + k.l, o.x + o.l) - Math.max(k.x, o.x), Y = Math.min(k.y + k.h, o.y + o.h) - Math.max(k.y, o.y); return X > 0 && Y > 0 && X * Y > 0.4 * Math.min(k.l * k.h, o.l * o.h); })) garde.push(o); }); return garde.slice(0, 3);
  }
  const aire = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
  function quatre(P, n) {                       // plus petit quadrilatère autour des points
    const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), B = [], H = []; for (const q of p) { while (B.length > 1 && c(B[B.length - 2], B[B.length - 1], q) <= 0) B.pop(); B.push(q); } for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (H.length > 1 && c(H[H.length - 2], H[H.length - 1], q) <= 0) H.pop(); H.push(q); } B.pop(); H.pop(); let K = B.concat(H); const Ac = aire(K); if (K.length < 4) return null;
    while (K.length > 4) { let m = null; const k = K.length; for (let i = 0; i < k; i++) { const a = K[(i + k - 1) % k], b = K[i], e = K[(i + 1) % k], d = K[(i + 2) % k], ux = b[0] - a[0], uy = b[1] - a[1], vx = e[0] - d[0], vy = e[1] - d[1], den = ux * vy - uy * vx; if (Math.abs(den) < 1e-9) continue; const t = ((d[0] - b[0]) * vy - (d[1] - b[1]) * vx) / den, s = ((d[0] - b[0]) * uy - (d[1] - b[1]) * ux) / den; if (t < -1e-9 || s < 1 - 1e-9) continue; const q = [b[0] + ux * t, b[1] + uy * t], cout = Math.abs((e[0] - b[0]) * (q[1] - b[1]) - (e[1] - b[1]) * (q[0] - b[0])) / 2; if (!m || cout < m.cout) m = { cout, i, q }; } if (!m) return null; const j = (m.i + 1) % k; K[m.i] = m.q; K.splice(j, 1); }
    const A = aire(K), l = K.map((a, i) => Math.hypot(K[(i + 1) % 4][0] - a[0], K[(i + 1) % 4][1] - a[1])), a = (l[0] + l[2]) / 2, b = (l[1] + l[3]) / 2, par = Math.min(l[0], l[2]) / Math.max(l[0], l[2]) * Math.min(l[1], l[3]) / Math.max(l[1], l[3]); if (par < 0.5) return null;
    const an = K.map((o, i) => { const u = K[(i + 3) % 4], v = K[(i + 1) % 4]; return Math.acos(Math.max(-1, Math.min(1, ((u[0] - o[0]) * (v[0] - o[0]) + (u[1] - o[1]) * (v[1] - o[1])) / (Math.hypot(u[0] - o[0], u[1] - o[1]) * Math.hypot(v[0] - o[0], v[1] - o[1]) || 1)))) * 57.3; }); if (an.some(x => Math.abs(x - 90) > 32)) return null;
    return { p: K, aire: A, t4: Ac / A, plein: n / A, allonge: Math.min(a, b) / Math.max(a, b) };
  }
  return { chercher };
})();
if (typeof module !== 'undefined') module.exports = Feuille;
