import { useEffect, useRef, useState } from 'react';
import { Room } from '../../core/rooms';
import { AppState, call, fmtDay } from '../api';
import { layered } from '../dialog';
import { ContextMenu, Empty, Icon, I, MenuItem } from '../parts';
import { ReportSheet } from './sheets';

interface Via { handle: string; slug: string; id: string }
interface RBlock { id: string; title: string; why: string; kind: string; body: string; link: string; project: string; madeAt: string; file: string; w?: number; h?: number; via?: Via; connections?: number }
interface RRoom { handle: string; name: string; slug: string; title: string; note: string; updatedAt: string; count: number; covers: string[]; blocks?: RBlock[] }
interface RProfile { handle: string; name: string; bio: string; joined: string; followers: number; following: number; followed?: boolean; rooms: RRoom[] }
interface RRef { id: string; title: string; kind: string; body: string; file: string }
interface RView { room: RRoom; block: RBlock; index: number; total: number; prev?: RRef; next?: RRef; rooms: { handle: string; name: string; slug: string; title: string; id: string }[] }
interface RFan { handle: string; name: string; since: string; followed: boolean }
export type Where = { at: 'explore' } | { at: 'following' } | { at: 'person'; handle: string } | { at: 'room'; handle: string; slug: string } | { at: 'block'; handle: string; slug: string; id: string };
type Trouble = 'unreachable' | 'signed-out' | 'missing' | 'refused';

const pic = (hash: string) => `ghast-media://r/${hash}`;
const host = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');
const isLocal = (url: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(url);
const count = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** Reads one address from the service. What it returns always belongs to the address asked for, never the one before. */
function useRemote<T>(path: string | null, tick = 0, ended?: () => void): { data: T | null; error: string | null; code: Trouble | null; loading: boolean } {
  const [s, set] = useState<{ key: string; data: T | null; error: string | null; code: Trouble | null }>({ key: '', data: null, error: null, code: null });
  const key = `${path}#${tick}`;
  useEffect(() => {
    if (!path) return;
    let live = true;
    // A session that turned out to be over is worth saying even if the page has moved on: signing out moves it.
    call('remote', path).then((r: any) => { if (r?.code === 'signed-out') ended?.(); if (live) set(r?.error ? { key, data: null, error: r.error, code: r.code ?? 'refused' } : { key, data: r, error: null, code: null }); });
    return () => { live = false; };
  }, [key]);
  if (!path) return { data: null, error: null, code: null, loading: false };
  return s.key === key ? { data: s.data, error: s.error, code: s.code, loading: false } : { data: null, error: null, code: null, loading: true };
}

/** Whether this computer says it has a connection. It can be wrong about "yes"; it is not wrong about "no". */
function useOnline(): boolean {
  const [on, set] = useState(navigator.onLine);
  useEffect(() => {
    const f = () => set(navigator.onLine);
    window.addEventListener('online', f); window.addEventListener('offline', f);
    return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f); };
  }, []);
  return on;
}

const Chan = ({ r, owner, go }: { r: RRoom; owner: boolean; go: (w: Where) => void }) => (
  <div className="chan">
    <button className="chan-card room-card" onClick={() => go({ at: 'room', handle: r.handle, slug: r.slug })}><b>{r.title}</b>{owner && <span>@{r.handle}</span>}<span>{count(r.count, 'block')}</span></button>
    {r.covers.map(f => <figure className="block small" key={f} onClick={() => go({ at: 'room', handle: r.handle, slug: r.slug })}><div className="b-pic"><img src={pic(f)} loading="lazy" alt="" /></div></figure>)}
  </div>
);

/**
 * Other people's public rooms. Nothing here is a feed that fills itself:
 * Explore is what was published lately, Following is only who you chose.
 * A block opens as a page of its own: the thing, the owner's why in their
 * words, and where it was connected. Keeping it copies it into your own
 * archive, marked with whose it was. Without a connection, or without an
 * account, the page says which it is and what still works.
 */
