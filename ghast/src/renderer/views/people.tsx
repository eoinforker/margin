import { useEffect, useState } from 'react';
import { Room } from '../../core/rooms';
import { AppState, call } from '../api';
import { ContextMenu, Empty, Icon, I, MenuItem } from '../parts';

interface RBlock { id: string; title: string; why: string; kind: string; body: string; link: string; project: string; madeAt: string; file: string; via?: { handle: string; slug: string; id: string }; connections?: number }
interface RRoom { handle: string; name: string; slug: string; title: string; note: string; updatedAt: string; count: number; covers: string[]; blocks?: RBlock[] }
interface RProfile { handle: string; name: string; bio: string; joined: string; followers: number; following: number; followed?: boolean; rooms: RRoom[] }
export type Where = { at: 'explore' } | { at: 'following' } | { at: 'person'; handle: string } | { at: 'room'; handle: string; slug: string };

const pic = (hash: string) => `ghast-media://r/${hash}`;

/** Reads one address from the service. What it returns always belongs to the address asked for, never the one before. */
function useRemote<T>(path: string | null, tick = 0): { data: T | null; error: string | null; loading: boolean } {
  const [s, set] = useState<{ key: string; data: T | null; error: string | null }>({ key: '', data: null, error: null });
  const key = `${path}#${tick}`;
  useEffect(() => {
    if (!path) return;
    let live = true;
    call('remote', path).then((r: any) => { if (live) set(r?.error ? { key, data: null, error: r.error } : { key, data: r, error: null }); });
    return () => { live = false; };
  }, [key]);
  if (!path) return { data: null, error: null, loading: false };
  return s.key === key ? { data: s.data, error: s.error, loading: false } : { data: null, error: null, loading: true };
}

const Chan = ({ r, owner, go }: { r: RRoom; owner: boolean; go: (w: Where) => void }) => (
  <div className="chan">
    <button className="chan-card room-card" onClick={() => go({ at: 'room', handle: r.handle, slug: r.slug })}><b>{r.title}</b>{owner && <span>@{r.handle}</span>}<span>{r.count} block{r.count === 1 ? '' : 's'}</span></button>
    {r.covers.map(f => <figure className="block small" key={f} onClick={() => go({ at: 'room', handle: r.handle, slug: r.slug })}><div className="b-pic"><img src={pic(f)} loading="lazy" alt="" /></div></figure>)}
  </div>
);

/**
 * Other people's public rooms. Nothing here is a feed that fills itself:
 * Explore is what was published lately, Following is only who you chose.
 * Keeping a block copies it into your own archive, marked with whose it was.
 */
