import { useId, type CSSProperties } from 'react';
import { useAsset } from '../assets';
import type { CoverDesign, MotifKey } from '../design';
import { FONTS } from '../themes';

/** Motif glyphs. Stroke-based so they take the surrounding text/accent color. */
export function Motif({ kind, size = 28, className }: { kind: MotifKey; size?: number; className?: string }) {
  if (kind === 'none') return null;
  const common = { width: size, height: size, viewBox: '0 0 48 48', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, className, 'aria-hidden': true };
  switch (kind) {
    case 'eye':
      return (
        <svg {...common}>
          <path d="M4 24 C12 12 36 12 44 24 C36 36 12 36 4 24Z" />
          <circle cx="24" cy="24" r="7" />
          <circle cx="24" cy="24" r="2.6" fill="currentColor" />
          <path d="M24 9 v-4 M15 11 l-2 -3 M33 11 l2 -3" />
        </svg>
      );
    case 'halo':
      return (
        <svg {...common}>
          <ellipse cx="24" cy="18" rx="15" ry="5" />
          <ellipse cx="24" cy="18" rx="10" ry="2.8" opacity="0.5" />
          <path d="M24 26 v14 M17 33 h14" opacity="0.6" />
        </svg>
      );
    case 'wing':
      return (
        <svg {...common}>
          <path d="M24 40 C10 36 4 22 6 8 C12 16 18 18 24 20" />
          <path d="M24 40 C38 36 44 22 42 8 C36 16 30 18 24 20" />
          <path d="M10 18 C14 22 18 24 22 26 M38 18 C34 22 30 24 26 26 M12 28 C16 30 19 31 22 32 M36 28 C32 30 29 31 26 32" opacity="0.7" />
        </svg>
      );
    case 'rose':
      return (
        <svg {...common}>
          <path d="M24 10 C30 10 33 15 31 19 C29 23 22 23 20 19 C18 15 22 13 25 15" />
          <path d="M17 14 C12 20 15 28 24 28 C33 28 36 20 31 14" />
          <path d="M24 28 V44 M24 36 C20 33 16 34 14 36 M24 39 C28 36 32 37 34 39" />
        </svg>
      );
    case 'moon':
      return (
        <svg {...common}>
          <path d="M30 6 A18 18 0 1 0 42 32 A14 14 0 1 1 30 6Z" />
          <circle cx="36" cy="12" r="1" fill="currentColor" />
          <circle cx="41" cy="20" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'key':
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="8" />
          <circle cx="16" cy="16" r="3" />
          <path d="M22 22 L42 42 M34 34 l4 -4 M38 38 l4 -4" />
        </svg>
      );
    case 'sword':
      return (
        <svg {...common}>
          <path d="M24 4 L28 10 L28 32 L20 32 L20 10Z" />
          <path d="M14 32 H34 M24 32 V40 M21 44 h6" />
        </svg>
      );
    case 'feather':
      return (
        <svg {...common}>
          <path d="M38 6 C20 8 10 22 10 40 C24 38 36 28 38 6Z" />
          <path d="M10 40 L30 16 M16 30 h8 M20 24 h7" opacity="0.7" />
        </svg>
      );
    case 'star':
      return (
        <svg {...common}>
          <path d="M24 4 L27 21 L44 24 L27 27 L24 44 L21 27 L4 24 L21 21Z" />
        </svg>
      );
    case 'thorn':
      return (
        <svg {...common}>
          <path d="M4 30 C14 18 34 18 44 30" />
          <path d="M12 23 l-2 -6 M20 20 l0 -6 M28 20 l1 -6 M36 23 l3 -5 M16 21 l3 5 M32 21 l-3 5" />
        </svg>
      );
  }
}

export const PLATES = {
  lantern: 'Lantern window at night',
  battlefield: 'Dusty battlefield',
  garden: 'Garden after rain',
  cathedral: 'Cathedral library',
  sea: 'Moon over the sea',
} as const;
export type PlateKey = keyof typeof PLATES;
export const isPlate = (ref: string | null | undefined): ref is `plate:${PlateKey}` =>
  !!ref && ref.startsWith('plate:') && ref.slice(6) in PLATES;

