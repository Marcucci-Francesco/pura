/* Pura · figure "scultura" in codice: testa, capelli, mano, corpo intero, bocca.
   Stile busto in marmo bianco: forme morbide, niente realismo fotografico, colori solo dove servono. */

export const SKIN = 0xf3efe8;          // marmo caldo
const G = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));

// Forma del volto: raggio della testa in una direzione (x, y, z) della sfera unitaria. Il viso guarda verso +z.
function faceRadius(x, y, z) {
  const f = Math.max(0, z) ** 1.5;
  let r = 1;
  r -= 0.13 * f * (G(x, y, -0.34, 0.12, 0.17, 0.11) + G(x, y, 0.34, 0.12, 0.17, 0.11));     // orbite
  r -= 0.02 * f * (G(x, y, -0.34, 0.11, 0.08, 0.05) + G(x, y, 0.34, 0.11, 0.08, 0.05));   // spazio per il bulbo
  r += 0.07 * f * (G(x, y, -0.32, 0.27, 0.2, 0.05) + G(x, y, 0.32, 0.27, 0.2, 0.05));     // arcate sopracciliari
  r += f * (0.08 * G(x, y, 0, 0.06, 0.065, 0.2) + 0.25 * G(x, y, 0, -0.17, 0.085, 0.085));  // naso
  r += 0.08 * f * (G(x, y, -0.11, -0.22, 0.05, 0.04) + G(x, y, 0.11, -0.22, 0.05, 0.04));   // ali del naso
  r -= 0.05 * f * (G(x, y, -0.065, -0.245, 0.025, 0.018) + G(x, y, 0.065, -0.245, 0.025, 0.018)); // narici
  r -= 0.018 * f * G(x, y, 0, -0.33, 0.025, 0.06);                                            // solco sopra il labbro
  r += 0.012 * f * (G(x, y, -0.035, -0.33, 0.012, 0.06) + G(x, y, 0.035, -0.33, 0.012, 0.06)); // creste del solco
  r += f * (0.09 * G(x, y, 0, -0.42, 0.16, 0.035) + 0.1 * G(x, y, 0, -0.5, 0.14, 0.042)); // labbra
  r -= 0.05 * f * G(x, y, 0, -0.46, 0.18, 0.012);                                        // rima della bocca
  r += 0.26 * f * G(x, y, 0, -0.78, 0.21, 0.1);                                           // mento pronunciato e squadrato
  const fs = Math.max(0, z) ** 0.6;
  r += 0.1 * fs * (G(x, y, -0.6, -0.55, 0.15, 0.17) + G(x, y, 0.6, -0.55, 0.15, 0.17));    // angoli della mandibola
  r += 0.035 * f * (G(x, y, -0.5, -0.08, 0.12, 0.1) + G(x, y, 0.5, -0.08, 0.12, 0.1));    // zigomi
  return r;
}
// Da punto della sfera deformata a punto della testa (proporzioni e mandibola)
function shape(px, py, pz) {
  if (py < 0) { const t = Math.min(1, -py); px *= 1 - 0.16 * t ** 2; pz *= 1 - 0.04 * t; if (t > 0.45) py *= 1 + 0.16 * (t - 0.45); }
  if (pz < 0) pz *= 1.08;
  return [px * 0.9, py * 1.1, pz * 0.98];
}

/** Punto sulla superficie del viso, per posizionare i punti cliccabili. x, y = coordinate sul volto (-1..1). */
export function facePoint(x, y, lift = 0.04, at = [0, 0, 0]) {
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  const r = faceRadius(x, y, z) + lift;
  const [a, b, c] = shape(x * r, y * r, z * r);
  return [a + at[0], b + at[1], c + at[2]];
}

