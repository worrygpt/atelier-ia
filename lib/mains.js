/* Suivi des mains : 21 repères par main, stables et sans retard. Module pur, testable seul avec Node.
   1. chaque main garde son identité d'une image à l'autre, même quand les deux se croisent ;
   2. le déplacement de la main entière est suivi tout de suite, seul le tremblement de chaque point est lissé ;
   3. une main perdue quelques images continue sur sa lancée au lieu de disparaître ;
   4. l'état d'un doigt (tendu ou plié) ne change que si le changement est net. */
const Mains = (() => {
  const REGLAGES = { calmeG: 0.8, vifG: 9, reposG: 0.2, calmeL: 0.6, vifL: 4, reposL: 0.3, garder: 260, naitre: 2 };
  const alpha = (fc, dt) => 1 / (1 + 1 / (2 * Math.PI * fc * dt)), h2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const centre = p => { let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1]; } return [x / p.length, y / p.length]; };
  const taille = p => Math.max(h2(p[0], p[9]), h2(p[5], p[17]), h2(p[0], p[5]) * 0.9);
  const ecart = (p, q) => { let s = 0; for (let i = 0; i < 21; i++) s += h2(p[i], q[i]); return s / 21; };

  /* déplacement + rotation + zoom qui envoie au mieux P sur R */
  function similitude(P, R) {
    const p = centre(P), r = centre(R); let a = 0, b = 0, n = 1e-9;
    for (let i = 0; i < P.length; i++) { const x = P[i][0] - p[0], y = P[i][1] - p[1], u = R[i][0] - r[0], v = R[i][1] - r[1]; a += x * u + y * v; b += x * v - y * u; n += x * x + y * y; }
    a /= n; b /= n; return q => [r[0] + a * (q[0] - p[0]) - b * (q[1] - p[1]), r[1] + b * (q[0] - p[0]) + a * (q[1] - p[1])];
  }

  class Suiveur {
    constructor(reglages) { this.r = { ...REGLAGES, ...reglages }; this.pistes = []; this.num = 1; }
    vider() { this.pistes = []; }

    /* vues : [{ pts: 21 × [x, y, z] en pixels, monde: 21 × [x, y, z] en mètres ou null, cote, score }] */
    passer(vues, t) {
      const r = this.r, ok = [];
      vues.slice().sort((a, b) => b.score - a.score).forEach(v => {
        const l = taille(v.pts); if (!(l > 12) || v.pts.some(p => !Number.isFinite(p[0] + p[1]))) return;
        if (ok.some(o => ecart(o.pts, v.pts) < Math.max(l, o.l) * 0.38)) return;               // deux fois la même main
        ok.push({ ...v, l });
      });
      // place attendue de chaque main, d'après sa vitesse
      this.pistes.forEach(p => { const dt = Math.min(0.12, (t - p.t) / 1000); p.prevu = p.pts.map(q => [q[0] + p.v[0] * dt, q[1] + p.v[1] * dt]); p.pris = false; });
      const cout = (p, v) => { const l = Math.max(p.l, v.l), d = Math.min(ecart(p.prevu, v.pts), ecart(p.pts, v.pts)) / l; return d > 2.6 || Math.max(p.l / v.l, v.l / p.l) > 2.4 ? 99 : d + (p.cote !== v.cote ? 0.25 : 0); };
      // meilleure répartition d'ensemble, et non main par main : c'est ce qui évite les échanges quand elles se croisent
      let mieux = null; const P = this.pistes, essayer = (i, pris, paires, c) => { if (i === ok.length) { if (!mieux || c < mieux.c) mieux = { c, paires: paires.slice() }; return; } P.forEach((p, k) => { if (pris.has(k)) return; const d = cout(p, ok[i]); if (d > 90) return; pris.add(k); paires.push([i, k]); essayer(i + 1, pris, paires, c + d); paires.pop(); pris.delete(k); }); essayer(i + 1, pris, paires, c + 3); };
      essayer(0, new Set(), [], 0);
      const servies = new Set(); mieux.paires.forEach(([i, k]) => { servies.add(i); P[k].pris = true; this.avancer(P[k], ok[i], t); });
      ok.forEach((v, i) => { if (!servies.has(i) && P.filter(p => p.pris || p.vues >= r.naitre).length < 2 + (P.some(p => !p.pris) ? 1 : 0)) this.pistes.push(this.creer(v, t)); });
      // main non vue sur cette image : elle finit son mouvement en ralentissant, puis s'efface
      this.pistes.forEach(p => { if (p.pris || p.t === t) return; const dt = Math.min(0.1, (t - p.tV) / 1000); p.tV = t; const f = Math.exp(-dt / 0.07); p.pts = p.pts.map(q => [q[0] + p.v[0] * dt * f, q[1] + p.v[1] * dt * f, q[2]]); p.v = [p.v[0] * f, p.v[1] * f]; p.perdue = t - p.t; });
      this.pistes = this.pistes.filter(p => t - p.t < (p.vues >= r.naitre ? r.garder : 90));
      // une main perdue recouverte par une main vue est un doublon
      this.pistes = this.pistes.filter(p => !p.perdue || !this.pistes.some(q => q !== p && !q.perdue && ecart(p.pts, q.pts) < p.l * 0.5));
      return this.pistes.filter(p => p.vues >= r.naitre).sort((a, b) => a.id - b.id);
    }

    creer(v, t) {
      return { id: this.num++, pts: v.pts.map(p => p.slice()), monde: v.monde && v.monde.map(p => p.slice()), l: v.l, v: [0, 0], vg: 0, vl: new Float64Array(21), t, tV: t, vues: v.score > 0.9 ? 2 : 1, perdue: 0, cote: v.cote, votes: v.cote === 'droite' ? 1 : -1, doigts: null, histo: [], geste: '' };
    }

    avancer(p, v, t) {
      const r = this.r, dt = Math.max(0.004, Math.min(0.2, (t - p.t) / 1000)), trou = p.perdue; p.l += (v.l - p.l) * 0.35; const l = p.l;
      const sim = similitude(p.pts, v.pts), Q = p.pts.map(sim); let g = 0; for (let i = 0; i < 21; i++) g += h2(Q[i], p.pts[i]); g /= 21 * l * dt;     // vitesse, en largeurs de main par seconde
      p.vg += (g - p.vg) * alpha(g > p.vg ? 14 : 5, dt); const w = trou ? 1 : alpha(r.calmeG + r.vifG * Math.max(0, p.vg - r.reposG), dt), c0 = centre(p.pts);
      const X = v.pts.map((q, i) => {
        const b = p.pts[i], ex = q[0] - Q[i][0], ey = q[1] - Q[i][1], e = Math.hypot(ex, ey) / l / dt; p.vl[i] += (e - p.vl[i]) * alpha(e > p.vl[i] ? 9 : 4, dt);
        const k = trou ? 1 : alpha(r.calmeL + r.vifL * Math.max(0, p.vl[i] - r.reposL), dt); return [b[0] + (Q[i][0] - b[0]) * w + ex * k, b[1] + (Q[i][1] - b[1]) * w + ey * k, b[2] + (q[2] - b[2]) * Math.max(k, 0.3)];
      });
      const c1 = centre(X), kv = alpha(8, dt); p.v = [p.v[0] + ((c1[0] - c0[0]) / dt - p.v[0]) * kv, p.v[1] + ((c1[1] - c0[1]) / dt - p.v[1]) * kv];
      if (v.monde) { const k = trou || !p.monde ? 1 : alpha(7, dt); p.monde = p.monde ? p.monde.map((q, i) => q.map((x, j) => x + (v.monde[i][j] - x) * k)) : v.monde.map(q => q.slice()); }
      p.votes = Math.max(-12, Math.min(12, p.votes + (v.cote === 'droite' ? 1 : -1) * (v.score > 0.8 ? 1 : 0.4))); if (Math.abs(p.votes) > 1.5) p.cote = p.votes > 0 ? 'droite' : 'gauche';
      p.pts = X; p.t = p.tV = t; p.perdue = 0; p.vues++;
    }
  }

  /* Doigts tendus : pli de chaque articulation, mesuré en 3D. avant = état précédent, pour ne pas hésiter entre deux. */
  function doigts(Q, avant) {
    const v = (a, b) => [Q[b][0] - Q[a][0], Q[b][1] - Q[a][1], Q[b][2] - Q[a][2]], n = u => Math.hypot(u[0], u[1], u[2]) || 1e-9, cos = (u, w) => (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (n(u) * n(w)), d = (a, b) => n(v(a, b)), paume = d(0, 9);
    const s = i => !avant ? 0 : avant[i] ? -0.14 : 0.10;
    const tendu = (i, a, b, c, e) => cos(v(a, b), v(b, c)) > 0.55 + s(i) && cos(v(b, c), v(c, e)) > 0.55 + s(i) && d(e, 0) > d(b, 0) * (1.02 + s(i) * 0.2);
    return [cos(v(2, 3), v(3, 4)) > 0.5 + s(0) && d(4, 6) > paume * (0.42 + s(0) * 0.4) && d(4, 10) > paume * (0.56 + s(0) * 0.4), tendu(1, 5, 6, 7, 8), tendu(2, 9, 10, 11, 12), tendu(3, 13, 14, 15, 16), tendu(4, 17, 18, 19, 20)];
  }

  return { Suiveur, doigts, taille, centre, ecart };
})();
if (typeof module !== 'undefined') module.exports = Mains;
