/* Lecteur Porsche 911 GT3 RS (992) et 718 Cayman S : <gt3rs-viewer version="cayman|1119|1398|1292"></gt3rs-viewer>
   Évènements : « reserver » et « version », avec detail.version et detail.nom. Voir LISEZMOI.md.
   Deux affichages : images calculées d'avance et photos de l'habitacle (images.js) et 3D en direct (temps-reel.js), chargés à la demande. */
const INFOS = {
  cayman: { images: true, nom: 'Porsche 718 Cayman S gris', bouton: 'Cayman S', pastille: '#5d5e60' },
  1119: { nom: 'Porsche 911 GT3 RS GT Silver', bouton: 'GT Silver', pastille: '#a9acaf' },
  1398: { images: true, nom: 'Porsche 911 GT3 RS Ultraviolet', bouton: 'Ultraviolet', pastille: '#4f3b9c' },
  1292: { images: true, nom: 'Porsche 911 GT3 RS Sonderwunsch', bouton: 'Sonderwunsch', pastille: 'linear-gradient(135deg,#0b0b0d 50%,#12a045 50%)' },
};

const STYLE = `<style>
:host{display:block;container-type:inline-size;--gt-accent:#c4321c;--gt-sur-accent:#fff;--gt-fond:#fff;--gt-texte:#17181b;--gt-filet:#d3d0c9;font:16px/1.5 system-ui,sans-serif;color:var(--gt-texte)}
*{box-sizing:border-box}[hidden]{display:none!important}
#scene{position:relative;height:var(--gt-hauteur,clamp(320px,56vw,620px));margin:10px 0;border-radius:12px;overflow:hidden}
canvas{display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab;outline-offset:-3px}canvas:active{cursor:grabbing}
#etat{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max-content;max-width:calc(100% - 32px);margin:0;padding:8px 16px;border-radius:99px;background:rgba(0,0,0,.65);color:#fff;text-align:center;pointer-events:none}#etat:empty{display:none}
#vue{transition:opacity .2s}.attente #vue{opacity:.4}
#charge{position:absolute;inset:auto 0 0;height:3px;background:rgba(0,0,0,.25);pointer-events:none}#charge i{display:block;height:100%;background:var(--gt-accent);transform:scaleX(0);transform-origin:0 50%;transition:transform .2s}
.rang{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
button{min-height:44px;padding:0 14px;border-radius:8px;border:1px solid var(--gt-filet);background:var(--gt-fond);color:var(--gt-texte);font:600 1rem system-ui,sans-serif;cursor:pointer}
button[aria-pressed=true]{border-color:var(--gt-accent);box-shadow:inset 0 0 0 1px var(--gt-accent)}
button:focus-visible,canvas:focus-visible{outline:3px solid var(--gt-accent);outline-offset:2px}canvas:focus-visible{outline-offset:-3px}
#versions button{display:inline-flex;align-items:center;gap:9px}#versions i{width:18px;height:18px;border-radius:50%;border:1px solid #888}
#bord,#reserver{background:var(--gt-accent);color:var(--gt-sur-accent);border-color:var(--gt-accent);font-weight:700;padding:0 24px}
#reserver{position:absolute;right:14px;bottom:14px;min-height:52px;font-size:1.1rem;box-shadow:0 6px 22px rgba(0,0,0,.45)}
#aide{margin:8px 0 0;font-size:.9rem;opacity:.75}
:host([sans-versions]) #versions{display:none}
#mention{position:absolute;left:10px;bottom:10px;padding:2px 9px;border-radius:99px;background:rgba(0,0,0,.5);color:#fff;font-size:.72rem;pointer-events:none}.bord #mention{pointer-events:auto;max-width:calc(100% - 170px);border-radius:12px}#mention a{color:inherit;white-space:nowrap}
/* téléphone : « À bord » sur toute la largeur, puis les vues sur une seule ligne */
@container (max-width:560px){#commandes{flex-direction:column;align-items:stretch}#bord{min-height:48px}#vues{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px}#vues button{padding:0 1px;font-size:clamp(.68rem,3.15cqw,.95rem);letter-spacing:-.01em}}
/* cadre large et bas (iframe) : boutons et aide sur la même ligne */
@media (max-height:700px) and (min-width:900px){#bas{display:flex;align-items:center;gap:18px}#bas #aide{margin:0;flex:1;font-size:.8rem;line-height:1.35}#bas #commandes{flex-wrap:nowrap;white-space:nowrap}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
</style>`;
const corps = (vues) => `<div class="rang" id="versions" role="group" aria-label="Version"></div>
<div id="scene">${vues}<p id="etat" role="status">Chargement de la voiture…</p><button type="button" id="reserver" hidden>Réserver</button></div>
<div id="bas"><div class="rang" id="commandes"><button type="button" id="bord">À bord</button><div class="rang" id="vues" role="group" aria-label="Vues"></div></div>
<p id="aide"></p></div>`;

