import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { api } from '../../lib/api';
import { useApp } from '../../lib/appContext';
import {
  isCornerVisible,
  setAvatarSnapshot,
  useAvatarSnapshot,
  useLook,
  type Look,
} from '../../lib/avatarSnapshot';
import { eventName, type Feedback } from '../../lib/celebrate';
import { isCartoonBody } from '../../../../../src/lib/avatar';
import { t } from '../../lib/i18n';
import type { Action } from './motion';

const Viewer = lazy(() => import('./AvatarViewer'));

// Leave the saved image usable on devices without WebGL.
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function Companion({ look, snapshot }: { look: Look; snapshot: string }) {
  const [ready, setReady] = useState(false);
  const [action, setAction] = useState<Action>('wave');

  useEffect(() => {
    if (!ready) return;
    let timer = window.setTimeout(() => setAction('idle'), 2100);
    const react = (event: Event) => {
      const { kind } = (event as CustomEvent<Feedback>).detail;
      window.clearTimeout(timer);
      setAction(kind === 'done' ? 'happy' : kind === 'created' ? 'think' : 'idle');
      timer = window.setTimeout(() => setAction('idle'), 2250);
    };
    window.addEventListener(eventName, react);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(eventName, react);
    };
  }, [ready]);
  return (
    <div className="pointer-events-none relative aspect-[3/4] w-20 md:w-28">
      <Guard>
        <Suspense fallback={null}>
          <Viewer {...look} compact action={action} onReady={() => setReady(true)} />
        </Suspense>
      </Guard>
      {!ready && <img className="absolute inset-0 w-full" src={snapshot} alt="" />}
    </div>
  );
}
export default function AvatarCorner() {
  const { goTo, route } = useApp();
  const snapshot = useAvatarSnapshot(),
    look = useLook();
  useEffect(() => {
    let alive = true;
    api
      .getAvatar()
      .then(({ avatar }) => {
        if (alive) setAvatarSnapshot(avatar?.snapshot ?? null, avatar);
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
        {look && isCartoonBody(look.body) ? (
          <Companion
            key={[look.body, look.hair, look.outfit].join('/')}
            look={look}
            snapshot={snapshot}
          />
        ) : (
          <img src={snapshot} alt="" width={80} className="h-auto w-20 md:w-28" />
        )}
      </button>
    </div>
  );
}
