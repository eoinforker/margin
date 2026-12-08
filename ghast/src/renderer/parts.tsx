import { useEffect, useRef, useState } from 'react';
import { sourceOf } from '../core/story';
import { Thread } from '../core/sense';
import { Entry, KIND_LABEL, displayTitle, isAutomatic, isVideoFile } from '../core/types';
import { ago, call, fmtDay, fmtTime, media } from './api';

export const Icon = ({ d, size = 16 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
export const I = {
  search: 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10Zm3.6-1.4L14 14',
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
};

/** Ghast's mark: a gleam across the corner, and the note beside it. */
const BODY = 'M24 62C24 32 40 14 60 14s36 18 36 48v38c0 6-6 7-10 2l-6-7c-2-2.5-6-2.5-8 0l-6 7c-3 3.5-9 3.5-12 0l-6-7c-2-2.5-6-2.5-8 0l-6 7c-4 5-10 4-10-2Z';

/** The mark: the ghost in one colour, small enough for a menu bar. */
export const Mark = ({ size = 18 }: { size?: number }) => (
  <svg className="mark" width={size} height={size} viewBox="0 0 120 120" aria-hidden>
    <path fill="currentColor" fillRule="evenodd" d={`${BODY}M46 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20ZM74 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20Z`} />
  </svg>
);

export type Mood = 'happy' | 'curious' | 'proud' | 'sleepy' | 'wow';

/**
 * Ghast, the ghost who keeps your process. It hangs about while you work
 * and remembers what you made; its face says what it's doing.
 */
export function Ghost({ size = 96, mood = 'happy', float = true }: { size?: number; mood?: Mood; float?: boolean }) {
  const look = mood === 'curious' ? 3 : 0;
  const open = mood !== 'proud' && mood !== 'sleepy';
  return (
    <svg className={`ghost ${float ? 'float' : ''} ${mood}`} width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Ghast">
      <ellipse className="g-shadow" cx="60" cy="113" rx="26" ry="4" />
      <g className="g-body">
        <path d={BODY} fill="var(--ghost)" />
        <path d="M34 60c0-22 11-36 26-36" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="6" strokeLinecap="round" />
        <ellipse cx="35" cy="69" rx="6" ry="4" fill="var(--pink)" opacity=".75" /><ellipse cx="85" cy="69" rx="6" ry="4" fill="var(--pink)" opacity=".75" />
        {open ? <>
          <ellipse cx="46" cy="54" rx="9" ry="11" fill="#fff" /><ellipse cx="74" cy="54" rx="9" ry="11" fill="#fff" />
          <ellipse cx={47 + look} cy={mood === 'wow' ? 53 : 56} rx="5" ry="6.5" fill="#2b2140" /><ellipse cx={75 + look} cy={mood === 'wow' ? 53 : 56} rx="5" ry="6.5" fill="#2b2140" />
          <circle cx={49 + look} cy="53" r="1.8" fill="#fff" /><circle cx={77 + look} cy="53" r="1.8" fill="#fff" />
        </> : mood === 'proud'
          ? <path d="M38 56q8-10 16 0M66 56q8-10 16 0" fill="none" stroke="#2b2140" strokeWidth="4" strokeLinecap="round" />
          : <path d="M38 54q8 7 16 0M66 54q8 7 16 0" fill="none" stroke="#2b2140" strokeWidth="4" strokeLinecap="round" />}
        {mood === 'wow' ? <ellipse cx="60" cy="74" rx="5" ry="6" fill="#2b2140" />
          : mood === 'curious' ? <circle cx="62" cy="74" r="3" fill="#2b2140" />
          : mood === 'sleepy' ? <path d="M56 74h8" stroke="#2b2140" strokeWidth="3.5" strokeLinecap="round" />
          : <path d={mood === 'proud' ? 'M50 70q10 12 20 0' : 'M53 71q7 7 14 0'} fill="none" stroke="#2b2140" strokeWidth="3.5" strokeLinecap="round" />}
      </g>
      {(mood === 'wow' || mood === 'proud') && <path className="g-spark" fill="var(--sun)" d="M100 14l3 8 8 3-8 3-3 8-3-8-8-3 8-3ZM16 26l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" />}
      {mood === 'sleepy' && <text className="g-spark" x="96" y="30" fontSize="18" fontWeight="900" fill="var(--sky)">z</text>}
    </svg>
  );
}

/** Ghast saying something: the mascot with a speech bubble. */
export function Says({ mood, size = 72, children }: { mood?: Mood; size?: number; children: React.ReactNode }) {
  return <div className="says"><Ghost size={size} mood={mood} /><div className="bubble">{children}</div></div>;
}

/** A capture as it sits on the table: the picture, or its words when it has none. */
export function Thumb({ entry, height, onClick, selected, caption, why, draggable, onDragStart }: {
  entry: Entry; height: number; onClick?: (e: React.MouseEvent) => void; selected?: boolean;
  caption?: boolean; why?: boolean; draggable?: boolean; onDragStart?: (e: React.DragEvent) => void;
}) {
  const title = displayTitle(entry);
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
    <figure className={`thumb ${selected ? 'sel' : ''} ${isAutomatic(entry) ? 'auto' : ''}`} onClick={onClick} draggable={draggable} onDragStart={onDragStart} data-id={entry.id} title={caption ? undefined : title}>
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

/** One capture, big, with its why and the way back to the real thing. */
export function Focus({ entry, list, thread, onClose, onGo, onEvolution, toast }: {
  entry: Entry; list: Entry[]; thread: Thread | null; onClose: () => void; onGo: (id: string) => void;
  onEvolution: (threadID: string) => void; toast: (t: string) => void;
}) {
  const [title, setTitle] = useState(entry.title);
  const [why, setWhy] = useState(entry.rationale);
  const [alt, setAlt] = useState(entry.alternatives);
  const [frame, setFrame] = useState(0);
  useEffect(() => { setTitle(entry.title); setWhy(entry.rationale); setAlt(entry.alternatives); setFrame(0); }, [entry.id]);
  const i = list.findIndex(e => e.id === entry.id);
  const prev = i > 0 ? list[i - 1] : null, next = i >= 0 && i < list.length - 1 ? list[i + 1] : null;
  const save = (patch: Partial<Entry>) => call('update', entry.id, patch);
  const src = sourceOf(entry);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName);
      if (e.key === 'Escape') { if (typing) (e.target as HTMLElement).blur(); else onClose(); }
      if (typing) return;
      if (e.key === 'ArrowLeft' && prev) onGo(prev.id);
      if (e.key === 'ArrowRight' && next) onGo(next.id);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [prev?.id, next?.id]);

  const frames = entry.frames?.length ? entry.frames : null;
  const image = frames ? frames[frame]?.imageFile : entry.imageFile;
  const film = isVideoFile(entry.mediaFile) ? entry.mediaFile : null;
  const page = entry.kind === 'link' && entry.mediaFile && /\.html?$/i.test(entry.mediaFile) ? entry.mediaFile : null;

  return (
    <div className="focus" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="focus-sheet">
        <div className="focus-nav">
          <button disabled={!prev} onClick={() => prev && onGo(prev.id)} aria-label="Earlier"><Icon d={I.left} /></button>
          <button disabled={!next} onClick={() => next && onGo(next.id)} aria-label="Later"><Icon d={I.right} /></button>
          <button onClick={onClose} aria-label="Close"><Icon d={I.close} /></button>
        </div>
        <div className="focus-stage">
          {film ? <video key={film} src={media(film)} poster={media(entry.imageFile) || undefined} controls autoPlay muted loop />
            : page ? <iframe key={page} src={media(page)} sandbox="allow-scripts" title={displayTitle(entry)} />
            : image ? <img key={image} src={media(image)} alt={displayTitle(entry)} />
            : <div className="focus-words">
                {entry.kind === 'iteration' && entry.prompt ? <p className="quote">“{entry.prompt}”</p> : null}
                {entry.body.trim() ? <p className={entry.kind === 'text' ? 'quote' : ''}>{entry.kind === 'text' ? `“${entry.body.trim()}”` : entry.body.trim()}</p> : null}
                {!entry.body.trim() && !entry.prompt && <p className="quiet">{displayTitle(entry)}</p>}
              </div>}
          {frames && <div className="frames">{frames.map((f, n) => <button key={n} className={n === frame ? 'on' : ''} onClick={() => setFrame(n)}><img src={media(f.imageFile)} alt={f.name ?? ''} /></button>)}</div>}
        </div>
        <aside className="focus-side">
          <input className="f-title" value={title} placeholder={displayTitle(entry)} onChange={e => setTitle(e.target.value)} onBlur={() => title !== entry.title && save({ title })} />
          <label className="f-label">Why</label>
          <textarea className="f-why" value={why} placeholder="In your words. Only you can write this." rows={3}
            onChange={e => setWhy(e.target.value)} onBlur={() => why !== entry.rationale && save({ rationale: why })} />
          {(entry.kind === 'decision' || entry.pivot || alt) && <>
            <label className="f-label">Also considered</label>
            <textarea className="f-alt" value={alt} placeholder="What else was on the table?" rows={2}
              onChange={e => setAlt(e.target.value)} onBlur={() => alt !== entry.alternatives && save({ alternatives: alt })} />
          </>}

          {src && (
            <button className="source" onClick={() => src.href ? call('openExternal', src.href) : src.path && call('revealPath', src.path)}>
              <Icon d={I.out} /><span><b>{src.href ? 'Open the real thing' : 'Show the original'}</b><em>{src.label}</em></span>
            </button>
          )}

          <div className="f-toggles">
            <button className={entry.pivot ? 'on mark' : ''} onClick={() => save({ pivot: !entry.pivot })}>◆ Turning point</button>
            <button className={entry.favorite ? 'on' : ''} onClick={() => save({ favorite: !entry.favorite })}>★ Favourite</button>
          </div>

          {thread && (
            <div className="f-thread">
              <div className="f-label row"><span>How it evolved · {thread.entries.length} versions</span><button className="link" onClick={() => onEvolution(thread.id)}>Compare</button></div>
              <div className="strip">
                {thread.entries.map(e => <button key={e.id} className={e.id === entry.id ? 'on' : ''} onClick={() => onGo(e.id)} title={`${fmtDay(e.createdAt)} · ${displayTitle(e)}`}>
                  {e.imageFile ? <img src={media(e.imageFile)} loading="lazy" alt="" /> : <span>{fmtDay(e.createdAt)}</span>}
                </button>)}
              </div>
            </div>
          )}

          <dl className="meta">
            <dt>Captured</dt><dd title={new Date(entry.createdAt).toLocaleString()}>{fmtDay(entry.createdAt)}, {fmtTime(entry.createdAt)} · {ago(entry.createdAt)}</dd>
            <dt>Kind</dt><dd>{KIND_LABEL[entry.kind]}{entry.origin && entry.origin !== 'gesture' && entry.origin !== 'manual' ? ` · ${ORIGIN[entry.origin] ?? entry.origin}` : ''}</dd>
            {entry.sourceApp && <><dt>From</dt><dd>{entry.sourceApp}</dd></>}
            {entry.windowTitle && <><dt>Window</dt><dd>{entry.windowTitle}</dd></>}
            {entry.diffStat && <><dt>Change</dt><dd>{entry.diffStat}</dd></>}
            {entry.tab && <><dt>Theme</dt><dd>{entry.tab}</dd></>}
            {entry.ai?.seen && <><dt>Ghast saw</dt><dd className="saw">{entry.ai.seen}</dd></>}
          </dl>

          <div className="f-actions">
            <button onClick={async () => { await call('copyContext', entry.project, [entry.id]); toast('Copied for your agent'); }}><Icon d={I.agent} />Copy for agent</button>
            {entry.imageFile && <button onClick={() => { call('copyImage', entry.imageFile); toast('Picture copied'); }}><Icon d={I.copy} />Copy picture</button>}
            {(entry.imageFile || entry.mediaFile) && <button onClick={() => call('reveal', entry.mediaFile ?? entry.imageFile)}><Icon d={I.folder} />Show file</button>}
            <button className="danger" onClick={() => { if (confirm('Delete this capture? Its file is removed too.')) { call('remove', [entry.id]); onClose(); } }}><Icon d={I.trash} />Delete</button>
          </div>
        </aside>
      </div>
    </div>
  );
}

const ORIGIN: Record<string, string> = {
  auto: 'taken automatically', screenshots: 'from your screenshots', folder: 'from a followed folder',
  git: 'from git history', 'figma-history': 'from Figma’s version history', agent: 'filed by your agent', import: 'brought in',
};

export function useToast(): [string | null, (t: string) => void] {
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<number>(0);
  return [text, (t: string) => { setText(t); clearTimeout(timer.current); timer.current = window.setTimeout(() => setText(null), 2200); }];
}

export function Empty({ title, children, mood = 'sleepy' }: { title: string; children?: React.ReactNode; mood?: Mood }) {
  return <div className="empty"><Ghost size={112} mood={mood} /><h2>{title}</h2><div>{children}</div></div>;
}
