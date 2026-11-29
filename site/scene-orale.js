/* Pura · Porta Igiene orale: bocca in grande con denti e gengive, spazzolino, filo e collutorio. */
import { buildMouth } from './figura.js?v=12';
export const orale = {
  id: 'orale', title: 'Igiene orale', loading: 'Preparo la bocca…', enterLabel: 'Inizia',
  background: 0xeaf2f2, shadow: 6, sun: [9, 6, 5], env: 0.45, polar: [0.12, 0.55], zoom: [2.5, 16],
  build(K) {
    const { THREE, mat, add, world } = K;
    buildMouth(K);
    // spazzolino in bambù
    const brush = new THREE.Group(); brush.position.set(2.45, -1.15, 0.6); brush.rotation.set(0, -0.5, 0); world.add(brush);
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 1.6, 8, 16), K.texMat('legno', 1, 2, 0xffffff, 0.6));
    handle.rotation.z = Math.PI / 2; handle.position.y = 0.08; add(handle, brush);
    const head = new THREE.Mesh(new K.RoundedBoxGeometry(0.42, 0.06, 0.14, 2, 0.03), K.texMat('legno', 1, 1, 0xffffff, 0.6)); head.position.set(-0.85, 0.08, 0); add(head, brush);
    const bristles = new THREE.Mesh(new K.RoundedBoxGeometry(0.38, 0.16, 0.12, 2, 0.03), mat(0xf4f4f0, { rough: 0.8 })); bristles.position.set(-0.85, 0.19, 0); add(bristles, brush);
    // filo interdentale
    const floss = new THREE.Mesh(new K.RoundedBoxGeometry(0.4, 0.14, 0.4, 3, 0.06), mat(0xffffff, { rough: 0.4 })); floss.position.set(2.15, -1.28, -0.55); add(floss, world);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(2.15, -1.2, -0.55), new THREE.Vector3(1.9, -0.9, -0.3), new THREE.Vector3(1.6, -1.2, -0.1)]);
    add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.008, 6), mat(0xeaf6f2)), world, { cast: false });
    // collutorio
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 1.0, 32), mat(0x9fd8d0, { rough: 0.15, opacity: 0.85 })); bottle.position.set(-2.45, -0.85, 0.35); add(bottle, world);
    const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 24), mat(0xffffff, { rough: 0.4 })); capB.position.set(-2.45, -0.26, 0.35); add(capB, world);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), mat(0xe1ecec, { rough: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -1.56; add(floor, world, { cast: false });
    return {
      stops: [
        { room: 'insieme', pos: [3.2, 3.0, 6.8], target: [0, -0.3, 0.3] },
        { room: 'denti', pos: [0.8, 0.6, 4.2], target: [0, 0, 1.1] },
        { room: 'gengive', pos: [-2.6, 1.6, 3.6], target: [-1.0, 0.2, 0.7] },
        { room: 'accessori', pos: [4.8, 1.2, 3.2], target: [1.8, -0.9, 0.2] }
      ],
      anchors: {
        dentifricio: [0, 0.3, 1.62], sensibili: [-0.65, 0.78, 1.32], collutorio: [-2.45, -0.1, 0.45],
        spazzolino: [2.0, -0.9, 0.8], filo: [2.15, -1.05, -0.5]
      }
    };
  }
};
