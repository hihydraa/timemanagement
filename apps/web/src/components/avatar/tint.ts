import { Color, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import type { AvatarColors, CartoonBodyId } from '../../../../../src/lib/avatar';

// Segmented GLB indices include the ears, neck and individual fingers.
const pieces: Record<CartoonBodyId, { skin: number[]; brows: number[] }> = {
  'cartoon-male': {
    skin: [0, 20, 47, 8, 11, 12, 19, 26, 29, 30, 32, 33, 34, 43, 44, 46, 48, 49, 50, 54],
    brows: [21, 28],
  },
  'cartoon-female': { skin: [2, 12, 16, 17, 18, 20, 22, 23, 27, 28, 31, 34, 36], brows: [21, 30] },
  'cartoon-elf': {
    skin: [1, 3, 4, 22, 42, 61, 63, 64, 67, 12, 13, 17, 28, 39, 47, 48, 50],
    brows: [53, 54],
  },
};
export function tint(
  root: Object3D,
  body: CartoonBodyId,
  hair: number[],
  { skinColor, hairColor }: AvatarColors,
) {
  const { skin, brows } = pieces[body];
  if (hairColor)
    root.getObjectByName('cartoon-swept')?.traverse((o) => {
      if (o instanceof Mesh && o.material instanceof MeshStandardMaterial) {
        const shade = o.material.color.r;
        o.material.color.set(hairColor).multiplyScalar(0.65 + shade * 3);
      }
    });
  root.traverse((o) => {
    if (!(o instanceof Mesh) || !(o.material instanceof MeshStandardMaterial)) return;
    const id = Number(o.name.match(/^tripo_part_(\d+)$/)?.[1]);
    if (skinColor && skin.includes(id)) {
      const base = new Color('#f4b58c');
      o.material.color.set(skinColor).multiply(new Color(1 / base.r, 1 / base.g, 1 / base.b));
    }
    if (hairColor && (hair.includes(id) || brows.includes(id))) {
      const mat = o.material;
      mat.color.set(hairColor).multiplyScalar(brows.includes(id) ? 0.45 : 1);
      // Retain baked highlights and shadows without the original red pigment.
      mat.customProgramCacheKey = () => 'dobby-hair-v1';
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
 #ifdef USE_MAP
 vec3 pigment = texture2D(map,vMapUv).rgb;
 float luminosity=dot(pigment,vec3(0.299,0.587,0.114));
 diffuseColor.rgb*=clamp(pow(luminosity/0.082,0.62),0.09,2.3);
 #endif
 `,
        );
      };
    }
  });
}
