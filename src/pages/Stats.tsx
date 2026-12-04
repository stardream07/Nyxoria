import { ownerOf, useCommunity, type WorkNumbers } from '../community';
import { MarginNote } from '../components/Nyx';
import { hrefs } from '../router';
import { useApp } from '../store';
import type { Story } from '../types';

const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);

/** Readers reaching each chapter, as bars. The first chapter is 100%; every later bar shows who carried on. */
function ReachChart({ story, n }: { story: Story; n: WorkNumbers }) {
  const top = Math.max(1, n.chapters[0]?.reached ?? 0, ...n.chapters.map((c) => c.reached));
  const last = n.chapters[n.chapters.length - 1];
  return (
    <figure className="reach">
      <ol className="reach__bars" aria-label={`Readers reaching each chapter of ${story.title}`}>
        {n.chapters.map((c, i) => (
          <li key={c.id} className="reach__row">
            <span className="reach__label">{i + 1}. {c.title}</span>
            <span className="reach__track" aria-hidden="true">
              <span className="reach__bar" style={{ width: `${Math.max(2, pct(c.reached, top))}%` }} />
            </span>
            <span className="reach__n">
              {c.reached} {c.reached === 1 ? 'reader' : 'readers'}
              {i > 0 && <span className="hint"> · {pct(c.reached, n.chapters[0].reached)}% of chapter 1</span>}
              <span className="hint"> · {c.hits} hits</span>
            </span>
          </li>
        ))}
      </ol>
      <figcaption className="hint">
        {n.started} started, {last && n.chapters.length > 1 ? `${last.reached} reached chapter ${n.chapters.length}, ` : ''}{n.finished} finished
        {n.chapters.length > 1 && n.chapters[1] && n.chapters[0].reached > n.chapters[1].reached && (
          <> · {n.chapters[0].reached - n.chapters[1].reached} stopped after chapter 1</>
        )}
      </figcaption>
    </figure>
  );
}

/**
 * Statistics for the signed-in writer's own works: hits per chapter and for the entire-work view, downloads,
 * kudos, bookmarks, comments and how far readers get. Asked for by AO3 writers in our problem statement.
 */
export function StatsPage() {
  const { stories } = useApp();
  const c = useCommunity();
  const mine = stories.filter((s) => ownerOf(s) === c.meId);
  const rows = mine.map((s) => ({ s, n: c.workStats(s) }));
  const demo = rows.some((r) => r.n.demoReaders > 0);
  const total = (k: keyof Omit<WorkNumbers, 'chapters'>) => rows.reduce((a, r) => a + (r.n[k] as number), 0);

  return (
    <main id="main" className="page stats">
      <p className="eyebrow">The writer’s ledger</p>
      <h1>Your statistics</h1>
      <p className="lede">Where readers arrive, where they stop, and what they take home. Only your own works are listed.</p>
      {demo && (
        <p className="stats__demo" role="note">
          Includes demo readers: these demo works come with imaginary readers so the charts have something to show. Every number also counts the
          profiles in this browser, so reading, kudos and downloads you make here are added.
        </p>
      )}
      {rows.length === 0 ? (
        <section className="empty empty--small">
          <h2>No works yet</h2>
          <p>Post a story and its hits, kudos and readers will gather here.</p>
          <a className="btn" href={hrefs.write('new')}>Write a story</a>
        </section>
      ) : (
        <>
          <div className="stats__totals" role="list" aria-label="Totals across your works">
            {([['Hits', 'hits'], ['Kudos', 'kudos'], ['Bookmarks', 'bookmarks'], ['Comments', 'comments'], ['Downloads', 'downloads'], ['Finished', 'finished']] as const).map(([label, k]) => (
              <div key={k} role="listitem" className="stats__total">
                <span className="stats__num">{total(k)}</span>
                <span className="stats__what">{label}</span>
              </div>
            ))}
          </div>

          <div className="stats__table-wrap">
            <table className="stats__table">
              <caption className="sr-only">Statistics for each of your works</caption>
              <thead>
                <tr>
                  <th scope="col">Work</th>
                  <th scope="col">Hits</th>
                  <th scope="col">Entire work views</th>
                  <th scope="col">Kudos</th>
                  <th scope="col">Bookmarks</th>
                  <th scope="col">Comments</th>
                  <th scope="col">Downloads</th>
                  <th scope="col">Finished</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ s, n }) => (
                  <tr key={s.id}>
                    <th scope="row"><a href={hrefs.landing(s.id)}>{s.title}</a></th>
                    <td>{n.hits}</td>
                    <td>{n.fullReads}</td>
                    <td>{n.kudos}</td>
                    <td>{n.bookmarks}</td>
                    <td>{n.comments}</td>
                    <td>{n.downloads}</td>
                    <td>{n.finished} of {n.started}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {rows.map(({ s, n }) => (
            <section key={s.id} className="panel stats__work" aria-labelledby={`stats-${s.id}`}>
              <h2 id={`stats-${s.id}`}><a href={hrefs.landing(s.id)}>{s.title}</a></h2>
              <ReachChart story={s} n={n} />
              <p className="hint">
                Chapter hits count each time a chapter is opened. Entire-work views ({n.fullReads}) are counted separately, so a one-page read doesn’t inflate every chapter.
              </p>
            </section>
          ))}
        </>
      )}
      <MarginNote tilt={-2} className="wing__note">count the candles left burning</MarginNote>
    </main>
  );
}