export function People({ state, where, go, rooms, onAccount, toast }: { state: AppState; where: Where; go: (w: Where) => void; rooms: Room[]; onAccount: () => void; toast: (t: string) => void }) {
  const [tick, setTick] = useState(0);
  const [menu, setMenu] = useState<{ block: RBlock; x: number; y: number } | null>(null);
  const [reporting, setReporting] = useState(false);
  const signedIn = !!state.account, base = state.account?.url || state.serviceURL;
  const online = useOnline(), offline = !online && !isLocal(base);
  const enc = encodeURIComponent;
  const path = where.at === 'explore' ? '/api/explore' : where.at === 'following' ? (signedIn ? '/api/following' : null) : where.at === 'person' ? `/api/u/${where.handle}`
    : where.at === 'room' ? `/api/u/${where.handle}/${where.slug}` : `/api/u/${where.handle}/${where.slug}/${enc(where.id)}`;
  const [ended, setEnded] = useState(false);
  const { data, error, code, loading } = useRemote<any>(base && !offline ? path : null, tick, () => setEnded(true));
  useEffect(() => { if (signedIn) setEnded(false); }, [signedIn]);
  // Back on the network: ask again, without being asked to.
  const was = useRef(online);
  useEffect(() => { if (online && !was.current) setTick(t => t + 1); was.current = online; }, [online]);

  if (!base) return (
    <Empty title="Not connected to a Ghast service" mood="sleepy">
      <p className="quiet">Public rooms live on a Ghast service. Sign in with its address to see other people’s rooms and publish your own. Everything else in Ghast works without one.</p>
      <button className="btn primary" onClick={onAccount}>Sign in or create an account</button>
    </Empty>
  );
  const me = state.account;
  const bar = (
    <div className="people-bar">
      <div className="seg people-seg">
        <button className={where.at === 'explore' ? 'on' : ''} onClick={() => go({ at: 'explore' })}>Explore</button>
        <button className={where.at === 'following' ? 'on' : ''} onClick={() => go({ at: 'following' })}>Following</button>
      </div>
      {offline ? <span className="people-state"><i className="off" />Offline</span>
        : me ? <button className="people-state" onClick={() => go({ at: 'person', handle: me.handle })} title="Your page"><i className="on" />@{me.handle}<span>{host(me.url)}</span></button>
        : <span className="people-state"><i />Looking around {host(base)} without an account<button className="link" onClick={onAccount}>Sign in</button></span>}
    </div>
  );
  if (offline) return <>{bar}<Empty title="No connection" mood="sleepy">
    <p className="quiet">Other people’s rooms are on {host(base)}, and this computer is offline. Your own projects, rooms and blocks are all here and work as usual. This page fills in again when the connection is back.</p>
    <button className="btn" onClick={() => setTick(tick + 1)}>Try again</button>
  </Empty></>;
  if ((ended || state.sessionEnded) && !signedIn) return <>{bar}<Empty title="Signed out" mood="curious">
    <p className="quiet">{host(base)} no longer recognises this computer’s session. Nothing was lost: your rooms stay here, and the public ones stay public.</p>
    <button className="btn primary" onClick={onAccount}>Sign in again</button><button className="btn" onClick={() => { setEnded(false); call('sessionSeen'); go({ at: 'explore' }); }}>Look around instead</button>
  </Empty></>;
  if (where.at === 'following' && !signedIn) return <>{bar}<Empty title="Sign in to follow people" mood="curious"><p className="quiet">Following is a list you make yourself. It needs an account to be kept against. Explore works without one.</p><button className="btn primary" onClick={onAccount}>Sign in or create an account</button></Empty></>;
  if (error) return <>{bar}{
    code === 'missing' ? <Empty title={where.at === 'person' ? 'Nobody by that name' : where.at === 'block' ? 'That block isn’t public any more' : 'That room isn’t public any more'} mood="sleepy"><p className="quiet">It may have been made private, renamed or taken down.</p><button className="btn" onClick={() => go(where.at === 'block' ? { at: 'room', handle: where.handle, slug: where.slug } : where.at === 'room' ? { at: 'person', handle: where.handle } : { at: 'explore' })}>{where.at === 'block' ? 'Back to the room' : where.at === 'room' ? `See @${where.handle}` : 'Back to Explore'}</button></Empty>
    : <Empty title={code === 'unreachable' ? `Couldn’t reach ${host(base)}` : 'The service said no'} mood="sleepy"><p className="quiet">{error}{code === 'unreachable' ? ' Nothing of yours depends on it: your archive is on this computer.' : ''}</p><button className="btn" onClick={() => setTick(tick + 1)}>Try again</button></Empty>
  }</>;
  if (loading || !data) return <>{bar}<p className="quiet people-wait">Fetching from {host(base)}…</p></>;

  if (where.at === 'explore' || where.at === 'following') {
    const list: RRoom[] = data.rooms ?? [];
    return <>
      {bar}
      {where.at === 'following' && (data.people ?? []).length > 0 && <div className="line-chips people-chips">{data.people.map((p: any) => <button key={p.handle} className="chip" onClick={() => go({ at: 'person', handle: p.handle })}>{p.name}<span>@{p.handle}</span></button>)}</div>}
      {list.length ? <section className="chans">{list.map(r => <Chan key={r.handle + r.slug} r={r} owner go={go} />)}</section>
        : <Empty title={where.at === 'following' ? 'This is empty on purpose' : 'No public rooms yet'} mood="sleepy">
            <p className="quiet">{where.at === 'following' ? 'Ghast won’t suggest people to fill it. Follow someone from their room and what they publish shows up here.' : 'Make one of your rooms public and it’s the first.'}</p>
          </Empty>}
    </>;
  }

  if (where.at === 'person') return <Person key={data.handle} p={data} state={state} go={go} onAccount={onAccount} toast={toast} again={() => setTick(t => t + 1)} />;

  const keep = async (block: RBlock, from: RRoom, roomID?: string) => {
    const res = await call('keepRemote', block, { handle: from.handle, slug: from.slug, title: from.title }, roomID);
    toast(res?.error ?? (roomID ? `Kept in ${rooms.find(x => x.id === roomID)?.title}` : `Kept in ${state.settings.currentProject}`));
    return !res?.error;
  };
  if (where.at === 'block') return <RemoteBlock key={data.block.id} v={data} state={state} rooms={rooms} go={go} keep={keep} />;

  const r: RRoom = data, mine = state.account?.handle === r.handle;
  const open = (b: RBlock) => go({ at: 'block', handle: r.handle, slug: r.slug, id: b.id });
  const items = (b: RBlock): (MenuItem | null)[] => [
    { label: 'Open', icon: I.out, run: () => open(b) },
    ...(mine ? [] : [null, { label: `Keep in ${state.settings.currentProject}`, icon: I.plus, run: () => { keep(b, r); } },
      ...rooms.map(room => ({ label: `Connect to ${room.title}`, icon: I.arrow, run: () => { keep(b, r, room.id); } }))]),
    ...(b.link ? [null, { label: 'Open the link', icon: I.out, run: () => call('openExternal', b.link) }] : []),
  ];
  return <>
    <header className="room-head">
      <button className="link" onClick={() => go({ at: 'person', handle: r.handle })}>{r.name} @{r.handle}</button>
      <h2>{r.title}</h2>
      {r.note && <p className="g-note">{r.note}</p>}
      <div className="row">
        <button className="btn" onClick={() => call('openExternal', `${base}/${r.handle}/${r.slug}`)}><Icon d={I.out} size={14} />Open on the web</button>
        <span className="quiet small">{count(r.count, 'block')}{mine ? ' · your public room, as others see it' : ' · open a block to keep it'}</span>
        {!mine && <button className="link room-report" onClick={() => setReporting(true)}>Report</button>}
      </div>
    </header>
    <div className="blocks">
      {(r.blocks ?? []).map(b => (
        <figure className="block" key={b.id} tabIndex={0} onClick={() => open(b)} onKeyDown={e => { if (e.key === 'Enter') open(b); }} onContextMenu={e => { e.preventDefault(); setMenu({ block: b, x: e.clientX, y: e.clientY }); }}>
          <div className="b-pic">
            {b.file ? <img src={pic(b.file)} loading="lazy" alt={b.title} draggable={false} /> : <div className="b-words"><span className="k">{b.kind}</span><p>{(b.body || b.link || b.title).slice(0, 260)}</p></div>}
            {(b.connections ?? 0) > 0 && <span className="b-count" title={`Connected ${b.connections} times`}>{b.connections}</span>}
          </div>
          <figcaption><span className="t">{b.title}{b.via ? ` · via @${b.via.handle}` : ''}</span>{b.why.trim() && <span className="why">{b.why.trim()}</span>}</figcaption>
        </figure>
      ))}
    </div>
    {menu && <ContextMenu at={menu} items={items(menu.block)} onClose={() => setMenu(null)} />}
    {reporting && <ReportSheet handle={r.handle} slug={r.slug} title={r.title} onClose={() => setReporting(false)} toast={toast} />}
  </>;
}

