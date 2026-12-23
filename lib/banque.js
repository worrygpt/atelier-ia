/* La banque d'objets : tout ce que l'appli reconnaît sans apprentissage, avec les caractéristiques types.
   Une ligne = nom du modèle | nom français | catégorie | taille courante | matière. */
const Banque = (() => {
  const lire = t => Object.fromEntries(t.trim().split('\n').map(l => { const [en, nom, cat, taille, matiere] = l.split('|'); return [en, { nom, cat, taille, matiere }]; }));
  // repérés et encadrés partout dans l'image (EfficientDet, 80 objets)
  const reperes = lire(`
person|personne|humain|1,5 à 1,9 m|vivant
bicycle|vélo|transport|1,7 m|métal
car|voiture|transport|4 m|métal
motorcycle|moto|transport|2 m|métal
airplane|avion|transport|30 à 70 m|métal
bus|bus|transport|12 m|métal
train|train|transport|200 m|métal
truck|camion|transport|7 à 16 m|métal
boat|bateau|transport|3 m et plus|bois, résine
traffic light|feu tricolore|rue|1 m|métal
fire hydrant|borne à incendie|rue|80 cm|fonte
stop sign|panneau stop|rue|80 cm|métal
parking meter|parcmètre|rue|1,5 m|métal
bench|banc|rue|1,5 m|bois
bird|oiseau|animal|10 à 60 cm|plumes
cat|chat|animal|45 cm|poils
dog|chien|animal|30 à 90 cm|poils
horse|cheval|animal|2,4 m|poils
sheep|mouton|animal|1,2 m|laine
cow|vache|animal|2,4 m|poils
elephant|éléphant|animal|6 m|cuir
bear|ours|animal|2 m|poils
zebra|zèbre|animal|2,3 m|poils
giraffe|girafe|animal|5 m|poils
backpack|sac à dos|bagage|45 cm|tissu
umbrella|parapluie|accessoire|90 cm|toile, métal
handbag|sac à main|bagage|30 cm|cuir, tissu
tie|cravate|vêtement|1,5 m|soie
suitcase|valise|bagage|55 à 75 cm|plastique
frisbee|frisbee|sport|27 cm|plastique
skis|skis|sport|1,6 m|composite
snowboard|snowboard|sport|1,5 m|composite
sports ball|ballon|sport|22 cm|cuir, plastique
kite|cerf-volant|jeu|1 m|toile
baseball bat|batte|sport|85 cm|bois, métal
baseball glove|gant de baseball|sport|30 cm|cuir
skateboard|skate|sport|80 cm|bois
surfboard|surf|sport|2 m|résine
tennis racket|raquette|sport|68 cm|graphite
bottle|bouteille|récipient|25 cm|plastique, verre
wine glass|verre à pied|récipient|20 cm|verre
cup|tasse|récipient|10 cm|céramique
fork|fourchette|couvert|20 cm|inox
knife|couteau|couvert|22 cm|inox
spoon|cuillère|couvert|20 cm|inox
bowl|bol|récipient|15 cm|céramique
banana|banane|fruit|18 cm|89 kcal / 100 g
apple|pomme|fruit|8 cm|52 kcal / 100 g
sandwich|sandwich|repas|15 cm|pain
orange|orange|fruit|8 cm|47 kcal / 100 g
broccoli|brocoli|légume|15 cm|34 kcal / 100 g
carrot|carotte|légume|18 cm|41 kcal / 100 g
hot dog|hot-dog|repas|15 cm|pain
pizza|pizza|repas|30 cm|pâte
donut|donut|dessert|9 cm|pâte
cake|gâteau|dessert|25 cm|pâte
chair|chaise|meuble|90 cm|bois, plastique
couch|canapé|meuble|2 m|tissu, cuir
potted plant|plante|décor|40 cm|végétal
bed|lit|meuble|2 m|bois, tissu
dining table|table|meuble|1,6 m|bois
toilet|toilettes|maison|75 cm|céramique
tv|écran|électronique|60 à 140 cm|verre, plastique
laptop|ordinateur|électronique|35 cm|métal, plastique
mouse|souris|électronique|11 cm|plastique
remote|télécommande|électronique|18 cm|plastique
keyboard|clavier|électronique|45 cm|plastique
cell phone|téléphone|électronique|15 cm|verre, métal
microwave|micro-ondes|maison|50 cm|métal
oven|four|maison|60 cm|métal
toaster|grille-pain|maison|30 cm|métal
sink|évier|maison|60 cm|inox
refrigerator|frigo|maison|1,8 m|métal
book|livre|école|21 cm|papier
clock|horloge|maison|30 cm|plastique
vase|vase|décor|25 cm|verre, céramique
scissors|ciseaux|école|17 cm|acier
teddy bear|peluche|jeu|30 cm|tissu
hair drier|sèche-cheveux|maison|22 cm|plastique
toothbrush|brosse à dents|maison|19 cm|plastique`);
  // identifiés au centre de l'image (EfficientNet, objets du quotidien choisis parmi 1000)
  const centre = lire(`
abacus|boulier|école|25 cm|bois
acoustic guitar|guitare|musique|1 m|bois
electric guitar|guitare électrique|musique|1 m|bois, métal
analog clock|horloge à aiguilles|maison|30 cm|plastique
wall clock|horloge murale|maison|30 cm|plastique
digital clock|réveil|maison|12 cm|plastique
digital watch|montre digitale|accessoire|4 cm|plastique
stopwatch|chronomètre|sport|6 cm|plastique
backpack|sac à dos|bagage|45 cm|tissu
balloon|ballon gonflable|jeu|30 cm|latex
ballpoint|stylo bille|école|14 cm|plastique
fountain pen|stylo plume|école|14 cm|plastique, métal
quill|plume|école|25 cm|plume
rubber eraser|gomme|école|5 cm|caoutchouc
rule|règle|école|20 à 30 cm|plastique, bois
slide rule|règle à calcul|école|30 cm|plastique
pencil box|trousse|école|20 cm|tissu
pencil sharpener|taille-crayon|école|3 cm|métal
binder|classeur|école|32 cm|carton
notebook|ordinateur portable|électronique|35 cm|métal, plastique
laptop|ordinateur portable|électronique|35 cm|métal, plastique
envelope|enveloppe|école|22 cm|papier
book jacket|livre|école|21 cm|papier
comic book|bande dessinée|école|30 cm|papier
menu|page imprimée|école|30 cm|papier
crossword puzzle|mots croisés|jeu|20 cm|papier
jigsaw puzzle|puzzle|jeu|30 cm|carton
Band Aid|pansement|santé|7 cm|textile
pill bottle|flacon de comprimés|santé|8 cm|plastique
syringe|seringue|santé|12 cm|plastique
stethoscope|stéthoscope|santé|70 cm|caoutchouc
mask|masque|santé|18 cm|textile
banjo|banjo|musique|95 cm|bois
violin|violon|musique|60 cm|bois
flute|flûte|musique|67 cm|métal
harmonica|harmonica|musique|10 cm|métal
drum|tambour|musique|40 cm|bois
grand piano|piano|musique|1,5 m|bois
microphone|micro|musique|16 cm|métal
loudspeaker|enceinte|électronique|30 cm|plastique
barbell|haltère longue|sport|2 m|acier
dumbbell|haltère|sport|30 cm|acier
baseball|balle de baseball|sport|7 cm|cuir
basketball|ballon de basket|sport|24 cm|caoutchouc
soccer ball|ballon de foot|sport|22 cm|cuir
rugby ball|ballon de rugby|sport|28 cm|caoutchouc
tennis ball|balle de tennis|sport|6,7 cm|feutre
ping-pong ball|balle de ping-pong|sport|4 cm|plastique
volleyball|ballon de volley|sport|21 cm|cuir
racket|raquette|sport|68 cm|graphite
beer glass|verre|récipient|15 cm|verre
goblet|verre à pied|récipient|20 cm|verre
coffee mug|mug|récipient|10 cm|céramique
teapot|théière|récipient|18 cm|céramique
coffeepot|cafetière|maison|25 cm|métal
espresso maker|machine à café|maison|35 cm|métal
water bottle|gourde|récipient|25 cm|plastique, métal
pop bottle|bouteille de soda|récipient|23 cm|plastique
wine bottle|bouteille de vin|récipient|30 cm|verre
beer bottle|bouteille en verre|récipient|23 cm|verre
frying pan|poêle|cuisine|28 cm|métal
wok|wok|cuisine|32 cm|métal
ladle|louche|cuisine|30 cm|inox
spatula|spatule|cuisine|30 cm|plastique
wooden spoon|cuillère en bois|cuisine|30 cm|bois
strainer|passoire|cuisine|22 cm|inox
can opener|ouvre-boîte|cuisine|18 cm|acier
corkscrew|tire-bouchon|cuisine|14 cm|acier
saltshaker|salière|cuisine|8 cm|verre
measuring cup|verre doseur|cuisine|15 cm|verre
plate|assiette|récipient|26 cm|céramique
candle|bougie|décor|10 cm|cire
table lamp|lampe de bureau|maison|45 cm|métal
lampshade|abat-jour|maison|30 cm|tissu
torch|torche|maison|30 cm|bois
electric fan|ventilateur|maison|40 cm|plastique
iron|fer à repasser|maison|28 cm|plastique, acier
broom|balai|maison|1,3 m|bois
bucket|seau|maison|28 cm|plastique
vacuum|aspirateur|maison|40 cm|plastique
pillow|oreiller|maison|60 cm|coton
bath towel|serviette|maison|1,3 m|coton
paper towel|essuie-tout|maison|25 cm|papier
soap dispenser|distributeur de savon|maison|18 cm|plastique
lotion|flacon de crème|beauté|15 cm|plastique
sunscreen|crème solaire|beauté|15 cm|plastique
perfume|parfum|beauté|10 cm|verre
lipstick|rouge à lèvres|beauté|7 cm|plastique
hair slide|barrette|beauté|6 cm|métal
hair spray|laque|beauté|22 cm|métal
hand blower|sèche-cheveux|beauté|22 cm|plastique
cellular telephone|téléphone|électronique|15 cm|verre, métal
iPod|baladeur|électronique|10 cm|métal
hand-held computer|console, tablette|électronique|15 cm|plastique
joystick|manette|électronique|15 cm|plastique
computer keyboard|clavier|électronique|45 cm|plastique
space bar|clavier|électronique|45 cm|plastique
mouse|souris|électronique|11 cm|plastique
modem|box internet|électronique|20 cm|plastique
hard disc|disque dur|électronique|10 cm|métal
remote control|télécommande|électronique|18 cm|plastique
radio|radio|électronique|20 cm|plastique
cassette|cassette|électronique|10 cm|plastique
monitor|écran|électronique|60 cm|verre, plastique
printer|imprimante|électronique|45 cm|plastique
projector|projecteur|électronique|30 cm|plastique
reflex camera|appareil photo|électronique|14 cm|plastique
Polaroid camera|polaroid|électronique|12 cm|plastique
lens cap|bouchon d'objectif|électronique|6 cm|plastique
switch|interrupteur|maison|8 cm|plastique
hammer|marteau|outil|32 cm|acier, bois
screwdriver|tournevis|outil|20 cm|acier
screw|vis|outil|4 cm|acier
nail|clou|outil|5 cm|acier
power drill|perceuse|outil|22 cm|plastique
combination lock|cadenas à code|outil|6 cm|acier
padlock|cadenas|outil|5 cm|laiton
safety pin|épingle à nourrice|outil|3 cm|acier
lighter|briquet|outil|8 cm|plastique
matchstick|allumette|outil|5 cm|bois
paintbrush|pinceau|outil|20 cm|bois
loupe|loupe|outil|10 cm|verre
binoculars|jumelles|outil|15 cm|métal
magnetic compass|boussole|outil|6 cm|métal
whistle|sifflet|sport|5 cm|plastique
hourglass|sablier|décor|12 cm|verre
piggy bank|tirelire|décor|15 cm|céramique
wallet|portefeuille|accessoire|11 cm|cuir
purse|sac à main|bagage|30 cm|cuir
mailbag|sacoche|bagage|38 cm|cuir
plastic bag|sac plastique|bagage|40 cm|plastique
sunglass|lunettes de soleil|accessoire|14 cm|plastique
sunglasses|lunettes de soleil|accessoire|14 cm|plastique
necklace|collier|accessoire|45 cm|métal
umbrella|parapluie|accessoire|90 cm|toile, métal
crash helmet|casque|accessoire|30 cm|plastique
cowboy hat|chapeau|vêtement|35 cm|feutre
running shoe|basket|vêtement|28 cm|textile
sandal|sandale|vêtement|27 cm|cuir
sock|chaussette|vêtement|25 cm|coton
mitten|moufle|vêtement|25 cm|laine
sweatshirt|sweat|vêtement|70 cm|coton
jersey|t-shirt|vêtement|70 cm|coton
jean|jean|vêtement|1 m|coton
teddy|peluche|jeu|30 cm|tissu
ice cream|glace|dessert|10 cm|crème
ice lolly|glace à l'eau|dessert|12 cm|eau, sucre
pizza|pizza|repas|30 cm|pâte
cheeseburger|burger|repas|11 cm|pain
bagel|bagel|repas|10 cm|pain
pretzel|bretzel|repas|12 cm|pain
French loaf|baguette|repas|60 cm|pain
banana|banane|fruit|18 cm|89 kcal / 100 g
orange|orange|fruit|8 cm|47 kcal / 100 g
lemon|citron|fruit|8 cm|29 kcal / 100 g
pineapple|ananas|fruit|25 cm|50 kcal / 100 g
strawberry|fraise|fruit|3 cm|32 kcal / 100 g
Granny Smith|pomme verte|fruit|8 cm|52 kcal / 100 g
cucumber|concombre|légume|30 cm|15 kcal / 100 g
bell pepper|poivron|légume|10 cm|26 kcal / 100 g`);
  const formes = { cercle: '0 côté', 'carré': '4 côtés égaux', rectangle: '4 côtés, 4 angles droits', triangle: '3 côtés', 'étoile': '5 branches', 'cœur': '1 pointe, 1 creux', croix: '4 branches, 12 côtés' };
  const noms = [...new Set([...Object.keys(formes), ...[...Object.values(reperes), ...Object.values(centre)].map(v => v.nom)])];
  return { reperes, centre, formes, noms };
})();
if (typeof module !== 'undefined') module.exports = Banque;
