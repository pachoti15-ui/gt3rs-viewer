/* Voiture dehors en images calculées d'avance (Blender Cycles), habitacle en vraies photos.
   images/<version>/00.webp à 47.webp : un tour, de face puis vers le côté gauche de la voiture.
   images/habitacle/*.webp : photos libres de droits, auteurs et licences dans PHOTOS (à garder affichés). */
const VUES = 48, LARG = 1280, HAUT = 960, CENTRE = 0.52, UTILE = 0.8; // UTILE : part de la largeur toujours visible (la voiture de profil en occupe 0,72)
const EXT = { 'Trois quarts': 5, Face: 0, Profil: 12, Arrière: 24 };
const COMMONS = 'https://commons.wikimedia.org/wiki/File:', CC = 'https://creativecommons.org/licenses/';
const SA4 = ['CC BY-SA 4.0', CC + 'by-sa/4.0/deed.fr'], BY4 = ['CC BY 4.0', CC + 'by/4.0/deed.fr'];
const PHOTOS = {
  'gt3rs-volant': { auteur: 'Sokrates 399', licence: SA4, fiche: '992_GT3_RS_IR1.jpg', texte: 'Volant, compteurs et console d’une 911 GT3 RS' },
  'gt3rs-planche': { auteur: 'Sokrates 399', licence: SA4, fiche: '992_GT3_RS_IR3.jpg', texte: 'Planche de bord d’une 911 GT3 RS vue du côté passager' },
  'gt3rs-sieges': { auteur: 'Sokrates 399', licence: SA4, fiche: '992_GT3_RS_IR4.jpg', texte: 'Sièges baquets, harnais et arceau d’une 911 GT3 RS' },
  'gt3rs-baquet': { auteur: 'Sokrates 399', licence: SA4, fiche: '992_GT3_RS_IR2.jpg', texte: 'Siège baquet du conducteur d’une 911 GT3 RS' },
  'cayman-volant': { auteur: 'Sokrates 399', licence: BY4, fiche: '718T_IR3.jpg', texte: 'Volant et poste de conduite d’une 718 Cayman T' },
  'cayman-planche': { auteur: 'Sokrates 399', licence: SA4, fiche: '718T_IR.jpg', texte: 'Planche de bord d’une 718 Cayman T vue du côté passager' },
  'cayman-sieges': { auteur: 'Sokrates 399', licence: BY4, fiche: '718T_IR4.jpg', texte: 'Sièges baquets d’une 718 Cayman T' },
};
// Vues à bord : photo, point regardé (part de la largeur et de la hauteur) et grossissement.
const GT3RS = {
  note: 'Photos d’une vraie 911 GT3 RS ; teintes et finitions peuvent varier.',
  vues: { Volant: ['gt3rs-volant', 0.45, 0.42, 1], Cadrans: ['gt3rs-planche', 0.42, 0.17, 2.5], Console: ['gt3rs-volant', 0.66, 0.65, 1.9], Planche: ['gt3rs-planche', 0.5, 0.42, 1], Sièges: ['gt3rs-sieges', 0.42, 0.22, 1], Baquet: ['gt3rs-baquet', 0.66, 0.34, 1] },
};
const CAYMAN = {
  note: 'Photos d’une vraie 718 Cayman T, habitacle très proche de la Cayman S.',
  vues: { Volant: ['cayman-volant', 0.45, 0.4, 1], Cadrans: ['cayman-volant', 0.32, 0.31, 2.3], Console: ['cayman-planche', 0.42, 0.56, 1.9], Planche: ['cayman-planche', 0.5, 0.36, 1], Sièges: ['cayman-sieges', 0.42, 0.2, 1] },
};
const BORD = { cayman: CAYMAN, 1398: GT3RS, 1292: GT3RS };

const image = (url) => new Promise((ok, non) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => non(new Error('image absente : ' + url)); i.src = url; });

const fondu = (t) => { const x = Math.max(0, Math.min(1, (t - 0.25) / 0.5)); return x * x * (3 - 2 * x); };
const souris = matchMedia('(hover: hover) and (pointer: fine)').matches;

