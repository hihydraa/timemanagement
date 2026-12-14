/** อวตาร 3D: รหัสตัวละคร/ทรงผม/ชุดที่ใช้ร่วมกันทั้งเซิร์ฟเวอร์และเว็บ (ป้ายชื่อไทยและไฟล์โมเดลอยู่ที่ apps/web/src/lib/avatarModels.ts) */
export const CARTOON_BODY_IDS = ['cartoon-male', 'cartoon-female', 'cartoon-elf'] as const;
export const BODY_IDS = ['female', 'male', 'nonbinary', ...CARTOON_BODY_IDS] as const;
export const HAIR_IDS = [
  'bob',
  'curly-elf',
  'cartoon-swept',
  'cartoon-twins',
  'cartoon-bob',
  'cartoon-curls',
] as const;
export const OUTFIT_IDS = [
  'cape-vest-a',
  'cape-vest-b',
  'ghost-a',
  'ghost-b',
  'cartoon-blue',
  'cartoon-overalls',
  'cartoon-forest',
  'cartoon-berry',
  'cartoon-stripe',
] as const;

export type CartoonBodyId = (typeof CARTOON_BODY_IDS)[number];
export type BodyId = (typeof BODY_IDS)[number];
export type HairId = (typeof HAIR_IDS)[number];
export type OutfitId = (typeof OUTFIT_IDS)[number];

/** ภาพนิ่งตัวละคร (data URL ของ webp/png ที่ถ่ายจากโมเดล ~15 KB) เก็บคู่กับตัวเลือกเพื่อให้ขึ้นมุมขวาล่างได้ทุกเครื่อง */
export const MAX_SNAPSHOT_CHARS = 100_000;
export const SNAPSHOT_RE = /^data:image\/(webp|png);base64,[A-Za-z0-9+/]+={0,2}$/;

/** ราคาปลดล็อกด้วยแต้ม (ตัวละครพื้นฐานฟรี) — รหัสในคลัง/สมุดแต้มคือ `av:hair:<id>` และ `av:outfit:<id>` */
export const HAIR_PRICES: Record<HairId, number> = {
  bob: 40,
  'curly-elf': 80,
  'cartoon-swept': 0,
  'cartoon-twins': 0,
  'cartoon-bob': 0,
  'cartoon-curls': 0,
};
export const OUTFIT_PRICES: Record<OutfitId, number> = {
  'cape-vest-a': 120,
  'cape-vest-b': 120,
  'ghost-a': 200,
  'ghost-b': 200,
  'cartoon-blue': 0,
  'cartoon-overalls': 0,
  'cartoon-forest': 0,
  'cartoon-berry': 0,
  'cartoon-stripe': 0,
};
export const avatarItemId = (kind: 'hair' | 'outfit', id: string) => `av:${kind}:${id}`;
export function avatarItemPrice(kind: 'hair' | 'outfit', id: string): number | undefined {
  const table: Record<string, number> = kind === 'hair' ? HAIR_PRICES : OUTFIT_PRICES;
  return table[id];
}

export function isCartoonBody(body: BodyId): body is CartoonBodyId {
  return CARTOON_BODY_IDS.some((id) => id === body);
}

export function avatarItemsFit(
  body: BodyId,
  hair: HairId | null,
  outfit: OutfitId | null,
): boolean {
  const cartoon = isCartoonBody(body);
  return (
    (!hair || hair.startsWith('cartoon-') === cartoon) &&
    (!outfit || outfit.startsWith('cartoon-') === cartoon)
  );
}

export const SKIN_COLORS = [
  '#ffd6bc',
  '#f9bd9e',
  '#d89163',
  '#b87348',
  '#945434',
  '#653923',
] as const;
export const HAIR_COLORS = [
  '#241c21',
  '#57372c',
  '#955334',
  '#cc6337',
  '#e3b363',
  '#ddd4cc',
  '#cf7193',
  '#9972bd',
  '#597ca8',
  '#498779',
] as const;
export type AvatarColors = {
  skinColor?: (typeof SKIN_COLORS)[number] | null;
  hairColor?: (typeof HAIR_COLORS)[number] | null;
};

export const PET_IDS = ['cat', 'dog', 'rabbit'] as const;
export type PetId = (typeof PET_IDS)[number];
export type PetChoice = { pet?: PetId | null };

export const ACCESSORIES = ['beret', 'bow', 'glasses', 'satchel', 'wings'] as const;
export type Accessory = (typeof ACCESSORIES)[number];
export type AccessoryChoice = { accessories?: Accessory[] };
export function toggleAccessory(items: Accessory[], item: Accessory): Accessory[] {
  if (items.includes(item)) return items.filter((id) => id !== item);
  const keep =
    item === 'beret' || item === 'bow'
      ? items.filter((id) => id !== 'bow' && id !== 'beret')
      : items;
  return [...keep, item];
}
