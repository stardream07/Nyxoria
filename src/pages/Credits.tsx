import { FONT_CREDITS, FONT_LICENSE, IMAGE_CREDITS } from '../content/credits';
import { ARCHIVE_PLATES, PLATE_CHANGES } from '../content/gallery';
import { MarginNote, PaperCard } from '../components/Nyx';
import { hrefs } from '../router';
import { useApp } from '../store';

/** Sources and licences for every image, font and public-domain text Nyxoria ships. */
export function CreditsPage() {
  const { stories } = useApp();
  const books = stories.filter((s) => s.publicDomain);
  return (
    <main id="main" className="page credits">
      <p className="eyebrow">Colophon</p>
      <h1>Credits and sources</h1>
      <p className="lede">
        Nyxoria is decorated with engravings, botanical plates and type made by other hands. Everything here is in the public
        domain or openly licensed. These are their makers, where the files came from, and what we changed.
      </p>

      <section aria-labelledby="credits-images">
        <h2 id="credits-images">Images</h2>
        <ul className="credit-grid">
          {IMAGE_CREDITS.map((c, i) => (
            <li key={c.id} id={`credit-${c.id}`}>
              <PaperCard tilt={i % 3 === 0 ? -1.2 : i % 3 === 1 ? 0.8 : -0.4} className="credit-card">
                <div className="credit-card__img">
                  <img src={c.src} alt={c.alt} loading="lazy" decoding="async" />
                </div>
                <p className="credit-card__title"><cite>{c.title}</cite></p>
                <p>{c.artist}, {c.date}</p>
                <p className="hint">{c.origin}. Scan: {c.holder}.</p>
                <p className="hint">
                  <strong>{c.license}</strong>
                  {c.licenseUrl ? <> (<a href={c.licenseUrl} target="_blank" rel="noreferrer">licence</a>)</> : null} ·{' '}
                  <a href={c.page} target="_blank" rel="noreferrer">source file</a>
                </p>
                <p className="hint">Changed: {c.changes}</p>
              </PaperCard>
            </li>
          ))}
        </ul>
        <p className="hint">The book covers, scene plates, icons, lanterns and paper textures are drawn in code for Nyxoria.</p>
      </section>

      <section aria-labelledby="credits-gallery">
        <h2 id="credits-gallery">Plates in the Gallery</h2>
        <p>
          The original illustrations of the rare books hang in <a href={hrefs.gallery('from=plates')}>the Gallery</a>. Every artist died more than 70 years ago and every plate
          was published before 1929. Each line says what we changed in the scan.
        </p>
        <ul className="credit-list">
          {ARCHIVE_PLATES.map((p) => (
            <li key={p.id} id={`credit-${p.id}`}>
              <a href={hrefs.art(p.id)}><cite>{p.title}</cite></a>, {p.credit.artist}, {p.credit.year} <span className="hint">· {p.credit.origin}. Scan: {p.credit.holder}. Changed here: {p.credit.changes ?? PLATE_CHANGES} </span>
              <strong>{p.credit.license}</strong> · <a href={p.credit.page} target="_blank" rel="noreferrer">source file</a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="credits-fonts">
        <h2 id="credits-fonts">Type</h2>
        <p>
          All fonts are served by Google Fonts under the <a href={FONT_LICENSE.url} target="_blank" rel="noreferrer">{FONT_LICENSE.name}</a>.
        </p>
        <ul className="credit-list">
          {FONT_CREDITS.map((f) => (
            <li key={f.name}>
              <strong style={{ fontFamily: `"${f.name}", serif` }}>{f.name}</strong> by {f.designer} <span className="hint">· {f.use}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="credits-texts">
        <h2 id="credits-texts">Public-domain books</h2>
        <p>
          The rare books shelf uses the texts of <a href="https://standardebooks.org/" target="_blank" rel="noreferrer">Standard Ebooks</a>, who
          dedicate their editions to the public domain (CC0 1.0).
        </p>
        <ul className="credit-list">
          {books.map((s) => (
            <li key={s.id}>
              <a href={hrefs.landing(s.id)}>{s.title}</a> by {s.author}, {s.publicDomain!.year} ·{' '}
              <a href={s.publicDomain!.editionUrl} target="_blank" rel="noreferrer">edition</a>
            </li>
          ))}
        </ul>
      </section>
      <MarginNote tilt={-3} className="credits__note">with thanks to the hands that drew these</MarginNote>
    </main>
  );
}
