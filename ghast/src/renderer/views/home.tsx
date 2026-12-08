import { useMemo, useState } from 'react';
import { projectStats, rhythm, throughlines } from '../../core/sense';
import { Entry, ProjectMeta, displayTitle } from '../../core/types';
import { fmtDay, media } from '../api';
import { Ghost, Thumb } from '../parts';

/**
 * Every project at once. After a few years the hard question isn't what
 * happened in one project, it's what runs through all of them: the
 * themes you keep returning to and the words you keep reaching for.
 */
export function Home({ entries, projects, onProject, onOpen }: { entries: Entry[]; projects: ProjectMeta[]; onProject: (name: string) => void; onOpen: (id: string) => void }) {
  const names = projects.filter(p => !p.archived).map(p => p.name);
  const { stats, start, weekCount } = useMemo(() => projectStats(entries, names), [entries, names.join('|')]);
  const lines = useMemo(() => throughlines(entries), [entries]);
  const beat = useMemo(() => rhythm(entries, entries.reduce((m, e) => Math.max(m, Date.parse(e.createdAt)), 0) || Date.now(), 8), [entries]);
  const [term, setTerm] = useState<string | null>(null);
  const active = lines.find(l => l.term === term) ?? null;
  const live = stats.filter(s => s.count);
  const maxWeek = Math.max(1, ...live.flatMap(s => s.weeks));
  const months = useMemo(() => {
    const out: { label: string; at: number }[] = [];
    const d = new Date(start); d.setDate(1); d.setHours(0, 0, 0, 0);
    const end = start + weekCount * 7 * 86400_000;
    for (d.setMonth(d.getMonth() + 1); d.getTime() < end; d.setMonth(d.getMonth() + 1)) out.push({ label: d.toLocaleDateString(undefined, { month: 'short' }), at: (d.getTime() - start) / (end - start) });
    return out;
  }, [start, weekCount]);

  return (
    <div className="home">
      <header className="home-head">
        <div>
          <h1>Everything you’ve made, <em>and what runs through it.</em></h1>
          <div className="tiles">
            <div className="tile sky"><b>{entries.length}</b><span>moments kept</span></div>
            <div className="tile sun"><b>{entries.filter(e => e.rationale.trim()).length}</b><span>with your why</span></div>
            <div className="tile pink"><b>{live.length}</b><span>project{live.length === 1 ? '' : 's'}</span></div>
            <div className="tile mint"><b>{lines.length}</b><span>throughlines</span></div>
          </div>
        </div>
        <Ghost size={210} mood="happy" prop="wave" />
      </header>

      <section className="proj-grid">
        {stats.map(s => (
          <button className="proj" key={s.name} onClick={() => onProject(s.name)}>
            <div className="cover">{s.cover?.imageFile ? <img src={media(s.cover.imageFile)} loading="lazy" alt="" /> : <span>No captures yet</span>}</div>
            <div className="p-name">{s.name}</div>
            <div className="p-meta">{s.count ? `${fmtDay(s.from!)} – ${fmtDay(s.to!)} · ${s.count} moments · ${s.whys} with a why` : 'Empty'}</div>
            {!!s.themes.length && <div className="p-themes">{s.themes.slice(0, 4).join(' · ')}</div>}
          </button>
        ))}
      </section>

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
                  <div className="table">{active.entries.filter(e => e.project === p).slice(0, 12).map(e => <Thumb key={e.id} entry={e} height={96} caption why onClick={() => onOpen(e.id)} />)}</div>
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
    </div>
  );
}

void displayTitle;
