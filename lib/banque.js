/* Ce que l'appli reconnaît, et rien de plus : la liste est affichée sous l'image. */
const Banque = {
  formes: ['cercle', 'carré', 'rectangle', 'triangle', 'étoile'],
  // nom dans le modèle D-FINE -> nom affiché
  objets: { 'cell phone': 'téléphone', bottle: 'bouteille', cup: 'tasse', book: 'livre', scissors: 'ciseaux', laptop: 'ordinateur', mouse: 'souris', keyboard: 'clavier' },
  montrer: ['feuille', 'téléphone', 'bouteille', 'tasse', 'livre', 'ciseaux', 'ordinateur', 'souris', 'clavier']
};
if (typeof module !== 'undefined') module.exports = Banque;
