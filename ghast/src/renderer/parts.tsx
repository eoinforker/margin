import { useEffect, useMemo, useRef, useState } from 'react';
import { sourceOf } from '../core/story';
import { keptLine } from '../core/directions';
import { Room, addRoom, roomsWith, toggleInRoom } from '../core/rooms';
import { Thread, moveCard, related } from '../core/sense';
import { coverOf, parseHex, vividness } from '../core/cover';
import { coverStyle, usePalette } from './cover';
import { Entry, KIND_LABEL, ThemeBoard, displayTitle, isAutomatic, isVideoFile } from '../core/types';
import { ago, call, fmtDay, fmtTime, media, onWeb } from './api';
import { OnComputer } from './web';
import { layered, useLayer } from './dialog';
import { marks, selection, useMarks } from './selection';
import { Zoomable } from './zoomable';
import { Studio } from './views/studio';
import { CropStage } from './views/crop';
import { FilmExport, FilmStage } from './views/film';
import { VoiceNote } from './voice';
import { trimOf, trimToKeep } from '../core/film';
import type { CropRect } from '../core/crop';
import type { Trim } from '../core/film';
import type { FrameStyle } from '../core/frame';
import type { ProjectMeta } from '../core/types';

export const Icon = ({ d, size = 16 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
export const I = {
  search: 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10Zm3.6-1.4L14 14',
  back: 'M13 8H3m4-4L3 8l4 4', more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
  inbox: 'M2 9l2-5.5h8L14 9v3.5H2V9Zm0 0h3.5a2.5 2.5 0 0 0 5 0H14',
  note: 'M3 4h10M3 8h10M3 12h6',
  link: 'M6.6 9.4a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2l-.8.8M9.4 6.6a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l.8-.8',
  clip: 'M13 7.5 8 12.5A3 3 0 0 1 3.5 8l5-5a2 2 0 0 1 3 3l-5 5A1 1 0 0 1 5 9.5L9.5 5',
  shuffle: 'M2 4h2.5c3 0 4 8 7 8H14m-2-2 2 2-2 2M2 12h2.5c1 0 1.8-.9 2.5-2M14 4h-2.5c-1 0-1.800.9-2.500 2M12 2l2 2-2 2',
  rec: 'M8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z', git: 'M5 5.500v5M5 5.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3Zm0 5a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3Zm6-3a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3Zm0 0c0 2-6 1-6 3', arrow: 'M3 8h10m-4-4 4 4-4 4',
  close: 'M3.5 3.5l9 9m0-9l-9 9',
  left: 'M10 3 5 8l5 5', right: 'M6 3l5 5-5 5',
  star: 'M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6Z',
  out: 'M6.5 3.5h-3v9h9v-3M9 2.5h4.5V7M13 3 7.5 8.5',
  copy: 'M5.5 5.5v-3h8v8h-3m-8-5h8v8h-8Z',
  trash: 'M3 4.5h10M6.5 4V2.5h3V4m-5 .5.5 9h6l.5-9',
  plus: 'M8 3v10M3 8h10',
  gear: 'M8 10.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4ZM8 1.5v2m0 9v2m6.5-6.5h-2m-9 0h-2m11.1-4.6-1.4 1.4m-6.4 6.4-1.4 1.4m9.2 0-1.4-1.4M4.8 4.8 3.4 3.4',
  play: 'M5 3.5v9l7.5-4.5Z',
  folder: 'M2 4.5h4l1.5 1.5H14v6.5H2Z',
  camera: 'M2 5h2.5l1-1.5h5l1 1.5H14v7.5H2ZM8 11a2.3 2.3 0 1 0 0-4.6A2.3 2.3 0 0 0 8 11Z',
  agent: 'M3 3.5h10v7H8.5L5.5 13v-2.5H3Z',
  frame: 'M4.5 1.5v13m7-13v13M1.5 4.5h13m-13 7h13',
  crop: 'M4 1.5V12h10.5M1.5 4H12v10.5',
};

/** Ghast's mark: a gleam across the corner, and the note beside it. */
export { Confetti, Ghost, Mark } from './ghost';
export type { Mood } from './ghost';
import { Ghost, Mood } from './ghost';

/** Makes something that is clicked reachable by Tab and pressable with Enter or Space, and says what it is. */
export const press = (run: (e: React.SyntheticEvent) => void, label?: string) => ({
  role: 'button' as const, tabIndex: 0, 'aria-label': label, onClick: run,
  onKeyDown: (e: React.KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && !e.defaultPrevented) { e.preventDefault(); run(e); } },
});
/** What a block owes the keyboard: Tab reaches it, the green ring says where it is, Enter opens it. */
const reach = (entry: Entry, title: string, onClick?: (e: React.MouseEvent) => void) => onClick ? {
  role: 'button' as const, tabIndex: 0, 'aria-label': entry.rationale.trim() ? `${title}. ${entry.rationale.trim()}` : title,
  onFocus: (e: React.FocusEvent<HTMLElement>) => { if (e.target === e.currentTarget && e.currentTarget.matches(':focus-visible')) selection.setCursor(entry.id); },
  onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' && e.target === e.currentTarget && !e.defaultPrevented) { e.preventDefault(); onClick(e as unknown as React.MouseEvent); } },
} : {};

/** A capture as it sits on the table: the picture, or its words when it has none. */
export function Thumb({ entry, height, onClick, selected, caption, why, draggable, onDragStart }: {
  entry: Entry; height: number; onClick?: (e: React.MouseEvent) => void; selected?: boolean;
  caption?: boolean; why?: boolean; draggable?: boolean; onDragStart?: (e: React.DragEvent) => void;
}) {
  const title = displayTitle(entry), mark = useMarks(entry.id);
  const video = !entry.imageFile && isVideoFile(entry.mediaFile);
  const ratio = entry.width && entry.height ? entry.width / entry.height : undefined;
  let body: React.ReactNode;
  if (entry.imageFile) {
    body = <img src={media(entry.imageFile)} loading="lazy" decoding="async" alt={title} draggable={false}
      style={{ height, width: ratio ? Math.round(height * Math.min(Math.max(ratio, 0.45), 2.6)) : undefined, objectFit: ratio ? 'cover' : undefined }} />;
  } else if (video) {
    body = <video src={media(entry.mediaFile) + '#t=0.1'} preload="metadata" muted style={{ height }} />;
  } else {
    const text = entry.kind === 'iteration' ? (entry.prompt || entry.title) : entry.kind === 'link' ? (entry.label || entry.link) : (entry.body || entry.title);
    body = (
      <div className={`words k-${entry.kind}`} style={{ height, width: Math.round(height * 1.35) }}>
        <span className="k">{entry.kind === 'iteration' ? (entry.diffStat ?? 'Iteration') : KIND_LABEL[entry.kind]}</span>
        <p>{entry.kind === 'text' ? `“${text.slice(0, 220)}”` : text.slice(0, 220)}</p>
      </div>
    );
  }
  return (
    <figure className={`thumb ${selected ? 'sel' : ''} ${marks(mark)} ${isAutomatic(entry) ? 'auto' : ''}`} onClick={onClick} {...reach(entry, title, onClick)} draggable={draggable} onDragStart={onDragStart} data-id={entry.id} title={caption ? undefined : title}>
      <div className="pic">
        {body}
        {(entry.kind === 'recording' || isVideoFile(entry.mediaFile)) && <span className="badge"><Icon d={I.play} size={10} />{entry.duration ? `${Math.round(entry.duration)}s` : ''}</span>}
        {(entry.frames?.length ?? 0) > 1 && <span className="badge">{entry.frames!.length} frames</span>}
        {entry.pivot && <span className="pivot" title="Turning point">◆</span>}
        {entry.favorite && <span className="fav">★</span>}
      </div>
      {caption && (
        <figcaption>
          <span className="t">{title}</span>
          {why && entry.rationale.trim() && <span className="why">{entry.rationale.trim()}</span>}
        </figcaption>
      )}
    </figure>
  );
}

/** A block in a grid: every capture gets the same square of space, like a channel on Are.na. */
export function Block({ entry, onClick, selected, why, count, small }: {
  entry: Entry; onClick?: (e: React.MouseEvent) => void; selected?: boolean; why?: boolean; count?: number; small?: boolean;
}) {
  const title = displayTitle(entry), mark = useMarks(entry.id);
  const video = !entry.imageFile && isVideoFile(entry.mediaFile);
  const text = entry.kind === 'iteration' ? (entry.prompt || entry.title) : entry.kind === 'link' ? (entry.label || entry.link) : (entry.body || entry.title);
  return (
    <figure className={`block ${selected ? 'sel' : ''} ${marks(mark)} ${isAutomatic(entry) ? 'auto' : ''} ${small ? 'small' : ''} ${entry.imageFile || video ? 'print' : 'card'}`} onClick={onClick} {...reach(entry, title, onClick)} {...(small ? {} : lean)} data-id={entry.id}>
      <div className="b-pic">
        {entry.imageFile ? <img src={media(entry.imageFile)} loading="lazy" decoding="async" alt={title} draggable={false} />
          : video ? <video src={media(entry.mediaFile) + '#t=0.1'} preload="metadata" muted />
          : entry.kind === 'link' ? <LinkCard entry={entry} />
          : <div className={`b-words k-${entry.kind}`}><span className="k">{entry.kind === 'iteration' ? (entry.diffStat ?? 'Iteration') : KIND_LABEL[entry.kind]}</span><p>{entry.kind === 'text' ? `“${(text ?? '').slice(0, 260)}”` : (text ?? '').slice(0, 260)}</p></div>}
        {/* What marks a block sits in one row at the foot of its picture, which is where the picture always is. */}
        {((count ?? 0) > 1 || entry.pivot || entry.kind === 'recording' || isVideoFile(entry.mediaFile)) && <span className="b-marks">
          {entry.pivot && <span className="b-pivot" title="Turning point">◆</span>}
          {(count ?? 0) > 1 && <span className="b-count" title={`${count} versions`}>{count}</span>}
          {(entry.kind === 'recording' || isVideoFile(entry.mediaFile)) && <span className="b-tag"><Icon d={I.play} size={9} />{entry.duration ? `${Math.round(entry.duration)}s` : 'Film'}</span>}
        </span>}
      </div>
      {!small && <figcaption><span className="t">{entry.favorite ? '★ ' : ''}{title}</span>{why && entry.rationale.trim() && <span className="why">{entry.rationale.trim()}</span>}</figcaption>}
    </figure>
  );
}

/** A print leans toward the pointer a degree or two, as one does when it is picked up. Still when motion is not wanted (in CSS). */
const lean = {
  onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--lx', ((e.clientX - r.left) / r.width - .5).toFixed(3)); e.currentTarget.style.setProperty('--ly', ((e.clientY - r.top) / r.height - .5).toFixed(3));
  },
  onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.removeProperty('--lx'); e.currentTarget.style.removeProperty('--ly'); },
};

