import type { CockpitData } from './types';
const lines = {
  created: [
    'ดอบบี้จดไว้ให้แล้วขอรับ',
    'เพิ่มลงสมุดแล้ว ค่อย ๆ ทำทีละอย่างนะ',
    'รับทราบขอรับ ดอบบี้เก็บงานนี้ไว้ให้แล้ว',
  ],
  done: [
    'เก่งมากขอรับ! ขีดออกได้อีกหนึ่งงานแล้ว',
    'อีกหนึ่งงานเรียบร้อย ดอบบี้ขอปรบมือให้เลย!',
    'ทำสำเร็จแล้ว! ดอบบี้ดีใจด้วยนะ',
  ],
  streak: ['สามงานติดเลย! ดอบบี้ปรบมือจนมือแดงแล้ว', 'สามงานรวด เก่งมากขอรับ!'],
  clear: [
    'งานวันนี้ครบแล้ว! ดอบบี้ชงชาไว้ให้ พักกันเถอะ',
    'เย้! วันนี้ไม่มีงานค้างแล้ว พักได้แล้วขอรับ',
  ],
  morning: [
    'อรุณสวัสดิ์ขอรับ เริ่มจากงานเล็ก ๆ สักอย่างกันไหม',
    'สวัสดีตอนเช้า ดอบบี้พร้อมช่วยวางแผนแล้ว',
  ],
  deadline: ['มีงานใกล้ถึงกำหนดในครึ่งชั่วโมงนี้ ลองดูรายการวันนี้นะ'],
  rest: ['จดจ่อมานานแล้ว พักสายตาแล้วจิบน้ำกันไหมขอรับ'],
};
export type Kind = keyof typeof lines;
export function dialogue(kind: Kind, call: string | null, previous: string) {
  const pool = lines[kind].filter((s) => s !== previous);
  const line = pool[Math.floor(Math.random() * pool.length)] ?? lines[kind][0]!;
  return { line, text: call ? call + ' ' + line : line };
}
export function finishedDay(d: CockpitData, id: string) {
  return (
    !d.today.length &&
    !d.dueToday.length &&
    !d.overdue.length &&
    d.doneToday.some((t) => t.id === id)
  );
}
