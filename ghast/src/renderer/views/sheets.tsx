import { useEffect, useState } from 'react';
import { ProjectMeta, Settings } from '../../core/types';
import { AppState, call } from '../api';
import { Ghost, Icon, I, Mark } from '../parts';

function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, []);
  return (
    <div className="scrim" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <header><h2>{title}</h2><button className="icon" onClick={onClose} aria-label="Close"><Icon d={I.close} /></button></header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

const Row = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="set-row"><div><b>{label}</b>{hint && <p>{hint}</p>}</div><div className="ctl">{children}</div></div>
);

const Toggle = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => (
  <button className={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => set(!on)}><i /></button>
);

const MODES: { id: Settings['mode']; name: string; text: string }[] = [
  { id: 'quiet', name: 'Quiet', text: 'Ghast captures for you and never interrupts. One look-back a week.' },
  { id: 'remind', name: 'Remind', text: 'The same, and it asks “Capture this step?” a couple of times a day at most. It backs off when you ignore it.' },
  { id: 'off', name: 'Off', text: 'Only what you capture yourself. Nothing automatic.' },
];

export function ModePicker({ mode, set }: { mode: Settings['mode']; set: (m: Settings['mode']) => void }) {
  return <div className="modes">{MODES.map(m => <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => set(m.id)}><b>{m.name}</b><span>{m.text}</span></button>)}</div>;
}

