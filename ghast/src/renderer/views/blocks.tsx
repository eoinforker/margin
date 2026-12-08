import { useMemo } from 'react';
import { Thread, reconcileBoard } from '../../core/sense';
import { Entry, ProjectMeta, ThemeBoard, byTime, hasWhy, isAutomatic, isKeyMoment, searchText } from '../../core/types';
import { ago, call, fmtDay } from '../api';
import { Block, Empty, Icon, I } from '../parts';

export interface ViewOptions { layout: 'grid' | 'mood' | 'list'; sort: 'new' | 'old'; show: 'all' | 'key' | 'nowhy' | 'fav' | 'auto'; whys: boolean }
export const DEFAULT_VIEW: ViewOptions = { layout: 'grid', sort: 'new', show: 'all', whys: true };

export function applyView(entries: Entry[], v: ViewOptions, query: string): Entry[] {
  const q = query.trim().toLowerCase();
  let list = entries.filter(e =>
    v.show === 'key' ? isKeyMoment(e) : v.show === 'nowhy' ? !hasWhy(e) && !isAutomatic(e) : v.show === 'fav' ? !!e.favorite : v.show === 'auto' ? true : !isAutomatic(e) || e.favorite);
  if (q) list = entries.filter(e => q.split(/\s+/).every(w => searchText(e).includes(w)));
  list = [...list].sort(byTime);
  return v.sort === 'new' ? list.reverse() : list;
}

/** Blocks laid out the way the view menu says: an even grid, a moodboard, or a list. */
export function BlockList({ list, view, threadSize, selected, onOpen, onMenu }: {
  list: Entry[]; view: ViewOptions; threadSize?: Map<string, number>; selected?: Set<string>;
  onOpen: (id: string, e: React.MouseEvent) => void; onMenu?: (id: string, e: React.MouseEvent) => void;
}) {
  if (view.layout === 'list') return (
    <div className="rows">
      {list.map(e => (
        <button className={`row-block ${selected?.has(e.id) ? 'sel' : ''}`} key={e.id} onClick={ev => onOpen(e.id, ev)} onContextMenu={ev => { ev.preventDefault(); onMenu?.(e.id, ev); }}>
          <Block entry={e} small />
          <span className="t">{e.favorite ? '★ ' : ''}{e.title || e.body.slice(0, 80) || e.label || e.kind}</span>
          <span className="why">{e.rationale.trim()}</span>
          <span className="m">{e.project}</span><span className="m">{fmtDay(e.createdAt)}</span>
        </button>
      ))}
    </div>
  );
  return (
    <div className={`blocks ${view.layout}`}>
      {list.map(e => <div key={e.id} onContextMenu={ev => { ev.preventDefault(); onMenu?.(e.id, ev); }}><Block entry={e} why={view.whys} count={threadSize?.get(e.id)} selected={selected?.has(e.id)} onClick={ev => onOpen(e.id, ev)} /></div>)}
    </div>
  );
}

/**
 * A project's front page, set out like a channel: what it is, where it
 * comes from, what it connects to, then every block in an even grid.
 */
export function Blocks({ meta, entries, threads, saved, view, query, selected, onOpen, onMenu, onThemes, onSources, onAdd, gesture }: {
  meta: ProjectMeta; entries: Entry[]; threads: Thread[]; saved?: ThemeBoard; view: ViewOptions; query: string; selected: Set<string>;
  onOpen: (id: string, e: React.MouseEvent) => void; onMenu: (id: string, e: React.MouseEvent) => void;
  onThemes: () => void; onSources: () => void; onAdd: (what: 'note' | 'link') => void; gesture: string;
}) {
  const list = useMemo(() => applyView(entries, view, query), [entries, view, query]);
  const board = useMemo(() => reconcileBoard(saved, entries), [saved, entries]);
  const threadSize = useMemo(() => { const m = new Map<string, number>(); for (const t of threads) m.set(t.entries[t.entries.length - 1].id, t.entries.length); return m; }, [threads]);
  if (!entries.length) return <Start project={meta.name} onSources={onSources} onAdd={onAdd} gesture={gesture} />;
  const first = entries[0], last = entries[entries.length - 1];
  const whys = entries.filter(hasWhy).length;
  const groups = board.groups.filter(g => g.ids.length).slice(0, 5);
  return (
    <div className="channel">
      <div className="chan-info">
        <section>
          <h4>Info</h4>
          <p className={meta.about ? 'about' : 'about none'} onClick={onSources}>{meta.about || 'What is this project, in your words?'}</p>
          <dl><dt>Started</dt><dd>{fmtDay(first.createdAt)}</dd><dt>Modified</dt><dd>{ago(last.createdAt)}</dd><dt>Length</dt><dd>{entries.length}</dd><dt>With a why</dt><dd>{whys}</dd></dl>
        </section>
        <section>
          <h4>Documents itself from</h4>
          <dl>
            <dt>Git</dt><dd>{meta.repo ? meta.repo.split(/[\\/]/).pop() : '—'}</dd>
            <dt>Folders</dt><dd>{meta.folders?.length ? meta.folders.map(f => f.split(/[\\/]/).pop()).join(', ') : '—'}</dd>
            <dt>Figma</dt><dd>{meta.figmaFile ? 'Connected' : '—'}</dd>
          </dl>
          <button className="btn" onClick={onSources}>Connect <Icon d={I.arrow} size={13} /></button>
        </section>
        <section>
          <h4>Themes in this project</h4>
          <dl className="links">{groups.map(g => <button key={g.id} onClick={onThemes}><dt>{g.title}</dt><dd>{g.ids.length}</dd></button>)}</dl>
          {board.groups.length > groups.length && <button className="link" onClick={onThemes}>{board.groups.length - groups.length} more</button>}
        </section>
      </div>
      {query.trim() && <p className="tl-count">{list.length} of {entries.length} match “{query.trim()}”</p>}
      {list.length ? <BlockList list={list} view={view} threadSize={threadSize} selected={selected} onOpen={onOpen} onMenu={onMenu} />
        : <Empty title="Nothing matches" mood="curious"><p className="quiet">Try fewer words, or change what the view shows.</p></Empty>}
    </div>
  );
}

/** An empty project: most of its history already exists somewhere, so offer to bring it. */
export function Start({ project, onSources, onAdd, gesture }: { project: string; onSources: () => void; onAdd: (what: 'note' | 'link') => void; gesture: string }) {
  const pick = (method: string) => () => call(method, project);
  return (
    <div className="start">
      <h2>Start {project}.</h2>
      <p>Most of a project’s history already exists somewhere. Bring it with you.</p>
      <div className="tiles">
        <button onClick={pick('pickRepo')}><Icon d={I.git} size={20} /><span>Git history</span></button>
        <button onClick={pick('pickWatchFolder')}><Icon d={I.folder} size={20} /><span>A folder of exports</span></button>
        <button onClick={onSources}><Icon d={I.out} size={20} /><span>A Figma file’s versions</span></button>
        <button onClick={pick('pickFiles')}><Icon d={I.clip} size={20} /><span>Files from your computer</span></button>
      </div>
      <p>Or start fresh.</p>
      <div className="tiles three">
        <button onClick={() => call('shoot')}><Icon d={I.camera} size={20} /><span>Capture <kbd>{gesture}</kbd></span></button>
        <button onClick={() => onAdd('note')}><Icon d={I.note} size={20} /><span>Write a note</span></button>
        <button onClick={() => onAdd('link')}><Icon d={I.link} size={20} /><span>Paste a link</span></button>
      </div>
    </div>
  );
}
