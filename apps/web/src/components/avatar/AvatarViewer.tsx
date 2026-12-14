import { tint } from './tint';
import { createPet } from './pet';
import type { AvatarColors, PetChoice, AccessoryChoice } from '../../../../../src/lib/avatar';
import { createRig, type Action } from './motion';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { isCartoonBody, type CartoonBodyId } from '../../../../../src/lib/avatar';
import { clothing, sweptBun } from './cartoonWardrobe';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  HAIR_PARTS,
  HEAD_CUT_Y,
  OUTFIT_PARTS,
  hairFit,
  bodyUrl,
  hairUrl,
  outfitFit,
  outfitUrl,
  resolveOutfit,
  type BodyId,
  type Fit,
  type HairId,
  type OutfitId,
} from '../../lib/avatarModels';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Promise<GLTF>>();
const load = (url: string) => {
  let p = cache.get(url);
  if (!p) {
    p = loader.loadAsync(url);
    cache.set(url, p);
  }
  return p;
};

/** ปรับขนาด/วางโมเดลให้สูง 2 หน่วย เท้าอยู่ y=0 กึ่งกลาง x,z=0 แล้วคืน matrix ที่ใช้ */
function normalize(root: THREE.Group): THREE.Matrix4 {
  // precise=true: ค่าตำแหน่งในไฟล์เป็นจำนวนเต็มแบบ normalized ต้องถอดค่าก่อนคำนวณขอบเขต
  const box = new THREE.Box3().setFromObject(root, true);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const s = 2 / size.y;
  root.scale.setScalar(s);
  root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  root.updateMatrixWorld(true);
  return root.matrix.clone();
}

/** เก็บเฉพาะ mesh ที่ชื่ออยู่ในรายการ (ไฟล์ทรงผม/ชุดเป็นตัวละครทั้งตัวที่แยกเป็นชิ้น ชิ้นที่เหลือคือหัว/มือ/เท้าของต้นฉบับ) */
function keepParts(root: THREE.Object3D, names: readonly string[]) {
  const drop: THREE.Object3D[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !names.includes(o.name)) drop.push(o);
  });
  for (const m of drop) m.removeFromParent();
}

/** วางชิ้นส่วน (ผม/เสื้อผ้า) ด้วยวิธีเดียวกับตัวละคร (สูง 2, เท้า y=0) แล้วปรับขนาด/ตำแหน่งรอบจุดหมุน (0,1.2,0) */
function placePart(gltf: GLTF, names: readonly string[], fit: Fit): THREE.Group {
  const inner = new THREE.Group();
  inner.add(gltf.scene.clone(true));
  normalize(inner); // ต้อง normalize ทั้งไฟล์ก่อนตัดชิ้น เพื่อให้สเกลเท่ากับตัวละครพื้นฐาน
  keepParts(inner, names);
  inner.traverse((o) => {
    const k = fit.partSx?.[o.name];
    if (k) o.scale.set(o.scale.x * k, o.scale.y, o.scale.z * k);
  });
  const outer = new THREE.Group();
  outer.position.set(0, (1 - fit.s) * PIVOT_Y + fit.dy, fit.dz ?? 0);
  outer.scale.set(fit.s * (fit.sx ?? 1), fit.s, fit.s * (fit.sz ?? fit.sx ?? 1));
  outer.add(inner);
  return outer;
}

const PIVOT_Y = 1.5;

// Named pieces from the segmented cartoon GLB. Keep the original textured skin in place.
const cartoonParts: Record<
  CartoonBodyId,
  { hair: number[]; sleeves: number[]; shirt: number; trousers: number[]; yaw: number }
> = {
  'cartoon-male': {
    hair: [2, 4, 7, 9, 10, 15, 16, 18, 22, 23, 27, 36, 37, 38, 40, 45, 52, 53, 56],
    sleeves: [17, 24],
    shirt: 6,
    trousers: [25, 35],
    yaw: -Math.PI / 2,
  },
  'cartoon-female': {
    hair: [0, 3, 5, 7, 8, 11, 19, 29, 37],
    sleeves: [14, 26],
    shirt: 1,
    trousers: [4, 6],
    yaw: -Math.PI / 2,
  },
  'cartoon-elf': {
    hair: [
      2, 6, 8, 9, 10, 16, 18, 19, 20, 21, 23, 25, 27, 29, 31, 32, 33, 36, 37, 38, 40, 41, 43, 44,
      45, 46, 49, 51, 55, 57, 58, 62, 65, 66,
    ],
    sleeves: [24, 26],
    shirt: 0,
    trousers: [5, 7, 59, 60],
    yaw: -Math.PI / 2,
  },
};

