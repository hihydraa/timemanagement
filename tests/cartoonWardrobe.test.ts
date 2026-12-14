import { expect, it } from 'vitest';
import { Box3, Group, Mesh } from 'three';
import { clothing, sweptBun } from '../apps/web/src/components/avatar/cartoonWardrobe';

it.each(['cartoon-male', 'cartoon-female', 'cartoon-elf'] as const)(
  'fits separate wardrobe meshes on %s',
  (body) => {
    const root = new Group();
    sweptBun(root, body);
    clothing(root, body, true);
    clothing(root, body, false);
    expect(root.children.map((g) => g.name)).toEqual([
      'cartoon-swept',
      'cartoon-overalls',
      'cartoon-blue',
    ]);
    const [head, bib, sailor] = root.children.map((g) => new Box3().setFromObject(g, true));
    expect(head!.max.y).toBeLessThan(2.3);
    expect(head!.min.y).toBeGreaterThan(0.89);
    for (const shirt of [bib!, sailor!]) {
      expect(shirt.min.y).toBeGreaterThan(0.4);
      expect(shirt.max.y).toBeLessThan(1.31);
    }
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      expect(o.userData.wardrobe).toBe(true);
      expect(o.geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
      o.geometry.dispose();
      o.material.dispose();
    });
  },
);
