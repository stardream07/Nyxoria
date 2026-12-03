import type { ReactNode } from 'react';
import { useCommunity } from '../community';
import { hrefs } from '../router';

/** Where to come back to after signing in: the page the reader is on now. */
export const here = () => window.location.hash.replace(/^#/, '') || '/';

/** A short note in place of an action guests can't take, with links to sign in or join. */
export function SignInNote({ action, compact }: { action: string; compact?: boolean }) {
  return (
    <p className={`signin-note${compact ? ' signin-note--compact' : ''}`}>
      <a href={hrefs.signin(here())}>Sign in</a> or <a href={hrefs.signup(here())}>sign the ledger</a> to {action}.
    </p>
  );
}

/** Shows its children to signed-in readers; guests get a sign-in panel instead. */
export function SignInGate({ action, title, children }: { action: string; title?: string; children: ReactNode }) {
  const { signedIn } = useCommunity();
  if (signedIn) return <>{children}</>;
  return (
    <main id="main" className="page">
      <section className="empty signin-gate">
        <p className="eyebrow">The door is latched</p>
        <h1>{title ?? 'Sign in to continue'}</h1>
        <p>Anyone can read and wander the archive. To {action}, sign in or make an account.</p>
        <div className="row row--center">
          <a className="btn" href={hrefs.signin(here())}>Sign in</a>
          <a className="btn btn--ghost" href={hrefs.signup(here())}>Sign the visitors’ ledger</a>
        </div>
      </section>
    </main>
  );
}
