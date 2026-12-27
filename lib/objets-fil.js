/* Fil de calcul des objets : l'image de la page reste fluide pendant que lui réfléchit.
   1. D-FINE repère les objets, en les comparant à 80 catégories (et non aux seuls objets de la liste) ;
   2. TinyCLIP donne un deuxième avis sur chaque découpe : « un téléphone », « une feuille de papier », « une main »… ;
   3. lib/feuille.js cherche une surface claire à quatre coins, que le deuxième avis doit confirmer. */
let det = null, avis = null, T = null, noms = {}, ordre = [];
const Z = 640, toile = new OffscreenCanvas(Z, Z), g = toile.getContext('2d', { willReadFrequently: true }), petite = new OffscreenCanvas(320, 180), gp = petite.getContext('2d', { willReadFrequently: true }), t224 = new OffscreenCanvas(224, 224), gc = t224.getContext('2d', { willReadFrequently: true });
const CLASSES = ['person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck', 'boat', 'traffic light', 'fire hydrant', 'stop sign', 'parking meter', 'bench', 'bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe', 'backpack', 'umbrella', 'handbag', 'tie', 'suitcase', 'frisbee', 'skis', 'snowboard', 'sports ball', 'kite', 'baseball bat', 'baseball glove', 'skateboard', 'surfboard', 'tennis racket', 'bottle', 'wine glass', 'cup', 'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple', 'sandwich', 'orange', 'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake', 'chair', 'couch', 'potted plant', 'bed', 'dining table', 'toilet', 'tv', 'laptop', 'mouse', 'remote', 'keyboard', 'cell phone', 'microwave', 'oven', 'toaster', 'sink', 'refrigerator', 'book', 'clock', 'vase', 'scissors', 'teddy bear', 'hair drier', 'toothbrush'];
const texte = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return (await r.text()).trim(); }, bin = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };

async function preparer(m) {
  importScripts(m.ort, m.feuille); ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { mjs: m.chargeur }; ort.env.logLevel = 'error'; ordre = Object.keys(m.noms); noms = m.noms;
  const coller = L => Promise.all(L.map(texte)).then(t => bin(t.join(''))), gz = await Promise.all([coller(m.objets), coller(m.avisImage), texte(m.avis).then(JSON.parse), coller([m.moteur])]), [a, b, c] = gz;
  ort.env.wasm.wasmBinary = await new Response(new Blob([gz[3]]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  let gpu = false; try { const ad = navigator.gpu && await navigator.gpu.requestAdapter(); gpu = !!ad; } catch (e) { console.warn(e); }
  const o = { logSeverityLevel: 3, graphOptimizationLevel: 'all' };
  if (gpu) try {                                  // la carte graphique doit donner la même réponse que le processeur, sinon on s'en passe
    const x = mire(), haut = l => Array.from(l).sort((p, q) => q - p).slice(0, 12); det = await ort.InferenceSession.create(a.slice(), { ...o, executionProviders: ['webgpu'] }); const r1 = haut((await detecterBrut(x))[0]);
    const cpu = await ort.InferenceSession.create(a.slice(), { ...o, executionProviders: ['wasm'] }), g1 = det; det = cpu; const r2 = haut((await detecterBrut(x))[0]), ecart = Math.max(...r1.map((v, i) => Math.abs(v - r2[i])));
    if (ecart < 0.25) { det = g1; await cpu.release(); } else { gpu = false; g1.release(); console.warn('carte graphique écartée, écart', ecart); }
  } catch (e) { console.warn('carte graphique refusée', e); gpu = false; det = null; }
  if (!det) det = await ort.InferenceSession.create(a, { ...o, executionProviders: ['wasm'] });
  avis = await ort.InferenceSession.create(b, { ...o, executionProviders: ['wasm'] }); T = c; T.te = new Float32Array(bin(c.te).buffer); postMessage({ pret: true, gpu });
}
function mire() { g.fillStyle = '#8a8f96'; g.fillRect(0, 0, Z, Z); g.fillStyle = '#20242a'; g.fillRect(230, 150, 170, 330); g.fillStyle = '#9fc4ff'; g.fillRect(242, 175, 146, 270); g.fillStyle = '#d8b08c'; g.beginPath(); g.ellipse(320, 520, 130, 90, 0, 0, 7); g.fill(); g.fillStyle = '#7a3b2e'; g.fillRect(470, 300, 90, 160); return entree(); }
function entree() { const d = g.getImageData(0, 0, Z, Z).data, n = Z * Z, x = new Float32Array(3 * n); for (let i = 0, j = 0; i < n; i++, j += 4) { x[i] = d[j] / 255; x[n + i] = d[j + 1] / 255; x[2 * n + i] = d[j + 2] / 255; } return x; }
async function detecterBrut(x) { const r = await det.run({ pixel_values: new ort.Tensor('float32', x, [1, 3, Z, Z]) }); return [r.logits.data, r.pred_boxes.data]; }
const sig = v => 1 / (1 + Math.exp(-v)), iou = (a, b) => { const x = Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])), y = Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])), i = x * y; return i / (a[2] * a[3] + b[2] * b[3] - i || 1); };

