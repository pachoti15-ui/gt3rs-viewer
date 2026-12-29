/* Vue en images calculées d'avance (Blender Cycles) : tour complet dehors, panoramas à bord.
   images/<version>/00.webp à 47.webp : un tour, de face puis vers le côté gauche de la voiture.
   conducteur, passager, sieges : panoramas équirectangulaires. conducteur-detail : l'avant, deux fois plus fin. */
const VUES = 48, LARG = 1280, HAUT = 960, CENTRE = 0.52, UTILE = 0.8; // UTILE : part de la largeur toujours visible (la voiture de profil en occupe 0,72)
const RAD = Math.PI / 180;
const EXT = { 'Trois quarts': 5, Face: 0, Profil: 12, Arrière: 24 };
// cadre d'un panorama : [gauche, droite, bas, haut] en part du 360 x 180 degrés
const ENTIER = [0, 1, 0, 1], AVANT = [1 / 3, 2 / 3, 0.30, 0.62], ARRIERE = [0.18, 0.82, 0.12, 0.74];
const INT = { // regard en degrés : lacet (droite positif), tangage, ouverture verticale
  Conducteur: { image: 'conducteur', detail: 'conducteur-detail', regard: [8, -13, 60] },
  Passager: { image: 'passager', regard: [-38, -16, 62] },
  Sièges: { image: 'sieges', cadre: ARRIERE, regard: [0, -20, 62], bornes: [78, -66, 26] }, // vers l'arrière seulement
  Compteurs: { image: 'conducteur', detail: 'conducteur-detail', regard: [3, -15, 27] },
};

