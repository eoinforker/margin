import { useEffect, useMemo, useRef, useState } from 'react';
import { questionsFor } from '../core/questions';
import { ROOMS_KEY, Room, roomsOf } from '../core/rooms';
import { Zoom, reconcileBoard, threadOf, threads as findThreads } from '../core/sense';
import { LensID } from '../core/story';
import { DocMode, Entry, byTime, hasWhy, isAutomatic } from '../core/types';
import { call, ghast, useAppState } from './api';
import { ContextMenu, Focus, Ghost, Icon, I, MenuItem, useToast } from './parts';
import { Blocks, DEFAULT_VIEW, ViewOptions } from './views/blocks';
import { Evolution } from './views/evolution';
import { Home, LibView } from './views/home';
import { LookBack } from './views/lookback';
import { Where } from './views/people';
import { Onboarding } from './views/onboarding';
import { AccountSheet, ProjectSheet, SettingsSheet } from './views/sheets';
import { Tell } from './views/tell';
import { Themes } from './views/themes';
import { Timeline } from './views/timeline';

type Tab = 'blocks' | 'timeline' | 'evolution' | 'themes' | 'lookback' | 'tell';
const TABS: { id: Tab; name: string }[] = [
  { id: 'blocks', name: 'Blocks' }, { id: 'timeline', name: 'Timeline' }, { id: 'evolution', name: 'Evolution' },
  { id: 'themes', name: 'Themes' }, { id: 'lookback', name: 'Look back' }, { id: 'tell', name: 'Tell' },
];
const LIB: { id: LibView; name: string }[] = [{ id: 'projects', name: 'Projects' }, { id: 'rooms', name: 'Rooms' }, { id: 'people', name: 'People' }, { id: 'blocks', name: 'Everything' }, { id: 'lines', name: 'Throughlines' }];
const MODES: { id: DocMode; name: string }[] = [{ id: 'quiet', name: 'Quiet' }, { id: 'remind', name: 'Remind' }, { id: 'off', name: 'Off' }];
type Pop = null | 'switch' | 'me' | 'add' | 'note' | 'link' | 'view';

