import { useEffect, useMemo, useRef, useState } from 'react';
import { Question, questionsFor } from '../../core/questions';
import { Ago, agoToday, wroteWhy } from '../../core/rewards';
import { Entry, displayTitle, hasWhy, isAutomatic, own } from '../../core/types';
import { call, fmtDay, media } from '../api';
import { Confetti, Empty, Ghost, Icon, I, press } from '../parts';
import { CoverArt, useCover } from '../cover';
import { paintMesh } from './studio';

const SKIP_KEY = 'ghast.skipped';
const loadSkipped = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(SKIP_KEY) ?? '[]')); } catch { return new Set(); } };
const AGO_KEY = 'ghast.ago';
const agoAway = (): string[] => { try { const v = JSON.parse(localStorage.getItem(AGO_KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

/**
 * A year ago today (a month ago, while the archive is young): what was kept that day, with the why if there was one.
 * It is only ever here, at the head of the look-back, for whoever comes to look. It is never a notification, it is
 * not counted in the dock, and once put away it stays away.
 */
function AgoCard({ ago, onOpen, onAway }: { ago: Ago; onOpen: (id: string) => void; onAway: () => void }) {
  const lead = ago.entries[0], why = wroteWhy(lead) ? (lead.rationale.trim() || lead.body.trim()) : '';
  return (
    <aside className="ago" aria-label={ago.label}>
      <div className="ago-pics">{ago.entries.slice(0, 3).map(e => (
        <figure key={e.id} {...press(() => onOpen(e.id), `Open ${displayTitle(e)}`)}>{e.imageFile ? <img src={media(e.imageFile)} alt="" /> : <div className="q-words">{(e.body || e.prompt || displayTitle(e)).slice(0, 120)}</div>}</figure>
      ))}</div>
      <div className="ago-say">
        <span className="f-label">{ago.label} · {new Date(ago.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
        <b>{displayTitle(lead)}{ago.entries.length > 1 ? `, and ${ago.entries.length - 1} more` : ''}</b>
        {why && <em>{why}</em>}
        <button className="link" onClick={() => onOpen(lead.id)}>Open it · {lead.project}</button>
      </div>
      <button className="icon" onClick={onAway} aria-label="Put this away" title="Put this away"><Icon d={I.close} size={12} /></button>
    </aside>
  );
}

/**
 * The look-back. Ghast asks about specific moments; the designer answers
 * in a line or two. A few minutes once a week instead of a prompt on
 * every capture. Ghast only asks: every answer is saved as yours.
 */
export function LookBack(props: { entries: Entry[]; all?: Entry[]; example?: boolean; onOpen: (id: string) => void; toast: (t: string) => void; onBack?: () => void }) {
  // Only the person's own work is looked back on. In a project that came with Ghast there is nothing of theirs to ask about.
  const mine = useMemo(() => own(props.entries), [props.entries]);
  if (props.example && !mine.length) return <Empty plain title="Nothing to look back on here" mood="sleepy"><p className="quiet">This is an example project. The look-back asks about work that is yours, in a project of your own.</p></Empty>;
  return <Asking entries={mine} all={props.all ?? props.entries} onOpen={props.onOpen} toast={props.toast} onBack={props.onBack} />;
}

function Asking({ entries, all, onOpen, toast, onBack }: { entries: Entry[]; all: Entry[]; onOpen: (id: string) => void; toast: (t: string) => void; onBack?: () => void }) {
  // Looked for across everything the person has kept, not only this project: the day is the whole archive's.
  const [away, setAway] = useState(agoAway);
  const found = useMemo(() => agoToday(all), [all]), ago = found && !away.includes(found.id) ? found : null;
  const putAway = () => { if (!found) return; const next = [...away, found.id].slice(-60); localStorage.setItem(AGO_KEY, JSON.stringify(next)); setAway(next); };
  const [scope, setScope] = useState<'week' | 'all'>('week');
  const [skipped, setSkipped] = useState(loadSkipped);
  const [text, setText] = useState('');
  const [done, setDone] = useState(0);
  // What was answered this sitting, for the keepsake at the end: the blocks, and the words.
  const [said, setSaid] = useState<{ ids: string[]; text: string }[]>([]);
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
    setDone(d => d + 1); setSaid(l => [...l, { ids: q.entryIDs, text: text.trim() }]);
    toast('Saved in your words');
    // A saved answer removes the question on its own; a note answer needs marking.
    if (q.save.to === 'note') skip();
  };

  return (
    <div className="lookback">
      {ago && <AgoCard ago={ago} onOpen={onOpen} onAway={putAway} />}
      <header>
        <div className="seg">
          <button className={scope === 'week' ? 'on' : ''} onClick={() => setScope('week')}>The last week</button>
          <button className={scope === 'all' ? 'on' : ''} onClick={() => setScope('all')}>Whole project</button>
        </div>
        {/* What the stretch holds, while there are questions; once caught up, the keepsake says it without numbers. */}
        {q && <p className="lb-stats">{stats.n} moments · {stats.hand} by you · {stats.why} with a why</p>}
      </header>

      {!q ? (
        done > 0 ? (
          <Keepsake entries={entries} said={said} byID={byID} toast={toast} onBack={onBack} />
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

/**
 * Caught up: a keepsake, not a score. One card in the project's colours, the stretch's dates, the pictures that were
 * answered fanned on it, and the best of what was written, in the person's own italic. No numbers. It can be kept as a picture.
 */
function Keepsake({ entries, said, byID, toast, onBack }: { entries: Entry[]; said: { ids: string[]; text: string }[]; byID: Map<string, Entry>; toast: (t: string) => void; onBack?: () => void }) {
  const project = entries[0]?.project ?? 'Ghast';
  const answered = [...new Set(said.flatMap(s => s.ids))].map(id => byID.get(id)).filter((e): e is Entry => !!e);
  const files = answered.filter(e => e.imageFile).map(e => e.imageFile!).slice(0, 3);
  const best = said.reduce((a, b) => b.text.length > a.length && b.text.length < 180 ? b.text : a, said[0]?.text ?? '');
  const times = answered.map(e => Date.parse(e.createdAt)).filter(Number.isFinite);
  const day = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const span = times.length ? (day(Math.min(...times)) === day(Math.max(...times)) ? day(Math.min(...times)) : `${day(Math.min(...times))} – ${day(Math.max(...times))}`) : day(Date.now());
  const cover = useCover(project, files);
  const [busy, setBusy] = useState(false);
  const keep = async () => {
    setBusy(true);
    try {
      const W = 1080, H = 1440, c = new OffscreenCanvas(W, H), ctx = c.getContext('2d')!;
      ctx.save(); const r = 64; ctx.beginPath(); ctx.roundRect(0, 0, W, H, r); ctx.clip(); paintMesh(ctx, cover, W, H);
      const fall = ctx.createLinearGradient(0, H * .5, 0, H); fall.addColorStop(0, 'rgba(6,8,10,0)'); fall.addColorStop(1, 'rgba(6,8,10,.6)'); ctx.fillStyle = fall; ctx.fillRect(0, 0, W, H);
      const pics = await Promise.all(files.map(async f => { const b = await call<Uint8Array | null>('readMedia', f); return b ? createImageBitmap(new Blob([b as BlobPart])) : null; }));
      const spots = [[.5, .34, -3], [.27, .3, -10], [.73, .28, 9]];
      pics.map((p, i) => [p, i] as const).reverse().forEach(([p, i]) => {
        if (!p) return; const [x, y, rot] = spots[i], w = 520, h = w * .75;
        ctx.save(); ctx.translate(x * W, y * H); ctx.rotate(rot * Math.PI / 180);
        ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 30; ctx.fillStyle = '#fff'; ctx.fillRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28); ctx.shadowColor = 'transparent';
        const k = Math.max(w / p.width, h / p.height); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip(); ctx.drawImage(p, -p.width * k / 2, -h / 2, p.width * k, p.height * k); ctx.restore();
      });
      const css = getComputedStyle(document.documentElement), serif = css.getPropertyValue('--serif').trim(), display = css.getPropertyValue('--display').trim(), mono = css.getPropertyValue('--mono').trim();
      ctx.fillStyle = '#fff'; ctx.font = `500 30px ${mono}`; ctx.fillText(span.toUpperCase(), 80, 110);
      ctx.font = `500 76px ${display}`; ctx.fillText(project, 80, H - 330);
      ctx.font = `italic 46px ${serif}`;
      const words = `“${best}”`.split(' '), lines: string[] = []; let line = '';
      for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > W - 160 && line) { lines.push(line); line = w; } else line = t; }
      if (line) lines.push(line);
      lines.slice(0, 4).forEach((l, i) => ctx.fillText(l, 80, H - 250 + i * 58));
      ctx.restore();
      const png = await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer();
      const out = await call<{ path?: string; error?: string } | null>('pageOut', png, 'save', `${project} · ${span}`);
      if (out?.error) toast(out.error); else if (out) toast('Kept as a picture');
    } catch { toast('That picture couldn’t be made.'); }
    setBusy(false);
  };
  return (
    <div className="cheer keepsake-moment">
      <Confetti />
      <figure className="keepsake" aria-label={`${project}, ${span}`}>
        <CoverArt seed={project} files={files} bare className="ks-art">
          <span className="ks-dates">{span}</span>
          <figcaption>
            <b>{project}</b>
            {best && <q>{best}</q>}
          </figcaption>
        </CoverArt>
      </figure>
      <h2>All caught up.</h2>
      <p>That’s the thinking behind this stretch, in your own words.</p>
      <div className="row ks-acts">
        <button className="btn primary" disabled={busy} onClick={keep}>{busy ? 'Making it…' : 'Save as picture'}</button>
        {onBack && <button className="btn" onClick={onBack}>Back to the project</button>}
      </div>
    </div>
  );
}
