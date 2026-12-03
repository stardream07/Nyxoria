import type { CSSProperties } from 'react';
import { useAsset } from '../assets';
import { useCommunity, type User } from '../community';
import { hrefs } from '../router';
import { notify } from '../storage';

export function Avatar({ user, size = 32 }: { user: User | undefined; size?: number }) {
  const url = useAsset(user?.avatar ?? undefined);
  const name = user?.name?.trim() || '?';
  const style = { width: size, height: size, '--av': user?.accent ?? '#8a7a5c', fontSize: size * 0.45 } as CSSProperties;
  return (
    <span className="avatar" style={style} aria-hidden="true">
      {url ? <img src={url} alt="" /> : name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function UserChip({ id }: { id: string }) {
  const { getUser, displayName } = useCommunity();
  return (
    <a className="user-chip" href={hrefs.author(id)}>
      <Avatar user={getUser(id)} size={24} />
      <span>{displayName(id)}</span>
    </a>
  );
}

/** What a guest sees in place of an action that needs an account. */
export function GuestAction({ label, small }: { label: string; small?: boolean }) {
  return (
    <a className={`btn btn--ghost${small ? ' btn--small' : ''}`} href={hrefs.signin(window.location.hash.replace(/^#/, '') || '/')} title="Sign in first">
      {label}
    </a>
  );
}

export function FollowButton({ kind, id, small }: { kind: 'authors' | 'stories' | 'fandoms'; id: string; small?: boolean }) {
  const { isFollowing, toggleFollow, meId, isBlocked, signedIn } = useCommunity();
  if (!signedIn) return <GuestAction small={small} label={kind === 'stories' ? 'Sign in to subscribe' : kind === 'authors' ? 'Sign in to follow' : 'Sign in to follow fandom'} />;
  if (kind === 'authors' && (id === meId || isBlocked(id))) return null;
  const on = isFollowing(kind, id);
  const label = kind === 'stories' ? (on ? '✓ Subscribed' : '+ Subscribe') : on ? '✓ Following' : kind === 'authors' ? '+ Follow author' : '+ Follow fandom';
  return (
    <button type="button" className={`btn btn--ghost${small ? ' btn--small' : ''}${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => toggleFollow(kind, id)}>
      {label}
    </button>
  );
}

export function MessageButton({ userId, small }: { userId: string; small?: boolean }) {
  const { canMessage, startConversation, meId, signedIn } = useCommunity();
  if (!signedIn) return <GuestAction small={small} label="Sign in to message" />;
  if (userId === meId) return null;
  const check = canMessage(userId);
  return (
    <button
      type="button"
      className={`btn btn--ghost${small ? ' btn--small' : ''}`}
      title={check.ok ? 'Send a private message' : check.reason}
      onClick={() => {
        const id = startConversation(userId);
        if (id) window.location.hash = hrefs.inbox(id);
        else notify(check.reason ?? 'You can’t message this person.', 'error');
      }}
    >
      ✉ Message
    </button>
  );
}

export function BlockButton({ userId }: { userId: string }) {
  const { isBlocked, toggleBlock, meId, displayName, signedIn } = useCommunity();
  if (userId === meId || !signedIn) return null;
  const on = isBlocked(userId);
  return (
    <button
      type="button"
      className="link-btn link-btn--danger"
      onClick={() => {
        if (!on && !window.confirm(`Block ${displayName(userId)}? They won't be able to message you, and you won't see their comments.`)) return;
        toggleBlock(userId);
      }}
    >
      {on ? 'Unblock' : 'Block'}
    </button>
  );
}
