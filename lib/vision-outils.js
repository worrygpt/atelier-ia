/* Outils de vision, sans rien à entraîner : filtre anti-tremblement, formes sur papier, émotions, regard.
   Module pur : testable seul avec Node (tests/test_vision.js). */
const Vision = (() => {
  /* Filtre « One Euro » (Casiez, Roussel, Vogel, 2012) : très lisse quand ça bouge peu, sans retard quand ça va vite. */
  class Lisseur {
    constructor(calme, vif) { this.calme = calme || 1.4; this.vif = vif || 0.012; this.x = null; }
    passer(pts, t) {
      if (!this.x || this.x.length !== pts.length || t - this.t > 400) { this.x = pts.map(p => p.slice()); this.d = pts.map(p => p.map(() => 0)); this.t = t; return this.x.map(p => p.slice()); }
      const dt = Math.max((t - this.t) / 1000, 1e-3), a = fc => 1 / (1 + 1 / (2 * Math.PI * fc * dt)), ad = a(1); this.t = t;
      for (let i = 0; i < pts.length; i++) {
        let v = 0; for (let k = 0; k < pts[i].length; k++) { const b = (pts[i][k] - this.x[i][k]) / dt; this.d[i][k] += ad * (b - this.d[i][k]); v += this.d[i][k] ** 2; }
        const w = a(this.calme + this.vif * Math.sqrt(v)); for (let k = 0; k < pts[i].length; k++) this.x[i][k] += w * (pts[i][k] - this.x[i][k]);
      }
      return this.x.map(p => p.slice());
    }
  }

  /* Formes sombres sur fond clair (dessin sur une feuille, carte) : on isole chaque tache et on suit son contour. */
  function contours(gris, w, h) {
    const S = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let l = 0; for (let x = 0; x < w; x++) { l += gris[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + l; } }
    const R = Math.round(h * 0.16), sombre = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
      const m = (S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      if (gris[y * w + x] < m * 0.82 - 4) sombre[y * w + x] = 1;
    }
    const vu = new Int32Array(w * h), pile = new Int32Array(w * h), sortie = []; let num = 0;
    for (let i0 = 0; i0 < w * h; i0++) {
      if (!sombre[i0] || vu[i0]) continue;
      num++; let haut = 0, n = 0, somme = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; pile[haut++] = i0; vu[i0] = num;
      while (haut) {
        const i = pile[--haut], x = i % w, y = (i - x) / w; n++; somme += gris[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (sombre[j] && !vu[j]) { vu[j] = num; pile[haut++] = j; } }
      }
      const L = x1 - x0 + 1, H = y1 - y0 + 1;
      if (x0 < 2 || y0 < 2 || x1 > w - 3 || y1 > h - 3 || Math.max(L, H) < h * 0.12 || Math.min(L, H) < h * 0.05) continue;
      // contour extérieur, pixel après pixel (voisinage de Moore)
      const V = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], dedans = (x, y) => x >= 0 && y >= 0 && x < w && y < h && vu[y * w + x] === num;
      const sx = i0 % w, sy = (i0 - sx) / w, pts = [[sx, sy]]; let cx = sx, cy = sy, dir = 0;
      for (let garde = 0; garde < 6000; garde++) {
        let k = 0; for (; k < 8; k++) { const d = (dir + 6 + k) % 8; if (dedans(cx + V[d][0], cy + V[d][1])) { dir = d; break; } }
        if (k === 8) break; cx += V[dir][0]; cy += V[dir][1]; if (cx === sx && cy === sy) break; pts.push([cx, cy]);
      }
      if (pts.length < 30) continue;
      // autour, ce doit être clair et uni : une feuille, pas un fouillis
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, clair = []; let bord = 0;
      for (let k = 0; k < pts.length; k += Math.max(1, Math.floor(pts.length / 48))) {
        const dx = pts[k][0] - mx, dy = pts[k][1] - my, d = Math.hypot(dx, dy) || 1, X = Math.round(pts[k][0] + dx / d * 5), Y = Math.round(pts[k][1] + dy / d * 5);
        if (X < 0 || Y < 0 || X >= w || Y >= h) { bord++; continue; } if (vu[Y * w + X] !== num) clair.push(gris[Y * w + X]);
      }
      if (clair.length < 12 || bord > 4) continue;
      const m = clair.reduce((a, b) => a + b, 0) / clair.length, ecart = Math.sqrt(clair.reduce((a, b) => a + (b - m) ** 2, 0) / clair.length);
      if (m - somme / n < 40 || ecart / m > 0.16) continue;
      sortie.push({ pts, x: x0, y: y0, l: L, h: H });
    }
    return sortie.sort((a, b) => b.l * b.h - a.l * a.h).slice(0, 5);
  }

  /* ----- émotions ----- */
  const EMOTIONS = ['Colère', 'Mépris', 'Dégoût', 'Peur', 'Joie', 'Neutre', 'Tristesse', 'Surprise'];   // l'ordre du réseau EmotiEffLib
  const borne = v => Math.max(0, Math.min(1, v));
  /* Lecture par les muscles du visage (unités d'action FACS), à partir des 52 mesures de MediaPipe. */
  function muscles(f) {
    const g = n => f[n] || 0, d = n => (g(n + 'Left') + g(n + 'Right')) / 2, ecart = n => Math.abs(g(n + 'Left') - g(n + 'Right'));
    const sourire = d('mouthSmile'), haut = Math.max(g('browInnerUp'), d('browOuterUp')), large = d('eyeWide'), bas = d('browDown') * (1 - sourire), nez = d('noseSneer');
    const s = [
      borne(bas * 1.1 + d('mouthPress') * 0.5 + d('eyeSquint') * 0.25 * bas - haut * 0.6),
      borne(ecart('mouthSmile') * 1.6 + ecart('mouthDimple') * 0.8 - g('jawOpen')),
      borne(nez * 1.5 + d('mouthUpperUp') * 0.7 * (1 - sourire)),
      borne(large * 0.9 + d('mouthStretch') * 0.8 + g('browInnerUp') * 0.3 - sourire - g('jawOpen') * 0.3),
      borne(sourire * 1.1 + d('cheekSquint') * 0.3 - ecart('mouthSmile')),
      0,
      borne(d('mouthFrown') * 1.4 + g('browInnerUp') * 0.45 + g('mouthShrugLower') * 0.3 - sourire - g('jawOpen') * 0.6),
      borne(haut * 0.6 + large * 0.5 + g('jawOpen') * 0.7 - sourire * 0.6 - 0.25)
    ];
    s[5] = borne(1 - 1.4 * Math.max(...s)); const total = s.reduce((a, b) => a + b, 0) || 1; return s.map(v => v / total);
  }
  function softmax(v) { const m = Math.max(...v), e = v.map(x => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); }
  const fusion = (reseau, musc) => reseau ? reseau.map((p, i) => 0.65 * p + 0.35 * musc[i]) : musc;

  /* ----- regard : régression linéaire régularisée, apprise sur les points de calibrage ----- */
  function regression(X, Y, lambda) {
    const n = X[0].length, k = Y[0].length, moy = Array(n).fill(0), ec = Array(n).fill(0);
    X.forEach(x => x.forEach((v, i) => { moy[i] += v / X.length; })); X.forEach(x => x.forEach((v, i) => { ec[i] += (v - moy[i]) ** 2 / X.length; }));
    const norm = x => [1, ...x.map((v, i) => (v - moy[i]) / (Math.sqrt(ec[i]) + 1e-3))], m = n + 1, A = Array.from({ length: m }, (_, i) => { const l = Array(m + k).fill(0); if (i) l[i] = lambda * X.length; return l; });
    X.forEach((x, r) => { const z = norm(x); for (let i = 0; i < m; i++) { for (let j = 0; j < m; j++) A[i][j] += z[i] * z[j]; for (let j = 0; j < k; j++) A[i][m + j] += z[i] * Y[r][j]; } });
    for (let c = 0; c < m; c++) {
      let p = c; for (let i = c + 1; i < m; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i; [A[c], A[p]] = [A[p], A[c]]; const piv = A[c][c] || 1e-9;
      for (let j = c; j < m + k; j++) A[c][j] /= piv; for (let i = 0; i < m; i++) if (i !== c) { const q = A[i][c]; if (q) for (let j = c; j < m + k; j++) A[i][j] -= q * A[c][j]; }
    }
    return x => { const z = norm(x); return Array.from({ length: k }, (_, j) => z.reduce((s, v, i) => s + v * A[i][m + j], 0)); };
  }

  const OBJETS = { person: 'personne', bicycle: 'vélo', car: 'voiture', motorcycle: 'moto', airplane: 'avion', bus: 'bus', train: 'train', truck: 'camion', boat: 'bateau', 'traffic light': 'feu tricolore', 'fire hydrant': 'borne à incendie', 'stop sign': 'panneau stop', 'parking meter': 'parcmètre', bench: 'banc', bird: 'oiseau', cat: 'chat', dog: 'chien', horse: 'cheval', sheep: 'mouton', cow: 'vache', elephant: 'éléphant', bear: 'ours', zebra: 'zèbre', giraffe: 'girafe', backpack: 'sac à dos', umbrella: 'parapluie', handbag: 'sac à main', tie: 'cravate', suitcase: 'valise', frisbee: 'frisbee', skis: 'skis', snowboard: 'snowboard', 'sports ball': 'ballon', kite: 'cerf-volant', 'baseball bat': 'batte', 'baseball glove': 'gant de baseball', skateboard: 'skate', surfboard: 'surf', 'tennis racket': 'raquette', bottle: 'bouteille', 'wine glass': 'verre', cup: 'tasse', fork: 'fourchette', knife: 'couteau', spoon: 'cuillère', bowl: 'bol', banana: 'banane', apple: 'pomme', sandwich: 'sandwich', orange: 'orange', broccoli: 'brocoli', carrot: 'carotte', 'hot dog': 'hot-dog', pizza: 'pizza', donut: 'donut', cake: 'gâteau', chair: 'chaise', couch: 'canapé', 'potted plant': 'plante', bed: 'lit', 'dining table': 'table', toilet: 'toilettes', tv: 'écran', laptop: 'ordinateur', mouse: 'souris', remote: 'télécommande', keyboard: 'clavier', 'cell phone': 'téléphone', microwave: 'micro-ondes', oven: 'four', toaster: 'grille-pain', sink: 'évier', refrigerator: 'frigo', book: 'livre', clock: 'horloge', vase: 'vase', scissors: 'ciseaux', 'teddy bear': 'peluche', 'hair drier': 'sèche-cheveux', toothbrush: 'brosse à dents' };

  return { Lisseur, contours, EMOTIONS, muscles, softmax, fusion, regression, OBJETS };
})();
if (typeof module !== 'undefined') module.exports = Vision;
