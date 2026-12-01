import type { ReactElement } from 'react';

/**
 * Nyxoria's line icons. One pen, one weight: 24px grid, 1.5px round strokes, drawn slightly loose
 * so they sit with the engravings rather than looking machine-made. Decorative by default;
 * pass `title` when an icon is the only content of a control.
 */
export type IconName =
  | 'search'
  | 'bell'
  | 'mail'
  | 'library'
  | 'quill'
  | 'gallery'
  | 'cabinet'
  | 'compass'
  | 'door'
  | 'lantern'
  | 'candle'
  | 'heart'
  | 'tear'
  | 'snow'
  | 'smile'
  | 'menu'
  | 'close'
  | 'bookmark'
  | 'comment'
  | 'sound'
  | 'mute'
  | 'wand'
  | 'eye'
  | 'moon'
  | 'sun'
  | 'sliders'
  | 'list'
  | 'user'
  | 'arrow-right'
  | 'arrow-left'
  | 'plus'
  | 'check'
  | 'star';

const PATHS: Record<IconName, ReactElement> = {
  search: <><circle cx="10.5" cy="10.5" r="6.2" /><path d="M15.2 15.4 L20.3 20.4" /></>,
  bell: <><path d="M6.2 16.6 c1.1-1.2 1.3-2.6 1.3-5 c0-2.9 2-4.9 4.5-4.9 s4.5 2 4.5 4.9 c0 2.4 .2 3.8 1.3 5 Z" /><path d="M10.3 19.2 c.6 .9 2.8 .9 3.4 0 M12 4.4 v2.2" /></>,
  mail: <><path d="M3.8 6.6 h16.4 v11 H3.8 Z" /><path d="M4.2 7.1 L12 13.1 L19.8 7.1" /></>,
  library: <><path d="M4.5 19.5 V5.3 h3.2 v14.2 M7.7 19.5 V7 h3 v12.5" /><path d="M11.8 19.6 L14.6 6.4 L17.6 7 L14.9 20.1 Z" /><path d="M3.4 19.8 h17.4" /></>,
  quill: <><path d="M19.6 4.2 C12.8 5 7.6 10.4 6.6 17.6 C11.4 16.4 17.6 12.2 19.6 4.2 Z" /><path d="M6.6 17.6 L4.2 20 M9.2 14.6 h4.1 M11.4 11.4 h4" /></>,
  gallery: <><path d="M4.2 4.6 h15.6 v14.8 H4.2 Z" /><path d="M6.6 7 h10.8 v10 H6.6 Z" /><path d="M7 15.8 l3.2-3.6 2.4 2.4 1.6-1.6 3 2.8" /><circle cx="14.6" cy="9.6" r="1" /></>,
  cabinet: <><path d="M4.6 3.8 h14.8 v16.4 H4.6 Z" /><path d="M4.6 9.3 h14.8 M4.6 14.7 h14.8 M10.6 6.5 h2.8 M10.6 12 h2.8 M10.6 17.4 h2.8" /></>,
  compass: <><path d="M12 2.8 L13.5 10.5 L21.2 12 L13.5 13.5 L12 21.2 L10.5 13.5 L2.8 12 L10.5 10.5 Z" /><path d="M7.4 7.4 l1.9 1.9 M16.6 16.6 l-1.9-1.9 M16.6 7.4 l-1.9 1.9 M7.4 16.6 l1.9-1.9" /></>,
  door: <><path d="M6 20.4 V9.6 C6 6 8.7 3.6 12 3.6 s6 2.4 6 6 v10.8" /><path d="M4.2 20.4 h15.6 M14.4 13 v1.4" /></>,
  lantern: <><path d="M10 3.6 h4 M12 3.6 V5.2 M8.6 5.2 h6.8 l1.2 2.6 v9.4 l-1.6 2.2 H9 L7.4 17.2 V7.8 Z" /><path d="M12 10.2 c-1.1 1.3-1.2 2.6 0 3.8 c1.2-1.2 1.1-2.5 0-3.8 Z" /></>,
  candle: <><path d="M9.2 10.4 h5.6 v9.8 H9.2 Z" /><path d="M12 3.6 c-1.6 1.9-1.6 3.6 0 4.7 c1.6-1.1 1.6-2.8 0-4.7 Z M12 8.3 v2.1 M7.4 20.2 h9.2" /></>,
  heart: <path d="M12 19.6 C5.4 15.2 3.8 11.8 4.4 9 C5 6.4 7.2 5.2 9.1 5.4 c1.3 .1 2.3 .9 2.9 2 c.6-1.1 1.6-1.9 2.9-2 c1.9-.2 4.1 1 4.7 3.6 c.6 2.8-1 6.2-7.6 10.6 Z" />,
  tear: <path d="M12 3.8 C9.4 8 6.8 10.8 6.8 14.4 a5.2 5.2 0 0 0 10.4 0 C17.2 10.8 14.6 8 12 3.8 Z" />,
  snow: <path d="M12 3.6 V20.4 M4.7 7.8 L19.3 16.2 M4.7 16.2 L19.3 7.8 M10 5 l2 1.8 2-1.8 M10 19 l2-1.8 2 1.8 M5.4 10.4 l2.6 .5 -.8 2.6 M18.6 13.6 l-2.6-.5 .8-2.6 M5.4 13.6 l2.6-.5 -.8-2.6 M18.6 10.4 l-2.6 .5 .8 2.6" />,
  smile: <><circle cx="12" cy="12" r="8.2" /><path d="M8.6 13.6 c1.8 2.3 5 2.3 6.8 0 M9.3 9.6 h.01 M14.7 9.6 h.01" /></>,
  menu: <path d="M4.4 7 h15.2 M4.4 12 h15.2 M4.4 17 h10.4" />,
  close: <path d="M6.4 6.4 L17.6 17.6 M17.6 6.4 L6.4 17.6" />,
  bookmark: <path d="M7 3.8 h10 v16.4 l-5-3.8 -5 3.8 Z" />,
  comment: <path d="M4.4 5.4 h15.2 v10 h-8.4 L7 19.2 v-3.8 H4.4 Z" />,
  sound: <><path d="M4.6 9.4 h3.2 l4.4-3.8 v12.8 l-4.4-3.8 H4.6 Z" /><path d="M15.4 9 c1.3 1.6 1.3 4.4 0 6 M17.8 6.8 c2.6 2.9 2.6 7.5 0 10.4" /></>,
  mute: <><path d="M4.6 9.4 h3.2 l4.4-3.8 v12.8 l-4.4-3.8 H4.6 Z" /><path d="M15.6 9.6 l4.4 4.8 M20 9.6 l-4.4 4.8" /></>,
  wand: <><path d="M4.4 19.6 L15 9" /><path d="M16.8 3.6 l.7 2 2 .7 -2 .7 -.7 2 -.7-2 -2-.7 2-.7 Z M8.2 4.6 l.4 1.2 1.2 .4 -1.2 .4 -.4 1.2 -.4-1.2 -1.2-.4 1.2-.4 Z" /></>,
  eye: <><path d="M3 12 C6 7 18 7 21 12 C18 17 6 17 3 12 Z" /><circle cx="12" cy="12" r="2.8" /></>,
  moon: <path d="M15.8 3.8 A8.4 8.4 0 1 0 20.4 15.6 A6.6 6.6 0 0 1 15.8 3.8 Z" />,
  sun: <><circle cx="12" cy="12" r="3.8" /><path d="M12 3 v2.2 M12 18.8 V21 M3 12 h2.2 M18.8 12 H21 M5.6 5.6 l1.6 1.6 M16.8 16.8 l1.6 1.6 M5.6 18.4 l1.6-1.6 M16.8 7.2 l1.6-1.6" /></>,
  sliders: <path d="M5 6.4 h8 M17 6.4 h2 M5 12 h3 M12 12 h7 M5 17.6 h10 M19 17.6 h0 M15 4.6 v3.6 M10 10.2 v3.6 M17 15.8 v3.6" />,
  list: <path d="M8.6 6.6 h11 M8.6 12 h11 M8.6 17.4 h11 M4.6 6.6 h.01 M4.6 12 h.01 M4.6 17.4 h.01" />,
  user: <><circle cx="12" cy="8.4" r="3.8" /><path d="M4.8 20.2 c.8-3.8 3.6-5.8 7.2-5.8 s6.4 2 7.2 5.8" /></>,
  'arrow-right': <path d="M4.6 12 h14.4 M14 7 l5 5 -5 5" />,
  'arrow-left': <path d="M19.4 12 H5 M10 7 l-5 5 5 5" />,
  plus: <path d="M12 5 v14 M5 12 h14" />,
  check: <path d="M5 12.6 l4.4 4.2 L19 7.4" />,
  star: <path d="M12 4 l2.4 5.2 5.6 .6 -4.2 3.8 1.2 5.6 L12 16.4 7 19.2 8.2 13.6 4 9.8 l5.6-.6 Z" />,
};

export function Icon({ name, size = 18, title, className }: { name: IconName; size?: number; title?: string; className?: string }) {
  return (
    <svg
      className={`icon${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title && <title>{title}</title>}
      {PATHS[name]}
    </svg>
  );
}
