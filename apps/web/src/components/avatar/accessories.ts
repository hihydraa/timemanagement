import * as T from 'three';
import type { Accessory, CartoonBodyId, HairId } from '../../../../../src/lib/avatar';

type Vec = [number, number, number];
const fits: Record<CartoonBodyId, { eyes: Vec; waist: Vec; size: number }> = {
  'cartoon-male': { eyes: [0.011, 1.45, 0.405], waist: [0.02, 0.67, 0.22], size: 1 },
  'cartoon-female': { eyes: [0, 1.55, 0.395], waist: [0, 0.93, 0.285], size: 0.79 },
  'cartoon-elf': { eyes: [0, 1.414, 0.485], waist: [0, 0.645, 0.375], size: 1.02 },
};
export function dress(
  root: T.Group,
  head: T.Group,
  body: CartoonBodyId,
  items: Accessory[],
  hair: HairId | null,
  skirt: boolean,
) {
  const {
    eyes: [x, y, z],
    waist: [cx, cy, cz],
    size,
  } = fits[body];
  const gold = '#f3b447',
    ink = '#482637',
    rose = '#d43659',
    green = '#276658';
  function part(
    parent: T.Group,
    color: string,
    p: Vec,
    scale: Vec,
    geo: T.BufferGeometry = new T.SphereGeometry(1, 28, 16),
  ) {
    const m = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color, roughness: 0.59, metalness: color === gold ? 0.45 : 0 }),
    );
    m.userData.wardrobe = true;
    m.position.set(...p);
    m.scale.set(...scale);
    parent.add(m);
    return m;
  }
  function line(g: T.Group, color: string, r: number, ...points: Vec[]) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    return part(g, color, [0, 0, 0], [1, 1, 1], new T.TubeGeometry(curve, 22, r, 8, false));
  }
  for (const id of items) {
    const g = new T.Group();
    g.name = 'accessory-' + id;
    const facial = id === 'glasses' || id === 'beret' || id === 'bow';
    (facial ? head : root).add(g);
    if (facial) {
      g.position.set(x, y - head.position.y, z);
      g.scale.setScalar(size);
    }
    if (id === 'glasses') {
      for (const s of [-1, 1]) {
        part(g, ink, [s * 0.166, 0, 0.01], [1, 1, 1], new T.TorusGeometry(0.139, 0.012, 10, 56));
        part(g, gold, [s * 0.306, 0.013, 0.01], [0.02, 0.016, 0.014]);
        line(
          g,
          ink,
          0.011,
          [s * 0.307, 0.01, 0.01],
          [s * 0.371, 0.01, -0.107],
          [s * 0.43, -0.006, -0.31],
          [s * 0.445, -0.06, -0.4],
        );
      }
      line(g, gold, 0.012, [-0.032, 0.013, 0.011], [0, 0.029, 0.032], [0.032, 0.013, 0.011]);
    }
    if (id === 'bow') {
      g.position.add(new T.Vector3(0.31, 0.395, hair ? 0.008 : -0.04).multiplyScalar(size));
      g.rotation.z = -0.48;
      for (const s of [-1, 1]) {
        part(g, rose, [s * 0.09, 0, 0], [0.106, 0.091, 0.057]).rotation.z = 0.27 * s;
        part(g, '#ef5573', [s * 0.067, -0.091, -0.016], [0.04, 0.083, 0.022]).rotation.z = 0.45 * s;
      }
      part(g, gold, [0, 0, 0.044], [0.05, 0.05, 0.044]);
    }
    if (id === 'beret') {
      g.position.add(
        new T.Vector3(-0.17, 0.485 + (hair === 'cartoon-curls' ? 0.062 : 0), -0.21).multiplyScalar(
          size,
        ),
      );
      g.rotation.z = 0.31;
      part(g, '#173e39', [0, -0.023, 0], [0.332, 0.1, 0.335]);
      part(g, green, [0, 0.035, 0], [0.4, 0.157, 0.394]);
      part(g, green, [0, 0.193, 0], [0.037, 0.048, 0.038]);
      for (const s of [-1, 1])
        part(
          g,
          s === 1 ? '#bcd968' : '#86b754',
          [-0.112 + 0.04 * s, 0.048, 0.374],
          [0.027, 0.056, 0.016],
        ).rotation.z = -s * 0.69;
      part(g, gold, [-0.112, 0.003, 0.386], [0.026, 0.026, 0.02]);
    }
    if (id === 'satchel') {
      g.position.set(cx, cy, cz);
      const h = body === 'cartoon-female' ? 0.31 : 0.38;
      const depth = skirt ? 0.103 : 0.044;
      line(
        g,
        '#794226',
        0.021,
        [-0.166, h - 0.06, -0.29],
        [-0.151, h, -0.177],
        [-0.133, h - 0.046, -0.025],
        [-0.021, h * 0.59, 0.018],
        [0.067, h * 0.26, 0.034],
        [0.125, 0.024, depth],
      );
      line(
        g,
        '#794226',
        0.019,
        [-0.166, h - 0.06, -0.29],
        [0, h * 0.48, -0.47],
        [0.24, 0.06, -0.303],
        [0.266, 0, -0.066],
        [0.18, 0, depth],
      );
      part(g, '#874027', [0.132, -0.043, depth], [0.135, 0.114, 0.058]);
      part(g, '#bd6a32', [0.132, -0.004, depth + 0.022], [0.136, 0.079, 0.056]);
      part(g, gold, [0.132, -0.041, depth + 0.073], [0.023, 0.023, 0.013]);
    }
    if (id === 'wings') {
      g.position.set(cx, cy + 0.128, cz - 0.43);
      for (const s of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          const feather = part(
            g,
            j % 2 ? '#a3d9ee' : '#fff4d8',
            [s * (0.428 - 0.035 * j), 0.147 - 0.08 * j, -0.04 * j],
            [0.36 - 0.047 * j, 0.091, 0.063],
          );
          feather.rotation.z = s * (0.55 - 0.23 * j);
        }
        part(g, '#e5faff', [s * 0.29, 0.012, 0.031], [0.2, 0.111, 0.07]).rotation.z = s * 0.42;
      }
    }
  }
}
