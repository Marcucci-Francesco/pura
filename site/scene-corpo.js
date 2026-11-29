/* Pura · Porta Corpo: figura intera tipo manichino d'artista. */
import { buildBody } from './figura.js?v=12';
export const corpo = {
  id: 'corpo', title: 'Corpo', loading: 'Preparo il corpo…', enterLabel: 'Inizia',
  background: 0xedf1ea, shadow: 7, sun: [9, 6, 5], env: 0.45, polar: [0.15, 0.6], zoom: [2.5, 16],
  build(K) {
    buildBody(K);
    const floor = new K.THREE.Mesh(new K.THREE.CircleGeometry(30, 64), K.mat(0xe2e8dc, { rough: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.26; K.add(floor, K.world, { cast: false });
    return {
      stops: [
        { room: 'insieme', pos: [4.2, 3.2, 8.6], target: [0, 2.0, 0] },
        { room: 'busto', pos: [2.2, 3.4, 4.4], target: [0, 2.8, 0] },
        { room: 'mani', pos: [3.4, 2.2, 2.8], target: [0.9, 1.75, 0] },
        { room: 'gambe', pos: [2.2, 1.4, 4.6], target: [0, 1.0, 0] }
      ],
      anchors: {
        doccia: [0, 2.75, 0.4], deodorante: [0.56, 2.95, 0.12], 'solare-corpo': [-0.6, 3.16, 0.2],
        mani: [0.93, 1.6, 0.18], 'crema-corpo': [-0.25, 1.45, 0.24], rasatura: [0.27, 0.55, 0.18]
      }
    };
  }
};