/** Testa a busto. makeup = colori del trucco dipinti sulla scultura. */
export function buildHead(K, { at = [0, 0, 0], makeup = false, bust = true, ears = true } = {}) {
  const { THREE, add } = K;
  const group = new THREE.Group(); group.position.set(...at); K.world.add(group);
  const g = new THREE.SphereGeometry(1, 128, 96);
  const pos = g.attributes.position, n = new THREE.Vector3();
  const col = new Float32Array(pos.count * 3);
  const base = new THREE.Color(SKIN), tmp = new THREE.Color();
  const paint = (c, hex, k) => { if (k > 0.002) c.lerp(tmp.set(hex), Math.min(1, k)); };
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    const { x, y, z } = n, f = Math.max(0, z) ** 1.5, r = faceRadius(x, y, z);
    pos.setXYZ(i, ...shape(x * r, y * r, z * r));
    const c = base.clone();
    if (makeup) {
      paint(c, 0xf2b8bf, 0.55 * f * (G(x, y, -0.5, -0.18, 0.14, 0.1) + G(x, y, 0.5, -0.18, 0.14, 0.1)));   // fard
      paint(c, 0xb9a3d6, 0.75 * f * (G(x, y, -0.34, 0.19, 0.14, 0.05) + G(x, y, 0.34, 0.19, 0.14, 0.05))); // ombretto
      paint(c, 0x2b2420, 0.95 * f * (G(x, y, -0.34, 0.135, 0.11, 0.014) + G(x, y, 0.34, 0.135, 0.11, 0.014))); // eyeliner
      paint(c, 0x5a4033, 0.95 * f * (G(x, y, -0.32, 0.275, 0.17, 0.022) + G(x, y, 0.32, 0.275, 0.17, 0.022))); // sopracciglia
      paint(c, 0xb8323f, 1.6 * f * G(x, y, 0, -0.46, 0.2, 0.075));                                         // rossetto
    } else {
      paint(c, 0xe2b9b5, 0.8 * f * G(x, y, 0, -0.46, 0.2, 0.075));                                         // labbra naturali
      paint(c, 0xd9cfc3, 0.5 * f * (G(x, y, -0.32, 0.275, 0.17, 0.022) + G(x, y, 0.32, 0.275, 0.17, 0.022)));
    }
    paint(c, 0x9b8c80, 0.6 * f * (G(x, y, -0.065, -0.245, 0.02, 0.014) + G(x, y, 0.065, -0.245, 0.02, 0.014))); // narici in ombra
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
  K.texMats.push(skin);
  add(new THREE.Mesh(g, skin), group);
  const plain = K.mat(SKIN, { rough: 0.55 });
  buildEyes(K, group, makeup);
  if (ears) [-1, 1].forEach(s => {                                  // orecchie
    const e = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), plain);
    e.scale.set(0.09, 0.26, 0.17); e.position.set(s * 0.8, 0.02, -0.06); e.rotation.y = s * 0.25; add(e, group);
  });
  if (bust) {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 0.8, 48), plain); neck.position.set(0, -1.32, -0.12); add(neck, group);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.62), plain);
    sh.scale.set(1.95, 0.7, 0.9); sh.position.set(0, -2.2, -0.12); add(sh, group);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.5, 64), K.mat(0xe9e5de, { rough: 0.7 })); ped.position.set(0, -2.62, -0.12); add(ped, group);
    const ped2 = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.14, 64), K.mat(0xdedad3, { rough: 0.7 })); ped2.position.set(0, -2.92, -0.12); add(ped2, group);
  }
  return group;
}