/** Someone's page. On your own: change your name and the few words about you, and see who follows you. Nobody else is shown that list. */
function Person({ p, state, go, onAccount, toast, again }: { p: RProfile; state: AppState; go: (w: Where) => void; onAccount: () => void; toast: (t: string) => void; again: () => void }) {
  const me = state.account?.handle === p.handle, signedIn = !!state.account;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(p.name), [bio, setBio] = useState(p.bio);
  const [busy, setBusy] = useState(false);
  const fans = useRemote<{ people: RFan[] }>(me && p.followers > 0 ? '/api/followers' : null);
  const save = async () => {
    setBusy(true);
    const r = await call('saveProfile', name.trim(), bio.trim());
    setBusy(false);
    if (r?.error) return toast(r.error);
    setEditing(false); toast('Your page is updated'); again();
  };
  return <>
    <header className="room-head person">
      <button className="link" onClick={() => go({ at: 'explore' })}>Explore</button>
      {editing ? (
        <form className="me-edit" onSubmit={e => { e.preventDefault(); if (name.trim() && !busy) save(); }} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setEditing(false); setName(p.name); setBio(p.bio); } }}>
          <label><span>Name</span><input autoFocus value={name} maxLength={80} onChange={e => setName(e.target.value)} /></label>
          <label><span>About you <em>{bio.length}/400</em></span><textarea value={bio} maxLength={400} rows={3} placeholder="A line or two, in your own words. Optional." onChange={e => setBio(e.target.value)} /></label>
          <div className="row">
            <button className="btn primary" disabled={!name.trim() || busy}>{busy ? 'Saving…' : 'Save'}</button>
            <button type="button" className="btn quiet" onClick={() => { setEditing(false); setName(p.name); setBio(p.bio); }}>Cancel</button>
            <span className="quiet small">Shown on your public page. Your handle, @{p.handle}, is your address and stays as it is.</span>
          </div>
        </form>
      ) : <>
        <h2>{p.name} <span>@{p.handle}</span></h2>
        {p.bio ? <p className="g-note">{p.bio}</p> : me && <p className="g-note none">Nothing about you yet.</p>}
        <div className="row">
          {me ? <button className="btn" onClick={() => setEditing(true)}>Edit profile</button>
            : <button className={`btn ${p.followed ? '' : 'primary'}`} onClick={async () => { if (!signedIn) return onAccount(); const r = await call('follow', p.handle, !p.followed); if (r?.error) toast(r.error); again(); }}>{p.followed ? 'Following' : 'Follow'}</button>}
          {me && <button className="btn quiet" onClick={() => call('openExternal', `${state.account!.url}/${p.handle}`)}><Icon d={I.out} size={14} />Open on the web</button>}
          <span className="quiet small">{count(p.rooms.length, 'public room')} · {count(p.followers, 'follower')} · following {p.following}{me ? ' · this is you' : ''}</span>
        </div>
      </>}
    </header>
    {me && (fans.data?.people.length ?? 0) > 0 && (
      <section className="fans">
        <h4 className="f-label">Follows you</h4>
        <div className="line-chips">{fans.data!.people.map(f => <button key={f.handle} className="chip" onClick={() => go({ at: 'person', handle: f.handle })} title={`Since ${fmtDay(f.since)}${f.followed ? ' · you follow them too' : ''}`}>{f.name}<span>@{f.handle}{f.followed ? ' · you follow them' : ''}</span></button>)}</div>
        <p className="quiet small">Only you see this list. Other people see the number.</p>
      </section>
    )}
    {p.rooms.length ? <section className="chans">{p.rooms.map(r => <Chan key={r.slug} r={r} owner={false} go={go} />)}</section>
      : <Empty title="No public rooms yet" mood="sleepy">{me && <p className="quiet">Open one of your rooms and choose Make public. Only that room is sent.</p>}</Empty>}
  </>;
}

