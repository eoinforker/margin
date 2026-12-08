import { flushSync } from 'react-dom';

// Changing view is a quick crossfade in place (docs/MOTION.md 3.13): the old view leaves in --t-quick while the new one
// comes in over --t-gentle. Where the browser has View Transitions it draws the crossfade; where it has not, the new
// view fades in by itself (styles.css). Several changes made in one go (a project, its tab, closing a block) share one
// crossfade, and nothing waits on it: the new view is there, and takes the pointer, from its first frame.

type Doc = Document & { startViewTransition?: (update: () => void) => { skipTransition(): void } };
let queued: (() => void)[] = [];

const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Makes a change of view, crossfading from the old view to the new one. */
export function crossfade(change: () => void) {
  const doc = document as Doc;
  if (!doc.startViewTransition || still() || document.visibilityState !== 'visible') { change(); return; }
  queued.push(change);
  if (queued.length > 1) return;
  try {
    doc.startViewTransition(() => flushSync(() => { const now = queued; queued = []; now.forEach(f => f()); }));
  } catch {
    const now = queued; queued = []; now.forEach(f => f());
  }
}

/** A state setter that crossfades when the value it is given is new. */
export function crossfading<T>(current: T, set: (v: T) => void): (v: T) => void {
  return v => { if (Object.is(v, current)) set(v); else crossfade(() => set(v)); };
}

/**
 * A theme changes in one frame (MOTION.md 3.20): every transition is held for two frames while it does, so four
 * hundred things don't each fade their own colour. The system's theme and the person's choice (on the web, the
 * root's data-theme) both arrive before the next frame is drawn, so holding them from here is in time.
 */
function hold() {
  const root = document.documentElement;
  root.classList.add('theme-swap');
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-swap')));
}
if (typeof matchMedia === 'function' && typeof document !== 'undefined') {
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', hold);
  if (typeof MutationObserver === 'function') new MutationObserver(hold).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
