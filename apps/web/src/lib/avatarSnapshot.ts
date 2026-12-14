import type { AvatarState } from './avatarModels';
import { useSyncExternalStore } from 'react';
import type { Route } from './route';

/**
 * ภาพนิ่งตัวละครมุมขวาล่าง เก็บในหน่วยความจำของหน้าเว็บเท่านั้น (ค่าจริงอยู่ที่เซิร์ฟเวอร์ตามบัญชี)
 * ไม่ใช้ localStorage เพื่อไม่ให้ผู้ใช้อีกบัญชีบนเครื่องเดียวกันเห็นภาพของคนก่อนหน้า
 */
let current: string | null = null;
export type Look = Omit<AvatarState, 'snapshot'>;
let currentLook: Look | null = null;
export function useLook() {
  return useSyncExternalStore(subscribe, () => currentLook);
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
const listeners = new Set<() => void>();

export function setAvatarSnapshot(url: string | null, look: Look | null = null) {
  currentLook = look;
  current = url;
  for (const l of listeners) l();
}

export function useAvatarSnapshot(): string | null {
  return useSyncExternalStore(subscribe, () => current);
}

/** ตัวละครมุมขวาล่างแสดงเมื่อมีภาพ และไม่ใช่ตอนที่อยู่แท็บอวตารซึ่งมีตัวใหญ่อยู่แล้ว */
export const isCornerVisible = (route: Route, snapshot: string | null): boolean =>
  !!snapshot && !(route.view === 'me' && route.me === 'avatar');