/** The site a link goes to, without its scheme or www. */
export const domainOf = (url?: string) => { try { return new URL(url ?? '').hostname.replace(/^www\./, ''); } catch { return (url ?? '').replace(/^\w+:\/\//, '').split('/')[0]; } };

/**
 * A link, as a card worth sharing: a cover meshed from the Sky theme (the same for the same site, so a site
 * keeps its look), the site's mark in a white tile, its title in the serif, and the address in a pill.
 */
export function LinkCard({ entry }: { entry: Entry }) {
  const domain = domainOf(entry.link) || 'link';
  const title = (entry.label && entry.label !== entry.link ? entry.label : '') || entry.title || domain;
  const cover = useMemo(() => coverOf({ seed: domain, theme: 'sky', words: .7 }), [domain]);
  return (
    <div className="b-words k-link b-linkcard" style={coverStyle(cover)}>
      <span className="lc-mark" aria-hidden>{domain.replace(/^[^a-z0-9]+/i, '').charAt(0).toUpperCase() || '↗'}</span>
      <p className="lc-title">{title.slice(0, 120)}</p>
      <span className="lc-domain">{domain}</span>
    </div>
  );
}

/** One capture, big, with its why and the way back to the real thing. */
export function Focus({ entry, list, thread, all, board, projects, rooms, saveRooms, onRoom, onClose, onGo, onEvolution, onProject, onThemes, onDelete, onMove, toast, did, meta, frame: lastFrame, frameFirst }: {
  entry: Entry; list: Entry[]; thread: Thread | null; all: Entry[]; board: ThemeBoard; projects: string[];
  rooms: Room[]; saveRooms: (r: Room[]) => void; onRoom: (id: string) => void;
  onClose: () => void; onGo: (id: string) => void; onEvolution: (threadID: string) => void;
  onProject: (name: string) => void; onThemes: () => void; toast: (t: string) => void;
  /** Deleting and moving go through the app, so they can be undone. */
  onDelete: (id: string) => void; onMove: (id: string, project: string) => void;
  /** For the export studio: the block's project, how the last picture was framed, and a block to open straight into it. */
  meta?: ProjectMeta; frame?: FrameStyle; frameFirst?: string | null;
  /** Something done that can be taken back (Ctrl/⌘Z) and done again. */
  did?: (label: string, undo: () => Promise<string | void> | string | void, redo?: () => Promise<string | void> | string | void) => void;
}) {
  const [framing, setFraming] = useState(false);
  const [cropping, setCropping] = useState(false);
  // A recording's cut, as it is being dragged; kept on the block when it is let go.
  const [duration, setDuration] = useState(entry.duration ?? 0);
  const [trim, setTrim] = useState<Trim>(() => trimOf(entry.trim, entry.duration ?? 0));
  const [title, setTitle] = useState(entry.title);
  const [why, setWhy] = useState(entry.rationale);
  const [alt, setAlt] = useState(entry.alternatives);
  const [frame, setFrame] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [more, setMore] = useState(false);
  useEffect(() => { if (!more) return; const p = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest?.('.f-actions')) setMore(false); }; window.addEventListener('pointerdown', p, true); return () => window.removeEventListener('pointerdown', p, true); }, [more]);
  const [below, setBelow] = useState<'related' | 'connections'>('related');
  const page = useRef<HTMLDivElement>(null), canFrame = useRef(false), canCrop = useRef(false);
  useEffect(() => { setTitle(entry.title); setWhy(entry.rationale); setAlt(entry.alternatives); setFrame(0); setConnecting(false); setMore(false); setFraming(frameFirst === entry.id); setCropping(false); setDuration(entry.duration ?? 0); page.current?.scrollTo(0, 0); }, [entry.id]);
  // The cut as it was last sent. What comes back from the archive is taken only once it has caught up with that, so
  // keys pressed quickly are never undone by a slower reply; a change from elsewhere (an undo) is taken at once.
  const sent = useRef<Trim | null>(null);
  useEffect(() => { sent.current = null; }, [entry.id]);
  useEffect(() => {
    const now = trimOf(entry.trim, duration), was = sent.current;
    if (was && Math.abs(was.from - now.from) < 0.005 && Math.abs(was.to - now.to) < 0.005) { sent.current = null; return; }
    if (!was) setTrim(now);
  }, [entry.id, entry.trim?.from, entry.trim?.to, duration]);
  useEffect(() => { if (frameFirst === entry.id) setFraming(true); }, [frameFirst]);
  const i = list.findIndex(e => e.id === entry.id);
  const prev = i > 0 ? list[i - 1] : null, next = i >= 0 && i < list.length - 1 ? list[i + 1] : null;
  const save = (patch: Partial<Entry>) => call('update', entry.id, patch);
  const src = sourceOf(entry);
  // A why kept with it makes it a commit: said under the why, with when and on which direction.
  const kept = keptLine(entry, all, meta);
  const near = useMemo(() => related(all, entry.id, 12), [all, entry.id]);
  const group = board.groups.find(g => g.ids.includes(entry.id));
  const mine = roomsWith(rooms, entry.id);
  const inProject = useMemo(() => all.reduce((n, e) => n + (e.project === entry.project ? 1 : 0), 0), [all, entry.project]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (framing || cropping || layered()) return; // the studio, the crop, or something opened over the page, has the keyboard
      const typing = /INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName);
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'e' && canFrame.current) { e.preventDefault(); setFraming(true); return; }
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'c' && canCrop.current) { e.preventDefault(); setCropping(true); return; }
      // The film's handles walk with the arrows; the page doesn't turn under them.
      if ((e.target as HTMLElement).closest?.('.film-strip')) return;
      if (e.key === 'Escape') { if (typing) (e.target as HTMLElement).blur(); else if (more) setMore(false); else if (connecting) setConnecting(false); else onClose(); }
      if (typing) return;
      if (e.key === 'ArrowLeft' && prev) onGo(prev.id);
      if (e.key === 'ArrowRight' && next) onGo(next.id);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [prev?.id, next?.id, connecting, framing, cropping, more]);

  const frames = entry.frames?.length ? entry.frames : null;
  const image = frames ? frames[frame]?.imageFile : entry.imageFile;
  const film = isVideoFile(entry.mediaFile) ? entry.mediaFile : null;
  const live = entry.kind === 'link' && entry.mediaFile && /\.html?$/i.test(entry.mediaFile) ? entry.mediaFile : null;
  const connect = (groupID: string) => { call('saveThemes', entry.project, moveCard(board, entry.id, groupID)); setConnecting(false); toast('Connected'); };
  // A still picture can be framed for sharing, and so can a recording's poster. A live page is left as it is.
  const framable = image && !live ? image : null;
  canFrame.current = !!framable;
  // A still picture can be cropped; the original is kept beside the cut.
  const croppable = !!entry.imageFile && !film && !live && !frames && !onWeb;
  canCrop.current = croppable && !cropping;
  const keepCrop = async (r: CropRect) => {
    setCropping(false);
    const had = await call<{ before: CropRect | null } | null>('cropPicture', entry.id, r);
    if (!had) { toast('That picture couldn’t be cropped.'); return; }
    const back = () => had.before ? call('cropPicture', entry.id, had.before) : call('uncropPicture', entry.id);
    if (did) did('Cropped', async () => { await back(); return had.before ? 'Back to the crop before' : 'The whole picture again'; }, () => call('cropPicture', entry.id, r));
    else toast('Cropped');
  };
  const uncrop = async () => {
    const had = await call<{ before: CropRect | null } | null>('uncropPicture', entry.id);
    if (!had?.before) return;
    const r = had.before;
    if (did) did('The whole picture again', async () => { await call('cropPicture', entry.id, r); return 'Cropped again'; }, () => call('uncropPicture', entry.id));
  };
  // In a browser there is no main process to check the cut; the block takes it as the window worked it out.
  const keepTrim = (t: Trim) => { setTrim(t); sent.current = trimOf(t, duration); if (onWeb) call('update', entry.id, { trim: trimToKeep(t, duration) }); else call('trimFilm', entry.id, t, duration); };
  const wholeFilm = () => { const was = trim, all = { from: 0, to: duration }; setTrim(all); keepTrim(all); did?.('The whole film again', () => { keepTrim(was); return 'Cut again'; }, () => { keepTrim(all); }); };
  const dropVoice = () => { const v = entry.voice; call('dropVoice', entry.id); if (v) did?.('Voice note taken off', () => { call('restoreVoice', entry.id, v); return 'The voice note is back'; }); };

  // The picture is lit by its own colours: a soft halo of what is most vivid in it, behind it on the stage.
  const own = usePalette(image ? [image] : []);
  const halo = (own ?? []).filter(h => vividness(parseHex(h)) > .16);
  const haloStyle = halo.length ? { ['--halo-a' as any]: halo[0], ['--halo-b' as any]: halo[1] ?? halo[0] } : undefined;

  if (framing && framable) return (
    <div className="focus framing" ref={page}>
      <div className="focus-top">
        <button className="round" onClick={() => setFraming(false)} aria-label="Back to the block"><Icon d={I.back} /></button>
        <span className="where"><button onClick={() => { onProject(entry.project); }}>{entry.project}</button> / <button onClick={() => setFraming(false)}>{displayTitle(entry)}</button> / Frame</span>
      </div>
      <Studio key={framable} entry={entry} file={framable} project={meta} saved={lastFrame} toast={toast} onClose={() => setFraming(false)} onOpen={onGo} />
    </div>
  );

  return (
    <div className="focus" ref={page}>
      <div className="focus-top">
        <button className="round" onClick={onClose} aria-label="Back"><Icon d={I.back} /></button>
        <span className="where"><button onClick={() => { onProject(entry.project); }}>{entry.project}</button> / {displayTitle(entry)}</span>
        <div className="focus-nav">
          {i >= 0 && <span className="pos">{i + 1} of {list.length}</span>}
          <button disabled={!prev} onClick={() => prev && onGo(prev.id)} aria-label="Earlier"><Icon d={I.left} /></button>
          <button disabled={!next} onClick={() => next && onGo(next.id)} aria-label="Later"><Icon d={I.right} /></button>
        </div>
      </div>
      <div className="focus-sheet">
        <div className={`focus-stage ${haloStyle ? 'lit' : ''}`} style={haloStyle}>
          {film ? <FilmStage entry={entry} file={film} trim={trim} setTrim={setTrim} duration={duration} setDuration={setDuration} onKeep={keepTrim} />
            : cropping && croppable ? <CropStage key={entry.id} entry={entry} onKeep={keepCrop} onCancel={() => setCropping(false)} />
            : live && onWeb ? (image ? <Zoomable key={image} file={image} title={displayTitle(entry)} toast={toast} /> : <div className="focus-words"><OnComputer>This is a page that was kept whole. It opens in Ghast on a computer.</OnComputer></div>)
            : live ? <iframe key={live} src={media(live)} sandbox="allow-scripts" title={displayTitle(entry)} />
            : image ? <Zoomable key={image} file={image} title={displayTitle(entry)} toast={toast} />
            : <div className={`focus-words fw-${entry.kind}`}>
                {entry.kind !== 'text' && entry.kind !== 'iteration' && <span className="fw-k">{KIND_LABEL[entry.kind]}</span>}
                {entry.kind === 'iteration' && entry.prompt ? <p className="quote">“{entry.prompt}”</p> : null}
                {entry.body.trim() ? <p className={entry.kind === 'text' ? 'quote' : ''}>{entry.kind === 'text' ? `“${entry.body.trim()}”` : entry.body.trim()}</p> : null}
                {!entry.body.trim() && !entry.prompt && <p className="quiet">{displayTitle(entry)}</p>}
              </div>}
          {frames && <div className="frames">{frames.map((f, n) => <button key={n} className={n === frame ? 'on' : ''} onClick={() => setFrame(n)}><img src={media(f.imageFile)} alt={f.name ?? ''} /></button>)}</div>}
        </div>
        <aside className="focus-side">
          <input className="f-title" value={title} placeholder={displayTitle(entry)} onChange={e => setTitle(e.target.value)} onBlur={() => title !== entry.title && save({ title })} />
          <textarea className="f-why" value={why} placeholder="Why? In your words. Only you can write this." rows={2}
            onChange={e => setWhy(e.target.value)} onBlur={() => why !== entry.rationale && call('keepWhy', entry.id, why)} />
          {kept && <p className="f-kept"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" /></svg>{kept}{entry.keptAt ? <time dateTime={entry.keptAt}> · {fmtDay(entry.keptAt)}, {fmtTime(entry.keptAt)}</time> : null}</p>}
          {entry.voice && <VoiceNote key={entry.voice.file} voice={entry.voice} onRemove={onWeb ? undefined : dropVoice} />}
          {(entry.kind === 'decision' || entry.pivot || alt) && <>
            <label className="f-label">Also considered</label>
            <textarea className="f-alt" value={alt} placeholder="What else was on the table?" rows={2}
              onChange={e => setAlt(e.target.value)} onBlur={() => alt !== entry.alternatives && save({ alternatives: alt })} />
          </>}

          <dl className="meta">
            <dt>Added</dt><dd title={new Date(entry.createdAt).toLocaleString()}>{fmtDay(entry.createdAt)}, {fmtTime(entry.createdAt)} · {ago(entry.createdAt)}</dd>
            <dt>Kind</dt><dd>{KIND_LABEL[entry.kind]}{entry.origin && entry.origin !== 'gesture' && entry.origin !== 'manual' ? ` · ${ORIGIN[entry.origin] ?? entry.origin}` : ''}</dd>
            {entry.sourceApp && <><dt>From</dt><dd>{entry.sourceApp}</dd></>}
            {entry.windowTitle && <><dt>Window</dt><dd>{entry.windowTitle}</dd></>}
            {entry.width && entry.height ? <><dt>Dimensions</dt><dd>{entry.width} × {entry.height}</dd></> : null}
            {entry.crop && <><dt>Cropped</dt><dd>The original is kept</dd></>}
            {entry.diffStat && <><dt>Change</dt><dd>{entry.diffStat}</dd></>}
            {entry.ai?.seen && <><dt>Ghast saw</dt><dd className="saw">{entry.ai.seen}</dd></>}
          </dl>

          <div className="f-connect">
            <button className="btn" onClick={() => setConnecting(!connecting)}>Connect <Icon d={I.arrow} size={13} /></button>
            {src && (src.href || !onWeb) && <button className="btn" onClick={() => src.href ? call('openExternal', src.href) : src.path && call('revealPath', src.path)} title={src.label}><Icon d={I.out} size={13} />{src.href ? 'Open the real thing' : 'Show the original'}</button>}
            {connecting && (
              <div className="pop connect">
                <label className="f-label">Rooms</label>
                {rooms.map(r => <button key={r.id} className={`pop-row check ${r.ids.includes(entry.id) ? 'on' : ''}`} onClick={() => saveRooms(toggleInRoom(rooms, r.id, entry.id))}><span>{r.title}</span><em>{r.ids.length}</em></button>)}
                <input className="side-new" placeholder="New room…" onKeyDown={e => { if (e.key === 'Enter') { const v = (e.target as HTMLInputElement).value.trim(); if (v) { const made = addRoom(rooms, v); saveRooms(toggleInRoom(made.rooms, made.room.id, entry.id)); (e.target as HTMLInputElement).value = ''; } } }} />
                <label className="f-label">Themes in {entry.project}</label>
                {board.groups.map(g => <button key={g.id} className={`pop-row ${g.id === group?.id ? 'on' : ''}`} onClick={() => connect(g.id)}><span>{g.title}</span><em>{g.ids.length}</em></button>)}
                {projects.filter(p => p !== entry.project).length > 0 && <label className="f-label">Move to</label>}
                {projects.filter(p => p !== entry.project).map(p => <button key={p} className="pop-row" onClick={() => { setConnecting(false); onMove(entry.id, p); }}><span>{p}</span></button>)}
                <div className="pop-toggles">
                  <button className={entry.pivot ? 'on mark' : ''} onClick={() => save({ pivot: !entry.pivot })}>◆ Turning point</button>
                  <button className={entry.favorite ? 'on' : ''} onClick={() => save({ favorite: !entry.favorite })}>★ Favourite</button>
                </div>
              </div>
            )}
          </div>

          <div className="f-tabs">
            <button className={below === 'related' ? 'on' : ''} onClick={() => setBelow('related')}>Connections <em>{1 + mine.length + (group ? 1 : 0) + (thread ? 1 : 0)}</em></button>
          </div>
          <div className="f-conns">
            <button onClick={() => { onProject(entry.project); }}><span>{entry.project}</span><em>{inProject}</em><i>Project</i></button>
            {mine.map(r => <button key={r.id} onClick={() => onRoom(r.id)}><span>{r.title}</span><em>{r.ids.length}</em><i>Room</i></button>)}
            {group && <button onClick={onThemes}><span>{group.title}</span><em>{group.ids.length}</em><i>Theme</i></button>}
            {thread && <button onClick={() => onEvolution(thread.id)}><span>{thread.title}</span><em>{thread.entries.length}</em><i>Evolution</i></button>}
          </div>
          {thread && (
            <div className="f-thread">
              <div className="strip">
                {thread.entries.map(e => <button key={e.id} className={e.id === entry.id ? 'on' : ''} onClick={() => onGo(e.id)} title={`${fmtDay(e.createdAt)} · ${displayTitle(e)}`}>
                  {e.imageFile ? <img src={media(e.imageFile)} loading="lazy" alt="" /> : <span>{fmtDay(e.createdAt)}</span>}
                </button>)}
              </div>
            </div>
          )}

          {film && <FilmExport key={film} entry={entry} file={film} trim={trim} duration={duration} toast={toast} onWhole={wholeFilm} onFrame={framable ? () => setFraming(true) : undefined} />}

          {/* One thing to do with it, lit; everything else in one menu, the app's own glass. */}
          <div className="f-actions">
            {framable && !film ? <button className="f-frame primary" onClick={() => setFraming(true)} title="Frame this picture for sharing (E)"><Icon d={I.frame} />Frame for sharing</button>
              : <button className="primary" onClick={async () => { await call('copyContext', entry.project, [entry.id]); toast('Copied for your agent'); }}><Icon d={I.agent} />Copy for agent</button>}
            <button className={`f-more ${more ? 'on' : ''}`} onClick={() => setMore(!more)} aria-haspopup="menu" aria-expanded={more} aria-label="More" title="More"><Icon d={I.more} /></button>
            {more && <>
              <div className="pop f-menu" role="menu" aria-label="More" onClick={e => { if ((e.target as HTMLElement).closest('button')) setMore(false); }}>
                {framable && !film && <button className="pop-row" role="menuitem" onClick={async () => { await call('copyContext', entry.project, [entry.id]); toast('Copied for your agent'); }}><Icon d={I.agent} size={14} /><span>Copy for agent</span></button>}
                {croppable && <button className="pop-row f-crop" role="menuitem" onClick={() => setCropping(true)} title="Crop this picture (C). The original is kept."><Icon d={I.crop} size={14} /><span>{entry.crop ? 'Change the crop' : 'Crop'}</span><kbd>C</kbd></button>}
                {croppable && entry.crop && <button className="pop-row f-uncrop" role="menuitem" onClick={uncrop} title="Show the whole picture again"><Icon d={I.crop} size={14} /><span>Take the crop off</span></button>}
                {image && <button className="pop-row" role="menuitem" onClick={() => { call('copyImage', image); toast('Picture copied'); }}><Icon d={I.copy} size={14} /><span>Copy picture</span></button>}
                {image && <button className="pop-row" role="menuitem" onClick={async () => { if (await call('saveImage', image, displayTitle(entry))) toast('Picture saved'); }}><Icon d={I.out} size={14} /><span>Save picture</span></button>}
                {!onWeb && (entry.imageFile || entry.mediaFile) && <button className="pop-row" role="menuitem" onClick={() => call('reveal', entry.mediaFile ?? entry.imageFile)}><Icon d={I.folder} size={14} /><span>Show file</span></button>}
                <hr />
                <button className="pop-row danger" role="menuitem" onClick={() => onDelete(entry.id)}><Icon d={I.trash} size={14} /><span>Delete</span></button>
              </div>
            </>}
          </div>
        </aside>
      </div>
      <section className="related">
        <div className="seg"><button className="on">Related</button></div>
        {near.length ? <div className="blocks">{near.map(e => <Block key={e.id} entry={e} why onClick={() => onGo(e.id)} />)}</div>
          : <p className="quiet">Nothing sits near this one yet. Related captures share a theme, a name or your own words.</p>}
      </section>
    </div>
  );
}

