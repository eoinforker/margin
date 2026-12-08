import { useEffect, useMemo, useRef, useState } from 'react';
import { Zoom, threadOf, threads as findThreads } from '../core/sense';
import { LensID } from '../core/story';
import { byTime, hasWhy, isAutomatic } from '../core/types';
import { call, ghast, useAppState } from './api';
import { Focus, Ghost, Icon, I, Mark, Mood, Prop, useToast } from './parts';
import { Evolution } from './views/evolution';
import { Home } from './views/home';
import { LookBack } from './views/lookback';
import { Onboarding, ProjectSheet, SettingsSheet } from './views/sheets';
import { Tell } from './views/tell';
import { Themes } from './views/themes';
import { Timeline } from './views/timeline';

type Tab = 'timeline' | 'evolution' | 'themes' | 'lookback' | 'tell';
const TABS: { id: Tab; name: string }[] = [
  { id: 'timeline', name: 'Timeline' }, { id: 'evolution', name: 'Evolution' }, { id: 'themes', name: 'Themes' },
  { id: 'lookback', name: 'Look back' }, { id: 'tell', name: 'Tell' },
];

const BANNER: Record<Tab, { title: string; line: string; mood: Mood; prop: Prop }> = {
  timeline: { title: 'Timeline', line: 'Everything you kept, in order. Zoom out to see the shape of it.', mood: 'happy', prop: 'camera' },
  evolution: { title: 'Evolution', line: 'How one thing changed. Wipe between versions or follow a detail.', mood: 'curious', prop: 'glass' },
  themes: { title: 'Themes', line: 'I made a first sort. Drag things around until it means something.', mood: 'happy', prop: 'cards' },
  lookback: { title: 'Look back', line: 'A few short questions about what you made. Your words, not mine.', mood: 'curious', prop: 'pencil' },
  tell: { title: 'Tell', line: 'One archive, cut for whoever is listening. Start with your agent.', mood: 'proud', prop: 'megaphone' },
};

