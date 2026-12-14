import { ItemArt } from '../components/avatar/ItemArt';
import type { Action } from '../components/avatar/motion';
import { motionAllowed, changeMotion } from '../lib/celebrate';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  avatarItemId,
  SKIN_COLORS,
  HAIR_COLORS,
  type AvatarColors,
  type PetChoice,
  type AccessoryChoice,
  ACCESSORIES,
  toggleAccessory,
  PET_IDS,
  avatarItemPrice,
  avatarItemsFit,
  isCartoonBody,
} from '../../../../src/lib/avatar';
import { api, type AvatarShop } from '../lib/api';
import { useApp } from '../lib/appContext';
import type { Honorific } from '../lib/game';
import {
  BODIES,
  currentAvatarBody,
  HAIRS,
  OUTFITS,
  resolveOutfit,
  type BodyId,
  type HairId,
  type OutfitId,
} from '../lib/avatarModels';
import { setAvatarSnapshot } from '../lib/avatarSnapshot';
import { t } from '../lib/i18n';

const AvatarViewer = lazy(() => import('../components/avatar/AvatarViewer'));

type Choice = AvatarColors &
  PetChoice &
  AccessoryChoice & { body: BodyId; hair: HairId | null; outfit: OutfitId | null };
const DEFAULT: Choice = { body: 'cartoon-female', hair: null, outfit: null };
const keyOf = (c: Choice) =>
  `${c.body}|${c.hair ?? ''}|${c.outfit ?? ''}|${c.hairColor ?? ''}|${c.skinColor ?? ''}|${c.pet ?? ''}|${[...(c.accessories ?? [])].sort().join(',')}`;
type Status = 'idle' | 'saving' | 'saved' | 'failed';

/**
 * แท็บ "อวตาร" ในหน้าฉัน: เลือกตัวละคร/ทรงผม/ชุดแล้วดูแบบ 3D — บันทึกลงบัญชี (ใช้ได้ทุกเครื่อง)
 * เลือกแล้วบันทึกทันที และบันทึกซ้ำพร้อมภาพนิ่งเมื่อโมเดลโหลดเสร็จ (ภาพนี้ใช้แสดงมุมขวาล่าง)
 */