// Texture dell'occhio disegnata al volo: sclera, iride con raggi, pupilla, riflesso
let eyeTex = null;
function eyeTexture(THREE) {
  if (eyeTex) return eyeTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, 512, 256);
  const cx = 128, cy = 128;                                      // davanti del bulbo (u = 0.25)
  const rad = g.createRadialGradient(cx, cy, 6, cx, cy, 36);
  rad.addColorStop(0, '#3a2a20'); rad.addColorStop(0.45, '#6b5440'); rad.addColorStop(0.85, '#8a7058'); rad.addColorStop(1, '#4a3a30');
  g.fillStyle = rad; g.beginPath(); g.arc(cx, cy, 36, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(40,28,20,.35)'; g.lineWidth = 1;
  for (let a = 0; a < Math.PI * 2; a += 0.18) { g.beginPath(); g.moveTo(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15); g.lineTo(cx + Math.cos(a) * 33, cy + Math.sin(a) * 33); g.stroke(); }
  g.fillStyle = '#141010'; g.beginPath(); g.arc(cx, cy, 14, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(cx - 7, cy - 8, 5, 0, Math.PI * 2); g.fill();
  eyeTex = new THREE.CanvasTexture(c); eyeTex.colorSpace = THREE.SRGBColorSpace;
  return eyeTex;
}
function buildEyes(K, group, makeup) {
  const { THREE, add } = K;
  const eyeM = new THREE.MeshStandardMaterial({ map: eyeTexture(THREE), roughness: 0.15 }); K.texMats.push(eyeM);
  const lidM = K.mat(SKIN, { rough: 0.55 });
  const lashM = K.mat(0x1d1714, { rough: 0.6 });
  const R = 0.125;                                             // proporzione reale: l'occhio è ~1/5 della larghezza del viso
  [-1, 1].forEach(s => {
    const sp = facePoint(s * 0.34, 0.112, 0);
    const c = new THREE.Vector3(sp[0], sp[1], sp[2] - 0.075);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), eyeM);
    eye.position.copy(c); eye.rotation.y = -s * 0.06; add(eye, group, { cast: false });
    // palpebre: calotte appena più grandi del bulbo, lasciano scoperta iride e pupilla
    const tilt = 0.28, axis = new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt));
    const up = new THREE.Mesh(new THREE.SphereGeometry(R * 1.1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.3), lidM);
    up.position.copy(c); up.rotation.x = tilt; add(up, group);
    const lo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.06, 40, 16, 0, Math.PI * 2, Math.PI * 0.74, Math.PI * 0.26), lidM);
    lo.position.copy(c); lo.rotation.x = -0.3; add(lo, group);
    // bordo della palpebra superiore (e ciglia nel trucco): anello sul margine della calotta
    const rim = (radius, tube, m) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.1 * Math.sin(Math.PI * 0.3), tube, 8, 48), m);
      ring.position.copy(c).addScaledVector(axis, R * 1.1 * Math.cos(Math.PI * 0.3));
      ring.rotation.x = -Math.PI / 2 + tilt; add(ring, group, { cast: false });
    };
    rim(0, 0.012, lidM);
    if (makeup) rim(0, 0.016, lashM);
  });
}

/** Capelli scolpiti. style: 'bun' (raccolti) oppure 'long' (lunghi sciolti). */
export function buildHair(K, { at = [0, 0, 0], style = 'bun', color = 0x7a5a45 } = {}) {
  const { THREE, add } = K;
  const group = new THREE.Group(); group.position.set(...at); K.world.add(group);
  const hairM = new THREE.MeshStandardMaterial({ color, roughness: 0.7 }); K.texMats.push(hairM);
  // calotta continua: sopra l'attaccatura sta fuori dalla testa, sotto rientra dentro (bordo liscio, come scolpito)
  const cap = new THREE.SphereGeometry(1, 160, 120);
  const p = cap.attributes.position, v = new THREE.Vector3();
  const sm = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  const long = style === 'long';
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const th = Math.abs(Math.atan2(v.x, v.z)), L = sm(0.45, 1.45, th), B = sm(1.45, 2.3, th);
    const lon = Math.atan2(v.x, v.z), groove = 0.014 * Math.sin(lon * 34 + v.y * 3);
    if (long) {
      // capelli lunghi: dalla fronte scendono ai lati e dietro fino alle spalle, come una tenda continua
      const hang = sm(0.5, 1.05, th);                          // 0 sul viso, 1 ai lati e dietro
      const hairline = 0.52 - 0.62 * L - 0.9 * B;              // scende sulle tempie, nessuno stacco all'orecchio
      const top = sm(-0.03, 0.09, v.y - hairline);              // calotta sopra l'attaccatura
      const curtain = hang * sm(0.25, 0.0, v.y);               // parte che pende (si sovrappone alla calotta: niente buchi)
      const m = Math.max(top, curtain);
      if (v.y < 0 && hang > 0.01) {
        const hz = Math.hypot(v.x, v.z) || 1, rr = (1.07 + groove + 0.06 * (-v.y) - 0.12 * Math.max(0, -v.y - 0.75)) * (0.8 + 0.2 * m);
        const yy = v.y * (1 + 1.55 * hang);
        const dx = v.x / hz * rr, dz = v.z / hz * rr;
        const sx = v.x * (0.8 + m * 0.27), sz = v.z * (0.8 + m * 0.27);
        const k = hang;                                           // mescolo tra forma della testa e tenda dritta
        const [ax, ay, az] = shape(sx, v.y * (0.8 + m * 0.27), sz);
        p.setXYZ(i, ax * (1 - k) + dx * 0.88 * k, ay * (1 - k) + yy * 1.16 * k, az * (1 - k) + (dz < 0 ? dz * 1.05 : dz) * k);
      } else {
        const r = 0.8 + m * (0.265 + groove + 0.03 * Math.max(0, v.y));
        p.setXYZ(i, ...shape(v.x * r, v.y * r, v.z * r));
      }
    } else {
      const hairline = 0.52 - 0.4 * L - 0.58 * B;               // fronte alta, tempie, sopra l'orecchio, nuca
      const m = sm(-0.06, 0.12, v.y - hairline);
      const r = 0.8 + m * (0.265 + groove + 0.03 * Math.max(0, v.y));
      p.setXYZ(i, ...shape(v.x * r, v.y * r, v.z * r));
    }
  }
  cap.computeVertexNormals();
  add(new THREE.Mesh(cap, hairM), group);
  if (!long) {
    const bun = new THREE.Mesh(new THREE.TorusKnotGeometry(0.22, 0.12, 80, 12, 2, 3), hairM);
    bun.position.set(0, 0.85, -1.0); bun.rotation.x = 0.6; add(bun, group);
  }
  return group;
}

