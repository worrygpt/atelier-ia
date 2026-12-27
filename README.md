# Atelier IA

Vision par ordinateur dans le navigateur : suivi des mains (21 repères), du visage, du regard et du corps, reconnaissance de formes dessinées et de quelques objets. Rien n'est envoyé : tout le calcul se fait sur l'ordinateur.

Site : https://worrygpt.github.io/atelier-ia/

- `index.html` : la page. `lib/mains.js` : suivi des mains. `lib/voir-formes.js` : formes montrées à la caméra. `lib/formes.js` : formes tracées au doigt.
- `tests/` : mesures sur vraies vidéos de mains (`mesurer_mains.js`) et sur feuilles fabriquées (`fabriquer_feuilles.py`, puis `test_feuilles.js`).

Origines et licences : `LICENCES.md`.
