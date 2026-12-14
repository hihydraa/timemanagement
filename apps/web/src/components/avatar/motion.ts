import * as T from 'three';
import { dress } from './accessories';
import type { CartoonBodyId, Accessory, HairId } from '../../../../../src/lib/avatar';

export type Action = 'idle' | 'wave' | 'happy' | 'dance' | 'rest' | 'think' | 'clap';
type XYZ = [number, number, number];
type Arm = { sleeve: number; arm: number; fingers: number[]; shoulder: XYZ; elbow: XYZ; hand: XYZ };
type Fit = { neck: number; arms: [Arm, Arm] };
// Joint centers in normalized avatar coordinates, viewer's left then right.
const fits: Record<CartoonBodyId, Fit> = {
  'cartoon-male': {
    neck: 1.1,
    arms: [
      {
        sleeve: 17,
        arm: 11,
        fingers: [26, 30, 33, 44, 49],
        shoulder: [-0.223, 0.99, -0.07],
        elbow: [-0.431, 0.88, -0.073],
        hand: [-0.66, 0.809, -0.066],
      },
      {
        sleeve: 24,
        arm: 12,
        fingers: [29, 32, 46, 48, 50, 54],
        shoulder: [0.257, 0.99, -0.07],
        elbow: [0.462, 0.88, -0.067],
        hand: [0.68, 0.81, -0.06],
      },
    ],
  },
  'cartoon-female': {
    neck: 1.27,
    arms: [
      {
        sleeve: 14,
        arm: 27,
        fingers: [18, 20, 23, 34],
        shoulder: [-0.202, 1.166, 0.05],
        elbow: [-0.431, 1.126, 0.05],
        hand: [-0.69, 1.105, 0.048],
      },
      {
        sleeve: 26,
        arm: 28,
        fingers: [12, 17],
        shoulder: [0.202, 1.166, 0.05],
        elbow: [0.431, 1.126, 0.05],
        hand: [0.69, 1.105, 0.048],
      },
    ],
  },
  'cartoon-elf': {
    neck: 1.055,
    arms: [
      {
        sleeve: 24,
        arm: 39,
        fingers: [4, 47],
        shoulder: [-0.207, 0.935, 0.071],
        elbow: [-0.368, 0.763, 0.068],
        hand: [-0.55, 0.603, 0.083],
      },
      {
        sleeve: 26,
        arm: 28,
        fingers: [1, 50],
        shoulder: [0.207, 0.935, 0.071],
        elbow: [0.368, 0.763, 0.068],
        hand: [0.55, 0.603, 0.083],
      },
    ],
  },
};

