import { useEffect, useRef, useState } from 'react';
import { updatesFor, useCommunity } from '../community';
import { hrefs, type Route } from '../router';
import { notify } from '../storage';
import { useApp } from '../store';
import { REPLAY_EVENT } from './Entrance';
import { Icon } from './Icon';
import { Avatar } from './Social';

const PRIMARY = [
  { label: 'Archive', href: hrefs.archive(), on: ['archive', 'wing'] },
  { label: 'Fandoms', href: hrefs.fandoms(), on: ['fandoms', 'fandom'] },
  { label: 'Gallery', href: hrefs.gallery(), on: ['gallery', 'art', 'artform'] },
  { label: 'Babel Cabinet', href: hrefs.babel(), on: ['babel', 'lex', 'lexnew'] },
  { label: 'Write', href: hrefs.write(), on: ['write'] },
  { label: 'Atelier', href: hrefs.studio(), on: ['studio'] },
  { label: 'Community', href: hrefs.community(), on: ['community'] },
] as const;

function Badge({ n, label }: { n: number; label: string }) {
  if (!n) return null;
  return <span className="nav-badge" aria-label={`${n} ${label}`}>{n > 99 ? '99+' : n}</span>;
}

function ComfortMenu() {
  const { prefs, setPrefs } = useApp();
  return (
    <div className="menu__panel">
      <div className="comfort__row">
        <span className="comfort__label" id="reading-label">Reading</span>
        <div className="segmented segmented--small" role="group" aria-labelledby="reading-label">
          <button type="button" aria-pressed={prefs.mode === 'immersive'} onClick={() => setPrefs({ mode: 'immersive' })}>Immersive</button>
          <button type="button" aria-pressed={prefs.mode === 'focus'} onClick={() => setPrefs({ mode: 'focus' })}>Distraction-free</button>
        </div>
      </div>
      <div className="comfort__row">
        <span className="comfort__label" id="entrance-label">Entrance</span>
        <div className="segmented segmented--small" role="group" aria-labelledby="entrance-label">
          {(
            [
              ['first', 'First visit'],
              ['always', 'Every visit'],
              ['never', 'Never'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={prefs.entrance === k} onClick={() => setPrefs({ entrance: k })}>{label}</button>
          ))}
        </div>
      </div>
      <button type="button" className="link-btn comfort__replay" onClick={() => window.dispatchEvent(new Event(REPLAY_EVENT))}>Replay the entrance</button>
      <div className="comfort__row">
        <span className="comfort__label" id="lighting-label">Lighting</span>
        <div className="segmented segmented--small" role="group" aria-labelledby="lighting-label">
          {(['twilight', 'daylight'] as const).map((t) => (
            <button key={t} type="button" aria-pressed={prefs.siteTheme === t} onClick={() => setPrefs({ siteTheme: t })}>
              {t === 'twilight' ? 'Twilight' : 'Daylight'}
            </button>
          ))}
        </div>
      </div>
      {(
        [
          ['storyEffects', 'Animated story effects'],
          ['layers', 'Narrative layers'],
          ['interactive', 'Interactive moments'],
          ['audio', 'Ambient sound'],
          ['transitions', 'Page transitions'],
          ['glossary', 'Glossary notes on words in stories'],
          ['librarian', 'The librarian'],
          ['atmosphere', 'Drifting light on archive pages'],
        ] as const
      ).map(([k, label]) => (
        <label key={k} className="toggle">
          <input type="checkbox" checked={prefs[k]} onChange={(e) => setPrefs({ [k]: e.target.checked })} />
          <span>{label}</span>
        </label>
      ))}
      <label className="toggle">
        <input type="checkbox" checked={prefs.spoilers === 'show'} onChange={(e) => setPrefs({ spoilers: e.target.checked ? 'show' : 'hide' })} />
        <span>Show spoiler-marked tags</span>
      </label>
      <label className="toggle">
        <input type="checkbox" checked={prefs.matureArt === 'show'} onChange={(e) => setPrefs({ matureArt: e.target.checked ? 'show' : 'ask' })} />
        <span>Show Mature and Explicit fan art without asking</span>
      </label>
      <p className="hint">Distraction-free keeps each story's palette and fonts and removes effects, layers and motion. Reduced-motion settings are always respected.</p>
    </div>
  );
}

function UserMenu({ route, onNavigate }: { route: Route; onNavigate: () => void }) {
  const c = useCommunity();
  const { stories } = useApp();
  const [newName, setNewName] = useState('');
  const fresh = c.signedIn ? updatesFor(stories, c).filter((u) => u.isNew).length : 0;
  const at = (n: Route['name']) => (route.name === n ? 'page' : undefined);
  return (
    <div className="user-menu__panel" role="menu">
      <div className="user-menu__who">
        <Avatar user={c.me} size={40} />
        <div>
          <strong>{c.signedIn ? c.displayName() : 'Reading as a guest'}</strong>
          {c.signedIn ? (
            <a href={hrefs.author('me')} onClick={onNavigate} className="hint">{c.me.handle ? `@${c.me.handle} · ` : ''}View profile</a>
          ) : (
            <a href={hrefs.signin()} onClick={onNavigate} className="hint">Sign in to comment, follow and write</a>
          )}
        </div>
      </div>
      <nav className="user-menu__links" aria-label="Your account">
        <a role="menuitem" href={hrefs.author('me')} aria-current={route.name === 'author' && (route.id === 'me' || route.id === c.meId) ? 'page' : undefined} onClick={onNavigate}>My Profile</a>
        <a role="menuitem" href={hrefs.library()} aria-current={at('library')} onClick={onNavigate}>My Library</a>
        <a role="menuitem" href={hrefs.stats()} aria-current={at('stats')} onClick={onNavigate}>My Statistics</a>
        <a role="menuitem" href={hrefs.following()} aria-current={at('following')} onClick={onNavigate}>Following <Badge n={fresh} label="new chapters" /></a>
        <a role="menuitem" href={hrefs.inbox()} aria-current={at('inbox')} onClick={onNavigate}>Inbox <Badge n={c.unreadMessages} label="unread messages" /></a>
        <a role="menuitem" href={hrefs.notifications()} aria-current={at('notifications')} onClick={onNavigate}>Notifications <Badge n={c.unreadNotifications} label="unread notifications" /></a>
        {c.signedIn ? (
          <button type="button" role="menuitem" className="user-menu__signout" onClick={() => { c.signOut(); onNavigate(); notify('You are signed out. You can keep reading as a guest.'); }}>Sign out</button>
        ) : (
          <a role="menuitem" href={hrefs.signin()} onClick={onNavigate}>Sign in</a>
        )}
      </nav>
      <div className="user-menu__switch">
        <p className="user-menu__label">Demo: act as another profile <span className="hint">(skips the password, so you can see both sides of kudos, comments and messages)</span></p>
        <ul>
          {c.users.map((u) => (
            <li key={u.id}>
              <button type="button" role="menuitemradio" aria-checked={u.id === c.meId} className={u.id === c.meId ? 'is-on' : ''} onClick={() => { c.switchUser(u.id); onNavigate(); }}>
                <Avatar user={u} size={22} /> {c.displayName(u.id)}{u.demo ? ' · demo' : ''}
              </button>
            </li>
          ))}
        </ul>
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (!newName.trim()) return; c.createUser(newName); setNewName(''); onNavigate(); }}>
          <input type="text" aria-label="New profile name" placeholder="New profile name" value={newName} maxLength={40} onChange={(e) => setNewName(e.target.value)} />
          <button type="submit" className="btn btn--small" disabled={!newName.trim()}>Create</button>
        </form>
      </div>
    </div>
  );
}

