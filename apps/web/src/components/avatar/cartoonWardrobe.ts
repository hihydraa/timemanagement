import * as T from 'three';
import type { CartoonBodyId, HairId, OutfitId } from '../../../../../src/lib/avatar';

type Point = [number, number, number];
const { sin, cos, PI } = Math;
const tau = 2 * PI;

// Measurements in normalized, front-facing viewer space, taken from each GLB.
type Fit = [...Point, ...Point];
const fit: Record<CartoonBodyId, { head: Fit; torso: Fit }> = {
  'cartoon-male': {
    head: [0.01, 1.49, -0.025, 0.47, 0.49, 0.51],
    torso: [0.02, 0.51, -0.038, 0.3, 0.6, 0.255],
  },
  'cartoon-female': {
    head: [0, 1.59, 0.018, 0.373, 0.41, 0.425],
    torso: [0, 0.81, 0.068, 0.25, 0.48, 0.217],
  },
  'cartoon-elf': {
    head: [-0.008, 1.45, 0.012, 0.485, 0.54, 0.54],
    torso: [0, 0.485, 0.114, 0.257, 0.58, 0.252],
  },
};

function mount(parent: T.Group, name: string, [x, y, z, w, h, d]: Fit) {
  const group = new T.Group();
  group.name = name;
  group.position.set(x, y, z);
  group.scale.set(w, h, d);
  parent.add(group);
  return group;
}

function piece(group: T.Group, geo: T.BufferGeometry, color: string) {
  const mat = new T.MeshStandardMaterial({ color, roughness: 0.78, side: T.DoubleSide });
  const mesh = new T.Mesh(geo, mat);
  mesh.userData.wardrobe = true;
  group.add(mesh);
  return mesh;
}

function oval(g: T.Group, color: string, position: Point, size: Point) {
  const mesh = piece(g, new T.SphereGeometry(1, 28, 18), color);
  mesh.position.set(...position);
  mesh.scale.set(...size);
  return mesh;
}

// Parametric strips for the crown, fabric and raised trims.
function surface(g: T.Group, color: string, fn: (u: number, v: number) => Point, n = 48, m = 18) {
  const xyz: number[] = [],
    indices: number[] = [];
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      xyz.push(...fn(i / n, j / m));
      const a = j * (n + 1) + i;
      if (i < n && j < m) indices.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  piece(g, geo, color);
}

function lock(g: T.Group, color: string, points: Point[], width: number) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const frames = path.computeFrenetFrames(24, false);
  surface(
    g,
    color,
    (u, v) => {
      const k = Math.round(v * 24);
      const r = width * Math.pow(Math.max(0, sin(PI * v)), 0.68) * (1.23 - 0.55 * v);
      return path
        .getPointAt(v)
        .addScaledVector(frames.normals[k]!, r * cos(tau * u))
        .addScaledVector(frames.binormals[k]!, r * sin(tau * u))
        .toArray();
    },
    16,
    24,
  );
}

