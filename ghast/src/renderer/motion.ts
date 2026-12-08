import { flushSync } from 'react-dom';

// Changing view is a quick crossfade in place (docs/MOTION.md 3.13): the old view leaves in --t-quick while the new one
// comes in over --t-gentle. Where the browser has View Transitions it draws the crossfade. While one runs, though, the
// browser gives every click and every hit test to the page itself, so while something is being carried or banded (a
// drop must land where it is let go) the new view simply fades in instead, ready under the hand from its first frame;
// so it does where View Transitions are missing. Several changes made in one go (a project, its tab, closing a block)
// share one crossfade.

type Doc = Document & { startViewTransition?: (update: () => void) => { skipTransition(): void } };
let queued: (() => void)[] = [];

const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const busy = () => document.body.classList.contains('carrying') || document.body.classList.contains('banding');

/** The new view fades in by itself, with nothing laid over it. */
function fadeIn() {
  const view = document.querySelector<HTMLElement>('.main .content, .content');
  if (!view) return;
  view.classList.remove('view-in'); void view.offsetWidth; view.classList.add('view-in');
  view.addEventListener('animationend', () => view.classList.remove('view-in'), { once: true });
}

/** Makes a change of view, crossfading from the old view to the new one. */
export function crossfade(change: () => void) {
  const doc = document as Doc;
  if (still() || document.visibilityState !== 'visible') { change(); return; }
  queued.push(change);
  if (queued.length > 1) return;
  const apply = () => flushSync(() => { const now = queued; queued = []; now.forEach(f => f()); });
  if (!doc.startViewTransition || busy()) { const now = queued; queued = []; now.forEach(f => f()); requestAnimationFrame(fadeIn); return; }
  // Begun once whatever else the same moment changed (a menu or the palette closing) is on the page, so the crossfade
  // starts from what the person sees now.
  setTimeout(() => { try { doc.startViewTransition!(apply); } catch { apply(); fadeIn(); } }, 0);
  // A window that draws no frames (hidden behind another, or minimised) never runs the transition's update: the change
  // is made anyway, a moment later, and the transition finds nothing left to do.
  setTimeout(() => { if (queued.length) { apply(); fadeIn(); } }, 100);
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