const VUE_3D = '<canvas id="vue" tabindex="0" aria-label="Voiture en 3D. Flèches pour tourner, plus et moins pour zoomer."></canvas>';
const VUE_IMAGES = '<canvas id="vue" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="359" aria-valuenow="0" aria-label="Tourner autour de la voiture, en images de synthèse. Flèches gauche et droite pour tourner, plus et moins pour zoomer."></canvas><canvas id="bordvue" tabindex="0" role="application" hidden style="touch-action:none" aria-label="Habitacle en photo"></canvas><div id="charge" aria-hidden="true" hidden><i></i></div><span id="mention">Image de synthèse</span>';
const requete = new URL(import.meta.url).search; // ?v=… suivi par les fichiers chargés à la demande

class Gt3rsViewer extends HTMLElement {
  static observedAttributes = ['version'];
  #mode = null; #arret = null; #sansImages = new Set(); // versions dont les images n'ont pas pu être chargées
  #modePour(v) { return INFOS[v].images && !this.#sansImages.has(v) ? 'images' : 'temps-reel'; }
  connectedCallback() {
    if (this.shadowRoot) return;
    this.attachShadow({ mode: 'open' });
    if (!INFOS[this.getAttribute('version')]) this.setAttribute('version', '1119');
    this.#monter(false);
  }
  async #monter(versBord) {
    const v = this.getAttribute('version'), mode = this.#modePour(v), r = this.shadowRoot;
    this.#arret?.abort(); const arret = this.#arret = new AbortController(); this.#mode = mode; this.choisirVersion = null;
    r.innerHTML = STYLE + corps(mode === 'images' ? VUE_IMAGES : VUE_3D); this.#rangee();
    let m;
    try { m = await import(`./${mode}.js${requete}`); }
    catch (e) { console.error(e); if (!arret.signal.aborted) r.getElementById('etat').textContent = 'La voiture n’a pas pu être chargée. Rechargez la page pour réessayer.'; return; }
    if (arret.signal.aborted) return;
    if (mode === 'images') m.lancer(this, r, INFOS, arret.signal, import.meta.url, (perdue, bord) => { this.#sansImages.add(perdue); this.#monter(bord); }, versBord);
    else m.lancer(this, r, INFOS, arret.signal, versBord);
  }
  #rangee() {
    this.shadowRoot.getElementById('versions').replaceChildren(...['cayman', '1119', '1398', '1292'].map((v) => {
      const b = document.createElement('button'), p = document.createElement('i'); b.type = 'button'; b.dataset.v = v; p.style.background = INFOS[v].pastille;
      b.append(p, INFOS[v].bouton); b.setAttribute('aria-pressed', v === this.getAttribute('version')); b.onclick = () => this.setAttribute('version', v); return b;
    }));
  }
  attributeChangedCallback(nom, avant, apres) {
    if (!this.#mode || !INFOS[apres] || avant === apres) return;
    for (const b of this.shadowRoot.getElementById('versions').children) b.setAttribute('aria-pressed', b.dataset.v === apres);
    if (this.#modePour(apres) !== this.#mode) this.#monter(this.shadowRoot.getElementById('scene').classList.contains('bord')); else this.choisirVersion?.(apres);
  }
}
customElements.define('gt3rs-viewer', Gt3rsViewer);
