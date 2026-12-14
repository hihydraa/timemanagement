import * as THREE from 'three';

const denim = new THREE.MeshStandardMaterial({
  color: '#31587c',
  roughness: 0.92,
  side: THREE.DoubleSide,
});
const pocket = new THREE.MeshStandardMaterial({
  color: '#3e688e',
  roughness: 0.92,
  side: THREE.DoubleSide,
});
const brass = new THREE.MeshStandardMaterial({ color: '#dba64c', roughness: 0.55 });

/** Drape a subdivided garment panel over the selected torso using its actual front/back surface. */
export function cartoonOveralls(shirt: THREE.Mesh) {
  const garment = new THREE.Group();
  const bounds = new THREE.Box3().setFromObject(shirt, true);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const ray = new THREE.Raycaster();
  const surface = (x: number, y: number, side: number) => {
    ray.set(
      new THREE.Vector3(center.x + size.x * x, bounds.min.y + size.y * y, center.z + side * 3),
      new THREE.Vector3(0, 0, -side),
    );
    return ray.intersectObject(shirt, false)[0]?.point;
  };

  function panel(
    left: number,
    right: number,
    bottom: number,
    top: number,
    side: number,
    lift: number,
    material: THREE.Material,
  ) {
    const subdivisions = 10;
    const stride = subdivisions + 1;
    const positions: number[] = [];
    const valid: boolean[] = [];
    const indices: number[] = [];
    for (let row = 0; row <= subdivisions; row++) {
      for (let col = 0; col <= subdivisions; col++) {
        const x = THREE.MathUtils.lerp(left, right, col / subdivisions);
        const y = THREE.MathUtils.lerp(bottom, top, row / subdivisions);
        const hit = surface(x, y, side);
        valid.push(!!hit);
        positions.push(hit?.x ?? 0, hit?.y ?? 0, hit ? hit.z + side * lift : 0);
      }
    }
    const triangle = (a: number, b: number, c: number) => {
      if (valid[a] && valid[b] && valid[c]) indices.push(a, b, c);
    };
    for (let row = 0; row < subdivisions; row++) {
      for (let col = 0; col < subdivisions; col++) {
        const a = row * stride + col;
        triangle(a, a + 1, a + stride);
        triangle(a + 1, a + stride + 1, a + stride);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    garment.add(new THREE.Mesh(geometry, material));
  }

  for (const side of [-1, 1]) {
    panel(-0.37, 0.37, 0.04, 0.57, side, 0.012, denim);
    for (const x of [-0.24, 0.24]) panel(x - 0.064, x + 0.064, 0.53, 0.9, side, 0.013, denim);
  }
  panel(-0.14, 0.14, 0.19, 0.37, 1, 0.019, pocket);
  for (const x of [-0.24, 0.24]) {
    const point = surface(x, 0.53, 1);
    if (!point) continue;
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 8), brass);
    button.position.copy(point);
    button.position.z += 0.019;
    button.scale.z = 0.45;
    garment.add(button);
  }
  return garment;
}