const ORIGIN: Record<string, string> = {
  auto: 'taken automatically', screenshots: 'from your screenshots', folder: 'from a followed folder',
  git: 'from git history', 'figma-history': 'from Figma’s version history', agent: 'filed by your agent', import: 'brought in',
};

export interface ToastAction { label: string; run: () => void }
/** A line said at the bottom of the window. With something to take back it stays longer and carries the button. */
export function useToast(): [string | null, (t: string, action?: ToastAction) => void, ToastAction | null] {
  const [said, setSaid] = useState<{ text: string; action: ToastAction | null } | null>(null);
  const timer = useRef<number>(0);
  return [said?.text ?? null, (t, action) => { setSaid({ text: t, action: action ?? null }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSaid(null), action ? 7000 : Math.max(2600, t.length * 70)); }, said?.action ?? null];
}

/**
 * An empty page. Each kind is its own scene: by default the ghost in a soft light of the page's own theme (no tile,
 * no panes), the title in the serif; `art` puts something else there; `plain` is a single line with no scene at all.
 */
export function Empty({ title, children, mood = 'sleepy', seed, theme, art, plain }: { title: string; children?: React.ReactNode; mood?: Mood; seed?: string; theme?: string; art?: React.ReactNode; plain?: boolean }) {
  if (plain) return <div className="empty plain"><h2>{title}</h2><div>{children}</div></div>;
  return <div className="empty">{art ?? <Glow seed={seed ?? title} theme={theme} mood={mood} />}<h2>{title}</h2><div>{children}</div></div>;
}