export function SettingsSheet({ state, onClose, toast }: { state: AppState; onClose: () => void; toast: (t: string) => void }) {
  const s = state.settings;
  const save = (patch: Partial<Settings>) => call('saveSettings', patch);
  const [key, setKey] = useState(s.ai.key ?? '');
  const [figma, setFigma] = useState(s.figmaToken ?? '');
  const [apps, setApps] = useState(s.workApps.join(', '));
  const mac = state.platform === 'darwin';
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <Sheet title="Settings" onClose={onClose} wide>
      <h3>Documenting</h3>
      <ModePicker mode={s.mode} set={mode => save({ mode })} />
      <Row label="Pick up my screenshots" hint={`Anything you take with ${mac ? '⇧⌘4 or ⇧⌘5' : 'Win+Shift+S or PrtSc'} lands in the current project on its own. The habit you already have is enough.`}><Toggle on={s.watchScreenshots} set={v => save({ watchScreenshots: v })} /></Row>
      <Row label="Automatic capture every" hint="Only while one of your design tools is in front and you’re at the keyboard. A picture that looks like the last one is thrown away.">
        <select value={s.autoMinutes} onChange={e => save({ autoMinutes: Number(e.target.value) })}>{[5, 10, 15, 30].map(m => <option key={m} value={m}>{m} minutes</option>)}</select>
      </Row>
      <Row label="Design tools" hint="Automatic capture and reminders only happen in these. Matched in the app’s name.">
        <input className="wide" value={apps} onChange={e => setApps(e.target.value)} onBlur={() => save({ workApps: apps.split(',').map(a => a.trim()).filter(Boolean) })} />
      </Row>
      {s.mode === 'remind' && <Row label="Reminders a day, at most" hint="Each one you let go doubles the wait before the next.">
        <select value={s.nudgeDailyLimit} onChange={e => save({ nudgeDailyLimit: Number(e.target.value) })}>{[1, 2, 3].map(n => <option key={n}>{n}</option>)}</select>
      </Row>}
      <Row label="Weekly look-back" hint="Once a week Ghast shows what you made and asks a few short questions. That’s where the whys get written, not in the middle of your work.">
        <Toggle on={s.weeklyReview} set={v => save({ weeklyReview: v })} />
        {s.weeklyReview && <><select value={s.reviewDay} onChange={e => save({ reviewDay: Number(e.target.value) })}>{days.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
          <select value={s.reviewHour} onChange={e => save({ reviewHour: Number(e.target.value) })}>{[9, 12, 15, 16, 17, 18].map(h => <option key={h} value={h}>{h}:00</option>)}</select></>}
      </Row>

      <h3>Capturing</h3>
      <Row label={`Double-tap ${mac ? '⌘' : 'Ctrl'} to capture`} hint={state.doubleTap ? 'On. Select something first and Ghast keeps it as what it is.' : mac ? `Needs Accessibility access (System Settings → Privacy & Security). Until then, ${state.shortcut} does the same.` : `Not available right now. ${state.shortcut} does the same.`}><Toggle on={s.doubleTap} set={v => save({ doubleTap: v })} /></Row>
      <Row label="Ask for the why after a capture" hint="A one-line field on the card. Off: the card just confirms, and you add reasons in the look-back."><Toggle on={s.askWhy} set={v => save({ askWhy: v })} /></Row>
      {mac && !state.screenAccess && <Row label="Screen Recording access" hint="Needed for area captures, recordings and automatic capture."><button className="btn" onClick={() => call('openScreenSettings')}>Open System Settings</button></Row>}

      <h3>Appearance</h3>
      <Row label="Theme"><div className="seg">{(['system', 'light', 'dark'] as const).map(a => <button key={a} className={s.appearance === a ? 'on' : ''} onClick={() => save({ appearance: a })}>{a[0].toUpperCase() + a.slice(1)}</button>)}</div></Row>

      <h3>Intelligence <span className="opt">optional</span></h3>
      <p className="set-note">With your own key, Ghast adds a factual line to each capture (“Checkout screen with three plan cards”) so it’s easier to find and group. It describes what it sees. It never writes a reason, and nothing in Ghast needs it.</p>
      <Row label="Provider"><div className="seg">{(['none', 'anthropic', 'gemini'] as const).map(p => <button key={p} className={s.ai.provider === p ? 'on' : ''} onClick={() => save({ ai: { ...s.ai, provider: p, key: p === s.ai.provider ? s.ai.key : '' } })}>{p === 'none' ? 'Off' : p === 'anthropic' ? 'Claude' : 'Gemini'}</button>)}</div></Row>
      {s.ai.provider !== 'none' && <Row label="API key" hint="Stored on this computer, in Ghast’s settings file."><input className="wide" type="password" value={key} placeholder={s.ai.provider === 'anthropic' ? 'sk-ant-…' : 'AIza…'} onChange={e => setKey(e.target.value)} onBlur={() => save({ ai: { ...s.ai, key: key.trim() } })} /></Row>}

      <h3>Archive</h3>
      <Row label="Where it lives" hint={state.archivePath}><button className="btn" onClick={() => call('openPath', state.archivePath)}>Open folder</button></Row>
      <Row label="Coming from Margin?" hint="Bring a Margin archive over as it is. Nothing in the original is changed."><button className="btn" onClick={async () => { const r = await call('importMargin'); if (r?.error) toast(r.error); else if (r) toast(`${r.added} moments brought over`); }}>Bring it in…</button></Row>
      <Row label="Figma token" hint="Only for pulling a file’s named versions into a project. A personal access token with file read access."><input className="wide" type="password" value={figma} onChange={e => setFigma(e.target.value)} onBlur={() => save({ figmaToken: figma.trim() || undefined })} /></Row>
      <p className="set-foot"><Mark size={12} /> Ghast {state.version} · your archive never leaves this computer unless you hand it off.</p>
    </Sheet>
  );
}

