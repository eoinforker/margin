import { useEffect, useMemo, useState } from 'react';
import { Cover, coverOf, extractColours, mergePalettes } from '../core/cover';
import { call, media } from './api';
import { Ghost, Mood } from './ghost';

// A cover's colours come from its own pictures. Reading a picture's colours means
// drawing it small and counting; that is done once per picture, remembered here and
// on this computer, and shared by every cover the picture appears on.

const KEY = 'ghast.colours.v1', MOST = 600;
const known = new Map<string, string[]>(load());
const waiting = new Map<string, Promise<string[]>>();
const listeners = new Set<() => void>();
let saveSoon = 0;

function load(): [string, string[]][] {
  try { const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(raw) ? raw.filter(x => Array.isArray(x) && typeof x[0] === 'string' && Array.isArray(x[1])) : []; } catch { return []; }
}
function save() {
  clearTimeout(saveSoon);
  saveSoon = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify([...known].slice(-MOST))); } catch { /* full or private: it is only a cache */ } }, 400);
}

/** One picture's colours: read through the main process (so the canvas stays clean), drawn at 40 pixels, counted. */
function read(file: string): Promise<string[]> {
  const had = known.get(file); if (had) return Promise.resolve(had);
  let p = waiting.get(file);
  if (!p) {
    p = (async () => {
      try {
        const bytes = await call<Uint8Array | null>('readMedia', file);
        if (!bytes) return [];
        const bmp = await createImageBitmap(new Blob([bytes as BlobPart]), { resizeWidth: 40, resizeHeight: 40, resizeQuality: 'low' });
        const c = new OffscreenCanvas(40, 40), ctx = c.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(bmp, 0, 0); bmp.close();
        return extractColours(ctx.getImageData(0, 0, 40, 40).data);
      } catch { return []; }
    })().then(cs => { known.set(file, cs); waiting.delete(file); save(); listeners.forEach(f => f()); return cs; });
    waiting.set(file, p);
  }
  return p;
}

/** The colours of a few pictures, as one palette; undefined until the first of them has been read. */
export function usePalette(files: string[]): string[] | undefined {
  const key = files.join('\n');
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick(n => n + 1);
    listeners.add(f);
    for (const file of files) if (!known.has(file)) read(file);
    return () => { listeners.delete(f); };
  }, [key]);
  const lists = files.map(f => known.get(f)).filter((x): x is string[] => !!x);
  return lists.length || !files.length ? mergePalettes(lists) : undefined;
}

/** The cover for a name, drawn from its pictures unless a theme was chosen. */
export function useCover(seed: string, files: string[], theme?: string | null, words = 1): Cover {
  const colours = usePalette(theme ? [] : files.slice(0, 4));
  return useMemo(() => coverOf({ seed, colours, theme, words }), [seed, (colours ?? []).join(), theme, words]);
}

/** What a cover puts in a style: its background, and its ink and glow for whatever is laid on it. */
export const coverStyle = (c: Cover): React.CSSProperties => ({ background: c.css, ['--cover-ink' as any]: c.ink, ['--glow' as any]: c.glow });

/**
 * A cover as it is drawn: the mesh, the grain, and up to three of its pictures
 * laid on it like prints on a table. A picture chosen as the cover fills it
 * instead. With nothing in it yet, the ghost is asleep on it.
 */
export function CoverArt({ seed, files, theme, picture, mood, bare, src = media, className = '', children }: {
  seed: string; files: string[]; theme?: string | null; picture?: string | null; mood?: Mood; className?: string; children?: React.ReactNode;
  /** No ghost when it is empty: for a cover that something else stands on. */
  bare?: boolean;
  /** Where a picture is drawn from: this archive's own, or another person's public room. */
  src?: (file: string) => string;
}) {
  const cover = useCover(seed, picture ? [picture, ...files] : files, theme);
  const pics = files.slice(0, 3);
  return (
    <span className={`cc-art ${picture ? 'has-picture' : ''} ${pics.length ? `n${pics.length}` : 'none'} ${className}`} style={coverStyle(cover)} data-from={cover.from}>
      {picture ? <span className="chan-cover" title="The cover, framed in the export studio"><img className="cc-picture" src={src(picture)} alt="" loading="lazy" decoding="async" draggable={false} /></span>
        : pics.length ? <span className="cc-stack" aria-hidden>{pics.map((f, i) => <img key={f} className={`p${i}`} data-file={f} src={src(f)} alt="" loading="lazy" decoding="async" draggable={false} />)}</span>
        : bare ? null : <span className="cc-ghost" aria-hidden><Ghost size={54} mood={mood ?? 'sleepy'} /></span>}
      {children}
    </span>
  );
}

/** A card leans toward the pointer a little, as a print does when it is picked up. Still when motion is not wanted. */
export const tilt = {
  onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    e.currentTarget.style.setProperty('--tx', (x * 2).toFixed(3)); e.currentTarget.style.setProperty('--ty', (y * 2).toFixed(3));
  },
  onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.removeProperty('--tx'); e.currentTarget.style.removeProperty('--ty'); },
};