/** Mano scultura con unghie colorate (per lo smalto). */
export function buildHand(K, { at = [0, 0, 0], rot = [0, 0, 0], nail = 0xb8323f } = {}) {
  const { THREE, add } = K;
  const group = new THREE.Group(); group.position.set(...at); group.rotation.set(...rot); K.world.add(group);
  const skin = K.mat(SKIN, { rough: 0.55 }), nailM = K.mat(nail, { rough: 0.25 });
  const palm = new THREE.Mesh(new K.RoundedBoxGeometry(0.62, 0.7, 0.2, 4, 0.09), skin); add(palm, group);
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.7, 32), skin); wrist.position.y = -0.62; wrist.scale.z = 0.7; add(wrist, group);
  const tips = [];
  [[-0.23, 0.34], [-0.08, 0.4], [0.08, 0.38], [0.22, 0.3]].forEach(([x, len]) => {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, len, 6, 16), skin);
    f.position.set(x, 0.35 + len / 2 + 0.02, 0); add(f, group);
    const nl = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 10), nailM);
    nl.scale.set(0.95, 1.3, 0.45); nl.position.set(x, 0.35 + len + 0.03, 0.045); add(nl, group);
    tips.push(nl);
  });
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.3, 6, 16), skin);
  th.position.set(0.36, 0.0, 0.05); th.rotation.z = -0.9; add(th, group);
  const tn = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 10), nailM); tn.scale.set(0.95, 1.3, 0.45);
  tn.position.set(0.52, 0.13, 0.1); tn.rotation.z = -0.9; add(tn, group);
  return { group, tips };
}

/** Corpo intero tipo manichino d'artista, alto circa 4 unità, piedi a y = 0. */
export function buildBody(K, { at = [0, 0, 0] } = {}) {
  const { THREE, add } = K;
  const group = new THREE.Group(); group.position.set(...at); K.world.add(group);
  const m = K.mat(SKIN, { rough: 0.55 });
  const part = (geo, x, y, z, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.scale.set(sx, sy, sz); add(o, group); return o;
  };
  // busto (profilo ruotato: fianchi, vita, petto, spalle)
  const prof = [[0.01, 1.85], [0.5, 1.9], [0.56, 2.05], [0.47, 2.4], [0.5, 2.7], [0.58, 2.95], [0.55, 3.15], [0.3, 3.3], [0.16, 3.35]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  part(new THREE.LatheGeometry(prof, 64), 0, 0, 0, 0, 0, 1, 1, 0.62);
  part(new THREE.CylinderGeometry(0.13, 0.16, 0.3, 32), 0, 3.45, 0);                                   // collo
  part(new THREE.SphereGeometry(0.33, 48, 32), 0, 3.85, 0.02, 0, 0, 0.88, 1.18, 0.98);                  // testa
  [-1, 1].forEach(s => {
    part(new THREE.SphereGeometry(0.17, 32, 20), s * 0.6, 3.08, 0);                                       // spalla
    part(new THREE.CapsuleGeometry(0.12, 0.62, 8, 20), s * 0.72, 2.7, 0, 0, s * 0.18);                    // braccio
    part(new THREE.CapsuleGeometry(0.1, 0.58, 8, 20), s * 0.86, 2.02, 0.05, -0.12, s * 0.1);              // avambraccio
    part(new K.RoundedBoxGeometry(0.2, 0.3, 0.1, 3, 0.04), s * 0.92, 1.6, 0.09, -0.1, s * 0.08);         // mano
    part(new THREE.CapsuleGeometry(0.2, 0.75, 8, 20), s * 0.25, 1.35, 0);                                 // coscia
    part(new THREE.SphereGeometry(0.15, 24, 16), s * 0.25, 0.9, 0.03);                                    // ginocchio
    part(new THREE.CapsuleGeometry(0.14, 0.62, 8, 20), s * 0.25, 0.5, 0);                                  // polpaccio
    part(new K.RoundedBoxGeometry(0.2, 0.12, 0.4, 3, 0.05), s * 0.25, 0.08, 0.08);                         // piede
  });
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.25, 64), K.mat(0xe9e5de, { rough: 0.7 })); ped.position.y = -0.13; add(ped, group);
  return group;
}

