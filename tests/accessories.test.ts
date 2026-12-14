import { expect, it } from 'vitest';
import { Box3, Group } from 'three';
import { dress } from '../apps/web/src/components/avatar/accessories';
import { CARTOON_BODY_IDS, toggleAccessory } from '../src/lib/avatar';
it('switches headwear without resetting other slots', () => {
  expect(toggleAccessory(['satchel', 'bow'], 'beret')).toEqual(['satchel', 'beret']);
  expect(toggleAccessory(['wings', 'glasses'], 'glasses')).toEqual(['wings']);
});
it.each(CARTOON_BODY_IDS)('attaches eyewear to the head and wings to the body of %s', (body) => {
  const root = new Group(),
    head = new Group();
  root.add(head);
  head.position.y = 1.1;
  dress(root, head, body, ['beret', 'glasses', 'wings', 'satchel'], 'cartoon-curls', true);
  expect(head.children).toHaveLength(2);
  expect(root.getObjectByName('accessory-wings')?.parent).toBe(root);
  expect(root.getObjectByName('accessory-glasses')?.parent).toBe(head);
  const box = new Box3().setFromObject(root, true);
  expect(box.max.y).toBeLessThan(2.35);
  expect(box.min.y).toBeGreaterThan(0);
});
