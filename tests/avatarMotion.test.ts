import { expect, it } from 'vitest';
import { Group, Mesh, BoxGeometry, SkinnedMesh, Vector3 } from 'three';
import { createRig } from '../apps/web/src/components/avatar/motion';
import { CARTOON_BODY_IDS } from '../src/lib/avatar';

it.each(CARTOON_BODY_IDS)('keeps %s arm weights normalized and resets for snapshots', (body) => {
  const parent = new Group(),
    model = new Group();
  parent.add(model);
  for (let i = 0; i < 55; i++) {
    const mesh = new Mesh(new BoxGeometry(0.1, 0.1, 0.1));
    mesh.name = 'tripo_part_' + i;
    model.add(mesh);
  }
  const rig = createRig(parent, model, body);
  const arms: SkinnedMesh[] = [];
  parent.traverse((o) => {
    if (o instanceof SkinnedMesh) arms.push(o);
  });
  expect(arms).toHaveLength(2);
  for (const arm of arms) {
    const w = arm.geometry.getAttribute('skinWeight');
    for (let i = 0; i < w.count; i++) expect(w.getX(i) + w.getY(i) + w.getZ(i)).toBeCloseTo(1);
  }
  const pose = () => arms[1]!.skeleton.bones[1]!.getWorldPosition(new Vector3());
  rig('idle', 0, true);
  const neutral = pose();
  const wrist = arms[1]!.skeleton.bones[2]!.quaternion;
  const relaxed = wrist.clone();
  expect(Math.abs(wrist.w)).toBeCloseTo(
    body === 'cartoon-elf' ? 1 : Math.cos((body === 'cartoon-male' ? 1.38 : 1.48) / 2),
  );
  rig('wave', 1);
  expect(wrist.w).toBeCloseTo(1);
  expect(pose().distanceTo(neutral)).toBeGreaterThan(0.1);
  for (const action of ['happy', 'dance', 'rest', 'think', 'clap'] as const) {
    rig(action, 1);
    expect(Number.isFinite(pose().length())).toBe(true);
  }
  rig('idle', 0, true);
  expect(wrist.angleTo(relaxed)).toBeLessThan(0.0001);
  expect(pose().distanceTo(neutral)).toBeLessThan(0.0001);
});