/** Built-in vector illustrations (drawn for the app, not generated). */
export function Plate({ kind, className }: { kind: PlateKey; className?: string }) {
  const id = useId().replace(/:/g, '');
  const vb = '0 0 800 360';
  switch (kind) {
    case 'lantern':
      return (
        <svg viewBox={vb} className={className} role="img" aria-label={PLATES.lantern} preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id={`${id}g`} cx="50%" cy="48%" r="50%">
              <stop offset="0" stopColor="#ffd98a" stopOpacity="0.95" />
              <stop offset="0.35" stopColor="#c9893a" stopOpacity="0.45" />
              <stop offset="1" stopColor="#0d1222" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0b0f1d" />
              <stop offset="1" stopColor="#1e2740" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill={`url(#${id}s)`} />
          {Array.from({ length: 40 }, (_, i) => (
            <circle key={i} cx={(i * 197) % 800} cy={(i * 89) % 200} r={(i % 3) * 0.6 + 0.6} fill="#dfe6ff" opacity={0.25 + (i % 4) * 0.12} />
          ))}
          <path d="M0 300 L60 220 L90 260 L140 180 L190 270 L240 200 L280 290 L0 360Z M520 290 L580 190 L620 260 L680 170 L730 250 L800 210 L800 360 L520 360Z" fill="#070a14" />
          <circle cx="400" cy="170" r="150" fill={`url(#${id}g)`} />
          <circle cx="400" cy="170" r="92" fill="none" stroke="#c9a85a" strokeWidth="6" />
          <path d="M400 78 V262 M308 170 H492" stroke="#c9a85a" strokeWidth="3" opacity="0.8" />
          <path d="M392 196 q8 -40 8 -54 q0 14 8 54 q-8 10 -16 0Z" fill="#fff1c4" />
          <path d="M330 360 Q400 300 470 360Z" fill="#05070e" />
          <ellipse cx="610" cy="300" rx="16" ry="44" fill="#05070e" />
          <circle cx="610" cy="248" r="12" fill="#05070e" />
        </svg>
      );
    case 'battlefield':
      return (
        <svg viewBox={vb} className={className} role="img" aria-label={PLATES.battlefield} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#c9bfa8" />
              <stop offset="0.6" stopColor="#8f8470" />
              <stop offset="1" stopColor="#4c4538" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill={`url(#${id}s)`} />
          <circle cx="600" cy="90" r="38" fill="#efe6cf" opacity="0.7" />
          <path d="M0 210 L120 196 L200 210 L260 150 L300 150 L300 130 L330 130 L330 150 L380 150 L380 120 L410 120 L410 150 L470 150 L520 205 L800 190 L800 360 L0 360Z" fill="#6a604f" opacity="0.8" />
          <path d="M0 260 Q200 230 400 255 T800 245 L800 360 L0 360Z" fill="#3c362c" />
          {Array.from({ length: 26 }, (_, i) => {
            const x = 40 + i * 29 + ((i * 13) % 11);
            const h = 70 + ((i * 37) % 50);
            return <path key={i} d={`M${x} 300 L${x + 8} ${300 - h}`} stroke="#2a251e" strokeWidth="2.4" />;
          })}
          <path d="M0 320 Q400 290 800 320 L800 360 L0 360Z" fill="#2a251e" />
          <rect width="800" height="360" fill="#d9cfb6" opacity="0.18" />
        </svg>
      );
    case 'garden':
      return (
        <svg viewBox={vb} className={className} role="img" aria-label={PLATES.garden} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e9efe6" />
              <stop offset="1" stopColor="#c7d8c0" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill={`url(#${id}s)`} />
          <path d="M0 220 Q200 180 400 210 T800 200 L800 360 L0 360Z" fill="#a9c29e" />
          <path d="M0 270 Q260 240 520 265 T800 260 L800 360 L0 360Z" fill="#7f9f76" />
          {Array.from({ length: 18 }, (_, i) => {
            const x = 60 + i * 40;
            const y = 268 + ((i * 17) % 22);
            return (
              <g key={i}>
                <path d={`M${x} ${y + 40} Q${x - 4} ${y + 20} ${x} ${y}`} stroke="#4f6b49" strokeWidth="2" fill="none" />
                <circle cx={x} cy={y} r="9" fill="#fbf7f2" />
                <circle cx={x} cy={y} r="4" fill="#ead6dc" />
              </g>
            );
          })}
          {Array.from({ length: 30 }, (_, i) => (
            <path key={i} d={`M${(i * 53) % 800} ${(i * 29) % 160} l-3 10`} stroke="#9fb0b8" strokeWidth="1" opacity="0.6" />
          ))}
        </svg>
      );
    case 'cathedral':
      return (
        <svg viewBox={vb} className={className} role="img" aria-label={PLATES.cathedral} preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f3ecdc" />
              <stop offset="1" stopColor="#cdbf9e" />
            </linearGradient>
          </defs>
          <rect width="800" height="360" fill={`url(#${id}s)`} />
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} d={`M${80 + i * 160} 360 V140 Q${160 + i * 160} 30 ${240 + i * 160} 140 V360`} fill="none" stroke="#9a8150" strokeWidth="4" opacity="0.6" />
          ))}
          <path d="M340 60 L400 0 L460 60 V200 H340Z" fill="#fff7de" opacity="0.6" />
          {Array.from({ length: 6 }, (_, r) => (
            <rect key={r} x="40" y={180 + r * 28} width="720" height="4" fill="#7b6338" opacity="0.5" />
          ))}
        </svg>
      );
    case 'sea':
      return (
        <svg viewBox={vb} className={className} role="img" aria-label={PLATES.sea} preserveAspectRatio="xMidYMid slice">
          <rect width="800" height="360" fill="#141a33" />
          <circle cx="400" cy="110" r="50" fill="#f2ecd8" />
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M0 ${200 + i * 18} Q200 ${190 + i * 18} 400 ${200 + i * 18} T800 ${200 + i * 18}`} stroke="#8f9ac2" strokeWidth="1.5" fill="none" opacity={0.7 - i * 0.06} />
          ))}
          <path d="M380 200 L420 200 L410 360 L390 360Z" fill="#f2ecd8" opacity="0.25" />
        </svg>
      );
  }
}

/** Renders an illustration reference: a built-in plate, an uploaded/generated asset, or a URL. */
export function Illustration({ src, alt, className }: { src: string | null | undefined; alt: string; className?: string }) {
  const url = useAsset(isPlate(src) ? undefined : src);
  if (isPlate(src)) return <Plate kind={src.slice(6) as PlateKey} className={className} />;
  if (!url) return null;
  return <img className={className} src={url} alt={alt} loading="lazy" />;
}

/** Uncanny angelic figure for the archive: wheels within wheels, many eyes, folded wings. */
export function Seraph({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 400 400" className={className} style={style} aria-hidden="true">
      <defs>
        <radialGradient id="seraph-glow" cx="50%" cy="50%" r="50%">
          <stop className="fig-glow-a" offset="0" stopColor="#fffaf0" stopOpacity="1" />
          <stop className="fig-glow-b" offset="0.5" stopColor="#f4e3b4" stopOpacity="0.5" />
          <stop className="fig-glow-b" offset="1" stopColor="#f4e3b4" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="190" fill="url(#seraph-glow)" />
      <g className="seraph__wings" fill="#fffdf6" stroke="#b89a5a" strokeWidth="1.2">
        {[-1, 1].map((side) =>
          [0, 1, 2].map((tier) => (
            <path
              key={`${side}${tier}`}
              d={`M200 ${180 + tier * 22} C ${200 + side * (90 + tier * 20)} ${100 + tier * 40} ${200 + side * (170 - tier * 10)} ${140 + tier * 50} ${200 + side * (176 - tier * 18)} ${240 + tier * 30} C ${200 + side * 120} ${220 + tier * 20} ${200 + side * 60} ${210 + tier * 16} 200 ${200 + tier * 22}Z`}
              opacity={0.95 - tier * 0.2}
            />
          )),
        )}
      </g>
      <g className="seraph__ring" fill="none" stroke="#b89a5a">
        <ellipse cx="200" cy="200" rx="92" ry="92" strokeWidth="2" />
        <ellipse cx="200" cy="200" rx="92" ry="30" strokeWidth="1.4" opacity="0.8" />
        <ellipse cx="200" cy="200" rx="30" ry="92" strokeWidth="1.4" opacity="0.8" />
      </g>
      <g className="seraph__eyes">
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          const x = 200 + Math.cos(a) * 92;
          const y = 200 + Math.sin(a) * 92;
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <path className="seraph__lid" d="M-11 0 C-6 -7 6 -7 11 0 C6 7 -6 7 -11 0Z" fill="#fffdf6" stroke="#8a6b2f" strokeWidth="1.2" />
              <circle r="3.4" fill="#3a3024" className="seraph__pupil" />
            </g>
          );
        })}
      </g>
      <g transform="translate(200 200)">
        <path className="seraph__lid" d="M-16 0 C-9 -11 9 -11 16 0 C9 11 -9 11 -16 0Z" fill="#fffdf6" stroke="#8a6b2f" strokeWidth="1.5" />
        <circle r="6" fill="#2a2016" className="seraph__pupil" />
        <circle r="1.6" cx="-2" cy="-2" fill="#fff" />
      </g>
      <ellipse cx="200" cy="84" rx="40" ry="8" fill="none" stroke="#c9a85a" strokeWidth="3" className="seraph__halo" />
    </svg>
  );
}

/** A 3D book: front cover with the story's cover design, a spine and page edges. */
export function BookCover({
  title,
  author,
  cover,
  className,
  tilt = true,
}: {
  title: string;
  author: string;
  cover: CoverDesign;
  className?: string;
  tilt?: boolean;
}) {
  const img = useAsset(cover.style === 'image' && !isPlate(cover.image) ? cover.image : undefined);
  const plate = cover.style === 'image' && isPlate(cover.image) ? (cover.image.slice(6) as PlateKey) : undefined;
  const style = {
    '--c-bg': cover.bg,
    '--c-bg2': cover.bg2,
    '--c-ink': cover.ink,
    '--c-accent': cover.accent,
    '--c-font': FONTS[cover.titleFont]?.stack ?? FONTS.cormorant.stack,
  } as CSSProperties;
  return (
    <div
      className={`book${tilt ? ' book--tilt' : ''} book--${cover.style} book--frame-${cover.frame} ${className ?? ''}`}
      style={style}
      onPointerMove={
        tilt
          ? (e) => {
              const r = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -14}deg`);
              e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 22 - 18}deg`);
            }
          : undefined
      }
      onPointerLeave={tilt ? (e) => { e.currentTarget.style.removeProperty('--rx'); e.currentTarget.style.removeProperty('--ry'); } : undefined}
    >
      <div className="book__body">
        <div className="book__front">
          {img && <img className="book__img" src={img} alt="" />}
          {plate && <Plate kind={plate} className="book__img" />}
          <div className="book__frame" aria-hidden="true" />
          <div className="book__motif"><Motif kind={cover.motif} size={46} /></div>
          <div className="book__text">
            <span className="book__title">{title}</span>
            {cover.subtitle && <span className="book__subtitle">{cover.subtitle}</span>}
            <span className="book__author">{author}</span>
          </div>
          <div className="book__shine" aria-hidden="true" />
        </div>
        <div className="book__spine" aria-hidden="true"><span>{title}</span></div>
        <div className="book__pages" aria-hidden="true" />
      </div>
    </div>
  );
}
