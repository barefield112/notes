import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { SpectatorBindings } from '../types';
import { useVisualViewport } from '../useVisualViewport';
import { FoldersScreen } from './FoldersScreen';
import { NoteListScreen } from './NoteListScreen';
import { NoteScreen } from './NoteScreen';
import { morphControls } from './morph';
import './notes.css';

export type Route =
  | { uid: string; screen: 'folders' }
  | { uid: string; screen: 'list'; folder: string }
  | { uid: string; screen: 'note'; id: string; autofocus?: boolean };

type NewRoute = { screen: 'folders' } | { screen: 'list'; folder: string } | { screen: 'note'; id: string; autofocus?: boolean };

type Phase = null | 'push-start' | 'push-run' | 'pop-start' | 'pop-run' | 'drag' | 'cancel-run';

const DURATION = 420;
let uidCounter = 0;
const uid = () => `r${++uidCounter}`;

interface Props {
  bindings: SpectatorBindings;
  /** Rendered inside a phone frame in the dashboard preview (no viewport tracking). */
  framed?: boolean;
  /** localStorage key used to restore navigation after a reload. */
  persistKey?: string;
}

type StoredRoute = { screen: 'folders' } | { screen: 'list'; folder: string } | { screen: 'note'; id: string };

function initialStack(bindings: SpectatorBindings, persistKey?: string): Route[] {
  const base: Route[] = [
    { uid: uid(), screen: 'folders' },
    { uid: uid(), screen: 'list', folder: bindings.presentation.folderTitle },
  ];
  if (!persistKey) return base;
  try {
    const saved = JSON.parse(localStorage.getItem(persistKey) ?? 'null') as { session: string; stack: StoredRoute[] } | null;
    if (!saved || saved.session !== bindings.sessionId || !Array.isArray(saved.stack) || !saved.stack.length) return base;
    const ok = saved.stack.every((r) => r.screen !== 'note' || bindings.notes.some((n) => n.id === r.id));
    return ok ? saved.stack.map((r) => ({ ...r, uid: uid() }) as Route) : base;
  } catch {
    return base;
  }
}

