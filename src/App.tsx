import { Suspense, use, useCallback, useEffect, useState, type ComponentType } from 'react';
import { CommunityProvider, useCommunity } from './community';
import { Entrance, REPLAY_EVENT, entranceDue, markEntrance } from './components/Entrance';
import { Header } from './components/Header';
import { Atmosphere, Librarian } from './components/Librarian';
import { Toasts } from './components/Toasts';
import { Archive } from './pages/Archive';
import { Threshold } from './pages/Threshold';
import { WingPage } from './pages/Wings';
import { DiscoveryWatcher, RoomPage, ShelfPage } from './pages/Rooms';
import { hrefs, useRoute } from './router';
import { SignInGate } from './components/SignInGate';
import { AppProvider, useApp } from './store';

/**
 * Pages outside the Threshold, wings and stacks load as separate chunks, so the first visit downloads less.
 * They are fetched in the background once the first page is up, so moving around stays instant.
 */
const PAGES = {
  social: () => import('./pages/SocialPages'),
  atelier: () => import('./pages/Atelier'),
  credits: () => import('./pages/Credits'),
  gallery: () => import('./pages/Gallery'),
  babel: () => import('./pages/Babel'),
  community: () => import('./pages/Community'),
  fandoms: () => import('./pages/Fandoms'),
  reader: () => import('./pages/Reader'),
  write: () => import('./pages/Write'),
  auth: () => import('./pages/Auth'),
  stats: () => import('./pages/Stats'),
};
/**
 * One promise per page chunk. Once it resolves it is marked fulfilled, which React's use() reads synchronously,
 * so a page whose chunk has arrived renders at once instead of flashing the fallback.
 */
type Tracked = Promise<unknown> & { status?: 'fulfilled'; value?: unknown };
const pending = new Map<() => Promise<unknown>, Tracked>();
function fetchPage(load: () => Promise<unknown>): Tracked {
  let p = pending.get(load);
  if (!p) {
    const tracked: Tracked = load().then((m) => {
      tracked.status = 'fulfilled';
      tracked.value = m;
      return m;
    });
    tracked.catch(() => pending.delete(load));
    pending.set(load, (p = tracked));
  }
  return p;
}
function lazyPage<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  function LazyPage(props: Record<string, unknown>) {
    const mod = use(fetchPage(load) as Promise<unknown>) as M;
    const Page = mod[name] as unknown as ComponentType<Record<string, unknown>>;
    return <Page {...props} />;
  }
  return LazyPage as ComponentType<any>;
}
const FollowingPage = lazyPage(PAGES.social, 'FollowingPage');
const InboxPage = lazyPage(PAGES.social, 'InboxPage');
const LibraryPage = lazyPage(PAGES.social, 'LibraryPage');
const NotificationsPage = lazyPage(PAGES.social, 'NotificationsPage');
const Atelier = lazyPage(PAGES.atelier, 'Atelier');
const CreditsPage = lazyPage(PAGES.credits, 'CreditsPage');
const ArtForm = lazyPage(PAGES.gallery, 'ArtForm');
const ArtPage = lazyPage(PAGES.gallery, 'ArtPage');
const GalleryPage = lazyPage(PAGES.gallery, 'GalleryPage');
const BabelPage = lazyPage(PAGES.babel, 'BabelPage');
const LexForm = lazyPage(PAGES.babel, 'LexForm');
const LexPage = lazyPage(PAGES.babel, 'LexPage');
const AuthorPage = lazyPage(PAGES.community, 'AuthorPage');
const CommunityPage = lazyPage(PAGES.community, 'CommunityPage');
const FandomLibrary = lazyPage(PAGES.fandoms, 'FandomLibrary');
const FandomPage = lazyPage(PAGES.fandoms, 'FandomPage');
const Reader = lazyPage(PAGES.reader, 'Reader');
const StoryHome = lazyPage(PAGES.reader, 'StoryHome');
const Write = lazyPage(PAGES.write, 'Write');
const FullWork = lazyPage(PAGES.reader, 'FullWork');
const StatsPage = lazyPage(PAGES.stats, 'StatsPage');
const SignInPage = lazyPage(PAGES.auth, 'SignInPage');
const SignUpPage = lazyPage(PAGES.auth, 'SignUpPage');

