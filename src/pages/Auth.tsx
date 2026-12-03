import { useEffect, useRef, useState, type FormEvent } from 'react';
import { DEMO_ACCOUNTS, PASSWORD_MIN, signUpErrors } from '../auth';
import { useCommunity } from '../community';
import { Engraving, Lantern, MarginNote, PaperCard } from '../components/Nyx';
import { hrefs } from '../router';
import { notify } from '../storage';

/** Only paths inside the app are followed after signing in. */
const safeNext = (query: string) => {
  const n = new URLSearchParams(query).get('next') ?? '';
  return n.startsWith('/') && !n.startsWith('//') && !/^\/(signin|signup)/.test(n) ? `#${n}` : hrefs.home();
};

function Ledger({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <main id="main" className="ledger">
      <div className="ledger__art" aria-hidden="true">
        <Engraving id="library" />
      </div>
      <Lantern className="ledger__lantern" size={40} />
      <div className="ledger__inner">
        <p className="eyebrow">The visitors’ ledger</p>
        <h1>{title}</h1>
        <p className="lede">{intro}</p>
        {children}
      </div>
    </main>
  );
}

function Field({ label, hint, ...rest }: { label: string; hint?: string } & React.ComponentProps<'input'>) {
  return (
    <label>
      {label}
      <input {...rest} />
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

/** Wipes everything this demo stored in the browser and starts again. */
async function resetDemo() {
  for (const k of Object.keys(localStorage)) if (k.startsWith('kindly.')) localStorage.removeItem(k);
  localStorage.setItem('kindly.entrance.v1', '1');
  await new Promise<void>((res) => {
    const r = indexedDB.deleteDatabase('kindly-assets');
    r.onsuccess = r.onerror = r.onblocked = () => res();
  });
  window.location.hash = hrefs.signin();
  window.location.reload();
}

export function SignInPage({ query }: { query: string }) {
  const c = useCommunity();
  const [handle, setHandle] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!handle.trim() || !password) return setError('Write your username and password.');
    setBusy(true);
    const err = await c.signIn(handle, password);
    setBusy(false);
    if (err) return setError(err);
    notify('Welcome back. The lamps are lit.');
    window.location.hash = safeNext(query);
  };

  return (
    <Ledger title="Sign in" intro="Readers who sign in can leave kudos with their name, comment, bookmark, follow writers and post their own stories.">
      {c.signedIn && (
        <p className="ledger__already" role="status">
          You are signed in as <strong>{c.displayName()}</strong>. <button type="button" className="link-btn" onClick={c.signOut}>Sign out</button>
        </p>
      )}
      <form className="ledger__form stack" onSubmit={submit} noValidate>
        {error && <p className="error-box" role="alert">{error}</p>}
        <Field ref={first} label="Username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} value={handle} onChange={(e) => setHandle(e.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Opening the ledger…' : 'Sign in'}</button>
        <p className="hint">New here? <a href={hrefs.signup(new URLSearchParams(query).get('next') ?? '')}>Sign the visitors’ ledger</a>.</p>
      </form>

      <PaperCard tilt={-0.8} tape="top" className="ledger__judges">
        <h2>For judges</h2>
        <ul>
          {DEMO_ACCOUNTS.map((a) => (
            <li key={a.handle}>
              <p>
                <code>{a.handle}</code> / <code>{a.password}</code>
                <button type="button" className="link-btn" onClick={() => { setHandle(a.handle); setPassword(a.password); setError(''); }}>Fill in</button>
              </p>
              <p className="hint">{a.who}</p>
            </li>
          ))}
        </ul>
        <p className="hint">
          This is demo sign-in: accounts, stories and comments are kept only in this browser, and passwords are stored as salted hashes, not as text.
          Anyone using this browser can read its storage, so don’t reuse a real password.
        </p>
      </PaperCard>

      <section className="ledger__reset" aria-labelledby="reset-demo">
        <h2 id="reset-demo">Start the demo again</h2>
        <p className="hint">Removes every account, story, comment and image this browser has saved, and brings back the demo data.</p>
        {!confirmReset ? (
          <button type="button" className="btn btn--ghost btn--small" onClick={() => setConfirmReset(true)}>Reset demo data</button>
        ) : (
          <div className="row">
            <button type="button" className="btn btn--small btn--danger" onClick={resetDemo}>Yes, erase and reset</button>
            <button type="button" className="link-btn" onClick={() => setConfirmReset(false)}>Cancel</button>
          </div>
        )}
      </section>
      <MarginNote tilt={-3} className="ledger__note">sign in ink, not blood</MarginNote>
    </Ledger>
  );
}

export function SignUpPage({ query }: { query: string }) {
  const c = useCommunity();
  const [f, setF] = useState({ name: '', handle: '', password: '', confirm: '' });
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const errors = signUpErrors(f, c.handleTaken);
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (errors.length) return setShown(true);
    setBusy(true);
    const err = await c.signUp(f);
    setBusy(false);
    if (err) return setShown(true);
    notify(`Welcome to Nyxoria, ${f.name.trim()}.`);
    const next = safeNext(query);
    window.location.hash = next === hrefs.home() ? hrefs.author('me') : next;
  };

  return (
    <Ledger title="Sign the visitors’ ledger" intro="Make an account to leave your name on kudos and comments, follow writers, and post your own stories. Every account can read and write.">
      <form className="ledger__form stack" onSubmit={submit} noValidate>
        {shown && errors.length > 0 && (
          <div className="error-box" role="alert">
            <ul>{errors.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
        )}
        <Field label="Name readers will see" type="text" autoComplete="nickname" maxLength={40} value={f.name} onChange={(e) => patch({ name: e.target.value })} />
        <Field label="Username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} hint="3 to 20 letters, digits or dashes. You sign in with this." value={f.handle} onChange={(e) => patch({ handle: e.target.value })} />
        <Field label="Password" type="password" autoComplete="new-password" hint={`At least ${PASSWORD_MIN} characters. Demo sign-in: don’t reuse a real password.`} value={f.password} onChange={(e) => patch({ password: e.target.value })} />
        <Field label="Password again" type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => patch({ confirm: e.target.value })} />
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Writing your name…' : 'Sign the ledger'}</button>
        <p className="hint">Already have an account? <a href={hrefs.signin(new URLSearchParams(query).get('next') ?? '')}>Sign in</a>.</p>
      </form>
    </Ledger>
  );
}
