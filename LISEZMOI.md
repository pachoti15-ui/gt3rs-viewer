# Porsche 911 GT3 RS (992) et 718 Cayman S en 3D : kit d'intégration

Un lecteur prêt à poser dans n'importe quel site : la voiture tourne sous le doigt, « À bord » ouvre l'habitacle, et un bouton « Réserver » apparaît à bord. Aucune installation, aucun service extérieur, aucune clé.

## Installer

1. Copie le dossier `gt3rs/` dans les fichiers publics du site.
2. Mets ces deux lignes dans la page, à l'endroit voulu :

```html
<gt3rs-viewer version="1119"></gt3rs-viewer>
<script type="module" src="/gt3rs/gt3rs-viewer.js"></script>
```

3. Branche « Réserver » sur ton formulaire :

```html
<script>
document.querySelector('gt3rs-viewer').addEventListener('reserver', (e) => {
  // e.detail.version : "cayman", "1119", "1398" ou "1292"
  // e.detail.nom : "Porsche 911 GT3 RS Ultraviolet", par exemple
  location.href = '/reservation?voiture=' + encodeURIComponent(e.detail.nom);
});
</script>
```

`exemple.html` montre le tout. Ouvre-le à travers un serveur (`npx serve`, ou le site lui-même) : un double-clic sur le fichier ne suffit pas, les navigateurs bloquent alors les modules.

## Deux affichages

- **Images calculées d'avance** : 48 vues autour de la voiture et trois panoramas à bord, calculés avec Blender Cycles à partir de nos modèles 3D. C'est l'affichage le plus réaliste. Ce sont des images de synthèse, pas des photographies, et le lecteur l'indique.
- **3D en direct** : la version `1119`, et le secours automatique si les images d'une version ne se chargent pas.

Les versions avec images portent `images: true` dans la table `INFOS` de `gt3rs-viewer.js`. L'attribut `sans-versions` masque la rangée de choix des versions, quand le site a la sienne.

### Mettre à jour les images ou le code

Ajoute un numéro à l'adresse du script, et change-le à chaque mise à jour : `<script type="module" src="gt3rs/gt3rs-viewer.js?v=2"></script>`. Ce `?v=` est repris automatiquement pour toutes les images et pour le code chargé à la demande : c'est le seul endroit à modifier (dans ce dépôt, en bas de `index.html`). Les images gardent leurs noms.

### Gestes et clavier

- Un glissé horizontal fait tourner la voiture, qui s'arrête en douceur sur une image nette. Sur téléphone, un glissé vertical fait défiler la page et deux doigts zooment.
- Flèches pour tourner ou regarder, plus et moins pour zoomer, Échap pour sortir de l'habitacle.
- À la première visite, la voiture se tourne une fois, de presque face à trois quarts, quand le lecteur est à l'écran. Le moindre geste l'arrête.
- Une voiture se fond dans l'autre, sous le même angle. Une image de chaque autre voiture est chargée d'avance, sauf en mode économie de données.
- Entre dehors et l'habitacle, et d'une place à l'autre, l'image s'efface avec un léger zoom.
- Sur téléphone, à bord, « Bouger le téléphone » fait suivre le regard. Le bouton n'apparaît que si le capteur répond. Dans une iframe d'un autre site, il faut `allow="gyroscope; accelerometer"` sur l'iframe, sinon le navigateur bloque le capteur et le bouton reste caché. Sur iPhone, le bouton demande l'accord au premier toucher, et se retire s'il est refusé ou bloqué.
- Si le visiteur a demandé moins d'animations dans son système, il n'y a ni tour d'accueil, ni passages, ni élan, ni fondu.

### Repères à bord

De petits points ronds, accrochés aux panoramas, ouvrent une courte légende (volant, compteurs, sélecteur PDK, écran, sièges…). Le bouton « Repères » les cache ou les montre. Au clavier, Tab passe de l'un à l'autre et tourne le regard vers ceux qui sont hors de vue ; Échap referme la légende. Les textes et les positions, en degrés, sont dans `gt3rs/reperes.js` : à revérifier si un modèle d'habitacle bouge. Ils n'existent qu'avec les images calculées d'avance.

## Versions