export default function AvatarPage() {
  const { game, setGame, user } = useApp();
  const [category, setCategory] = useState('เสื้อผ้า');
  const [action, setAction] = useState<Action>('idle');
  const [shop, setShop] = useState<AvatarShop>({ owned: [], balance: 0 });
  /** ของที่เลือกไว้อยู่แล้วในบัญชีก่อนมีระบบแต้ม (ใช้ต่อได้ ไม่ต้องซื้อ) */
  const [grand, setGrand] = useState<string[]>([]);
  /** ลองสวมของที่ยังล็อกเพื่อดูก่อนซื้อ (ไม่บันทึกลงบัญชี) */
  const [preview, setPreview] = useState<{ kind: 'hair' | 'outfit'; id: string } | null>(null);
  const [notice, setNotice] = useState('');
  const [choice, setChoice] = useState<Choice | null>(null); // null = กำลังโหลดจากบัญชี
  const [status, setStatus] = useState<Status>('idle');
  /** ค่าที่เซิร์ฟเวอร์รับล่าสุด (null = ยังไม่มีอวตารในบัญชี) */
  const saved = useRef<{ key: string; hasSnapshot: boolean } | null>(null);
  /** ผู้ใช้เลือกเองแล้ว (ก่อนหน้านั้นไม่บันทึกค่าเริ่มต้นแทนผู้ใช้) */
  const touched = useRef(false);
  /** คิวบันทึก: เรียงทีละคำขอ กันภาพเก่าไปเขียนทับของใหม่ */
  const queue = useRef<Promise<void>>(Promise.resolve());
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    api
      .getAvatar()
      .then(({ avatar: a, owned, balance }) => {
        if (!alive.current) return;
        setShop({ owned, balance });
        if (a) {
          setGrand(
            [
              a.hair ? `hair:${a.hair}` : '',
              a.outfit ? `outfit:${resolveOutfit(a.outfit)}` : '',
            ].filter(Boolean),
          );
          saved.current = { key: keyOf(a), hasSnapshot: !!a.snapshot };
          const body = currentAvatarBody(a.body);
          const outfit = a.outfit ? resolveOutfit(a.outfit) : null;
          setChoice({
            body,
            skinColor: a.skinColor,
            hairColor: a.hairColor,
            pet: a.pet,
            accessories: a.accessories,
            hair: avatarItemsFit(body, a.hair, null) ? a.hair : null,
            outfit: avatarItemsFit(body, null, outfit) ? outfit : null,
          });
        } else setChoice(DEFAULT);
      })
      .catch(() => {
        if (!alive.current) return;
        setChoice(DEFAULT);
        setStatus('failed');
      });
    return () => {
      alive.current = false;
    };
  }, []);

  const persist = (sel: Choice, snapshot: string | null) => {
    queue.current = queue.current.then(async () => {
      if (alive.current) setStatus('saving');
      try {
        const a = await api.saveAvatar({ ...sel, snapshot });
        saved.current = { key: keyOf(a), hasSnapshot: !!a.snapshot };
        if (alive.current) setStatus('saved');
      } catch {
        if (alive.current) setStatus('failed');
      }
    });
  };

  const pick = (next: Choice) => {
    touched.current = true;
    setChoice(next);
    persist(next, null);
  };

  // ตัวแสดงโมเดลถ่ายภาพเมื่อโหลดตัวละครครบ → บันทึกคู่กับตัวเลือก (ข้ามถ้าเซิร์ฟเวอร์มีค่านี้พร้อมภาพแล้ว)
  const onSnapshot = (url: string, sel: Choice) => {
    if (!saved.current && !touched.current) return;
    setAvatarSnapshot(url, sel);
    const s = saved.current;
    if (s && s.key === keyOf(sel) && s.hasSnapshot) return;
    persist(sel, url);
  };

  const has = (kind: 'hair' | 'outfit', id: string) =>
    avatarItemPrice(kind, id) === 0 ||
    shop.owned.includes(`${kind}:${id}`) ||
    grand.includes(`${kind}:${id}`);

  const unlock = async (kind: 'hair' | 'outfit', id: string) => {
    try {
      setShop(await api.unlockAvatarItem(kind, id));
      setPreview(null);
      setNotice(t.me.avatarUnlocked);
      if (choice)
        pick(
          kind === 'hair'
            ? { ...choice, hair: id as HairId }
            : { ...choice, outfit: id as OutfitId },
        );
    } catch {
      setNotice(t.me.avatarUnlockFailed);
    }
  };

  /** ปุ่มทรงผม/ชุด: ของที่ปลดล็อกแล้วสวมเลย ที่ยังล็อกให้ลองดูก่อนแล้วกดปลดล็อก */
  const choose = (kind: 'hair' | 'outfit', id: string) => {
    if (!choice) return;
    setNotice('');
    if (has(kind, id)) {
      setPreview(null);
      pick(
        kind === 'hair' ? { ...choice, hair: id as HairId } : { ...choice, outfit: id as OutfitId },
      );
    } else setPreview({ kind, id });
  };

  const saveName = async (displayName: string, honorific: Honorific) => {
    const first = !game?.profile;
    try {
      const g = await api.saveProfile({ displayName, honorific });
      setGame(g);
      const a = await api.getAvatar();
      setShop({ owned: a.owned, balance: a.balance });
      setNotice(first ? `${t.me.nameSaved} · ${t.me.nameWelcome}` : t.me.nameSaved);
    } catch {
      setNotice(t.me.nameSaveFailed);
    }
  };

  const btn = (on: boolean) =>
    `rounded-full px-3 py-1.5 text-sm disabled:opacity-50 ${on ? 'bg-brand-600 font-medium text-white' : 'border border-slate-300 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800'}`;

  if (!choice) return <p role="status">{t.loading}</p>;

  const label = (th: string, kind: 'hair' | 'outfit', id: string) =>
    has(kind, id) ? th : `🔒 ${th} · ${avatarItemPrice(kind, id) ?? 0} ${t.me.avatarPoints}`;

  const statusText =
    status === 'saving'
      ? t.me.avatarSaving
      : status === 'saved'
        ? t.me.avatarSaved
        : status === 'failed'
          ? t.me.avatarSaveFailed
          : '';

  return (
    <div className="space-y-4">
      <section className="ward-room">
        <header className="ward-header">
          <div>
            <h2 className="text-xl font-bold">ห้องแต่งตัว</h2>
            <span className="text-xs" role="status">
              {notice || statusText || 'เลือกไอเทมเพื่อแต่งตัว'}
            </span>
          </div>
          <span className="ward-balance" title={t.me.avatarEarnHint}>
            ★ {shop.balance.toLocaleString('th-TH')} แต้ม
          </span>
        </header>
        <div className="ward-layout">
          <div className="ward-stage">
            <span aria-hidden="true" className="ward-stars">
              ✧　✦
            </span>
            <div className="ward-canvas">
              <Suspense fallback={<p className="p-4 text-sm">{t.loading}</p>}>
                <AvatarViewer
                  action={action}
                  body={choice.body}
                  hairColor={choice.hairColor}
                  pet={choice.pet}
                  accessories={choice.accessories}
                  skinColor={choice.skinColor}
                  hair={preview?.kind === 'hair' ? (preview.id as HairId) : choice.hair}
                  outfit={preview?.kind === 'outfit' ? (preview.id as OutfitId) : choice.outfit}
                  onSnapshot={(url, sel) => (preview ? undefined : onSnapshot(url, sel))}
                />
              </Suspense>
            </div>
            <span className="ward-hint">↔ ลากเพื่อหมุน</span>
          </div>
          <div className="ward-picker">
            <div role="group" aria-label="หมวดแต่งตัว" className="ward-tabs">
              {['ตัวละคร', 'ทรงผม', 'เสื้อผ้า', 'เครื่องประดับ', 'สัตว์เลี้ยง', 'ท่าทาง'].map(
                (c) => (
                  <button
                    key={c}
                    type="button"
                    className={c === 'ท่าทาง' ? 'motion-reduce:hidden' : ''}
                    aria-pressed={category === c}
                    onClick={() => {
                      setPreview(null);
                      setCategory(c);
                    }}
                  >
                    {c}
                  </button>
                ),
              )}
            </div>
            {category === 'ตัวละคร' && (
              <div className="ward-items">
                {' '}
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold">{t.me.avatarBody}</legend>
                  <div className="flex flex-wrap gap-2">
                    {BODIES.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        aria-pressed={choice.body === b.id}
                        onClick={() => {
                          setPreview(null);
                          pick({
                            ...choice,
                            body: b.id,
                            hair: avatarItemsFit(b.id, choice.hair, null) ? choice.hair : null,
                            outfit: avatarItemsFit(b.id, null, choice.outfit)
                              ? choice.outfit
                              : null,
                          });
                        }}
                        className={btn(choice.body === b.id)}
                      >
                        <ItemArt id={b.id} />
                        {b.th}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
            )}
            {category === 'ทรงผม' && (
              <div className="ward-items">
                {' '}
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold">{t.me.avatarHair}</legend>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-pressed={choice.hair === null && preview?.kind !== 'hair'}
                      onClick={() => {
                        setPreview(null);
                        pick({ ...choice, hair: null });
                      }}
                      className={btn(choice.hair === null && preview?.kind !== 'hair')}
                    >
                      <ItemArt id={choice.body} />
                      {isCartoonBody(choice.body) ? 'ทรงผมเดิม' : t.me.avatarNoHair}
                    </button>
                    {HAIRS.filter((h) => avatarItemsFit(choice.body, h.id, null)).map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        aria-pressed={
                          preview
                            ? preview.kind === 'hair' && preview.id === h.id
                            : choice.hair === h.id
                        }
                        onClick={() => choose('hair', h.id)}
                        className={btn(
                          preview
                            ? preview.kind === 'hair' && preview.id === h.id
                            : choice.hair === h.id,
                        )}
                      >
                        <ItemArt id={h.id} />
                        {label(h.th, 'hair', h.id)}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
            )}
            {category === 'เสื้อผ้า' && (
              <div className="ward-items">
                {' '}
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold">{t.me.avatarOutfit}</legend>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-pressed={choice.outfit === null && preview?.kind !== 'outfit'}
                      onClick={() => {
                        setPreview(null);
                        pick({ ...choice, outfit: null });
                      }}
                      className={btn(choice.outfit === null && preview?.kind !== 'outfit')}
                    >
                      <ItemArt id={'default-' + choice.body} />
                      {isCartoonBody(choice.body) ? 'ชุดเดิม' : t.me.avatarNoOutfit}
                    </button>
                    {OUTFITS.filter((o) => avatarItemsFit(choice.body, null, o.id)).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        aria-pressed={
                          preview
                            ? preview.kind === 'outfit' && preview.id === o.id
                            : choice.outfit === o.id
                        }
                        onClick={() => choose('outfit', o.id)}
                        className={btn(
                          preview
                            ? preview.kind === 'outfit' && preview.id === o.id
                            : choice.outfit === o.id,
                        )}
                      >
                        <ItemArt id={o.id} />
                        {label(o.th, 'outfit', o.id)}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
            )}
            {category === 'เครื่องประดับ' && (
              <div className="ward-items">
                {' '}
                <fieldset>
                  <legend className="mb-1 text-sm font-semibold">เครื่องประดับ</legend>
                  <p className="mb-2 text-xs text-slate-500 dark:text-slate-300">
                    เลือกได้หลายชิ้น หมวกและโบว์สวมสลับกันได้ กดซ้ำเพื่อถอด
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ACCESSORIES.map((item) => {
                      const active = choice.accessories?.includes(item) ?? false;
                      return (
                        <button
                          type="button"
                          key={item}
                          aria-pressed={active}
                          className={btn(active)}
                          onClick={() => {
                            setPreview(null);
                            pick({
                              ...choice,
                              accessories: toggleAccessory(choice.accessories ?? [], item),
                            });
                          }}
                        >
                          <ItemArt id={item} />
                          {
                            {
                              beret: 'เบเรต์ใบไม้',
                              bow: 'โบว์เชอร์รี',
                              glasses: 'แว่นกลม',
                              satchel: 'กระเป๋าหนัง',
                              wings: 'ปีกนางฟ้า',
                            }[item]
                          }
                        </button>
                      );
                    })}
                    {!!choice.accessories?.length && (
                      <button
                        type="button"
                        className="ward-clear"
                        onClick={() => {
                          setPreview(null);
                          pick({ ...choice, accessories: [] });
                        }}
                      >
                        ถอดทั้งหมด
                      </button>
                    )}
                  </div>
                </fieldset>
              </div>
            )}
            {category === 'สัตว์เลี้ยง' && (
              <div className="ward-items">
                {' '}
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold">สัตว์เลี้ยง</legend>
                  <div className="flex flex-wrap gap-2">
                    {[null, ...PET_IDS].map((pet) => {
                      const active = (choice.pet ?? null) === pet;
                      return (
                        <button
                          key={pet ?? 'none'}
                          type="button"
                          className={btn(active)}
                          aria-pressed={active}
                          onClick={() => {
                            if (!active) {
                              setPreview(null);
                              pick({ ...choice, pet });
                            }
                          }}
                        >
                          <ItemArt id={pet} />
                          {pet
                            ? { cat: 'แมวส้ม', dog: 'ลูกสุนัข', rabbit: 'กระต่ายขาว' }[pet]
                            : 'ไม่มี'}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            )}
            {category === 'ท่าทาง' && (
              <div className="ward-options">
                {' '}
                <fieldset className="motion-reduce:hidden">
                  <legend className="mb-2 text-sm font-semibold">ลองท่าทาง</legend>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ['idle', 'ยืนพัก'],
                        ['wave', 'โบกมือ'],
                        ['happy', 'ดีใจ'],
                        ['clap', 'ปรบมือ'],
                        ['think', 'ครุ่นคิด'],
                        ['dance', 'เต้น'],
                        ['rest', 'ง่วงนอน'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        type="button"
                        key={id}
                        className={btn(action === id)}
                        aria-pressed={action === id}
                        onClick={() => setAction(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
            )}
            {isCartoonBody(choice.body) &&
              (
                [
                  [
                    'skinColor',
                    'สีผิว',
                    SKIN_COLORS,
                    ['งาช้าง', 'พีช', 'น้ำผึ้ง', 'แทน', 'เกาลัด', 'โกโก้'],
                  ],
                  [
                    'hairColor',
                    'สีผม',
                    HAIR_COLORS,
                    [
                      'ดำ',
                      'น้ำตาลเข้ม',
                      'น้ำตาลแดง',
                      'ทองแดง',
                      'บลอนด์',
                      'เงิน',
                      'ชมพู',
                      'ม่วง',
                      'ฟ้า',
                      'เขียว',
                    ],
                  ],
                ] as const
              )
                .filter(([field]) => category === (field === 'skinColor' ? 'ตัวละคร' : 'ทรงผม'))
                .map(([field, title, palette, names]) => (
                  <fieldset key={field}>
                    <legend className="mb-2 text-sm font-semibold">{title}</legend>
                    <div className="flex flex-wrap items-center gap-3">
                      {[null, ...palette].map((color, i) => {
                        const selected = (choice[field] ?? null) === color;
                        const label = color ? names[i - 1] : 'สีเดิม';
                        return (
                          <button
                            key={color ?? 'default'}
                            type="button"
                            aria-label={title + ' ' + label}
                            title={label}
                            aria-pressed={selected}
                            className={
                              'h-9 rounded-full border border-slate-400 text-sm ' +
                              (color ? 'w-9' : 'px-3') +
                              (selected
                                ? ' ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-slate-900'
                                : '')
                            }
                            style={{ backgroundColor: color ?? undefined }}
                            onClick={() => {
                              if (!selected) {
                                setPreview(null);
                                pick({ ...choice, [field]: color });
                              }
                            }}
                          >
                            {color ? (
                              selected ? (
                                <span
                                  aria-hidden="true"
                                  className="rounded-full bg-black/60 px-1 text-white"
                                >
                                  ✓
                                </span>
                              ) : null
                            ) : (
                              label
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
            {preview && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-700 dark:bg-amber-950">
                <span className="flex-1">{t.me.avatarPreviewing}</span>
                <button
                  type="button"
                  onClick={() => void unlock(preview.kind, preview.id)}
                  disabled={shop.balance < (avatarItemPrice(preview.kind, preview.id) ?? 0)}
                  className="rounded-full bg-brand-600 px-3 py-1.5 font-medium text-white disabled:opacity-50"
                >
                  {t.me.avatarUnlock} ({avatarItemPrice(preview.kind, preview.id)}{' '}
                  {t.me.avatarPoints})
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
      <details className="ward-settings">
        <summary>ตั้งค่าบทพูดและชื่อที่ Dobby ใช้เรียก</summary>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            defaultChecked={motionAllowed(user.id)}
            onChange={(e) => changeMotion(user.id, e.target.checked)}
          />
          แสดงเอฟเฟกต์บทพูดของ Dobby บนอุปกรณ์นี้
        </label>
        <NameForm
          key={game?.profile ? 'set' : 'new'}
          initialName={game?.profile?.displayName ?? ''}
          initialHonorific={game?.profile?.honorific ?? 'master'}
          onSave={saveName}
          btn={btn}
        />
      </details>
      <p className="text-xs text-slate-500 dark:text-slate-400">{t.me.avatarNote}</p>
    </div>
  );
}

/** ตั้งชื่อที่ Dobby ใช้เรียกผู้ใช้ (ผู้ใช้ใหม่บันทึกครั้งแรกได้แต้มต้อนรับ) */
function NameForm(p: {
  initialName: string;
  initialHonorific: Honorific;
  onSave: (name: string, honorific: Honorific) => Promise<void>;
  btn: (on: boolean) => string;
}) {
  const [name, setName] = useState(p.initialName);
  const [hon, setHon] = useState<Honorific>(p.initialHonorific);
  const [busy, setBusy] = useState(false);
  const opts: [Honorific, string][] = [
    ['name', t.me.nameName],
    ['master', t.me.nameMaster],
    ['both', t.me.nameBoth],
  ];
  const needName = hon !== 'master' && !name.trim();
  return (
    <form
      className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await p.onSave(name.trim(), hon);
        setBusy(false);
      }}
    >
      <h3 className="text-sm font-semibold">{t.me.nameTitle}</h3>
      <label className="block text-sm">
        {t.me.nameLabel}
        <input
          value={name}
          maxLength={30}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.me.namePlaceholder}
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-900"
        />
      </label>
      <fieldset>
        <legend className="mb-1 text-sm">{t.me.nameHonorific}</legend>
        <div className="flex flex-wrap gap-2">
          {opts.map(([id, th]) => (
            <button
              key={id}
              type="button"
              aria-pressed={hon === id}
              onClick={() => setHon(id)}
              className={p.btn(hon === id)}
            >
              {th}
            </button>
          ))}
        </div>
      </fieldset>
      <button type="submit" disabled={busy || needName} className={p.btn(true)}>
        {t.me.nameSave}
      </button>
    </form>
  );
}