export function NotesApp({ bindings, framed, persistKey }: Props) {
  const { presentation } = bindings;
  const [stack, setStack] = useState<Route[]>(() => initialStack(bindings, persistKey));
  const [leaving, setLeaving] = useState<Route | null>(null);
  const [phase, setPhase] = useState<Phase>(null);
  const [dragX, setDragX] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const proxyRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const busy = phase !== null;

  // A new performance (reset) returns the spectator to the main screen.
  const sessionRef = useRef(bindings.sessionId);
  useEffect(() => {
    if (sessionRef.current === bindings.sessionId) return;
    sessionRef.current = bindings.sessionId;
    setLeaving(null);
    setPhase(null);
    setStack((s) => s.filter((r) => r.screen !== 'note'));
  }, [bindings.sessionId]);

  // If a note disappears (e.g. discarded), drop it from the stack.
  useEffect(() => {
    if (stack.some((r) => r.screen === 'note' && !bindings.notes.some((n) => n.id === r.id))) {
      setStack((s) => s.filter((r) => r.screen !== 'note' || bindings.notes.some((n) => n.id === r.id)));
    }
  }, [bindings.notes, stack]);

  useEffect(() => {
    if (!persistKey) return;
    const stored = stack.map(({ uid: _u, ...r }) => {
      if (r.screen === 'note') return { screen: 'note', id: r.id };
      return r;
    });
    localStorage.setItem(persistKey, JSON.stringify({ session: bindings.sessionId, stack: stored }));
  }, [stack, persistKey, bindings.sessionId]);

  const vv = useVisualViewport(!framed);
  const keyboardOpen = !!vv?.keyboard;

  // Keep the page itself from being scrolled by iOS when the keyboard opens.
  useEffect(() => {
    if (framed) return;
    const onScroll = () => {
      if (window.scrollY !== 0 && !keyboardOpen) window.scrollTo(0, 0);
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, [framed, keyboardOpen]);

  const finishAfter = (fn?: () => void) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setPhase(null);
      setLeaving(null);
      setDragX(0);
      fn?.();
    }, DURATION);
  };

  // Controls morph between pages (••• circle ↔ Share/••• pill, search ↔ tools) while pages slide.
  const pendingMorph = useRef<{ from: string; to: string } | null>(null);
  useLayoutEffect(() => {
    const m = pendingMorph.current;
    const root = rootRef.current;
    if (!m || !root) return;
    pendingMorph.current = null;
    const layer = (u: string) => root.querySelector<HTMLElement>(`[data-layer="${u}"]`);
    morphControls(root, layer(m.from), layer(m.to), DURATION + 40);
  });

  const push = useCallback(
    (r: NewRoute) => {
      if (busy) return;
      const route = { ...r, uid: uid() } as Route;
      pendingMorph.current = { from: stack[stack.length - 1].uid, to: route.uid };
      setStack((s) => [...s, route]);
      setPhase('push-start');
      requestAnimationFrame(() => requestAnimationFrame(() => setPhase('push-run')));
      finishAfter();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busy, stack],
  );

  const afterPop = (popped: Route) => {
    if (popped.screen !== 'note') return;
    const note = bindings.notes.find((n) => n.id === popped.id);
    if (note?.kind === 'created' && !note.text.trim()) bindings.onDiscardNote(note.id);
  };

  const pop = useCallback(
    (fromDrag = false) => {
      if (stack.length < 2 || (busy && !fromDrag)) return;
      (document.activeElement as HTMLElement | null)?.blur?.();
      const top = stack[stack.length - 1];
      pendingMorph.current = { from: top.uid, to: stack[stack.length - 2].uid };
      setLeaving(top);
      setStack((s) => s.slice(0, -1));
      if (fromDrag) {
        setPhase('pop-run');
      } else {
        setPhase('pop-start');
        requestAnimationFrame(() => requestAnimationFrame(() => setPhase('pop-run')));
      }
      finishAfter(() => afterPop(top));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stack, busy, bindings],
  );

  /** Compose: focus a proxy input synchronously so iOS shows the keyboard, then hand focus to the new note. */
  const compose = useCallback(() => {
    if (busy) return;
    proxyRef.current?.focus({ preventScroll: true });
    const id = bindings.onCreateNote();
    if (!id) return;
    const top = stack[stack.length - 1];
    if (top.screen === 'note') {
      // Replace the current note, like Notes does.
      afterPop(top);
      setStack((s) => [...s.slice(0, -1), { uid: uid(), screen: 'note', id, autofocus: true }]);
      return;
    }
    push({ screen: 'note', id, autofocus: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, bindings, stack, push]);

  // ---- swipe back (iOS 26 style: a left-to-right swipe from anywhere goes back one level) ----
  const swipe = useRef<{
    x: number;
    y: number;
    active: boolean;
    width: number;
    lastX: number;
    lastT: number;
    vx: number;
  } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    if (busy || stack.length < 2 || e.touches.length !== 1) return;
    const target = e.target as HTMLElement;
    // Leave controls that use horizontal drags themselves alone.
    if (target.closest('.format-bar, input, textarea, .search-pill')) return;
    const t = e.touches[0];
    const rect = rootRef.current!.getBoundingClientRect();
    swipe.current = { x: t.clientX, y: t.clientY, active: false, width: rect.width, lastX: t.clientX, lastT: performance.now(), vx: 0 };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const s = swipe.current;
    if (!s) return;
    const t = e.touches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (!s.active) {
      // Decide direction once the finger has moved a little: vertical = scroll, leftward = ignore.
      if (Math.hypot(dx, dy) < 10) return;
      if (dx <= 0 || Math.abs(dy) * 1.2 > dx) {
        swipe.current = null;
        return;
      }
      s.active = true;
      // Restart from here so the page doesn't jump by the detection distance.
      s.x = t.clientX - 1;
      (document.activeElement as HTMLElement | null)?.blur?.();
      setPhase('drag');
    }
    const now = performance.now();
    const dt = Math.max(1, now - s.lastT);
    s.vx = 0.8 * ((t.clientX - s.lastX) / dt) + 0.2 * s.vx; // smoothed release velocity (px/ms)
    s.lastX = t.clientX;
    s.lastT = now;
    setDragX(Math.max(0, t.clientX - s.x));
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s?.active) return;
    const dx = e.changedTouches[0].clientX - s.x;
    const flungBack = s.vx < -0.3;
    if (!flungBack && (dx > s.width * 0.3 || s.vx > 0.45)) {
      pop(true);
    } else {
      setPhase('cancel-run');
      setDragX(0);
      finishAfter();
    }
  };

  const navRef = useRef({ push, pop, compose });
  navRef.current = { push, pop, compose };
  const nav = useMemo<Nav>(
    () => ({
      push: (r) => navRef.current.push(r),
      back: () => navRef.current.pop(),
      compose: () => navRef.current.compose(),
    }),
    [],
  );

  const layers = leaving ? [...stack, leaving] : stack;
  const width = rootRef.current?.clientWidth ?? 390;

  const layerStyle = (i: number): React.CSSProperties => {
    const top = layers.length - 1;
    const isTop = i === top;
    const isUnder = i === top - 1;
    const animated = phase === 'push-run' || phase === 'pop-run' || phase === 'cancel-run';
    const transition = animated ? `transform ${DURATION}ms cubic-bezier(0.2, 0.85, 0.25, 1)` : 'none';
    let x: string | null = null;
    if (isTop) {
      if (phase === 'push-start') x = '100%';
      else if (phase === 'pop-run') x = '100%';
      else if (phase === 'drag') x = `${dragX}px`;
      else x = '0';
    } else if (isUnder && phase) {
      if (phase === 'push-run' || phase === 'pop-start' || phase === 'cancel-run') x = '-28%';
      else if (phase === 'drag') x = `${-0.28 * width + dragX * 0.28}px`;
      else x = phase === 'push-start' ? '0' : '0';
    }
    if (x === null) return { visibility: 'hidden', transform: 'translateX(0)' };
    return {
      transform: `translateX(${x})`,
      transition,
      zIndex: i + 1,
      boxShadow: isTop && phase ? '-6px 0 24px rgba(0,0,0,0.25)' : undefined,
    };
  };

  /** While swiping, the top page's controls stay fixed and the page underneath hides its own. */
  const dragClass = (i: number) => {
    if (phase !== 'drag' && phase !== 'cancel-run') return '';
    const top = layers.length - 1;
    if (i === top) return phase === 'drag' ? 'drag-top' : 'drag-top cancelling';
    if (i === top - 1) return 'drag-under';
    return '';
  };

  const theme = useTheme(presentation.appearance);

  const rootStyle: React.CSSProperties = useMemo(() => {
    if (framed || !vv) return {};
    return { top: vv.offsetTop, height: vv.height, bottom: 'auto' };
  }, [framed, vv]);

  // Re-measure width after mount for drag math.
  const [, force] = useState(0);
  useLayoutEffect(() => force((n) => n + 1), []);

  return (
    <div
      ref={rootRef}
      className={`ios-notes ${framed ? 'framed' : 'fullscreen'} ${keyboardOpen ? 'kb-open' : ''}`}
      data-theme={theme}
      style={rootStyle}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      <input ref={proxyRef} className="focus-proxy" aria-hidden tabIndex={-1} autoComplete="off" />
      {layers.map((r, i) => (
        <div
          key={r.uid}
          className={`layer ${dragClass(i)}`}
          data-layer={r.uid}
          style={{ ...layerStyle(i), ['--drag' as string]: `${dragX}px` }}
        >
          <LayerContent
            route={r}
            bindings={bindings}
            keyboardOpen={framed ? true : keyboardOpen}
            nav={nav}
          />
        </div>
      ))}
    </div>
  );
}

