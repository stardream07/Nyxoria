import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { useAsset } from '../assets';
import { fxHash } from '../customFx';
import type { AmbienceKey, NarrativeLayer, StoryDesign, TextRange } from '../design';
import { findTermMarks, type GlossEntry } from '../glossary';
import { buildSegments, paragraphIds, placeLayers, splitMarks, type Mark, type PlacedLayer, type Segment } from '../narrative';
import type { Block, Span } from '../text';
import { DIVIDERS, FONTS, defaultTheme, focusTheme, ownColorsTheme, themeVars } from '../themes';
import type { ReaderPrefs, ThemeSettings } from '../types';
import { Illustration, Motif, isPlate } from './Art';
import { EffectCanvas, useReducedMotion } from './Effects';

export function Divider({ theme }: { theme: ThemeSettings }) {
  if (theme.divider === 'none') return null;
  if (theme.divider === 'rule') return <hr className="cv-divider cv-divider--rule" />;
  const glyph = theme.divider === 'custom' ? theme.customDivider : DIVIDERS[theme.divider].glyph;
  if (!glyph) return null;
  return <div className="cv-divider" aria-hidden="true">{glyph}</div>;
}

const bgKey = (t: ThemeSettings) =>
  t.background === 'image' && t.bgImage ? `img|${t.bgDim}|${t.bg}|${t.bgImage}` : t.background === 'gradient' ? `grad|${t.bg}|${t.gradientTo}` : `solid|${t.bg}`;
const fxKey = (t: ThemeSettings) => `${t.effect}|${t.effectColor}|${t.effectIntensity}${t.effect === 'custom' ? `|${fxHash(t.customFx)}` : ''}`;

function Layer({ t, active }: { t: ThemeSettings; active: boolean }) {
  const img = useAsset(t.background === 'image' && t.bgImage && !isPlate(t.bgImage) ? t.bgImage : undefined);
  const style: CSSProperties =
    t.background === 'image' && img
      ? { backgroundColor: t.bg, backgroundImage: `url("${img.replace(/"/g, '%22')}")` }
      : t.background === 'gradient'
        ? { backgroundImage: `linear-gradient(170deg, ${t.bg}, ${t.gradientTo})` }
        : { backgroundColor: t.bg };
  return (
    <div className={`cv-layer${active ? ' is-active' : ''}`} style={style}>
      {t.background === 'image' && img && <div className="cv-layer__dim" style={{ backgroundColor: t.bg, opacity: t.bgDim }} />}
    </div>
  );
}

function Artwork({ src }: { src: string }) {
  const url = useAsset(isPlate(src) ? undefined : src);
  if (isPlate(src)) return <Illustration src={src} alt="" className="cv-art" />;
  return url ? <img className="cv-art" src={url} alt="" /> : null;
}

export type ChapterPrefs = Pick<
  ReaderPrefs,
  'fontSize' | 'lineHeight' | 'paraSpacing' | 'width' | 'font' | 'mode' | 'ownColors' | 'cleanTone' | 'storyEffects' | 'layers' | 'interactive'
> &
  Partial<Pick<ReaderPrefs, 'glossary'>>;

export interface Selection {
  paraId: string;
  index: number;
  range: TextRange;
}

/** Reader-side paragraph discussion hooks. */
export interface Annotations {
  enabled: boolean;
  counts: Record<string, number>;
  ranges: Record<string, { start: number; end: number; id: string }[]>;
  open?: string;
  onOpen: (paraId: string, index: number) => void;
  /** Rendered under the paragraph whose discussion is open. */
  panel?: ReactNode;
}

interface Props {
  blocks: Block[];
  sceneThemes: ThemeSettings[];
  layers?: NarrativeLayer[];
  design: Pick<StoryDesign, 'chapter' | 'motion' | 'motif' | 'ambience'>;
  prefs: ChapterPrefs;
  title: string;
  kicker?: string;
  footer?: ReactNode;
  contained?: boolean;
  showDrafts?: boolean;
  onPickParagraph?: (para: number) => void;
  selectedPara?: number;
  onSound?: (s: AmbienceKey) => void;
  annotations?: Annotations;
  /** Buttons offered when the reader or author selects words inside one paragraph. */
  selectionActions?: { label: string; run: (s: Selection) => void }[];
  /** The story's glossary notes, resolved for display (see useGlossaryEntries). */
  glossary?: GlossEntry[];
}

const SEGMENTED = new Set(['mood', 'audio', 'light', 'overlay', 'parallax', 'flashback']);
const NO_GLOSSARY: GlossEntry[] = [];