function styleCartoon(
  parent: THREE.Group,
  gltfRoot: THREE.Object3D,
  body: CartoonBodyId,
  hair: HairId | null,
  outfit: OutfitId | null,
) {
  const wardrobe = new THREE.Group();
  wardrobe.matrixAutoUpdate = false;
  wardrobe.matrix.copy(parent.matrix).invert();
  parent.add(wardrobe);
  if (hair) sweptBun(wardrobe, body, hair);
  if (outfit) clothing(wardrobe, body, outfit);
  const parts = cartoonParts[body];
  const hairNames = new Set(parts.hair.map((id) => `tripo_part_${id}`));
  const trousers = new Set(parts.trousers.map((id) => `tripo_part_${id}`));
  const shirtName = `tripo_part_${parts.shirt}`;
  gltfRoot.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.MeshStandardMaterial))
      return;
    if (hair && hairNames.has(object.name)) {
      object.visible = false;
    }
    if (!outfit) return;
    const denim = outfit === 'cartoon-overalls';
    if (object.name === shirtName) object.visible = false;
    else if (
      trousers.has(object.name) ||
      parts.sleeves.some((id) => object.name === `tripo_part_${id}`)
    ) {
      object.material.map = null;
      object.material.color.set(
        trousers.has(object.name)
          ? denim
            ? '#3b5f85'
            : outfit === 'cartoon-forest'
              ? '#704935'
              : outfit === 'cartoon-berry'
                ? '#743455'
                : '#263e62'
          : outfit === 'cartoon-forest'
            ? '#437764'
            : outfit === 'cartoon-berry'
              ? '#c84b72'
              : denim || outfit === 'cartoon-stripe'
                ? '#fceccd'
                : '#6ec0f2',
      );
    }
  });
}

/** ถ่ายภาพตัวละครจากกล้องมุมมาตรฐาน (ไม่ใช่มุมที่ผู้ใช้หมุนไว้) ครอปกึ่งกลางเป็นภาพโปร่งใส */
function takeSnapshot(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const snapCam = camera.clone();
  snapCam.position.set(0, 1.13, 4.9);
  snapCam.lookAt(0, 1.07, 0);
  snapCam.updateMatrixWorld(true);
  r.render(scene, snapCam); // ต้องดึงภาพทันทีในรอบเดียวกับที่ render ไม่งั้นบัฟเฟอร์ถูกล้าง
  const src = r.domElement;
  const h = src.height;
  const w = Math.min(src.width, Math.round(h * 0.75));
  const out = document.createElement('canvas');
  out.width = 240;
  out.height = Math.round((240 * h) / w);
  const g = out.getContext('2d');
  if (!g) return null;
  g.drawImage(src, Math.round((src.width - w) / 2), 0, w, h, 0, 0, out.width, out.height);
  return out.toDataURL('image/webp', 0.85);
}

function disposeAvatar(ctx: { scene: THREE.Scene; main: THREE.Group | null }) {
  if (ctx.main) {
    ctx.scene.remove(ctx.main);
    ctx.main.traverse((object) => {
      if (object instanceof THREE.Mesh && object.material instanceof THREE.Material)
        object.material.dispose();
      if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose();
      if (object instanceof THREE.Mesh && object.userData.wardrobe) object.geometry.dispose();
    });
    ctx.main = null;
  }
}

