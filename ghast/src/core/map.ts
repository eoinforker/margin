// The themes map: every group as a cluster on one surface you can pan
// and zoom, with faint threads between groups that share meaning. Ghast
// lays it out once; anything you drag stays where you put it.

import { words } from './sense';
import { Entry, ThemeBoard } from './types';

export const CELL = { w: 156, h: 132, head: 70, gap: 120 };

export interface Placed { id: string; x: number; y: number }
export interface Cluster { id: string; title: string; note?: string; x: number; y: number; w: number; h: number; pinned: boolean; items: Placed[] }
export interface MapLayout { clusters: Cluster[]; x: number; y: number; width: number; height: number }

const shape = (n: number) => { const cols = Math.max(2, Math.ceil(Math.sqrt(Math.max(n, 1) * 1.6))); return { cols, rows: Math.max(1, Math.ceil(n / cols)) }; };

/** Where everything sits. Groups you pinned keep their place; the rest are shelved around them. */
export function layoutMap(board: ThemeBoard): MapLayout {
  const sized = board.groups.map(g => { const { cols, rows } = shape(g.ids.length); return { g, cols, w: cols * CELL.w, h: CELL.head + rows * CELL.h }; });
  const area = sized.reduce((a, s) => a + (s.w + CELL.gap) * (s.h + CELL.gap), 0);
  const wrap = Math.max(1100, Math.sqrt(area) * 1.75);
  let x = 0, y = 0, rowH = 0;
  const clusters: Cluster[] = sized.map(({ g, cols, w, h }) => {
    let cx: number, cy: number;
    if (g.x !== undefined && g.y !== undefined) { cx = g.x; cy = g.y; }
    else {
      if (x > 0 && x + w > wrap) { x = 0; y += rowH + CELL.gap; rowH = 0; }
      cx = x; cy = y; x += w + CELL.gap; rowH = Math.max(rowH, h);
    }
    return { id: g.id, title: g.title, note: g.note, x: cx, y: cy, w, h, pinned: g.x !== undefined,
      items: g.ids.map((id, i) => ({ id, x: cx + (i % cols) * CELL.w, y: cy + CELL.head + Math.floor(i / cols) * CELL.h })) };
  });
  const x0 = Math.min(0, ...clusters.map(c => c.x)), y0 = Math.min(0, ...clusters.map(c => c.y));
  const x1 = Math.max(1, ...clusters.map(c => c.x + c.w)), y1 = Math.max(1, ...clusters.map(c => c.y + c.h));
  return { clusters, x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** The cluster a point belongs to: the one it's inside, else the nearest centre. */
export function nearestCluster(clusters: Cluster[], x: number, y: number): Cluster | null {
  let best: Cluster | null = null, bestD = Infinity;
  for (const c of clusters) {
    const dx = Math.max(c.x - x, 0, x - (c.x + c.w)), dy = Math.max(c.y - y, 0, y - (c.y + c.h));
    const d = Math.hypot(dx, dy);
    if (d < bestD) { best = c; bestD = d; }
  }
  return best;
}

export interface ThemeLink { a: string; b: string; strength: number; shared: string[] }

/** Threads between groups whose titles, notes and reasons use the same words. At most two per group, strongest first. */
export function themeLinks(board: ThemeBoard, entries: Entry[]): ThemeLink[] {
  const byID = new Map(entries.map(e => [e.id, e]));
  const bag = board.groups.map(g => {
    const count = new Map<string, number>();
    const add = (t: string, weight: number) => { for (const w of new Set(words(t))) count.set(w, (count.get(w) ?? 0) + weight); };
    add(`${g.title} ${g.note ?? ''}`, 2);
    for (const id of g.ids) { const e = byID.get(id); if (e) add(`${e.title} ${e.rationale} ${e.alternatives} ${e.kind === 'text' || e.kind === 'note' || e.kind === 'decision' ? e.body : ''}`, 1); }
    return { id: g.id, count };
  });
  const all: ThemeLink[] = [];
  for (let i = 0; i < bag.length; i++) for (let j = i + 1; j < bag.length; j++) {
    const shared: [string, number][] = [];
    for (const [w, n] of bag[i].count) { const m = bag[j].count.get(w); if (m) shared.push([w, Math.min(n, m)]); }
    const strength = shared.reduce((a, s) => a + s[1], 0);
    if (shared.length >= 2) all.push({ a: bag[i].id, b: bag[j].id, strength, shared: shared.sort((p, q) => q[1] - p[1]).slice(0, 4).map(s => s[0]) });
  }
  all.sort((p, q) => q.strength - p.strength);
  const used = new Map<string, number>(), out: ThemeLink[] = [];
  for (const l of all) {
    if ((used.get(l.a) ?? 0) >= 2 || (used.get(l.b) ?? 0) >= 2) continue;
    used.set(l.a, (used.get(l.a) ?? 0) + 1); used.set(l.b, (used.get(l.b) ?? 0) + 1); out.push(l);
  }
  return out;
}
