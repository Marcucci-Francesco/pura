/* Pura · logica dell'app (JavaScript semplice, nessuna libreria).
   I dati arrivano da data/index.json, rigenerato ogni notte da build_catalog.py. */
(() => {
  'use strict';

  const SEARCH_DELAY = 1000; // 1 secondo dopo l'ultima lettera
  const STEP = 48;           // prodotti mostrati per volta

  /* ---------- Icone ---------- */
  const I = {
    viso: '<circle cx="12" cy="12" r="8"/><path d="M9.2 10h.01M14.8 10h.01M9 14.5c1.7 1.4 4.3 1.4 6 0"/>',
    corpo: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    capelli: '<path d="M4 8h16v4H4zM6.5 12v7M9.5 12v7M12.5 12v7M15.5 12v7M18.5 12v5"/>',
    trucco: '<path d="M9 21h6V11H9zM10 11V6.5L14 3v8"/>',
    orale: '<path d="M7.5 4C5.3 4 4 5.8 4 8c0 3 1.2 5.4 2 8 .5 1.8 1 4 2 4s1.4-3 2-5c.3-.9.6-1.2 1-1.2h2c.4 0 .7.3 1 1.2.6 2 1 5 2 5s1.5-2.2 2-4c.8-2.6 2-5 2-8 0-2.2-1.3-4-3.5-4-2 0-2.8 1-4.5 1S9.5 4 7.5 4z"/>',
    casa: '<path d="M8.5 9h6l1.5 3.5V20a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-7.5z"/><path d="M10 9V5.5h4.5L18 3.5M14.5 5.5H18"/>',
    box: '<path d="M4 8 12 4l8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    share: '<path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2zM16 16h2v2h-2z"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    ext: '<path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4"/>'
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k] || I.box}</svg>`;

  /* ---------- Utilità ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const fmtDate = (iso) => new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const num = (n) => Number(n).toLocaleString('it-IT');

  /* ---------- Dati ---------- */
  let META = null, P = [], DOORS = [], TYPES = [], BRANDS_ALL = null;
  const BY = new Map(), CF = new Map(), GROUP = new Map();
  const F = { red: 1, green: 2, blue: 4, yellow: 8, known: 16, inferred: 32, borrowed: 64 };

  async function loadCatalog() {
    const r = await fetch('data/index.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('catalog');
    const j = await r.json();
    META = j.meta; DOORS = META.doors; TYPES = META.types;
    META.brands.list.forEach(b => b.tags.forEach(t => CF.set(t, b)));
    META.groups.list.forEach(g => g.brands.forEach(t => GROUP.set(t, g)));
    const doorName = Object.fromEntries(DOORS.map(d => [d.id, d.name]));
    P = j.p.map((a, rank) => {
      const p = { code: a[0], name: a[1], brand: a[2], btag: a[3], door: a[4], type: a[5], f: a[6], img: a[7], banned: a[8], discussed: a[9], allerg: a[10], generic: a[11], bstate: a[13], rank };
      const t = TYPES[p.type];
      p.hay = ' ' + norm([p.name, p.brand, t && t[1], doorName[p.door], p.generic,
        p.banned.map(i => META.rules.banned[i][0]).join(' '), p.discussed.map(i => META.rules.discussed[i]).join(' '),
        p.allerg.map(i => META.rules.allergens[i]).join(' ')].join(' ')) + ' ';
      p.nameN = ' ' + norm(p.name + ' ' + p.brand) + ' ';
      BY.set(p.code, p);
      return p;
    });
  }
  const imgURL = (p, size = 400) => p.img ? `${META.images[p.img[0]]}${p.img.slice(2)}.${size}.jpg` : '';
  const typeOf = (p) => TYPES[p.type] ? { name: TYPES[p.type][1], use: TYPES[p.type][2] } : null;
  const doorOf = (id) => DOORS.find(d => d.id === id);
  const is = (p, k) => (p.f & F[k]) !== 0;

  /* ---------- Preferiti: "Il mio angolo di benessere" (solo su questo dispositivo) ---------- */
  const FAV_KEY = 'pura.preferiti.v1';
  const FAVS = (() => {
    try { return new Map(JSON.parse(localStorage.getItem(FAV_KEY) || '[]').map(x => [x.c, x.t])); } catch (e) { return new Map(); }
  })();
  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify([...FAVS].map(([c, t]) => ({ c, t })))); } catch (e) { toast('Non riesco a salvare: memoria del browser piena o disattivata.'); }
    updateFavCount();
  }
  function updateFavCount() {
    const el = $('#favCount'); if (!el) return;
    el.textContent = FAVS.size ? num(FAVS.size) : '';
    el.hidden = !FAVS.size;
  }
  function toggleFav(code) {
    const on = !FAVS.has(code);
    if (on) FAVS.set(code, Date.now()); else FAVS.delete(code);
    saveFavs();
    document.querySelectorAll(`[data-fav="${CSS.escape(code)}"]`).forEach(b => paintFav(b, on));
    toast(on ? 'Salvato nel tuo angolo di benessere' : 'Tolto dal tuo angolo di benessere');
  }
  function paintFav(b, on) {
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', on ? 'Togli dal mio angolo' : 'Salva nel mio angolo');
    const t = b.querySelector('.fav-label');
    if (t) t.textContent = on ? 'Nel mio angolo' : 'Salva nel mio angolo';
  }
  const favBtn = (code) => `<button class="fav-btn ${FAVS.has(code) ? 'is-on' : ''}" data-fav="${esc(code)}" aria-pressed="${FAVS.has(code)}" aria-label="${FAVS.has(code) ? 'Togli dal mio angolo' : 'Salva nel mio angolo'}">${svg('heart')}</button>`;

  // Link di trasferimento: codici a barre compressi in base 36 (quelli che iniziano con 0 restano com'erano)
  function packFavs(codes) {
    return '1.' + codes.map(c => /^[1-9]\d*$/.test(c) ? BigInt(c).toString(36) : /^[A-Za-z0-9_-]+$/.test(c) ? '~' + c : '').filter(Boolean).join('.');
  }
  function unpackFavs(str) {
    const parts = String(str || '').split('.');
    if (parts.shift() !== '1') return [];
    return parts.map(x => {
      if (x.startsWith('~')) return x.slice(1);
      if (!/^[0-9a-z]+$/.test(x)) return '';
      let n = 0n; for (const ch of x) n = n * 36n + BigInt(parseInt(ch, 36));
      return n.toString();
    }).filter(Boolean);
  }

  let toastTimer = null;
  function toast(msg) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast glass-strong'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------- Segnalibri ---------- */
  const ORDER = ['red', 'yellow', 'green', 'blue'];
  const LABEL = { red: 'Da evitare', yellow: 'In bilico', green: 'Scelta giusta', blue: 'Ipoallergenico' };
  const ribbons = (p, lg = '') => `<span class="ribbons">${ORDER.filter(k => is(p, k)).map(k => `<i class="rb ${k} ${lg}" title="${LABEL[k]}"></i>`).join('')}</span>`;
  const tagsHTML = (p) => ORDER.filter(k => is(p, k)).map(k => `<span class="tag ${k}"><i class="rb ${k}"></i>${LABEL[k]}</span>`).join('')
    + (is(p, 'known') ? '' : '<span class="tag grey">Ingredienti non disponibili</span>');

  const noImg = `<span class="noimg">${svg('box')}Foto non disponibile</span>`;
  function cardHTML(p) {
    const img = imgURL(p), t = typeOf(p);
    return `<div class="cw"><button class="card" data-code="${esc(p.code)}" aria-label="${esc(p.name)}">
      ${ribbons(p)}
      <span class="card-img">${img ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async">` : noImg}</span>
      <span class="card-body">
        <span class="card-brand">${esc(p.brand || 'Marca non indicata')}</span>
        <span class="card-name">${esc(p.name)}</span>
        ${t ? `<span class="card-type">${esc(t.name)}</span>` : ''}
      </span>
    </button>${favBtn(p.code)}</div>`;
  }

  /* ---------- Liste con filtri e "mostra altri" ---------- */
  const FILTERS = [
    { id: 'all', label: 'Tutti' },
    { id: 'red', label: 'Da evitare', color: 'var(--red)' },
    { id: 'yellow', label: 'In bilico', color: 'var(--yellow)' },
    { id: 'green', label: 'Scelte giuste', color: 'var(--green)' },
    { id: 'blue', label: 'Ipoallergenici', color: 'var(--blue)' }
  ];
  let list = null; // { items, filter, shown, box, emptyMsg }

  function showList(box, items, emptyMsg) {
    list = { items, filter: 'all', shown: STEP, box, emptyMsg };
    drawList();
  }
  function drawList() {
    const { items, filter, shown, box } = list;
    const filtered = filter === 'all' ? items : items.filter(p => is(p, filter));
    const count = (id) => id === 'all' ? items.length : items.filter(p => is(p, id)).length;
    box.innerHTML = `
      <div class="pills" role="group" aria-label="Filtra per segnalibro">
        ${FILTERS.map(f => `<button class="pill ${filter === f.id ? 'is-on' : ''}" data-filter="${f.id}" aria-pressed="${filter === f.id}">${f.color ? `<i class="dot" style="background:${f.color}"></i>` : ''}${f.label}<span class="pill-count">${num(count(f.id))}</span></button>`).join('')}
      </div>
      ${filtered.length ? `<div class="grid">${filtered.slice(0, shown).map(cardHTML).join('')}</div>`
        : `<div class="state"><b>${items.length ? 'Nessun prodotto con questo segnalibro' : 'Nessun risultato'}</b>${items.length ? 'Prova un altro filtro.' : (list.emptyMsg || '')}</div>`}
      ${filtered.length > shown ? `<div class="center"><button class="btn secondary" data-more>Mostra altri · ${num(filtered.length - shown)} rimasti</button></div>` : ''}`;
  }

  /* ---------- Viste ---------- */
  const main = $('#main');
  const doorTile = (d) => `<a class="door" href="#/porta/${d.id}"><span class="door-ico">${svg(d.id)}</span><span><b>${d.name}</b><span class="door-sub">${d.sub}</span><span class="door-count">${num(P.filter(p => p.door === d.id).length)} prodotti</span></span></a>`;
  const legendHTML = () => `
    <div class="legend">
      <div class="legend-card"><span class="ribbons"><i class="rb red lg"></i></span><h3>Da evitare</h3><p>Solo quando è provato: la marca compare nelle liste pubbliche di chi fa test sugli animali (PETA, Cruelty-Free Kitty), oppure il prodotto contiene un ingrediente vietato nei cosmetici dall'Unione Europea. Nella scheda trovi sempre il motivo e la fonte.</p></div>
      <div class="legend-card"><span class="ribbons"><i class="rb yellow lg"></i></span><h3>In bilico</h3><p>Non si può verificare: la marca non compare in nessuna lista pubblica, mancano gli ingredienti, ci sono ingredienti discussi ma ammessi entro certi limiti (es. alcuni parabeni, triclosan, microplastiche), oppure la marca è cruelty-free ma appartiene a un gruppo non certificato.</p></div>
      <div class="legend-card"><span class="ribbons"><i class="rb green lg"></i></span><h3>Scelta giusta</h3><p>Marca certificata cruelty-free (Leaping Bunny o PETA) e nessuno degli ingredienti discussi nella composizione.</p></div>
      <div class="legend-card"><span class="ribbons"><i class="rb blue lg"></i></span><h3>Ipoallergenico</h3><p>Senza profumo, senza i 26 allergeni che l'UE obbliga a dichiarare e senza i conservanti MI e MCI. Nessun prodotto è anallergico al 100%: se hai un'allergia specifica controlla sempre l'etichetta.</p></div>
    </div>`;

  function viewHome() {
    const picks = P.filter(p => is(p, 'green') && !is(p, 'yellow') && p.img).concat(P.filter(p => is(p, 'green') && is(p, 'yellow') && p.img));
    main.innerHTML = `
      <section class="hero">
        <p class="eyebrow">Beauty, cura della persona e casa · ${num(P.length)} prodotti</p>
        <h1 class="h1">Scegli con<br>coscienza.</h1>
        <p class="lead">Scopri cosa c'è dentro i prodotti che usi ogni giorno, quali evitare e le alternative cruelty-free, con il motivo di ogni segnalibro.</p>
      </section>
      <section class="section"><div class="section-head"><h2 class="h2">Le porte</h2></div><div class="doors">${DOORS.map(doorTile).join('')}</div></section>
      <section class="section"><div class="section-head"><h2 class="h2">I segnalibri</h2><a class="muted small" href="#/bollini">Come funzionano</a></div>${legendHTML()}</section>
      <section class="section"><div class="section-head"><div><h2 class="h2">Scelte giuste</h2><p class="muted small" style="margin:6px 0 0">Prodotti con il segnalibro verde, prima quelli di marche indipendenti.</p></div></div><div id="list"></div></section>`;
    showList($('#list'), picks);
  }

  function viewDoor(id) {
    const d = doorOf(id);
    if (!d) return viewHome();
    main.innerHTML = `
      <section class="hero"><p class="eyebrow">Porta</p><h1 class="h1">${d.name}</h1><p class="lead">${d.sub}.</p></section>
      <section class="section" style="margin-top:28px"><div id="list"></div></section>`;
    showList($('#list'), P.filter(p => p.door === id));
  }

  function search(q) {
    const toks = norm(q).split(' ').filter(Boolean);
    if (!toks.length) return [];
    const res = [];
    for (const p of P) {
      let ok = true, score = 0;
      for (const t of toks) {
        if (!p.hay.includes(' ' + t)) { ok = false; break; }
        if (p.nameN.includes(' ' + t)) score += 2;
      }
      if (ok) res.push([score, p]);
    }
    res.sort((a, b) => b[0] - a[0] || a[1].rank - b[1].rank);
    return res.map(x => x[1]);
  }
  function viewSearch(q) {
    main.innerHTML = `
      <section class="hero"><p class="eyebrow">Risultati per</p><h1 class="h1" style="font-size:clamp(30px,5vw,52px)">“${esc(q)}”</h1></section>
      <section class="section" style="margin-top:24px"><div id="list"></div></section>`;
    showList($('#list'), search(q), 'Prova con un\'altra parola: nome, marca, tipo di prodotto o ingrediente (es. "limonene").');
  }

  function allBrands() {
    if (BRANDS_ALL) return BRANDS_ALL;
    const m = new Map();
    for (const p of P) {
      if (!p.btag) continue;
      const b = m.get(p.btag) || { tag: p.btag, name: p.brand.split(',')[0].trim(), n: 0 };
      b.n++; m.set(p.btag, b);
    }
    return (BRANDS_ALL = [...m.values()].sort((a, b) => b.n - a.n));
  }
  function brandRow(b) {
    const cf = CF.get(b.tag), g = GROUP.get(b.tag), t = !cf && META.testers[b.tag];
    const note = cf ? ' · ' + esc(cf.cert) : t ? ' · fa test (' + esc(t[1]) + ')' : ' · non verificata';
    const marks = cf ? (g ? '<i class="rb yellow"></i>' : '') + '<i class="rb green"></i>' : t ? '<i class="rb red"></i>' : '<i class="rb yellow"></i>';
    return `<a class="brand" href="#/marca/${esc(b.tag)}"><span><b>${esc(cf ? cf.name : b.name)}</b><small>${num(b.n)} prodotti${note}</small></span><span class="ribbons" style="position:static">${marks}</span></a>`;
  }
  function viewBrands() {
    const all = allBrands();
    const verified = META.brands.list.map(b => all.find(x => b.tags.includes(x.tag)) || { tag: b.tags[0], name: b.name, n: 0 });
    main.innerHTML = `
      <section class="hero"><p class="eyebrow">Esplora</p><h1 class="h1">Marche</h1>
        <p class="lead">${num(all.length)} marche nel catalogo. Scrivi per filtrarle, oppure parti da quelle cruelty-free verificate.</p>
        <div class="brand-form"><input class="field" id="brandQ" placeholder="Nome della marca, es. Nivea" autocomplete="off"></div>
      </section>
      <section class="section" id="verifiedSec"><div class="section-head"><div><h2 class="h2">Cruelty-free verificate</h2><p class="muted small" style="margin:6px 0 0">Ultimo controllo: ${esc(META.brands.checked)}. Il giallo indica un gruppo non certificato per tutte le sue marche.</p></div></div>
        <div class="brands">${verified.map(brandRow).join('')}</div></section>
      <section class="section"><div class="section-head"><h2 class="h2" id="allTitle">Tutte le marche</h2></div><div class="brands" id="allBrands"></div></section>`;
    const box = $('#allBrands'), input = $('#brandQ');
    const draw = () => {
      const q = norm(input.value);
      const res = q ? all.filter(b => norm(b.name).includes(q) || b.tag.includes(q.replace(/ /g, '-'))) : all;
      $('#verifiedSec').hidden = !!q;
      $('#allTitle').textContent = q ? `${num(res.length)} marche trovate` : 'Tutte le marche';
      box.innerHTML = res.slice(0, 120).map(brandRow).join('') || '<p class="muted">Nessuna marca con questo nome.</p>';
    };
    input.addEventListener('input', draw);
    draw();
  }

  function viewBrand(tag) {
    const cf = CF.get(tag), g = GROUP.get(tag), tst = !cf && META.testers[tag];
    const items = P.filter(p => p.btag === tag);
    const title = cf ? cf.name : (items[0] ? items[0].brand.split(',')[0] : tag.replace(/-/g, ' '));
    main.innerHTML = `
      <section class="hero"><p class="eyebrow">Marca</p><h1 class="h1">${esc(title)}</h1>
        <p class="lead">${cf ? `Cruelty-free certificata <b>${esc(cf.cert)}</b> · <a href="${esc(cf.url)}" target="_blank" rel="noopener" style="text-decoration:underline">fonte</a>` : tst ? `Compare nella lista <b>${esc(tst[1])}</b> delle aziende che fanno test sugli animali · <a href="${esc(tst[2])}" target="_blank" rel="noopener" style="text-decoration:underline">fonte</a>` : 'Non compare in nessuna delle liste pubbliche che abbiamo consultato (né cruelty-free, né di chi fa test): per questo è in bilico.'}
        ${g ? `<br>Appartiene al gruppo <b>${esc(g.group)}</b>, non certificato cruelty-free per tutte le sue marche · <a href="${esc(g.url)}" target="_blank" rel="noopener" style="text-decoration:underline">fonte</a>` : ''}</p></section>
      <section class="section" style="margin-top:24px"><div id="list"></div></section>`;
    showList($('#list'), items);
  }

  async function viewLegend() {
    main.innerHTML = `
      <section class="hero"><p class="eyebrow">Guida</p><h1 class="h1">Come leggere<br>i segnalibri</h1>
        <p class="lead">Rosso solo quando è provato, giallo quando non si può verificare. Un prodotto può avere più segnalibri insieme: per esempio giallo e verde, oppure rosso e blu.</p></section>
      <section class="section">${legendHTML()}</section>
      <section class="section"><div class="block">
        <h3>Da dove vengono i dati</h3>
        <p>Foto, ingredienti, categorie e negozi vengono da <a href="https://world.openbeautyfacts.org" target="_blank" rel="noopener" style="text-decoration:underline">Open Beauty Facts</a> e <a href="https://world.openproductsfacts.org" target="_blank" rel="noopener" style="text-decoration:underline">Open Products Facts</a>, database aperti e collaborativi: alcuni prodotti possono avere dati incompleti. Il catalogo si aggiorna da solo ogni notte. Quando un prodotto non ha una categoria, il tipo viene stimato dal nome; quando non ha ingredienti, li prendiamo da un prodotto identico (stessa marca e stesso nome), e lo scriviamo nella scheda.</p>
        <p style="margin-top:10px"><b>Test sugli animali.</b> Marche cruelty-free: certificazioni Leaping Bunny e PETA. Marche che fanno test: lista PETA <a href="https://crueltyfree.peta.org/companies-do-test/" target="_blank" rel="noopener" style="text-decoration:underline">Companies That Do Test</a> e lista <a href="https://www.crueltyfreekitty.com/companies-that-test-on-animals/" target="_blank" rel="noopener" style="text-decoration:underline">Cruelty-Free Kitty</a>. Ultimo controllo ${esc(META.testers_checked)}. Una marca che non compare in nessuna lista è gialla: non vuol dire che faccia test, vuol dire che non si può verificare.</p>
        <p style="margin-top:10px"><b>Ingredienti.</b> Rosso solo per quelli vietati nei cosmetici dal diritto UE (Regolamenti 358/2014, 2017/1410, 2021/1902 e altri, con il link nella scheda). Giallo per quelli ammessi con limiti o in revisione scientifica (comitato SCCS della Commissione Europea): la concentrazione non è scritta in etichetta, quindi non si può verificare se il prodotto li supera.</p>
      </div></section>
      <section class="section" id="reportSec"></section>`;
    try {
      const r = await (await fetch('data/report.json', { cache: 'no-cache' })).json();
      if (!$('#reportSec')) return;
      $('#reportSec').innerHTML = `<div class="block"><h3>Ultimo aggiornamento · ${esc(fmtDate(r.updated))}</h3>
        <p>${num(r.total)} prodotti nel catalogo${r.first_run ? '.' : `: ${num(r.new)} nuovi, ${num(r.removed)} tolti, ${num(r.moved)} spostati di porta rispetto al giro precedente.`}</p>
        <p class="source" style="margin-top:10px">Marche più presenti non ancora verificate: ${r.brands_to_verify.slice(0, 15).map(b => esc(b[0])).join(', ')}.</p></div>`;
    } catch (e) { /* il rapporto è facoltativo */ }
  }

  /* ---------- Il mio angolo di benessere ---------- */
  const favProducts = () => [...FAVS].sort((a, b) => b[1] - a[1]).map(([c]) => BY.get(c)).filter(Boolean);
  function viewCorner() {
    const favs = favProducts(), missing = FAVS.size - favs.length;
    const thumbs = (list) => list.filter(p => p.img).slice(0, 3).map(p => `<img src="${esc(imgURL(p, 200))}" alt="" loading="lazy">`).join('');
    main.innerHTML = `
      <section class="hero"><p class="eyebrow">La tua stanza</p><h1 class="h1">Il mio angolo<br>di benessere</h1>
        <p class="lead">I prodotti che hai salvato con il cuore, divisi per porta. Restano solo su questo dispositivo: nessun account, nessun dato inviato a nessuno.</p>
        <div class="hero-actions">${FAVS.size ? `<button class="btn" data-transfer>${svg('qr')}Porta su un altro dispositivo</button>` : ''}</div></section>
      ${FAVS.size ? `<section class="section"><div class="section-head"><h2 class="h2">Le porte</h2><p class="muted small">${num(favs.length)} prodotti salvati</p></div>
        <div class="doors">${DOORS.map(d => { const inD = favs.filter(p => p.door === d.id); return `<a class="door room ${inD.length ? '' : 'is-empty'}" href="#/angolo/${d.id}"><span class="door-ico">${svg(d.id)}</span><span class="room-thumbs">${thumbs(inD)}</span><span><b>${d.name}</b><span class="door-count">${inD.length ? num(inD.length) + (inD.length === 1 ? ' prodotto' : ' prodotti') : 'Ancora vuota'}</span></span></a>`; }).join('')}</div></section>
        ${missing > 0 ? `<section class="section"><div class="block"><p>${num(missing)} ${missing === 1 ? 'prodotto salvato non è' : 'prodotti salvati non sono'} più nel catalogo (il database li ha tolti o cambiati).</p><div style="margin-top:12px"><button class="btn secondary" data-clean>Toglili dal mio angolo</button></div></div></section>` : ''}
        <section class="section"><div class="section-head"><h2 class="h2">Salvati di recente</h2></div><div id="list"></div></section>`
      : `<section class="section"><div class="state empty-room">${svg('heart')}<b>Il tuo angolo è ancora vuoto</b>Tocca il cuore su un prodotto per salvarlo qui. Lo ritroverai nella sua porta: Viso, Corpo, Capelli, Trucco, Igiene orale o Casa.<div class="center"><a class="btn" href="#/">Inizia a esplorare</a></div></div></section>`}`;
    if (FAVS.size) showList($('#list'), favs);
  }
  function viewCornerDoor(id) {
    const d = doorOf(id);
    if (!d) return viewCorner();
    const favs = favProducts().filter(p => p.door === id);
    main.innerHTML = `
      <section class="hero"><a class="back" href="#/angolo">${svg('back')}Il mio angolo di benessere</a><h1 class="h1">${d.name}</h1>
        <p class="lead">${favs.length ? `${num(favs.length)} ${favs.length === 1 ? 'prodotto salvato' : 'prodotti salvati'} in questa porta.` : 'Questa porta è ancora vuota.'}</p></section>
      <section class="section" style="margin-top:24px"><div id="list"></div></section>`;
    showList($('#list'), favs, `Tocca il cuore sui prodotti della porta <a href="#/porta/${d.id}" style="text-decoration:underline">${d.name}</a> per salvarli qui.`);
  }
  function viewImport(data) {
    const codes = [...new Set(unpackFavs(data))];
    const found = codes.map(c => BY.get(c)).filter(Boolean);
    const fresh = found.filter(p => !FAVS.has(p.code));
    main.innerHTML = `
      <section class="hero"><p class="eyebrow">Da un altro dispositivo</p><h1 class="h1">Preferiti in arrivo</h1>
        <p class="lead">${found.length ? `Questo link contiene ${num(found.length)} ${found.length === 1 ? 'prodotto' : 'prodotti'}: ${num(fresh.length)} ${fresh.length === 1 ? 'nuovo' : 'nuovi'} per questo dispositivo${found.length - fresh.length ? `, ${num(found.length - fresh.length)} già nel tuo angolo` : ''}.` : 'Questo link non contiene prodotti che conosciamo. Forse è incompleto: prova a rigenerare il QR sull\'altro dispositivo.'}</p>
        ${fresh.length ? `<div class="hero-actions"><button class="btn" data-import="${esc(fresh.map(p => p.code).join(','))}">${svg('heart')}Aggiungi al mio angolo</button><a class="btn secondary" href="#/">Annulla</a></div>` : `<div class="hero-actions"><a class="btn secondary" href="#/angolo">Vai al mio angolo</a></div>`}
      </section>
      ${found.length ? '<section class="section"><div id="list"></div></section>' : ''}`;
    if (found.length) showList($('#list'), found);
  }

  /* ---------- Trasferimento con QR ---------- */
  function openTransfer(push = true) {
    const codes = [...FAVS].sort((a, b) => b[1] - a[1]).map(([c]) => c);
    const link = location.origin + location.pathname + '#/importa/' + packFavs(codes);
    const qr = window.PuraQR && PuraQR.svg(link);
    const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
    sheetCode = '__transfer';
    sheet.innerHTML = `
      <button class="sheet-close" data-close aria-label="Chiudi"><svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg></button>
      <div class="transfer">
        <p class="eyebrow">Il mio angolo di benessere</p>
        <h2 class="sheet-title" id="sheetTitle">Porta i preferiti su un altro dispositivo</h2>
        <p class="muted">Inquadra il codice con la fotocamera dell'altro dispositivo: si apre Pura e ti chiede se aggiungere i ${num(codes.length)} preferiti. Niente account e niente server: i preferiti viaggiano solo dentro il link.</p>
        ${qr ? `<div class="qr-box">${qr}</div>` : '<div class="block"><p>Hai troppi preferiti per un solo codice QR: usa il link qui sotto.</p></div>'}
        ${local ? '<p class="small warn">Stai usando la versione sul Mac (localhost): il codice funzionerà sugli altri dispositivi quando Pura sarà online.</p>' : ''}
        <div class="transfer-actions">
          <button class="btn" data-copy="${esc(link)}">${svg('copy')}Copia link</button>
          ${navigator.share ? `<button class="btn secondary" data-share="${esc(link)}">${svg('share')}Condividi</button>` : ''}
        </div>
        <p class="source">Chi ha il link vede i prodotti che hai salvato: mandalo solo ai tuoi dispositivi.</p>
      </div>`;
    sheetWrap.hidden = false; document.body.classList.add('lock');
    sheet.scrollTop = 0;
    if (push && !sheetOpen) history.pushState({ sheet: '__transfer' }, '');
    sheetOpen = true;
    $('.sheet-close', sheet).focus({ preventScroll: true });
  }

  /* ---------- Router ---------- */
  function render() {
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    const route = parts[0], arg = decodeURIComponent(parts.slice(1).join('/'));
    setActiveNav(route === 'porta' ? 'porta-' + arg : route === 'importa' ? 'angolo' : route || 'home');
    closeMenu();
    window.scrollTo({ top: 0 });
    if (route === 'porta') viewDoor(arg);
    else if (route === 'cerca' && arg) viewSearch(arg);
    else if (route === 'marche') viewBrands();
    else if (route === 'marca' && arg) viewBrand(arg);
    else if (route === 'bollini') viewLegend();
    else if (route === 'angolo') arg ? viewCornerDoor(arg) : viewCorner();
    else if (route === 'importa') viewImport(arg);
    else viewHome();
    setSpinner(false);
  }
  function setActiveNav(key) {
    document.querySelectorAll('.nav-item[data-nav]').forEach(a => a.classList.toggle('is-active', a.dataset.nav === key));
  }

  /* ---------- Menu ---------- */
  const sidebar = $('#sidebar'), scrim = $('#scrim'), menuBtn = $('#menuBtn');
  function openMenu() { sidebar.classList.add('open'); scrim.hidden = false; menuBtn.setAttribute('aria-expanded', 'true'); }
  function closeMenu() { sidebar.classList.remove('open'); scrim.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); }
  menuBtn.addEventListener('click', () => sidebar.classList.contains('open') ? closeMenu() : openMenu());
  scrim.addEventListener('click', closeMenu);

  /* ---------- Ricerca: aspetta 1 secondo dopo l'ultima lettera ---------- */
  const q = $('#q'), qClear = $('#qClear');
  let timer = null;
  function setSpinner(on) { $('#searchSpinner').hidden = !on; }
  function goSearch(value) {
    const v = value.trim();
    const onSearch = location.hash.startsWith('#/cerca/');
    if (!v) { if (onSearch) location.hash = '#/'; setSpinner(false); return; }
    const target = '#/cerca/' + encodeURIComponent(v);
    if (location.hash === target) { setSpinner(false); return; }
    if (onSearch) { history.replaceState(null, '', target); render(); } else location.hash = target;
  }
  q.addEventListener('input', () => {
    qClear.hidden = !q.value;
    clearTimeout(timer);
    setSpinner(!!q.value.trim());
    timer = setTimeout(() => goSearch(q.value), SEARCH_DELAY);
  });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(timer); goSearch(q.value); q.blur(); } });
  qClear.addEventListener('click', () => { q.value = ''; qClear.hidden = true; clearTimeout(timer); goSearch(''); q.focus(); });

  /* ---------- Scheda prodotto ---------- */
  const sheetWrap = $('#sheetWrap'), sheet = $('#sheet');
  let sheetOpen = false, sheetCode = null;
  const shardCache = new Map();
  function detail(code) {
    const k = code.slice(-2).padStart(2, '0');
    if (!shardCache.has(k)) shardCache.set(k, fetch(`data/p/${k}.json`).then(r => r.json()).catch(() => ({})));
    return shardCache.get(k).then(s => s[code] || null);
  }

  function reasonsHTML(p) {
    const out = [], cf = CF.get(p.btag) || null, g = cf ? GROUP.get(p.btag) : null, t = META.testers[p.btag];
    if (p.bstate === 'c') out.push(`<li class="g">Marca cruelty-free certificata ${esc(cf.cert)} · <a href="${esc(cf.url)}" target="_blank" rel="noopener">fonte</a></li>`);
    else if (p.bstate === 't' && t) out.push(`<li class="r">${esc(t[0])} compare nella lista ${esc(t[1])} delle aziende che fanno test sugli animali · <a href="${esc(t[2])}" target="_blank" rel="noopener">fonte</a></li>`);
    else if (p.bstate === 'u') out.push('<li class="y">Test sugli animali non verificabile: la marca non compare nelle liste pubbliche che abbiamo consultato (né cruelty-free, né di chi fa test).</li>');
    else out.push('<li class="y">Marca non indicata nel database: non possiamo verificare i test sugli animali.</li>');
    if (g) out.push(`<li class="y">Appartiene al gruppo ${esc(g.group)}, che non è certificato cruelty-free per tutte le sue marche · <a href="${esc(g.url)}" target="_blank" rel="noopener">fonte</a></li>`);
    if (!is(p, 'known')) out.push('<li class="y">Ingredienti non disponibili: non possiamo verificare se è dannoso.</li>');
    else {
      p.banned.forEach(i => { const r = META.rules.banned[i]; out.push(`<li class="r">Contiene ${esc(r[0])} · <a href="${esc(r[1])}" target="_blank" rel="noopener">fonte</a></li>`); });
      if (p.banned.length) out.push('<li class="n">La composizione nel database potrebbe essere precedente al divieto: controlla l\'etichetta del prodotto che hai in mano.</li>');
      if (p.discussed.length) out.push(`<li class="y">Ingredienti discussi ma ammessi entro certi limiti: ${p.discussed.map(i => esc(META.rules.discussed[i])).join('; ')}.</li>`);
      if (!p.banned.length && !p.discussed.length) out.push('<li class="g">Nessun ingrediente vietato o discusso tra quelli che controlliamo.</li>');
      const al = p.allerg.map(i => META.rules.allergens[i]);
      if (al.length) out.push(`<li class="n">Non ipoallergenico, contiene: ${al.slice(0, 8).map(esc).join(', ')}${al.length > 8 ? ` e altri ${al.length - 8}` : ''}.</li>`);
      else out.push('<li class="b">Senza profumo, senza i 26 allergeni UE e senza MI/MCI.</li>');
    }
    return out.join('');
  }

  function storesHTML(p, d) {
    const parts = [];
    if (d && d.st) parts.push(`<p><b>Segnalato dagli utenti:</b> ${esc(d.st)}</p>`);
    if (d && d.co && d.co.length) parts.push(`<p class="muted" style="margin-top:6px">Venduto in: ${d.co.map(esc).join(', ')}</p>`);
    if (!parts.length) parts.push('<p class="muted">Nessun negozio segnalato nel database per questo prodotto.</p>');
    const chains = META.stores.filter(s => s.doors.includes(p.door));
    const query = `${p.brand.split(',')[0]} ${p.name}`.trim();
    parts.push(`<p class="small muted" style="margin:14px 0 8px">Cerca il prodotto sul sito delle catene:</p>
      <div class="store-links">${chains.map(s => `<a class="store" target="_blank" rel="noopener" href="https://www.google.com/search?${new URLSearchParams({ q: `${query} site:${s.site}` })}">${esc(s.name)}${svg('ext')}</a>`).join('')}</div>
      <p class="source" style="margin-top:10px">I bottoni aprono una ricerca: non garantiscono che il prodotto sia disponibile.</p>`);
    return parts.join('');
  }

  function alternatives(p) {
    const ok = (x) => x.code !== p.code && is(x, 'green') && x.img;
    let alts = p.type >= 0 ? P.filter(x => x.type === p.type && ok(x)) : [];
    if (alts.length < 4) alts = alts.concat(P.filter(x => x.door === p.door && x.type !== p.type && ok(x)));
    alts.sort((a, b) => (is(a, 'yellow') - is(b, 'yellow')) || (is(b, 'blue') - is(a, 'blue')) || a.rank - b.rank);
    return alts.slice(0, 12);
  }

  async function openProduct(code, push = true) {
    const p = BY.get(code); if (!p) return;
    const t = typeOf(p), door = doorOf(p.door), img = imgURL(p);
    const alts = alternatives(p);
    sheetCode = code;
    sheet.innerHTML = `
      <button class="sheet-close" data-close aria-label="Chiudi"><svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg></button>
      <div class="sheet-top">
        <div class="sheet-media">${ribbons(p, 'lg')}${img ? `<img src="${esc(img)}" alt="${esc(p.name)}">` : noImg}</div>
        <div class="sheet-info">
          <div class="sheet-brand">${p.brand ? `<button data-brand="${esc(p.btag)}">${esc(p.brand)}</button>` : 'Marca non indicata'}</div>
          <h2 class="sheet-title" id="sheetTitle">${esc(p.name)}</h2>
          <div class="muted small" id="sheetMeta">${[t && t.name, door && door.name].filter(Boolean).map(esc).join(' · ')}</div>
          <div class="tags">${tagsHTML(p)}</div>
          <div><button class="fav-wide ${FAVS.has(p.code) ? 'is-on' : ''}" data-fav="${esc(p.code)}" aria-pressed="${FAVS.has(p.code)}">${svg('heart')}<span class="fav-label">${FAVS.has(p.code) ? 'Nel mio angolo' : 'Salva nel mio angolo'}</span></button></div>
          <div class="block" style="margin-top:6px"><h3>Perché questi segnalibri</h3><ul class="reasons">${reasonsHTML(p)}</ul></div>
        </div>
      </div>
      <div class="sheet-body">
        <div class="block"><h3>A cosa serve</h3><p>${esc(t ? t.use : 'Tipo di prodotto non indicato nel database.')}</p>${is(p, 'inferred') ? '<p class="source" style="margin-top:6px">Tipo di prodotto stimato dal nome: il database non indica la categoria.</p>' : ''}</div>
        <div class="block" id="descBlock"><h3>Descrizione</h3><p class="muted">Carico…</p></div>
        <div class="block" id="inciBlock"><h3>Composizione</h3><p class="muted">Carico…</p></div>
        <div class="block" id="storeBlock"><h3>Dove trovarlo</h3><p class="muted">Carico…</p></div>
        <div class="block"><h3>${is(p, 'red') ? 'Alternative consigliate' : 'Altre scelte giuste'}</h3>
          ${alts.length ? `<div class="alt-row">${alts.map(cardHTML).join('')}</div>` : '<p class="muted">Non abbiamo ancora alternative verificate in questa categoria: la lista delle marche cruelty-free crescerà.</p>'}</div>
        <p class="source" id="sourceLine"></p>
      </div>`;
    sheetWrap.hidden = false; document.body.classList.add('lock');
    sheet.scrollTop = 0;
    if (push && !sheetOpen) history.pushState({ sheet: code }, '');
    else if (push) history.replaceState({ sheet: code }, '');
    sheetOpen = true;
    $('.sheet-close', sheet).focus({ preventScroll: true });

    const d = await detail(code);
    if (!sheetOpen || sheetCode !== code) return;
    if (d && d.q) $('#sheetMeta').textContent += ' · ' + d.q;
    const desc = d && d.g;
    $('#descBlock').innerHTML = `<h3>Descrizione</h3><p>${desc ? esc(desc) : `${esc(t ? t.name : 'Prodotto')}${p.brand ? ' di ' + esc(p.brand) : ''}${d && d.q ? ', formato ' + esc(d.q) : ''}.`}</p>${desc ? '' : '<p class="source" style="margin-top:6px">Descrizione ricavata dal tipo di prodotto: il database non ne ha una.</p>'}`;
    const inci = (d && d.i) || [];
    $('#inciBlock').innerHTML = `<h3>Composizione</h3>${inci.length ? `<div class="inci">${inci.map(i => `<span class="${i[1] || ''}">${esc(i[0])}</span>`).join('')}</div>
      <p class="source" style="margin-top:12px"><span style="color:#c4261d;font-weight:600">Rosso</span> = vietato nell'UE · <span style="color:#8a6a00;font-weight:600">Giallo</span> = discusso · <span style="color:#0058b8;font-weight:600">Blu</span> = allergene comune${d.bw ? ` · Ingredienti presi da un prodotto identico (stessa marca e stesso nome, codice ${esc(d.bw)})` : ''}</p>`
      : '<p class="muted">Ingredienti non disponibili nel database.</p>'}`;
    $('#storeBlock').innerHTML = `<h3>Dove trovarlo</h3>${storesHTML(p, d)}`;
    const src = (d && d.s) || (p.img && p.img[0]) || 'b';
    $('#sourceLine').innerHTML = `Dati: <a href="${esc(META.product_url[src] + p.code)}" target="_blank" rel="noopener">${src === 'p' ? 'Open Products Facts' : 'Open Beauty Facts'}</a> (ODbL), foto CC BY-SA. Codice ${esc(p.code)}. Catalogo aggiornato il ${esc(fmtDate(META.updated))}.`;
  }
  function hideSheet() { sheetWrap.hidden = true; document.body.classList.remove('lock'); sheetOpen = false; sheetCode = null; }
  function closeSheet() { if (history.state && history.state.sheet) history.back(); else hideSheet(); }
  window.addEventListener('popstate', (e) => {
    if (e.state && e.state.sheet) { if (e.state.sheet === '__transfer') openTransfer(false); else openProduct(e.state.sheet, false); }
    else if (sheetOpen) hideSheet();
  });

  /* ---------- Click globali ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-fav],[data-code],[data-filter],[data-more],[data-close],[data-brand],[data-retry],[data-transfer],[data-copy],[data-share],[data-import],[data-clean]');
    if (!t) return;
    if (t.dataset.fav) { toggleFav(t.dataset.fav); if (location.hash.startsWith('#/angolo') && !sheetOpen) render(); return; }
    if (t.hasAttribute('data-transfer')) { openTransfer(); return; }
    if (t.dataset.copy) {
      const done = () => toast('Link copiato');
      if (navigator.clipboard) navigator.clipboard.writeText(t.dataset.copy).then(done, () => toast('Copia non riuscita: tieni premuto il link per copiarlo.'));
      return;
    }
    if (t.dataset.share) { navigator.share({ title: 'Il mio angolo di benessere · Pura', url: t.dataset.share }).catch(() => {}); return; }
    if (t.dataset.import) {
      const now = Date.now();
      t.dataset.import.split(',').forEach((c, i) => { if (!FAVS.has(c)) FAVS.set(c, now - i); });
      saveFavs(); toast('Preferiti aggiunti al tuo angolo');
      history.replaceState(null, '', '#/angolo'); render(); return;
    }
    if (t.hasAttribute('data-clean')) { [...FAVS.keys()].forEach(c => { if (!BY.has(c)) FAVS.delete(c); }); saveFavs(); render(); return; }
    if (t.dataset.code) { openProduct(t.dataset.code); return; }
    if (t.dataset.filter) { list.filter = t.dataset.filter; list.shown = STEP; drawList(); return; }
    if (t.hasAttribute('data-more')) { list.shown += STEP; drawList(); return; }
    if (t.hasAttribute('data-close')) { closeSheet(); return; }
    if (t.dataset.brand) { hideSheet(); location.hash = '#/marca/' + t.dataset.brand; return; }
    if (t.hasAttribute('data-retry')) location.reload();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (sheetOpen) closeSheet(); else closeMenu(); }
  });
  document.addEventListener('error', (e) => {
    if (e.target.tagName === 'IMG' && e.target.closest('.card-img,.sheet-media')) e.target.outerHTML = noImg;
  }, true);

  /* ---------- Avvio ---------- */
  main.innerHTML = '<div class="state"><span class="search-spinner" style="display:inline-block;width:28px;height:28px"></span><b style="margin-top:14px">Apro il catalogo…</b></div>';
  loadCatalog().then(() => {
    $('#navDoors').innerHTML = DOORS.map(d => `<a href="#/porta/${d.id}" data-nav="porta-${d.id}" class="nav-item"><span class="nav-ico">${svg(d.id)}</span>${d.name}</a>`).join('');
    updateFavCount();
    $('#updated').textContent = 'Catalogo aggiornato il ' + fmtDate(META.updated) + '.';
    if (location.hash.startsWith('#/cerca/')) { q.value = decodeURIComponent(location.hash.slice(8)); qClear.hidden = false; }
    window.addEventListener('hashchange', render);
    render();
  }).catch(() => {
    main.innerHTML = '<div class="state"><b>Non riesco ad aprire il catalogo</b>Controlla la connessione e riprova.<div class="center"><button class="btn secondary" data-retry>Riprova</button></div></div>';
  });
})();
