/* Lecteur 3D Porsche 911 GT3 RS (992) et 718 Cayman S : <gt3rs-viewer version="cayman|1119|1398|1292"></gt3rs-viewer>
   Évènements : « reserver » et « version », avec detail.version et detail.nom. Voir LISEZMOI.md. */
import * as THREE from './three/three.module.min.js';
import { GLTFLoader } from './three/GLTFLoader.js';
import { OrbitControls } from './three/OrbitControls.js';

const GABARIT = `<style>
:host{display:block;--gt-accent:#c4321c;--gt-sur-accent:#fff;--gt-fond:#fff;--gt-texte:#17181b;--gt-filet:#d3d0c9;font:16px/1.5 system-ui,sans-serif;color:var(--gt-texte)}
*{box-sizing:border-box}[hidden]{display:none!important}
#scene{position:relative;height:var(--gt-hauteur,clamp(320px,56vw,620px));margin:10px 0;border-radius:12px;overflow:hidden}
canvas{display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab;outline-offset:-3px}canvas:active{cursor:grabbing}
#etat{position:absolute;inset:44% 16px auto;margin:0;text-align:center;pointer-events:none}#etat:empty{display:none}.bord #etat{color:#fff}
.rang{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
button{min-height:44px;padding:0 14px;border-radius:8px;border:1px solid var(--gt-filet);background:var(--gt-fond);color:var(--gt-texte);font:600 1rem system-ui,sans-serif;cursor:pointer}
button[aria-pressed=true]{border-color:var(--gt-accent);box-shadow:inset 0 0 0 1px var(--gt-accent)}
button:focus-visible,canvas:focus-visible{outline:3px solid var(--gt-accent);outline-offset:2px}canvas:focus-visible{outline-offset:-3px}
#versions button{display:inline-flex;align-items:center;gap:9px}#versions i{width:18px;height:18px;border-radius:50%;border:1px solid #888}
#bord,#reserver{background:var(--gt-accent);color:var(--gt-sur-accent);border-color:var(--gt-accent);font-weight:700;padding:0 24px}
#reserver{position:absolute;right:14px;bottom:14px;min-height:52px;font-size:1.1rem;box-shadow:0 6px 22px rgba(0,0,0,.45)}
#aide{margin:8px 0 0;font-size:.9rem;opacity:.75}
</style>
<div class="rang" id="versions" role="group" aria-label="Version"></div>
<div id="scene"><canvas id="vue" tabindex="0" aria-label="Voiture en 3D. Flèches pour tourner, plus et moins pour zoomer."></canvas><p id="etat" role="status">Chargement de la voiture…</p><button type="button" id="reserver" hidden>Réserver</button></div>
<div class="rang"><button type="button" id="bord">À bord</button><span class="rang" id="vues"></span></div>
<p id="aide"></p>`;

