import type { CSSProperties, ElementType, ReactNode } from 'react';
import { NYX } from '../content/credits';

/**
 * Nyxoria's materials: paper, tape, pressed flowers, pinned moths, margin notes, engravings and lanterns.
 * Everything is either a credited public-domain image (src/content/credits.ts) or drawn here in SVG/CSS.
 */

/** A slightly tilted sheet of grained paper, optionally with a torn edge and tape. */
export function PaperCard({
  children,
  tilt = 0,
  torn,
  tape,
  className,
  as: Tag = 'div',
  ...rest
}: {
  children: ReactNode;
  /** Degrees; keep within ±3. */
  tilt?: number;
  torn?: 'top' | 'bottom' | 'both';
  tape?: 'left' | 'right' | 'both' | 'top';
  className?: string;
  as?: ElementType;
} & Record<string, unknown>) {
  return (
    <Tag className={`paper${torn ? ` paper--torn-${torn}` : ''}${className ? ` ${className}` : ''}`} style={{ '--tilt': `${tilt}deg` } as CSSProperties} {...rest}>
      {(tape === 'left' || tape === 'both') && <Tape className="tape--tl" />}
      {(tape === 'right' || tape === 'both') && <Tape className="tape--tr" />}
      {tape === 'top' && <Tape className="tape--top" />}
      {children}
    </Tag>
  );
}

export function Tape({ className }: { className?: string }) {
  return <span className={`tape${className ? ` ${className}` : ''}`} aria-hidden="true" />;
}

export function PressedRose({ variant = 'centifolia', className, style }: { variant?: 'centifolia' | 'gallica'; className?: string; style?: CSSProperties }) {
  const c = NYX[`rose-${variant}`];
  return <img className={`pressed-rose${className ? ` ${className}` : ''}`} src={c.src} alt="" aria-hidden="true" loading="lazy" decoding="async" style={style} />;
}

export function Moth({ variant = 'tiger', className, style }: { variant?: 'tiger' | 'spread' | 'small'; className?: string; style?: CSSProperties }) {
  const c = NYX[`moth-${variant}`];
  return <img className={`moth${className ? ` ${className}` : ''}`} src={c.src} alt="" aria-hidden="true" loading="lazy" decoding="async" style={style} />;
}

/** A handwritten note in the margin. Short phrases only; it is decoration, not content. */
export function MarginNote({ children, tilt = -2, className }: { children: ReactNode; tilt?: number; className?: string }) {
  return (
    <p className={`margin-note${className ? ` ${className}` : ''}`} style={{ '--tilt': `${tilt}deg` } as CSSProperties}>
      {children}
    </p>
  );
}

export type EngravingId = 'library' | 'bodleian' | 'drawbridge' | 'staircase';

/** A public-domain engraving, toned by CSS for twilight (silver lines on dusk) or daylight (ink on parchment). */
export function Engraving({ id, className, decorative = true, style }: { id: EngravingId; className?: string; decorative?: boolean; style?: CSSProperties }) {
  const c = NYX[`engraving-${id}`];
  return (
    <img
      className={`engraving${className ? ` ${className}` : ''}`}
      src={c.src}
      alt={decorative ? '' : c.alt}
      aria-hidden={decorative ? true : undefined}
      loading="lazy"
      decoding="async"
      style={style}
    />
  );
}

/** A hanging lantern. Its flame flickers only when motion is allowed. */
export function Lantern({ size = 48, lit = true, className, label }: { size?: number; lit?: boolean; className?: string; label?: string }) {
  return (
    <svg
      className={`lantern${lit ? ' is-lit' : ''}${className ? ` ${className}` : ''}`}
      width={size}
      height={size * 1.6}
      viewBox="0 0 60 96"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {lit && <ellipse className="lantern__glow" cx="30" cy="56" rx="28" ry="30" />}
      <path className="lantern__chain" d="M30 0 V10 M27 10 h6" />
      <path className="lantern__frame" d="M22 12 h16 l3 8 H19 Z M17 22 h26 v44 l-4 8 H21 l-4-8 Z M30 22 V74 M17 44 h26" />
      {lit && <path className="lantern__flame" d="M30 40 c-5 6 -5 12 0 15 c5 -3 5 -9 0 -15 Z" />}
      <path className="lantern__base" d="M21 74 h18 l-2 6 H23 Z M30 80 v6" />
    </svg>
  );
}

/** A small hand-cut paper label, like the tags on archive drawers. */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={`nyx-label${className ? ` ${className}` : ''}`}>{children}</span>;
}