export function lancer(hote, racine, INFOS, signal, base, secours, versBord) {
  const $ = (id) => racine.getElementById(id);
  const scene = $('scene'), dehors = $('vue'), dedans = $('bordvue'), etat = $('etat'), charge = $('charge'), bord = $('bord'), trait = dehors.getContext('2d');
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let version = hote.getAttribute('version'), abord = false, vueInt = 'Volant', prevu = 0;
  // Le ?v=… de la balise <script> suit jusqu'aux images : le changer dans la page suffit pour faire recharger code et images.
  const url = (v, n) => new URL(`images/${v}/${n}.webp${new URL(base).search}`, base).href;
  const demander = () => { if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; if (!signal.aborted) (abord ? peindreInt : peindreExt)(); }); };

  // ---------- dehors : une image tous les 7,5 degrés, chargées de proche en proche
  const tours = {}; // version -> images déjà reçues
  let angle = EXT['Trois quarts'], zoom = 1, elan = 0, but = null, inertie = 160, pause = 0; // but : image vers laquelle la vue glisse
  const boucle = (i) => ((Math.round(i) % VUES) + VUES) % VUES;
  async function chargerTour(v) {
    const t = tours[v] ??= { images: [], lancee: false, vues: 0 }; const n = boucle(angle);
    if (!t.images[n] && t.images.some(Boolean)) demander(); // un angle voisin en attendant
    t.images[n] ??= await image(url(v, String(n).padStart(2, '0')));
    if (t.lancee) return; t.lancee = true;
    const pas = navigator.connection?.saveData ? [8, 4, 2] : [8, 4, 2, 1], ordre = [];
    for (const p of pas) for (let i = 0; i < VUES; i += p) { const k = boucle(n + i); if (!ordre.includes(k)) ordre.push(k); }
    const suite = async () => {
      while (ordre.length && !signal.aborted) {
        if (version !== v) { t.lancee = false; return; } // une autre voiture est affichée : on reprendra plus tard
        const k = ordre.shift(); t.vues = 1 - ordre.length / VUES; avancer(); if (t.images[k]) continue;
        try { t.images[k] = await image(url(v, String(k).padStart(2, '0'))); if (version === v && !abord) demander(); } catch (e) { console.warn(e.message); }
      }
    };
    Promise.all([suite(), suite(), suite(), suite(), suite()]).then(() => { if (!ordre.length) { t.vues = 2; avancer(); } });
  }
  function avancer() { const p = tours[version]?.vues ?? 0; charge.hidden = abord || p > 1; charge.firstElementChild.style.transform = `scaleX(${Math.min(1, p)})`; }
  function plusProche(l, n) { for (let d = 0; d <= VUES / 2; d++) for (const k of [boucle(n + d), boucle(n - d)]) if (l[k]) return l[k]; return null; }
  function peindreExt() {
    const W = dehors.width, H = dehors.height, l0 = tours[version]?.images ?? [], im = plusProche(l0, angle); if (!im || !W) return;
    const e = Math.min(Math.max(W / LARG, H / HAUT), W / (LARG * UTILE)) * zoom, l = LARG * e, h = HAUT * e;
    const x = (W - l) / 2, y = Math.min(0, Math.max(H - h, H / 2 - h * CENTRE)), y0 = h < H ? (H - h) / 2 : y;
    trait.clearRect(0, 0, W, H); trait.imageSmoothingQuality = 'high'; trait.globalAlpha = 1;
    // Entre deux vues, la suivante apparaît en fondu ; à l'arrêt, une seule image nette.
    const n = Math.floor(angle), t = fondu(angle - n), a = l0[boucle(n)], b = l0[boucle(n + 1)];
    if (calme || !a || !b || t === 0 || t === 1) trait.drawImage(im, x, y0, l, h);
    else { trait.drawImage(a, x, y0, l, h); trait.globalAlpha = t; trait.drawImage(b, x, y0, l, h); trait.globalAlpha = 1; }
  }
  let dernier = 0, anime = false;
  function animer(t) { // élan après un glissé, ou rotation vers l'angle d'un bouton
    const dt = Math.min(50, t - dernier || 16); dernier = t;
    if (signal.aborted || abord) { anime = false; return; }
    if (but !== null) { const r = but - angle; if (Math.abs(r) < 0.2) { /* en dessous, le fondu ne montre déjà plus que cette image */ angle = but; but = null; dire(); } else angle += r * (1 - Math.exp(-dt / inertie)); }
    peindreExt(); anime = but !== null; if (anime) requestAnimationFrame(animer);
  }
  function glisser(vers, duree) { // rejoint une image entière, pour ne jamais s'arrêter entre deux
    if (calme) { angle = vers; but = null; demander(); dire(); } else { but = vers; inertie = duree; bouger(); }
  }
  function dire() { const d = Math.round(boucle(angle) * 360 / VUES); dehors.setAttribute('aria-valuenow', d); dehors.setAttribute('aria-valuetext', (Object.keys(EXT).find((k) => EXT[k] === boucle(angle)) ?? `${d} degrés`)); }
  function bouger() { if (!anime) { anime = true; dernier = performance.now(); requestAnimationFrame(animer); } }
  function placerExt(nom) {
    const c = EXT[nom]; zoom = 1; elan = 0; glisser(Math.round(angle + ((c - angle) % VUES + VUES * 1.5) % VUES - VUES / 2), 160); demander();
  }
  function zoomExt(f) { zoom = Math.max(1, Math.min(2.2, zoom * f)); demander(); }

  // ---------- à bord : vraies photos, à parcourir et à agrandir
  const recues = {}, plume = dedans.getContext('2d'); let montre = null, avant = null, passage = 1, x0 = 0.5, y0 = 0.5, gros = 1, visee = null, suivant = 0;
  const chargerPhoto = (n) => (recues[n] ??= image(url('habitacle', n)).catch((e) => { delete recues[n]; throw e; }));
  const couvrir = (im) => Math.max(dedans.width / im.naturalWidth, dedans.height / im.naturalHeight); // la photo remplit toujours le cadre
  function borner(p, im) { // jamais de vide autour de la photo
    p.g = Math.max(1, Math.min(4, p.g)); const e = couvrir(im) * p.g, l = Math.min(0.5, dedans.width / (2 * im.naturalWidth * e)), h = Math.min(0.5, dedans.height / (2 * im.naturalHeight * e));
    p.x = Math.max(l, Math.min(1 - l, p.x)); p.y = Math.max(h, Math.min(1 - h, p.y)); return p;
  }
  function placer(p) { if (!montre) return; ({ x: x0, y: y0, g: gros } = borner(p, montre.im)); demander(); }
  function poser(im, p) { const e = couvrir(im) * p.g; plume.drawImage(im, dedans.width / 2 - p.x * im.naturalWidth * e, dedans.height / 2 - p.y * im.naturalHeight * e, im.naturalWidth * e, im.naturalHeight * e); }
  function peindreInt() {
    if (!montre || !dedans.width) return; plume.imageSmoothingQuality = 'high'; plume.globalAlpha = 1;
    if (avant && passage < 1) { poser(avant.im, avant.p); plume.globalAlpha = passage; }
    poser(montre.im, { x: x0, y: y0, g: gros }); plume.globalAlpha = 1;
  }
  function mouvoir(t) { // fondu entre deux photos, ou approche d'un détail sur la même photo
    const dt = Math.min(50, t - suivant || 16); suivant = t; if (signal.aborted || !abord) { visee = null; passage = 1; avant = null; return; }
    if (passage < 1) { passage = Math.min(1, passage + dt / 260); if (passage === 1) avant = null; }
    if (visee) { const k = 1 - Math.exp(-dt / 150), d = Math.abs(visee.x - x0) + Math.abs(visee.y - y0) + Math.abs(visee.g - gros); if (d < 0.002) { placer(visee); visee = null; } else placer({ x: x0 + (visee.x - x0) * k, y: y0 + (visee.y - y0) * k, g: gros + (visee.g - gros) * k }); }
    peindreInt(); if (visee || passage < 1) requestAnimationFrame(mouvoir);
  }
  function animerInt() { suivant = performance.now(); requestAnimationFrame(mouvoir); }
  function regarder(nom, vite) {
    vueInt = nom; const [, x, y, g] = BORD[version].vues[nom], p = borner({ x, y, g }, montre.im);
    if (vite || calme || !abord) { visee = null; placer(p); } else { visee = p; animerInt(); }
  }
  function zoomInt(f, px = dedans.width / 2, py = dedans.height / 2) { // f < 1 rapproche ; le point sous la souris reste en place
    if (!montre) return; visee = null; const g = Math.max(1, Math.min(4, gros / f)), c = couvrir(montre.im), dx = (px - dedans.width / 2) / montre.im.naturalWidth, dy = (py - dedans.height / 2) / montre.im.naturalHeight;
    placer({ x: x0 + dx / (c * gros) - dx / (c * g), y: y0 + dy / (c * gros) - dy / (c * g), g });
  }
  function crediter(n) {
    const p = PHOTOS[n], lien = (t, h) => { const a = document.createElement('a'); a.href = h; a.target = '_blank'; a.rel = 'noopener'; a.textContent = t; return a; };
    $('mention').replaceChildren('Photo : ', lien(p.auteur, COMMONS + p.fiche), ', ', lien(...p.licence), ', retouchée'); dedans.setAttribute('aria-label', p.texte + ' (photo). Flèches pour se déplacer, plus et moins pour zoomer, Échap pour sortir.');
  }
  let demande = 0;
  async function ouvrir(nom) { // charge puis montre une photo de l'habitacle ; vrai si elle est affichée
    const n = ++demande, v = version, fichier = BORD[v].vues[nom][0], t = setTimeout(() => { if (n === demande) etat.textContent = 'Chargement de l’habitacle…'; }, 150);
    let im; try { im = await chargerPhoto(fichier); } finally { clearTimeout(t); if (n === demande) etat.textContent = ''; }
    if (n !== demande || v !== version || signal.aborted) return false;
    const meme = montre?.im === im;
    if (abord && montre && !meme && !calme) { avant = { im: montre.im, p: { x: x0, y: y0, g: gros } }; passage = 0; animerInt(); }
    montre = { im, fichier }; crediter(fichier); regarder(nom, !meme); return true;
  }

  // ---------- boutons et états
  let boutonsVue = {};
  function choisie(n) { for (const k in boutonsVue) boutonsVue[k].setAttribute('aria-pressed', k === n); }
  function boutons() {
    boutonsVue = {}; $('vues').replaceChildren(...Object.keys(abord ? BORD[version].vues : EXT).map((n) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = n; boutonsVue[n] = b;
      b.onclick = async () => { if (!abord) { placerExt(n); choisie(n); return; } try { if (await ouvrir(n)) choisie(n); } catch (e) { console.warn(e.message); etat.textContent = 'Cette vue n’a pas pu être chargée. Réessayez.'; } };
      return b;
    }));
    $('aide').textContent = (abord ? 'Glissez pour parcourir la photo. ' : 'Glissez sur la voiture pour la faire tourner. ') + (souris ? (abord ? 'Molette' : 'Ctrl + molette') : 'Écartez deux doigts') + ' pour zoomer. ' + (abord ? BORD[version].note : 'Images de synthèse, pas des photographies.');
    if (!abord) $('mention').textContent = 'Image de synthèse';
    bord.textContent = abord ? 'Sortir' : 'À bord'; scene.classList.toggle('bord', abord); $('reserver').hidden = !abord; dehors.hidden = abord; dedans.hidden = !abord; avancer();
  }
  bord.onclick = async () => {
    if (abord) { demande++; etat.textContent = ''; abord = false; boutons(); taille(); choisie(null); if (!tours[version]?.images.length) await afficher(); placerExt('Trois quarts'); choisie('Trois quarts'); return; }
    bord.disabled = true; const v = version;
    try { if (!await ouvrir(Object.keys(BORD[v].vues)[0])) return; }
    catch (e) { console.warn(e.message); if (v === version) secours(v, true); return; }
    finally { if (v === version) bord.disabled = false; }
    abord = true; boutons(); taille(); regarder(vueInt, true); choisie(vueInt);
    for (const [n] of Object.values(BORD[v].vues)) chargerPhoto(n).catch(() => {}); // les autres vues s'ouvriront aussitôt
  };
  async function afficher() { // la voiture choisie, dehors
    const v = version, t = setTimeout(() => { if (v === version && !abord) { etat.textContent = 'Chargement de la voiture…'; scene.classList.add('attente'); } }, 150);
    avancer();
    try { await chargerTour(v); if (v === version) { if (!abord) etat.textContent = ''; bord.disabled = false; demander(); } }
    catch (e) { console.warn(e.message); if (v === version) secours(v, abord); }
    finally { clearTimeout(t); if (v === version) scene.classList.remove('attente'); }
  }
  const annoncer = () => hote.dispatchEvent(new CustomEvent('version', { bubbles: true, composed: true, detail: { version, nom: INFOS[version].nom } }));
  hote.choisirVersion = async (v) => {
    if (v === version) return; version = v; demande++; annoncer(); bord.disabled = false;
    if (!abord) { afficher(); return; }
    const nom = BORD[v].vues[vueInt] ? vueInt : Object.keys(BORD[v].vues)[0];
    try { if (await ouvrir(nom)) { boutons(); choisie(nom); afficher(); } } catch (e) { console.warn(e.message); if (v === version) secours(v, true); }
  };
  $('reserver').onclick = () => hote.dispatchEvent(new CustomEvent('reserver', { bubbles: true, composed: true, detail: { version, nom: INFOS[version].nom } }));

  // ---------- gestes, molette, clavier
  const milieu = (c, x, y) => { const b = c.getBoundingClientRect(); return [(x - b.left) * c.width / b.width, (y - b.top) * c.height / b.height]; };
  const doigts = new Map(); let ecart = 0, quand = 0, parti = false, depart = 0;
  const relacher = (e) => {
    if (!doigts.delete(e.pointerId)) return;
    ecart = 0; clearTimeout(pause); if (abord || doigts.size) { parti = doigts.size > 0; elan = 0; return; }
    if (e.timeStamp - quand > 60 || e.type === 'pointercancel') elan = 0;
    if (but === null) glisser(Math.round(angle + (calme ? 0 : elan * 260)), elan ? 260 : 90);
  };
  // Deux doigts sur la voiture : c'est un zoom, pas un défilement de la page.
  dehors.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
  for (const c of [dehors, dedans]) {
    c.addEventListener('pointerdown', (e) => { if (e.button) return; c.setPointerCapture(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]); ecart = 0; elan = 0; but = null; parti = e.pointerType !== 'touch' || abord; depart = e.clientX; quand = e.timeStamp; });
    c.addEventListener('pointermove', (e) => {
      const p = doigts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; doigts.set(e.pointerId, [e.clientX, e.clientY]);
      if (doigts.size === 2) { const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) { if (abord) zoomInt(ecart / d, ...milieu(c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)); else zoomExt(d / ecart); } ecart = d; return; }
      if (!parti) { if (Math.abs(e.clientX - depart) < 5) return; parti = true; return; } // un doigt qui fait défiler la page ne tourne pas la voiture
      if (dx || dy) choisie(null);
      if (abord) { const e = couvrir(montre.im) * gros * c.clientWidth / c.width; visee = null; placer({ x: x0 - dx / (montre.im.naturalWidth * e), y: y0 - dy / (montre.im.naturalHeight * e), g: gros }); return; }
      const pas = -dx * VUES * 0.8 / Math.max(420, c.clientWidth); but = null; angle += pas;
      elan = Math.max(-0.05, Math.min(0.05, 0.6 * pas / Math.max(8, e.timeStamp - quand) + 0.4 * elan)); quand = e.timeStamp; demander();
      clearTimeout(pause); pause = setTimeout(() => { if (doigts.size === 1 && !abord) { elan = 0; glisser(Math.round(angle), 90); } }, 90);
    });
    c.addEventListener('pointerup', relacher); c.addEventListener('pointercancel', relacher);
    c.addEventListener('keydown', (e) => {
      const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], z = { '+': 0.9, '=': 0.9, '-': 1.1 }[e.key];
      if (e.key === 'Escape' && abord) { bord.click(); bord.focus(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || !f && !z || (!abord && f?.[1])) return;
      e.preventDefault(); if (f) choisie(null);
      if (abord) { if (f) { visee = null; placer({ x: x0 + f[0] * 0.05 / gros, y: y0 - f[1] * 0.05 / gros, g: gros }); } else zoomInt(z); } else if (f) { elan = 0; glisser(Math.round(but ?? angle) + f[0], 70); } else zoomExt(1 / z);
    });
  }
  // Dehors, la molette seule fait défiler la page.
  scene.addEventListener('wheel', (e) => { if (abord) { e.preventDefault(); choisie(null); zoomInt(e.deltaY > 0 ? 1.08 : 0.925, ...milieu(dedans, e.clientX, e.clientY)); } else if (e.ctrlKey) { e.preventDefault(); zoomExt(e.deltaY > 0 ? 0.925 : 1.08); } }, { passive: false });

  function taille() {
    const r = Math.min(devicePixelRatio, scene.clientWidth < 560 ? 3 : 2), W = Math.round(scene.clientWidth * r), H = Math.round(scene.clientHeight * r), c = abord ? dedans : dehors; if (!W || !H || (c.width === W && c.height === H)) return;
    c.width = W; c.height = H;
    if (abord) { const n = Object.keys(boutonsVue).find((k) => boutonsVue[k].getAttribute('aria-pressed') === 'true'); if (n) regarder(n, true); else placer({ x: x0, y: y0, g: gros }); prevu && cancelAnimationFrame(prevu); prevu = 0; peindreInt(); }
    else peindreExt();
  }
  const suivi = new ResizeObserver(taille); suivi.observe(scene); signal.addEventListener('abort', () => { suivi.disconnect(); });
  boutons(); choisie('Trois quarts'); dire(); taille(); annoncer(); afficher().then(() => { if (versBord && !abord && !signal.aborted) bord.onclick(); });
}
