/* Repères de l'habitacle : de courtes légendes accrochées aux panoramas de images/<version>/.
   Par version puis par panorama : [nom, légende, lacet, tangage], en degrés, comme les regards de images.js.
   L'ordre compte deux fois : c'est celui du clavier, et quand deux repères se touchent à l'écran, le premier reste.
   Légendes : 15 mots au plus, et seulement ce qui se voit ou qui est certain. Pas de chiffre. */
const CHRONO = 'Chronomètre du pack Sport Chrono, posé au sommet de la planche de bord.';
const COMPTEURS_GT = 'Compte-tours rond au centre, un affichage numérique de chaque côté.';
const VOLANT_GT = 'Quatre molettes pour ajuster les réglages sans lâcher le volant.';
const PDK_GT = 'Boîte PDK à double embrayage. Les palettes + et − sont derrière le volant.';
const ECRAN = 'Écran tactile, ici avec une carte. Les raccourcis sont juste à côté.';

const CAYMAN = {
  conducteur: [
    ['Volant', 'Trois branches, surpiqûres rouges, et un sélecteur rond sous la branche droite.', -16.6, -29],
    ['Compteurs', 'Trois cadrans ronds, le compte-tours au milieu, comme le veut la tradition Porsche.', 0, -18],
    ['Sélecteur PDK', PDK_GT, 36, -30.5],
    ['Écran central', 'Écran tactile, ici avec une carte. Les commandes restent juste en dessous.', 28, -22.5],
    ['Sport Chrono', CHRONO, 24.5, -8.8],
    ['Aérateurs', 'Des aérateurs ronds, posés au-dessus de l’écran central.', 32.2, -14],
    ['Siège passager', 'Le même siège que le vôtre, surpiqué de rouge.', 70, -38],
  ],
  passager: [
    ['Boîte à gants', 'Elle s’ouvre face au passager, sous la planche de bord.', 4, -28.6],
    ['Écran central', 'Écran tactile, bien visible aussi depuis la place passager.', -29.6, -23.5],
    ['Sélecteur PDK', PDK_GT, -39.6, -32.5],
    ['Aérateurs', 'Des aérateurs ronds, posés au-dessus de l’écran central.', -34.4, -15],
    ['Sport Chrono', CHRONO, -26.3, -9.2],
    ['Volant', 'Trois branches, et les compteurs rouges juste derrière.', -52.4, -20.5],
    ['Siège conducteur', 'Votre place en piste, surpiquée de rouge.', -75, -36],
  ],
  sieges: [
    ['Moteur', 'Il est derrière cette cloison : la Cayman a son moteur en position centrale.', 0, -16],
    ['Siège conducteur', 'Appuie-tête et dossier surpiqués de rouge. C’est votre place.', 25, -21],
    ['Siège passager', 'Même siège, mêmes surpiqûres rouges.', -25, -21],
    ['Accoudoir', 'Accoudoir central, avec un vide-poche ouvert juste devant.', 0, -37],
  ],
};

const gt3rs = (fil, siege, sieges) => ({
  conducteur: [
    ['Volant', VOLANT_GT, -16, -30.5],
    ['Compteurs', COMPTEURS_GT, 0, -18],
    ['Sélecteur PDK', PDK_GT, 36, -31],
    ['Écran central', ECRAN, 28, -16.5],
    ['Sport Chrono', CHRONO, 24.5, -8.4],
    ['Aérateurs', 'Aérateurs fins, entre l’écran et les commandes de climatisation.', 26, -25.4],
    ['Siège passager', siege, 68, -38],
  ],
  passager: [
    ['Boîte à gants', `Elle s’ouvre face au passager, sous la bande aspect carbone.`, 4, -30.2],
    ['Écran central', ECRAN, -29, -17.5],
    ['Sélecteur PDK', PDK_GT, -39.4, -31.5],
    ['Aérateurs', 'Aérateurs fins, entre l’écran et les commandes de climatisation.', -29.5, -27],
    ['Sport Chrono', CHRONO, -26.3, -9],
    ['Volant', 'Repère clair en haut du volant : roues droites, il pointe vers le ciel.', -52.4, -20.5],
    ['Siège conducteur', `Votre place en piste, surpiquée de ${fil}.`, -75, -37],
  ],
  sieges,
});

export const REPERES = {
  cayman: CAYMAN,
  1398: gt3rs('jaune', 'Siège baquet, surpiqûres et ceinture jaunes.', [
    ['Harnais', 'Harnais Schroth aux sangles noires, en plus des ceintures jaunes.', -31, -28],
    ['Siège baquet', 'La coque est ajourée derrière les épaules.', -28, -14.5],
    ['Appuie-tête', 'Marqué Weissach RS, le nom du pack de cette GT3 RS.', 26, -5.5],
    ['Arceau', 'Des tubes se croisent derrière les sièges, devant la lunette.', 0, -2],
    ['Accoudoir', 'Accoudoir central marqué Porsche.', 0, -47],
  ]),
  1292: gt3rs('vert', 'Siège baquet, surpiqûres vertes.', [
    ['Siège baquet', 'La coque est ajourée derrière les épaules.', -28, -14.5],
    ['Appuie-tête', 'Marqué GT3 RS en vert, assorti aux surpiqûres.', 26, -5.5],
    ['Arceau', 'Des tubes se croisent derrière les sièges, devant la lunette.', 0, -11.5],
    ['Aileron', 'Le grand aileron arrière se voit à travers la lunette.', 0, 4],
    ['Accoudoir', 'Accoudoir central marqué Porsche.', 0, -47],
  ]),
};