/** Three public rooms that are not there yet: blank covers in three themes, fading out. */
export function BlankCovers({ themes = ['dusk', 'tide', 'citrus'] }: { themes?: string[] }) {
  return <div className="blank-covers" aria-hidden>{themes.map((t, i) => <span key={t} className={`bc bc${i}`} style={coverStyle(coverOf({ seed: t, theme: t }))}><i /><i /></span>)}</div>;
}

/** The ghost in a pool of light the colour of a theme. */
export function Glow({ seed, theme, mood = 'sleepy' }: { seed: string; theme?: string; mood?: Mood }) {
  const c = useMemo(() => coverOf({ seed, theme, words: 0 }), [seed, theme]);
  return <div className="glow" aria-hidden><span className="gl-light" style={coverStyle(c)} /><Ghost size={64} mood={mood} float /></div>;
}

/**
 * The scene for a project with nothing in it: a print's frame waiting on the project's own cover, a dashed mat
 * where the first block goes, and the ghost looking in from its corner.
 */
export function Scene({ seed, mood = 'sleepy', theme, size = 46, caption }: { seed: string; mood?: Mood; theme?: string; size?: number; caption?: string }) {
  const c = useMemo(() => coverOf({ seed, theme, words: 1 }), [seed, theme]);
  return (
    <div className="scene" aria-hidden>
      <span className="sc-mesh" style={coverStyle(c)} />
      <span className="sc-print"><span className="sc-mat">{caption && <span>{caption}</span>}</span></span>
      <span className="sc-ghost"><Ghost size={size} mood={mood} float /></span>
    </div>
  );
}