export function sweptBun(parent: T.Group, body: CartoonBodyId, style: HairId = 'cartoon-swept') {
  const g = mount(parent, 'cartoon-swept', fit[body].head);
  const dark = '#522625',
    mid = '#743831',
    light = '#884437';
  surface(
    g,
    dark,
    (u, v) => {
      const a = tau * u;
      const t = v * (1.93 - 0.65 * cos(a) - 0.13 * cos(2 * a));
      const r = sin(t) * (1 + 0.018 * sin(14 * a + t * 3));
      return [r * sin(a), cos(t), r * cos(a)];
    },
    80,
    32,
  );
  oval(g, dark, [0, -0.18, -0.36], [0.86, 0.76, 0.67]);
  if (style === 'cartoon-curls') {
    for (let i = 0; i < 13; i++) {
      const a = (tau * i) / 13;
      oval(
        g,
        i % 2 ? mid : dark,
        [0.82 * sin(a), 0.42 + 0.16 * cos(a), 0.77 * cos(a)],
        [0.28, 0.27, 0.29],
      );
    }
    for (let i = -2; i <= 2; i++)
      oval(g, i % 2 ? mid : light, [i * 0.29, 0.86 - 0.06 * i * i, 0.32], [0.32, 0.28, 0.36]);
    return;
  }
  if (style === 'cartoon-bob') {
    for (const side of [-1, 1]) {
      oval(g, dark, [side * 0.78, -0.01, -0.14], [0.29, 0.73, 0.6]);
      for (let j = 0; j < 3; j++)
        lock(
          g,
          j === 0 ? light : mid,
          [
            [side * 0.48, 0.77, 0.26],
            [side * (0.8 + 0.06 * j), 0.33, 0.48 - 0.2 * j],
            [side * (0.9 + 0.04 * j), -0.32, 0.43 - 0.2 * j],
            [side * 0.84, -0.66, 0.32 - 0.2 * j],
          ],
          0.143,
        );
    }
    oval(g, dark, [0, -0.27, -0.53], [0.92, 0.55, 0.52]);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.21;
      oval(
        g,
        i % 2 ? mid : light,
        [x, 0.565 - 0.035 * Math.abs(x), 0.773 - 0.53 * x * x],
        [0.185, 0.315, 0.17],
      );
    }
    return;
  }
  lock(
    g,
    dark,
    [
      [0.46, 0.65, 0.48],
      [0.1, 0.59, 0.78],
      [-0.31, 0.43, 0.81],
      [-0.72, 0.25, 0.55],
    ],
    0.135,
  );
  for (const side of [-1, 1]) {
    lock(
      g,
      mid,
      [
        [0.1, 0.88, 0.15],
        [side * 0.65, 0.65, 0.32],
        [side * 0.89, 0.22, 0.34],
        [side * 0.82, -0.23, 0.36],
      ],
      0.173,
    );
    lock(
      g,
      dark,
      [
        [side * 0.6, 0.55, 0.42],
        [side * 0.8, 0.35, 0.48],
        [side * 0.84, -0.14, 0.39],
      ],
      0.108,
    );
  }
  lock(
    g,
    mid,
    [
      [0.43, 0.74, 0.25],
      [0.13, 0.79, 0.6],
      [-0.43, 0.54, 0.73],
      [-0.85, 0.25, 0.47],
    ],
    0.215,
  );
  lock(
    g,
    light,
    [
      [0.39, 0.75, 0.31],
      [0.04, 0.9, 0.47],
      [-0.48, 0.75, 0.54],
      [-0.87, 0.44, 0.35],
    ],
    0.145,
  );
  lock(
    g,
    mid,
    [
      [0.18, 0.78, 0.44],
      [0.48, 0.65, 0.65],
      [0.74, 0.46, 0.48],
      [0.88, 0.16, 0.29],
    ],
    0.155,
  );
  if (style === 'cartoon-twins') {
    for (const side of [-1, 1]) {
      oval(g, dark, [side * 0.78, 0.71, -0.2], [0.4, 0.405, 0.42]);
      for (let j = 0; j < 5; j++) {
        const a = (j * tau) / 5;
        oval(
          g,
          j % 2 ? mid : light,
          [side * 0.8 + 0.17 * sin(a), 0.73 + 0.17 * cos(a), -0.05],
          [0.225, 0.216, 0.22],
        );
      }
    }
    return;
  }
  oval(g, '#bd7830', [0, 0.84, -0.43], [0.39, 0.16, 0.36]);
  surface(
    g,
    mid,
    (u, v) => {
      const a = tau * u,
        t = PI * v;
      const r = sin(t) * (0.44 + 0.022 * cos(9 * a + 3 * t));
      return [r * sin(a), 1.085 + 0.38 * cos(t), -0.51 + r * cos(a)];
    },
    64,
    26,
  );
}