export function Header({ route }: { route: Route }) {
  const c = useCommunity();
  const [menu, setMenu] = useState<'none' | 'user' | 'comfort' | 'drawer'>('none');
  const ref = useRef<HTMLElement>(null);
  const total = c.unreadMessages + c.unreadNotifications;

  // Close menus on navigation, outside clicks and Escape.
  useEffect(() => setMenu('none'), [route]);
  useEffect(() => {
    if (menu === 'none') return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setMenu('none'); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu('none'); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  // Sticky offsets below the header (reader dock, filters, Atelier panels) follow its real height.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty('--header-h', `${getComputedStyle(el).position === 'sticky' ? Math.round(el.getBoundingClientRect().height) : 0}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    window.addEventListener('resize', set);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', set);
    };
  }, []);

  const close = () => setMenu('none');
  const links = PRIMARY.map((l) => (
    <a key={l.label} href={l.href} aria-current={(l.on as readonly string[]).includes(route.name) ? 'page' : undefined} onClick={close}>{l.label}</a>
  ));

  return (
    <header className="site-header" ref={ref}>
      <button type="button" className="drawer-btn" aria-expanded={menu === 'drawer'} aria-controls="site-drawer" onClick={() => setMenu(menu === 'drawer' ? 'none' : 'drawer')} aria-label="Menu">
        <Icon name="menu" size={22} />
        <Badge n={total} label="unread" />
      </button>
      <a className="brand" href={hrefs.home()} aria-label="Nyxoria, the Threshold">
        <Icon name="compass" size={22} className="brand__mark" />
        <span className="brand__word">Nyxoria</span>
      </a>
      <nav className="site-nav" aria-label="Main">{links}</nav>
      <div className="site-tools">
        <a className="icon-link icon-link--search" href={hrefs.search()} aria-label="Search the stacks"><Icon name="search" size={20} /></a>
        <a className="icon-link" href={hrefs.inbox()} aria-label={`Inbox${c.unreadMessages ? `, ${c.unreadMessages} unread` : ''}`}><Icon name="mail" size={20} /><Badge n={c.unreadMessages} label="unread messages" /></a>
        <a className="icon-link" href={hrefs.notifications()} aria-label={`Notifications${c.unreadNotifications ? `, ${c.unreadNotifications} unread` : ''}`}><Icon name="bell" size={20} /><Badge n={c.unreadNotifications} label="unread notifications" /></a>
        <div className="menu">
          <button type="button" className="icon-link menu__btn" aria-label="Comfort settings" aria-expanded={menu === 'comfort'} onClick={() => setMenu(menu === 'comfort' ? 'none' : 'comfort')}><Icon name="sliders" size={20} /></button>
          {menu === 'comfort' && <ComfortMenu />}
        </div>
        {!c.signedIn && <a className="btn btn--small header-signin" href={hrefs.signin(route.name === 'signin' || route.name === 'signup' ? '' : window.location.hash.replace(/^#/, ''))}>Sign in</a>}
        <div className={`menu user-menu${c.signedIn ? '' : ' user-menu--guest'}`}>
          <button type="button" className="user-menu__btn" aria-label={!c.signedIn ? 'Guest menu' : c.me.name.trim() ? `${c.me.name.trim()}: your profile and settings` : 'Your profile and settings'} aria-expanded={menu === 'user'} aria-haspopup="menu" onClick={() => setMenu(menu === 'user' ? 'none' : 'user')}>
            <Avatar user={c.me} size={32} />
            {c.signedIn && <span className="user-menu__name">{c.displayName()}</span>}
          </button>
          {menu === 'user' && <UserMenu route={route} onNavigate={close} />}
        </div>
      </div>
      {menu === 'drawer' && (
        <div className="drawer" id="site-drawer">
          <a className="drawer__search" href={hrefs.search()} onClick={close}><Icon name="search" size={18} /> Search the stacks</a>
          <nav aria-label="Main">{links}</nav>
          <UserMenu route={route} onNavigate={close} />
          <details>
            <summary>Comfort settings</summary>
            <ComfortMenu />
          </details>
        </div>
      )}
    </header>
  );
}
