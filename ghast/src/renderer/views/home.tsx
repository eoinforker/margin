import { useMemo, useState } from 'react';
import { projectStats, rhythm, throughlines } from '../../core/sense';
import { Entry, ProjectMeta, byTime, displayTitle, isAutomatic } from '../../core/types';
import { fmtDay } from '../api';
import { Block, Empty, Thumb } from '../parts';
import { BlockList, ViewOptions, applyView } from './blocks';

export type LibView = 'projects' | 'blocks' | 'lines';

/**
 * The library: every project at once. Projects read as channels, each
 * with its latest blocks beside it; Everything is one grid across all of
 * them; Throughlines is what keeps coming back.
 */
export function Home({ view, setView, entries, projects, query, opts, onProject, onOpen, onMenu }: {
  view: LibView; setView: (v: LibView) => void; entries: Entry[]; projects: ProjectMeta[]; query: string; opts: ViewOptions;
  onProject: (name: string) => void; onOpen: (id: string, e?: React.MouseEvent) => void; onMenu: (id: string, e: React.MouseEvent) => void;
}) {
  const names = projects.filter(p => !p.archived).map(p => p.name);
  const { stats, start, weekCount } = useMemo(() => projectStats(entries, names), [entries, names.join('|')]);
  const lines = useMemo(() => throughlines(entries), [entries]);
  const beat = useMemo(() => rhythm(entries, entries.reduce((m, e) => Math.max(m, Date.parse(e.createdAt)), 0) || Date.now(), 8), [entries]);
  const [term, setTerm] = useState<string | null>(null);
  const active = lines.find(l => l.term === term) ?? null;
  const live = stats.filter(s => s.count);
  const whys = entries.filter(e => e.rationale.trim()).length;
  const maxWeek = Math.max(1, ...live.flatMap(s => s.weeks));
  const months = useMemo(() => {
    const out: { label: string; at: number }[] = [];
    const d = new Date(start); d.setDate(1); d.setHours(0, 0, 0, 0);
    const end = start + weekCount * 7 * 86400_000;
    for (d.setMonth(d.getMonth() + 1); d.getTime() < end; d.setMonth(d.getMonth() + 1)) out.push({ label: d.toLocaleDateString(undefined, { month: 'short' }), at: (d.getTime() - start) / (end - start) });
    return out;
  }, [start, weekCount]);

  const recent = useMemo(() => {
    const m = new Map<string, Entry[]>();
    for (const e of [...entries].sort(byTime).reverse()) { if (isAutomatic(e) || !e.imageFile) continue; const l = m.get(e.project) ?? []; if (l.length < 6) { l.push(e); m.set(e.project, l); } }
    return m;
  }, [entries]);
  const all = useMemo(() => view === 'blocks' ? applyView(entries, opts, query).slice(0, 400) : [], [entries, opts, query, view]);

  return (
    <div className="home">
      <div className="chan-info">
        <section>
          <h4>Info</h4>
          <dl><dt>Blocks</dt><dd>{entries.length}</dd><dt>With your why</dt><dd>{whys} · {entries.length ? Math.round((whys / entries.length) * 100) : 0}%</dd><dt>Projects</dt><dd>{live.length}</dd></dl>
        </section>
        <section>
          <h4>Keeps coming back</h4>
          <dl className="links">{lines.slice(0, 4).map(l => <button key={l.kind + l.term} onClick={() => { setTerm(l.term); setView('lines'); }}><dt>{l.term}</dt><dd>{l.projects.length} projects</dd></button>)}</dl>
          {!lines.length && <p className="about none">Once two projects share a theme or a turn of phrase, it shows up here.</p>}
        </section>
      </div>

      {view === 'projects' && (
        <section className="chans">
          {stats.map(s => (
            <div className="chan" key={s.name}>
              <button className="chan-card" onClick={() => onProject(s.name)}>
                <b>{s.name}</b>
                <span>{s.count ? `${s.count} blocks · ${s.whys} with a why` : 'Empty'}</span>
                {s.count > 0 && <span>{fmtDay(s.from!)} – {fmtDay(s.to!)}</span>}
                {!!s.themes.length && <em>{s.themes.slice(0, 3).join(' · ')}</em>}
              </button>
              {(recent.get(s.name) ?? []).map(e => <Block key={e.id} entry={e} small onClick={ev => onOpen(e.id, ev)} />)}
              {!s.count && <span className="chan-none">Nothing kept here yet</span>}
            </div>
          ))}
        </section>
      )}

      {view === 'blocks' && (all.length ? <BlockList list={all} view={opts} onOpen={onOpen} onMenu={onMenu} />
        : <Empty title="Nothing matches" mood="curious"><p className="quiet">Try fewer words, or change what the view shows.</p></Empty>)}

      {view === 'lines' && <>
      {live.length > 0 && (
        <section className="lanes">
          <h3>When the work happened</h3>
          <div className="lane-axis">{months.map(m => <span key={m.at} style={{ left: `${m.at * 100}%` }}>{m.label}</span>)}</div>
          {live.map(s => (
            <div className="lane" key={s.name} onClick={() => onProject(s.name)}>
              <span className="l-name">{s.name}</span>
              <div className="l-track">{s.weeks.map((n, i) => <i key={i} style={{ opacity: n ? 0.18 + 0.82 * (n / maxWeek) : 0.05, height: n ? `${30 + 70 * (n / maxWeek)}%` : '8%' }} title={n ? `${n} captures` : undefined} />)}</div>
            </div>
          ))}
        </section>
      )}

      <section className="lines">
        <h3>Throughlines</h3>
        {lines.length ? <>
          <p className="quiet">Themes and words that come back in more than one project. Read from your own titles and reasons only.</p>
          <div className="line-chips">
            {lines.map(l => <button key={l.kind + l.term} className={`chip ${term === l.term ? 'on' : ''} ${l.kind}`} onClick={() => setTerm(term === l.term ? null : l.term)}>{l.term}<span>{l.projects.length} projects · {l.entries.length}</span></button>)}
          </div>
          {active && (
            <div className="line-detail">
              {active.projects.map(p => (
                <div className="line-row" key={p}>
                  <span className="l-name">{p}</span>
                  <div className="table">{active.entries.filter(e => e.project === p).slice(0, 12).map(e => <Thumb key={e.id} entry={e} height={96} caption why onClick={ev => onOpen(e.id, ev)} />)}</div>
                </div>
              ))}
            </div>
          )}
        </> : <p className="quiet">Once two projects share a theme or a turn of phrase, it shows up here.</p>}
      </section>

      <section className="rhythm">
        <h3>How documenting has gone</h3>
        <p className="quiet">The last eight weeks, told plainly. No streaks, no scores.</p>
        <div className="beat">
          {beat.map(w => (
            <div key={w.weekStart} className="wk" title={`${w.captures} captures, ${w.byHand} by you`}>
              <div className="dots">{[0, 1, 2, 3, 4, 5, 6].map(i => <i key={i} className={i < w.days ? 'on' : ''} />)}</div>
              <span>{new Date(w.weekStart).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
              <span className="n">{w.captures ? `${w.captures} · ${w.captures - w.byHand} auto` : '—'}</span>
            </div>
          ))}
        </div>
      </section>
      </>}
    </div>
  );
}

void displayTitle;
