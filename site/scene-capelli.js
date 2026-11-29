/* Pura · Porta Capelli: busto con capelli lunghi scolpiti, vista anche da dietro. */
import { buildHead, buildHair } from './figura.js?v=12';
export const capelli = {
  id: 'capelli', title: 'Capelli', loading: 'Preparo i capelli…', enterLabel: 'Inizia',
  background: 0xeff0f3, shadow: 6, sun: [9, 6, 5], env: 0.45, polar: [0.12, 0.62], zoom: [2.4, 14],
  build(K) {
    buildHead(K, { ears: false });   // i capelli sciolti coprono le orecchie
    buildHair(K, { style: 'long', color: 0x8a6448 });
    const floor = new K.THREE.Mesh(new K.THREE.CircleGeometry(30, 64), K.mat(0xe6e7eb, { rough: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -3.33; K.add(floor, K.world, { cast: false });
    return {
      stops: [
        { room: 'insieme', pos: [-4.8, 1.2, 6.8], target: [0, -0.4, 0] },
        { room: 'cute', pos: [2.6, 4.6, -3.2], target: [0, 0.9, -0.3] },
        { room: 'lunghezze', pos: [-2.2, -0.3, -6.0], target: [0, -0.9, -0.6] }
      ],
      anchors: {
        shampoo: [0, 1.36, -0.25], antiforfora: [0.45, 1.22, -0.55],
        balsamo: [0.35, -1.0, -1.18], tinta: [-0.55, -0.2, -1.12], styling: [-0.7, 0.75, -0.62]
      }
    };
  }
};
