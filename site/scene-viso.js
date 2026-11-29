/* Pura · Porta Viso: busto scultura che ruota, con capelli raccolti. */
import { buildHead, buildHair, facePoint } from './figura.js?v=11';
export const viso = {
  id: 'viso', title: 'Viso', loading: 'Preparo il volto…', enterLabel: 'Inizia',
  background: 0xf3eee9, shadow: 6, sun: [9, 6, 5], env: 0.45, polar: [0.2, 0.62], zoom: [2.2, 14],
  build(K) {
    buildHead(K);
    buildHair(K, { style: 'bun' });
    const floor = new K.THREE.Mesh(new K.THREE.CircleGeometry(30, 64), K.mat(0xebe5de, { rough: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -3.33; K.add(floor, K.world, { cast: false });
    return {
      stops: [
        { room: 'insieme', pos: [4.6, 0.9, 7.2], target: [0, -0.5, 0] },
        { room: 'pelle', pos: [2.6, 0.1, 5.0], target: [0, -0.35, 0.5] },
        { room: 'occhi', pos: [1.0, 0.55, 3.3], target: [0, 0.12, 0.7] },
        { room: 'labbra', pos: [1.3, -0.3, 4.0], target: [0, -0.5, 0.7] }
      ],
      anchors: {
        detergente: facePoint(-0.48, -0.22), crema: facePoint(0.48, -0.15), solare: facePoint(0.02, 0.55),
        occhi: facePoint(0.36, 0.06, 0.06), labbra: facePoint(0.12, -0.47, 0.05)
      }
    };
  }
};