/** The note a reader opens from a marked word. Rendered under the paragraph, outside its text. */
function GlossCard({ entry, id, onClose }: { entry: GlossEntry; id: string; onClose: (refocus?: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div ref={ref} id={id} className="cv-gloss-card" role="dialog" aria-label={`Glossary: ${entry.term}`} tabIndex={-1}>
      <p className="cv-gloss-card__term">
        <span lang={entry.lang}>{entry.term}</span>
        {entry.romanization && <span className="cv-gloss-card__roman">{entry.romanization}</span>}
      </p>
      <p className="cv-gloss-card__note">{entry.note}</p>
      <p className="cv-gloss-card__by">{entry.byline}</p>
      <p className="cv-gloss-card__foot">
        {entry.lex && (
          <a href={entry.lex.href}>
            More in the Babel Cabinet: <span lang={entry.lex.lang}>{entry.lex.term}</span>
          </a>
        )}
        <button type="button" className="link-btn" onClick={() => onClose()}>Close</button>
      </p>
    </div>
  );
}

/**
 * The single chapter renderer, shared by the Atelier preview and the Reading Room.
 * Immersive mode shows everything the author designed. Focus mode keeps palette, fonts and
 * background and removes effects, layers, artwork, dividers and motion.
 */
export function ChapterView(props: Props) {
  const { blocks, sceneThemes, layers = [], design, prefs, title, kicker, footer, contained, showDrafts, onPickParagraph, selectedPara, onSound, annotations, selectionActions, glossary = NO_GLOSSARY } = props;
  const reduced = useReducedMotion();
  const immersive = prefs.mode === 'immersive';
  const layersOn = immersive && prefs.layers;
  const interactive = prefs.interactive;
  const motion = immersive && !reduced;
  const rootRef = useRef<HTMLElement>(null);
  const [clicked, setClicked] = useState<Set<string>>(() => new Set());
  const [active, setActive] = useState(0);
  const [veilUp, setVeilUp] = useState(false);
  const [cine, setCine] = useState<{ l: PlacedLayer; n: number } | null>(null);
  const [interrupt, setInterrupt] = useState<{ kind: string; n: number } | null>(null);
  const [hotspot, setHotspot] = useState<string | null>(null);
  const [sel, setSel] = useState<(Selection & { x: number; y: number }) | null>(null);
  const fired = useRef(new Set<string>());

  const look = (t: ThemeSettings): ThemeSettings => {
    let out = immersive ? t : focusTheme(t);
    if (prefs.ownColors) out = ownColorsTheme(out, prefs.cleanTone);
    return out;
  };

  const paraBlocks = useMemo(() => blocks.map((b, i) => (b.kind === 'p' ? i : -1)).filter((i) => i >= 0), [blocks]);
  const ids = useMemo(() => paragraphIds(paraBlocks.map((i) => blocks[i].text)), [blocks, paraBlocks]);

  const placed = useMemo(() => (layersOn ? placeLayers(blocks, layers.filter((l) => l.approved || showDrafts)) : []), [blocks, layers, layersOn, showDrafts]);

  // Glossary notes: each word is marked where it first appears in the chapter. They show in both reading modes.
  const glossOn = prefs.glossary !== false && glossary.length > 0;
  const glossById = useMemo(() => new Map(glossary.map((g) => [g.id, g])), [glossary]);
  const glossByPara = useMemo(() => {
    const out = new Map<number, { start: number; end: number; id: string }[]>();
    if (!glossOn) return out;
    const seen = new Set<string>();
    paraBlocks.forEach((bi, pi) => {
      const marks = findTermMarks(blocks[bi].text, glossary).filter((m) => !seen.has(m.id) && (seen.add(m.id), true));
      if (marks.length) out.set(pi, marks);
    });
    return out;
  }, [glossOn, glossary, blocks, paraBlocks]);
  const [glossOpen, setGlossOpen] = useState<string | null>(null);
  const glossTriggers = useRef(new Map<string, HTMLElement>());
  const openGloss = useMemo(() => {
    if (!glossOpen) return null;
    const [p, id] = glossOpen.split(':');
    const entry = glossById.get(id);
    return entry ? { pi: Number(p), entry } : null;
  }, [glossOpen, glossById]);
  /** Closes the note; Escape and the Close button hand focus back to the word. */
  const closeGloss = useCallback(
    (refocus = true) => {
      const t = glossOpen ? glossTriggers.current.get(glossOpen) : undefined;
      setGlossOpen(null);
      if (refocus) t?.focus();
    },
    [glossOpen],
  );
  useEffect(() => {
    if (!glossOpen) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); closeGloss(); } };
    const down = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t?.closest('.cv-gloss-card') && !t?.closest('.cv-gloss')) closeGloss(false);
    };
    document.addEventListener('keydown', key);
    document.addEventListener('mousedown', down);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('mousedown', down);
    };
  }, [glossOpen, closeGloss]);
  const segments = useMemo(
    () => buildSegments(blocks, sceneThemes.length ? sceneThemes : [defaultTheme()], placed, interactive ? clicked : new Set(), design.ambience.sound),
    [blocks, sceneThemes, placed, clicked, interactive, design.ambience.sound],
  );
  const segAt = new Map(segments.map((s, i) => [s.start, i]));
  const current: Segment = segments[Math.min(active, segments.length - 1)] ?? segments[0];
  const cur = look(current.theme);
  const base = look(segments[0].theme);
  const segKey = segments.map((s) => s.start + s.key).join(',');

  // Story events that fire once when reached (or when their scene begins).
  const events = useMemo(() => placed.filter((l) => (l.kind === 'cinematic' || l.kind === 'interruption') && l.block >= 0), [placed]);
  const fire = useCallback(
    (l: PlacedLayer) => {
      if (fired.current.has(l.id) || !motion) return;
      fired.current.add(l.id);
      if (l.kind === 'cinematic') setCine({ l, n: Date.now() });
      if (l.kind === 'interruption') setInterrupt({ kind: l.interruption ?? 'flash', n: Date.now() });
    },
    [motion],
  );

  // Opening cinematic plays as the chapter begins.
  useEffect(() => {
    const opening = placed.find((l) => l.kind === 'cinematic' && l.target === 'opening');
    if (opening) fire(opening);
  }, [placed, fire]);

  useEffect(() => {
    if (!cine) return;
    const t = window.setTimeout(() => setCine(null), 2800);
    return () => window.clearTimeout(t);
  }, [cine]);
  useEffect(() => {
    if (!interrupt) return;
    const t = window.setTimeout(() => setInterrupt(null), interrupt.kind === 'blackout' ? 1400 : 700);
    return () => window.clearTimeout(t);
  }, [interrupt]);

  // Active segment, reach triggers, story events and parallax, measured against the middle of the view.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const view = contained ? root.getBoundingClientRect() : { top: 0, height: window.innerHeight };
      const line = view.top + view.height * 0.5;
      let idx = 0;
      root.querySelectorAll<HTMLElement>('[data-seg]').forEach((el) => {
        if (el.getBoundingClientRect().top <= line) idx = Math.max(idx, Number(el.dataset.seg));
      });
      root.querySelectorAll<HTMLElement>('[data-reach]').forEach((el) => {
        if (el.getBoundingClientRect().top <= line) el.dataset.on = '';
      });
      for (const l of events) {
        const el = root.querySelector<HTMLElement>(`[data-b="${l.block}"]`);
        if (el && el.getBoundingClientRect().top <= line) fire(l);
      }
      const r = root.getBoundingClientRect();
      const progress = contained ? root.scrollTop / Math.max(1, root.scrollHeight - root.clientHeight) : Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
      root.style.setProperty('--par', progress.toFixed(4));
      setActive((p) => (p === idx ? p : idx));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const lift = (e: Event) => {
      if (veilUp) return;
      if (e instanceof KeyboardEvent && !['ArrowDown', 'PageDown', ' ', 'End'].includes(e.key)) return;
      setVeilUp(true);
    };
    measure();
    const scroller: HTMLElement | Window = contained ? root : window;
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const inputs = ['wheel', 'touchmove', 'keydown'] as const;
    inputs.forEach((t) => scroller.addEventListener(t, lift, { passive: true }));
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      inputs.forEach((t) => scroller.removeEventListener(t, lift));
      if (raf) cancelAnimationFrame(raf);
    };
  }, [contained, segKey, veilUp, events, fire]);

  useEffect(() => {
    onSound?.(current.sound ?? 'none');
  }, [current.sound, onSound]);

  // Paragraph reveal and "visible" triggers.
  const reveal = motion && base.reveal;
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const els = root.querySelectorAll<HTMLElement>(`${reveal ? '.cv-text > *, ' : ''}[data-visible]`);
    if (typeof IntersectionObserver === 'undefined') {
      els.forEach((e) => (e.dataset.in = e.dataset.on = ''));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            const el = e.target as HTMLElement;
            el.dataset.in = '';
            el.dataset.on = '';
            io.unobserve(el);
          }
      },
      { root: contained ? root : null, rootMargin: '0px 0px -6% 0px', threshold: 0.01 },
    );
    els.forEach((e) => !('in' in e.dataset) && io.observe(e));
    return () => io.disconnect();
  }, [reveal, blocks, contained, placed]);

  // Text selection inside a single paragraph offers comment / attach actions.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !selectionActions?.length) return;
    const check = () => {
      const s = window.getSelection();
      if (!s || s.isCollapsed || s.rangeCount === 0) return setSel(null);
      const r = s.getRangeAt(0);
      const pa = (r.startContainer.nodeType === 1 ? (r.startContainer as Element) : r.startContainer.parentElement)?.closest('p[data-pid]');
      const pb = (r.endContainer.nodeType === 1 ? (r.endContainer as Element) : r.endContainer.parentElement)?.closest('p[data-pid]');
      if (!pa || pa !== pb || !root.contains(pa)) return setSel(null);
      const pre = document.createRange();
      pre.selectNodeContents(pa);
      pre.setEnd(r.startContainer, r.startOffset);
      const start = pre.toString().length;
      const quote = r.toString();
      const trimmedStart = start + (quote.length - quote.trimStart().length);
      const q = quote.trim();
      if (q.length < 2) return setSel(null);
      const box = r.getBoundingClientRect();
      const rb = root.getBoundingClientRect();
      setSel({
        paraId: (pa as HTMLElement).dataset.pid!,
        index: Number((pa as HTMLElement).dataset.pi),
        range: { start: trimmedStart, end: trimmedStart + q.length, quote: q },
        x: box.left - rb.left + box.width / 2,
        y: box.top - rb.top + (contained ? root.scrollTop : 0),
      });
    };
    const onUp = () => window.setTimeout(check, 0);
    root.addEventListener('mouseup', onUp);
    root.addEventListener('keyup', onUp);
    root.addEventListener('touchend', onUp);
    return () => {
      root.removeEventListener('mouseup', onUp);
      root.removeEventListener('keyup', onUp);
      root.removeEventListener('touchend', onUp);
    };
  }, [selectionActions, contained]);

  const bodyStack = prefs.font === 'serif' ? FONTS.serif.stack : prefs.font === 'sans' ? FONTS.sans.stack : FONTS[base.bodyFont].stack;
  const headingStack = FONTS[base.headingFont].stack;
  const layout = immersive ? design.chapter.layout : 'classic';
  const widthCh = layout === 'wide' ? Math.min(prefs.width + 14, 110) : prefs.width;

  const style = {
    ...themeVars(cur),
    '--cv-body-font': bodyStack,
    '--cv-heading-font': headingStack,
    '--cv-size': `${prefs.fontSize}px`,
    '--cv-leading': String(prefs.lineHeight),
    '--cv-para': `${prefs.paraSpacing}em`,
    '--cv-width': `${widthCh}ch`,
    '--fade': `${design.motion.sceneFade}s`,
    '--t-desat': String(immersive ? cur.desaturate : 0),
  } as CSSProperties;

  const looks = new Map<string, ThemeSettings>();
  const fx = new Map<string, ThemeSettings>();
  const lights = new Map<string, NonNullable<Segment['light']>>();
  const overlays = new Map<string, NonNullable<Segment['overlay']>>();
  const parallaxes = new Map<string, NonNullable<Segment['parallax']>>();
  for (const s of segments) {
    const t = look(s.theme);
    if (!looks.has(bgKey(t))) looks.set(bgKey(t), t);
    if (t.effect !== 'none' && !fx.has(fxKey(t))) fx.set(fxKey(t), t);
    if (s.light) lights.set(`${s.light.kind}|${s.light.intensity}`, s.light);
    if (s.overlay) overlays.set(`${s.overlay.kind}|${s.overlay.intensity}|${s.overlay.color}`, s.overlay);
    if (s.parallax) parallaxes.set(`${s.parallax.image}|${s.parallax.intensity}`, s.parallax);
  }
  const showFx = motion && prefs.storyEffects;
  const lightKey = current.light ? `${current.light.kind}|${current.light.intensity}` : '';
  const overlayKey = current.overlay ? `${current.overlay.kind}|${current.overlay.intensity}|${current.overlay.color}` : '';
  const parKey = current.parallax ? `${current.parallax.image}|${current.parallax.intensity}` : '';

  const byBlock = new Map<number, PlacedLayer[]>();
  for (const l of placed) if (l.block >= 0) byBlock.set(l.block, [...(byBlock.get(l.block) ?? []), l]);
  const flashParas = new Map<number, string>();
  for (const l of placed) if (l.kind === 'flashback') for (let p = l.para; p <= (l.endPara ?? l.para); p++) flashParas.set(p, l.flashback ?? 'sepia');
  const open = (id: string) => setClicked((s) => new Set(s).add(id));
  const isOpen = (l: PlacedLayer) => l.trigger !== 'click' || !interactive || clicked.has(l.id);

  const opening = motion ? design.chapter.opening : 'none';
  const veil = opening === 'veil' && interactive && !veilUp && !onPickParagraph && !cine;
  const ending = immersive ? design.chapter.ending : 'none';

  const cls = [
    'cv',
    contained && 'cv--contained',
    !immersive && 'cv--focus',
    prefs.ownColors && 'cv--own',
    reveal && `cv--reveal cv--reveal-${design.motion.reveal}`,
    design.chapter.dropCap && 'cv--dropcap',
    `cv--layout-${layout}`,
    `cv--open-${opening}`,
    onPickParagraph && 'cv--placing',
    annotations?.enabled && 'cv--annotated',
    interrupt && `cv--int-${interrupt.kind}`,
  ].filter(Boolean).join(' ');

  const trig = (l: PlacedLayer) => (l.trigger === 'reach' ? { 'data-reach': '' } : l.trigger === 'visible' ? { 'data-visible': '' } : { 'data-on': '' });
  const tag = (l: PlacedLayer) => (!l.approved ? <span className="cv-draft-tag">Suggested{l.source === 'ai' ? ' by AI' : l.source === 'rules' ? ' (rule-based)' : ''}</span> : null);

  const renderLayer = (l: PlacedLayer) => {
    const draft = !l.approved;
    const d = draft ? ' is-draft' : '';
    switch (l.kind) {
      case 'mood':
      case 'light':
      case 'overlay':
      case 'parallax':
      case 'audio':
      case 'flashback':
        if (l.trigger === 'click' && interactive && l.kind !== 'flashback')
          return (
            <button key={l.id} type="button" className={`cv-sigil${clicked.has(l.id) ? ' is-used' : ''}`} onClick={() => open(l.id)} aria-label="Change the atmosphere">
              <Motif kind="star" size={18} /> {tag(l)}
            </button>
          );
        return draft ? <div key={l.id} className="cv-mood-mark is-draft">{tag(l)} {l.kind === 'flashback' ? 'Memory starts here' : `${l.kind} change starts here`}</div> : null;
      case 'cinematic':
      case 'interruption':
        return draft ? <div key={l.id} className="cv-mood-mark is-draft">{tag(l)} {l.kind === 'cinematic' ? `Cinematic: ${l.cinematic}` : `Interruption: ${l.interruption}`}</div> : null;
      case 'inline':
      case 'hotspot':
        return draft ? <div key={l.id} className="cv-mood-mark is-draft">{tag(l)} {l.kind === 'inline' ? `Living words: ${l.inlineEffect}` : 'Hidden detail'}</div> : null;
      case 'margin':
        return (
          <aside key={l.id} className={`cv-margin cv-margin--${l.side ?? 'right'}${d}`} {...trig(l)} aria-label={l.caption ?? 'Margin motif'}>
            {isOpen(l) ? (
              <>
                <Motif kind={l.motif ?? 'eye'} size={34} />
                {l.caption && <span className="cv-margin__cap">{l.caption}</span>}
              </>
            ) : (
              <button type="button" className="cv-sigil" onClick={() => open(l.id)} aria-label="Reveal margin note"><Motif kind="star" size={16} /></button>
            )}
            {tag(l)}
          </aside>
        );
      case 'character': {
        const reveal = l.placement === 'reveal';
        return (
          <figure key={l.id} className={`cv-character ${reveal ? 'cv-character--reveal' : `cv-character--${l.side ?? 'right'}`}${d}`} {...trig(l)}>
            {isOpen(l) ? (
              <>
                <div className="cv-character__art">{l.image ? <Illustration src={l.image} alt={l.name ?? 'Character'} /> : <Motif kind={l.motif ?? 'halo'} size={48} />}</div>
                <figcaption>
                  {l.name && <strong className="cv-character__name">{l.name}</strong>}
                  {l.caption && <span>{l.caption}</span>}
                </figcaption>
              </>
            ) : (
              <button type="button" className="cv-reveal-btn" onClick={() => open(l.id)}><Motif kind="eye" size={20} /> Who is this?</button>
            )}
            {tag(l)}
          </figure>
        );
      }
      case 'illustration': {
        const side = l.placement === 'beside-left' ? 'left' : l.placement === 'beside-right' ? 'right' : null;
        return (
          <figure key={l.id} className={`cv-figure${side ? ` cv-figure--beside cv-figure--${side}` : ''}${d}`} {...trig(l)}>
            {isOpen(l) ? (
              l.image ? (
                <Illustration src={l.image} alt={l.caption ?? 'Illustration'} className="cv-figure__img" />
              ) : (
                <div className="cv-figure__empty"><p>Illustration planned here.{l.prompt ? ' Prompt:' : ''}</p>{l.prompt && <p className="cv-figure__prompt">{l.prompt}</p>}</div>
              )
            ) : (
              <button type="button" className="cv-reveal-btn" onClick={() => open(l.id)}><Motif kind="eye" size={22} /> Reveal illustration</button>
            )}
            {l.caption && isOpen(l) && <figcaption>{l.caption}</figcaption>}
            {tag(l)}
          </figure>
        );
      }
      case 'quote':
        return (
          <blockquote key={l.id} className={`cv-quote${d}`} {...trig(l)}>
            {isOpen(l) ? <p>{l.text}</p> : <button type="button" className="cv-reveal-btn" onClick={() => open(l.id)}><Motif kind="star" size={18} /> Read the inscription</button>}
            {tag(l)}
          </blockquote>
        );
    }
  };

  // Words inside a paragraph: comment highlights, living words and hidden details.
  const paragraphText = (pi: number, text: string, here: PlacedLayer[], spans: Span[] = []) => {
    const pid = ids[pi];
    const marks: Mark[] = [];
    // Markdown styles share the cutting with comments and layers, so every offset stays in displayed text.
    spans.forEach((s, k) => marks.push({ start: s.start, end: s.end, cls: s.kind === 'a' ? [] : [`md-${s.kind}`], ids: s.kind === 'a' ? [`a:${k}`] : [] }));
    for (const r of annotations?.enabled ? annotations.ranges[pid] ?? [] : []) marks.push({ start: r.start, end: r.end, cls: ['cv-ann'], ids: [`c:${r.id}`] });
    for (const l of here) {
      if (!l.range) continue;
      if (l.kind === 'inline') marks.push({ start: l.range.start, end: l.range.end, cls: ['cv-fx', `cv-fx--${l.inlineEffect ?? 'glow'}`, ...(l.approved ? [] : ['is-draft-text'])], ids: [`l:${l.id}`] });
      else if (l.kind === 'hotspot') marks.push({ start: l.range.start, end: l.range.end, cls: ['cv-hot', ...(l.approved ? [] : ['is-draft-text'])], ids: [`h:${l.id}`] });
    }
    for (const g of glossByPara.get(pi) ?? []) marks.push({ start: g.start, end: g.end, cls: ['cv-gloss'], ids: [`g:${g.id}`] });
    if (!marks.length) return text;
    return splitMarks(text, marks).map((seg, i) => {
      const linkId = seg.ids.find((x) => x.startsWith('a:'));
      const href = linkId ? spans[Number(linkId.slice(2))]?.href : undefined;
      let words: ReactNode = seg.text;
      if (seg.cls.includes('md-b')) words = <strong>{words}</strong>;
      if (seg.cls.includes('md-i')) words = <em>{words}</em>;
      if (seg.cls.includes('md-s')) words = <s>{words}</s>;
      const cls = seg.cls.filter((c) => !c.startsWith('md-'));
      // Links open in a new tab. Nothing interactive is nested inside a link.
      if (href) return <a key={i} className={['cv-link', ...cls].join(' ')} href={href} target="_blank" rel="noopener noreferrer nofollow">{words}</a>;
      if (!cls.length) return typeof words === 'string' ? words : <Fragment key={i}>{words}</Fragment>;
      const hot = seg.ids.find((x) => x.startsWith('h:'))?.slice(2);
      const ann = seg.ids.find((x) => x.startsWith('c:'));
      const gloss = !hot ? seg.ids.find((x) => x.startsWith('g:'))?.slice(2) : undefined;
      const entry = gloss ? glossById.get(gloss) : undefined;
      if (gloss && entry) {
        const key = `${pi}:${gloss}`;
        const isOpen = glossOpen === key;
        const toggle = () => setGlossOpen(isOpen ? null : key);
        return (
          <span
            key={i}
            ref={(el) => { if (el) glossTriggers.current.set(key, el); }}
            className={cls.join(' ')}
            role="button"
            tabIndex={0}
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            aria-controls={isOpen ? `gloss-${key}` : undefined}
            aria-label={`${seg.text}: glossary note`}
            onClick={(e) => { e.stopPropagation(); toggle(); }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggle(); } }}
          >
            {words}
          </span>
        );
      }
      const props = hot
        ? {
            role: 'button' as const,
            tabIndex: 0,
            'aria-expanded': hotspot === hot,
            onClick: (e: ReactMouseEvent) => { e.stopPropagation(); setHotspot(hotspot === hot ? null : hot); },
            onKeyDown: (e: ReactKeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setHotspot(hotspot === hot ? null : hot); } },
          }
        : ann && annotations
          ? { onClick: () => annotations.onOpen(pid, pi), title: 'Readers commented on these words' }
          : {};
      return <span key={i} className={cls.join(' ')} {...props}>{words}</span>;
    });
  };

  let paraIndex = -1;
  const cineLayer = cine?.l;

  return (
    <section ref={rootRef} className={cls} style={style} aria-label={`Chapter: ${title}`} data-active-scene={blocks[current.start]?.scene ?? 0} data-active-seg={active}>
      <div className={`cv-stage${current.flashback && immersive ? ` cv-stage--fb cv-stage--fb-${current.flashback}` : ''}`} aria-hidden="true">
        {[...looks].map(([k, t]) => <Layer key={k} t={t} active={k === bgKey(cur)} />)}
        {immersive && [...parallaxes].map(([k, p]) => (
          <div key={k} className={`cv-parallax${k === parKey ? ' is-active' : ''}`} style={{ '--pi': p.intensity } as CSSProperties}>
            <Illustration src={p.image} alt="" />
          </div>
        ))}
        {showFx && [...fx].map(([k, t]) => <EffectCanvas key={k} effect={t.effect} color={t.effectColor} intensity={t.effectIntensity} custom={t.customFx} active={k === fxKey(cur)} />)}
        {immersive && [...lights].map(([k, l]) => <div key={k} className={`cv-light cv-light--${l.kind}${k === lightKey ? ' is-active' : ''}`} style={{ '--li': l.intensity } as CSSProperties} />)}
        {immersive && [...overlays].map(([k, o]) => <div key={k} className={`cv-ov cv-ov--${o.kind}${k === overlayKey ? ' is-active' : ''}`} style={{ '--oi': o.intensity, '--oc': o.color ?? '#000000' } as CSSProperties} />)}
        {immersive && <div className="cv-vignette" />}
      </div>

      {cineLayer && (
        <div key={`cine-${cine!.n}`} className={`cv-cine cv-cine--${cineLayer.cinematic ?? 'fade-black'}`} aria-live="polite">
          <div className="cv-cine__bar cv-cine__bar--top" />
          <div className="cv-cine__bar cv-cine__bar--bottom" />
          {(cineLayer.text || cineLayer.cinematic === 'title-card') && <p className="cv-cine__title">{cineLayer.text || title}</p>}
        </div>
      )}
      {interrupt && <div key={`int-${interrupt.n}`} className={`cv-int cv-int--${interrupt.kind}`} aria-hidden="true" />}

      {veil && (
        <div className="cv-veil">
          <div className="cv-veil__inner">
            {design.motif !== 'none' && <Motif kind={design.motif} size={56} />}
            {kicker && <p className="cv-kicker">{kicker}</p>}
            <p className="cv-veil__title">{title}</p>
            <button type="button" className="cv-veil__btn" onClick={() => setVeilUp(true)}>Lift the veil</button>
          </div>
        </div>
      )}

      <div className="cv-inner">
        {immersive && base.artwork && <Artwork src={base.artwork} />}
        <header className="cv-head">
          {opening === 'title-card' && design.motif !== 'none' && <Motif kind={design.motif} size={52} className="cv-head__motif" />}
          {kicker && <p className="cv-kicker">{kicker}</p>}
          <h2 className="cv-title">{title}</h2>
          {immersive && <Divider theme={base} />}
          {opening === 'title-card' && <p className="cv-scroll-cue" aria-hidden="true">scroll</p>}
        </header>
        <div className="cv-text">
          {blocks.map((b, i) => {
            const seg = segAt.get(i);
            const here = byBlock.get(i) ?? [];
            if (b.kind === 'break') {
              return (
                <div key={i} className="cv-break" role="separator" aria-label="Scene break" data-seg={seg} data-b={i}>
                  {immersive && design.motif !== 'none' && <Motif kind={design.motif} size={22} className="cv-break__motif" />}
                  <span aria-hidden="true">{b.text}</span>
                </div>
              );
            }
            paraIndex++;
            const pi = paraIndex;
            const pid = ids[pi];
            const before = here.filter((l) => (l.kind === 'illustration' && (l.placement === 'beside-left' || l.placement === 'beside-right')) || (l.kind === 'character' && l.placement !== 'reveal'));
            const inline = here.filter((l) => l.kind === 'margin' || SEGMENTED.has(l.kind) || l.kind === 'cinematic' || l.kind === 'interruption' || ((l.kind === 'inline' || l.kind === 'hotspot') && !l.approved));
            const after = here.filter((l) => (l.kind === 'illustration' && !before.includes(l)) || l.kind === 'quote' || (l.kind === 'character' && l.placement === 'reveal'));
            const living = here.some((l) => l.kind === 'inline');
            const hot = here.find((l) => l.kind === 'hotspot' && l.id === hotspot);
            const count = annotations?.counts[pid] ?? 0;
            const fb = flashParas.get(pi);
            const picking = !!onPickParagraph;
            return (
              <div
                key={i}
                className={`cv-para${selectedPara === pi ? ' is-selected' : ''}${fb ? ` cv-para--fb cv-para--fb-${fb}` : ''}${annotations?.open === pid ? ' is-discussing' : ''}`}
                data-seg={seg}
                data-para={pi}
                data-pid={pid}
                data-b={i}
                {...(living ? { 'data-reach': '' } : {})}
              >
                {before.map(renderLayer)}
                <p
                  data-pid={pid}
                  data-pi={pi}
                  {...(b.quote ? { className: 'cv-md-quote' } : {})}
                  {...(picking
                    ? {
                        role: 'button',
                        tabIndex: 0,
                        'aria-pressed': selectedPara === pi,
                        onClick: () => { if (!window.getSelection()?.toString()) onPickParagraph?.(pi); },
                        onKeyDown: (e: ReactKeyboardEvent) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onPickParagraph?.(pi);
                          }
                        },
                      }
                    : {})}
                >
                  {paragraphText(pi, b.text, here, b.spans)}
                </p>
                {annotations?.enabled && (
                  <button
                    type="button"
                    className={`cv-note-btn${count ? ' has-notes' : ''}`}
                    onClick={() => annotations.onOpen(pid, pi)}
                    aria-expanded={annotations.open === pid}
                    aria-label={count ? `${count} ${count === 1 ? 'comment' : 'comments'} on this paragraph` : 'Comment on this paragraph'}
                  >
                    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M3 4h14v9H8l-4 3v-3H3z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
                    {count > 0 && <span className="cv-note-btn__n">{count}</span>}
                  </button>
                )}
                {openGloss && openGloss.pi === pi && <GlossCard entry={openGloss.entry} id={`gloss-${glossOpen}`} onClose={closeGloss} />}
                {hot && (
                  <div className="cv-hot-card" role="dialog" aria-label={hot.caption ?? 'Hidden detail'}>
                    {hot.image && <Illustration src={hot.image} alt={hot.caption ?? ''} />}
                    {hot.caption && <p>{hot.caption}</p>}
                    {hot.text && <p className="cv-hot-card__note">{hot.text}</p>}
                    <button type="button" className="link-btn" onClick={() => setHotspot(null)}>Close</button>
                  </div>
                )}
                {inline.map(renderLayer)}
                {after.map(renderLayer)}
                {annotations?.open === pid && annotations.panel}
              </div>
            );
          })}
        </div>
        {ending === 'seal' && (
          <div className="cv-end cv-end--seal" data-visible="">
            <span className="cv-seal">{design.motif !== 'none' ? <Motif kind={design.motif} size={30} /> : '✦'}</span>
            <span className="cv-end__label">end of chapter</span>
          </div>
        )}
        {ending === 'quote' && design.chapter.endingText && <p className="cv-end cv-end--quote" data-visible="">{design.chapter.endingText}</p>}
        {immersive && ending === 'none' && blocks.length > 0 && <Divider theme={base} />}
        {footer}
      </div>
      {ending === 'fade-out' && <div className="cv-fadeout" aria-hidden="true" />}

      {sel && selectionActions && (
        <div className="cv-selbar" style={{ left: sel.x, top: sel.y }} role="toolbar" aria-label="Selected words">
          {selectionActions.map((a) => (
            <button
              key={a.label}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                a.run(sel);
                setSel(null);
                window.getSelection()?.removeAllRanges();
              }}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