function useTheme(appearance: 'dark' | 'light' | 'system'): 'dark' | 'light' {
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const fn = () => setSystemDark(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  if (appearance === 'system') return systemDark ? 'dark' : 'light';
  return appearance;
}

interface Nav {
  push(r: NewRoute): void;
  back(): void;
  compose(): void;
}

/**
 * One page of the navigation stack. Memoized so that dragging (which re-renders
 * the layer wrappers every frame) doesn't re-render the pages themselves.
 */
const LayerContent = memo(function LayerContent({
  route: r,
  bindings,
  keyboardOpen,
  nav,
}: {
  route: Route;
  bindings: SpectatorBindings;
  keyboardOpen: boolean;
  nav: Nav;
}) {
  if (r.screen === 'folders') {
    return <FoldersScreen bindings={bindings} onOpen={(folder) => nav.push({ screen: 'list', folder })} onCompose={nav.compose} />;
  }
  if (r.screen === 'list') {
    return (
      <NoteListScreen
        bindings={bindings}
        folder={r.folder}
        onBack={nav.back}
        onOpen={(id) => nav.push({ screen: 'note', id })}
        onCompose={nav.compose}
      />
    );
  }
  return (
    <NoteScreen
      key={`${bindings.sessionId}:${r.id}`}
      bindings={bindings}
      noteId={r.id}
      autofocus={!!r.autofocus}
      keyboardOpen={keyboardOpen}
      onBack={nav.back}
      onCompose={nav.compose}
    />
  );
});
