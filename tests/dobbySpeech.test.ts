import { expect, it } from 'vitest';
import { dialogue, finishedDay } from '../apps/web/src/lib/dialogue';
import type { CockpitData, Task } from '../apps/web/src/lib/types';
it('avoids repeating consecutive task messages and respects the chosen name', () => {
  for (const kind of ['created', 'done', 'streak', 'clear'] as const) {
    const first = dialogue(kind, null, '');
    expect(first.text).toBe(first.line);
    const next = dialogue(kind, 'นายท่านแฮม', first.line);
    expect(next.line).not.toBe(first.line);
    expect(next.text).toBe('นายท่านแฮม ' + next.line);
  }
});
it('celebrates a clear day only when the completed task is confirmed and no work remains', () => {
  const done = { id: 'done' } as Task;
  const day = { today: [], dueToday: [], overdue: [], doneToday: [done] } as unknown as CockpitData;
  expect(finishedDay(day, 'done')).toBe(true);
  expect(finishedDay(day, 'other')).toBe(false);
  for (const key of ['today', 'dueToday', 'overdue'])
    expect(finishedDay({ ...day, [key]: [done] }, 'done')).toBe(false);
});
