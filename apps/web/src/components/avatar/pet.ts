import * as T from 'three';
import type { PetId } from '../../../../../src/lib/avatar';
import type { Action } from './motion';

type Point = [number, number, number];
export function createPet(parent: T.Group, id: PetId) {
  const cat = id === 'cat',
    dog = id === 'dog',
    rabbit = id === 'rabbit';
  const fur = cat ? '#ed9545' : dog ? '#ce803f' : '#fff5e6',
    cream = '#fff4da',
    ink = '#362334',
    pink = '#f48b88',
    accent = cat ? '#b85427' : dog ? '#653926' : '#f5adac';
  const root = new T.Group(),
    head = new T.Group(),
    tail = new T.Group();
  parent.add(root);
  root.add(head, tail);
  root.name = 'pet-' + id;
  root.scale.setScalar(0.255);
  head.position.set(0, 1.32, 0.05);
  tail.position.set(0.29, 0.4, -0.23);
  function shape(
    g: T.Object3D,
    color: string,
    pos: Point,
    size: Point,
    geo: T.BufferGeometry = new T.SphereGeometry(1, 20, 14),
  ) {
    const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.82 }));
    mesh.userData.wardrobe = true;
    mesh.position.set(...pos);
    mesh.scale.set(...size);
    g.add(mesh);
    return mesh;
  }
  shape(root, fur, [0, 0.56, 0], [0.54, 0.56, 0.49]);
  shape(root, cream, [0, 0.45, 0.24], [0.38, 0.42, 0.29]);
  shape(head, fur, [0, 0, 0], [0.77, 0.66, 0.64]);
  const ears: T.Mesh[] = [];
  for (const s of [-1, 1]) {
    shape(root, fur, [s * 0.39, 0.27, -0.04], [0.25, 0.26, 0.34]);
    shape(root, cream, [s * 0.23, 0.17, 0.36], [0.18, 0.17, 0.25]);
    const ear = cat
      ? shape(head, fur, [s * 0.47, 0.55, 0], [0.32, 0.76, 0.33], new T.ConeGeometry(1, 1, 16))
      : dog
        ? shape(head, accent, [s * 0.68, 0.01, 0], [0.24, 0.51, 0.32])
        : shape(head, fur, [s * 0.32, 0.81, 0], [0.2, 0.6, 0.19]);
    ear.rotation.z = s * (dog ? 0.28 : -0.3);
    ears.push(ear);
    if (rabbit) shape(ear, pink, [0, 0, 0.76], [0.59, 0.75, 0.32]);
    if (cat) shape(ear, pink, [0, -0.14, 0.61], [0.43, 0.46, 0.31], new T.ConeGeometry(1, 1, 12));
    if (dog && s === 1) shape(head, accent, [0.31, 0.065, 0.477], [0.247, 0.285, 0.108]);
    shape(head, ink, [s * 0.288, 0.012, 0.597], [0.09, 0.118, 0.064]);
    shape(head, '#ffffff', [s * 0.288 - 0.026, 0.063, 0.65], [0.031, 0.033, 0.019]);
    shape(head, pink, [s * 0.412, -0.13, 0.519], [0.086, 0.044, 0.036]);
    shape(head, cream, [s * 0.107, -0.162, 0.594], [0.151, 0.12, 0.086]);
    if (cat)
      shape(head, accent, [s * 0.165, 0.424, 0.475], [0.046, 0.121, 0.052]).rotation.z = -s * 0.25;
  }
  shape(head, dog ? ink : '#a9514b', [0, -0.091, 0.68], [dog ? 0.098 : 0.068, 0.055, 0.046]);
  if (dog) shape(head, pink, [0, -0.278, 0.626], [0.068, 0.086, 0.036]);
  shape(root, cat ? '#258c85' : dog ? '#ba3841' : '#7b69c9', [0, 0.827, 0], [0.53, 0.101, 0.51]);
  shape(root, '#ffbf39', [0, 0.734, 0.53], [0.104, 0.107, 0.067]);
  if (rabbit) shape(tail, cream, [0.24, 0, 0], [0.214, 0.214, 0.214]);
  else {
    const curve = new T.CatmullRomCurve3(
      [
        [0, 0, 0],
        [0.33, 0.03, 0],
        [0.54, 0.32, 0],
        [0.52, 0.6, 0],
      ].map((p) => new T.Vector3(...p)),
    );
    shape(tail, fur, [0, 0, 0], [1, 1, 1], new T.TubeGeometry(curve, 20, 0.12, 10, false));
    shape(tail, cream, [0.52, 0.6, 0], [0.126, 0.162, 0.126]);
  }
  return (action: Action, t: number, still = false) => {
    const time = still ? 0 : t;
    const excited = action === 'happy' || action === 'dance' || action === 'clap';
    root.position.set(0.626, excited ? 0.105 * Math.max(0, Math.sin(time * 5.4)) : 0, 0.25);
    root.rotation.y = -0.22;
    head.rotation.z = 0.065 * Math.sin(time * 2) + (action === 'think' && !still ? 0.21 : 0);
    head.rotation.x = 0.04 * Math.sin(time * 2.8);
    tail.rotation.z = 0.25 + 0.29 * Math.sin(time * (excited ? 12 : 4));
    ears.forEach(
      (ear, i) =>
        (ear.rotation.z = (i ? 1 : -1) * ((dog ? 0.28 : -0.3) + 0.075 * Math.sin(time * 4))),
    );
  };
}