/** One of a few, side by side. Arrow keys move between them, as radio buttons do. */
export function Seg<T extends string>({ value, options, set, label, wide }: { value: T; options: readonly (readonly [T, string])[]; set: (v: T) => void; label: string; wide?: boolean }) {
  const move = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    const to = (i + d + options.length) % options.length;
    set(options[to][0]); (e.currentTarget.parentElement?.children[to] as HTMLElement | undefined)?.focus();
  };
  return <div className={`seg ${wide ? 'wide' : ''}`} role="radiogroup" aria-label={label}>{options.map(([id, name], i) => <button key={id} role="radio" aria-checked={value === id} tabIndex={value === id ? 0 : -1} className={value === id ? 'on' : ''} onClick={() => set(id)} onKeyDown={e => move(e, i)}>{name}</button>)}</div>;
}

/** A popover from the chrome: the keyboard goes in with it, arrows walk its rows, and Escape hands focus back. */
export function Pop({ className, label, onClose, children }: { className: string; label: string; onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayer(box, onClose, { rows: '.pop-row' });
  return <div ref={box} tabIndex={-1} role="dialog" aria-label={label} className={`pop ${className}`}>{children}</div>;
}

export interface MenuItem {
  label: string; icon?: string; danger?: boolean; on?: boolean; hint?: string; run?: () => void;
  /** Opens a second list in the menu's place (the projects to move to, the rooms to connect to). */
  more?: () => (MenuItem | null)[];
  /** Said quietly at the right: a count. */
  note?: string;
}
/** A small menu at the pointer, for the things you'd do to one capture. A row that leads on swaps the list for its own, with a way back. */
export function ContextMenu({ at, items, onClose }: { at: { x: number; y: number }; items: (MenuItem | null)[]; onClose: () => void }) {
  useEffect(() => {
    const close = () => onClose();
    window.addEventListener('blur', close); window.addEventListener('resize', close);
    return () => { window.removeEventListener('blur', close); window.removeEventListener('resize', close); };
  }, []);
  const box = useRef<HTMLDivElement>(null);
  const [sub, setSub] = useState<{ title: string; items: (MenuItem | null)[] } | null>(null);
  // Escape (or Left) steps back out of the second list before it closes the menu.
  const subNow = useRef(sub); subNow.current = sub;
  useLayer(box, () => { if (subNow.current) setSub(null); else onClose(); }, { rows: '.pop-row' });
  useEffect(() => { box.current?.querySelector<HTMLElement>(sub ? '.pop-row:not(.back)' : '.pop-row')?.focus(); }, [sub]);
  const shown = sub?.items ?? items;
  // Never off the edge of the window, whatever the menu's length.
  const height = Math.min(window.innerHeight - 28, shown.reduce((h, it) => h + (it ? 33 : 11), sub ? 46 : 12));
  const x = Math.max(8, Math.min(at.x, window.innerWidth - 240)), y = Math.max(8, Math.min(at.y, window.innerHeight - height - 20));
  return (
    <div className="pop-scrim" onMouseDown={onClose} onContextMenu={e => { e.preventDefault(); onClose(); }}>
      <div ref={box} tabIndex={-1} role="menu" aria-label={sub?.title} className={`pop menu ${sub ? 'sub' : ''}`} key={sub?.title ?? ''} style={{ left: x, top: y, maxHeight: window.innerHeight - 28 }} onMouseDown={e => e.stopPropagation()}
        onKeyDown={e => { if (e.key === 'ArrowLeft' && sub) { e.preventDefault(); e.stopPropagation(); setSub(null); } }}>
        {sub && <><button role="menuitem" className="pop-row back" onClick={() => setSub(null)}><i className="ic"><Icon d={I.left} size={13} /></i><span>{sub.title}</span></button><hr /></>}
        {shown.map((it, i) => it === null ? <hr key={i} /> : (
          <button key={i} role={it.on === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={it.on === undefined ? undefined : it.on} aria-haspopup={it.more ? 'menu' : undefined} className={`pop-row ${it.danger ? 'danger' : ''} ${it.on ? 'on' : ''}`}
            onClick={() => { if (it.more) setSub({ title: it.label.replace(/…$/, ''), items: it.more() }); else { it.run?.(); onClose(); } }}
            onKeyDown={e => { if (e.key === 'ArrowRight' && it.more) { e.preventDefault(); e.stopPropagation(); setSub({ title: it.label.replace(/…$/, ''), items: it.more() }); } }}>
            <i className="ic">{it.icon && <Icon d={it.icon} size={14} />}</i><span>{it.label}</span>{it.note && <em>{it.note}</em>}{it.hint && <kbd>{it.hint}</kbd>}{it.more && <i className="go"><Icon d={I.right} size={11} /></i>}
          </button>
        ))}
        {sub && !shown.length && <p className="pop-none">Nothing to choose from yet.</p>}
      </div>
    </div>
  );
}

/**
 * One of a list, chosen from the app's own menu rather than the system's: a button that says what is chosen,
 * and a popover of rows under it. Arrows walk the rows, Enter chooses, Escape hands focus back. `title` makes
 * it a menu of things to do (Move to…) rather than a value: the button then says the title and nothing is marked.
 */
export function Choose<T extends string | number>({ value, options, set, label, title, disabled, up, icon }: {
  value?: T; options: readonly (readonly [T, string])[]; set: (v: T) => void; label: string; title?: string; disabled?: boolean; up?: boolean; icon?: string;
}) {
  const [open, setOpen] = useState(false);
  const now = options.find(o => o[0] === value);
  return (
    <span className={`choose ${open ? 'open' : ''} ${up ? 'up' : ''}`}>
      <button type="button" className="choose-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={title ? label : `${label}: ${now?.[1] ?? ''}`} disabled={disabled} onClick={() => setOpen(!open)}>
        {icon && <Icon d={icon} />}<span>{title ?? now?.[1] ?? ''}</span><svg width="9" height="9" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2 3.500 5 6.500l3-3" /></svg>
      </button>
      {open && <ChooseList value={title ? undefined : value} options={options} label={label} onClose={() => setOpen(false)} set={v => { setOpen(false); set(v); }} />}
    </span>
  );
}
function ChooseList<T extends string | number>({ value, options, set, label, onClose }: { value?: T; options: readonly (readonly [T, string])[]; set: (v: T) => void; label: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useLayer(box, onClose, { rows: '.pop-row' });
  // The row in use is where the keyboard starts; a click anywhere else lets the list go.
  useEffect(() => {
    (box.current?.querySelector<HTMLElement>('.pop-row.on') ?? box.current?.querySelector<HTMLElement>('.pop-row'))?.focus({ preventScroll: true });
    const away = (e: MouseEvent) => { if (!box.current?.parentElement?.contains(e.target as Node)) onClose(); };
    window.addEventListener('mousedown', away, true);
    return () => window.removeEventListener('mousedown', away, true);
  }, []);
  return (
    <div ref={box} tabIndex={-1} role="listbox" aria-label={label} className="pop choose-list">
      {options.map(([id, name]) => <button type="button" key={String(id)} role="option" aria-selected={value === id} className={`pop-row ${value === id ? 'on' : ''}`} onClick={() => set(id)}><span>{name}</span></button>)}
      {!options.length && <p className="pop-none">Nothing to choose from yet.</p>}
    </div>
  );
}
