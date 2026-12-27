/* Voir une forme dessinée devant la caméra : cercle, carré, rectangle, triangle, étoile.
   Trait foncé sur fond clair ou clair sur fond foncé, fin ou épais, feuille penchée, loin ou mal éclairée.
   Module pur : tourne dans un fil à part, testable seul avec Node (tests/test_feuilles.js). */
const VoirFormes = (() => {
  /* maximum ou minimum dans un carré de côté 2r+1 (van Herk : même coût quel que soit r) */
  function extreme(src, w, h, r, max) {
    const N = w * h, s = new Uint8Array(N), t = new Uint8Array(N), k = 2 * r + 1; let e = src;
    if (!max) { e = new Uint8Array(N); for (let i = 0; i < N; i++) e[i] = 255 - src[i]; }      // minimum = maximum de l'image retournée
    const m = w + 2 * r, G = new Uint8Array(m + k), D = new Uint8Array(m + k), A = new Uint8Array(m + k);
    for (let y = 0; y < h; y++) {
      const o = y * w; for (let x = 0; x < w; x++) A[x + r] = e[o + x]; const n = m + k;
      for (let i = 0, c = 0, v = 0; i < n; i++) { const a = A[i]; v = c === 0 || a > v ? a : v; G[i] = v; if (++c === k) c = 0; }
      for (let i = n - 1, v = 0; i >= 0; i--) { const a = A[i]; v = i % k === k - 1 || a > v ? a : v; D[i] = v; }
      for (let x = 0; x < w; x++) { const a = D[x], b = G[x + k - 1]; t[o + x] = a > b ? a : b; }
    }
    // colonnes, traitées ligne par ligne pour rester rapide
    const M = h + 2 * r + k, H = new Uint8Array(M * w), B = new Uint8Array(M * w);
    for (let i = 0; i < M; i++) { const o = i * w, y = i - r, q = y >= 0 && y < h ? y * w : -1, neuf = i % k === 0; for (let x = 0; x < w; x++) { const a = q < 0 ? 0 : t[q + x], v = neuf ? 0 : H[o - w + x]; H[o + x] = a > v ? a : v; } }
    for (let i = M - 1; i >= 0; i--) { const o = i * w, y = i - r, q = y >= 0 && y < h ? y * w : -1, neuf = i === M - 1 || i % k === k - 1; for (let x = 0; x < w; x++) { const a = q < 0 ? 0 : t[q + x], v = neuf ? 0 : B[o + w + x]; B[o + x] = a > v ? a : v; } }
    for (let y = 0; y < h; y++) { const o = y * w, b = (y + k - 1) * w; for (let x = 0; x < w; x++) { const a = B[o + x], c = H[b + x]; s[o + x] = a > c ? a : c; } }
    if (!max) for (let i = 0; i < N; i++) s[i] = 255 - s[i];
    return s;
  }
  function lisser(g, w, h) { const s = new Uint8Array(w * h); for (let y = 0; y < h; y++) { const a = Math.max(0, y - 1) * w, b = y * w, c = Math.min(h - 1, y + 1) * w; for (let x = 0; x < w; x++) { const l = Math.max(0, x - 1), r = Math.min(w - 1, x + 1); s[b + x] = (g[a + l] + 2 * g[a + x] + g[a + r] + 2 * g[b + l] + 4 * g[b + x] + 2 * g[b + r] + g[c + l] + 2 * g[c + x] + g[c + r] + 8) >> 4; } } return s; }
  function bruit(g, s) { const h = new Uint32Array(256); let n = 0; for (let i = 0; i < g.length; i += 7) { h[Math.abs(g[i] - s[i])]++; n++; } let c = 0; for (let v = 0; v < 256; v++) { const p = c; c += h[v]; if (c > n / 2) return v + (n / 2 - p) / h[v]; } return 1; }

  const VOISINS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  function contour(dans, i0, w) {               // contour extérieur, pixel après pixel
    const sx = i0 % w, sy = (i0 - sx) / w, pts = [[sx, sy]]; let x = sx, y = sy, dir = 0;
    for (let garde = 0; garde < 9000; garde++) { let k = 0; for (; k < 8; k++) { const d = (dir + 6 + k) % 8; if (dans(x + VOISINS[d][0], y + VOISINS[d][1])) { dir = d; break; } } if (k === 8) break; x += VOISINS[dir][0]; y += VOISINS[dir][1]; if (x === sx && y === sy) break; pts.push([x, y]); }
    return pts;
  }

  /* ----- géométrie d'un contour ----- */
  const aire = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  function enveloppe(pts) { const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), B = [], H = []; for (const q of p) { while (B.length > 1 && c(B[B.length - 2], B[B.length - 1], q) <= 0) B.pop(); B.push(q); } for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (H.length > 1 && c(H[H.length - 2], H[H.length - 1], q) <= 0) H.pop(); H.push(q); } B.pop(); H.pop(); return B.concat(H); }
  /* plus petit polygone à k côtés autour de la forme : on supprime un à un les côtés qui coûtent le moins */
  function entourer(coque, k) {
    if (coque.length < k) return null; let P = coque.map(p => p.slice());
    while (P.length > k) {
      let mieux = null; const n = P.length;
      for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n], ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - d[0], vy = c[1] - d[1], den = ux * vy - uy * vx; if (Math.abs(den) < 1e-9) continue; const t = ((d[0] - b[0]) * vy - (d[1] - b[1]) * vx) / den, s = ((d[0] - b[0]) * uy - (d[1] - b[1]) * ux) / den; if (t < -1e-9 || s < 1 - 1e-9) continue; const q = [b[0] + ux * t, b[1] + uy * t], cout = Math.abs((c[0] - b[0]) * (q[1] - b[1]) - (c[1] - b[1]) * (q[0] - b[0])) / 2; if (!mieux || cout < mieux.cout) mieux = { cout, i, q }; }
      if (!mieux) return null; const j = (mieux.i + 1) % n; P[mieux.i] = mieux.q; P.splice(j, 1);
    }
    return P;
  }
  const borne = v => Math.max(0, Math.min(1, v)), pente = (v, a, b) => borne((v - a) / (b - a));
  function geometrie(pts) {
    const A = Math.abs(aire(pts)), C = enveloppe(pts), Ac = Math.abs(aire(C)); if (C.length < 3 || Ac < 60) return null; const plein = A / Ac;
    // moments de la surface : centre et ellipse équivalente
    let cx = 0, cy = 0, s = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], c = p[0] * q[1] - q[0] * p[1]; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; s += c; } cx /= 3 * s; cy /= 3 * s;
    let xx = 0, xy = 0, yy = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i][0] - cx, b = pts[i][1] - cy, q = pts[(i + 1) % pts.length], c = q[0] - cx, d = q[1] - cy, k = a * d - c * b; xx += k * (a * a + a * c + c * c); yy += k * (b * b + b * d + d * d); xy += k * (a * d + 2 * a * b + 2 * c * d + c * b); } const m = 6 * s; xx /= m; yy /= m; xy /= 2 * m;
    const tr = xx + yy, de = Math.sqrt(Math.max(0, (xx - yy) ** 2 + 4 * xy * xy)), g1 = Math.sqrt(Math.max(1e-6, (tr + de) / 2)) * 2, g2 = Math.sqrt(Math.max(1e-6, (tr - de) / 2)) * 2, an = Math.atan2(2 * xy, xx - yy) / 2, ca = Math.cos(an), sa = Math.sin(an);
    // distance au centre dans 72 directions, ellipse ramenée à un cercle
    const N = 72, r = new Float64Array(N), rv = new Float64Array(N); for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; for (let e = 0; e < 3; e++) { const x = p[0] + (q[0] - p[0]) * e / 3 - cx, y = p[1] + (q[1] - p[1]) * e / 3 - cy, u = (x * ca + y * sa) / g1, v = (-x * sa + y * ca) / g2, k = Math.floor((Math.atan2(v, u) + Math.PI) / (2 * Math.PI) * N) % N, d = Math.hypot(u, v); if (d > r[k]) { r[k] = d; } const k2 = Math.floor((Math.atan2(y, x) + Math.PI) / (2 * Math.PI) * N) % N, d2 = Math.hypot(x, y); if (d2 > rv[k2]) rv[k2] = d2; } }
    let mo = 0, n = 0, ec = 0; for (const v of r) if (v) { mo += v; n++; } mo /= n; for (const v of r) if (v) ec += (v - mo) ** 2; const rond = Math.sqrt(ec / n) / mo;
    const P3 = entourer(C, 3), P4 = entourer(C, 4), t3 = P3 ? Ac / Math.abs(aire(P3)) : 0, t4 = P4 ? Ac / Math.abs(aire(P4)) : 0, notes = {}, trace = {};
    const convexe = pente(plein, 0.84, 0.93), cote = (P, i) => Math.hypot(P[(i + 1) % P.length][0] - P[i][0], P[(i + 1) % P.length][1] - P[i][1]), angle = (P, i) => { const n = P.length, a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1)))) * 180 / Math.PI; };
    notes.cercle = convexe * (1 - pente(rond, 0.045, 0.085)) * pente(g2 / g1, 0.5, 0.68) * (1 - pente(t4, 0.86, 0.92)); trace.cercle = Array.from({ length: 48 }, (_, i) => { const a = i * Math.PI / 24, u = g1 * Math.cos(a), v = g2 * Math.sin(a); return [cx + u * ca - v * sa, cy + u * sa + v * ca]; });
    if (P3) { const an3 = [0, 1, 2].map(i => angle(P3, i)); notes.triangle = convexe * pente(t3, 0.76, 0.89) * pente(Math.min(...an3), 18, 32); trace.triangle = P3; }
    if (P4) {
      const c = [0, 1, 2, 3].map(i => cote(P4, i)), an4 = [0, 1, 2, 3].map(i => angle(P4, i)), a = (c[0] + c[2]) / 2, b = (c[1] + c[3]) / 2, al = Math.min(a, b) / Math.max(a, b), droit = 1 - pente(Math.max(...an4.map(x => Math.abs(x - 90))), 24, 42), par = Math.min(Math.min(c[0], c[2]) / Math.max(c[0], c[2]), Math.min(c[1], c[3]) / Math.max(c[1], c[3])), q = convexe * pente(t4, 0.83, 0.92) * droit * pente(par, 0.5, 0.72) * pente(al, 0.12, 0.25), k = pente(al, 0.71, 0.82);
      notes['carré'] = q * k; notes.rectangle = q * (1 - k); trace['carré'] = trace.rectangle = P4;
    }
    // étoile : cinq pointes séparées par cinq creux
    const li = Array.from(rv, (_, i) => { let v = 0, w = 0; for (let k = -1; k <= 1; k++) { const x = rv[(i + k + N) % N]; if (x) { v += x; w++; } } return w ? v / w : 0; }), mx = Math.max(...li), pics = [], creux = []; for (let i = 0; i < N; i++) { let p = true, c = true; for (let k = -4; k <= 4; k++) { if (!k) continue; const v = li[(i + k + N) % N]; if (v > li[i] || (v === li[i] && k < 0)) p = false; if (v < li[i] || (v === li[i] && k < 0)) c = false; } if (p && li[i] > mx * 0.55) pics.push(i); if (c) creux.push(i); }
    if (pics.length === 5) { const fonds = pics.map((p, i) => { const q = pics[(i + 1) % 5], l = (q - p + N) % N; let m = Infinity, j = p; for (let k = 1; k < l; k++) { const v = li[(p + k) % N]; if (v < m) { m = v; j = (p + k) % N; } } return [m, j]; }), moyP = pics.reduce((a, p) => a + li[p], 0) / 5, moyC = fonds.reduce((a, f) => a + f[0], 0) / 5, ecarts = pics.map((p, i) => (pics[(i + 1) % 5] - p + N) % N * 5);
      notes['étoile'] = (1 - pente(moyC / moyP, 0.62, 0.78)) * pente(plein, 0.25, 0.36) * (1 - pente(plein, 0.74, 0.84)) * (1 - pente(Math.max(...ecarts), 98, 122)) * pente(Math.min(...ecarts), 34, 50);
      const pt = (k, d) => { const a = (k + 0.5) / N * 2 * Math.PI - Math.PI; return [cx + d * Math.cos(a), cy + d * Math.sin(a)]; }; trace['étoile'] = pics.flatMap((p, i) => [pt(p, rv[p] || li[p]), pt(fonds[i][1], fonds[i][0])]); }
    return { notes, trace, plein, rond, t3, t4, aire: A, cx, cy };
  }

  /* Donne un nom au contour : la géométrie propose, la ressemblance avec les exemples confirme. */
  function nommer(pts, base, F) {
    const G = geometrie(pts); if (!G) return null; const [nom, note] = Object.entries(G.notes).sort((a, b) => b[1] - a[1])[0] || ['', 0], q = F.classer(base, pts); let n = nom, c = 0;
    if (q && q.nom === nom) c = 0.35 * q.confiance + 0.65 * note + 0.12 * Math.min(q.confiance, note); else if (note > 0.55) c = note * 0.78; else if (q && q.confiance > 0.75 && (G.notes[q.nom] || 0) > 0.08) { n = q.nom; c = q.confiance * 0.55; } else c = note * 0.5;
    if (q && /carré|rectangle/.test(q.nom) && /carré|rectangle/.test(nom)) c = Math.max(c, 0.35 * q.confiance + 0.65 * (G.notes['carré'] + G.notes.rectangle)) * (0.8 + 0.2 * Math.abs(G.notes['carré'] - G.notes.rectangle));
    return { nom: n, confiance: Math.min(1, c), ligne: G.trace[n] || pts, cx: G.cx, cy: G.cy, aire: G.aire };
  }

  /* Contours possibles pour un sens de contraste (trait plus foncé que le fond ; pour l'inverse on retourne l'image). */
  function candidats(g, w, h, sigma, passes, zoom, fine, sortie) {
    const N = w * h, ferme = {}; const contraste = R => { if (ferme[R]) return ferme[R]; const f = extreme(extreme(g, w, h, R, true), w, h, R, false), c = new Uint8Array(N); for (let i = 0; i < N; i++) c[i] = Math.min(255, (f[i] - g[i]) * 400 / (f[i] + 24)); return (ferme[R] = { f, c }); };
    // écart minimal exigé : au-dessus du grain de l'image
    const plancher = Math.max(1.8, sigma * 2.4), lab = new Int32Array(N), pile = new Int32Array(N);
    for (const [seuil, colle, R] of passes) {
      const { f, c } = contraste(R), trait = new Uint8Array(N); for (let i = 0; i < N; i++) trait[i] = c[i] > seuil && f[i] - g[i] > plancher ? 1 : 0;
      const gros = extreme(trait, w, h, colle, true); lab.fill(0); let num = 0; const zones = [];
      for (let i0 = 0; i0 < N; i0++) {
        if (gros[i0] || lab[i0]) continue; num++; let haut = 0, n = 0, bord = false, x0 = w, x1 = 0, y0 = h, y1 = 0; pile[haut++] = i0; lab[i0] = num;
        while (haut) { const i = pile[--haut], x = i % w, y = (i - x) / w; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (!x || !y || x === w - 1 || y === h - 1) { bord = true; continue; } if (!gros[i - 1] && !lab[i - 1]) { lab[i - 1] = num; pile[haut++] = i - 1; } if (!gros[i + 1] && !lab[i + 1]) { lab[i + 1] = num; pile[haut++] = i + 1; } if (!gros[i - w] && !lab[i - w]) { lab[i - w] = num; pile[haut++] = i - w; } if (!gros[i + w] && !lab[i + w]) { lab[i + w] = num; pile[haut++] = i + w; } }
        if (!bord && n >= 14 && n < N * 0.5) zones.push({ num, n, x0, x1, y0, y1 });
      }
      if (!zones.length || zones.length > 900) continue;
      const garde = new Uint8Array(num + 1); zones.forEach(z => { garde[z.num] = 1; });
      const deposer = (dans, i0, b) => { const L = b.x1 - b.x0, H = b.y1 - b.y0; if (Math.max(L, H) < h * 0.07 || Math.min(L, H) < h * 0.045 || L > w * 0.92 || H > h * 0.96) return; const pts = contour(dans, i0, w); if (pts.length < 24) return; const grand = zoom === 1 ? pts : pts.map(q => [q[0] * zoom + 0.5, q[1] * zoom + 0.5]), p = verifier(fine.g, fine.w, fine.h, grand, colle, fine.sigma, zoom); if (p > 0.6) sortie.push({ pts: grand, x: b.x0 * zoom, y: b.y0 * zoom, l: L * zoom, h: H * zoom, trait: p }); };
      // 1) chaque zone entourée, regrossie de ce que le trait épaissi lui avait pris
      zones.forEach(z => { if (z.n < 60) return; const X0 = Math.max(0, z.x0 - colle), X1 = Math.min(w - 1, z.x1 + colle), Y0 = Math.max(0, z.y0 - colle), Y1 = Math.min(h - 1, z.y1 + colle), W2 = X1 - X0 + 1, H2 = Y1 - Y0 + 1, m = new Uint8Array(W2 * H2); for (let y = z.y0; y <= z.y1; y++) for (let x = z.x0; x <= z.x1; x++) if (lab[y * w + x] === z.num) m[(y - Y0) * W2 + x - X0] = 1; const M = extreme(m, W2, H2, colle, true); deposer((x, y) => x >= X0 && y >= Y0 && x <= X1 && y <= Y1 && M[(y - Y0) * W2 + x - X0] === 1, (() => { for (let i = 0; i < M.length; i++) if (M[i]) return (Y0 + (i / W2 | 0)) * w + X0 + i % W2; return 0; })(), { x0: X0, x1: X1, y0: Y0, y1: Y1 }); });
      // 2) zones voisines réunies : une étoile d'un seul trait en forme six
      if (zones.length > 2 && zones.length < 120) {
        const e = new Uint8Array(N); for (let i = 0; i < N; i++) if (lab[i] > 0 && garde[lab[i]]) e[i] = 1; const r = colle + (R > 6 ? 7 : 3), U = extreme(extreme(e, w, h, r, true), w, h, r - colle, false), vu = new Uint8Array(N);
        for (let i0 = 0; i0 < N; i0++) { if (!U[i0] || vu[i0]) continue; let haut = 0, n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; const q = new Set(); pile[haut++] = i0; vu[i0] = 1; while (haut) { const i = pile[--haut], x = i % w, y = (i - x) / w; n++; if (e[i]) q.add(lab[i]); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const j of [x ? i - 1 : i, x < w - 1 ? i + 1 : i, y ? i - w : i, y < h - 1 ? i + w : i]) if (U[j] && !vu[j]) { vu[j] = 1; pile[haut++] = j; } } if (q.size >= 4 && q.size <= 14 && n > 150) deposer((x, y) => x >= 0 && y >= 0 && x < w && y < h && U[y * w + x] === 1, i0, { x0, x1, y0, y1 }); }
      }
    }
  }
  /* Même papier dedans et dehors, avec un vrai trait entre les deux : sinon c'est un bord de feuille, une fenêtre, une ombre… */
  function verifier(g, w, h, pts, colle, sigma, z) {
    let bons = 0, vus = 0; const n = pts.length, pas = Math.max(1, Math.floor(n / 64)), sens = aire(pts) > 0 ? 1 : -1, e = Math.max(3, Math.min(6, Math.floor(n / 24)));
    for (let k = 0; k < n; k += pas) {
      const a = pts[(k - e + n) % n], b = pts[(k + e) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = sens * (b[1] - a[1]) / l, ny = -sens * (b[0] - a[0]) / l, lire = d => { const X = Math.round(pts[k][0] + nx * d), Y = Math.round(pts[k][1] + ny * d); return X < 0 || Y < 0 || X >= w || Y >= h ? -1 : g[Y * w + X]; };
      let di = 0, ni = 0, de = 0, ne = 0, fond = 255, creux = 0; for (let d = -(7 + colle) * z; d <= -3 * z; d++) { const v = lire(d); if (v >= 0) { di += v; ni++; } } if (!ni) { vus++; continue; } di /= ni;
      for (let d = -2 * z; d <= 13 * z; d++) { const v = lire(d); if (v >= 0 && v < fond) { fond = v; creux = d; } if (d > creux + 4 * z && v > fond + (di - fond) * 0.7) break; } for (let d = creux + 2 + z; d <= creux + 4 + 4 * z; d++) { const v = lire(d); if (v >= 0) { de += v; ne++; } } if (!ne) { vus++; continue; } de /= ne;
      vus++; const p = Math.min(di, de); if (Math.abs(di - de) < Math.max(9, Math.max(di, de) * 0.17) && p - fond > Math.max(1.6, sigma * 2.3, (p + 24) * 0.018)) bons++;
    }
    return bons / vus;
  }

  /* Toutes les formes d'une image grise de 1280 × 720 environ, la principale d'abord, en coordonnées de cette image.
     pleines : détecteur des formes remplies. premier : 'clair' si la dernière forme était claire sur fond foncé. */
  const moitie = (g, w, h) => { const a = w >> 1, b = h >> 1, d = new Uint8Array(a * b); for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { const i = y * 2 * w + x * 2; d[y * a + x] = (g[i] + g[i + 1] + g[i + w] + g[i + w + 1] + 2) >> 2; } return d; };
  const envers = g => { const d = new Uint8Array(g.length); for (let i = 0; i < d.length; i++) d[i] = 255 - g[i]; return d; };
  // pleine résolution : traits fins et petites formes ; demi-résolution : traits pâles, gros feutre, tracés mal refermés
  const FIN = [[18, 1, 5], [30, 3, 5], [70, 2, 9]], GROS = [[7, 3, 5], [12, 5, 5], [16, 2, 5], [30, 3, 5], [28, 8, 5], [60, 2, 10]];
  function chercher(grand, GW, GH, base, F, pleines, premier) {
    const gris = moitie(grand, GW, GH), w = GW >> 1, h = GH >> 1, l = lisser(gris, w, h), sigma = bruit(gris, l), w2 = w >> 1, h2 = h >> 1, m = lisser(moitie(gris, w, h), w2, h2); let r = [];
    const noter = (o, clair) => {
      const q = nommer(o.pts, base, F); if (!q || q.confiance < 0.5 || (o.claire && /carré|rectangle/.test(q.nom))) return;   // un rectangle clair et vide, c'est la feuille elle-même
      const dc = Math.hypot(q.cx / w - 0.5, (q.cy / h - 0.5) * 0.7), gr = Math.min(1, Math.sqrt(q.aire / (w * h)) / 0.16);
      r.push({ ...o, ...q, clair, note: q.confiance * (0.55 + 0.45 * o.trait) * (1 - 1.3 * Math.max(0, dc - 0.13)) * (0.8 + 0.2 * gr) * (clair ? 0.94 : 1) * (o.pleine && /carré|rectangle/.test(q.nom) ? 0.85 : 1) });
    };
    const lire = clair => {
      const C = [], a = clair ? envers(l) : l, b = clair ? envers(m) : m, nette = { g: a, w, h, sigma };
      candidats(b, w2, h2, sigma * 0.45, GROS, 2, nette, C); candidats(a, w, h, sigma, FIN, 1, nette, C); if (pleines) pleines(clair ? envers(gris) : gris, w, h).forEach(o => C.push({ ...o, trait: clair ? 0.7 : 0.85, claire: clair, pleine: true })); C.forEach(o => noter(o, clair));
    };
    // d'abord le sens de contraste qui a marché la dernière fois ; l'autre seulement si rien de parfaitement net
    const c0 = premier === 'clair'; lire(c0); if (!r.some(o => o.note > 0.93 && !o.pleine)) lire(!c0);
    if (!r.some(o => o.note > 0.6)) {            // rien de sûr : on relit le centre de l'image de plus près
      const X = w >> 1, Y = h >> 1, z = new Uint8Array(w * h); for (let y = 0; y < h; y++) z.set(grand.subarray((y + Y) * GW + X, (y + Y) * GW + X + w), y * w); const zl = lisser(z, w, h), zs = bruit(z, zl);
      for (const clair of [c0, !c0]) { const C = [], g = clair ? envers(zl) : zl; candidats(g, w, h, zs, FIN, 1, { g, w, h, sigma: zs }, C); C.forEach(o => { o.pts = o.pts.map(p => [(p[0] + X) / 2, (p[1] + Y) / 2]); o.x = (o.x + X) / 2; o.y = (o.y + Y) / 2; o.l /= 2; o.h /= 2; if (o.trait > 0.72) noter(o, clair); }); }
    }
    // un dessin à l'intérieur d'un rectangle : le rectangle est son support (feuille, écran, ardoise), c'est le dessin qui compte
    const loin = (k, o, m) => k.x > o.x + o.l * m && k.y > o.y + o.h * m && k.x + k.l < o.x + o.l * (1 - m) && k.y + k.h < o.y + o.h * (1 - m);
    r.forEach(o => { if (/carré|rectangle/.test(o.nom) && r.some(k => k !== o && k.confiance > 0.55 && k.l * k.h < o.l * o.h * 0.72 && k.l * k.h > o.l * o.h * 0.04 && loin(k, o, 0.05) && !(o.nom === 'carré' && k.confiance < 0.8))) o.note *= 0.45; });
    // un morceau de forme coupé par une ligne du cahier : on garde la forme entière
    const coupes = r.filter(o => r.some(k => k !== o && k.note > o.note * 0.78 && !k.pleine && k.clair === o.clair && k.l * k.h > o.l * o.h * 1.25 && k.l * k.h < o.l * o.h * 12 && loin(o, k, -0.06) && !loin(o, k, 0.05))); coupes.forEach(o => { o.note *= 0.5; });
    r.sort((a, b) => b.note - a.note); const garde = []; r.forEach(o => { if (!garde.some(k => { const X = Math.min(k.x + k.l, o.x + o.l) - Math.max(k.x, o.x), Y = Math.min(k.y + k.h, o.y + o.h) - Math.max(k.y, o.y); return X > 0 && Y > 0 && X * Y > 0.3 * Math.min(k.l * k.h, o.l * o.h); })) garde.push(o); });
    const x2 = P => P.map(p => [p[0] * 2 + 0.5, p[1] * 2 + 0.5]); return garde.slice(0, 4).map(o => ({ nom: o.nom, confiance: o.confiance, note: o.note, clair: o.clair, x: o.x * 2, y: o.y * 2, l: o.l * 2, h: o.h * 2, ligne: x2(o.ligne), pts: x2(o.pts) }));
  }
  /* Une seule forme à l'écran, stable : un nom ne s'affiche qu'après confirmation, et le contour suit la feuille sans sauter. */
  class Stable {
    constructor() { this.vider(); this.pas = 100; }
    vider() { this.h = []; this.vue = null; this.t = 0; }
    /* liste : résultat de chercher() pour l'image prise à l'instant t */
    ajouter(liste, t) {
      if (this.t) this.pas += (Math.min(600, t - this.t) - this.pas) * 0.2;
      this.t = t; this.h.push([t, liste]); const duree = Math.max(700, this.pas * 5); while (t - this.h[0][0] > duree) this.h.shift();
      // chaque lecture vote pour les formes vues au même endroit ; les récentes comptent plus
      const groupes = [], t0 = this.h[0][0];
      this.h.forEach(([u, L], k) => L.forEach(o => {
        const cx = o.x + o.l / 2, cy = o.y + o.h / 2, d = Math.hypot(o.l, o.h); let G = null, m = 0.45;
        groupes.forEach(z => { const e = Math.hypot(z.cx - cx, z.cy - cy) / Math.max(z.d, d); if (e < m && z.k !== k) { m = e; G = z; } });
        if (!G) { G = { votes: {}, note: 0 }; groupes.push(G); }
        const p = o.note * (0.4 + 0.6 * (u - t0) / Math.max(1, t - t0)); Object.assign(G, { cx, cy, d, k, u }); G.note += p;
        const v = G.votes[o.nom] = G.votes[o.nom] || { p: 0, n: 0 }; v.p += p; v.n++; v.o = o; v.u = u; }));
      let mieux = null;
      groupes.forEach(z => {
        const [nom, v] = Object.entries(z.votes).sort((a, b) => b[1].p - a[1].p)[0];
        if (v.n < 2 || v.p < z.note * 0.55 || t - z.u > Math.max(450, this.pas * 3)) return;
        let q = z.note; if (this.vue && this.vue.nom === nom && Math.hypot(this.vue.cx - z.cx, this.vue.cy - z.cy) < z.d) q *= 1.35;
        if (!mieux || q > mieux.q) mieux = { q, nom, v, z };
      });
      if (!mieux) { if (this.vue && t - this.vue.t > Math.max(500, this.pas * 3)) this.vue = null; return this.vue; }
      const { nom, v, z } = mieux, o = v.o, n = o.ligne.length, V = this.vue, cx = o.x + o.l / 2, cy = o.y + o.h / 2;
      const meme = V && V.nom === nom && V.ligne.length === n && Math.hypot(V.cx - cx, V.cy - cy) < z.d * 0.8;
      if (meme && v.u <= V.t) return V;
      const d1 = Math.hypot(o.l, o.h); if (meme && !V.doute && Math.max(d1 / V.d, V.d / d1) > 1.22) { V.doute = true; return V; }      // un saut de taille isolé est une erreur de lecture
      let ligne = o.ligne, vit = [0, 0];
      if (meme) {                                // même sommet de départ et même sens qu'avant, puis fondu
        const dt = v.u - V.t, dx = cx - V.cx, dy = cy - V.cy; let best = null;
        for (const sens of [1, -1]) for (let k = 0; k < n; k++) { let e = 0; for (let i = 0; i < n; i++) { const p = o.ligne[((k + sens * i) % n + n) % n]; e += (p[0] - V.ligne[i][0] - dx) ** 2 + (p[1] - V.ligne[i][1] - dy) ** 2; } if (!best || e < best.e) best = { e, k, sens }; }
        const f = Math.min(0.9, 0.35 + Math.hypot(dx, dy) / z.d * 6);
        ligne = V.ligne.map((q, i) => { const p = o.ligne[((best.k + best.sens * i) % n + n) % n]; return [q[0] + (p[0] - q[0]) * f, q[1] + (p[1] - q[1]) * f]; });
        vit = [V.v[0] * 0.5 + dx / dt * 0.5, V.v[1] * 0.5 + dy / dt * 0.5];
      }
      this.vue = { nom, confiance: meme ? V.confiance * 0.7 + o.confiance * 0.3 : o.confiance, ligne, v: vit, cx, cy, t: v.u, d: d1, clair: o.clair };
      return this.vue;
    }
    /* contour à dessiner maintenant : avancé de ce que la feuille a bougé pendant le calcul */
    maintenant(t) {
      const V = this.vue; if (!V) return null;
      const d = Math.hypot(V.v[0], V.v[1]) > 0.05 ? Math.min(140, Math.max(0, t - V.t)) : 0;
      return { ...V, ligne: V.ligne.map(p => [p[0] + V.v[0] * d, p[1] + V.v[1] * d]) };
    }
  }
  return { chercher, geometrie, nommer, Stable };
})();
if (typeof module !== 'undefined') module.exports = VoirFormes;
