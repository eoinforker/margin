import { useEffect, useState } from 'react';
import { Ghost, Mark } from '../renderer/ghost';
import { Seg } from '../renderer/parts';
import { canMail, forgotPassword, signIn, signUp, web } from './backend';

/**
 * The page before the archive: signing in, making an account, asking for a new password. One thing on screen, said
 * once, before anything is sent: what signing in does here, and that nothing is public unless it is shared.
 */
export function Gate() {
  const [mode, setMode] = useState<'in' | 'new'>('in');
  const [forgot, setForgot] = useState<null | 'ask' | 'off' | 'sent'>(null);
  const [said, setSaid] = useState('');
  const [handle, setHandle] = useState(''); const [email, setEmail] = useState(''); const [name, setName] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => { document.title = 'Ghast'; }, []);
  const go = async () => {
    setBusy(true); setError('');
    const r = mode === 'new' ? await signUp(handle.trim(), email.trim(), password, name.trim()) : await signIn((handle || email).trim(), password);
    if (r?.error) { setBusy(false); setError(r.error); }
  };
  const startForgot = async () => {
    setBusy(true); setError('');
    const r = await canMail();
    setBusy(false);
    if (r?.error) return setError(r.error);
    if (handle.includes('@') && !email) setEmail(handle.trim());
    setForgot(r.email ? 'ask' : 'off');
  };
  const send = async () => {
    setBusy(true); setError('');
    const r = await forgotPassword(email.trim());
    setBusy(false);
    if (r?.error) return setError(r.error);
    setSaid(r.message); setForgot('sent');
  };
  const ready = password.length >= 8 && (mode === 'new' ? handle.trim() && email.trim() : handle.trim());
  const back = <button type="button" className="btn quiet" onClick={() => { setForgot(null); setError(''); }}>Back to signing in</button>;
  const host = location.host;
  return (
    <div className="gate split">
      {/* A living cover, as the site's: the garden by day, a moonlit night by night, a sample project's prints drifting on it, the ghost at its foot. */}
      <aside className="gate-cover" aria-hidden={false}>
        <header className="gate-top"><span className="gate-brand"><Mark size={20} />Ghast</span>{web.site && <a className="btn" href={`${web.site}/download/`}>Get Ghast for a computer</a>}</header>
        <div className="gc-prints" aria-hidden>
          <span className="gc-print gp-decision"><i>Decision</i><b>Keep the middle plan.</b></span>
          <span className="gc-print gp-swatch"><i /><i /><i /><i /><em>Checkout, v3</em></span>
          <span className="gc-print gp-note"><i>Note</i><b>Fewer steps, the price said once, up front.</b></span>
        </div>
        <h1>{forgot ? 'A new password.' : 'Open your archive.'}</h1>
        <span className="gc-ghost" aria-hidden><Ghost size={72} mood={forgot === 'sent' ? 'proud' : 'happy'} /></span>
      </aside>
      <main className="gate-main">
        <div className="gate-card">
        {forgot ? <>
          {forgot === 'off' && <><p className="gate-say">{host} has no way to send email, so a password can’t be reset here. Whoever runs it can help.</p><div className="acct"><div className="row">{back}</div></div></>}
          {forgot === 'sent' && <><p className="gate-say">{said} It opens a page where you choose a new password; then sign in here with it. The link works once, for a short while.</p><div className="acct"><div className="row">{back}</div></div></>}
          {forgot === 'ask' && <>
            <p className="gate-say">Ghast will email a link to choose a new password. Every computer and browser signed in to the account is signed out when it is used.</p>
            <form className="acct" onSubmit={e => { e.preventDefault(); if (email.trim() && !busy) send(); }}>
              <label>The email on the account<input className="wide" autoFocus type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
              {error && <p className="acct-error" role="alert">{error}</p>}
              <div className="row"><button className="btn primary" disabled={!email.trim() || busy}>{busy ? 'One moment…' : 'Send the link'}</button>{back}</div>
            </form>
          </>}
        </> : <>
          <p className="gate-say">{web.note || 'This opens the private copy of your archive in this browser, readable by your account alone; nothing is public unless it is shared.'}</p>
          <Seg wide label="Sign in or create an account" value={mode} options={[['in', 'Sign in'], ['new', 'Create an account']] as const} set={m => { setMode(m); setError(''); }} />
          <form className="acct" onSubmit={e => { e.preventDefault(); if (ready && !busy) go(); }}>
            {mode === 'new' && <label>Name<input className="wide" autoComplete="name" value={name} placeholder="How you want to appear" onChange={e => setName(e.target.value)} /></label>}
            <label>{mode === 'new' ? 'Handle' : 'Handle or email'}<input className="wide" name="username" autoFocus autoComplete="username" value={handle} placeholder={mode === 'new' ? 'letters, numbers, dashes' : ''} onChange={e => setHandle(e.target.value)} spellCheck={false} autoCapitalize="off" /></label>
            {mode === 'new' && <label>Email<input className="wide" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>}
            <label>Password<input className="wide" type="password" autoComplete={mode === 'new' ? 'new-password' : 'current-password'} value={password} placeholder={mode === 'new' ? 'At least 8 characters' : ''} onChange={e => setPassword(e.target.value)} /></label>
            {error && <p className="acct-error" role="alert">{error}</p>}
            <div className="row"><button className="btn primary" disabled={!ready || busy}>{busy ? 'One moment…' : mode === 'new' ? 'Create account' : 'Sign in'}</button>
              {mode === 'in' && <button type="button" className="link acct-forgot" disabled={busy} onClick={startForgot}>Forgot your password?</button>}</div>
          </form>
          <p className="gate-foot">Capturing the screen, recording, and following a repository, a folder or a Figma file happen in Ghast on a computer. {web.site ? <a href={`${web.site}/download/`}>Get it for Mac, Windows or Linux.</a> : 'Here the archive can be read, added to by hand, arranged and shared.'}</p>
        </>}
        </div>
      </main>
    </div>
  );
}
