import { useEffect, useState } from 'react';
import { useApp } from '../lib/appContext';
import { isCornerVisible, useAvatarSnapshot } from '../lib/avatarSnapshot';
import { useSpeech } from '../lib/celebrate';
import Mascot from './Mascot';

function Reveal({ text }: { text: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const parts = Array.from(
      new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(text),
      (x) => x.index + x.segment.length,
    );
    let i = 0;
    const timer = window.setInterval(() => {
      setCount(parts[i++] ?? text.length);
      if (i >= parts.length) window.clearInterval(timer);
    }, 25);
    return () => window.clearInterval(timer);
  }, [text]);
  return (
    <>
      {text.slice(0, count)}
      <span style={{ visibility: 'hidden' }}>{text.slice(count)}</span>
    </>
  );
}

export default function CelebrateToast() {
  const { call, route, user } = useApp();
  const withAvatar = isCornerVisible(route, useAvatarSnapshot());
  const { speech: s, animate } = useSpeech(call, user.id);
  const pose =
    s?.kind === 'created'
      ? 'plan'
      : s?.kind === 'morning'
        ? 'morning'
        : s?.kind === 'deadline'
          ? 'deadline'
          : s?.kind === 'rest'
            ? 'rest'
            : s
              ? 'done'
              : 'hello';
  const pos = withAvatar ? 'right-[7rem] md:right-40' : 'right-3 md:right-4';
  return (
    <div
      className={`pointer-events-none fixed z-30 bottom-24 md:bottom-4 ${pos} ${animate && s ? 'dobby-live' : ''}`}
    >
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {s && `Dobby: ${s.text}${s.points ? ' +' + s.points + ' แต้ม' : ''}`}
      </div>
      {s && (
        <div key={s.serial} aria-hidden="true" className="dobby-speech">
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="dobby-mark">✦</span>Dobby
            {s.points > 0 && <span className="dobby-gain">+{s.points} แต้ม</span>}
          </div>
          <p className="mt-1 text-sm font-semibold leading-relaxed">
            {animate && typeof Intl.Segmenter === 'function' ? <Reveal text={s.text} /> : s.text}
          </p>
          {animate &&
            pose === 'done' &&
            Array.from({ length: s.kind === 'clear' ? 16 : 5 }, (_, i) => (
              <i
                key={i}
                style={{ left: 5 + ((i * 37) % 90) + '%', animationDelay: i * 0.07 + 's' }}
              >
                {s.kind === 'clear' ? '▪' : '✦'}
              </i>
            ))}
        </div>
      )}
      <Mascot
        key={'pose-' + (s?.serial ?? 0)}
        pose={pose}
        height={withAvatar ? 72 : 88}
        className="drop-shadow-lg"
      />
    </div>
  );
}
