import type { CSSProperties, ReactNode } from 'react';
import type { LandingBlock, StoryDesign } from '../design';
import { hrefs } from '../router';
import { FONTS, focusTheme, ownColorsTheme, themeVars } from '../themes';
import { chapterWords, formatCount } from '../text';
import type { ReaderPrefs, Story, ThemeSettings } from '../types';
import { BookCover, Illustration, Motif } from './Art';
import { StoryMeta, Summary, authorName } from './StoryMeta';

interface Props {
  story: Story;
  theme: ThemeSettings;
  design: StoryDesign;
  prefs: Pick<ReaderPrefs, 'mode' | 'ownColors' | 'cleanTone'>;
  /** Extra content under the blocks (actions, comments). */
  children?: ReactNode;
  /** Atelier: highlights a block and lets the author select it. */
  selected?: string;
  onSelect?: (id: string) => void;
  /** Links are inert in the Atelier preview. */
  preview?: boolean;
}

/** The author-arranged landing page for a story. Same component in the Atelier and on the story page. */
export function StoryLanding({ story, theme, design, prefs, children, selected, onSelect, preview }: Props) {
  let t = prefs.mode === 'focus' ? focusTheme(theme) : theme;
  if (prefs.ownColors) t = ownColorsTheme(t, prefs.cleanTone);
  const style = {
    ...themeVars(t),
    '--lp-heading': FONTS[t.headingFont].stack,
    '--lp-body': FONTS[t.bodyFont].stack,
    backgroundImage: t.background === 'gradient' ? `linear-gradient(170deg, ${t.bg}, ${t.gradientTo})` : undefined,
    backgroundColor: t.bg,
  } as CSSProperties;
  const blocks = design.landing.blocks.filter((b) => b.visible);
  const layout = design.landing.layout;
  const cover = blocks.find((b) => b.kind === 'cover');
  const rest = blocks.filter((b) => b.kind !== 'cover');
  const link = (h: string) => (preview ? undefined : h);

  const render = (b: LandingBlock) => {
    const content = (() => {
      switch (b.kind) {
        case 'cover':
          return <BookCover title={story.title} author={authorName(story)} cover={design.cover} className="lp-cover" />;
        case 'title':
          return (
            <header className="lp-title">
              <h1>{story.title}</h1>
              <p>
                by{' '}
                {story.authorId ? <a href={link(hrefs.author(story.authorId))}>{authorName(story)}</a> : authorName(story)}
              </p>
            </header>
          );
        case 'summary':
          return (
            <section className="lp-summary">
              <h2>Summary</h2>
              <Summary story={story} />
            </section>
          );
        case 'meta':
          return <StoryMeta story={story} />;
        case 'epigraph':
          return b.text ? <blockquote className="lp-epigraph">{b.text}</blockquote> : null;
        case 'illustration':
          return b.image ? (
            <figure className="lp-figure">
              <Illustration src={b.image} alt={b.text ?? 'Illustration'} />
              {b.text && <figcaption>{b.text}</figcaption>}
            </figure>
          ) : null;
        case 'motif':
          return <div className="lp-motif"><Motif kind={design.motif === 'none' ? 'halo' : design.motif} size={44} /></div>;
        case 'authorNote':
          return story.authorNote ? (
            <section className="lp-note">
              <h2>{story.publicDomain ? story.publicDomain.frontLabel ?? 'From the original edition' : "Author's note"}</h2>
              <p>{story.authorNote}</p>
            </section>
          ) : null;
        case 'chapters':
          return (
            <nav className="lp-chapters" aria-label="Chapters">
              <h2>Chapters</h2>
              <ol>
                {story.chapters.map((c, i) => (
                  <li key={c.id}>
                    <a href={link(hrefs.story(story.id, i + 1))}>
                      <span className="lp-chapters__n">{i + 1}</span>
                      <span className="lp-chapters__t">{c.title ?? `Chapter ${i + 1}`}</span>
                      <span className="lp-chapters__w">{formatCount(chapterWords(c.body, story.format))} words</span>
                    </a>
                  </li>
                ))}
              </ol>
              <a className="btn lp-begin" href={link(hrefs.story(story.id, 1))}>Begin reading</a>
            </nav>
          );
      }
    })();
    if (!content) return null;
    return (
      <div
        key={b.id}
        className={`lp-block lp-block--${b.kind} lp-w-${b.width} lp-a-${b.align}${selected === b.id ? ' is-selected' : ''}`}
        onClick={onSelect ? () => onSelect(b.id) : undefined}
        data-block={b.id}
      >
        {content}
      </div>
    );
  };

  return (
    <article className={`lp lp--${layout}${preview ? ' lp--preview' : ''}`} style={style} aria-label={`${story.title}: story page`}>
      {layout === 'gallery' && cover && (
        <div className="lp-gallery-bg" aria-hidden="true">
          {design.cover.image ? <Illustration src={design.cover.image} alt="" /> : <div className="lp-gallery-wash" style={{ background: `radial-gradient(circle at 50% 30%, ${design.cover.bg2}, ${design.cover.bg})` }} />}
        </div>
      )}
      {layout === 'diptych' ? (
        <div className="lp-diptych">
          <div className="lp-diptych__left">{cover && render(cover)}</div>
          <div className="lp-diptych__right">{rest.map(render)}</div>
        </div>
      ) : (
        <div className="lp-column">{blocks.map(render)}</div>
      )}
      {children && <div className="lp-extra">{children}</div>}
    </article>
  );
}