function Opening() {
  return (
    <main id="main" className="page page--opening" aria-busy="true">
      <p className="muted">Opening the door…</p>
    </main>
  );
}

/** Each section of the site has its own visual personality. */
const SECTION: Record<string, string> = {
  threshold: 'hall',
  wing: 'hall',
  archive: 'hall',
  fandoms: 'hall',
  fandom: 'hall',
  story: 'room',
  studio: 'atelier',
  write: 'atelier',
  community: 'commons',
  author: 'commons',
  library: 'commons',
  following: 'commons',
  inbox: 'commons',
  notifications: 'commons',
  credits: 'hall',
  room: 'hall',
  shelf: 'hall',
  gallery: 'hall',
  art: 'hall',
  artform: 'commons',
  babel: 'hall',
  lex: 'hall',
  lexnew: 'commons',
  signin: 'hall',
  signup: 'hall',
  fullwork: 'room',
  stats: 'commons',
  notfound: 'hall',
};

function Shell() {
  const { prefs, getDesign } = useApp();
  const { meId } = useCommunity();
  const { route, nonce } = useRoute(prefs.transitions);

  // The story's chosen page transition drives the View Transition style while reading.
  useEffect(() => {
    const style = route.name === 'story' ? getDesign(route.id).motion.pageTransition : 'fade';
    document.documentElement.dataset.transition = prefs.transitions ? style : 'none';
    document.documentElement.dataset.section = SECTION[route.name];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, prefs.transitions]);

  // The doorway plays on the Threshold: first visit only, every visit, or never (Comfort menu).
  // A first visit that starts on a deep link skips it; it plays later, when the Threshold is reached.
  const [entering, setEntering] = useState(false);
  useEffect(() => {
    if (route.name !== 'threshold' || !entranceDue(prefs.entrance)) return;
    markEntrance();
    setEntering(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.name]);
  useEffect(() => {
    const replay = () => setEntering(true);
    window.addEventListener(REPLAY_EVENT, replay);
    return () => window.removeEventListener(REPLAY_EVENT, replay);
  }, []);
  const entered = useCallback(() => {
    setEntering(false);
    requestAnimationFrame(() => {
      const main = document.getElementById('main');
      main?.setAttribute('tabindex', '-1');
      main?.focus({ preventScroll: true });
    });
  }, []);

  // Fetch the other pages once the first one is showing.
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    const idle = (cb: () => void) => (w.requestIdleCallback ? w.requestIdleCallback(cb, { timeout: 600 } as never) : window.setTimeout(cb, 200));
    idle(() => Object.values(PAGES).forEach((load) => fetchPage(load).catch(() => {})));
  }, []);

  // Lighting for Nyxoria's own pages (index.html sets it before first paint; this keeps it in sync).
  useEffect(() => {
    const t = prefs.siteTheme === 'daylight' ? 'daylight' : 'twilight';
    document.documentElement.dataset.theme = t;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'daylight' ? '#f5eee2' : '#14111a');
  }, [prefs.siteTheme]);

  // New pages start at the top (the Reader restores its own saved position). Archive filter
  // changes keep their place because they don't change the route.
  useEffect(() => {
    if (route.name === 'story' && route.chapter) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce]);

  let page;
  switch (route.name) {
    case 'threshold':
      page = <Threshold />;
      break;
    case 'wing':
      page = <WingPage key={route.id} id={route.id} />;
      break;
    case 'archive':
      page = <Archive key={nonce} query={route.query} />;
      break;
    case 'fandoms':
      page = <FandomLibrary />;
      break;
    case 'fandom':
      page = <FandomPage key={route.id} name={route.id} />;
      break;
    case 'story':
      page = route.chapter ? (
        <Reader key={`${route.id}|${meId}`} storyId={route.id} chapterNumber={route.chapter} at={route.at} para={route.para} comment={route.comment} />
      ) : (
        <StoryHome key={`${route.id}|${meId}`} storyId={route.id} thread={route.thread} />
      );
      break;
    case 'library':
      page = <LibraryPage tab={route.tab} />;
      break;
    case 'following':
      page = <SignInGate action="follow writers and fandoms" title="Sign in to see who you follow"><FollowingPage tab={route.tab} /></SignInGate>;
      break;
    case 'inbox':
      page = <SignInGate action="read and send messages" title="Sign in to open your inbox"><InboxPage key={route.id ?? 'list'} id={route.id} /></SignInGate>;
      break;
    case 'notifications':
      page = <SignInGate action="see your notifications" title="Sign in to see notifications"><NotificationsPage tab={route.tab} /></SignInGate>;
      break;
    case 'studio':
      page = <SignInGate action="dress stories in the Atelier" title="Sign in to open the Atelier"><Atelier key={route.id ?? 'home'} storyId={route.id} /></SignInGate>;
      break;
    case 'write':
      page = <SignInGate action="write and post stories" title="Sign in to write"><Write key={route.id ?? 'list'} id={route.id} /></SignInGate>;
      break;
    case 'community':
      page = <CommunityPage key={nonce} tab={route.tab} query={route.query} />;
      break;
    case 'author':
      page = <AuthorPage key={`${route.id}|${meId}`} id={route.id} />;
      break;
    case 'credits':
      page = <CreditsPage />;
      break;
    case 'room':
      page = <RoomPage key={`${route.id}|${meId}`} id={route.id} />;
      break;
    case 'shelf':
      page = <ShelfPage key={`${route.id}|${meId}`} id={route.id} />;
      break;
    case 'gallery':
      page = <GalleryPage key={route.query} query={route.query} />;
      break;
    case 'art':
      page = <ArtPage key={`${route.id}|${meId}`} id={route.id} />;
      break;
    case 'artform':
      page = <SignInGate action="share your artwork" title="Sign in to share artwork"><ArtForm key={`${route.id ?? 'new'}|${meId}`} id={route.id} /></SignInGate>;
      break;
    case 'babel':
      page = <BabelPage key={route.query} query={route.query} />;
      break;
    case 'lex':
      page = <LexPage key={`${route.id}|${meId}`} id={route.id} />;
      break;
    case 'lexnew':
      page = <SignInGate action="add a word to the cabinet" title="Sign in to add a word"><LexForm key={`${route.query}|${meId}`} query={route.query} /></SignInGate>;
      break;
    case 'fullwork':
      page = <FullWork key={`${route.id}|${meId}`} storyId={route.id} />;
      break;
    case 'stats':
      page = <SignInGate action="see statistics for your works" title="Sign in to see your statistics"><StatsPage key={meId} /></SignInGate>;
      break;
    case 'signin':
      page = <SignInPage key={route.query} query={route.query} />;
      break;
    case 'signup':
      page = <SignUpPage key={route.query} query={route.query} />;
      break;
    default:
      page = (
        <main id="main" className="page">
          <section className="empty">
            <h1>Page not found</h1>
            <a className="btn" href={hrefs.archive()}>Back to the archive</a>
          </section>
        </main>
      );
  }

  const focus = prefs.mode === 'focus';
  return (
    <div className={`app app--${SECTION[route.name]}${focus ? ' app--calm' : ''}`}>
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          const main = document.getElementById('main');
          main?.setAttribute('tabindex', '-1');
          main?.focus();
        }}
      >
        Skip to content
      </a>
      <Header route={route} />
      {prefs.atmosphere && !focus && route.name !== 'story' && route.name !== 'studio' && <Atmosphere />}
      <div className="view" key={route.name === 'story' ? `story-${route.id}` : route.name}>
        <Suspense fallback={<Opening />}>{page}</Suspense>
      </div>
      <footer className="site-footer">
        <p>
          Local demo. Stories you write, designs, images, reading settings, bookmarks, comments and follows are saved only in this browser.
          Demo stories are original fan works on public-domain classics, written to show what the platform can do.
        </p>
        <p>
          <a href={hrefs.credits()}>Credits and sources</a> · engravings, botanical plates and type by their original makers.
        </p>
      </footer>
      {prefs.librarian && !focus && !entering && <Librarian route={route} />}
      <Toasts />
      <DiscoveryWatcher />
      {entering && <Entrance onDone={entered} />}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <CommunityProvider>
        <Shell />
      </CommunityProvider>
    </AppProvider>
  );
}