const SOMMET = 'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `precision highp float;varying vec2 q;uniform vec2 champ,regard;uniform vec4 cadre,cadre2;uniform sampler2D fond,fin;uniform float avecFin;
void main(){
  vec3 d=vec3(q.x*champ.x,q.y*champ.y,1.);
  float s=sin(regard.y),c=cos(regard.y);
  d=vec3(d.x,d.y*c+d.z*s,d.z*c-d.y*s);
  float lon=mod(atan(d.x,d.z)+regard.x+3.14159265,6.2831853)/6.2831853,lat=atan(d.y,length(d.xz))/3.14159265+.5;
  vec2 u=vec2((lon-cadre.x)/(cadre.y-cadre.x),(lat-cadre.z)/(cadre.w-cadre.z));
  vec3 t=texture2D(fond,clamp(u,0.,1.)).rgb;
  if(avecFin>.5){vec2 v=vec2((lon-cadre2.x)/(cadre2.y-cadre2.x),(lat-cadre2.z)/(cadre2.w-cadre2.z));vec2 m=smoothstep(0.,.04,v)*smoothstep(0.,.04,1.-v);if(m.x*m.y>0.)t=mix(t,texture2D(fin,v).rgb,m.x*m.y);}
  gl_FragColor=vec4(t,1.);
}`;

const image = (url) => new Promise((ok, non) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => non(new Error('image absente : ' + url)); i.src = url; });

const fondu = (t) => { const x = Math.max(0, Math.min(1, (t - 0.25) / 0.5)); return x * x * (3 - 2 * x); };
const souris = matchMedia('(hover: hover) and (pointer: fine)').matches;

let introFaite = false; // le petit tour d'accueil n'a lieu qu'une fois par visite de la page

export function lancer(hote, racine, INFOS, signal, base, secours, versBord) {
  const $ = (id) => racine.getElementById(id);
  const scene = $('scene'), dehors = $('vue'), dedans = $('bordvue'), etat = $('etat'), charge = $('charge'), bord = $('bord'), trait = dehors.getContext('2d');
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let version = hote.getAttribute('version'), abord = false, vueInt = 'Conducteur', prevu = 0;
  // Le ?v=… de la balise <script> suit jusqu'aux images : le changer dans la page suffit pour faire recharger code et images.
  const url = (v, n) => new URL(`images/${v}/${n}.webp${new URL(base).search}`, base).href;
  const demander = () => { if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; if (!signal.aborted) (abord ? peindreInt : peindreExt)(); }); };

  // ---------- passages : la dernière image affichée s'efface par-dessus la nouvelle. L'état change tout de suite, seul l'œil attend.
  const voile = $('voile'); let passage = null;
  function effacer(source, echelle) {
    if (calme || !source.width || !source.height || !voile.animate) return;
    if (source === dedans) peindreInt(); // WebGL ne garde pas son image : on la redessine juste avant de la copier
    voile.width = source.width; voile.height = source.height; voile.getContext('2d').drawImage(source, 0, 0); voile.hidden = false;
    passage?.cancel(); passage = voile.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `scale(${echelle})` }], { duration: 560, easing: 'cubic-bezier(.4,0,.2,1)' });
    passage.onfinish = () => { voile.hidden = true; voile.width = voile.height = 1; };
  }

  // ---------- dehors : une image tous les 7,5 degrés, chargées de proche en proche
  const tours = {}; // version -> images déjà reçues
  // Accueil : la voiture part presque de face et vient se poser de trois quarts, une fois ses images reçues et le lecteur à l'écran.
  const POSE = EXT['Trois quarts'];
  let intro = introFaite || calme || versBord || navigator.connection?.saveData || !window.IntersectionObserver ? null : { prete: false, vue: false, part: 0 };
  let angle = intro ? POSE - 4 : POSE, zoom = 1, elan = 0, but = null, inertie = 160, pause = 0; // but : image vers laquelle la vue glisse
  const boucle = (i) => ((Math.round(i) % VUES) + VUES) % VUES;
  async function chargerTour(v) {
    const t = tours[v] ??= { images: [], lancee: false, vues: 0 }; const n = boucle(angle);
    if (!t.images[n] && t.images.some(Boolean)) demander(); // un angle voisin en attendant
    t.images[n] ??= await image(url(v, String(n).padStart(2, '0')));
    if (t.lancee) return; t.lancee = true;
    const pas = navigator.connection?.saveData ? [8, 4, 2] : [8, 4, 2, 1], ordre = [];
    for (const p of pas) for (let i = 0; i < VUES; i += p) { const k = boucle(n + i); if (!ordre.length && intro) for (let j = n; j <= POSE; j++) ordre.push(j); if (!ordre.includes(k)) ordre.push(k); }
    const suite = async () => {
      while (ordre.length && !signal.aborted) {
        if (version !== v) { t.lancee = false; return; } // une autre voiture est affichée : on reprendra plus tard
        const k = ordre.shift(); t.vues = 1 - ordre.length / VUES; avancer(); if (t.images[k]) continue;
        try { t.images[k] = await image(url(v, String(k).padStart(2, '0'))); if (version === v && !abord) demander(); preparerIntro(); } catch (e) { console.warn(e.message); }
      }
    };
    Promise.all([suite(), suite(), suite(), suite(), suite()]).then(() => { if (!ordre.length) { t.vues = 2; avancer(); voisines(); } });
  }
  async function voisines() { // une image d'avance pour les autres voitures : elles s'affichent dès qu'on les choisit
    if (navigator.connection?.saveData) return;
    for (const v in INFOS) {
      if (!INFOS[v].images || signal.aborted) continue;
      const t = tours[v] ??= { images: [], lancee: false, vues: 0 }, n = boucle(but ?? angle);
      if (!t.images.some(Boolean)) try { t.images[n] = await image(url(v, String(n).padStart(2, '0'))); } catch (e) { console.warn(e.message); }
    }
  }
  function avancer() { const p = tours[version]?.vues ?? 0; charge.hidden = abord || p > 1; charge.firstElementChild.style.transform = `scaleX(${Math.min(1, p)})`; }
  function plusProche(l, n) { for (let d = 0; d <= VUES / 2; d++) for (const k of [boucle(n + d), boucle(n - d)]) if (l[k]) return l[k]; return null; }
  let peinte = null; // la voiture qui est sur la toile
  // ---------- entrer en deux temps : toucher la voiture la met de profil et l'approche, « Entrer » fait monter à bord
  const PROFIL = EXT['Profil'], entree = $('entree'); let devant = false, zoomBut = null;
  function approcher() {
    if (abord || devant || !tours[version]?.images.length) return;
    devant = true; entree.hidden = false; $('reserver').hidden = true; finirIntro(); elan = 0; choisie('Profil');
    glisser(Math.round(angle + ((PROFIL - angle) % VUES + VUES * 1.5) % VUES - VUES / 2), 230); viserZoom(1.55); dire();
    etat.textContent = '';
  }
  function reculer(garderZoom) { if (!devant) return; devant = false; entree.hidden = true; $('reserver').hidden = false; if (!garderZoom) viserZoom(1); }
  function viserZoom(z) { if (calme) { zoom = z; zoomBut = null; demander(); } else { zoomBut = z; bouger(); } }
  $('entrer').onclick = () => bord.onclick();
  $('retour').onclick = () => { reculer(); dehors.focus({ preventScroll: true }); };
  entree.addEventListener('keydown', (e) => { if (e.key === 'Escape') { reculer(); dehors.focus({ preventScroll: true }); } });
  function peindreExt() {
    const W = dehors.width, H = dehors.height, l0 = tours[version]?.images ?? [], im = plusProche(l0, angle); if (!im || !W) return;
    if (peinte && peinte !== version && !scene.classList.contains('attente')) effacer(dehors, 1); // une voiture se fond dans l'autre, sous le même angle
    peinte = version;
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
    if (intro?.de !== undefined) {
      intro.part = Math.min(1, intro.part + dt / 2100); const k = intro.part ** 0.7; angle = intro.de + (POSE - intro.de) * k * k * (3 - 2 * k);
      if (intro.part === 1) { angle = POSE; intro = null; dire(); }
    } else if (but !== null) { const r = but - angle; if (Math.abs(r) < 0.2) { /* en dessous, le fondu ne montre déjà plus que cette image */ angle = but; but = null; dire(); } else angle += r * (1 - Math.exp(-dt / inertie)); }
    if (zoomBut !== null) { const r = zoomBut - zoom; if (Math.abs(r) < 0.004) { zoom = zoomBut; zoomBut = null; } else zoom += r * (1 - Math.exp(-dt / 230)); }
    peindreExt(); anime = but !== null || zoomBut !== null || intro?.de !== undefined; if (anime) requestAnimationFrame(animer);
  }
  function preparerIntro() {
    if (!intro || intro.prete || !intro.vue) return;
    for (let i = angle; i <= POSE; i++) if (!tours[version]?.images[i]) return;
    intro.prete = introFaite = true; setTimeout(() => { if (intro && !abord) { intro.de = angle; bouger(); } }, 500);
  }
  function finirIntro(vers) { if (!intro) return; const lancee = intro.de !== undefined; intro = null; introFaite = true; if (lancee || vers !== undefined) glisser(vers ?? Math.round(angle), 160); if (vers === undefined && Math.round(angle) !== POSE) choisie(null); }
  if (intro) {
    const oeil = new IntersectionObserver((l) => { if (intro) intro.vue = l[l.length - 1].isIntersecting; preparerIntro(); if (!intro || intro.prete) oeil.disconnect(); }, { threshold: 0.6 });
    oeil.observe(scene); signal.addEventListener('abort', () => oeil.disconnect());
    for (const g of ['pointerdown', 'keydown']) racine.addEventListener(g, () => finirIntro(), { capture: true, signal }); // le moindre geste l'arrête
  }
  function glisser(vers, duree) { // rejoint une image entière, pour ne jamais s'arrêter entre deux
    if (calme) { angle = vers; but = null; demander(); dire(); } else { but = vers; inertie = duree; bouger(); }
  }
  function dire() { const d = Math.round(boucle(angle) * 360 / VUES); dehors.setAttribute('aria-valuenow', d); dehors.setAttribute('aria-valuetext', (Object.keys(EXT).find((k) => EXT[k] === boucle(angle)) ?? `${d} degrés`)); }
  function bouger() { if (!anime) { anime = true; dernier = performance.now(); requestAnimationFrame(animer); } }
  function placerExt(nom) {
    const c = EXT[nom]; intro = null; reculer(true); zoomBut = null; zoom = 1; elan = 0; glisser(Math.round(angle + ((c - angle) % VUES + VUES * 1.5) % VUES - VUES / 2), 160); demander();
  }
  function zoomExt(f) { zoomBut = null; zoom = Math.max(1, Math.min(2.2, zoom * f)); demander(); }

  // ---------- à bord : panorama projeté par un petit programme WebGL
  const panos = {}; let gl = null, prog = null, textures = {}, montre = null, lacet = 0, tangage = 0, champ = 60;
  function preparer() {
    if (gl) return true;
    gl = dedans.getContext('webgl', { antialias: false, alpha: false }); if (!gl) return false;
    const s = (t, x) => { const o = gl.createShader(t); gl.shaderSource(o, x); gl.compileShader(o); gl.attachShader(prog, o); };
    prog = gl.createProgram(); s(gl.VERTEX_SHADER, SOMMET); s(gl.FRAGMENT_SHADER, FRAGMENT); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); gl = null; return false; }
    gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); textures = {}; return true;
  }
  dedans.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; });
  dedans.addEventListener('webglcontextrestored', () => { if (preparer()) demander(); });
  function texture(cle, im) {
    if (textures[cle]) return textures[cle];
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE); let src = im;
    if (im.naturalWidth > max) { src = document.createElement('canvas'); src.width = max; src.height = Math.round(im.naturalHeight * max / im.naturalWidth); src.getContext('2d').drawImage(im, 0, 0, src.width, src.height); }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return (textures[cle] = t);
  }
  function liberer(garder) { if (gl) for (const k in textures) if (!k.startsWith(garder + '/')) { gl.deleteTexture(textures[k]); delete textures[k]; } }
  const chargerPano = (v, n) => (panos[v + '/' + n] ??= image(url(v, n)).catch((e) => { delete panos[v + '/' + n]; throw e; }));
  const demiChamps = () => { const v = Math.tan(champ * RAD / 2); return [v * dedans.width / dedans.height, v]; };
  // Fait glisser le regard ; le moindre geste du visiteur l'arrête.
  let vol = 0;
  function poser() { cancelAnimationFrame(vol); vol = 0; }
  function planer(l, t, f, duree = 600) {
    poser(); l = lacet + ((l - lacet) % 360 + 540) % 360 - 180; // par le chemin le plus court
    if (calme) { lacet = l; tangage = t; champ = f; viser(); return; }
    const de = [lacet, tangage, champ], debut = performance.now();
    const pas = (h) => {
      const k = Math.max(0, Math.min(1, (h - debut) / duree)), e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
      vol = k < 1 && abord && !signal.aborted ? requestAnimationFrame(pas) : 0;
      [lacet, tangage, champ] = [l, t, f].map((x, i) => de[i] + (x - de[i]) * e); viser();
    };
    vol = requestAnimationFrame(pas);
  }
  function viser() {
    const i = INT[vueInt], [h, v] = demiChamps().map((x) => Math.atan(x) / RAD);
    if (i.bornes) { const [cote, bas, haut] = i.bornes, l = Math.max(0, cote - h); lacet = Math.max(-l, Math.min(l, lacet)); tangage = Math.max(bas + v, Math.min(haut - v, tangage)); }
    else tangage = Math.max(-70, Math.min(60, tangage));
    demander();
  }
  const large = () => Math.min(88, 2 * Math.atan(Math.tan((INT[vueInt].bornes ? 74 : 60) * RAD) * dedans.height / dedans.width) / RAD); // au plus 120 degrés de large
  function regarder(nom, passe) { // passe : « glisse » dans le même panorama, « avance » en arrivant dans un autre
    const [l0, t0, f0] = [lacet, tangage, champ];
    poser(); vueInt = nom; const [l, t, f] = INT[nom].regard, a = dedans.width / dedans.height || 1;
    lacet = l; tangage = t; champ = Math.min(88, 2 * Math.atan(Math.min(Math.tan(f * RAD / 2) * Math.max(1, 1.15 / a), Math.tan(50 * RAD) / a)) / RAD); viser();
    if (calme || !passe) return;
    const [l1, t1, f1] = [lacet, tangage, champ];
    if (passe === 'glisse') [lacet, tangage, champ] = [l0, t0, f0]; else champ = Math.max(f1, Math.min(large(), f1 * 1.16));
    planer(l1, t1, f1, 700);
  }
  function zoomInt(f) { poser(); champ = Math.max(18, Math.min(large(), champ * f)); viser(); }
  function peindreInt() {
    if (!montre || !dedans.width || !preparer()) return;
    const u = (n) => gl.getUniformLocation(prog, n), { v, i, fond, fin } = montre;
    const a = texture(v + '/' + i.image, fond), b = fin ? texture(v + '/' + i.detail, fin) : a;
    gl.viewport(0, 0, dedans.width, dedans.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.uniform1i(u('fond'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.uniform1i(u('fin'), 1); gl.uniform1f(u('avecFin'), fin ? 1 : 0); gl.activeTexture(gl.TEXTURE0);
    gl.uniform4fv(u('cadre'), i.cadre ?? ENTIER); gl.uniform4fv(u('cadre2'), AVANT);
    gl.uniform2fv(u('champ'), demiChamps()); gl.uniform2f(u('regard'), lacet * RAD, tangage * RAD); gl.drawArrays(gl.TRIANGLES, 0, 3); placerReperes();
  }

  // ---------- repères : des boutons accrochés au panorama, avec une courte légende (textes et positions dans reperes.js)
  const points = $('points'), legende = $('legende'), bascule = $('reperes');
  let REPERES = null, liste = [], cleListe = '', ouvert = null, avecReperes = true, zones = null; // zones : ce que les repères ne doivent pas recouvrir
  import(new URL(`reperes.js${new URL(base).search}`, base).href).then((m) => { REPERES = m.REPERES; if (montre) garnir(); if (abord) { boutons(); choisie(vueInt); demander(); } }, (e) => console.warn(e.message));
  function garnir() { // les repères du panorama affiché
    const cle = montre.v + '/' + montre.i.image; if (!REPERES || cle === cleListe) return;
    cleListe = cle; fermerRepere();
    liste = (REPERES[montre.v]?.[montre.i.image] ?? []).map(([nom, texte, l, t]) => {
      const b = document.createElement('button'), r = { nom, texte, l, t, b, clavier: false }; b.type = 'button'; b.className = 'loin'; b.setAttribute('aria-label', 'Repère : ' + nom); b.setAttribute('aria-expanded', 'false');
      b.onclick = () => { if (ouvert === r) fermerRepere(); else ouvrirRepere(r); };
      b.onfocus = () => { if (b.matches(':focus-visible') && ouvert !== r) { ouvrirRepere(r); r.clavier = true; } };
      b.onblur = () => { if (r.clavier && ouvert === r) fermerRepere(); };
      return r;
    });
    points.replaceChildren(...liste.map((r) => r.b));
  }
  function fermerRepere() { if (!ouvert) return; ouvert.b.setAttribute('aria-expanded', 'false'); ouvert.clavier = false; ouvert = null; legende.replaceChildren(); demander(); }
  function ouvrirRepere(r) {
    fermerRepere(); ouvert = r; r.b.setAttribute('aria-expanded', 'true');
    const titre = document.createElement('b'); titre.textContent = r.nom; legende.replaceChildren(titre, r.texte);
    if (r.b.classList.contains('loin')) { choisie(null); planer(r.l, r.t, champ); } else demander(); // hors de vue : on tourne la tête vers lui
  }
  function placerReperes() {
    if (!abord || !avecReperes || !liste.length) return;
    const L = scene.clientWidth, H = scene.clientHeight, [h, v] = demiChamps(), s = Math.sin(tangage * RAD), c = Math.cos(tangage * RAD), pris = [];
    zones ??= ['reserver', 'outils', 'mention'].map($).map((z) => [z.offsetLeft, z.offsetTop, z.offsetLeft + z.offsetWidth, z.offsetTop + z.offsetHeight]);
    for (const r of ouvert ? [ouvert, ...liste.filter((x) => x !== ouvert)] : liste) {
      const l = (r.l - lacet) * RAD, t = r.t * RAD, y = Math.sin(t), z = Math.cos(t) * Math.cos(l), fond = z * c + y * s, d = Math.max(fond, 0.05);
      const x = L / 2 * (1 + Math.cos(t) * Math.sin(l) / d / h), Y = H / 2 * (1 - (y * c - z * s) / d / v);
      r.vu = fond > 0.05 && x > 12 && x < L - 12 && Y > 12 && Y < H - 12 && !zones.some(([a, b, e, f]) => x > a - 14 && x < e + 14 && Y > b - 14 && Y < f + 14) && !pris.some(([a, b]) => Math.hypot(a - x, b - Y) < 36);
      if (r.vu) pris.push([x, Y]);
      r.x = Math.max(22, Math.min(L - 22, x)); r.y = Math.max(22, Math.min(H - 22, Y)); // toujours dans le cadre, sinon le navigateur le ferait défiler au clavier
    }
    if (ouvert && !ouvert.vu && !vol) fermerRepere();
    if (ouvert) {
      const { x, y } = ouvert, l = legende.offsetWidth, m = legende.offsetHeight, milieu = Math.max(8, Math.min(L - l - 8, x - l / 2)), haut = y - 20 - m, bas = y + 20;
      const libre = (X, b) => b >= 8 && b + m <= H - 8 && x > X && x < X + l && !zones.some((z) => X < z[2] + 6 && X + l > z[0] - 6 && b < z[3] + 6 && b + m > z[1] - 6);
      const places = [milieu, 8, L - l - 8].flatMap((X) => [[X, haut], [X, bas]]); // au-dessus ou au-dessous du repère, sans couvrir les boutons si possible
      const [X, b] = places.find((p) => libre(...p)) ?? [milieu, haut >= 8 ? haut : Math.min(bas, H - m - 8)];
      legende.style.transform = `translate(${Math.round(X)}px,${Math.round(b)}px)`;
      for (const r of liste) r.sous = r !== ouvert && r.x > X - 12 && r.x < X + l + 12 && r.y > b - 12 && r.y < b + m + 12; // sous la légende : effacé le temps de la lire
    }
    for (const r of liste) { r.b.classList.toggle('loin', !r.vu); r.b.classList.toggle('sous', !!ouvert && !!r.sous); r.b.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px)`; }
  }
  bascule.onclick = () => { avecReperes = !avecReperes; bascule.setAttribute('aria-pressed', avecReperes); points.hidden = !avecReperes; fermerRepere(); demander(); };
  legende.onclick = fermerRepere;
  // Un glissé commencé sur un repère fait tourner le regard, comme partout ailleurs.
  let appui = null;
  points.addEventListener('pointerdown', (e) => { if (!e.button) { poser(); appui = [e.pointerId, e.clientX, e.clientY]; } });
  points.addEventListener('pointermove', (e) => {
    if (appui?.[0] !== e.pointerId || !e.buttons || Math.hypot(e.clientX - appui[1], e.clientY - appui[2]) < 6) return;
    appui = null; dedans.setPointerCapture(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]); ecart = 0; parti = true;
  });

  // ---------- regarder en bougeant le téléphone. Le bouton n'apparaît que si le capteur répond ; sur iPhone il faut d'abord demander l'accord.
  const Capteur = window.DeviceOrientationEvent, mouvement = $('mouvement'), accordRequis = typeof Capteur?.requestPermission === 'function';
  let suit = false, avant = null, reste = [0, 0], course = 0, minuterie = 0, sonde = false;
  function direction(e) { // vers où pointe le dos du téléphone, en degrés : cap (droite positif) et hauteur. Ne dépend pas du sens de l'écran.
    const [a, b, g] = [e.alpha ?? 0, e.beta, e.gamma].map((x) => x * RAD);
    const x = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g), y = Math.cos(a) * Math.sin(b) * Math.cos(g) - Math.sin(a) * Math.sin(g), z = -Math.cos(b) * Math.cos(g);
    return [Math.atan2(x, y) / RAD, Math.asin(Math.max(-1, Math.min(1, z))) / RAD];
  }
  function orienter(e) {
    if (e.beta === null || e.gamma === null) return;
    if (!suit) { if (sonde) { sonde = false; removeEventListener('deviceorientation', orienter); mouvement.hidden = false; zones = null; demander(); } return; }
    clearTimeout(minuterie); const d = direction(e), p = avant; avant = d; if (!p || vol || doigts.size) return;
    // On suit les écarts, pas la boussole : le regard part de là où il est, et un glissé reste possible.
    const cap = Math.abs(d[1]) > 80 ? 0 : (d[0] - p[0] + 540) % 360 - 180; reste[0] += cap; reste[1] += d[1] - p[1];
    if (Math.hypot(...reste) < 0.08) return; // tremblement du capteur
    course += Math.hypot(...reste) * 0.35; if (course > 3) choisie(null); // la place choisie n'est plus celle qu'on regarde
    lacet += reste[0] * 0.35; tangage += reste[1] * 0.35; reste = reste.map((x) => x * 0.65); viser();
  }
  function arreterMouvement() { clearTimeout(minuterie); if (suit) { suit = false; removeEventListener('deviceorientation', orienter); } mouvement.setAttribute('aria-pressed', 'false'); }
  function sansMouvement() { // refusé, ou bloqué par le site qui contient le lecteur
    const foyer = racine.activeElement === mouvement; arreterMouvement(); mouvement.hidden = true; zones = null; if (foyer) dedans.focus(); demander();
    const mot = 'Le mouvement du téléphone n’est pas disponible ici. Glissez pour regarder.'; etat.textContent = mot; setTimeout(() => { if (etat.textContent === mot) etat.textContent = ''; }, 3500);
  }
  mouvement.onclick = async () => {
    if (suit) { arreterMouvement(); return; }
    if (accordRequis) { let accord = ''; try { accord = await Capteur.requestPermission(); } catch (e) { /* bloqué */ } if (!abord || signal.aborted) return; if (accord !== 'granted') { sansMouvement(); return; } }
    suit = true; avant = null; reste = [0, 0]; course = 0; mouvement.setAttribute('aria-pressed', 'true'); addEventListener('deviceorientation', orienter, { signal });
    clearTimeout(minuterie); minuterie = setTimeout(() => { if (suit && !avant) sansMouvement(); }, 1500);
  };
  let sonder = () => { // au premier « À bord » : le capteur répond-il ?
    sonder = () => {}; if (!Capteur || !isSecureContext || !matchMedia('(pointer: coarse)').matches || document.featurePolicy?.allowsFeature('gyroscope') === false) return;
    if (accordRequis && !navigator.userAgentData) { mouvement.hidden = false; /* Safari se tait avant l'accord ; Chrome connaît aussi cette demande, mais on peut l'écouter d'abord */ zones = null; } else { sonde = true; addEventListener('deviceorientation', orienter, { signal }); }
  };

  let demande = 0;
  async function ouvrir(nom, garderRegard) { // charge puis montre une place de l'habitacle ; vrai si elle est affichée
    const n = ++demande, v = version, i = INT[nom], cle = v + '/' + i.image;
    if (!textures[cle]) etat.textContent = 'Chargement de l’habitacle…';
    const fond = await chargerPano(v, i.image);
    if (n !== demande || v !== version || signal.aborted) return false;
    etat.textContent = ''; const change = montre?.v !== v || montre.i.image !== i.image;
    if (abord && montre && change) effacer(dedans, montre.v === v ? 1.1 : 1); // autre place : un pas en avant ; autre voiture : simple fondu
    liberer(v); montre = { v, i, fond, fin: null }; garnir();
    if (!garderRegard) regarder(nom, abord && (change ? 'avance' : 'glisse')); else demander();
    if (i.detail) chargerPano(v, i.detail).then((d) => { if (montre?.v === v && montre.i.image === i.image) { montre.fin = d; demander(); } }, () => {});
    return true;
  }

  // ---------- boutons et états
  let boutonsVue = {};
  function choisie(n) { for (const k in boutonsVue) boutonsVue[k].setAttribute('aria-pressed', k === n); }
  function boutons() {
    boutonsVue = {}; $('vues').replaceChildren(...Object.keys(abord ? INT : EXT).map((n) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = n; boutonsVue[n] = b;
      b.onclick = async () => { if (!abord) { placerExt(n); choisie(n); return; } try { if (await ouvrir(n)) choisie(n); } catch (e) { console.warn(e.message); etat.textContent = 'Cette vue n’a pas pu être chargée. Réessayez.'; } };
      return b;
    }));
    $('aide').textContent = (abord ? (REPERES ? 'Glissez pour regarder, touchez un point pour en savoir plus. ' : 'Glissez pour regarder autour de vous. ') : 'Glissez sur la voiture pour la faire tourner, touchez-la pour monter à bord. ') + (souris ? (abord ? 'Molette' : 'Ctrl + molette') : 'Écartez deux doigts') + ' pour zoomer.' + ' Voiture en images de synthèse, décor photographié.';
    bord.textContent = abord ? 'Sortir' : 'À bord'; scene.classList.toggle('bord', abord); $('reserver').hidden = !abord && devant; dehors.hidden = abord; dedans.hidden = !abord; $('outils').hidden = !abord; points.hidden = !abord || !avecReperes; if (abord) sonder(); else { fermerRepere(); arreterMouvement(); } zones = null; avancer();
  }
  bord.onclick = async () => {
    if (abord) { demande++; etat.textContent = ''; effacer(dedans, 1); peinte = null; abord = false; boutons(); taille(); if (!calme) dehors.animate?.([{ transform: 'scale(1.14)' }, { transform: 'none' }], { duration: 760, easing: 'cubic-bezier(.2,.7,.2,1)' }); choisie(null); if (!tours[version]?.images.length) await afficher(); placerExt('Trois quarts'); choisie('Trois quarts'); return; }
    if (!preparer()) { etat.textContent = 'L’habitacle ne peut pas s’afficher sur ce navigateur.'; return; }
    bord.disabled = true; const v = version;
    try { if (!await ouvrir('Conducteur', true)) return; }
    catch (e) { console.warn(e.message); if (v === version) secours(v, true); return; }
    finally { if (v === version) bord.disabled = false; }
    effacer(dehors, 1.3); reculer(true); zoomBut = null; zoom = 1; abord = true; boutons(); taille(); regarder('Conducteur', 'avance'); choisie('Conducteur');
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
    if (v === version) return; version = v; demande++; reculer(); finirIntro(POSE); annoncer(); bord.disabled = false;
    if (!abord) { afficher(); return; }
    const garde = Object.keys(boutonsVue).find((k) => boutonsVue[k].getAttribute('aria-pressed') === 'true');
    try { if (await ouvrir(vueInt, !garde)) afficher(); } catch (e) { console.warn(e.message); if (v === version) secours(v, true); }
  };
  $('reserver').onclick = () => hote.dispatchEvent(new CustomEvent('reserver', { bubbles: true, composed: true, detail: { version, nom: INFOS[version].nom } }));

  // ---------- gestes, molette, clavier
  const doigts = new Map(); let ecart = 0, quand = 0, parti = false, depart = 0, touche = [0, 0], multiple = false;
  const relacher = (e) => {
    if (!doigts.delete(e.pointerId)) return;
    ecart = 0; clearTimeout(pause); if (abord || doigts.size) { parti = doigts.size > 0; elan = 0; return; }
    if (e.timeStamp - quand > 60 || e.type === 'pointercancel') elan = 0;
    if (but === null) glisser(Math.round(angle + (calme ? 0 : elan * 260)), elan ? 260 : 90);
  };
  // Deux doigts sur la voiture : c'est un zoom, pas un défilement de la page.
  dehors.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
  for (const c of [dehors, dedans]) {
    c.addEventListener('pointerdown', (e) => { if (e.button) return; poser(); c.setPointerCapture(e.pointerId); multiple = doigts.size > 0; doigts.set(e.pointerId, [e.clientX, e.clientY]); ecart = 0; elan = 0; but = null; parti = e.pointerType !== 'touch' || abord; depart = e.clientX; quand = e.timeStamp; touche = [e.clientX, e.clientY]; });
    c.addEventListener('pointermove', (e) => {
      const p = doigts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; doigts.set(e.pointerId, [e.clientX, e.clientY]);
      if (doigts.size === 2) { const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) (abord ? zoomInt : zoomExt)(abord ? ecart / d : d / ecart); ecart = d; return; }
      if (!parti) { if (Math.abs(e.clientX - depart) < 5) return; parti = true; return; } // un doigt qui fait défiler la page ne tourne pas la voiture
      if (dx || dy) choisie(null);
      if (abord) { const k = champ / c.clientHeight; lacet -= dx * k; tangage += dy * k; viser(); return; }
      reculer(true); const pas = -dx * VUES * 0.8 / Math.max(420, c.clientWidth); but = null; angle += pas;
      elan = Math.max(-0.05, Math.min(0.05, 0.6 * pas / Math.max(8, e.timeStamp - quand) + 0.4 * elan)); quand = e.timeStamp; demander();
      clearTimeout(pause); pause = setTimeout(() => { if (doigts.size === 1 && !abord) { elan = 0; glisser(Math.round(angle), 90); } }, 90);
    });
    c.addEventListener('pointerup', relacher); c.addEventListener('pointercancel', relacher);
  }
  dehors.addEventListener('click', (e) => { if (Math.hypot(e.clientX - touche[0], e.clientY - touche[1]) < 6 && !doigts.size && !multiple) approcher(); }); // un glissé tourne la voiture, un toucher l'approche
  dedans.addEventListener('click', (e) => { if (Math.hypot(e.clientX - touche[0], e.clientY - touche[1]) < 6) fermerRepere(); }); // toucher à côté referme la légende
  for (const c of [dehors, dedans, points]) {
    c.addEventListener('keydown', (e) => {
      const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], z = { '+': 0.9, '=': 0.9, '-': 1.1 }[e.key];
      if (e.key === 'Escape' && ouvert) { fermerRepere(); return; }
      if (!abord && c === dehors && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); approcher(); $('entrer').focus({ preventScroll: true }); return; }
      if (e.key === 'Escape' && devant) { reculer(); return; }
      if (e.key === 'Escape' && abord) { bord.click(); bord.focus(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || !f && !z || (!abord && f?.[1])) return;
      e.preventDefault(); poser(); if (f) choisie(null);
      if (abord) { if (f) { lacet += f[0] * 5; tangage += f[1] * 4; viser(); } else zoomInt(z); } else if (f) { elan = 0; reculer(true); glisser(Math.round(but ?? angle) + f[0], 70); } else zoomExt(1 / z);
    });
  }
  // Dehors, la molette seule fait défiler la page.
  scene.addEventListener('wheel', (e) => { if (abord) { e.preventDefault(); zoomInt(e.deltaY > 0 ? 1.08 : 0.925); } else if (e.ctrlKey) { e.preventDefault(); zoomExt(e.deltaY > 0 ? 0.925 : 1.08); } }, { passive: false });

  function taille() {
    const r = Math.min(devicePixelRatio, scene.clientWidth < 560 ? 3 : 2), W = Math.round(scene.clientWidth * r), H = Math.round(scene.clientHeight * r), c = abord ? dedans : dehors; if (!W || !H || (c.width === W && c.height === H)) return;
    const avant = c.width / c.height; c.width = W; c.height = H; zones = null;
    if (abord) { const n = Object.keys(boutonsVue).find((k) => boutonsVue[k].getAttribute('aria-pressed') === 'true'); if (n && Math.abs(avant - W / H) > 0.15) regarder(n); else { champ = Math.min(champ, large()); viser(); } prevu && cancelAnimationFrame(prevu); prevu = 0; peindreInt(); }
    else peindreExt();
  }
  const suivi = new ResizeObserver(taille); suivi.observe(scene); signal.addEventListener('abort', () => { suivi.disconnect(); gl?.getExtension('WEBGL_lose_context')?.loseContext(); });
  boutons(); choisie('Trois quarts'); dire(); taille(); annoncer(); afficher().then(() => { if (versBord && !abord && !signal.aborted) bord.onclick(); });
}