export function clothing(parent: T.Group, body: CartoonBodyId, style: OutfitId | boolean) {
  const denim = style === true || style === 'cartoon-overalls';
  const g = mount(
    parent,
    typeof style === 'string' ? style : denim ? 'cartoon-overalls' : 'cartoon-blue',
    fit[body].torso,
  );
  const navy = '#263e62',
    cream = '#fceccd',
    blue = '#6ec0f2',
    jean = '#3b5f85',
    gold = '#efb54d';
  // Closed hem, rounded waist, shoulder slope and neck opening.
  const profile: [number, number][] = [
    [0, 0.0],
    [0.006, 0.94],
    [0.035, 1],
    [0.13, 0.995],
    [0.52, 0.84],
    [0.78, 0.88],
    [0.87, 0.85],
    [0.965, 0.46],
    [0.995, 0.34],
    [1, 0],
  ];
  function radius(y: number) {
    const i = profile.findIndex(([h]) => h >= y);
    if (i <= 0) return 0;
    const [a, r] = profile[i - 1]!,
      [b, s] = profile[i]!;
    return T.MathUtils.lerp(r, s, (y - a) / (b - a));
  }
  function at(a: number, y: number, lift = 0): Point {
    const r = radius(y) + lift;
    return [sin(a) * r, y, cos(a) * r];
  }
  function band(color: string, lo: number, hi: number, lift: number) {
    surface(g, color, (u, v) => at(tau * u, lo + (hi - lo) * v, lift), 48, 12);
  }
  if (style === 'cartoon-forest') {
    band('#437764', 0, 1, 0);
    band('#295446', 0.015, 0.11, 0.03);
    surface(g, cream, (u, v) => at((u - 0.5) * 1.65 * v, 0.49 + 0.495 * v, 0.04));
    for (const s of [-1, 1]) {
      surface(g, '#a6cba1', (u, v) => at(s * (0.8 * v + 0.09 * u), 0.48 + 0.49 * v, 0.06));
      surface(g, '#295446', (u, v) => at(s * 0.56 + (u - 0.5) * 0.43, 0.18 + 0.17 * v, 0.052));
    }
    for (const y of [0.17, 0.32, 0.47]) oval(g, gold, at(0, y, 0.05), [0.065, 0.033, 0.06]);
    return;
  }
  if (style === 'cartoon-stripe') {
    band(cream, 0, 1, 0);
    for (let j = 0; j < 5; j++) band(navy, 0.09 + 0.15 * j, 0.16 + 0.15 * j, 0.021);
    band('#ce553c', 0.865, 0.96, 0.035);
    surface(g, '#ce553c', (u, v) =>
      at(-0.46 + (u - 0.5) * 0.46, 0.45 + 0.055 * Math.abs(u - 0.5) + 0.19 * v, 0.04),
    );
    return;
  }
  if (style === 'cartoon-berry') {
    band('#c84b72', 0, 1, 0);
    surface(
      g,
      '#b33865',
      (u, v) => {
        const a = tau * u,
          r = 0.89 + (0.38 + 0.044 * cos(12 * a)) * (1 - v);
        return [r * sin(a), -0.21 + 0.73 * v, r * cos(a)];
      },
      96,
      24,
    );
    band('#792f50', 0.465, 0.56, 0.08);
    for (const s of [-1, 1]) {
      oval(g, cream, [s * 0.27, 0.85, 0.735], [0.31, 0.101, 0.145]);
      oval(g, '#e98194', [s * 0.15, 0.746, 0.938], [0.185, 0.092, 0.102]);
    }
    oval(g, gold, [0, 0.75, 1.025], [0.072, 0.044, 0.055]);
    return;
  }
  band(denim ? cream : blue, 0, 1, 0);
  band(denim ? jean : navy, 0.012, denim ? 0.245 : 0.083, 0.026);
  band(cream, 0.093, 0.109, 0.032);
  if (denim) {
    for (const face of [0, PI]) {
      surface(g, jean, (u, v) => at(face + (u - 0.5) * 1.32, 0.21 + 0.38 * v, 0.043));
      for (const side of [-1, 1]) {
        surface(g, jean, (u, v) =>
          at(
            face + side * (0.47 + (PI / 2 - 0.47) * v * v * v) + (u - 0.5) * 0.29,
            0.55 + 0.39 * sin((v * PI) / 2),
            0.062,
          ),
        );
      }
    }
    surface(g, '#527aa0', (u, v) =>
      at((u - 0.5) * 0.67, 0.285 + 0.055 * Math.abs(2 * u - 1) * (1 - v) + 0.17 * v, 0.077),
    );
    for (const s of [-1, 1]) oval(g, gold, at(s * 0.47, 0.56, 0.086), [0.079, 0.039, 0.08]);
  } else {
    const collar = (a: number) => 0.71 + 0.145 * Math.abs(sin(a)) + 0.075 * (1 - cos(a));
    surface(g, navy, (u, v) => {
      const a = tau * u;
      return at(a, T.MathUtils.lerp(collar(a), 0.99, v), 0.048);
    });
    surface(g, cream, (u, v) => at(tau * u, collar(tau * u) + 0.022 + 0.018 * v, 0.061));
    for (const y of [0.38, 0.5, 0.62]) oval(g, gold, at(0, y, 0.03), [0.051, 0.026, 0.056]);
  }
}