export function ProjectSheet({ project, state, onClose, toast, count }: { project: ProjectMeta; state: AppState; onClose: () => void; toast: (t: string) => void; count: number }) {
  const [name, setName] = useState(project.name);
  const [about, setAbout] = useState(project.about ?? '');
  const [figma, setFigma] = useState(project.figmaFile ?? '');
  const [busy, setBusy] = useState('');
  const up = (patch: Partial<ProjectMeta>) => call('updateProject', project.name, patch);
  const report = (r: any, what: string) => { setBusy(''); if (!r) return; toast(r.error ? r.error : r.added ? `${r.added} ${what} brought in` : 'Nothing new'); };

  return (
    <Sheet title="Project" onClose={onClose} wide>
      <input className="p-title" value={name} onChange={e => setName(e.target.value)} onBlur={() => name.trim() && name !== project.name && up({ name: name.trim() })} />
      <textarea className="p-about" rows={3} placeholder="What is this project, in your words? Goes to your agent with every handoff." value={about} onChange={e => setAbout(e.target.value)} onBlur={() => about !== (project.about ?? '') && up({ about })} />

      <h3>Let it document itself</h3>
      <p className="set-note">Most of a project’s history already exists somewhere. Point Ghast at it and those moments come in on their own, dated when they happened. Nothing to remember.</p>
      <Row label="Repository" hint={project.repo ?? 'Each commit becomes a moment: its message, what changed, and a way back to that exact version.'}>
        {project.repo && <button className="btn" disabled={!!busy} onClick={async () => { setBusy('git'); report({ added: await call('pullGit', project.name) }, 'commits'); }}>Pull now</button>}
        <button className="btn" disabled={!!busy} onClick={async () => { setBusy('git'); report(await call('pickRepo', project.name), 'commits'); }}>{project.repo ? 'Change…' : 'Choose…'}</button>
        {project.repo && <button className="btn quiet" onClick={() => up({ repo: undefined })}>Remove</button>}
      </Row>
      <Row label="Followed folders" hint={(project.folders ?? []).length ? (project.folders ?? []).join('\n') : 'An exports or renders folder. Everything in it comes in, and anything saved there later follows.'}>
        <button className="btn" disabled={!!busy} onClick={async () => { setBusy('dir'); report(await call('pickWatchFolder', project.name), 'files'); }}>Add folder…</button>
        {!!(project.folders ?? []).length && <button className="btn quiet" onClick={() => up({ folders: [] })}>Stop following</button>}
      </Row>
      <Row label="Figma file" hint={state.settings.figmaToken ? 'The versions you named in Figma’s history become moments.' : 'Add a Figma token in Settings to pull a file’s named versions.'}>
        <input className="wide" placeholder="https://www.figma.com/design/…" value={figma} onChange={e => setFigma(e.target.value)} onBlur={() => figma !== (project.figmaFile ?? '') && up({ figmaFile: figma.trim() || undefined })} />
        {project.figmaFile && state.settings.figmaToken && <button className="btn" disabled={!!busy} onClick={async () => { setBusy('figma'); report(await call('pullFigma', project.name), 'versions'); }}>Pull</button>}
      </Row>
      <Row label="Bring files in" hint="Pictures, recordings, notes and HTML files come in as themselves, dated when they were made. Or drop them on the window."><button className="btn" onClick={async () => { const n = await call('pickFiles', project.name); if (n) toast(`${n} brought in`); }}>Choose files…</button></Row>

      <h3>Danger</h3>
      <Row label="Delete this project" hint={`${count} moments and their files. This can’t be undone.`}><button className="btn danger" onClick={() => { if (confirm(`Delete “${project.name}” and its ${count} moments? This can’t be undone.`)) { call('removeProject', project.name); onClose(); } }}>Delete project</button></Row>
    </Sheet>
  );
}

/** Signing in to a Ghast service. Until you do, nothing leaves this computer. */
export function AccountSheet({ state, onClose, toast }: { state: AppState; onClose: () => void; toast: (t: string) => void }) {
  const [mode, setMode] = useState<'in' | 'new'>('in');
  const [url, setUrl] = useState(state.serviceURL);
  const [handle, setHandle] = useState(''); const [email, setEmail] = useState(''); const [name, setName] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const go = async () => {
    setBusy(true); setError('');
    const r = mode === 'new' ? await call('signUp', url, handle, email, password, name) : await call('signIn', url, handle || email, password);
    setBusy(false);
    if (r?.error) { setError(r.error); return; }
    toast(`Signed in as @${r.handle}`); onClose();
  };
  const ready = url.trim() && password.length >= 8 && (mode === 'new' ? handle.trim() && email.trim() : (handle.trim() || email.trim()));
  return (
    <Sheet title="Ghast account" onClose={onClose}>
      <div className="seg wide"><button className={mode === 'in' ? 'on' : ''} onClick={() => setMode('in')}>Sign in</button><button className={mode === 'new' ? 'on' : ''} onClick={() => setMode('new')}>Create an account</button></div>
      <p className="set-note">An account is only for the rooms you choose to make public, and for following other people’s. Everything else stays on this computer.</p>
      <form className="acct" onSubmit={e => { e.preventDefault(); if (ready && !busy) go(); }}>
        <label>Service address<input className="wide" value={url} placeholder="ghast.example.com" onChange={e => setUrl(e.target.value)} spellCheck={false} /></label>
        {mode === 'new' && <label>Name<input className="wide" value={name} placeholder="How you want to appear" onChange={e => setName(e.target.value)} /></label>}
        <label>{mode === 'new' ? 'Handle' : 'Handle or email'}<input className="wide" value={handle} placeholder={mode === 'new' ? 'letters, numbers, dashes' : ''} onChange={e => setHandle(e.target.value)} spellCheck={false} autoCapitalize="off" /></label>
        {mode === 'new' && <label>Email<input className="wide" type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>}
        <label>Password<input className="wide" type="password" value={password} placeholder={mode === 'new' ? 'At least 8 characters' : ''} onChange={e => setPassword(e.target.value)} /></label>
        {error && <p className="acct-error">{error}</p>}
        <div className="row"><button className="btn primary" disabled={!ready || busy}>{busy ? 'One moment…' : mode === 'new' ? 'Create account' : 'Sign in'}</button></div>
      </form>
    </Sheet>
  );
}

