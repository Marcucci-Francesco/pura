/* Pura · home con le 6 porte e apertura dei tour 3D.
   Ogni porta, quando è pronta, ha il suo modello 3D (per ora: Casa → casa3d.js). */

const $ = (s, el = document) => el.querySelector(s);

const ICON = {
  viso: '<circle cx="12" cy="12" r="8"/><path d="M9.2 10h.01M14.8 10h.01M9 14.5c1.7 1.4 4.3 1.4 6 0"/>',
  corpo: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  capelli: '<path d="M4 8h16v4H4zM6.5 12v7M9.5 12v7M12.5 12v7M15.5 12v7M18.5 12v5"/>',
  trucco: '<path d="M9 21h6V11H9zM10 11V6.5L14 3v8"/>',
  orale: '<path d="M7.5 4C5.3 4 4 5.8 4 8c0 3 1.2 5.4 2 8 .5 1.8 1 4 2 4s1.4-3 2-5c.3-.9.6-1.2 1-1.2h2c.4 0 .7.3 1 1.2.6 2 1 5 2 5s1.5-2.2 2-4c.8-2.6 2-5 2-8 0-2.2-1.3-4-3.5-4-2 0-2.8 1-4.5 1S9.5 4 7.5 4z"/>',
  casa: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'
};
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

const DOORS = [
  { id: 'casa', name: 'Casa', sub: 'Un giro della casa, dall\'ingresso al giardino', ready: true },
  { id: 'viso', name: 'Viso', sub: 'Un volto in 3D: pelle, occhi, sopracciglia, labbra' },
  { id: 'corpo', name: 'Corpo', sub: 'Doccia, pelle, deodoranti' },
  { id: 'capelli', name: 'Capelli', sub: 'Lavaggio, cura, colore e styling' },
  { id: 'trucco', name: 'Trucco', sub: 'Occhi, labbra, viso e unghie' },
  { id: 'orale', name: 'Igiene orale', sub: 'Denti, gengive, alito' }
];

const main = $('#main'), sceneEl = $('#scene');
let current = null; // tour 3D aperto

function viewHome() {
  main.innerHTML = `
    <section class="hero">
      <p class="eyebrow">Beauty, cura della persona e casa</p>
      <h1 class="h1">Scegli con<br>coscienza.</h1>
      <p class="lead">Entra in una porta e fai un giro in 3D. In ogni punto ti diciamo cosa serve e quali marche scegliere: quelle che non testano sugli animali e quelle da evitare, con la fonte.</p>
    </section>
    <section class="section">
      <div class="doors doors-big">${DOORS.map(d => d.ready
        ? `<a class="door door-ready" href="#/porta/${d.id}"><span class="door-ico">${svg(d.id)}</span><span><b>${d.name}</b><span class="door-sub">${d.sub}</span><span class="door-cta">Entra</span></span></a>`
        : `<div class="door is-soon" aria-disabled="true"><span class="door-ico">${svg(d.id)}</span><span><b>${d.name}</b><span class="door-sub">${d.sub}</span><span class="door-count">In arrivo</span></span></div>`).join('')}</div>
    </section>`;
}

function viewInfo() {
  main.innerHTML = `
    <section class="hero"><p class="eyebrow">Come funziona</p><h1 class="h1">Due liste,<br>sempre con la fonte.</h1>
      <p class="lead">In ogni punto del tour trovi le marche migliori e le peggiori per quell'uso. Solo le marche: niente pubblicità di prodotti.</p></section>
    <section class="section legend">
      <div class="legend-card"><span class="ribbons"><i class="rb green lg"></i></span><h3>Le migliori</h3><p>Marche certificate cruelty-free da Leaping Bunny o PETA. Se appartengono a un gruppo che non è certificato per tutte le sue marche, lo scriviamo sotto il nome.</p></div>
      <div class="legend-card"><span class="ribbons"><i class="rb red lg"></i></span><h3>Le peggiori</h3><p>Marche che compaiono nella lista PETA "Companies That Do Test" o in quella di Cruelty-Free Kitty, anche perché appartengono a un'azienda in quelle liste.</p></div>
      <div class="legend-card"><span class="ribbons"><i class="rb yellow lg"></i></span><h3>Non verificabili</h3><p>Marche che non compaiono in nessuna lista: non possiamo dire se testano. Le trovi in fondo a ogni scheda, chiuse, se vuoi controllarle.</p></div>
    </section>
    <section class="section"><div class="block">
      <h3>Da dove vengono i dati</h3>
      <p>Le marche presenti in ogni uso arrivano dai database aperti <a href="https://world.openproductsfacts.org" target="_blank" rel="noopener" style="text-decoration:underline">Open Products Facts</a> e <a href="https://world.openbeautyfacts.org" target="_blank" rel="noopener" style="text-decoration:underline">Open Beauty Facts</a> e si aggiornano da sole ogni notte. Per camera, balcone e giardino, dove il database ha pochi prodotti, le marche sono scelte a mano. Le certificazioni e le liste di chi fa test sono controllate a mano, sempre con il link alla fonte.</p>
    </div></section>`;
}

async function openDoor(id) {
  const d = DOORS.find(x => x.id === id);
  if (!d || !d.ready) { location.hash = '#/'; return; }
  document.body.classList.add('immersive');
  sceneEl.hidden = false;
  sceneEl.innerHTML = '<div class="scene-loading"><span class="search-spinner" style="display:inline-block;width:26px;height:26px"></span><b>Apro la porta…</b></div>';
  try {
    const [data, mod] = await Promise.all([
      fetch('data/casa.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('dati'); return r.json(); }),
      import('./casa3d.js?v=12')
    ]);
    if (location.hash !== '#/porta/' + id) return;
    current = await mod.mountCasa(sceneEl, data, { onExit: () => { location.hash = '#/'; } });
  } catch (e) {
    sceneEl.innerHTML = `<div class="scene-loading"><b>Non riesco ad aprire la porta</b><span class="muted small">Controlla la connessione e riprova.</span><a class="btn secondary" href="#/">Torna alle porte</a></div>`;
  }
}
function closeDoor() {
  if (current) { current.destroy(); current = null; }
  sceneEl.hidden = true; sceneEl.innerHTML = '';
  document.body.classList.remove('immersive');
}

function render() {
  const [route, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (route === 'porta' && arg) { openDoor(arg); return; }
  closeDoor();
  window.scrollTo({ top: 0 });
  if (route === 'info') viewInfo(); else viewHome();
}
window.addEventListener('hashchange', render);
render();
