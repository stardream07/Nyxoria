import { useCallback, useEffect, useState } from 'react';
import { CommunityProvider, useCommunity } from './community';
import { FollowingPage, InboxPage, LibraryPage, NotificationsPage } from './pages/SocialPages';
import { Entrance, REPLAY_EVENT, entranceDue, markEntrance } from './components/Entrance';
import { Header } from './components/Header';
import { Atmosphere, Librarian } from './components/Librarian';
import { Toasts } from './components/Toasts';
import { Archive } from './pages/Archive';
import { Atelier } from './pages/Atelier';
import { CreditsPage } from './pages/Credits';
import { Threshold } from './pages/Threshold';
import { WingPage } from './pages/Wings';
import { DiscoveryWatcher, RoomPage, ShelfPage } from './pages/Rooms';
import { ArtForm, ArtPage, GalleryPage } from './pages/Gallery';
import { BabelPage, LexForm, LexPage } from './pages/Babel';
import { AuthorPage, CommunityPage } from './pages/Community';
import { FandomLibrary, FandomPage } from './pages/Fandoms';
import { Reader, StoryHome } from './pages/Reader';
import { Write } from './pages/Write';
import { hrefs, useRoute } from './router';
import { AppProvider, useApp } from './store';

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
      page = <FollowingPage tab={route.tab} />;
      break;
    case 'inbox':
      page = <InboxPage key={route.id ?? 'list'} id={route.id} />;
      break;
    case 'notifications':
      page = <NotificationsPage tab={route.tab} />;
      break;
    case 'studio':
      page = <Atelier key={route.id ?? 'home'} storyId={route.id} />;
      break;
    case 'write':
      page = <Write key={route.id ?? 'list'} id={route.id} />;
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
      page = <ArtForm key={`${route.id ?? 'new'}|${meId}`} id={route.id} />;
      break;
    case 'babel':
      page = <BabelPage key={route.query} query={route.query} />;
      break;
    case 'lex':
      page = <LexPage key={`${route.id}|${meId}`} id={route.id} />;
      break;
    case 'lexnew':
      page = <LexForm key={`${route.query}|${meId}`} query={route.query} />;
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
        {page}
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