function rigArm(
  root: T.Group,
  model: T.Object3D,
  arm: Arm,
  side: number,
  body: CartoonBodyId,
  skirt: boolean,
) {
  const get = (id: number) => model.getObjectByName('tripo_part_' + id) as T.Mesh;
  const source = get(arm.arm);
  // The two human models were exported palms forward. The elf already has neutral wrists.
  const rest =
    body === 'cartoon-male'
      ? { spread: 0.4, roll: 1.38, bend: 0.13 }
      : body === 'cartoon-female'
        ? { spread: 0.38, roll: 1.48, bend: 0.1 }
        : { spread: 0.3, roll: 0, bend: 0 };
  const shoulder = new T.Bone(),
    elbow = new T.Bone();
  const a = new T.Vector3(...arm.shoulder),
    b = new T.Vector3(...arm.elbow);
  const upper = b.clone().sub(a).normalize(),
    lower = new T.Vector3(...arm.hand).sub(b).normalize();
  shoulder.position.copy(a);
  elbow.position.subVectors(b, a);
  root.add(shoulder);
  shoulder.add(elbow);
  shoulder.attach(get(arm.sleeve));
  if (arm.arm === 11) shoulder.attach(get(51));
  const wrist = new T.Bone();
  elbow.add(wrist);
  for (const id of arm.fingers) wrist.attach(get(id));
  // Bake quantized GLB positions into float coordinates before skinning the elbow.
  const geo = source.geometry.clone();
  for (const key of ['position', 'normal']) {
    const attr = geo.getAttribute(key);
    if (!attr) continue;
    const data = new T.Float32BufferAttribute(new Float32Array(attr.count * 3), 3);
    for (let i = 0; i < attr.count; i++) data.setXYZ(i, attr.getX(i), attr.getY(i), attr.getZ(i));
    geo.setAttribute(key, data);
  }
  geo.applyMatrix4(source.matrixWorld);
  const pos = geo.getAttribute('position'),
    v = new T.Vector3();
  const indices: number[] = [],
    weights: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const d = v.fromBufferAttribute(pos, i).sub(b).dot(upper);
    const w = T.MathUtils.smoothstep(d, -0.076, 0.076);
    const roll = rest.roll && T.MathUtils.smoothstep(v.dot(lower), 0, 0.17);
    indices.push(0, 1, 2, 0);
    weights.push(1 - w, w * (1 - roll), w * roll, 0);
  }
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4));
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  const skin = new T.SkinnedMesh(geo, source.material);
  skin.userData.wardrobe = true;
  skin.frustumCulled = false;
  source.removeFromParent();
  root.add(skin);
  root.updateWorldMatrix(true, true);
  skin.bind(new T.Skeleton([shoulder, elbow, wrist]));
  const target = new T.Vector3(),
    inv = new T.Quaternion();
  return (action: Action, t: number, mix: number) => {
    const beat = Math.sin(7 * t),
      wave = action === 'wave' && side === 1;
    const think = action === 'think' && side === -1;
    const clap = action === 'clap';
    const lift = wave
      ? 1.36
      : clap
        ? 0.08 - (arm.shoulder[1] > 1 ? 0.16 : 0.24) * beat
        : think
          ? -0.19
          : action === 'happy'
            ? 1.86 + 0.12 * beat
            : action === 'dance'
              ? 0.69 + side * 0.25 * beat
              : 0;
    const bend = wave
      ? 2.65 + 0.34 * beat
      : clap
        ? 1.78
        : think
          ? 2.77
          : action === 'happy'
            ? 2.12
            : lift;
    const swing = 0.025 * Math.sin(t * 2 + side);

    const active = wave || think || clap || action === 'happy' || action === 'dance' ? mix : 0;
    const angle =
      T.MathUtils.lerp(rest.spread + (skirt ? 0.22 : 0), 0.3, active) + swing + lift * mix;
    const reach =
      (clap ? 1.65 : think ? 1.75 : wave ? 0.52 : 0.16) * mix +
      0.07 -
      (rest.roll ? (1 - active) * 0.26 : 0);
    target.set(side * Math.sin(angle), -Math.cos(angle), reach).normalize();
    shoulder.quaternion.setFromUnitVectors(upper, target);
    const fore = (skirt ? 0.24 : 0.09) - rest.bend * (1 - active) + bend * mix;
    target.set(
      side * (clap ? -0.84 - 0.62 * beat : think ? -0.79 : Math.sin(fore)),
      -Math.cos(fore),
      clap ? 0.88 : think ? 0.52 : 0.22,
    );
    if (clap || think) target.lerp(new T.Vector3(side * 0.09, -1, 0.22), 1 - mix);
    target.normalize();
    elbow.quaternion.setFromUnitVectors(lower, target);
    wrist.quaternion.setFromAxisAngle(lower, side * rest.roll * (1 - active));
    elbow.quaternion.premultiply(inv.copy(shoulder.quaternion).invert());
  };
}

export function createRig(
  parent: T.Group,
  model: T.Object3D,
  body: CartoonBodyId,
  accessories: Accessory[] = [],
  style: HairId | null = null,
) {
  const fit = fits[body];
  const root = new T.Group();
  root.matrixAutoUpdate = false;
  root.matrix.copy(parent.matrix).invert();
  parent.add(root);
  const head = new T.Group();
  head.position.y = fit.neck;
  root.add(head);
  parent.updateMatrixWorld(true);
  const skirt = !!parent.getObjectByName('cartoon-berry');
  const arms = fit.arms.map((arm, i) => rigArm(root, model, arm, i ? 1 : -1, body, skirt));
  const pieces: T.Object3D[] = [];
  model.traverse((o) => {
    if (o instanceof T.Mesh && new T.Box3().setFromObject(o, true).min.y > fit.neck - 0.045)
      pieces.push(o);
  });
  const hair = parent.getObjectByName('cartoon-swept');
  if (hair) pieces.push(hair);
  for (const part of pieces) head.attach(part);
  dress(root, head, body, accessories, style, skirt);
  const origin = parent.position.clone(),
    scale = parent.scale.clone();
  return (action: Action, t: number, still = false) => {
    const mix = still ? 0 : T.MathUtils.smoothstep(t, 0, 0.36);
    const breath = still ? 0 : Math.sin(t * 2.15);
    const dance = action === 'dance' ? Math.sin(7 * t) * mix : 0;
    const rest = action === 'rest' ? mix : 0;
    const jump = action === 'happy' ? Math.max(0, Math.sin(t * 5.4)) ** 0.85 * mix : 0;
    parent.scale.copy(scale);
    parent.scale.y *= 1 + 0.006 * breath - 0.018 * rest;
    parent.position.copy(origin);
    parent.position.y *= parent.scale.y / scale.y;
    parent.position.y += 0.1 * jump;
    parent.rotation.y = dance * 0.21;
    head.rotation.set(
      0.025 * breath + 0.24 * rest,
      0.08 * Math.sin(t * 1.3) * mix,
      0.1 * dance +
        (action === 'think' ? 0.17 : action === 'wave' ? 0.085 : 0) * mix +
        0.018 * breath,
    );
    for (const arm of arms) arm(action, t, mix);
  };
}
