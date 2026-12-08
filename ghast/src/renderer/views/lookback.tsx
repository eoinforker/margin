import { useEffect, useMemo, useRef, useState } from 'react';
import { Question, questionsFor } from '../../core/questions';
import { Entry, displayTitle, hasWhy, isAutomatic, own } from '../../core/types';
import { call, fmtDay, media } from '../api';
import { Confetti, Empty, Ghost, press } from '../parts';

const SKIP_KEY = 'ghast.skipped';
const loadSkipped = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(SKIP_KEY) ?? '[]')); } catch { return new Set(); } };

/**
 * The look-back. Ghast asks about specific moments; the designer answers
 * in a line or two. A few minutes once a week instead of a prompt on
 * every capture. Ghast only asks: every answer is saved as yours.
 */
export function LookBack(props: { entries: Entry[]; example?: boolean; onOpen: (id: string) => void; toast: (t: string) => void }) {
  // Only the person's own work is looked back on. In a project that came with Ghast there is nothing of theirs to ask about.
  const mine = useMemo(() => own(props.entries), [props.entries]);
  if (props.example && !mine.length) return <Empty title="Nothing to look back on here" mood="sleepy"><p className="quiet">This is an example project. The look-back asks about work that is yours, in a project of your own.</p></Empty>;
  return <Asking entries={mine} onOpen={props.onOpen} toast={props.toast} />;
}

function Asking({ entries, onOpen, toast }: { entries: Entry[]; onOpen: (id: string) => void; toast: (t: string) => void }) {
  const [scope, setScope] = useState<'week' | 'all'>('week');
  const [skipped, setSkipped] = useState(loadSkipped);
  const [text, setText] = useState('');
  const [done, setDone] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);

  const since = scope === 'week' ? latest(entries) - 7 * 86400_000 : undefined;
  const questions = useMemo(() => questionsFor(entries, { since, skipped, limit: 30 }), [entries, scope, skipped]);
  const q: Question | undefined = questions[0];
  const byID = useMemo(() => new Map(entries.map(e => [e.id, e])), [entries]);
  useEffect(() => { setText(''); box.current?.focus(); }, [q?.id]);

  const week = entries.filter(e => !since || Date.parse(e.createdAt) >= since);
  const stats = { n: week.length, hand: week.filter(e => !isAutomatic(e)).length, why: week.filter(hasWhy).length };

  const skip = () => {
    if (!q) return;
    const next = new Set(skipped); next.add(q.id);
    localStorage.setItem(SKIP_KEY, JSON.stringify([...next].slice(-500)));
    setSkipped(next);
  };
  const save = async () => {
    if (!q || !text.trim()) return;
    await call('answer', q, text);
    setDone(d => d + 1);
    toast('Saved in your words');
    // A saved answer removes the question on its own; a note answer needs marking.
    if (q.save.to === 'note') skip();
  };

  return (
    <div className="lookback">
      <header>
        <div className="seg">
          <button className={scope === 'week' ? 'on' : ''} onClick={() => setScope('week')}>The last week</button>
          <button className={scope === 'all' ? 'on' : ''} onClick={() => setScope('all')}>Whole project</button>
        </div>
        <p className="lb-stats">{stats.n} moments · {stats.hand} by you · {stats.why} with a why{done ? ` · ${done} answered just now` : ''}</p>
      </header>

      {!q ? (
        done > 0 ? (
          <div className="cheer">
            <Confetti />
            <Ghost size={76} mood="proud" spark float />
            <h2>All caught up.</h2>
            <p>That’s the thinking behind this stretch, <em>in your own words.</em></p>
            <dl className="figures">
              <div><dt>Answered</dt><dd>{done}</dd></div>
              <div><dt>Have a why</dt><dd>{stats.n ? Math.round((stats.why / stats.n) * 100) : 0}<small>%</small></dd></div>
              <div><dt>Moments</dt><dd>{stats.n}</dd></div>
            </dl>
          </div>
        ) : (
          <Empty mood={entries.length ? 'proud' : 'sleepy'} title={entries.length ? 'Nothing to ask' : 'Nothing here yet'}>
            <p className="quiet">{entries.length ? (scope === 'week' ? 'Nothing from this week needs your words. Try the whole project.' : 'Everything worth explaining already has your words on it.') : 'Questions appear once the project has captures.'}</p>
          </Empty>
        )
      ) : (
        <article className="question" key={q.id}>
          <div className={`q-pics n${q.entryIDs.length}`}>
            {q.entryIDs.map(id => {
              const e = byID.get(id);
              if (!e) return null;
              return (
                <figure key={id} {...press(() => onOpen(id), 'Open this block')}>
                  {e.imageFile ? <img src={media(e.imageFile)} alt="" /> : <div className="q-words">{(e.body || e.prompt || displayTitle(e)).slice(0, 280)}</div>}
                  <figcaption>{fmtDay(e.createdAt)} · {displayTitle(e)}</figcaption>
                </figure>
              );
            })}
          </div>
          <div className="q-ask">
            <div className="q-meta">
              <Ghost size={26} mood="curious" />
              <span className="q-left">Question {done + 1} of {done + questions.length}</span>
              <div className="q-progress"><i style={{ width: `${Math.round((done / (done + questions.length)) * 100)}%` }} /></div>
            </div>
            <h2>{q.text}</h2>
            {q.kind !== 'gap' && q.kind !== 'evolution' && existing(byID.get(q.entryIDs[0])) && <p className="q-have">You wrote: <em>{existing(byID.get(q.entryIDs[0]))}</em></p>}
            <textarea ref={box} value={text} rows={3} placeholder="A line or two, in your words." onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save(); }} />
            <div className="row">
              <button className="btn primary" disabled={!text.trim()} onClick={save}>Save answer</button>
              <button className="btn quiet" onClick={skip}>Skip</button>
              <span className="quiet small">Ghast only asks. It never answers for you.</span>
            </div>
          </div>
        </article>
      )}
    </div>
  );
}

const existing = (e?: Entry) => e?.rationale.trim() || '';
/** The week is counted back from the latest capture, so a project you return to still has one. */
const latest = (entries: Entry[]) => entries.reduce((m, e) => Math.max(m, Date.parse(e.createdAt)), 0) || Date.now();