export function App({ initialRoute }: { initialRoute: string }) {
  const state = useAppState();
  const [view, setView] = useState<'home' | 'project'>('project');
  const [lib, setLib] = useState<LibView>('projects');
  const [room, setRoom] = useState<string | null>(null);
  const [project, setProject] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(initialRoute === 'review' ? 'lookback' : 'blocks');
  const [zoom, setZoom] = useState<Zoom>(1);
  const [query, setQuery] = useState('');
  const [focus, setFocus] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [thread, setThread] = useState<string | null>(null);
  const [lens, setLens] = useState<LensID>('agent');
  const [sheet, setSheet] = useState<'settings' | 'project' | 'account' | null>(null);
  const [where, setWhere] = useState<Where>({ at: 'explore' });
  const [pop, setPop] = useState<Pop>(null);
  const [draft, setDraft] = useState('');
  const [opts, setOpts] = useState<ViewOptions>(DEFAULT_VIEW);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [dropping, setDropping] = useState(false);
  const [toastText, toast] = useToast();
  const search = useRef<HTMLInputElement>(null);

  const current = project ?? state?.settings.currentProject ?? null;
  const entries = useMemo(() => (state?.entries ?? []).filter(e => e.project === current).sort(byTime), [state?.entries, current]);
  const threads = useMemo(() => findThreads(entries), [entries]);
  const focused = focus ? state?.entries.find(e => e.id === focus) ?? null : null;
  const onboarded = !!state?.settings.onboarded;
  const asks = useMemo(() => questionsFor(entries, { limit: 30 }).length, [entries]);

  // A project with nothing in it yet opens on the library rather than a blank page.
  useEffect(() => {
    if (!state || project !== null) return;
    if (!state.entries.some(e => e.project === state.settings.currentProject) && state.entries.length) setView('home');
  }, [!!state]);

  useEffect(() => ghast.on('route', (r: string) => { if (r === 'review') { setView('project'); setTab('lookback'); } }), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!onboarded) return; // the first run has its own keys
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName);
      if ((e.metaKey || e.ctrlKey) && (e.key === 'f' || e.key === 'k')) { e.preventDefault(); setFocus(null); setTimeout(() => search.current?.focus(), 30); }
      if ((e.metaKey || e.ctrlKey) && e.key === ',') { e.preventDefault(); setSheet('settings'); }
      if (e.key === 'Escape' && pop) { setPop(null); return; }
      if (e.key === 'Escape' && !typing && !focus) setSelected(new Set());
      if (!typing && !focus && !e.metaKey && !e.ctrlKey && e.key >= '1' && e.key <= '6') { setView('project'); setTab(TABS[Number(e.key) - 1].id); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [focus, pop, onboarded]);

  if (!state) return <div className="boot"><Ghost size={44} mood="sleepy" float /></div>;

  const open = (name: string) => { setProject(name); setView('project'); setTab('blocks'); setFocus(null); setSelected(new Set()); setQuery(''); setPop(null); call('saveSettings', { currentProject: name }); };
  const openEntry = (id: string, e?: React.MouseEvent) => {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey)) {
      const next = new Set(selected); next.has(id) ? next.delete(id) : next.add(id); setSelected(next); return;
    }
    if (selected.size) { setSelected(new Set()); }
    setFocus(id);
  };
  const openMenu = (id: string, e: React.MouseEvent) => setMenu({ id, x: e.clientX, y: e.clientY });
  const meta = state.projects.find(p => p.name === current);
  const rooms = roomsOf(state.themes);
  const saveRooms = (next: Room[]) => call('saveThemes', ROOMS_KEY, { groups: next, touched: true });
  const names = state.projects.filter(p => !p.archived).map(p => p.name);
  const focusList = focused ? (focused.project === current && view === 'project' ? entries.filter(e => !isAutomatic(e) || e.id === focused.id) : state.entries.filter(e => e.project === focused.project).sort(byTime)) : [];
  const focusEntries = focused ? (focused.project === current ? entries : state.entries.filter(e => e.project === focused.project).sort(byTime)) : [];
  const focusThread = focused ? threadOf(focused.project === current ? threads : findThreads(focusEntries), focused.id) : null;
  const whys = entries.filter(hasWhy).length;
  const mode = state.settings.mode;
  const set = (patch: Partial<ViewOptions>) => setOpts({ ...opts, ...patch });

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault(); setDropping(false);
    const paths = [...e.dataTransfer.files].map(f => ghast.pathOf(f)).filter(Boolean);
    if (paths.length && current) { const n = await call('importPaths', current, paths); toast(`${n} brought into ${current}`); }
  };
  const onSearch = (v: string) => {
    setQuery(v);
    if (view === 'home') { if (v && lib !== 'blocks') setLib('blocks'); }
    else if (v && tab !== 'blocks' && tab !== 'timeline') setTab('blocks');
  };
  const shuffle = () => {
    const pool = (view === 'home' ? state.entries : entries).filter(e => !isAutomatic(e));
    if (pool.length) setFocus(pool[Math.floor(Math.random() * pool.length)].id);
  };
  const saveDraft = async () => {
    const text = draft.trim();
    if (!text || !current) return;
    if (pop === 'link') await call('addNote', current, { kind: 'link', link: /^https?:/i.test(text) ? text : `https://${text}`, label: text.replace(/^https?:\/\//i, '') });
    else await call('addNote', current, { kind: 'note', body: text });
    setDraft(''); setPop(null); toast(`Kept in ${current}`);
  };
  const menuFor = (e: Entry): (MenuItem | null)[] => [
    { label: 'Open', icon: I.out, run: () => setFocus(e.id) },
    { label: e.favorite ? 'Remove favourite' : 'Favourite', icon: I.star, on: !!e.favorite, run: () => call('update', e.id, { favorite: !e.favorite }) },
    { label: e.pivot ? 'Not a turning point' : 'Turning point', on: !!e.pivot, run: () => call('update', e.id, { pivot: !e.pivot }) },
    null,
    { label: 'Copy for agent', icon: I.agent, run: async () => { await call('copyContext', e.project, [e.id]); toast('Copied for your agent'); } },
    ...(e.imageFile ? [{ label: 'Copy picture', icon: I.copy, run: () => { call('copyImage', e.imageFile); toast('Picture copied'); } }] : []),
    ...(e.imageFile || e.mediaFile ? [{ label: 'Show file', icon: I.folder, run: () => call('reveal', e.mediaFile ?? e.imageFile) }] : []),
    null,
    { label: 'Delete', icon: I.trash, danger: true, run: () => { if (confirm('Delete this capture? Its file is removed too.')) call('remove', [e.id]); } },
  ];
  const menuEntry = menu ? state.entries.find(e => e.id === menu.id) : null;

  // The first run has the window to itself; it ends by opening the project it made. If all that came in
  // was a history, the view shows it, rather than the usual grid that waits for things to have words.
  if (!state.settings.onboarded) return <div className={`app ${state.platform}`}><Onboarding state={state} onDone={(name, everything) => { if (name) open(name); if (everything) setOpts({ ...opts, show: 'auto' }); }} /></div>;

  return (
    <div className={`app ${state.platform}`} onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDropping(true); } }} onDragLeave={e => { if (e.currentTarget === e.target) setDropping(false); }} onDrop={onDrop}>
      <header className="topbar">
        <nav className="tabs">
          {view === 'home'
            ? LIB.map(t => <button key={t.id} className={lib === t.id ? 'on' : ''} onClick={() => { setLib(t.id); setRoom(null); if (t.id === 'people') setWhere({ at: 'explore' }); }}>{t.name}</button>)
            : TABS.map(t => <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.name}{t.id === 'lookback' && asks > 0 && <em>{asks}</em>}</button>)}
        </nav>
        <div className="tools">
          <label className="search"><Icon d={I.search} size={15} /><input ref={search} value={query} placeholder={view === 'home' ? 'Search everything' : `Search ${current}`} onChange={e => onSearch(e.target.value)} />{query && <button className="icon" onClick={() => setQuery('')}><Icon d={I.close} size={11} /></button>}</label>
          <button className="icon" onClick={shuffle} title="Open something at random" aria-label="Random"><Icon d={I.shuffle} /></button>
          <button className={`icon ${pop === 'view' ? 'on' : ''}`} onClick={() => setPop(pop === 'view' ? null : 'view')} title="View" aria-label="View options"><Icon d="M2 4.500h12M4.500 8h7M6.500 11.500h3" /></button>
          {view === 'project' && <button className="icon" onClick={() => setSheet('project')} title="Project settings and sources" aria-label="Project"><Icon d={I.more} /></button>}
        </div>
      </header>

      <main className="main">
        <div className="crumb">
          <h1>
            <button onClick={() => setView('home')}>Ghast</button><i>/</i>
            {view === 'home' ? <span>Library</span> : <>
              {tab === 'blocks' ? <span>{current}</span> : <><button onClick={() => setTab('blocks')}>{current}</button><i>/</i><span>{TABS.find(t => t.id === tab)!.name}</span></>}
            </>}
          </h1>
          {view === 'project' && <span className="sub">{entries.length ? `${entries.length} blocks · ${whys} with a why` : 'Empty'}</span>}
        </div>
        {view === 'home' ? <div className="content" key={'lib' + lib}><Home state={state} where={where} go={setWhere} onAccount={() => setSheet('account')} view={lib} setView={setLib} rooms={rooms} saveRooms={saveRooms} room={room} setRoom={setRoom} toast={toast} entries={state.entries} projects={state.projects} query={query} opts={opts} onProject={open} onOpen={openEntry} onMenu={openMenu} /></div> : current && meta && (
          <div className="content" key={current + tab}>
            {tab === 'blocks' && <Blocks meta={meta} entries={entries} threads={threads} saved={state.themes[current]} view={opts} query={query} selected={selected} onOpen={openEntry} onMenu={openMenu}
              onThemes={() => setTab('themes')} onSources={() => setSheet('project')} onAdd={w => { setDraft(''); setPop(w); }} gesture={state.gesture} />}
            {tab === 'timeline' && <Timeline entries={entries} zoom={zoom} setZoom={setZoom} query={query} selected={selected} onOpen={openEntry} gesture={state.gesture} />}
            {tab === 'evolution' && <Evolution threads={threads} active={thread} setActive={setThread} onOpen={id => setFocus(id)} />}
            {tab === 'themes' && <Themes project={current} entries={entries} saved={state.themes[current]} onOpen={openEntry} />}
            {tab === 'lookback' && <LookBack entries={entries} onOpen={id => setFocus(id)} toast={toast} />}
            {tab === 'tell' && <Tell project={current} entries={entries} onOpen={id => setFocus(id)} toast={toast} lens={lens} setLens={setLens} />}
          </div>
        )}
      </main>

      {pop && <div className="pop-scrim" onMouseDown={() => setPop(null)} />}

      <nav className="dock">
        <button className={`tile lib ${view === 'home' ? 'on' : ''}`} onClick={() => { setView('home'); setPop(null); }}><Ghost size={22} /><span>Library</span></button>
        <button className={`tile proj ${view === 'project' ? 'on' : ''}`} onClick={() => setPop(pop === 'switch' ? null : 'switch')} title="Switch project"><Icon d={I.folder} size={20} /><span>{current ?? 'Project'}</span></button>
        <i className="gap" />
        <button className="round" onClick={() => { setView('project'); setTab('lookback'); setPop(null); }} title="Look back" aria-label="Look back"><Icon d={I.inbox} size={18} />{asks > 0 && <em>{asks}</em>}</button>
        <button className={`round me ${pop === 'me' ? 'on' : ''}`} onClick={() => setPop(pop === 'me' ? null : 'me')} title="Ghast" aria-label="Settings"><Icon d={I.gear} size={18} /><i className={`dot ${mode}`} /></button>
      </nav>
      {pop === 'switch' && (
        <div className="pop switcher">
          <label className="f-label">Projects</label>
          <div className="side-list">
            {state.projects.filter(p => !p.archived).map(p => {
              const n = state.entries.reduce((c, e) => c + (e.project === p.name ? 1 : 0), 0);
              return <button key={p.name} className={`side-item pop-row ${p.name === current ? 'on' : ''}`} onClick={() => open(p.name)}><span>{p.name}</span>{p.name === state.settings.currentProject && <i className="live" title="New captures land here" />}<em>{n || ''}</em></button>;
            })}
          </div>
          <input className="side-new" placeholder="New project…" onKeyDown={e => { if (e.key === 'Enter') { const v = (e.target as HTMLInputElement).value.trim(); if (v) { call('createProject', v); open(v); } } }} />
        </div>
      )}
      {pop === 'me' && (
        <div className="pop me-menu">
          <div className="me-card"><Ghost size={40} mood={mode === 'off' ? 'sleepy' : 'happy'} /><div><b>Ghast</b><span>{mode === 'quiet' ? 'Documenting quietly' : mode === 'remind' ? 'Documenting, with reminders' : 'Automatic capture is off'}</span></div></div>
          <div className="pop-line"><span>Documenting</span><div className="seg">{MODES.map(m => <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => call('saveSettings', { mode: m.id })}>{m.name}</button>)}</div></div>
          <div className="pop-line"><span>Theme</span><div className="seg">{(['light', 'dark', 'system'] as const).map(a => <button key={a} className={state.settings.appearance === a ? 'on' : ''} onClick={() => call('saveSettings', { appearance: a })}>{a[0].toUpperCase() + a.slice(1)}</button>)}</div></div>
          <hr />
          {state.account
            ? <><button className="pop-row" onClick={() => { setWhere({ at: 'person', handle: state.account!.handle }); setLib('people'); setView('home'); setPop(null); }}><Icon d={I.out} size={14} /><span>@{state.account.handle}</span><em>{state.account.url.replace(/^https?:\/\//, '')}</em></button>
                <button className="pop-row" onClick={async () => { await call('signOut'); setPop(null); toast('Signed out'); }}><Icon d={I.close} size={14} /><span>Sign out</span></button></>
            : <button className="pop-row" onClick={() => { setSheet('account'); setPop(null); }}><Icon d={I.out} size={14} /><span>Sign in to share rooms</span></button>}
          <hr />
          <button className="pop-row" onClick={() => { setSheet('settings'); setPop(null); }}><Icon d={I.gear} size={14} /><span>Settings</span><kbd>{state.platform === 'darwin' ? '⌘,' : 'Ctrl ,'}</kbd></button>
          {meta && <button className="pop-row" onClick={() => { setSheet('project'); setPop(null); }}><Icon d={I.git} size={14} /><span>Sources for {current}</span></button>}
          <button className="pop-row" onClick={() => { setView('project'); setTab('tell'); setPop(null); }}><Icon d={I.agent} size={14} /><span>Hand off to your agent</span></button>
        </div>
      )}
      {pop === 'view' && (
        <div className="pop view-menu">
          <label className="f-label">View</label>
          <div className="seg wide">{([['grid', 'Grid'], ['mood', 'Moodboard'], ['list', 'List']] as const).map(([id, name]) => <button key={id} className={opts.layout === id ? 'on' : ''} onClick={() => set({ layout: id })}>{name}</button>)}</div>
          <label className="f-label">Sort by</label>
          {([['new', 'Newest first'], ['old', 'Oldest first']] as const).map(([id, name]) => <button key={id} className={`pop-row radio ${opts.sort === id ? 'on' : ''}`} onClick={() => set({ sort: id })}><span>{name}</span></button>)}
          <label className="f-label">Show</label>
          {([['all', 'Everything you kept'], ['key', 'Key moments'], ['nowhy', 'No why yet'], ['fav', 'Favourites'], ['auto', 'Automatic captures too']] as const).map(([id, name]) => <button key={id} className={`pop-row radio ${opts.show === id ? 'on' : ''}`} onClick={() => set({ show: id })}><span>{name}</span></button>)}
          <hr />
          <button className={`pop-row check ${opts.whys ? 'on' : ''}`} onClick={() => set({ whys: !opts.whys })}><span>Your whys under each block</span></button>
        </div>
      )}

      <div className="fab-wrap">
        {pop === 'add' && (
          <div className="pop add">
            <button className="pop-row" onClick={() => { setPop(null); call('shoot'); }}><Icon d={I.camera} size={15} /><span>Capture an area</span><kbd>{state.gesture}</kbd></button>
            <button className="pop-row" onClick={() => { setPop(null); call('record'); }}><Icon d={I.rec} size={15} /><span>Record an area</span></button>
            <hr />
            <button className="pop-row" onClick={() => { setDraft(''); setPop('note'); }}><Icon d={I.note} size={15} /><span>Write a note</span></button>
            <button className="pop-row" onClick={() => { setDraft(''); setPop('link'); }}><Icon d={I.link} size={15} /><span>Paste a link</span></button>
            <button className="pop-row" onClick={async () => { setPop(null); if (current) { const n = await call('pickFiles', current); if (n) toast(`${n} brought in`); } }}><Icon d={I.clip} size={15} /><span>Add files</span></button>
          </div>
        )}
        {(pop === 'note' || pop === 'link') && (
          <div className="pop add compose">
            {pop === 'note'
              ? <textarea autoFocus rows={4} placeholder="A note, in your words." value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) saveDraft(); }} />
              : <input autoFocus placeholder="https://" value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') saveDraft(); }} />}
            <div className="row"><span className="quiet small">Into {current}</span><button className="btn primary" disabled={!draft.trim()} onClick={saveDraft}>Keep</button></div>
          </div>
        )}
        <button className={`fab ${pop === 'add' || pop === 'note' || pop === 'link' ? 'on' : ''}`} onClick={() => setPop(pop === 'add' || pop === 'note' || pop === 'link' ? null : 'add')} aria-label="Add" title="Add"><Icon d={I.plus} size={22} /></button>
      </div>

      {selected.size > 0 && (
        <div className="selbar">
          <b>{selected.size} selected</b>
          <button onClick={async () => { await call('copyContext', current, [...selected]); toast(`${selected.size} copied for your agent`); }}><Icon d={I.agent} />Copy for agent</button>
          <button onClick={() => { for (const id of selected) call('update', id, { favorite: true }); setSelected(new Set()); }}><Icon d={I.star} />Favourite</button>
          <select value="" onChange={async e => { const to = e.target.value; if (to) { await call('move', [...selected], to); toast(`${selected.size} moved to ${to}`); setSelected(new Set()); } }}>
            <option value="">Move to…</option>{names.filter(n => n !== current).map(n => <option key={n}>{n}</option>)}
          </select>
          <button onClick={() => { if (confirm(`Delete ${selected.size} captures?`)) { call('remove', [...selected]); setSelected(new Set()); } }}><Icon d={I.trash} />Delete</button>
          <button className="icon" onClick={() => setSelected(new Set())}><Icon d={I.close} /></button>
        </div>
      )}

      {focused && <Focus entry={focused} list={focusList} thread={focusThread} all={state.entries} board={reconcileBoard(state.themes[focused.project], focusEntries)} projects={names} rooms={rooms} saveRooms={saveRooms}
        onRoom={id => { setRoom(id); setLib('rooms'); setView('home'); setFocus(null); }}
        onClose={() => setFocus(null)} onGo={setFocus} toast={toast}
        onProject={name => { open(name); }}
        onThemes={() => { if (focused.project !== current) open(focused.project); setTab('themes'); setView('project'); setFocus(null); }}
        onEvolution={id => { if (focused.project !== current) open(focused.project); setThread(id); setTab('evolution'); setView('project'); setFocus(null); }} />}
      {menu && menuEntry && <ContextMenu at={menu} items={menuFor(menuEntry)} onClose={() => setMenu(null)} />}
      {sheet === 'settings' && <SettingsSheet state={state} onClose={() => setSheet(null)} toast={toast} />}
      {sheet === 'account' && <AccountSheet state={state} onClose={() => setSheet(null)} toast={toast} />}
      {sheet === 'project' && meta && <ProjectSheet key={meta.name} project={meta} state={state} count={entries.length} onClose={() => setSheet(null)} toast={toast} />}
      {dropping && <div className="dropzone"><div>Drop to bring into <b>{current}</b></div></div>}
      {toastText && <div className="toast">{toastText}</div>}
    </div>
  );
}
