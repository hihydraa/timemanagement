import { useEffect } from 'react';
import { api } from '../../lib/api';
import { useApp } from '../../lib/appContext';
import { isCornerVisible, setAvatarSnapshot, useAvatarSnapshot } from '../../lib/avatarSnapshot';
import { t } from '../../lib/i18n';

/**
 * ตัวละครมุมขวาล่าง: ภาพนิ่งจากอวตาร 3D ที่บันทึกไว้ในบัญชี (ไม่มี = ไม่แสดงอะไร) กดแล้วไปแท็บอวตาร
 */
export default function AvatarCorner() {
  const { goTo, route } = useApp();
  const snapshot = useAvatarSnapshot();

  useEffect(() => {
    let alive = true;
    api
      .getAvatar()
      .then((a) => {
        if (alive) setAvatarSnapshot(a.avatar?.snapshot ?? null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      setAvatarSnapshot(null);
    };
  }, []);

  if (!snapshot || !isCornerVisible(route, snapshot)) return null;
  return (
    <div className="fixed bottom-24 right-3 z-30 md:bottom-4 md:right-4">
      <button
        type="button"
        onClick={() => goTo('me', 'avatar')}
        aria-label={t.me.avatar}
        title={t.me.avatar}
        className="block rounded-2xl p-1 transition hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-600"
      >
        <img src={snapshot} alt="" width={80} className="h-auto w-20 drop-shadow-lg md:w-28" />
      </button>
    </div>
  );
}
