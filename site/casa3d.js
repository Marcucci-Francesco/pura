/* Pura · Porta Casa: casa 3D disegnata in codice (Three.js) con tour guidato a tappe.
   Stile "plastico": muri bianco latte, legno chiaro, verde. Fuori si vede la casa intera con il tetto;
   dentro il tetto sparisce e i muri si abbassano, come un plastico tagliato. */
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

const COL = {
  wall: 0xf2efe8, slab: 0xf7f6f2, wood: 0xd6b48a, woodDark: 0x9c7552, tile: 0xd5dbe0, tileWarm: 0xe0d7ca,
  dark: 0x3a3a3c, mid: 0x8e8e93, metal: 0xc7cacf, white: 0xffffff, green: 0x34c759, greenDark: 0x248a3d,
  leaf: 0x5fbf72, leaf2: 0x3f9f55, lawn: 0xb5d9a2, path: 0xe6dfd3, roof: 0x55565b, glass: 0xcfe8ff,
  fabric: 0xe8efe4, duvet: 0xcfe6d3, pillow: 0xffffff, terracotta: 0xd9a07b, soil: 0x8a6a52, flower1: 0xf4a6b8,
  flower2: 0xffd66b, flower3: 0xffffff, rug: 0x9fd1ad, bottleA: 0x8fd3a0, bottleB: 0xa8cff0, bottleC: 0xf2d38b
};
const WALL_H = 2.7, WALL_T = 0.16;

// Tappe del tour: posizione della telecamera e punto guardato
const STOPS = [
  { room: 'esterno', pos: [16, 11.5, 20.5], target: [-1.5, 2.4, 0], outside: true },
  { room: 'ingresso', pos: [0.6, 7.2, 10.4], target: [0.5, 0.3, 1.9] },
  { room: 'cucina', pos: [-3.4, 6.4, 8.6], target: [-3.5, 0.4, 1.9] },
  { room: 'bagno', pos: [4.3, 6.4, 8.4], target: [4.1, 0.4, 1.9] },
  { room: 'lavanderia', pos: [-11.5, 6.6, -1.6], target: [-4.0, 0.4, -2.1] },
  { room: 'camera', pos: [2.1, 7.0, 4.4], target: [2.1, 0.4, -2.1] },
  { room: 'balcone', pos: [8.0, 9.6, 14.2], target: [0, 5.5, 1.6], outside: true },
  { room: 'giardino', pos: [-10.8, 7.2, 13.5], target: [-11, 0.2, 2.2], outside: true }
];

