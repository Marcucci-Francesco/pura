/* Pura · Porta Trucco: busto truccato (colori dipinti sulla scultura) e una mano con lo smalto. */
import { buildHead, buildHair, buildHand, facePoint } from './figura.js?v=10';
export const trucco = {
  id: 'trucco', title: 'Trucco', loading: 'Preparo il trucco…', enterLabel: 'Inizia',
  background: 0xf5ecee, shadow: 6, sun: [9, 6, 5], env: 0.45, polar: [0.2, 0.62], zoom: [2.2, 14],
  build(K) {
    buildHead(K, { makeup: true });
    buildHair(K, { style: 'bun', color: 0x4a3328 });
    const hand = buildHand(K, { at: [1.55, -1.15, 0.55], rot: [-0.25, -0.5, 0.35], nail: 0xb8323f });
    const floor = new K.THREE.Mesh(new K.THREE.CircleGeometry(30, 64), K.mat(0xefe3e5, { rough: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -3.33; K.add(floor, K.world, { cast: false });
    const nailPos = new K.THREE.Vector3(); hand.tips[1].getWorldPosition(nailPos);
    return {
      stops: [
        { room: 'insieme', pos: [4.4, 0.6, 7.4], target: [0.4, -0.6, 0] },
        { room: 'viso', pos: [2.4, 0.2, 4.6], target: [0, -0.15, 0.5] },
        { room: 'occhi', pos: [-1.0, 0.6, 3.3], target: [0, 0.18, 0.7] },
        { room: 'labbra', pos: [1.3, -0.3, 4.0], target: [0, -0.5, 0.7] },
        { room: 'mani', pos: [3.4, -0.5, 3.4], target: [1.55, -0.85, 0.55] }
      ],
      anchors: {
        fondotinta: facePoint(0.5, -0.17), struccante: facePoint(-0.5, -0.17),
        mascara: facePoint(-0.36, 0.1, 0.06), sopracciglia: facePoint(0.32, 0.3, 0.05),
        rossetto: facePoint(0.12, -0.46, 0.05), smalto: [nailPos.x, nailPos.y + 0.05, nailPos.z + 0.06]
      }
    };
  }
};
