import { dialogue, finishedDay, type Kind } from './dialogue';
import { useEffect, useRef, useState } from 'react';
import type { CockpitData } from './types';

export const eventName = 'dobby:task-feedback';
export type Feedback = { kind: 'created' | 'done' | 'reopened'; id: string; points?: number };
export function taskFeedback(detail: Feedback) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(eventName, { detail }));
}

export const progressEvent = 'dobby:today-loaded';
const motionEvent = 'dobby:motion';
export function motionAllowed(id: string) {
  try {
    return localStorage.getItem('dobby:effects:' + id) !== 'off';
  } catch {
    return true;
  }
}
export function changeMotion(id: string, on: boolean) {
  try {
    localStorage.setItem('dobby:effects:' + id, on ? 'on' : 'off');
  } catch {
    /* session only */
  }
  window.dispatchEvent(new CustomEvent(motionEvent, { detail: on }));
}
export function useSpeech(call: string | null, userId: string) {
  const name = useRef(call);
  name.current = call;
  const [speech, setSpeech] = useState<{
    kind: Kind;
    text: string;
    points: number;
    serial: number;
  } | null>(null);
  const [effects, setEffects] = useState(() => motionAllowed(userId));
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    setEffects(motionAllowed(userId));
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reduce = () => setReduced(media.matches);
    const motion = (e: Event) => setEffects((e as CustomEvent<boolean>).detail);
    media.addEventListener('change', reduce);
    window.addEventListener(motionEvent, motion);
    let announcedClear = false,
      serial = 0,
      timer = 0,
      previous = '',
      lastDone = '',
      lastTime = 0,
      reward = 0,
      active = false;
    const streak = new Set<string>();
    const reminders = new Set<string>();
    function say(kind: Kind, points = 0) {
      const { line, text } = dialogue(kind, name.current, previous);
      previous = line;
      active = true;
      setSpeech({ kind, text, points, serial: ++serial });
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () => {
          active = false;
          lastDone = '';
          setSpeech(null);
        },
        Math.max(4600, text.length * 85),
      );
    }
    function feedback(e: Event) {
      const { kind, id, points } = (e as CustomEvent<Feedback>).detail;
      if (kind === 'reopened') {
        streak.delete(id);
        if (id === lastDone) {
          lastDone = '';
          active = false;
          setSpeech(null);
          window.clearTimeout(timer);
        }
        return;
      }
      announcedClear = false;
      reward = points && points > 0 ? points : 0;
      lastDone = kind === 'done' ? id : '';
      if (kind === 'done') {
        const now = Date.now();
        if (now - lastTime > 10 * 60000) streak.clear();
        streak.add(id);
        lastTime = now;
        if (streak.size === 3) {
          streak.clear();
          say('streak', reward);
          return;
        }
      } else streak.clear();
      say(kind, reward);
    }
    function progress(e: Event) {
      const d = (e as CustomEvent<CockpitData>).detail;
      if (lastDone && finishedDay(d, lastDone)) {
        if (announcedClear) return;
        announcedClear = true;
        say('clear', reward);
        return;
      }
      if (active || document.hidden) return;
      const now = Date.parse(d.now);
      const due = [...d.today, ...d.dueToday].find(
        (t) =>
          t.dueAt &&
          Date.parse(t.dueAt) > now &&
          Date.parse(t.dueAt) - now <= 1800000 &&
          !reminders.has(t.id + t.dueAt),
      );
      if (due) {
        reminders.add(due.id + due.dueAt);
        say('deadline');
        return;
      }
      const hour = new Date(now).getHours();
      const key = 'dobby:morning:' + userId;
      if (hour >= 5 && hour < 11 && !reminders.has(d.date)) {
        reminders.add(d.date);
        try {
          if (localStorage.getItem(key) === d.date) return;
          localStorage.setItem(key, d.date);
        } catch {
          /* private mode */
        }
        say('morning');
      }
    }
    let minutes = 0;
    const rest = window.setInterval(() => {
      if (document.hidden) {
        minutes = 0;
        return;
      }
      if (++minutes >= 60 && !active) {
        minutes = 0;
        say('rest');
      }
    }, 60000);
    window.addEventListener(eventName, feedback);
    window.addEventListener(progressEvent, progress);
    return () => {
      window.clearInterval(rest);
      window.clearTimeout(timer);
      window.removeEventListener(eventName, feedback);
      window.removeEventListener(progressEvent, progress);
      window.removeEventListener(motionEvent, motion);
      media.removeEventListener('change', reduce);
    };
  }, [userId]);
  return { speech, animate: effects && !reduced };
}