export function People({ state, where, go, rooms, onAccount, toast }: { state: AppState; where: Where; go: (w: Where) => void; rooms: Room[]; onAccount: () => void; toast: (t: string) => void }) {
  const [tick, setTick] = useState(0);
  const [menu, setMenu] = useState<{ block: RBlock; x: number; y: number } | null>(null);
  const signedIn = !!state.account;
  const path = where.at === 'explore' ? '/api/explore' : where.at === 'following' ? (signedIn ? '/api/following' : null) : where.at === 'person' ? `/api/u/${where.handle}` : `/api/u/${where.handle}/${where.slug}`;
  const { data, error, loading } = useRemote<any>(state.serviceURL || state.account ? path : null, tick);

  if (!state.serviceURL && !state.account) return (
    <Empty title="Not connected to a Ghast service" mood="sleepy">
      <p className="quiet">Public rooms live on a Ghast service. Sign in with its address to see other people’s rooms and publish your own.</p>
      <button className="btn primary" onClick={onAccount}>Sign in or create an account</button>
    </Empty>
  );
  const tabs = (
    <div className="seg people-seg">
      <button className={where.at === 'explore' ? 'on' : ''} onClick={() => go({ at: 'explore' })}>Explore</button>
      <button className={where.at === 'following' ? 'on' : ''} onClick={() => go({ at: 'following' })}>Following</button>
    </div>
  );
  if (where.at === 'following' && !signedIn) return <>{tabs}<Empty title="Sign in to follow people" mood="curious"><button className="btn primary" onClick={onAccount}>Sign in or create an account</button></Empty></>;
  if (error) return <>{tabs}<Empty title="Couldn’t reach the service" mood="sleepy"><p className="quiet">{error}</p><button className="btn" onClick={() => setTick(tick + 1)}>Try again</button></Empty></>;
  if (loading || !data) return <>{tabs}<p className="quiet people-wait">Fetching…</p></>;

  if (where.at === 'explore' || where.at === 'following') {
    const list: RRoom[] = data.rooms ?? [];
    return <>
      {tabs}
      {where.at === 'following' && (data.people ?? []).length > 0 && <div className="line-chips people-chips">{data.people.map((p: any) => <button key={p.handle} className="chip" onClick={() => go({ at: 'person', handle: p.handle })}>{p.name}<span>@{p.handle}</span></button>)}</div>}
      {list.length ? <section className="chans">{list.map(r => <Chan key={r.handle + r.slug} r={r} owner go={go} />)}</section>
        : <Empty title={where.at === 'following' ? 'This is empty on purpose' : 'No public rooms yet'} mood="sleepy">
            <p className="quiet">{where.at === 'following' ? 'Ghast won’t suggest people to fill it. Follow someone from their room and what they publish shows up here.' : 'Make one of your rooms public and it’s the first.'}</p>
          </Empty>}
    </>;
  }

  if (where.at === 'person') {
    const p: RProfile = data, me = state.account?.handle === p.handle;
    return <>
      <header className="room-head">
        <button className="link" onClick={() => go({ at: 'explore' })}>Explore</button>
        <h2>{p.name} <span>@{p.handle}</span></h2>
        {p.bio && <p className="g-note">{p.bio}</p>}
        <div className="row">
          {!me && <button className={`btn ${p.followed ? '' : 'primary'}`} onClick={async () => { if (!signedIn) return onAccount(); const r = await call('follow', p.handle, !p.followed); if (r?.error) toast(r.error); setTick(tick + 1); }}>{p.followed ? 'Following' : 'Follow'}</button>}
          <span className="quiet small">{p.rooms.length} public room{p.rooms.length === 1 ? '' : 's'} · {p.followers} follower{p.followers === 1 ? '' : 's'}{me ? ' · this is you' : ''}</span>
        </div>
      </header>
      {p.rooms.length ? <section className="chans">{p.rooms.map(r => <Chan key={r.slug} r={r} owner={false} go={go} />)}</section> : <Empty title="No public rooms yet" mood="sleepy" />}
    </>;
  }

  const r: RRoom = data, mine = state.account?.handle === r.handle;
  const keep = async (block: RBlock, roomID?: string) => {
    const res = await call('keepRemote', block, { handle: r.handle, slug: r.slug, title: r.title }, roomID);
    toast(res?.error ?? (roomID ? `Kept in ${rooms.find(x => x.id === roomID)?.title}` : `Kept in ${state.settings.currentProject}`));
  };
  const items = (b: RBlock): (MenuItem | null)[] => [
    { label: `Keep in ${state.settings.currentProject}`, icon: I.plus, run: () => keep(b) },
    ...(rooms.length ? [null] : []),
    ...rooms.map(room => ({ label: `Connect to ${room.title}`, icon: I.arrow, run: () => keep(b, room.id) })),
    ...(b.link ? [null, { label: 'Open the link', icon: I.out, run: () => call('openExternal', b.link) }] : []),
  ];
  return <>
    <header className="room-head">
      <button className="link" onClick={() => go({ at: 'person', handle: r.handle })}>{r.name} @{r.handle}</button>
      <h2>{r.title}</h2>
      {r.note && <p className="g-note">{r.note}</p>}
      <div className="row">
        <button className="btn" onClick={() => call('openExternal', `${state.account?.url || state.serviceURL}/${r.handle}/${r.slug}`)}><Icon d={I.out} size={14} />Open on the web</button>
        <span className="quiet small">{r.count} block{r.count === 1 ? '' : 's'}{mine ? ' · your public room' : ' · click a block to keep it'}</span>
      </div>
    </header>
    <div className="blocks">
      {(r.blocks ?? []).map(b => (
        <figure className="block" key={b.id} onClick={e => !mine && setMenu({ block: b, x: e.clientX, y: e.clientY })} onContextMenu={e => { e.preventDefault(); if (!mine) setMenu({ block: b, x: e.clientX, y: e.clientY }); }}>
          <div className="b-pic">
            {b.file ? <img src={pic(b.file)} loading="lazy" alt={b.title} draggable={false} /> : <div className="b-words"><span className="k">{b.kind}</span><p>{(b.body || b.link || b.title).slice(0, 260)}</p></div>}
            {(b.connections ?? 0) > 0 && <span className="b-count" title={`Connected ${b.connections} times`}>{b.connections}</span>}
          </div>
          <figcaption><span className="t">{b.title}{b.via ? ` · via @${b.via.handle}` : ''}</span>{b.why.trim() && <span className="why">{b.why.trim()}</span>}</figcaption>
        </figure>
      ))}
    </div>
    {menu && <ContextMenu at={menu} items={items(menu.block)} onClose={() => setMenu(null)} />}
  </>;
}
