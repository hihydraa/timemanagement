import { expect, it } from 'vitest';
import { Group, Box3 } from 'three';
import { PET_IDS } from '../src/lib/avatar';
import { createPet } from '../apps/web/src/components/avatar/pet';
it.each(PET_IDS)('keeps %s in frame, celebrates and respects reduced motion', (pet) => {
  const stage = new Group();
  const move = createPet(stage, pet);
  move('idle', 0, true);
  const bounds = () => new Box3().setFromObject(stage, true);
  const base = bounds();
  expect(base.min.x).toBeGreaterThan(0.34);
  expect(base.max.x).toBeLessThan(0.94);
  expect(base.min.y).toBeCloseTo(0, 2);
  move('happy', 0.28);
  expect(bounds().min.y).toBeGreaterThan(0.09);
  move('happy', 0.28, true);
  expect(bounds().equals(base)).toBe(true);
});
