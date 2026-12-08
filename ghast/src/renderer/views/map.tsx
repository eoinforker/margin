import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CELL, layoutMap, nearestCluster, themeLinks } from '../../core/map';
import { moveCard, related } from '../../core/sense';
import { Entry, ThemeBoard, displayTitle } from '../../core/types';
import { media } from '../api';
import { Icon, I } from '../parts';

interface View { x: number; y: number; k: number }
type Drag =
  | { kind: 'pan'; sx: number; sy: number; ox: number; oy: number }
  | { kind: 'card'; id: string; sx: number; sy: number; dx: number; dy: number; moved: boolean }
  | { kind: 'group'; id: string; sx: number; sy: number; dx: number; dy: number; moved: boolean };

/**
 * The themes map. One surface for the whole project: groups as clusters,
 * faint threads between groups that share meaning, and when you rest on
 * a capture, lines to the three nearest it. Drag a capture and it joins
 * the group you drop it on. Drag a name to move a group; it stays there.
 */
export function ThemeMap({ board, entries, commit, onOpen }: { board: ThemeBoard; entries: Entry[]; commit: (b: ThemeBoard) => void; onOpen: (id: string, e: React.MouseEvent) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const [smooth, setSmooth] = useState(false);
  const byID = useMemo(() => new Map(entries.map(e => [e.id, e])), [entries]);
  const layout = useMemo(() => layoutMap(board, id => { const e = byID.get(id); return e?.imageFile && e.width && e.height ? e.width / e.height : e?.imageFile ? 1.5 : undefined; }), [board, byID]);
  const links = useMemo(() => themeLinks(board, entries), [board, entries]);
  const onMap = useMemo(() => { const ids = new Set(board.groups.flatMap(g => g.ids)); return entries.filter(e => ids.has(e.id)); }, [board, entries]);
  const where = useMemo(() => { const m = new Map<string, { x: number; y: number }>(); for (const c of layout.clusters) for (const it of c.items) m.set(it.id, { x: it.x + it.w / 2, y: it.y + (it.h - CELL.caption) / 2 }); return m; }, [layout]);
  const near = useMemo(() => hover && !drag ? related(onMap, hover, 3).map(e => e.id) : [], [hover, onMap, !!drag]);

  const fit = (animate = true) => {
    const el = box.current; if (!el) return;
    const pad = 64, k = Math.min(1, Math.max(0.36, Math.min((el.clientWidth - pad * 2) / layout.width, (el.clientHeight - pad * 2) / layout.height)));
    setSmooth(animate);
    setView({ k, x: Math.max(pad, (el.clientWidth - layout.width * k) / 2) - layout.x * k, y: Math.max(pad * 0.7, (el.clientHeight - layout.height * k) / 2) - layout.y * k });
  };
  useLayoutEffect(() => { fit(false); }, [board.groups.length === 0]);
  const zoomTo = (cx: number, cy: number, k: number) => { const el = box.current!; setSmooth(true); setView({ k, x: el.clientWidth / 2 - cx * k, y: el.clientHeight / 2 - cy * k }); };
  const zoomBy = (f: number) => { const el = box.current!; const k = Math.min(2.4, Math.max(0.15, view.k * f)); const cx = (el.clientWidth / 2 - view.x) / view.k, cy = (el.clientHeight / 2 - view.y) / view.k; zoomTo(cx, cy, k); };
  const world = (e: { clientX: number; clientY: number }) => { const r = box.current!.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k }; };

  // Wheel: pinch or ctrl-scroll zooms around the pointer, plain scroll pans.
  useEffect(() => {
    const el = box.current; if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); setSmooth(false);
      setView(v => {
        if (e.ctrlKey || e.metaKey) {
          const r = el.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
          const k = Math.min(2.4, Math.max(0.15, v.k * Math.exp(-e.deltaY * 0.012)));
          return { k, x: px - ((px - v.x) / v.k) * k, y: py - ((py - v.y) / v.k) * k };
        }
        return { ...v, x: v.x - e.deltaX, y: v.y - e.deltaY };
      });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  const move = (e: React.PointerEvent) => {
    if (!drag) return;
    if (drag.kind === 'pan') { setSmooth(false); setView(v => ({ ...v, x: drag.ox + e.clientX - drag.sx, y: drag.oy + e.clientY - drag.sy })); return; }
    const dx = (e.clientX - drag.sx) / view.k, dy = (e.clientY - drag.sy) / view.k;
    setDrag({ ...drag, dx, dy, moved: drag.moved || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 4 });
  };
  const target = drag?.kind === 'card' && drag.moved ? nearestCluster(layout.clusters, (where.get(drag.id)?.x ?? 0) + drag.dx, (where.get(drag.id)?.y ?? 0) + drag.dy) : null;
  const up = (e: React.PointerEvent) => {
    const d = drag; setDrag(null);
    if (!d || d.kind === 'pan') return;
    if (d.kind === 'card') {
      if (!d.moved) { onOpen(d.id, e); return; }
      if (target && !board.groups.find(g => g.id === target.id)?.ids.includes(d.id)) commit(moveCard(board, d.id, target.id));
      return;
    }
    const c = layout.clusters.find(c => c.id === d.id)!;
    if (!d.moved) { zoomTo(c.x + c.w / 2, c.y + c.h / 2, Math.min(1.5, Math.max(0.9, (box.current!.clientWidth - 240) / c.w))); return; }
    commit({ ...board, touched: true, groups: board.groups.map(g => g.id === d.id ? { ...g, x: Math.round(c.x + d.dx), y: Math.round(c.y + d.dy) } : g) });
  };
  const addAt = (e: React.MouseEvent) => {
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).classList.contains('map-world')) return;
    const p = world(e), id = `g${Date.now().toString(36)}`;
    commit({ ...board, touched: true, groups: [...board.groups, { id, title: 'New group', ids: [], x: Math.round(p.x - 120), y: Math.round(p.y - 20) }] });
    setNaming(id);
  };
  const rename = (id: string, title: string) => { setNaming(null); const t = title.trim(); if (t) commit({ ...board, touched: true, groups: board.groups.map(g => g.id === id ? { ...g, title: t } : g) }); };

  const centre = (id: string) => { const c = layout.clusters.find(c => c.id === id); const off = drag?.kind === 'group' && drag.id === id ? drag : null; return c ? { x: c.x + c.w / 2 + (off?.dx ?? 0), y: c.y + c.h / 2 + (off?.dy ?? 0) } : null; };

  return (
    <div className={`map ${drag?.kind === 'pan' ? 'panning' : ''} ${view.k >= 1.05 ? 'close' : ''} ${view.k < 0.5 ? 'far' : ''} ${hover && near.length && !drag ? 'tracing' : ''}`} ref={box}
      onPointerDown={e => { if (e.button !== 0) return; if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('map-world')) { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setDrag({ kind: 'pan', sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y }); } }}
      onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)} onDoubleClick={addAt}>
      <div className="map-world" style={{ ['--t' as any]: Math.max(1, 0.7 / view.k), transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, transition: smooth ? 'transform .45s cubic-bezier(.2,.8,.2,1)' : undefined }}>
        <svg className="map-lines" width="1" height="1">
          {links.map(l => { const a = centre(l.a), b = centre(l.b); return a && b ? <g key={l.a + l.b}><title>{l.shared.join(', ')}</title><path className="thread" d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2 + (b.y - a.y) * 0.12} ${(a.y + b.y) / 2 - (b.x - a.x) * 0.12} ${b.x} ${b.y}`} strokeWidth={Math.min(3, 0.8 + l.strength / 5) / Math.max(view.k, 0.4)} /></g> : null; })}
          {hover && near.map(id => { const a = where.get(hover), b = where.get(id); return a && b ? <path key={id} className="near" d={`M${a.x} ${a.y}L${b.x} ${b.y}`} strokeWidth={1.5 / view.k} /> : null; })}
        </svg>
        {layout.clusters.map(c => {
          const off = drag?.kind === 'group' && drag.id === c.id ? drag : null;
          return (
            <section key={c.id} className={`cluster ${target?.id === c.id ? 'over' : ''} ${off?.moved ? 'lifting' : ''}`} style={{ left: c.x + (off?.dx ?? 0), top: c.y + (off?.dy ?? 0), width: c.w, height: c.h }}>
              <header onPointerDown={e => { if (e.button !== 0 || naming === c.id) return; e.stopPropagation(); box.current!.setPointerCapture(e.pointerId); setDrag({ kind: 'group', id: c.id, sx: e.clientX, sy: e.clientY, dx: 0, dy: 0, moved: false }); }}
                onDoubleClick={e => { e.stopPropagation(); setNaming(c.id); }} title="Click to zoom in · double-click to rename · drag to move">
                {naming === c.id
                  ? <input autoFocus defaultValue={c.title} onPointerDown={e => e.stopPropagation()} onBlur={e => rename(c.id, e.target.value)} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setNaming(null); }} />
                  : <h3>{c.title}</h3>}
                <span>{c.items.length}</span>
                {!c.items.length && naming !== c.id && <button className="icon" title="Remove this group" onPointerDown={e => e.stopPropagation()} onClick={() => commit({ ...board, touched: true, groups: board.groups.filter(g => g.id !== c.id) })}><Icon d={I.close} size={11} /></button>}
              </header>
              {c.note && <p className="c-note">{c.note}</p>}
              {!c.items.length && <p className="c-empty">Drop captures here</p>}
            </section>
          );
        })}
        {layout.clusters.flatMap(c => c.items.map(it => {
          const e = byID.get(it.id); if (!e) return null;
          const mine = drag?.kind === 'card' && drag.id === it.id ? drag : null, group = drag?.kind === 'group' && drag.id === c.id ? drag : null;
          const lit = hover === it.id || near.includes(it.id);
          return (
            <figure key={it.id} className={`pin ${mine?.moved ? 'lifting' : ''} ${lit ? 'lit' : ''}`} data-id={it.id} style={{ left: it.x + (mine?.dx ?? group?.dx ?? 0), top: it.y + (mine?.dy ?? group?.dy ?? 0), width: it.w, height: it.h }}
              onPointerEnter={() => setHover(it.id)} onPointerLeave={() => setHover(h => h === it.id ? null : h)}
              onPointerDown={ev => { if (ev.button !== 0) return; ev.stopPropagation(); box.current!.setPointerCapture(ev.pointerId); setDrag({ kind: 'card', id: it.id, sx: ev.clientX, sy: ev.clientY, dx: 0, dy: 0, moved: false }); }}>
              {e.imageFile ? <img src={media(e.imageFile)} loading="lazy" decoding="async" alt="" draggable={false} style={{ height: it.h - CELL.caption }} />
                : <div className="pin-words" style={{ height: it.h - CELL.caption }}>{(e.body || e.prompt || e.label || displayTitle(e)).slice(0, 220)}</div>}
              <figcaption><span>{displayTitle(e)}</span>{e.rationale.trim() && <em>{e.rationale.trim()}</em>}</figcaption>
            </figure>
          );
        }))}
      </div>
      <div className="map-tools" onPointerDown={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}>
        <button onClick={() => zoomBy(1 / 1.35)} aria-label="Zoom out" title="Zoom out">−</button>
        <button className="pct" onClick={() => zoomBy(1 / view.k)} title="Actual size">{Math.round(view.k * 100)}%</button>
        <button onClick={() => zoomBy(1.35)} aria-label="Zoom in" title="Zoom in">+</button>
        <i />
        <button className="fit" onClick={() => fit()} title="See everything">Fit</button>
        <button className="fit" title="Or double-click empty space" onClick={() => { const el = box.current!, id = `g${Date.now().toString(36)}`; commit({ ...board, touched: true, groups: [...board.groups, { id, title: 'New group', ids: [], x: Math.round((el.clientWidth / 2 - view.x) / view.k - 120), y: Math.round((el.clientHeight / 2 - view.y) / view.k - 60) }] }); setNaming(id); }}><Icon d={I.plus} size={13} />Group</button>
      </div>
    </div>
  );
}