async function lancer(hote, racine_) {
  const $ = (id) => racine_.getElementById(id);
  const scene3d = $('scene'), canvas = $('vue'), etat = $('etat');
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // Repère du modèle : x vers l'avant, y vers le haut, z vers la droite ; origine au sol, sous l'essieu avant.

  let rendu;
  try {
    rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) {
    etat.textContent = 'La voiture en 3D ne peut pas s’afficher sur ce navigateur.';
    $('bord').disabled = true;
    return;
  }
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  rendu.toneMapping = THREE.ACESFilmicToneMapping;

  const monde = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.02, 60);

  // ---------- éclairage : studio pour l'extérieur, ciel et horizon à bord
  function panneau(s, w, h, pos, vers, force, teinte = 0xffffff) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(teinte).multiplyScalar(force), side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(vers); s.add(m);
  }
  function studio() {
    const s = new THREE.Scene(); s.background = new THREE.Color(0.30, 0.31, 0.33);
    const o = V(0, 0, 0);
    const sol = new THREE.Mesh(new THREE.CircleGeometry(20, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.155, 0.15) })); sol.rotation.x = -Math.PI / 2; sol.position.y = -1; s.add(sol);
    panneau(s, 9, 3.2, V(0, 6, 0), o, 5);
    panneau(s, 9, 1.6, V(0, 2.6, 7), o, 3.2); panneau(s, 9, 1.6, V(0, 2.6, -7), o, 2.6);
    panneau(s, 3, 2, V(8, 2.6, 2), o, 3); panneau(s, 3, 1.4, V(-8, 3, -2), o, 3);
    return s;
  }
  function dehors() {
    const g = document.createElement('canvas'); g.width = 1024; g.height = 512; const c = g.getContext('2d');
    const d = c.createLinearGradient(0, 0, 0, 512);
    [[0, '#8fa6bd'], [0.36, '#bccad6'], [0.487, '#e6edf0'], [0.492, '#6f776a'], [0.505, '#565d50'], [0.52, '#77756f'], [1, '#5c5a56']].forEach(([p, t]) => d.addColorStop(p, t));
    c.fillStyle = d; c.fillRect(0, 0, 1024, 512);
    let r = 7; const al = () => (r = (r * 16807) % 2147483647) / 2147483647;
    c.filter = 'blur(1.4px)';
    for (let i = 0; i < 1500; i++) { const x = al() * 1024, f = 13 + 6 * Math.sin(x * 0.021) + 4 * Math.sin(x * 0.067 + 1); c.fillStyle = `hsl(${78 + al() * 30} ${10 + al() * 10}% ${17 + al() * 19}%)`; c.beginPath(); c.ellipse(x, 258 - al() * f, 2 + al() * 5, 2 + al() * 4, 0, 0, 7); c.fill(); }
    c.filter = 'none';
    c.fillStyle = '#75736d'; c.fillRect(0, 262, 1024, 40); c.fillStyle = '#cfccc4'; c.fillRect(0, 257, 1024, 6);
    const t = new THREE.CanvasTexture(g); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const pmrem = new THREE.PMREMGenerator(rendu);
  const envStudio = pmrem.fromScene(studio(), 0.015).texture;
  const ciel = dehors(), envCiel = pmrem.fromEquirectangular(ciel).texture;
  const cle = new THREE.DirectionalLight(0xffffff, 1.3); cle.position.set(3, 6, 4); monde.add(cle);
  const plafond = new THREE.HemisphereLight(0xdfe9f5, 0x4a4540, 0); monde.add(plafond);
  const lampes = [[-1.0, 1.12, 0.05, 0.5], [-1.95, 1.05, 0, 0.35], [-1.1, 0.62, 0.45, 0.10], [-1.1, 0.62, -0.45, 0.10]].map(([x, y, z, f]) => { const l = new THREE.PointLight(0xfff4e6, 0, 2.6, 1.6); l.position.set(x, y, z); l.userData.f = f; l.userData.x = x; monde.add(l); return l; });

  // ombre au sol, dessinée une fois
  {
    const g = document.createElement('canvas'); g.width = 512; g.height = 256; const c = g.getContext('2d');
    c.filter = 'blur(14px)'; c.fillStyle = 'rgba(0,0,0,.62)'; c.beginPath(); c.roundRect(46, 44, 420, 168, 46); c.fill();
    c.filter = 'blur(7px)'; c.fillStyle = 'rgba(0,0,0,.6)'; for (const x of [344, 116]) for (const y of [52, 178]) c.fillRect(x, y, 56, 26);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(g), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(-1.23, 0.002, 0); monde.add(m);
  }

  // ---------- modèles : rangés en base64 dans des .js, comme les voitures d'Apex
  const fichiers = {};
  async function octets(nom) {
    if (hote.getAttribute('format') === 'js') { // pour les hébergeurs qui refusent les .glb
      await new Promise((ok, non) => { const s = document.createElement('script'); s.src = new URL(nom + '.js', import.meta.url); s.onload = ok; s.onerror = non; document.head.append(s); });
      return Uint8Array.from(atob(window.VOITURES_3D[nom]), (c) => c.charCodeAt(0)).buffer;
    }
    const r = await fetch(new URL(nom + '.glb', import.meta.url)); if (!r.ok) throw new Error(nom + '.glb : ' + r.status);
    return r.arrayBuffer();
  }
  function modele(nom) {
    fichiers[nom] ??= (async () => {
      const donnees = await octets(nom);
      // Les textures passent par des balises <img> : la page n'autorise pas toujours fetch() sur les adresses blob.
      const cib = window.createImageBitmap; window.createImageBitmap = undefined;
      try { return (await new GLTFLoader().parseAsync(donnees, '')).scene; } finally { window.createImageBitmap = cib; }
    })().catch((e) => { delete fichiers[nom]; throw e; });
    return fichiers[nom];
  }
  function regler(racine, dedans, voiture) {
    racine.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material, n = m.name.replace(/\.\d+$/, '');
      if (m.map) { m.map.anisotropy = 8; }
      if (dedans) {
        m.envMapIntensity = { inox: 1.1, inoxfonce: 1.1, or: 1.2, noirbrillant: 0.9, miroir: 1 }[n] ?? 1.0;
        // La couleur de sommet porte l'ombre entre les pièces : elle atténue aussi les reflets, pas seulement la teinte.
        if (o.geometry.hasAttribute('color')) {
          m.vertexColors = true;
          m.onBeforeCompile = (sh) => {
            sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '').replace('#include <aomap_fragment>', `
              float ombre = vColor.r;
              reflectedLight.indirectDiffuse *= ombre; reflectedLight.indirectSpecular *= ombre;
              reflectedLight.directDiffuse *= mix(0.35, 1.0, ombre); reflectedLight.directSpecular *= mix(0.2, 1.0, ombre);`);
          };
        }
      }
      if (n === 'vitre') { m.depthWrite = false; m.side = THREE.FrontSide; if (!dedans) voiture.vitre = m; }
      if (n === 'ecrans') { m.color.set(0x181818); m.emissiveIntensity = 0.85; }
      if (n === 'verrephare' || n === 'verrefeu') { m.depthWrite = false; m.side = THREE.FrontSide; }
      if (n === 'carbone' && !dedans) m.envMapIntensity = 0.6;
    });
  }

  // ---------- voitures : un extérieur et un habitacle par modèle, chargés à la demande et gardés en mémoire
  const voiture = (nom, fichier, recul) => ({ nom, fichier, recul, auto: null, cabine: [], interieur: null, vitre: null, reglages: { ext: new Map(), int: new Map() } });
  const VOITURES = { gt3rs: voiture('Porsche 911 GT3 RS', 'gt3rs', 0), cayman: voiture('Porsche 718 Cayman S', 'cayman-s', 0.17) }; // recul : habitacle plus avancé que celui de la GT3 RS, en mètres

  // ---------- versions : mêmes pièces, teintes et équipements relevés sur les photos de chaque voiture
  const ROUGE = 0xcc0d25, noirLaque = { map: null, color: 0x050506, roughness: 0.22, clearcoat: 1 };
  const VERSIONS = {
    cayman: { voiture: 'cayman', nom: '718 Cayman S, gris', court: 'gris', bouton: 'Cayman S', pastille: '#5d5e60' },
    1119: { nom: 'Weissach, GT Silver', court: 'GT Silver', pastille: '#a9acaf' },
    1398: { nom: 'Weissach, Ultraviolet', court: 'Ultraviolet', pastille: '#4f3b9c',
      ext: { paint: { color: 0x4f3392, metalness: 0.25 }, bandeau: { color: 0xc9cacc, metalness: 0.2 }, jante: { color: 0xb4b6b9, metalness: 0.75, roughness: 0.3 }, etrier: { color: 0xe0a008 }, derive: { color: 0x4f3392, metalness: 0.25, roughness: 0.28 } },
      int: { couture: { color: 0xd9a514 }, broderie: { color: 0xe0ac12 }, ceinture: { color: 0xf0b000 } } },
    1292: { nom: 'Sonderwunsch, noir et vert', court: 'Sonderwunsch', pastille: 'linear-gradient(135deg,#0b0b0d 50%,#12a045 50%)',
      ext: { paint: { color: 0x050506, metalness: 0.1, roughness: 0.22 }, carbone: noirLaque, bandeau: { color: 0x0e9a42 }, jante: { color: 0x0c9a40 }, derive: noirLaque },
      int: { couture: { color: 0x4f8f3c }, broderie: { color: 0x2f9a3f }, ceinture: { color: 0x26272a }, racevolant: { map: null, color: 0x262629, roughness: 0.5 } } },
  };
  let version = VERSIONS[hote.getAttribute('version')] ? hote.getAttribute('version') : '1119';
  const actuelle = () => VOITURES[VERSIONS[version].voiture ?? 'gt3rs'];
  const nomComplet = () => actuelle().nom + ' ' + VERSIONS[version].court;
  function versionner(racine, cote) {
    if (!racine) return;
    const choix = VERSIONS[version], v = { ...(cote === 'ext' ? { ceinture: choix.int?.ceinture } : {}), ...choix[cote] }, jeu = actuelle().reglages[cote];
    racine.traverse((o) => {
      const t = o.name.match(/v\d{4}/g); if (t) o.visible = t.includes('v' + version);
      if (!o.isMesh) return;
      const m = o.material, n = m.name.replace(/\.\d+$/, '');
      if (!jeu.has(m)) jeu.set(m, { map: m.map, color: m.color.getHex(), roughness: m.roughness, metalness: m.metalness, ...(m.isMeshPhysicalMaterial ? { clearcoat: m.clearcoat } : {}) });
      const f = { ...jeu.get(m), ...(v[n] ?? {}) };
      if (m.map !== f.map) m.needsUpdate = true;
      for (const [c, x] of Object.entries(f)) if (c === 'color') m.color.setHex(x); else if (c in m) m[c] = x;
    });
  }
  async function chargerExt(v) {
    if (v.auto) return;
    const m = await modele(v.fichier + '-exterieur'); if (v.auto) return;
    regler(m, false, v); m.visible = false; monde.add(m); m.traverse((o) => { if (o.name.startsWith('cabine')) v.cabine.push(o); }); v.auto = m;
  }
  async function chargerInt(v) {
    if (v.interieur) return;
    const m = await modele(v.fichier + '-interieur'); if (v.interieur) return;
    regler(m, true, v); m.visible = false; monde.add(m); v.interieur = m;
  }
  // Applique la version choisie à la voiture affichée, une fois ses fichiers présents.
  function habiller() { const v = actuelle(); versionner(v.auto, 'ext'); versionner(v.interieur, 'int'); ambiance(); sale = 2; }
  async function changerVersion(v) {
    const avant = actuelle(); version = v; const c = actuelle();
    for (const b of $('versions').children) b.setAttribute('aria-pressed', b.dataset.v === v);
    if (hote.getAttribute('version') !== v) hote.setAttribute('version', v);
    hote.dispatchEvent(new CustomEvent('version', { bubbles: true, composed: true, detail: { version: v, nom: nomComplet() } }));
    if (!c.auto || (abord && !c.interieur)) {
      etat.textContent = 'Chargement de la voiture…'; $('bord').disabled = true;
      try { await Promise.all([chargerExt(c), abord && chargerInt(c)]); }
      catch (e) { console.error(e); if (actuelle() === c) etat.textContent = 'Cette voiture n’a pas pu être chargée. Choisissez à nouveau la formule.'; return; }
      finally { if (actuelle() === c) $('bord').disabled = false; }
      if (actuelle() !== c) return; // une autre voiture a été choisie entre-temps
    }
    etat.textContent = ''; $('bord').disabled = false; habiller();
    if (abord && avant !== c) placerInt(derniere);
  }
  $('versions').replaceChildren(...['cayman', '1119', '1398', '1292'].map((v) => {
    const b = document.createElement('button'), p = document.createElement('i'); b.type = 'button'; b.dataset.v = v; p.style.background = VERSIONS[v].pastille;
    b.append(p, VERSIONS[v].bouton ?? VERSIONS[v].court); b.onclick = () => changerVersion(v); return b;
  }));

  // ---------- vues
  const orbite = new OrbitControls(cam, canvas);
  Object.assign(orbite, { enablePan: false, enableDamping: !calme, dampingFactor: 0.08, minDistance: 3.6, maxDistance: 13, minPolarAngle: 0.25, maxPolarAngle: 1.53, autoRotate: !calme, autoRotateSpeed: 0.7 });
  orbite.target.set(-1.2, 0.55, 0);
  orbite.touches.ONE = THREE.TOUCH.ROTATE;
  orbite.addEventListener('start', () => { orbite.autoRotate = false; choisie(null); });
  const EXT = { 'Trois quarts': [40, 76], Face: [0, 84], Profil: [90, 86], Arrière: [180, 82], Dessus: [55, 38] };
  const INT = {
    Conducteur: [V(-1.55, 1.045, -0.37), V(-0.85, 0.855, -0.27), 60],
    Passager: [V(-1.50, 1.05, 0.38), V(-0.9, 0.80, -0.12), 64],
    Sièges: [V(-0.80, 1.06, -0.02), V(-1.75, 0.62, 0.22), 66],
    Compteurs: [V(-1.30, 0.99, -0.37), V(-0.82, 0.86, -0.37), 38],
  };
  let abord = false, sale = 2, lacet = 0, tangage = 0, vuesEl = {};
  function etroit() { return Math.max(0.78, 1.55 / cam.aspect); }
  function placerExt(nom) {
    const [a, b] = EXT[nom], d = (nom === 'Profil' || nom === 'Dessus' ? 9.4 : nom === 'Trois quarts' ? 8 : 6.6) * (nom === 'Face' || nom === 'Arrière' ? Math.max(1, etroit() * 0.62) : nom === 'Dessus' ? Math.max(1, etroit()) : etroit());
    orbite.maxDistance = Math.max(13, d * 1.2);
    cam.position.setFromSphericalCoords(d, b * Math.PI / 180, (90 + a) * Math.PI / 180).add(orbite.target); cam.fov = 26; cam.updateProjectionMatrix(); orbite.update(); sale = 2;
  }
  function placerInt(nom) {
    const [p, c, f] = INT[nom]; cam.position.copy(p); cam.position.x += actuelle().recul; const d = c.clone().sub(p).normalize();
    lacet = Math.atan2(d.z, d.x); tangage = Math.asin(d.y); cam.fov = Math.min(88, 2 * Math.atan(Math.tan(f * Math.PI / 360) * Math.max(1, 1.25 / cam.aspect)) * 180 / Math.PI); viser();
  }
  function viser() {
    tangage = Math.max(-1.2, Math.min(1.1, tangage));
    cam.lookAt(cam.position.x + Math.cos(tangage) * Math.cos(lacet), cam.position.y + Math.sin(tangage), cam.position.z + Math.cos(tangage) * Math.sin(lacet)); cam.updateProjectionMatrix(); sale = 2;
  }
  let derniere = 'Trois quarts';
  function choisie(n) { for (const k in vuesEl) vuesEl[k].setAttribute('aria-pressed', k === n); if (n) derniere = n; }
  function boutons() {
    vuesEl = {}; $('vues').replaceChildren(...Object.keys(abord ? INT : EXT).map((n) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { orbite.autoRotate = false; (abord ? placerInt : placerExt)(n); choisie(n); }; return (vuesEl[n] = b);
    }));
    $('aide').textContent = abord ? 'Glissez pour regarder autour de vous. Molette ou deux doigts pour zoomer.' : 'Glissez sur la voiture pour la faire tourner. Ctrl + molette ou deux doigts pour zoomer.';
    $('bord').textContent = abord ? 'Sortir' : 'À bord'; scene3d.classList.toggle('bord', abord); $('reserver').hidden = !abord;
  }
  function ambiance() {
    monde.environment = abord ? envCiel : envStudio; monde.background = abord ? ciel : null; monde.environmentIntensity = abord ? 0.9 : 1;
    rendu.toneMappingExposure = abord ? 1.25 : 1.15; cle.intensity = abord ? 0.8 : 1.3; plafond.intensity = abord ? 1.3 : 0; lampes.forEach((l) => { l.intensity = abord ? l.userData.f : 0; l.position.x = l.userData.x + actuelle().recul; });
    for (const v of Object.values(VOITURES)) {
      const vue = v === actuelle();
      if (v.vitre) { v.vitre.opacity = abord ? 0.10 : 0.55; v.vitre.side = THREE.FrontSide; }
      if (v.auto) v.auto.visible = vue; if (v.interieur) v.interieur.visible = vue && abord;
      v.cabine.forEach((o) => { o.visible = !abord; });
    }
  }
  async function basculer() {
    const v = actuelle();
    if (!abord && !v.interieur) {
      etat.textContent = 'Chargement de l’habitacle…'; $('bord').disabled = true;
      try { await chargerInt(v); if (actuelle() === v) etat.textContent = ''; }
      catch (e) { console.error(e); if (actuelle() === v) etat.textContent = 'L’habitacle n’a pas pu être chargé. Appuyez à nouveau sur « À bord ».'; return; }
      finally { if (actuelle() === v) $('bord').disabled = false; }
      if (actuelle() !== v) return;
    }
    abord = !abord; orbite.enabled = !abord; orbite.autoRotate = false; canvas.style.touchAction = abord ? 'none' : 'pan-y';
    boutons(); habiller(); const n = abord ? 'Conducteur' : 'Trois quarts'; (abord ? placerInt : placerExt)(n); choisie(n);
  }
  $('bord').onclick = basculer;

  // ---------- réservation : le site hôte écoute l'évènement « reserver » et décide de la suite
  $('reserver').onclick = () => hote.dispatchEvent(new CustomEvent('reserver', { bubbles: true, composed: true, detail: { version, nom: nomComplet() } }));

  // ---------- gestes à bord
  const doigts = new Map(); let ecart = 0;
  canvas.addEventListener('pointerdown', (e) => { if (abord) { canvas.setPointerCapture(e.pointerId); doigts.set(e.pointerId, [e.clientX, e.clientY]); ecart = 0; } });
  canvas.addEventListener('pointermove', (e) => {
    const p = doigts.get(e.pointerId); if (!abord || !p) return;
    const k = cam.fov * Math.PI / 180 / canvas.clientHeight;
    if (doigts.size === 1) { lacet -= (e.clientX - p[0]) * k; tangage += (e.clientY - p[1]) * k; choisie(null); }
    doigts.set(e.pointerId, [e.clientX, e.clientY]);
    if (doigts.size === 2) { const [a, b] = [...doigts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) zoomInt(ecart / d); ecart = d; }
    viser();
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => { doigts.delete(e.pointerId); ecart = 0; });
  function zoomInt(f) { cam.fov = Math.max(18, Math.min(88, cam.fov * f)); viser(); }
  // Dehors, la molette seule fait défiler la page.
  scene3d.addEventListener('wheel', (e) => { if (abord) { e.preventDefault(); zoomInt(e.deltaY > 0 ? 1.08 : 0.925); } else if (!e.ctrlKey) e.stopPropagation(); }, { capture: true, passive: false });
  canvas.addEventListener('keydown', (e) => {
    const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], z = { '+': 0.9, '=': 0.9, '-': 1.1 }[e.key]; if (!f && !z) return;
    e.preventDefault(); orbite.autoRotate = false;
    if (abord) { if (f) { lacet += f[0] * 0.08; tangage += f[1] * 0.06; viser(); } else zoomInt(z); return; }
    const s = new THREE.Spherical().setFromVector3(cam.position.clone().sub(orbite.target));
    if (f) { s.theta += f[0] * 0.1; s.phi = Math.max(0.25, Math.min(1.53, s.phi - f[1] * 0.07)); } else s.radius = Math.max(orbite.minDistance, Math.min(orbite.maxDistance, s.radius * z));
    cam.position.setFromSpherical(s).add(orbite.target); orbite.update(); sale = 2;
  });

  function taille() {
    const w = scene3d.clientWidth, h = scene3d.clientHeight; if (!w || !h) return; const avant = cam.aspect;
    rendu.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (actuelle().auto && Math.abs(avant - cam.aspect) > 0.15) (abord ? placerInt : placerExt)(derniere); sale = 2;
  }
  new ResizeObserver(taille).observe(scene3d);
  orbite.addEventListener('change', () => { sale = 2; });
  function image() {
    if (!scene3d.clientWidth) return; // lecteur masqué
    if (!abord) orbite.update();
    if (sale > 0 && !document.hidden) { sale--; rendu.render(monde, cam); }
  }

  hote.choisirVersion = (v) => { if (VERSIONS[v] && v !== version) changerVersion(v); };
  boutons(); taille();
  try {
    placerExt('Trois quarts'); choisie('Trois quarts'); rendu.setAnimationLoop(image);
    await changerVersion(version);
  } catch (e) {
    console.error(e); etat.textContent = 'La voiture n’a pas pu être chargée. Rechargez la page pour réessayer.'; $('bord').disabled = true;
  }
}

class Gt3rsViewer extends HTMLElement {
  static observedAttributes = ['version'];
  connectedCallback() {
    if (this.shadowRoot) return;
    const r = this.attachShadow({ mode: 'open' }); r.innerHTML = GABARIT;
    lancer(this, r);
  }
  attributeChangedCallback(nom, avant, apres) { this.choisirVersion?.(apres); }
}
customElements.define('gt3rs-viewer', Gt3rsViewer);
