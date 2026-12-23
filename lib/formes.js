/* Reconnaissance des formes dessinées en l'air.
   Chaque tracé est résumé par une vingtaine de nombres (son « empreinte ») ; un tracé inconnu
   reçoit le nom des exemples dont l'empreinte est la plus proche (méthode des plus proches voisins). */
const Formes = (() => {
  const TAU = Math.PI * 2;

  function alea(graine) {                       // générateur pseudo-aléatoire reproductible
    let a = graine >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  function longueur(pts) { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; }

  function reechantillonner(pts, n) {           // n points régulièrement espacés le long du tracé
    const total = longueur(pts), pas = total / (n - 1), sortie = [pts[0].slice()];
    let reste = 0;
    for (let i = 1; i < pts.length; i++) {
      let [ax, ay] = pts[i - 1]; const [bx, by] = pts[i];
      let d = Math.hypot(bx - ax, by - ay);
      while (reste + d >= pas && d > 0) {
        const t = (pas - reste) / d; ax += (bx - ax) * t; ay += (by - ay) * t;
        sortie.push([ax, ay]); d = Math.hypot(bx - ax, by - ay); reste = 0;
      }
      reste += d;
    }
    while (sortie.length < n) sortie.push(pts[pts.length - 1].slice());
    return sortie.slice(0, n);
  }

  function enveloppe(pts) {                     // enveloppe convexe (chaîne monotone)
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const croix = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const bas = [], haut = [];
    for (const q of p) { while (bas.length >= 2 && croix(bas[bas.length - 2], bas[bas.length - 1], q) <= 0) bas.pop(); bas.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (haut.length >= 2 && croix(haut[haut.length - 2], haut[haut.length - 1], q) <= 0) haut.pop(); haut.push(q); }
    bas.pop(); haut.pop();
    return bas.concat(haut);
  }

  function aire(poly) { let a = 0; for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2; }
  function perimetre(poly) { let l = 0; for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]; l += Math.hypot(x2 - x1, y2 - y1); } return l; }

  function rectangleMinimal(poly) {             // plus petit rectangle qui contient la forme, quelle que soit son inclinaison
    let meilleur = { aire: Infinity, petit: 1, grand: 1 };
    for (let deg = 0; deg < 90; deg += 3) {
      const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const [x, y] of poly) { const u = x * c + y * s, v = -x * s + y * c; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
      const w = x1 - x0, h = y1 - y0;
      if (w * h < meilleur.aire) meilleur = { aire: w * h, petit: Math.min(w, h), grand: Math.max(w, h) };
    }
    return meilleur;
  }

  /* L'empreinte d'un tracé : elle ne dépend ni de sa taille, ni de sa position, ni de son inclinaison,
     ni du point de départ, ni du sens dans lequel on a dessiné. */
  function empreinte(pts) {
    if (!pts || pts.length < 8) return null;
    const total = longueur(pts);
    if (total < 1e-6) return null;
    const P = reechantillonner(pts, 128);
    let cx = 0, cy = 0; for (const [x, y] of P) { cx += x; cy += y; } cx /= P.length; cy /= P.length;

    // distance au centre dans 64 directions : un cercle donne une ligne plate, un triangle 3 bosses, un carré 4
    const B = 64, r = new Array(B).fill(0);
    for (const [x, y] of P) {
      const b = Math.floor(((Math.atan2(y - cy, x - cx) + Math.PI) / TAU) * B) % B;
      const d = Math.hypot(x - cx, y - cy); if (d > r[b]) r[b] = d;
    }
    for (let b = 0; b < B; b++) if (r[b] === 0) {
      let g = 1, d = 1; while (g < B && r[(b - g + B) % B] === 0) g++; while (d < B && r[(b + d) % B] === 0) d++;
      const rg = r[(b - g + B) % B], rd = r[(b + d) % B];
      r[b] = -((rg * d + rd * g) / (g + d) || 1e-6);               // valeur interpolée, marquée négative le temps de la boucle
    }
    let moyenne = 0; for (let b = 0; b < B; b++) { r[b] = Math.abs(r[b]); moyenne += r[b]; } moyenne /= B;
    const bosses = [];
    for (let k = 1; k <= 10; k++) {
      let re = 0, im = 0;
      for (let b = 0; b < B; b++) { const a = TAU * k * b / B; re += r[b] / moyenne * Math.cos(a); im -= r[b] / moyenne * Math.sin(a); }
      bosses.push(2 * Math.hypot(re, im) / B);
    }

    const coque = enveloppe(P), A = aire(coque), Per = perimetre(coque), rect = rectangleMinimal(coque);
    const rondeur = 4 * Math.PI * A / (Per * Per);                // 1 pour un cercle, 0,79 pour un carré, 0,60 pour un triangle
    const remplissage = A / rect.aire;                            // part du rectangle occupée : 1 carré, 0,79 cercle, 0,5 triangle
    const allongement = rect.petit / rect.grand;
    const ouverture = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) / total;
    const plein = aire(P) / Math.max(A, 1e-9);                    // un tracé qui se recroise ou rentre (étoile, cœur) remplit moins sa coque

    // lignes droites et coins : on suit le changement de direction le long du tracé lissé
    const n = P.length, ferme = ouverture < 0.15, h = 5;
    const pris = i => ferme ? P[((i % n) + n) % n] : P[Math.max(0, Math.min(n - 1, i))];
    const lisse = P.map((_, i) => { let x = 0, y = 0; for (let k = -2; k <= 2; k++) { const q = pris(i + k); x += q[0]; y += q[1]; } return [x / 5, y / 5]; });
    const prisL = i => ferme ? lisse[((i % n) + n) % n] : lisse[Math.max(0, Math.min(n - 1, i))];
    const repere = h * TAU / n, virages = []; let gauche = 0, droite = 0;                     // ce que tournerait un cercle sur la même distance
    for (let i = ferme ? 0 : h; i < (ferme ? n : n - h); i++) {
      const a = prisL(i - h), b = prisL(i), c = prisL(i + h);
      let d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
      while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      virages.push(Math.abs(d) / repere); if (d > 0) gauche += d; else droite -= d;
    }
    const creux = (gauche + droite) > 0 ? Math.min(gauche, droite) / (gauche + droite) : 0;   // 0 si le tracé tourne toujours du même côté (forme sans creux)
    let entaille = 0;                                             // profondeur du creux le plus marqué : grande pour un cœur ou une étoile, presque nulle pour un triangle
    for (const q of lisse) { let m = Infinity; for (let i = 0; i < coque.length; i++) { const a = coque[i], b = coque[(i + 1) % coque.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9; m = Math.min(m, Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / l); } if (m > entaille) entaille = m; }
    entaille /= rect.grand;
    let droit = 0, coins = 0, dans = false;
    for (const v of virages) { if (v < 0.45) droit++; if (v > 2.2) { if (!dans) { coins++; dans = true; } } else if (v < 1.4) dans = false; }
    if (ferme && virages.length && virages[0] > 2.2 && virages[virages.length - 1] > 2.2 && coins > 1) coins--;   // un coin à cheval sur le départ
    droit /= Math.max(virages.length, 1);

    return bosses.map(v => v * 1.5).concat([rondeur * 3.2, remplissage * 5.5, allongement * 3, Math.min(ouverture, 0.6) * 1.0, Math.min(plein, 1.2) * 3, droit * 2.4, Math.min(coins, 12) * 0.22, creux * 2, Math.min(entaille, 0.25) * 12]);
  }

  /* ----- tracés d'exemple fabriqués : ils imitent un doigt qui dessine en l'air (tremblement, coins arrondis, fermeture imparfaite) ----- */
  function polygone(sommets, rnd, force) {
    const n = sommets.length, f = force || 1;
    const arrondi = (0.04 + rnd() * 0.24) * f, pts = [];
    for (let i = 0; i < n; i++) {
      const a = sommets[i], b = sommets[(i + 1) % n], c = sommets[(i + 2) % n];
      const p1 = [a[0] + (b[0] - a[0]) * arrondi, a[1] + (b[1] - a[1]) * arrondi];
      const p2 = [b[0] - (b[0] - a[0]) * arrondi, b[1] - (b[1] - a[1]) * arrondi];
      const p3 = [b[0] + (c[0] - b[0]) * arrondi, b[1] + (c[1] - b[1]) * arrondi];
      const ventre = (rnd() - 0.5) * 0.10 * f, nx = -(b[1] - a[1]), ny = b[0] - a[0];
      for (let t = 0; t < 1; t += 0.08) { const g = Math.sin(Math.PI * t) * ventre; pts.push([p1[0] + (p2[0] - p1[0]) * t + nx * g, p1[1] + (p2[1] - p1[1]) * t + ny * g]); }
      for (let t = 0; t < 1; t += 0.2) { const u = 1 - t; pts.push([u * u * p2[0] + 2 * u * t * b[0] + t * t * p3[0], u * u * p2[1] + 2 * u * t * b[1] + t * t * p3[1]]); }
    }
    return finir(pts, rnd, f);
  }

  function finir(ferme, rnd, f) {               // point de départ, sens, dépassement ou trou, tremblement
    const n = ferme.length, depart = Math.floor(rnd() * n), sens = rnd() < 0.5 ? 1 : -1;
    const part = 1 + (rnd() * 0.22 - 0.10) * f, combien = Math.max(8, Math.round(n * part)), pts = [];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of ferme) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const taille = Math.max(x1 - x0, y1 - y0), bruit = taille * 0.010 * f, houle = [0, 1].map(() => ({ a: taille * rnd() * 0.035 * f, w: 1 + rnd() * 4, p: rnd() * TAU }));   // tremblement fin et dérive lente de la main
    for (let i = 0; i < combien; i++) { const [x, y] = ferme[((depart + sens * i) % n + n) % n]; const t = TAU * i / combien, o = houle.map(v => v.a * Math.sin(v.w * t + v.p)); pts.push([x + o[0] + (rnd() - 0.5) * 2 * bruit, y + o[1] + (rnd() - 0.5) * 2 * bruit]); }
    return pts;
  }

  function tourner(pts, angle, ex, ey) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return pts.map(([x, y]) => { const u = x * (ex || 1), v = y * (ey || 1); return [u * c - v * s, u * s + v * c]; });
  }

  const branches = (n, creux) => Array.from({ length: 2 * n }, (_, i) => { const a = i * Math.PI / n, q = i % 2 ? creux : 1; return [q * Math.cos(a), q * Math.sin(a)]; });
  const modeles = {
    rectangle(rnd, f) {
      const h = 0.30 + rnd() * 0.40;
      return tourner(polygone([[-1, -h], [1, -h], [1, h], [-1, h]], rnd, (f || 1) * 0.8), rnd() * TAU);
    },
    'étoile'(rnd, f) {                          // en contour, ou d'un seul trait qui se croise
      const k = (f || 1) * 0.6;
      const s = rnd() < 0.6 ? branches(5, 0.36 + rnd() * 0.18) : [0, 2, 4, 1, 3].map(i => [Math.cos(i * TAU / 5), Math.sin(i * TAU / 5)]);
      return tourner(polygone(s, rnd, k), rnd() * TAU, 1, 0.88 + rnd() * 0.12);
    },
    cercle(rnd, f) {
      const k = f || 1, e = 0.80 + rnd() * 0.20, a2 = rnd() * 0.05 * k, a3 = rnd() * 0.04 * k, p2 = rnd() * TAU, p3 = rnd() * TAU, pts = [];
      for (let t = 0; t < TAU; t += TAU / 72) { const r = 1 + a2 * Math.cos(2 * t + p2) + a3 * Math.cos(3 * t + p3); pts.push([r * Math.cos(t), r * e * Math.sin(t)]); }
      return tourner(finir(pts, rnd, k), rnd() * TAU);
    },
    'carré'(rnd, f) {
      const h = 0.84 + rnd() * 0.16;
      return tourner(polygone([[-1, -h], [1, -h], [1, h], [-1, h]], rnd, f), rnd() * TAU);
    },
    triangle(rnd, f) {
      let a, b, c;
      do { a = 0; b = TAU * (0.24 + rnd() * 0.20); c = b + TAU * (0.24 + rnd() * 0.20); } while (TAU - c < TAU * 0.24);
      return tourner(polygone([[Math.cos(a), Math.sin(a)], [Math.cos(b), Math.sin(b)], [Math.cos(c), Math.sin(c)]], rnd, f), rnd() * TAU);
    }
  };

  /* ----- la base d'exemples et la décision ----- */
  /* penche : la forme est sur une feuille vue de biais, donc un peu écrasée dans une direction */
  function creerBase(graine, penche) {
    const base = { exemples: [], rnd: alea(graine || 7) };
    for (const nom of Object.keys(modeles)) for (let i = 0; i < (penche ? 160 : 110); i++) {
      let p = modeles[nom](base.rnd, penche ? 0.7 : 1); if (penche) { p.push(p[0].slice()); p = tourner(tourner(p, base.rnd() * TAU, 1, 1), 0, 1, 0.86 + base.rnd() * 0.14); }
      base.exemples.push({ nom, e: empreinte(p), fourni: true });
    }
    return base;
  }

  /* Apprendre une forme à partir d'un tracé : on garde le tracé et quelques copies légèrement déformées. */
  function apprendre(base, nom, pts) {
    const e = empreinte(pts); if (!e) return false;
    base.exemples.push({ nom, e, fourni: false });
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, taille = Math.max(x1 - x0, y1 - y0) || 1;
    for (let i = 0; i < 14; i++) {
      const ex = 1 + (base.rnd() - 0.5) * 0.24, ey = 1 + (base.rnd() - 0.5) * 0.24, bruit = taille * 0.012;
      const copie = tourner(pts.map(([x, y]) => [x - cx + (base.rnd() - 0.5) * 2 * bruit, y - cy + (base.rnd() - 0.5) * 2 * bruit]), (base.rnd() - 0.5) * 0.5, ex, ey);
      const coupe = Math.floor(base.rnd() * copie.length * 0.06);
      const e2 = empreinte(copie.slice(coupe)); if (e2) base.exemples.push({ nom, e: e2, fourni: false });
    }
    return true;
  }

  function oublier(base, nom) { base.exemples = base.exemples.filter(x => x.nom !== nom); }
  function noms(base) { return [...new Set(base.exemples.map(x => x.nom))]; }

  function classer(base, pts) {
    const e = empreinte(pts); if (!e || !base.exemples.length) return null;
    const proches = base.exemples.map(x => { let d = 0; for (let i = 0; i < e.length; i++) { const v = e[i] - x.e[i]; d += v * v; } return { nom: x.nom, d: Math.sqrt(d) }; })
      .sort((a, b) => a.d - b.d).slice(0, 7);
    const voix = {}; let total = 0;
    for (const p of proches) { const w = 1 / (p.d + 0.06); voix[p.nom] = (voix[p.nom] || 0) + w; total += w; }
    const nom = Object.keys(voix).sort((a, b) => voix[b] - voix[a])[0];
    const proximite = Math.max(0, 1 - Math.pow(proches[0].d / 1.3, 2));
    return { nom, confiance: voix[nom] / total * proximite, distance: proches[0].d };
  }

  /* Tracé au doigt : on essaie sans les crochets du départ et de l'arrivée, et en refermant la boucle, puis on garde la lecture la plus sûre. */
  function reconnaitre(base, pts) {
    if (!pts || pts.length < 5) return null;
    const P = reechantillonner(pts, 120), total = longueur(P), voix = {}; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; P.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    const taille = Math.max(x1 - x0, y1 - y0); let meilleur = classer(base, pts); if (meilleur) meilleur.note = meilleur.confiance;
    for (let a = 0; a <= 24; a += 6) for (let b = 0; b <= 24; b += 6) {
      const Q = P.slice(a, 120 - b), d = [Q[Q.length - 1][0] - Q[0][0], Q[Q.length - 1][1] - Q[0][1]], trou = Math.hypot(d[0], d[1]) / taille; if (trou > 0.42) continue;
      const n = Q.length - 1, R = Q.map(([x, y], i) => [x - d[0] * i / n, y - d[1] * i / n]), q = classer(base, R); if (!q) continue;
      q.note = q.confiance * (1 - trou * 0.9) * (1 - (a + b) * 0.0035); voix[q.nom] = Math.max(voix[q.nom] || 0, q.note); if (!meilleur || q.note > meilleur.note) meilleur = q;
    }
    return meilleur;
  }

  return { reconnaitre, alea, empreinte, modeles, creerBase, apprendre, oublier, noms, classer, tourner };
})();
if (typeof module !== 'undefined') module.exports = Formes;
