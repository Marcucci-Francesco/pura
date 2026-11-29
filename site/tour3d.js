/* Pura · motore comune dei tour 3D (Three.js): interfaccia, luci, texture, tappe, punti cliccabili e schede.
   Ogni porta passa una "scena" (scene-*.js) che disegna il suo modello e dice tappe e punti. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Texture fotografiche CC0 da Poly Haven (vedi textures/LICENZA.txt)
const TEX_FILES = ['parquet', 'piastrelle', 'piastrelle_normal', 'legno', 'intonaco', 'prato', 'lino'];

export const COL = {
  wall: 0xf2efe8, slab: 0xf7f6f2, wood: 0xd6b48a, woodDark: 0x9c7552, tile: 0xd5dbe0, tileWarm: 0xe0d7ca,
  dark: 0x3a3a3c, mid: 0x8e8e93, metal: 0xc7cacf, white: 0xffffff, green: 0x34c759, greenDark: 0x248a3d,
  leaf: 0x5fbf72, leaf2: 0x3f9f55, lawn: 0xb5d9a2, path: 0xe6dfd3, roof: 0x55565b, glass: 0xcfe8ff,
  fabric: 0xe8efe4, duvet: 0xcfe6d3, pillow: 0xffffff, terracotta: 0xd9a07b, soil: 0x8a6a52, flower1: 0xf4a6b8,
  flower2: 0xffd66b, flower3: 0xffffff, rug: 0x9fd1ad, bottleA: 0x8fd3a0, bottleB: 0xa8cff0, bottleC: 0xf2d38b
};
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function mountTour(container, data, cfg, { onExit } = {}) {
  const isTouch = matchMedia('(pointer: coarse)').matches;
  const rooms = data.rooms, zones = data.zones;
  const zoneById = Object.fromEntries(zones.map(z => [z.id, z]));

  /* ---------- Interfaccia sopra la scena ---------- */
  container.innerHTML = `
    <canvas class="scene-canvas" aria-label="${esc(cfg.title)} in 3D"></canvas>
    <div class="scene-pins" aria-live="polite"></div>
    <button class="scene-back glass-strong" data-exit><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>Porte</button>
    <div class="scene-title glass-strong"><span class="scene-door">${esc(cfg.title)}</span><span class="scene-room" id="sceneRoom"></span></div>
    <div class="scene-loading" id="sceneLoading"><span class="search-spinner" style="display:inline-block;width:26px;height:26px"></span><b>${esc(cfg.loading || "Preparo il modello…")}</b></div>
    <div class="tour-bar glass-strong">
      <div class="tour-text"><p class="eyebrow" id="tourStep"></p><h2 id="tourName"></h2><p id="tourIntro"></p></div>
      <div class="tour-zones" id="tourZones"></div>
      <div class="tour-nav">
        <button class="tour-btn" data-prev aria-label="Tappa precedente"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
        <div class="tour-dots" role="tablist"></div>
        <button class="tour-btn tour-next" data-next><span id="nextLabel">Avanti</span><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
      </div>
      <p class="tour-hint">${isTouch ? 'Trascina per guardarti intorno · tocca i punti verdi' : 'Trascina per guardarti intorno · clicca i punti verdi'}</p>
    </div>
    <aside class="zone-panel glass-strong" id="zonePanel" hidden aria-modal="false" role="dialog" aria-labelledby="zoneTitle"></aside>`;
  const canvas = container.querySelector('canvas');
  const pinsEl = container.querySelector('.scene-pins');
  const dotsEl = container.querySelector('.tour-dots');
  const panel = container.querySelector('#zonePanel');

  /* ---------- Motore 3D ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouch ? 2 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const loader = new THREE.TextureLoader();
  const TEX = Object.fromEntries(await Promise.all(TEX_FILES.map(async n => {
    const t = await loader.loadAsync(`textures/${n}.jpg?v=1`).catch(() => null);
    if (t) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      if (!n.endsWith('_normal')) t.colorSpace = THREE.SRGBColorSpace;
    }
    return [n, t];
  })));
  const texMats = [];
  // materiale con texture ripetuta in base alla misura (rx, ry = quante volte si ripete)
  function texMat(name, rx, ry, color = 0xffffff, rough = 0.8, normal) {
    const base = TEX[name];
    if (!base) return mat(color, { rough });
    const map = base.clone(); map.repeat.set(Math.max(0.3, rx), Math.max(0.3, ry)); map.needsUpdate = true;
    const o = { map, color, roughness: rough };
    if (normal && TEX[normal]) { const n = TEX[normal].clone(); n.repeat.copy(map.repeat); n.needsUpdate = true; o.normalMap = n; o.normalScale = new THREE.Vector2(0.6, 0.6); }
    const m = new THREE.MeshStandardMaterial(o);
    texMats.push(m);
    return m;
  }

  // texture usata solo come rilievo (il colore resta pulito)
  // piastrelle: colore pulito + solo il rilievo delle fughe (normal map)
  function tileMat(rx, ry, color, rough = 0.35) {
    const base = TEX.piastrelle_normal;
    if (!base) return mat(color, { rough });
    const n = base.clone(); n.repeat.set(rx, ry); n.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, normalMap: n, normalScale: new THREE.Vector2(1.1, 1.1) });
    m.userData.bump = n; texMats.push(m);
    return m;
  }
  function bumpMat(name, rx, ry, color, rough, scale) {
    const base = TEX[name];
    if (!base) return mat(color, { rough });
    const b = base.clone(); b.repeat.set(Math.max(0.3, rx), Math.max(0.3, ry)); b.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, bumpMap: b, bumpScale: scale });
    m.userData.bump = b; texMats.push(m);
    return m;
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(cfg.background ?? 0xedf1ea);
  scene.fog = new THREE.Fog(cfg.background ?? 0xedf1ea, cfg.fog?.[0] ?? 40, cfg.fog?.[1] ?? 80);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = cfg.env ?? 1;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  // Ombre morbide negli angoli (ambient occlusion): solo su computer, sul telefono peserebbe troppo
  let composer = null, gtao = null;
  if (!isTouch && !/noao/.test(location.search)) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, 800, 600);
    gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 });
    gtao.blendIntensity = 0.85;
    composer.addPass(gtao);
    composer.addPass(new OutputPass());
  }
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.6;
  controls.maxPolarAngle = Math.PI * (cfg.polar?.[1] ?? 0.44);
  controls.minPolarAngle = Math.PI * (cfg.polar?.[0] ?? 0.12);
  if (cfg.zoom) { controls.minDistance = cfg.zoom[0]; controls.maxDistance = cfg.zoom[1]; }

  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9d8c0, 0.4));
  const sun = new THREE.DirectionalLight(0xfff1df, 2.6);
  sun.position.set(...(cfg.sun || [12, 22, 14]));
  sun.castShadow = true;
  sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
  const SB = cfg.shadow ?? 22;
  Object.assign(sun.shadow.camera, { left: -SB, right: SB, top: SB, bottom: -SB, near: 1, far: 70 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun);

  /* ---------- Mattoncini per costruire ---------- */
  const mats = new Map();
  const mat = (color, o = {}) => {
    const key = color + JSON.stringify(o);
    if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.82, metalness: o.metal ?? 0, flatShading: !!o.flat, transparent: !!o.opacity, opacity: o.opacity ?? 1, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissiveIntensity ?? 0 }));
    return mats.get(key);
  };
  const world = new THREE.Group(); scene.add(world);

  function add(mesh, parent = world, { cast = true, receive = true } = {}) {
    mesh.castShadow = cast; mesh.receiveShadow = receive; parent.add(mesh); return mesh;
  }
  function box(w, h, d, color, x, y, z, o = {}) {
    const r = Math.min(o.r ?? 0.03, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002);
    const g = r > 0.004 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
    let material = o.m;
    if (!material && !o.plain) {
      const big = Math.max(w, d) / 1.2, small = Math.max(h, Math.min(w, d)) / 1.2;
      if (color === COL.wood) material = texMat('legno', big, small, 0xffffff, 0.7);
      else if (color === COL.woodDark) material = texMat('legno', big, small, 0x8d6b4f, 0.7);
      else if (color === COL.duvet || color === COL.rug) material = bumpMat('lino', big * 2, small * 2, color, 0.95, 0.5);
    }
    const m = new THREE.Mesh(g, material || mat(color, o));
    m.position.set(x, y, z);
    if (o.ry) m.rotation.y = o.ry;
    return add(m, o.parent || world, o);
  }
  function cyl(rt, rb, h, color, x, y, z, o = {}) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, o.seg || 28), o.m || mat(color, o));
    m.position.set(x, y, z);
    if (o.rx) m.rotation.x = o.rx;
    if (o.rz) m.rotation.z = o.rz;
    return add(m, o.parent || world, o);
  }
  function ball(r, color, x, y, z, o = {}) {
    const g = o.ico ? new THREE.IcosahedronGeometry(r, o.detail ?? 1) : new THREE.SphereGeometry(r, 24, 16);
    const m = new THREE.Mesh(g, o.m || mat(color, o));
    m.position.set(x, y, z);
    if (o.sy) m.scale.y = o.sy;
    return add(m, o.parent || world, o);
  }

  /* ---------- Modello della porta ---------- */
  const K = { THREE, COL, scene, world, isTouch, mat, texMat, bumpMat, tileMat, box, cyl, ball, add, RoundedBoxGeometry, texMats };
  const built = cfg.build(K);
  const STOPS = built.stops, ANCHORS = built.anchors;

  /* ---------- Punti cliccabili ---------- */
  const pinEls = new Map();
  zones.forEach(z => {
    if (!ANCHORS[z.id]) return;
    const b = document.createElement('button');
    b.className = 'pin'; b.dataset.zone = z.id; b.hidden = true;
    b.innerHTML = `<span class="pin-dot"></span><span class="pin-label">${esc(z.title)}</span>`;
    b.setAttribute('aria-label', z.title);
    pinsEl.appendChild(b);
    pinEls.set(z.id, { el: b, pos: new THREE.Vector3(...ANCHORS[z.id]), room: z.room });
  });

  /* ---------- Tour ---------- */
  let stop = 0, tween = null;
  const roomName = (id) => (rooms.find(r => r.id === id) || {}).name || id;
  dotsEl.innerHTML = STOPS.map((s, i) => `<button class="tour-dot" data-stop="${i}" role="tab" aria-label="${esc(roomName(s.room))}"></button>`).join('');

  function framing(s) {
    // su schermi stretti (telefono in verticale) allontano la telecamera
    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    const k = aspect < 0.8 ? 1.75 : aspect < 1.2 ? 1.3 : 1;
    const t = new THREE.Vector3(...s.target), p = new THREE.Vector3(...s.pos);
    return { target: t, pos: t.clone().add(p.sub(t).multiplyScalar(k)) };
  }
  function goTo(i, instant = false) {
    stop = Math.max(0, Math.min(STOPS.length - 1, i));
    const s = STOPS[stop], f = framing(s);
    const r = rooms.find(x => x.id === s.room) || { name: s.room, intro: '' };
    container.querySelector('#tourStep').textContent = `Tappa ${stop + 1} di ${STOPS.length}`;
    container.querySelector('#tourName').textContent = r.name;
    container.querySelector('#tourIntro').textContent = r.intro;
    container.querySelector('#sceneRoom').textContent = stop ? r.name : '';
    container.querySelector('#nextLabel').textContent = stop === 0 ? (cfg.enterLabel || 'Inizia') : stop === STOPS.length - 1 ? 'Ricomincia' : 'Avanti';
    container.querySelector('[data-prev]').disabled = stop === 0;
    container.querySelector('#tourZones').innerHTML = zones.filter(z => z.room === s.room)
      .map(z => `<button class="zone-chip" data-zone="${esc(z.id)}">${esc(z.title)}</button>`).join('');
    dotsEl.querySelectorAll('.tour-dot').forEach((d, j) => { d.classList.toggle('is-on', j === stop); d.setAttribute('aria-selected', j === stop); });
    closeZone();
    controls.autoRotate = stop === 0 && !/snap/.test(location.search);
    controls.autoRotateSpeed = 0.35;
    if (instant) { camera.position.copy(f.pos); controls.target.copy(f.target); tween = null; return; }
    tween = { t0: performance.now(), dur: 1700, fromP: camera.position.clone(), fromT: controls.target.clone(), toP: f.pos, toT: f.target };
  }

  /* ---------- Scheda della zona ---------- */
  // Ogni marca: nome + 2 righe (cosa fa, perché è migliore o peggiore). Le migliori si aprono su "Dove comprarla".
  const EXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4"/></svg>';
  function brandLines(b) {
    return `<span class="b-cosa">${esc(b.cosa)}</span>
      <span class="b-why">${esc(b.why)}${b.url ? ` <a href="${esc(b.url)}" target="_blank" rel="noopener">fonte</a>` : ''}</span>
      ${b.group ? `<span class="grp">Fa parte del gruppo ${esc(b.group)}, non certificato per tutte le sue marche · <a href="${esc(b.group_url)}" target="_blank" rel="noopener">fonte</a></span>` : ''}`;
  }
  function buyHTML(b) {
    const u = b.buy || {};
    return `<div class="buy"><p class="buy-title">Dove comprarla dall'Italia</p>
      <div class="buy-links">
        ${(u.shops || []).map(s => `<a class="buy-btn" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}${EXT}</a>`).join('')}
        ${u.site ? `<a class="buy-btn ghost" href="${esc(u.site)}" target="_blank" rel="noopener">Sito ufficiale${EXT}</a>` : ''}
        ${u.amazon ? `<a class="buy-btn ghost" href="${esc(u.amazon)}" target="_blank" rel="noopener">Cerca su Amazon.it${EXT}</a>` : ''}
      </div>
      <p class="source">${(u.shops || []).length ? 'Negozi in cui abbiamo trovato la marca, che vendono o spediscono in Italia.' : 'Non abbiamo ancora trovato un negozio online verificato: prova dal sito ufficiale.'} La ricerca su Amazon.it non garantisce la disponibilità. Prezzi e scorte cambiano.</p></div>`;
  }
  function listHTML(items, kind) {
    if (!items.length) {
      return `<p class="muted small">${kind === 'best'
        ? 'Tra le marche vendute in Italia per questo uso non ne abbiamo trovata nessuna certificata cruelty-free.'
        : 'Nessuna marca di questo uso compare nelle liste di chi fa test sugli animali.'}</p>`;
    }
    const mark = { best: 'green', worst: 'red', unknown: 'yellow' }[kind];
    return `<ul class="brand-list">${items.map(b => kind === 'best'
      ? `<li class="is-best"><details><summary><i class="rb ${mark}"></i><div><b>${esc(b.name)}</b>${brandLines(b)}<span class="buy-cta">Dove comprarla</span></div></summary>${buyHTML(b)}</details></li>`
      : `<li><i class="rb ${mark}"></i><div><b>${esc(b.name)}</b>${brandLines(b)}</div></li>`).join('')}</ul>`;
  }
  function openZone(id) {
    const z = zoneById[id]; if (!z) return;
    pinEls.forEach(p => p.el.classList.toggle('is-active', p.el.dataset.zone === id));
    container.querySelectorAll('.zone-chip').forEach(c => c.classList.toggle('is-on', c.dataset.zone === id));
    panel.innerHTML = `
      <button class="sheet-close" data-close-zone aria-label="Chiudi"><svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg></button>
      <p class="eyebrow">${esc(roomName(z.room))}</p>
      <h2 id="zoneTitle">${esc(z.title)}</h2>
      <p class="gesto">${esc(z.gesto)}</p>
      ${z.law ? `<p class="law">${esc(z.law.text)} · <a href="${esc(z.law.url)}" target="_blank" rel="noopener">fonte</a></p>` : ''}
      <section><h3><i class="rb green"></i>Le migliori</h3>${listHTML(z.best, 'best')}</section>
      <section><h3><i class="rb red"></i>Le peggiori</h3>${listHTML(z.worst, 'worst')}</section>
      ${z.unknown.length ? `<details class="unknown"><summary>Altre ${z.unknown.length} ${z.unknown.length === 1 ? 'marca non è verificabile' : 'marche non sono verificabili'}</summary>
        ${listHTML(z.unknown, 'unknown')}</details>` : ''}
      <p class="source">Solo marche vendute in Italia. Migliori: certificazioni Leaping Bunny, PETA e ICEA per LAV. Peggiori: lista PETA "Companies That Do Test" e Cruelty-Free Kitty, anche tramite l'azienda proprietaria. Liste controllate il ${esc(data.checked.zones)}.</p>`;
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('open'));
    panel.scrollTop = 0;
    panel.querySelector('.sheet-close').focus({ preventScroll: true });
  }
  function closeZone() {
    panel.classList.remove('open');
    pinEls.forEach(p => p.el.classList.remove('is-active'));
    container.querySelectorAll('.zone-chip').forEach(c => c.classList.remove('is-on'));
    setTimeout(() => { if (!panel.classList.contains('open')) panel.hidden = true; }, 300);
  }

  /* ---------- Eventi ---------- */
  const onClick = (e) => {
    const t = e.target.closest('[data-next],[data-prev],[data-stop],[data-zone],[data-close-zone],[data-exit]');
    if (!t) return;
    if (t.hasAttribute('data-next')) goTo(stop === STOPS.length - 1 ? 0 : stop + 1);
    else if (t.hasAttribute('data-prev')) goTo(stop - 1);
    else if (t.dataset.stop) goTo(+t.dataset.stop);
    else if (t.dataset.zone) openZone(t.dataset.zone);
    else if (t.hasAttribute('data-close-zone')) closeZone();
    else if (t.hasAttribute('data-exit') && onExit) onExit();
  };
  const onKey = (e) => {
    if (e.target.closest('input,textarea')) return;
    if (e.key === 'ArrowRight') goTo(stop + 1);
    else if (e.key === 'ArrowLeft') goTo(stop - 1);
    else if (e.key === 'Escape') { if (!panel.hidden) closeZone(); else if (onExit) onExit(); }
  };
  container.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  controls.addEventListener('start', () => { controls.autoRotate = false; });

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    if (composer) composer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 46 : 38;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(container);
  resize();
  goTo(+(new URLSearchParams(location.search).get('stop') || 0), true);

  /* ---------- Ciclo di disegno ---------- */
  const v = new THREE.Vector3();
  let raf = 0, first = true, last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const k1 = 1 - Math.exp(-dt * 5), k2 = 1 - Math.exp(-dt * 6);
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur), e = ease(k);
      camera.position.lerpVectors(tween.fromP, tween.toP, e);
      controls.target.lerpVectors(tween.fromT, tween.toT, e);
      if (k >= 1) tween = null;
    }
    controls.enabled = !tween;
    controls.update();
    if (built.update) built.update({ inside: !STOPS[stop].outside, stop: STOPS[stop], dt, now, k1, k2 });
    if (composer) composer.render(); else renderer.render(scene, camera);
    // punti cliccabili della stanza corrente
    const w = container.clientWidth, h = container.clientHeight, room = STOPS[stop].room;
    pinEls.forEach(p => {
      const show = p.room === room && !tween;
      if (!show) { p.el.hidden = true; return; }
      v.copy(p.pos).project(camera);
      if (v.z > 1) { p.el.hidden = true; return; }
      p.el.hidden = false;
      p.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px)`;
    });
    if (first) { first = false; container.querySelector('#sceneLoading').remove(); }
  }
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      container.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      controls.dispose();
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      mats.forEach(m => m.dispose()); texMats.forEach(m => { if (m.userData.bump) m.userData.bump.dispose(); if (m.map) m.map.dispose(); if (m.normalMap) m.normalMap.dispose(); m.dispose(); });
      Object.values(TEX).forEach(t => t && t.dispose()); if (composer) composer.dispose(); if (built.dispose) built.dispose();
      envTex.dispose(); pmrem.dispose(); renderer.dispose();
      container.innerHTML = '';
    }
  };
}
