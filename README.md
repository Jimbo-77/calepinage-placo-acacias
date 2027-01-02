# Calepinage placo

Maquette 3D de la maison avec le calepinage des plaques de plâtre (type, dimensions, découpe) et ce qu'il y a derrière : ossature, isolant, film et gaines. L'épaisseur de chaque mur est affichée, avec sa coupe.

## Voir la page

Ouvrir `index.html` dans un navigateur, ou activer GitHub Pages sur la branche `main`. Le fichier est autonome (bibliothèque 3D incluse).

## Modifier

- `src/donnees.js` : murs, plafonds, ouvertures, hauteurs (`H` pour la maison, `H_EXT` pour l'extension) et types de plaque.
- `src/calepinage.js` : position des joints, découpes et répartition dans des plaques de 3,00 × 1,20 m.
- `src/derriere.js` : couches et épaisseur des murs, ossature, trajet des gaines électriques.
- `src/vmc.js` : caisson de VMC, gaines d'air et bouches.
- `src/points.js` : points électriques repris de `plan.html`, dans le dépôt `tableau-electrique-acacias`. Toute modification de ce plan est à reporter ici.
- `src/app.js` et `src/page.html` : vue 3D et interface.

Puis reconstruire `index.html` :

```
npm install
npm run build
```

## Règles appliquées

- Plaques posées à la verticale, sans joint à moins de 20 cm d'un montant de porte ou de fenêtre (19 cm à un endroit).
- Chaque mur et chaque plafond s'ouvre séparément, avec ses gaines repérées en cm.
- Un montant ou une fourrure derrière chaque joint vertical.
- Joints décalés d'une épaisseur à l'autre, et d'une face à l'autre quand c'est possible.
- Une plaque entière, sans joint, derrière la TV.
- Doublage des façades posé avant les cloisons : plaques, film et laine continus derrière elles, derrière le caisson de la GTL et dans les angles.

## Limites

Le trajet et la hauteur des gaines électriques sont une proposition, pas un plan d'exécution. Les gaines de VMC suivent le tracé retenu (pignon et coffre du palier), à valider avec l'architecte. L'eau et le chauffage ne sont pas dessinés.

Cotes relevées sur les plans : rez-de-chaussée indice C, étage indice B (mesuré sur image). Plusieurs hauteurs de fenêtres, la retombée du linteau et la hauteur de l'extension sont supposées. Mesurer sur place avant de découper.

Bibliothèque : three.js (licence MIT).

## GTL et tableaux

- Le bouton « GTL et tableaux » ouvre une vue rapprochée : appareils, capots, fils, fiche de chaque appareil et lien vers ses gaines.
- `src/tableau.js` : appareils, ordre, calibres, références et hauteurs, repris de `index.html` du dépôt tableau-electrique-acacias. À régénérer si le tableau change.
- `src/gtl.js` : dessin en volume. L'aspect des appareils, les profondeurs internes, le trajet des fils et le placard sont une représentation. Entraxe de 125 mm entre les rangées, selon la notice Legrand F01504.

## Courbes des gaines

- `src/courbes.js` arrondit le trajet d'équerre de `derriere.js`. Rayon visé : environ 8 fois le diamètre, réduit quand la place manque, jamais sous le minimum Legrand (fiche F00442FR : 48 mm en Ø 16, 60 en Ø 20, 75 en Ø 25, 160 en Ø 40, 200 en Ø 50).
- La fiche d'une gaine affiche sa plus petite courbe. Les longueurs sont comptées sur le trajet d'équerre, donc un peu au-dessus du réel.