export function Onboarding({ state, onDone }: { state: AppState; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const s = state.settings;
  const mac = state.platform === 'darwin';
  const save = (patch: Partial<Settings>) => call('saveSettings', patch);
  const steps = [
    <>
      <h1>Your design process, <em>kept as it happens.</em></h1>
      <p>Ghast stays out of your way and keeps the steps of a design as they happen: the frames, the pages, the builds, and your reasons. So later you can see how it got here, hand it to your agent, or tell the story.</p>
      <div className="ob-key"><kbd>{mac ? '⌘' : 'Ctrl'}</kbd><kbd>{mac ? '⌘' : 'Ctrl'}</kbd><span>Double-tap to keep what you’re looking at. Select a frame, some text or a link first and Ghast keeps it as what it is, with the way back to it.</span></div>
    </>,
    <>
      <h1>Mostly, <em>it documents itself.</em></h1>
      <p>Nobody remembers to document for long, so Ghast doesn’t rely on it. It takes a quiet picture when your design moves on, picks up the screenshots you already take, and can read a project’s git history or an exports folder.</p>
      <ModePicker mode={s.mode} set={mode => save({ mode })} />
      <label className="ob-check"><input type="checkbox" checked={s.watchScreenshots} onChange={e => save({ watchScreenshots: e.target.checked })} /> Pick up the screenshots I take with {mac ? '⇧⌘4' : 'Win+Shift+S'}</label>
    </>,
    <>
      <h1>The thinking <em>stays yours.</em></h1>
      <p>Ghast never writes your reasons. Once a week it shows you what you made and asks a few short questions; that’s where the whys get written. When you’re ready to tell it, the same archive can be cut for your agent, your team or a case study.</p>
      {mac && <ul className="ob-perms">
        <li><b>Accessibility</b> lets the double-tap work in any app. Without it, use {state.shortcut}.</li>
        <li><b>Screen Recording</b> lets Ghast capture areas and take its quiet pictures. macOS asks the first time.</li>
      </ul>}
      <p className="quiet">Two example projects are here to explore. Everything stays on this computer.</p>
    </>,
  ];
  return (
    <div className="scrim ob">
      <div className="sheet onboarding">
        <div className="ob-mark"><Mark size={20} /><span>Ghast</span></div>
        <div className={`ob-ghost s${step}`} key={'g' + step}><Ghost size={148} mood={(['happy', 'sleepy', 'curious'] as const)[step]} /></div>
        <div className="ob-step" key={step}>{steps[step]}</div>
        <footer>
          <div className="pips">{steps.map((_, i) => <i key={i} className={i === step ? 'on' : ''} />)}</div>
          {step > 0 && <button className="btn quiet" onClick={() => setStep(step - 1)}>Back</button>}
          <button className="btn primary" onClick={() => step < steps.length - 1 ? setStep(step + 1) : (save({ onboarded: true }), onDone())}>{step < steps.length - 1 ? 'Continue' : 'Get started'}</button>
        </footer>
      </div>
    </div>
  );
}
