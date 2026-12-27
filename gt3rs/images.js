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

export function lancer(hote, racine, INFOS, signal, base, secours, versBord) {
  const $ = (id) => racine.getElementById(id);
  const scene = $('scene'), dehors = $('vue'), dedans = $('bordvue'), etat = $('etat'), charge = $('charge'), bord = $('bord'), trait = dehors.getContext('2d');
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let version = hote.getAttribute('version'), abord = false, vueInt = 'Conducteur', prevu = 0;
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
  function viser() {
    const i = INT[vueInt], [h, v] = demiChamps().map((x) => Math.atan(x) / RAD);
    if (i.bornes) { const [cote, bas, haut] = i.bornes, l = Math.max(0, cote - h); lacet = Math.max(-l, Math.min(l, lacet)); tangage = Math.max(bas + v, Math.min(haut - v, tangage)); }
    else tangage = Math.max(-70, Math.min(60, tangage));
    demander();
  }
  const large = () => Math.min(88, 2 * Math.atan(Math.tan((INT[vueInt].bornes ? 74 : 60) * RAD) * dedans.height / dedans.width) / RAD); // au plus 120 degrés de large
  function regarder(nom) {
    vueInt = nom; const [l, t, f] = INT[nom].regard, a = dedans.width / dedans.height || 1;
    lacet = l; tangage = t; champ = Math.min(88, 2 * Math.atan(Math.min(Math.tan(f * RAD / 2) * Math.max(1, 1.15 / a), Math.tan(50 * RAD) / a)) / RAD); viser();
  }
  function zoomInt(f) { champ = Math.max(18, Math.min(large(), champ * f)); viser(); }
  function peindreInt() {
    if (!montre || !dedans.width || !preparer()) return;
    const u = (n) => gl.getUniformLocation(prog, n), { v, i, fond, fin } = montre;
    const a = texture(v + '/' + i.image, fond), b = fin ? texture(v + '/' + i.detail, fin) : a;
    gl.viewport(0, 0, dedans.width, dedans.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.uniform1i(u('fond'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.uniform1i(u('fin'), 1); gl.uniform1f(u('avecFin'), fin ? 1 : 0); gl.activeTexture(gl.TEXTURE0);
    gl.uniform4fv(u('cadre'), i.cadre ?? ENTIER); gl.uniform4fv(u('cadre2'), AVANT);
    gl.uniform2fv(u('champ'), demiChamps()); gl.uniform2f(u('regard'), lacet * RAD, tangage * RAD); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  let demande = 0;
  async function ouvrir(nom, garderRegard) { // charge puis montre une place de l'habitacle ; vrai si elle est affichée
    const n = ++demande, v = version, i = INT[nom], cle = v + '/' + i.image;
    if (!textures[cle]) etat.textContent = 'Chargement de l’habitacle…';
    const fond = await chargerPano(v, i.image);
    if (n !== demande || v !== version || signal.aborted) return false;
    etat.textContent = ''; liberer(v); montre = { v, i, fond, fin: null };
    if (!garderRegard) regarder(nom); else demander();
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
    $('aide').textContent = (abord ? 'Glissez pour regarder autour de vous. ' : 'Glissez sur la voiture pour la faire tourner. ') + (souris ? (abord ? 'Molette' : 'Ctrl + molette') : 'Écartez deux doigts') + ' pour zoomer.' + ' Images de synthèse, pas des photographies.';
    bord.textContent = abord ? 'Sortir' : 'À bord'; scene.classList.toggle('bord', abord); $('reserver').hidden = !abord; dehors.hidden = abord; dedans.hidden = !abord; avancer();
  }
  bord.onclick = async () => {
    if (abord) { demande++; etat.textContent = ''; abord = false; boutons(); taille(); choisie(null); if (!tours[version]?.images.length) await afficher(); placerExt('Trois quarts'); choisie('Trois quarts'); return; }
    if (!preparer()) { etat.textContent = 'L’habitacle ne peut pas s’afficher sur ce navigateur.'; return; }
    bord.disabled = true; const v = version;
    try { if (!await ouvrir('Conducteur', true)) return; }
    catch (e) { console.warn(e.message); if (v === version) secours(v, true); return; }
    finally { if (v === version) bord.disabled = false; }
    abord = true; boutons(); taille(); regarder('Conducteur'); choisie('Conducteur');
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
    const garde = Object.keys(boutonsVue).find((k) => boutonsVue[k].getAttribute('aria-pressed') === 'true');
    try { if (await ouvrir(vueInt, !garde)) afficher(); } catch (e) { console.warn(e.message); if (v === version) secours(v, true); }
  };
  $('reserver').onclick = () => hote.dispatchEvent(new CustomEvent('reserver', { bubbles: true, composed: true, detail: { version, nom: INFOS[version].nom } }));

  // ---------- gestes, molette, clavier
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
      if (doigts.size === 2) { const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) (abord ? zoomInt : zoomExt)(abord ? ecart / d : d / ecart); ecart = d; return; }
      if (!parti) { if (Math.abs(e.clientX - depart) < 5) return; parti = true; return; } // un doigt qui fait défiler la page ne tourne pas la voiture
      if (dx || dy) choisie(null);
      if (abord) { const k = champ / c.clientHeight; lacet -= dx * k; tangage += dy * k; viser(); return; }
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
      if (abord) { if (f) { lacet += f[0] * 5; tangage += f[1] * 4; viser(); } else zoomInt(z); } else if (f) { elan = 0; glisser(Math.round(but ?? angle) + f[0], 70); } else zoomExt(1 / z);
    });
  }
  // Dehors, la molette seule fait défiler la page.
  scene.addEventListener('wheel', (e) => { if (abord) { e.preventDefault(); zoomInt(e.deltaY > 0 ? 1.08 : 0.925); } else if (e.ctrlKey) { e.preventDefault(); zoomExt(e.deltaY > 0 ? 0.925 : 1.08); } }, { passive: false });

  function taille() {
    const r = Math.min(devicePixelRatio, scene.clientWidth < 560 ? 3 : 2), W = Math.round(scene.clientWidth * r), H = Math.round(scene.clientHeight * r), c = abord ? dedans : dehors; if (!W || !H || (c.width === W && c.height === H)) return;
    const avant = c.width / c.height; c.width = W; c.height = H;
    if (abord) { const n = Object.keys(boutonsVue).find((k) => boutonsVue[k].getAttribute('aria-pressed') === 'true'); if (n && Math.abs(avant - W / H) > 0.15) regarder(n); else { champ = Math.min(champ, large()); viser(); } prevu && cancelAnimationFrame(prevu); prevu = 0; peindreInt(); }
    else peindreExt();
  }
  const suivi = new ResizeObserver(taille); suivi.observe(scene); signal.addEventListener('abort', () => { suivi.disconnect(); gl?.getExtension('WEBGL_lose_context')?.loseContext(); });
  boutons(); choisie('Trois quarts'); dire(); taille(); annoncer(); afficher().then(() => { if (versBord && !abord && !signal.aborted) bord.onclick(); });
}