/**
 * One block from someone's public room: the thing itself, large; what its
 * owner said about it, marked as theirs; the room it sits in and the
 * public rooms other people connected it to. Arrows walk the room.
 */
function RemoteBlock({ v, state, rooms, go, keep }: { v: RView; state: AppState; rooms: Room[]; go: (w: Where) => void; keep: (b: RBlock, from: RRoom, roomID?: string) => Promise<boolean> }) {
  const { block: b, room: r } = v, mine = state.account?.handle === r.handle;
  const [kept, setKept] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const at = (id: string): Where => ({ at: 'block', handle: r.handle, slug: r.slug, id });
  const back = () => go({ at: 'room', handle: r.handle, slug: r.slug });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) || e.metaKey || e.ctrlKey || layered() || document.querySelector('.focus, .palette, .scrim, .pop')) return;
      if (e.key === 'ArrowLeft' && v.prev) go(at(v.prev.id));
      else if (e.key === 'ArrowRight' && v.next) go(at(v.next.id));
      else if (e.key === 'Escape') back();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [v.prev?.id, v.next?.id]);
  const take = async (roomID?: string) => { if (busy) return; setBusy(true); const ok = await keep(b, r, roomID); setBusy(false); if (ok) setKept(k => [...k, roomID ?? '']); };
  const words = b.body || (!b.file ? b.link || b.title : '');
  const web = /^https?:\/\//i.test(b.link) ? b.link : '';
  return (
    <article className="rblock">
      <header className="rb-top">
        <button className="link" onClick={back}>{r.title}</button><span className="quiet small">{r.name} @{r.handle}</span>
        <div className="focus-nav">
          <span className="pos">{v.index} of {v.total}</span>
          <button disabled={!v.prev} onClick={() => v.prev && go(at(v.prev.id))} aria-label="Before it in the room"><Icon d={I.left} /></button>
          <button disabled={!v.next} onClick={() => v.next && go(at(v.next.id))} aria-label="After it in the room"><Icon d={I.right} /></button>
        </div>
      </header>
      <div className="rb-sheet">
        <div className="rb-stage">
          {b.file ? <img src={pic(b.file)} alt={b.title} draggable={false} style={b.w && b.h ? { aspectRatio: `${b.w} / ${b.h}` } : undefined} />
            : <div className="focus-words"><span className="k">{b.kind}</span><p>{words}</p></div>}
        </div>
        <aside className="focus-side rb-side">
          <h2>{b.title}</h2>
          {b.why.trim() && <div className="rb-why"><label className="f-label">Why, in @{r.handle}’s words</label><p>{b.why.trim()}</p></div>}
          {b.file && b.body.trim() && <p className="rb-body">{b.body.trim()}</p>}
          <dl className="meta">
            <dt>Kind</dt><dd>{b.kind}</dd>
            {b.madeAt && <><dt>Made</dt><dd>{new Date(b.madeAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</dd></>}
            {b.project && <><dt>Project</dt><dd>{b.project}</dd></>}
            {b.w && b.h ? <><dt>Dimensions</dt><dd>{b.w} × {b.h}</dd></> : null}
            {b.via && <><dt>First kept by</dt><dd><button className="link" onClick={() => go({ at: 'block', ...b.via! })}>@{b.via.handle}</button></dd></>}
          </dl>
          {mine ? <p className="quiet small rb-mine">This is your block, as others see it. Change it in your own room and choose Update public room.</p> : (
            <div className="rb-keep">
              <button className="btn primary" disabled={busy || kept.includes('')} onClick={() => take()}>{kept.includes('') ? `Kept in ${state.settings.currentProject}` : <><Icon d={I.plus} size={14} />Keep in {state.settings.currentProject}</>}</button>
              {web && <button className="btn" onClick={() => call('openExternal', web)}><Icon d={I.out} size={13} />Open the link</button>}
              {rooms.length > 0 && <>
                <label className="f-label">Or keep it in a room</label>
                {rooms.map(room => <button key={room.id} className={`pop-row check ${kept.includes(room.id) ? 'on' : ''}`} disabled={busy || kept.includes(room.id)} onClick={() => take(room.id)}><span>{room.title}</span><em>{room.ids.length}</em></button>)}
              </>}
              <p className="quiet small">A copy lands in your archive, marked as @{(b.via ?? r).handle}’s. {state.account ? 'If you put it in a public room of yours, it is counted here as a connection.' : 'Keeping needs no account.'}</p>
            </div>
          )}
          <div className="f-tabs"><button className="on">Connections <em>{1 + v.rooms.length}</em></button></div>
          <div className="f-conns">
            <button onClick={back}><span>{r.title}</span><em>{r.count}</em><i>@{r.handle}</i></button>
            {v.rooms.map(x => <button key={x.handle + x.slug + x.id} onClick={() => go({ at: 'room', handle: x.handle, slug: x.slug })}><span>{x.title}</span><em /><i>@{x.handle}</i></button>)}
          </div>
          <div className="f-actions">
            <button onClick={() => call('openExternal', `${state.account?.url || state.serviceURL}/${r.handle}/${r.slug}/${encodeURIComponent(b.id)}`)}><Icon d={I.out} />Open on the web</button>
          </div>
        </aside>
      </div>
    </article>
  );
}