export function App({ initialRoute }: { initialRoute: string }) {
  const state = useAppState();
  const [view, setView] = useState<'home' | 'project'>('project');
  const [project, setProject] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(initialRoute === 'review' ? 'lookback' : 'timeline');
  const [zoom, setZoom] = useState<Zoom>(1);
  const [query, setQuery] = useState('');
  const [focus, setFocus] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [thread, setThread] = useState<string | null>(null);
  const [lens, setLens] = useState<LensID>('agent');
  const [sheet, setSheet] = useState<'settings' | 'project' | null>(null);
  const [adding, setAdding] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [toastText, toast] = useToast();
  const search = useRef<HTMLInputElement>(null);

  const current = project ?? state?.settings.currentProject ?? null;
  const entries = useMemo(() => (state?.entries ?? []).filter(e => e.project === current).sort(byTime), [state?.entries, current]);
  const threads = useMemo(() => findThreads(entries), [entries]);
  const focused = focus ? state?.entries.find(e => e.id === focus) ?? null : null;

  // A project with nothing in it yet opens on the examples' home rather than a blank page.
  useEffect(() => {
    if (!state || project !== null) return;
    if (!state.entries.some(e => e.project === state.settings.currentProject) && state.entries.length) setView('home');
  }, [!!state]);

  useEffect(() => ghast.on('route', (r: string) => { if (r === 'review') { setView('project'); setTab('lookback'); } }), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName);
      if ((e.metaKey || e.ctrlKey) && e.key === 'f') { e.preventDefault(); setView('project'); setTab('timeline'); setTimeout(() => search.current?.focus(), 30); }
      if ((e.metaKey || e.ctrlKey) && e.key === ',') { e.preventDefault(); setSheet('settings'); }
      if (e.key === 'Escape' && !typing && !focus) setSelected(new Set());
      if (!typing && !focus && !e.metaKey && !e.ctrlKey && e.key >= '1' && e.key <= '5') { setView('project'); setTab(TABS[Number(e.key) - 1].id); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [focus]);

  if (!state) return <div className="boot"><Ghost size={120} mood="sleepy" /></div>;

  const open = (name: string) => { setProject(name); setView('project'); setFocus(null); setSelected(new Set()); setQuery(''); call('saveSettings', { currentProject: name }); };
  const openEntry = (id: string, e?: React.MouseEvent) => {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey)) {
      const next = new Set(selected); next.has(id) ? next.delete(id) : next.add(id); setSelected(next); return;
    }
    if (selected.size) { setSelected(new Set()); }
    setFocus(id);
  };
  const meta = state.projects.find(p => p.name === current);
  const focusList = focused ? (focused.project === current ? entries.filter(e => !isAutomatic(e) || e.id === focused.id || zoom === 0) : state.entries.filter(e => e.project === focused.project).sort(byTime)) : [];
  const focusThread = focused ? threadOf(focused.project === current ? threads : findThreads(state.entries.filter(e => e.project === focused.project)), focused.id) : null;
  const whys = entries.filter(hasWhy).length;

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault(); setDropping(false);
    const paths = [...e.dataTransfer.files].map(f => ghast.pathOf(f)).filter(Boolean);
    if (paths.length && current) { const n = await call('importPaths', current, paths); toast(`${n} brought into ${current}`); }
  };

  return (
    <div className={`app ${state.platform}`} onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDropping(true); } }} onDragLeave={e => { if (e.currentTarget === e.target) setDropping(false); }} onDrop={onDrop}>
      <aside className="sidebar">
        <div className="brand"><Ghost size={40} float={false} /><span>ghast</span></div>
        <button className={`side-item ${view === 'home' ? 'on' : ''}`} onClick={() => setView('home')}>All projects</button>
        <div className="side-label">Projects</div>
        <div className="side-list">
          {state.projects.filter(p => !p.archived).map(p => {
            const n = state.entries.reduce((c, e) => c + (e.project === p.name ? 1 : 0), 0);
            return (
              <button key={p.name} className={`side-item ${view === 'project' && p.name === current ? 'on' : ''}`} onClick={() => open(p.name)}
                onDragOver={e => { if (selected.size) e.preventDefault(); }} onDrop={async () => { if (selected.size) { await call('move', [...selected], p.name); toast(`${selected.size} moved to ${p.name}`); setSelected(new Set()); } }}>
                <span>{p.name}</span>{p.name === state.settings.currentProject && <i className="live" title="New captures land here" />}<em>{n || ''}</em>
              </button>
            );
          })}
          {adding ? <input className="side-new" autoFocus placeholder="Project name" onBlur={() => setAdding(false)}
            onKeyDown={e => { if (e.key === 'Enter') { const v = (e.target as HTMLInputElement).value.trim(); if (v) { call('createProject', v); open(v); } setAdding(false); } if (e.key === 'Escape') setAdding(false); }} />
            : <button className="side-item add" onClick={() => setAdding(true)}><Icon d={I.plus} size={12} />New project</button>}
        </div>
        <div className="side-foot">
          <button className="capture" onClick={() => call('shoot')}><Icon d={I.camera} />Capture<kbd>{state.gesture}</kbd></button>
          <div className="mode-line">
            <span className={`dot ${state.settings.mode}`} />
            {state.settings.mode === 'quiet' ? 'Documenting quietly' : state.settings.mode === 'remind' ? 'Documenting, with reminders' : 'Automatic capture is off'}
            <button className="icon" onClick={() => setSheet('settings')} aria-label="Settings" title="Settings"><Icon d={I.gear} /></button>
          </div>
        </div>
      </aside>

      <main className="main">
        {view === 'home' ? <Home entries={state.entries} projects={state.projects} onProject={open} onOpen={id => setFocus(id)} /> : current && (
          <>
            <header className="topbar">
              <button className="proj-title" onClick={() => setSheet('project')} title="Project settings and sources">
                <h1>{current}</h1>
                <span className="sub">{entries.length ? `${entries.length} moments · ${whys} with a why` : 'Empty'}{meta?.repo ? ' · git' : ''}{meta?.folders?.length ? ' · folder' : ''}</span>
              </button>
              <nav className="tabs">{TABS.map(t => <button key={t.id} data-t={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}><i className="tab-dot" />{t.name}</button>)}</nav>
              <label className="search"><Icon d={I.search} size={14} /><input ref={search} value={query} placeholder="Search" onChange={e => { setQuery(e.target.value); if (tab !== 'timeline') setTab('timeline'); }} />{query && <button className="icon" onClick={() => setQuery('')}><Icon d={I.close} size={11} /></button>}</label>
            </header>
            {entries.length > 0 && <div className={`banner t-${tab}`} key={'b' + tab}>
              <div><b>{BANNER[tab].title}</b><span>{BANNER[tab].line}</span></div>
              <Ghost size={124} mood={BANNER[tab].mood} prop={BANNER[tab].prop} />
            </div>}
            <div className={`content t-${tab}`} key={current + tab}>
              {tab === 'timeline' && <Timeline entries={entries} zoom={zoom} setZoom={setZoom} query={query} selected={selected} onOpen={openEntry} gesture={state.gesture} />}
              {tab === 'evolution' && <Evolution threads={threads} active={thread} setActive={setThread} onOpen={id => setFocus(id)} />}
              {tab === 'themes' && <Themes project={current} entries={entries} saved={state.themes[current]} onOpen={openEntry} />}
              {tab === 'lookback' && <LookBack entries={entries} onOpen={id => setFocus(id)} toast={toast} />}
              {tab === 'tell' && <Tell project={current} entries={entries} onOpen={id => setFocus(id)} toast={toast} lens={lens} setLens={setLens} />}
            </div>
          </>
        )}
      </main>

      {selected.size > 0 && (
        <div className="selbar">
          <b>{selected.size} selected</b>
          <button onClick={async () => { await call('copyContext', current, [...selected]); toast(`${selected.size} copied for your agent`); }}><Icon d={I.agent} />Copy for agent</button>
          <button onClick={() => { for (const id of selected) call('update', id, { favorite: true }); setSelected(new Set()); }}><Icon d={I.star} />Favourite</button>
          <button onClick={() => { if (confirm(`Delete ${selected.size} captures?`)) { call('remove', [...selected]); setSelected(new Set()); } }}><Icon d={I.trash} />Delete</button>
          <span className="quiet">Drag onto a project to move</span>
          <button className="icon" onClick={() => setSelected(new Set())}><Icon d={I.close} /></button>
        </div>
      )}

      {focused && <Focus entry={focused} list={focusList} thread={focusThread} onClose={() => setFocus(null)} onGo={setFocus} toast={toast}
        onEvolution={id => { if (focused.project !== current) open(focused.project); setThread(id); setTab('evolution'); setView('project'); setFocus(null); }} />}
      {sheet === 'settings' && <SettingsSheet state={state} onClose={() => setSheet(null)} toast={toast} />}
      {sheet === 'project' && meta && <ProjectSheet key={meta.name} project={meta} state={state} count={entries.length} onClose={() => setSheet(null)} toast={toast} />}
      {!state.settings.onboarded && <Onboarding state={state} onDone={() => {}} />}
      {dropping && <div className="dropzone"><div>Drop to bring into <b>{current}</b></div></div>}
      {toastText && <div className="toast">{toastText}</div>}
    </div>
  );
}