// Dove stanno i punti cliccabili (id delle zone in config/zones.json)
const ANCHORS = {
  pavimenti: [0.2, 0.15, 2.3],
  tavolo: [-3.5, 0.95, 2.6], lavello: [-4.3, 1.15, 0.35], lavastoviglie: [-3.35, 0.55, 0.75], fornelli: [-2.6, 1.15, 0.35],
  wc: [2.75, 0.75, 0.45], doccia: [5.25, 1.3, 0.85], specchio: [2.35, 1.45, 2.9],
  lavatrice: [-5.35, 1.05, -3.35], ammorbidente: [-3.0, 1.45, -3.65],
  aria: [0.75, 0.95, -3.55], tessuti: [2.4, 0.75, -2.6], mobili: [5.4, 1.15, -3.55],
  esterni: [0.2, 5.0, 2.95], zanzare: [-0.85, 5.58, 2.65], vasi: [1.15, 5.62, 2.95],
  concimi: [-11.6, 0.6, 0.6], antiparassitari: [-10.2, 0.5, 5.3]
};

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function mountCasa(container, data, { onExit } = {}) {
  const isTouch = matchMedia('(pointer: coarse)').matches;
  const rooms = data.rooms, zones = data.zones;
  const zoneById = Object.fromEntries(zones.map(z => [z.id, z]));

  /* ---------- Interfaccia sopra la scena ---------- */
  container.innerHTML = `
    <canvas class="scene-canvas" aria-label="Casa 3D"></canvas>
    <div class="scene-pins" aria-live="polite"></div>
    <button class="scene-back glass-strong" data-exit><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>Porte</button>
    <div class="scene-title glass-strong"><span class="scene-door">Casa</span><span class="scene-room" id="sceneRoom"></span></div>
    <div class="scene-loading" id="sceneLoading"><span class="search-spinner" style="display:inline-block;width:26px;height:26px"></span><b>Preparo la casa…</b></div>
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
  scene.background = new THREE.Color(0xedf1ea);
  scene.fog = new THREE.Fog(0xedf1ea, 40, 80);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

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
  controls.maxPolarAngle = Math.PI * 0.44;
  controls.minPolarAngle = Math.PI * 0.12;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9d8c0, 0.4));
  const sun = new THREE.DirectionalLight(0xfff1df, 2.6);
  sun.position.set(12, 22, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 70 });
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
  const walls = new THREE.Group(); world.add(walls);
  const roof = new THREE.Group(); world.add(roof);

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
  // Muro dritto con aperture: {a, b, bottom, top, glass} misurate dall'inizio del muro
  const doorTops = []; // si nascondono nella vista in sezione, così le porte restano passaggi aperti
  function wall(x1, z1, x2, z2, openings = []) {
    const alongX = z1 === z2;
    const len = alongX ? x2 - x1 : z2 - z1;
    const piece = (s, e, y0, y1, m, top) => {
      if (e - s < 0.01 || y1 - y0 < 0.01) return;
      const c = (s + e) / 2;
      const [w, d] = alongX ? [e - s, WALL_T] : [WALL_T, e - s];
      const g = new THREE.BoxGeometry(w, y1 - y0, d);
      const mesh = new THREE.Mesh(g, m || bumpMat('intonaco', (e - s) / 2.4, (y1 - y0) / 2.4, COL.wall, 0.95, 0.6));
      mesh.position.set(alongX ? x1 + c : x1, (y0 + y1) / 2, alongX ? z1 : z1 + c);
      add(mesh, walls, { cast: !m, receive: true });
      if (top) doorTops.push(mesh);
    };
    let cur = 0;
    openings.sort((p, q) => p.a - q.a).forEach(o => {
      piece(cur, o.a, 0, WALL_H);
      piece(o.a, o.b, 0, o.bottom);
      piece(o.a, o.b, o.top, WALL_H, null, o.bottom === 0);
      if (o.glass) piece(o.a, o.b, o.bottom, o.top, mat(COL.glass, { opacity: 0.32, rough: 0.05 }));
      cur = o.b;
    });
    piece(cur, len, 0, WALL_H);
  }
  const door = (a, b) => ({ a, b, bottom: 0, top: 2.15 });
  const win = (a, b) => ({ a, b, bottom: 0.95, top: 2.05, glass: true });

  /* ---------- Terreno, casa, stanze ---------- */
  const ground = new THREE.Mesh(new THREE.CircleGeometry(46, 64), mat(COL.lawn, { rough: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.32;
  add(ground, world, { cast: false });
  box(12.5, 0.32, 8.5, COL.slab, 0, -0.16, 0, { r: 0.04 });
  // pavimenti delle stanze
  const floor = (x1, z1, x2, z2, kind, tint) => {
    const w = x2 - x1, d = z2 - z1;
    const m = kind === 'parquet' ? texMat('parquet', w / 2.2, d / 2.2, tint, 0.6) : tileMat(w / 1.4, d / 1.4, tint);
    return box(w, 0.04, d, 0, (x1 + x2) / 2, 0.02, (z1 + z2) / 2, { r: 0, cast: false, m });
  };
  floor(-6, 0, -1, 4, 'piastrelle', 0xe9e2d7);  // cucina
  floor(-1, 0, 2, 4, 'parquet', 0xfff8ee);      // ingresso
  floor(2, 0, 6, 4, 'piastrelle', 0xdfe6ea);    // bagno
  floor(-6, -4, -2, 0, 'piastrelle', 0xe4e7e9); // lavanderia
  floor(-2, -4, 6, 0, 'parquet', 0xfff8ee);     // camera

  // muri esterni e interni
  wall(-6, 4, 6, 4, [win(1.4, 3.2), door(5.8, 6.95), win(9.2, 10.7)]);
  {
    // porta d'ingresso: telaio bianco + anta verde socchiusa verso l'interno (segue i muri quando si abbassano)
    const dx0 = -6 + 5.8, dx1 = -6 + 6.95, dz = 4, dh = 2.15, dw = dx1 - dx0;
    const trim = mat(COL.white, { rough: 0.6 });
    const fr = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trim); m.position.set(x, y, z); add(m, walls); };
    fr(0.07, dh, WALL_T + 0.06, dx0 + 0.035, dh / 2, dz);
    fr(0.07, dh, WALL_T + 0.06, dx1 - 0.035, dh / 2, dz);
    fr(dw, 0.08, WALL_T + 0.06, (dx0 + dx1) / 2, dh - 0.04, dz);
    doorTops.push(walls.children[walls.children.length - 1]);
    const hinge = new THREE.Group(); hinge.position.set(dx0 + 0.07, 0, dz - 0.02); hinge.rotation.y = 1.15; walls.add(hinge); doorTops.push(hinge);
    const leafW = dw - 0.14;
    const doorM = new THREE.MeshStandardMaterial({ color: 0x6fa883, roughness: 0.55 });
    texMats.push(doorM);
    const leaf = new THREE.Mesh(new RoundedBoxGeometry(leafW, dh - 0.1, 0.05, 2, 0.015), doorM);
    leaf.position.set(leafW / 2, (dh - 0.1) / 2, 0); add(leaf, hinge);
    [[0.42, 0.55], [0.42, 1.45]].forEach(([dy0, h]) => {          // pannelli in rilievo
      const pnl = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.22, h * 0.5, 0.012), doorM);
      pnl.position.set(leafW / 2, dy0 + (dy0 > 1 ? 0.25 : 0), 0.03); add(pnl, hinge);
    });
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 10), mat(0xd8c08a, { metal: 0.8, rough: 0.3 }));
    knob.position.set(leafW - 0.09, 1.0, 0.05); add(knob, hinge, { cast: false });
    const knob2 = knob.clone(); knob2.position.z = -0.05; hinge.add(knob2);
  }
  wall(-6, -4, 6, -4, [win(1.2, 2.6), win(5, 6.6), win(10, 11.3)]);
  wall(-6, -4, -6, 4, [win(5, 6.6)]);
  wall(6, -4, 6, 4, [win(1, 2.5), win(5.4, 6.4)]);
  wall(-1, 0, -1, 4, [door(1.2, 2.3)]);
  wall(2, 0, 2, 4, [door(1.5, 2.4)]);
  wall(-6, 0, 6, 0, [door(4.0, 4.85), door(5.15, 6.05)]);
  wall(-2, -4, -2, 0);

  // tetto a due falde (sparisce quando si entra)
  const roofMat = new THREE.MeshStandardMaterial({ color: COL.roof, roughness: 0.75, transparent: true, opacity: 1 });
  const wallTopMat = new THREE.MeshStandardMaterial({ color: COL.wall, roughness: 0.9, transparent: true, opacity: 1 });
  const ang = Math.atan2(2.1, 4.6), slope = Math.hypot(4.6, 2.1) + 0.1;
  [1, -1].forEach(s => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.16, slope), roofMat);
    p.position.set(0, WALL_H + 1.05, s * 2.3);
    p.rotation.x = s * ang;
    add(p, roof);
  });
  const tri = new THREE.Shape([new THREE.Vector2(-4.1, 0), new THREE.Vector2(4.1, 0), new THREE.Vector2(0, 1.9)]);
  [-6, 6].forEach(x => {
    const g = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: WALL_T, bevelEnabled: false }), wallTopMat);
    g.rotation.y = Math.PI / 2; g.position.set(x - WALL_T / 2, WALL_H, 0);
    add(g, roof);
  });
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.4, 0.7), roofMat); chim.position.set(4.6, WALL_H + 1.6, -1.6); add(chim, roof);

  /* ---------- Ingresso ---------- */
  box(1.8, 0.02, 2.4, COL.rug, 0.5, 0.05, 2.2, { r: 0, cast: false });
  cyl(0.03, 0.03, 1.7, COL.dark, 1.65, 0.85, 3.6, { seg: 10 }); // attaccapanni
  ball(0.16, COL.fabric, 1.65, 1.45, 3.6, { sy: 1.6 });
  cyl(0.17, 0.13, 0.32, COL.terracotta, -0.65, 0.18, 2.7);       // pianta
  ball(0.32, COL.leaf, -0.65, 0.62, 2.7, { ico: true, flat: true });
  // gradino e vialetto fuori dalla porta
  box(1.6, 0.16, 0.7, COL.slab, 0.35, -0.08, 4.55, { r: 0.04 });
  for (let i = 0; i < 6; i++) box(0.9, 0.06, 0.6, COL.path, 0.35 + (i % 2 ? 0.15 : -0.15), -0.29, 5.5 + i * 0.95, { r: 0.08, cast: false });

  /* ---------- Cucina ---------- */
  box(3.6, 0.88, 0.62, COL.white, -4.0, 0.44, 0.36);             // mobili bassi
  box(3.66, 0.05, 0.66, COL.dark, -4.0, 0.905, 0.36, { r: 0.01 }); // piano
  box(0.62, 0.05, 0.44, COL.metal, -4.3, 0.93, 0.36, { metal: 0.6, rough: 0.3 }); // lavello
  cyl(0.025, 0.025, 0.32, COL.metal, -4.3, 1.08, 0.18, { metal: 0.7, rough: 0.25, seg: 10 });
  box(0.6, 0.72, 0.03, COL.tile, -3.35, 0.47, 0.68, { r: 0.01 }); // lavastoviglie
  box(0.4, 0.03, 0.03, COL.dark, -3.35, 0.78, 0.7, { r: 0.01 });
  [[-2.75, 0.22], [-2.45, 0.22], [-2.75, 0.5], [-2.45, 0.5]].forEach(([x, z]) => cyl(0.1, 0.1, 0.02, COL.dark, x, 0.94, z)); // fornelli
  box(0.7, 2.0, 0.66, COL.white, -5.55, 1.0, 0.38);              // frigo
  box(0.03, 0.5, 0.03, COL.metal, -5.25, 1.2, 0.72, { r: 0.01 });
  box(1.7, 0.06, 0.95, COL.wood, -3.5, 0.76, 2.6);               // tavolo
  [[-4.25, 2.2], [-2.75, 2.2], [-4.25, 3.0], [-2.75, 3.0]].forEach(([x, z]) => box(0.06, 0.74, 0.06, COL.woodDark, x, 0.37, z, { r: 0.01 }));
  [[-4.0, 1.85], [-3.0, 1.85], [-4.0, 3.35], [-3.0, 3.35]].forEach(([x, z], i) => { // sedie
    box(0.46, 0.05, 0.44, COL.white, x, 0.46, z);
    box(0.46, 0.5, 0.05, COL.white, x, 0.73, z + (i < 2 ? -0.2 : 0.2));
    [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].forEach(([dx, dz]) => box(0.035, 0.44, 0.035, COL.mid, x + dx, 0.22, z + dz, { r: 0.005 }));
  });
  cyl(0.08, 0.06, 0.14, COL.white, -3.5, 0.86, 2.6); ball(0.1, COL.leaf, -3.5, 0.99, 2.6, { ico: true, flat: true });

  /* ---------- Bagno ---------- */
  box(1.25, 0.08, 1.25, COL.white, 5.25, 0.06, 0.75);            // piatto doccia
  box(0.03, 1.95, 1.25, COL.glass, 4.62, 1.05, 0.75, { m: mat(COL.glass, { opacity: 0.3, rough: 0.05 }), cast: false });
  box(1.25, 1.95, 0.03, COL.glass, 5.25, 1.05, 1.37, { m: mat(COL.glass, { opacity: 0.3, rough: 0.05 }), cast: false });
  cyl(0.02, 0.02, 1.8, COL.metal, 5.75, 1.0, 0.25, { metal: 0.7, rough: 0.25, seg: 8 });
  cyl(0.12, 0.12, 0.03, COL.metal, 5.62, 1.9, 0.3, { metal: 0.7, rough: 0.25 });
  box(0.42, 0.4, 0.55, COL.white, 2.75, 0.2, 0.45, { r: 0.12 }); // wc
  box(0.4, 0.06, 0.5, COL.white, 2.75, 0.43, 0.48, { r: 0.03 });
  box(0.42, 0.4, 0.18, COL.white, 2.75, 0.62, 0.22, { r: 0.05 });
  box(0.55, 0.82, 1.0, COL.wood, 2.4, 0.41, 2.9);                // mobile lavabo
  box(0.5, 0.08, 0.6, COL.white, 2.42, 0.86, 2.9, { r: 0.04 });
  box(0.05, 0.75, 0.85, COL.metal, 2.2, 1.45, 2.9, { metal: 0.9, rough: 0.08 }); // specchio
  box(0.03, 0.8, 0.9, COL.dark, 2.17, 1.45, 2.9, { r: 0.01 });
  box(0.9, 0.02, 0.6, COL.rug, 3.6, 0.05, 2.4, { r: 0, cast: false });

  /* ---------- Lavanderia ---------- */
  const washer = (x) => {
    box(0.62, 0.86, 0.62, COL.white, x, 0.43, -3.55, { r: 0.05 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 12, 40), mat(COL.metal, { metal: 0.6, rough: 0.3 }));
    ring.position.set(x, 0.42, -3.23); add(ring);
    cyl(0.18, 0.18, 0.02, COL.glass, x, 0.42, -3.23, { rx: Math.PI / 2, m: mat(0x9fb8c9, { rough: 0.1, metal: 0.2 }) });
    box(0.4, 0.06, 0.02, COL.tile, x, 0.76, -3.24, { r: 0.01 });
  };
  washer(-5.35); washer(-4.6);
  box(1.4, 0.04, 0.3, COL.wood, -3.0, 1.2, -3.8, { r: 0.01 });   // mensola
  [[-3.5, COL.bottleA], [-3.25, COL.bottleB], [-2.95, COL.bottleC], [-2.65, COL.bottleA]].forEach(([x, c], i) => {
    cyl(0.07, 0.08, 0.26 + (i % 2) * 0.06, c, x, 1.36 + (i % 2) * 0.03, -3.8);
    cyl(0.03, 0.03, 0.06, COL.white, x, 1.53 + (i % 2) * 0.06, -3.8, { seg: 10 });
  });
  cyl(0.28, 0.22, 0.45, COL.wood, -2.7, 0.23, -1.0);             // cesto
  ball(0.22, COL.fabric, -2.7, 0.46, -1.0, { sy: 0.5 });
  box(1.2, 0.04, 0.5, COL.metal, -4.4, 1.0, -1.3, { metal: 0.5, rough: 0.35 }); // stendino
  [-4.9, -3.9].forEach(x => cyl(0.015, 0.015, 1.0, COL.metal, x, 0.5, -1.3, { seg: 8 }));

  /* ---------- Camera ---------- */
  box(1.9, 0.3, 2.15, COL.wood, 2.4, 0.2, -2.75);                // letto
  box(1.82, 0.22, 2.05, COL.white, 2.4, 0.46, -2.78, { r: 0.08 });
  box(1.86, 0.08, 1.35, COL.duvet, 2.4, 0.6, -2.35, { r: 0.04 });
  [1.95, 2.85].forEach(x => box(0.7, 0.14, 0.42, COL.pillow, x, 0.64, -3.45, { r: 0.07 }));
  box(1.95, 0.9, 0.1, COL.woodDark, 2.4, 0.55, -3.88);
  [0.75, 4.05].forEach(x => {                                     // comodini e lampade
    box(0.5, 0.5, 0.42, COL.wood, x, 0.25, -3.6);
    cyl(0.05, 0.08, 0.3, COL.white, x + (x < 2 ? 0.1 : 0), 0.65, -3.6);
    cyl(0.12, 0.16, 0.18, COL.fabric, x + (x < 2 ? 0.1 : 0), 0.86, -3.6, { emissive: 0xfff3d6, emissiveIntensity: 0.25 });
  });
  cyl(0.06, 0.07, 0.12, COL.white, 0.62, 0.56, -3.55);            // diffusore
  [[-0.03, 0.02], [0.03, -0.01], [0, 0.03]].forEach(([dx, dz]) => cyl(0.004, 0.004, 0.22, COL.woodDark, 0.62 + dx, 0.72, -3.55 + dz, { seg: 5, rz: dx * 4 }));
  box(1.0, 2.2, 0.62, COL.white, -1.5, 1.1, -2.9);               // armadio
  box(0.02, 2.0, 0.02, COL.mid, -1.5, 1.1, -2.58, { r: 0 });
  box(1.2, 0.85, 0.48, COL.wood, 5.4, 0.43, -3.65);              // cassettiera
  [0.2, 0.45, 0.7].forEach(y => box(1.1, 0.01, 0.01, COL.woodDark, 5.4, y, -3.4, { r: 0 }));
  box(2.4, 0.02, 1.6, COL.rug, 2.4, 0.05, -0.95, { r: 0, cast: false });

  /* ---------- Torretta con balconcino (stile americano, al centro del tetto) ---------- */
  const tower = new THREE.Group(); world.add(tower);
  const towerMats = [];
  const tm = (color, o = {}) => {
    const m = o.bump ? bumpMat('intonaco', o.bump[0], o.bump[1], color, 0.95, 0.6) : new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0 });
    m.transparent = true; towerMats.push(m); if (!o.bump) texMats.push(m);
    return m;
  };
  // Torretta: larga metà della casa, la parte sopra il tetto alta come la facciata del piano terra
  const TX = 0, TZ = 0, TW = 6.0, TD = 4.0, TB = WALL_H, FLOOR = WALL_H + 2.1 + 0.12; // pavimento appena sopra il colmo
  const ROOF_AT_FRONT = WALL_H + 2.1 * (1 - (TD / 2) / 4.6);          // dove il tetto incontra la facciata della torretta
  const TT = FLOOR + 2.5;                                                  // stanza alta 2,5 m
  const DW = 1.6, DT = TT - 0.45, WW = 1.4, WY0 = FLOOR + 0.5, WY1 = TT - 0.45;
  const tWall = tm(COL.wall, { bump: [2.4, 1.6] }), tTrim = tm(COL.white), tGlass = tm(COL.glass, { rough: 0.05 }), tRoof = tm(COL.roof, { rough: 0.75 });
  tGlass.userData.maxOpacity = 0.32;
  const tbox = (w, h, d, m, x, y, z, cast = true) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); return add(mesh, tower, { cast, receive: true }); };
  const hx = TW / 2, hz = TD / 2;
  // muro dietro
  tbox(TW, TT - TB, WALL_T, tWall, TX, (TB + TT) / 2, TZ - hz);
  // lati con una finestra ciascuno
  [-1, 1].forEach(sx => {
    const x = TX + sx * hx;
    tbox(WALL_T, WY0 - TB, TD, tWall, x, (TB + WY0) / 2, TZ);
    tbox(WALL_T, TT - WY1, TD, tWall, x, (WY1 + TT) / 2, TZ);
    tbox(WALL_T, WY1 - WY0, (TD - WW) / 2, tWall, x, (WY0 + WY1) / 2, TZ - hz + (TD - WW) / 4);
    tbox(WALL_T, WY1 - WY0, (TD - WW) / 2, tWall, x, (WY0 + WY1) / 2, TZ + hz - (TD - WW) / 4);
    tbox(0.02, WY1 - WY0, WW, tGlass, x + sx * 0.01, (WY0 + WY1) / 2, TZ, false);
    tbox(0.07, 0.07, WW + 0.1, tTrim, x + sx * 0.05, WY0 - 0.02, TZ);
  });
  // facciata: portafinestra al centro e due finestre ai lati
  const fz = TZ + hz;
  const openings = [[-1.9, WW, WY0, WY1], [0, DW, FLOOR, DT], [1.9, WW, WY0, WY1]];
  let cur = -hx;
  openings.forEach(([cx, w, y0, y1]) => {
    const l = cx - w / 2, r = cx + w / 2;
    tbox(l - cur, TT - TB, WALL_T, tWall, TX + (cur + l) / 2, (TB + TT) / 2, fz);
    tbox(w, y0 - TB, WALL_T, tWall, TX + cx, (TB + y0) / 2, fz);
    tbox(w, TT - y1, WALL_T, tWall, TX + cx, (y1 + TT) / 2, fz);
    tbox(w, y1 - y0, 0.02, tGlass, TX + cx, (y0 + y1) / 2, fz + 0.02, false);
    tbox(0.05, y1 - y0, 0.05, tTrim, TX + cx, (y0 + y1) / 2, fz + 0.04);
    cur = r;
  });
  tbox(hx - cur, TT - TB, WALL_T, tWall, TX + (cur + hx) / 2, (TB + TT) / 2, fz);
  tbox(TW + 0.3, 0.12, TD + 0.3, tTrim, TX, TT + 0.06, TZ);                // cornicione
  // tetto a padiglione (4 falde)
  {
    // tetto a padiglione vero: 2 falde a trapezio (davanti/dietro) + 2 triangolari (lati) + colmo centrale
    const ax = TW / 2 + 0.3, bz = TD / 2 + 0.3, rh = 1.8, rx = ax - bz, y0 = TT + 0.12;
    const P = (x, y, z) => [TX + x, y0 + y, TZ + z];
    const A = P(-ax, 0, bz), B = P(ax, 0, bz), C = P(ax, 0, -bz), D = P(-ax, 0, -bz), R1 = P(-rx, rh, 0), R2 = P(rx, rh, 0);
    const tris = [A, B, R2, A, R2, R1,   // davanti
                  C, D, R1, C, R1, R2,   // dietro
                  B, C, R2,              // lato destro
                  D, A, R1,              // lato sinistro
                  A, D, C, A, C, B];     // sotto (chiude la vista dal basso)
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
    g.computeVertexNormals();
    add(new THREE.Mesh(g, tRoof), tower);
  }
  // ---- secondo piano: spazio lettura ----
  const ST = { x: 1.25, z: 0.8, r: 0.72 };                               // scala a chiocciola (sale dall'ingresso)
  const parquetT = texMat('parquet', TW / 2.2, TD / 2.2, 0xfff6ea, 0.6); parquetT.transparent = true; towerMats.push(parquetT);
  const hole = { x0: ST.x - ST.r - 0.08, x1: ST.x + ST.r + 0.08, z0: ST.z - ST.r - 0.08, z1: ST.z + ST.r + 0.08 };
  const fl = (x0, x1, z0, z1) => { if (x1 - x0 > 0.01 && z1 - z0 > 0.01) tbox(x1 - x0, 0.12, z1 - z0, parquetT, TX + (x0 + x1) / 2, FLOOR - 0.06, TZ + (z0 + z1) / 2); };
  fl(-hx, hole.x0, -hz, hz); fl(hole.x1, hx, -hz, hz); fl(hole.x0, hole.x1, -hz, hole.z0); fl(hole.x0, hole.x1, hole.z1, hz);
  tbox(TW, 0.08, TD, tm(0xf7f5f0), TX, TT - 0.04, TZ, false);            // soffitto
  // ringhiera intorno all'apertura della scala
  const railIn = tm(COL.dark, { rough: 0.5, metal: 0.4 });
  tbox(hole.x1 - hole.x0, 0.04, 0.04, railIn, TX + (hole.x0 + hole.x1) / 2, FLOOR + 0.9, TZ + hole.z0);
  tbox(0.04, 0.04, hole.z1 - hole.z0, railIn, TX + hole.x1, FLOOR + 0.9, TZ + (hole.z0 + hole.z1) / 2);
  tbox(0.04, 0.04, hole.z1 - hole.z0, railIn, TX + hole.x0, FLOOR + 0.9, TZ + (hole.z0 + hole.z1) / 2);
  [[hole.x0, hole.z0], [hole.x1, hole.z0], [hole.x0, hole.z1], [hole.x1, hole.z1]].forEach(([x, z]) => tbox(0.04, 0.9, 0.04, railIn, TX + x, FLOOR + 0.45, TZ + z));
  // libreria contro il muro di fondo
  const woodT = texMat('legno', 2.4, 1.6, 0xffffff, 0.7); woodT.transparent = true; towerMats.push(woodT);
  const LB = { x: -1.6, z: -hz + 0.25 };
  tbox(2.2, 2.0, 0.36, woodT, TX + LB.x, FLOOR + 1.0, TZ + LB.z);
  const backT = tm(0xf2ede4); tbox(2.08, 1.9, 0.02, backT, TX + LB.x, FLOOR + 1.0, TZ + LB.z + 0.16, false);
  const bookCols = [0x2f6b4f, 0xc9a36b, 0x8e3b3b, 0x3d5a80, 0xe0d6c2, 0x5b5b5f, 0x9fd1ad, 0xd98b5f];
  const bookM = bookCols.map(c => tm(c, { rough: 0.85 }));
  [0.45, 0.95, 1.45].forEach((sy, row) => {
    tbox(2.08, 0.03, 0.32, woodT, TX + LB.x, FLOOR + sy - 0.07, TZ + LB.z + 0.02);
    let x = LB.x - 0.95;
    for (let i = 0; x < LB.x + 0.85; i++) {
      const w = 0.05 + ((i * 7 + row * 3) % 4) * 0.015, h = 0.26 + ((i * 5 + row) % 3) * 0.05;
      tbox(w, h, 0.22, bookM[(i + row * 3) % bookM.length], TX + x + w / 2, FLOOR + sy - 0.055 + h / 2, TZ + LB.z + 0.03, false);
      x += w + 0.008;
    }
  });
  // tappeto, poltrona, tavolino con lampada, lampada da terra, pianta
  const rugT = tm(COL.rug, { rough: 1 }); tbox(2.2, 0.02, 1.6, rugT, TX - 1.3, FLOOR + 0.01, TZ + 0.25, false);
  const chairM = tm(0xe8efe4, { rough: 0.95 }), legM = tm(COL.woodDark, { rough: 0.7 });
  const AC = { x: -1.55, z: 0.35 };
  tbox(0.85, 0.16, 0.8, chairM, TX + AC.x, FLOOR + 0.42, TZ + AC.z);          // seduta
  tbox(0.85, 0.6, 0.18, chairM, TX + AC.x, FLOOR + 0.78, TZ + AC.z - 0.35);  // schienale
  [-1, 1].forEach(sx => tbox(0.14, 0.32, 0.8, chairM, TX + AC.x + sx * 0.43, FLOOR + 0.55, TZ + AC.z));
  [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]].forEach(([dx, dz]) => tbox(0.05, 0.34, 0.05, legM, TX + AC.x + dx, FLOOR + 0.17, TZ + AC.z + dz));
  tbox(0.4, 0.04, 0.4, woodT, TX - 0.75, FLOOR + 0.5, TZ + 0.6); tbox(0.05, 0.5, 0.05, legM, TX - 0.75, FLOOR + 0.25, TZ + 0.6);
  const shadeM = tm(0xfff6e0, { rough: 0.9 }); shadeM.emissive = new THREE.Color(0xffe2a8); shadeM.emissiveIntensity = 0.35;
  tbox(0.06, 0.25, 0.06, tm(COL.white), TX - 0.75, FLOOR + 0.65, TZ + 0.6); tbox(0.22, 0.16, 0.22, shadeM, TX - 0.75, FLOOR + 0.84, TZ + 0.6, false);
  tbox(0.04, 1.6, 0.04, tm(COL.dark), TX - 2.55, FLOOR + 0.8, TZ - 0.9); tbox(0.34, 0.24, 0.34, shadeM, TX - 2.55, FLOOR + 1.68, TZ - 0.9, false);
  const potI = tm(COL.terracotta); tbox(0.3, 0.32, 0.3, potI, TX + 2.5, FLOOR + 0.16, TZ - 1.5);
  const plantI = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), tm(COL.leaf2, { rough: 0.9 })); plantI.position.set(TX + 2.5, FLOOR + 0.62, TZ - 1.5); add(plantI, tower);
  const lampLight = new THREE.PointLight(0xffd9a0, 2.2, 6, 2); lampLight.position.set(TX - 1.2, FLOOR + 1.6, TZ + 0.2); tower.add(lampLight);

  // ---- scala a chiocciola: parte bassa sempre visibile in ingresso, parte alta (dentro casa e torretta) sparisce dentro ----
  const stairLow = new THREE.Group(); world.add(stairLow);
  const stepM = texMat('legno', 0.8, 0.3, 0xffffff, 0.65), poleM = mat(COL.dark, { rough: 0.45, metal: 0.5 });
  const steps = 26, rise = FLOOR / steps;
  for (let i = 0; i < steps; i++) {
    const y = (i + 0.5) * rise, a = i * 0.42;
    const low = y < 1.0;
    const g = new THREE.BoxGeometry(ST.r - 0.05, 0.05, 0.3);
    const m = new THREE.Mesh(g, low ? stepM : parquetT);
    m.position.set(TX + ST.x + Math.cos(a) * (ST.r / 2), y, TZ + ST.z - Math.sin(a) * (ST.r / 2));
    m.rotation.y = a;
    add(m, low ? stairLow : tower);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 6), low ? poleM : railIn);
    post.position.set(TX + ST.x + Math.cos(a) * (ST.r - 0.06), y + 0.43, TZ + ST.z - Math.sin(a) * (ST.r - 0.06));
    add(post, low ? stairLow : tower, { cast: false });
  }
  const poleLow = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 12), poleM); poleLow.position.set(TX + ST.x, 0.5, TZ + ST.z); add(poleLow, stairLow);
  const poleHigh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, FLOOR + 0.9 - 1.0, 12), railIn); poleHigh.position.set(TX + ST.x, (1.0 + FLOOR + 0.9) / 2, TZ + ST.z); add(poleHigh, tower);

  // balconcino sporgente sul davanti
  const BW = 3.4, BD = 1.3, BZ = TZ + hz + BD / 2;
  tbox(BW, 0.12, BD, tm(0xe6e1d9, { rough: 0.6 }), TX, FLOOR - 0.06, BZ);
  [-1.1, 0, 1.1].forEach(dx => {                                           // mensole sotto
    const br = tbox(0.1, FLOOR - ROOF_AT_FRONT + 0.1, 0.1, tTrim, TX + dx, (FLOOR + ROOF_AT_FRONT) / 2 - 0.1, TZ + hz + 0.5);
    br.rotation.x = -0.35;
  });
  const railM = tm(COL.white);
  for (let dx = -BW / 2; dx <= BW / 2 + 0.01; dx += 0.4) tbox(0.04, 0.9, 0.04, railM, TX + dx, FLOOR + 0.45, BZ + BD / 2);
  [-1, 1].forEach(sx => { for (let dz = 0; dz <= BD; dz += 0.5) tbox(0.04, 0.9, 0.04, railM, TX + sx * BW / 2, FLOOR + 0.45, TZ + hz + dz); });
  tbox(BW + 0.05, 0.05, 0.06, railM, TX, FLOOR + 0.92, BZ + BD / 2);
  [-1, 1].forEach(sx => tbox(0.06, 0.05, BD, railM, TX + sx * BW / 2, FLOOR + 0.92, BZ));
  tbox(BW, 0.7, 0.02, tGlass, TX, FLOOR + 0.45, BZ + BD / 2 - 0.02, false);
  // vasi, tavolino e candela alla citronella
  const potM = tm(COL.terracotta), leafA = tm(COL.leaf, { rough: 0.9 }), leafB = tm(COL.leaf2, { rough: 0.9 });
  [[TX + 1.15, BZ + 0.3, leafA], [TX + 0.6, BZ + 0.38, leafB], [TX + 1.2, BZ - 0.3, leafB]].forEach(([x, z, lm], i) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.3, 20), potM); pot.position.set(x, FLOOR + 0.15, z); add(pot, tower);
    const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24 + (i % 2) * 0.05, 1), lm); pl.material.flatShading = true; pl.position.set(x, FLOOR + 0.5, z); add(pl, tower);
  });
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 24), tm(COL.white)); tableTop.position.set(TX - 0.85, FLOOR + 0.5, BZ); add(tableTop, tower);
  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), tm(COL.mid)); tableLeg.position.set(TX - 0.85, FLOOR + 0.25, BZ); add(tableLeg, tower);
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 16), tm(COL.white)); candle.position.set(TX - 0.85, FLOOR + 0.56, BZ); add(candle, tower);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 10), mat(0xffc65a, { emissive: 0xffa21c, emissiveIntensity: 1.6 }));
  flame.position.set(TX - 0.85, FLOOR + 0.64, BZ); add(flame, tower, { cast: false });

  /* ---------- Giardino ---------- */
  const tree = (x, z, s = 1) => {
    cyl(0.12 * s, 0.16 * s, 1.6 * s, COL.woodDark, x, -0.32 + 0.8 * s, z, { seg: 10 });
    ball(0.95 * s, COL.leaf2, x, 1.9 * s - 0.32, z, { ico: true, flat: true });
    ball(0.7 * s, COL.leaf, x + 0.45 * s, 2.35 * s - 0.32, z + 0.2 * s, { ico: true, flat: true });
    ball(0.6 * s, COL.leaf, x - 0.4 * s, 2.5 * s - 0.32, z - 0.25 * s, { ico: true, flat: true });
  };
  tree(-13.6, -2.4, 1.25); tree(-9.2, -3.2, 1.0); tree(9.5, 6.5, 1.1); tree(10.5, -5, 1.3); tree(-14.2, 7.5, 0.9);
  // orto rialzato
  [[-11.6, 0.2], [-11.6, 1.6]].forEach(([x, z]) => {
    box(2.4, 0.42, 0.95, COL.wood, x, -0.11, z, { r: 0.03 });
    box(2.3, 0.04, 0.85, COL.soil, x, 0.11, z, { r: 0, cast: false });
    for (let i = 0; i < 5; i++) ball(0.13, i % 2 ? COL.leaf : COL.leaf2, x - 0.9 + i * 0.45, 0.22, z, { ico: true, flat: true, detail: 0 });
  });
  // aiuola fiorita
  const bed = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.12, 40), mat(COL.soil)); bed.scale.z = 0.7; bed.position.set(-10.2, -0.27, 5.3); add(bed);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 0.25 + (i % 5) * 0.22;
    const x = -10.2 + Math.cos(a) * r, z = 5.3 + Math.sin(a) * r * 0.7;
    cyl(0.01, 0.01, 0.3, COL.greenDark, x, -0.08, z, { seg: 5, cast: false });
    ball(0.08, [COL.flower1, COL.flower2, COL.flower3][i % 3], x, 0.09, z, { ico: true, flat: true, detail: 0 });
  }
  box(0.9, 0.1, 0.35, COL.wood, -8.8, 0.15, 3.0); [-9.15, -8.45].forEach(x => box(0.06, 0.45, 0.3, COL.woodDark, x, -0.1, 3.0)); // panchina
  cyl(0.15, 0.17, 0.3, COL.green, -9.0, -0.15, 1.6); cyl(0.02, 0.03, 0.35, COL.green, -8.8, -0.05, 1.6, { rz: -1.0, seg: 8 }); // annaffiatoio
  for (let x = -14.6; x <= -8.2; x += 0.9) box(0.95, 0.75, 0.6, COL.leaf2, x, 0.05, -4.6, { r: 0.25, flat: true }); // siepe
  // cespugli davanti casa e cassetta della posta
  [[-1.0, 4.9], [1.7, 4.9], [-5.2, 4.8], [5.2, 4.8]].forEach(([x, z]) => ball(0.42, COL.leaf, x, -0.12, z, { ico: true, flat: true }));
  box(0.32, 0.26, 0.42, COL.green, 2.6, 0.75, 9.8, { r: 0.08 }); cyl(0.03, 0.03, 1.0, COL.dark, 2.6, 0.18, 9.8, { seg: 8 });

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
  let stop = 0, tween = null, wallScale = 1, roofOpacity = 1;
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
    container.querySelector('#nextLabel').textContent = stop === 0 ? 'Entra in casa' : stop === STOPS.length - 1 ? 'Ricomincia' : 'Avanti';
    container.querySelector('[data-prev]').disabled = stop === 0;
    container.querySelector('#tourZones').innerHTML = zones.filter(z => z.room === s.room)
      .map(z => `<button class="zone-chip" data-zone="${esc(z.id)}">${esc(z.title)}</button>`).join('');
    dotsEl.querySelectorAll('.tour-dot').forEach((d, j) => { d.classList.toggle('is-on', j === stop); d.setAttribute('aria-selected', j === stop); });
    closeZone();
    controls.autoRotate = stop === 0;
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
  goTo(0, true);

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
    // fuori: casa intera; dentro: tetto via e muri a mezza altezza
    const inside = !STOPS[stop].outside;
    wallScale += ((inside ? 0.36 : 1) - wallScale) * k1;
    walls.scale.y = wallScale;
    const tall = wallScale > 0.85;
    doorTops.forEach(m => { m.visible = tall; });
    roofOpacity += ((inside ? 0 : 1) - roofOpacity) * k2;
    roofMat.opacity = wallTopMat.opacity = roofOpacity;
    roof.visible = roofOpacity > 0.02;
    tower.visible = roof.visible;
    lampLight.intensity = 2.2 * roofOpacity;
    towerMats.forEach(m => { m.opacity = roofOpacity * (m.userData.maxOpacity ?? 1); m.depthWrite = roofOpacity > 0.98; });
    flame.scale.y = 1 + Math.sin(now / 140) * 0.12;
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
      Object.values(TEX).forEach(t => t && t.dispose()); if (composer) composer.dispose(); roofMat.dispose(); wallTopMat.dispose();
      envTex.dispose(); pmrem.dispose(); renderer.dispose();
      container.innerHTML = '';
    }
  };
}