| `version` | Voiture |
|---|---|
| `cayman` | Porsche 718 Cayman S, gris |
| `1119` | Weissach, GT Silver |
| `1398` | Weissach, Ultraviolet |
| `1292` | Sonderwunsch, noir et vert |

L'attribut peut être changé à tout moment avec `setAttribute('version', '1398')`. L'évènement `version` prévient quand le visiteur change de version. Il est aussi envoyé une fois au chargement.

## Apparence

```css
gt3rs-viewer {
  --gt-hauteur: 560px;      /* hauteur de la vue 3D */
  --gt-accent: #c4321c;     /* « À bord » et « Réserver » */
  --gt-sur-accent: #fff;
  --gt-fond: #fff;          /* boutons */
  --gt-texte: #17181b;
  --gt-filet: #d3d0c9;
}
```

## React, Vue, WordPress, Shopify…

`<gt3rs-viewer>` est un élément HTML standard. En React, charge le script une fois et attache l'évènement avec une `ref` et `addEventListener`. Dans un constructeur de site, il faut pouvoir héberger le dossier et ajouter un bloc HTML. Si le site a une politique de sécurité (CSP), elle doit autoriser ses propres scripts (`script-src 'self'`), `img-src blob: data:`, `connect-src 'self'` et les styles intégrés.

## Contenu et poids

- `images/<version>/` : 5 à 10 Mo par voiture. `00.webp` à `47.webp` font le tour ; `conducteur`, `passager` et `sieges` sont les vues à bord. La première image s'affiche tout de suite, les autres suivent ; les vues à bord attendent « À bord ».
- Les `.glb` et `three/` ne servent qu'à la 3D en direct.
- `gt3rs-exterieur.glb` : 2,0 Mo, 136 000 triangles, chargé quand une GT3 RS s'affiche en 3D en direct.
- `gt3rs-interieur.glb` : 3,9 Mo, 154 000 triangles, chargé au premier « À bord ».
- `cayman-s-exterieur.glb` : 2,1 Mo, 139 000 triangles, chargé quand la version `cayman` est choisie.
- `cayman-s-interieur.glb` : 3,3 Mo, 122 000 triangles, chargé au premier « À bord » de la Cayman S.
- `gt3rs-viewer.js`, `images.js`, `reperes.js`, `temps-reel.js` et `three/` : le code. `three/` vient de three.js r180.

Les `.glb` utilisent l'extension `KHR_mesh_quantization` : three.js et model-viewer la lisent, un autre logiciel doit la prendre en charge. Ouverts seuls, ils montrent les teintes GT Silver et toutes les pièces des trois versions à la fois ; c'est le lecteur qui trie par nom (`v1119`, `v1398`, `v1292`).

## À savoir

- Modèle reconstitué d'après des photos. Estimés : le côté gauche (copié du droit), le dessous, le bas arrière, le ciel de toit, le pédalier, le placement de l'habitacle et les teintes. Les jantes de la Sonderwunsch reprennent celles de la Weissach.
- La 718 Cayman S est reconstituée d'après des photos libres de Wikimedia Commons (Retired electrician, CC0 ; 多多123, CC BY 4.0 ; Vauxford et WMC P, CC BY-SA 4.0 ; KarleHorn, CC BY 3.0). Estimés : les largeurs, le dessous, l'arrière de l'habitacle, les dessins des écrans, le dessin des jantes (repris de la GT3 RS) et les sièges.
- Essayé dans Chromium, en formats ordinateur et téléphone, mais pas encore sur un vrai téléphone ni dans Safari ou Firefox.
- Aucune photo de voiture n'est incluse. Le décor derrière la voiture vient d'un panorama photographique (voir Droits) ; autour de la GT3 RS, la piste est dessinée.

## Droits

- Forêt derrière la Cayman S : « Tief Etz », Poly Haven (polyhaven.com), licence CC0.
- Ciel et paysage des images de la GT3 RS : « Rooitou Park », Poly Haven, licence CC0.
- three.js : licence MIT, texte dans `gt3rs/three/LICENSE.txt`, à conserver.
- Lettrages tracés avec la police Inter (licence SIL Open Font 1.1).
- Porsche, l'écusson, GT3 RS, 718 Cayman, Weissach et SCHROTH sont des marques de leurs propriétaires. Ce kit ne donne aucun droit sur elles : vérifier leur usage avant une mise en ligne commerciale.