async function reperer(im, W, H) {
  g.drawImage(im, 0, 0, Z, Z); const x = entree();
  const [lo, bo] = await detecterBrut(x), L = []; for (let i = 0; i < 300; i++) for (let k = 0; k < 80; k++) { const v = lo[i * 80 + k]; if (v > -1.39) L.push([CLASSES[k], sig(v), [(bo[i * 4] - bo[i * 4 + 2] / 2) * W, (bo[i * 4 + 1] - bo[i * 4 + 3] / 2) * H, bo[i * 4 + 2] * W, bo[i * 4 + 3] * H]]); }
  L.sort((a, b) => b[1] - a[1]); const K = []; for (const o of L) if (!K.some(k => iou(k[2], o[2]) > 0.65)) K.push(o);      // au même endroit, seule la catégorie la plus probable reste, même si elle n'est pas dans la liste
  return K.filter(o => noms[o[0]] && o[1] >= 0.3 && o[2][2] * o[2][3] > 0.012 * W * H).slice(0, 4);
}
async function juger(im, boites) {                // probabilité de chaque catégorie, pour chaque découpe
  const n = boites.length, x = new Float32Array(n * 3 * 50176), M = [0.48145466, 0.4578275, 0.40821073], D = [0.26862954, 0.26130258, 0.27577711];
  boites.forEach(([a, b, l, h, marge], q) => { const c = Math.max(l, h) * (1 + 2 * marge); gc.fillStyle = '#000'; gc.fillRect(0, 0, 224, 224); gc.imageSmoothingQuality = 'high'; const k = 224 / c, x0 = a + l / 2 - c / 2, y0 = b + h / 2 - c / 2; gc.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); gc.drawImage(im, 0, 0); gc.setTransform(1, 0, 0, 1, 0, 0); const d = gc.getImageData(0, 0, 224, 224).data, o = q * 150528; for (let i = 0; i < 50176; i++) for (let e = 0; e < 3; e++) x[o + e * 50176 + i] = (d[i * 4 + e] / 255 - M[e]) / D[e]; });
  const v = (await avis.run({ pixel_values: new ort.Tensor('float32', x, [n, 3, 224, 224]) })).image_embeds.data, m = T.dim;
  return boites.map((_, q) => { let s = 0; for (let i = 0; i < m; i++) s += v[q * m + i] ** 2; s = Math.sqrt(s); const no = T.ix.map(L => Math.max(...L.map(j => { let a = 0; for (let i = 0; i < m; i++) a += T.te[j * m + i] * v[q * m + i]; return a / s * 100; }))), h = Math.max(...no), e = no.map(z => Math.exp(z - h)), t = e.reduce((a, b) => a + b, 0); return Object.fromEntries(T.classes.map((c, i) => [c, e[i] / t])); });
}
async function analyser(im) {
  const W = im.width, H = im.height, O = await reperer(im, W, H), w = 320, h = Math.round(320 * H / W); if (petite.height !== h) petite.height = h; gp.drawImage(im, 0, 0, w, h);
  const F = Feuille.chercher(gp.getImageData(0, 0, w, h).data, w, h).slice(0, 2).map(f => ({ ...f, boite: [f.x, f.y, f.l, f.h].map(v => v * W / w), coins: f.coins.map(p => p.map(v => v * W / w)) }));
  if (!O.length && !F.length) return { objets: [], feuilles: [] };
  const P = await juger(im, [...O.map(o => [...o[2], 0.12]), ...F.flatMap(f => [[...f.boite, 0.02], [...f.boite, 0.25]])]), l = p => Math.log(p + 1e-3), p = T.poids;
  const feuilles = F.map((f, i) => { const a = P[O.length + i * 2], b = P[O.length + i * 2 + 1]; return { coins: f.coins, boite: f.boite, score: (a.feuille + b.feuille) / 2, objet: Math.max(...ordre.map(c => (a[c] + b[c]) / 2)) }; });
  const objets = O.map(([c, s, b], i) => { const q = P[i], z = Math.min(s, 0.99); let score = sig(p[0] + p[1] * Math.log(z / (1 - z)) + p[2] * l(q[c]) + p[3] * l(q.feuille) + p[4] * l(q.autre)); const f = feuilles.find(f => iou(f.boite, b) > 0.55); if (q.feuille > q[c] && (f || q.feuille > 0.3)) score *= 0.4; return { classe: c, nom: noms[c], score, brut: s, boite: b, feuille: q.feuille, sien: q[c] }; });
  return { objets, feuilles: feuilles.filter(f => !objets.some(o => o.score > 0.5 && iou(o.boite, f.boite) > 0.5)) };
}
onmessage = async e => { const m = e.data; try { if (m.preparer) await preparer(m.preparer); else { const t0 = performance.now(), r = await analyser(m.image); m.image.close(); postMessage({ n: m.n, ...r, ms: performance.now() - t0 }); } } catch (x) { postMessage({ n: m.n, erreur: String(x && x.message || x), objets: [], feuilles: [] }); } };