/** แสดงตัวละคร 3D: ตัวละคร + ทรงผม, หรือชุดเต็มตัว (ชุดมีหัวของตัวเองจึงไม่ใส่ทรงผมซ้อน) */
export default function AvatarViewer({
  body,
  hair,
  outfit,
  pet,
  accessories,
  skinColor,
  hairColor,
  action = 'idle',
  compact = false,
  motion = true,
  onReady,
  onSnapshot,
}: AvatarColors &
  PetChoice &
  AccessoryChoice & {
    action?: Action;
    compact?: boolean;
    motion?: boolean;
    onReady?: () => void;
    body: BodyId;
    hair: HairId | null;
    outfit: OutfitId | null;
    /** เรียกทุกครั้งที่โหลดตัวละครครบ พร้อมภาพนิ่ง (data URL) และตัวเลือกที่ถ่ายภาพนั้น */
    onSnapshot?: (
      dataUrl: string,
      sel: AvatarColors &
        PetChoice &
        AccessoryChoice & { body: BodyId; hair: HairId | null; outfit: OutfitId | null },
    ) => void;
  }) {
  const behavior = useRef({ action, motion, onReady });
  behavior.current = { action, motion, onReady };
  const onSnapshotRef = useRef(onSnapshot);
  onSnapshotRef.current = onSnapshot;
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
    main: THREE.Group | null;
    extras: THREE.Group[];
    rig?: ReturnType<typeof createRig>;
  } | null>(null);

  // สร้างฉาก/กล้อง/renderer ครั้งเดียว
  useEffect(() => {
    const mount = mountRef.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.localClippingEnabled = true; // ตัดหัวตัวละครพื้นฐานเมื่อใช้ผมที่มีหน้ามาด้วย
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.display = 'block';
    // setSize(..., false) ไม่แตะ CSS: ต้องล็อกขนาดแสดงผลเท่ากล่อง ไม่งั้นจอ Retina (DPR 2) ได้ canvas ใหญ่ 2 เท่าและตัวละครถูกตัดขอบ
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
    camera.position.set(0, 1.13, 4.9);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(2, 4, 3);
    scene.add(sun);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.07, 0);
    controls.enabled = !compact;
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 4.84;
    controls.update();

    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    let raf = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let last = 0,
      start = performance.now(),
      prev: Action = 'idle';
    const tick = () => {
      const now = performance.now();
      if (document.hidden || now - last < (compact ? 50 : 30)) {
        raf = requestAnimationFrame(tick);
        return;
      }
      last = now;
      const { action, motion } = behavior.current;
      if (prev !== action) {
        prev = action;
        start = now;
      }
      const still = reduced.matches || !motion;
      sceneRef.current?.rig?.(still ? 'idle' : action, still ? 0 : (now - start) / 1000, still);
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    tick();

    sceneRef.current = { scene, renderer, camera, main: null, extras: [] };
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      if (sceneRef.current) disposeAvatar(sceneRef.current);
      renderer.dispose();
      renderer.domElement.remove();
      sceneRef.current = null;
    };
  }, [compact]);

  // เปลี่ยนตัวละคร/ชุด/ทรงผม
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ctx = sceneRef.current;
      if (!ctx) return;
      const isCurrent = () => !cancelled && sceneRef.current === ctx;

      // ตัวละครพื้นฐาน + ผม + เสื้อผ้า ประกอบแยกชิ้น (เลือกอิสระต่อกันเหมือนแต่งตัวในเกม)
      const cartoon = isCartoonBody(body);
      const hairDef = !cartoon && hair ? HAIR_PARTS[hair] : null;
      const outfitId = !cartoon && outfit ? resolveOutfit(outfit) : null;
      const [bodyGltf, hairGltf, outfitGltf] = await Promise.all([
        load(bodyUrl(body)),
        hair && hairDef ? load(hairUrl(hair)) : null,
        outfitId ? load(outfitUrl(outfitId)) : null,
      ]);
      if (!isCurrent()) return;

      disposeAvatar(ctx);
      for (const g of ctx.extras) ctx.scene.remove(g);
      ctx.extras = [];

      const main = new THREE.Group();
      const model = bodyGltf.scene.clone(true);
      if (cartoon) model.rotation.y += cartoonParts[body].yaw;
      main.add(model);
      normalize(main);
      // วัสดุถูกแชร์ระหว่าง clone จึงสร้างสำเนาก่อนใส่ระนาบตัด ไม่งั้นค่านี้ค้างไปยังครั้งถัดไป
      const cut = hairDef?.replacesHead
        ? [new THREE.Plane(new THREE.Vector3(0, -1, 0), HEAD_CUT_Y)]
        : null;
      main.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const mat = (m.material as THREE.Material).clone();
        mat.clippingPlanes = cut;
        m.material = mat;
      });
      const stage = new THREE.Group();
      stage.add(main);
      ctx.rig = undefined;
      if (cartoon) {
        styleCartoon(main, model, body, hair, outfit);
        tint(main, body, cartoonParts[body].hair, { skinColor, hairColor });
        const pose = createRig(main, model, body, accessories, hair);
        const companion = pet ? createPet(stage, pet) : null;
        if (pet) stage.position.x = -0.085;
        ctx.rig = (a, t, still) => {
          pose(a, t, still);
          companion?.(a, t, still);
        };
        ctx.rig('idle', 0, true);
      }
      ctx.scene.add(stage);
      ctx.main = stage;
      behavior.current.onReady?.();

      if (outfitGltf && outfitId) {
        const g = placePart(outfitGltf, OUTFIT_PARTS[outfitId], outfitFit(body, outfitId));
        ctx.scene.add(g);
        ctx.extras.push(g);
      }
      if (hairGltf && hair && hairDef) {
        const g = placePart(hairGltf, hairDef.parts, hairFit(body, hair));
        ctx.scene.add(g);
        ctx.extras.push(g);
      }

      // ถ่ายภาพหลังเฟรมแรกที่วาดโมเดลครบ (เท็กซ์เจอร์อัปโหลดแล้ว)
      if (onSnapshotRef.current) {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (!isCurrent()) return;
            ctx.rig?.('idle', 0, true);
            const url = takeSnapshot(ctx.renderer, ctx.scene, ctx.camera);
            if (url)
              onSnapshotRef.current?.(url, {
                body,
                hair,
                outfit,
                skinColor,
                hairColor,
                pet,
                accessories,
              });
          }),
        );
      }
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [body, hair, outfit, skinColor, hairColor, pet, accessories]);

  return (
    <div
      ref={mountRef}
      style={{ width: '100%', height: '100%' }}
      role="img"
      aria-label="ตัวละคร 3D"
    />
  );
}