/** Bocca in grande: gengive, denti, lingua. Il davanti è verso +z. */
export function buildMouth(K, { at = [0, 0, 0] } = {}) {
  const { THREE, add } = K;
  const group = new THREE.Group(); group.position.set(...at); K.world.add(group);
  const gum = K.mat(0xe9a1a6, { rough: 0.45 }), tooth = K.mat(0xfbf9f2, { rough: 0.25 }), tongue = K.mat(0xd9727b, { rough: 0.5 });
  const R = 1.25;
  [[0.62, 1], [-0.62, -1]].forEach(([y, s]) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(s > 0 ? R : R * 0.95, 0.3, 24, 64, Math.PI), gum);
    t.rotation.x = Math.PI / 2; t.scale.set(1, 1.15, 0.9); t.position.y = y; add(t, group);
    // arcata a ellisse: denti uno accanto all'altro, dal centro verso il fondo, metà dentro la gengiva
    const Rx = s > 0 ? R : R * 0.95, Rz = (s > 0 ? R : R * 0.95) * 1.15;
    const types = [[0.25, 0.4, 0.12, 'i'], [0.2, 0.36, 0.12, 'i'], [0.21, 0.4, 0.16, 'c'], [0.21, 0.32, 0.22, 'p'], [0.21, 0.31, 0.22, 'p'], [0.3, 0.29, 0.27, 'm'], [0.29, 0.28, 0.27, 'm'], [0.27, 0.27, 0.26, 'm']];
    const pt = (a) => new THREE.Vector3(Rx * Math.cos(a), 0, Rz * Math.sin(a));
    [-1, 1].forEach(side => {
      let a = Math.PI / 2, prev = pt(a);
      types.forEach(([w, h, d, kind]) => {
        // avanzo lungo l'ellisse finché ho percorso la larghezza del dente
        let a2 = a, p2 = prev, len = 0;
        while (len < w && a2 > 0.02 && a2 < Math.PI - 0.02) { a2 -= side * 0.004; const q = pt(a2); len += q.distanceTo(p2); p2 = q; }
        const mid = (a + a2) / 2, mp = pt(mid);
        const geo = new K.RoundedBoxGeometry(w * 1.03, h, d, 4, Math.min(w, d) * (kind === 'c' ? 0.45 : 0.32));
        const th = new THREE.Mesh(geo, tooth);
        th.position.set(mp.x, y - s * (0.33 + h / 2 - 0.12), mp.z);
        th.rotation.y = Math.atan2(mp.x, mp.z / 1.15) + Math.PI;   // faccia verso l'esterno dell'arcata
        add(th, group);
        a = a2; prev = p2;
      });
    });
  });
  const tg = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), tongue);
  tg.scale.set(0.85, 0.22, 1.0); tg.position.set(0, -0.62, 0.15); add(tg, group);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.5, 0.2, 64), K.mat(0xe9e5de, { rough: 0.7 })); base.position.y = -1.45; add(base, group);
  return group;
}
