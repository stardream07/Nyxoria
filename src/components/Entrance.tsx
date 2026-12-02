import { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { NYX } from '../content/credits';
import { useReducedMotion } from './Effects';
import { Lantern } from './Nyx';

const SEEN_KEY = 'kindly.entrance.v1';
let playedThisLoad = false;

/** Whether the doorway should play now, given the reader's choice. */
export function entranceDue(pref: 'first' | 'always' | 'never'): boolean {
  if (pref === 'never' || playedThisLoad) return false;
  if (pref === 'always') return true;
  try {
    return localStorage.getItem(SEEN_KEY) !== '1';
  } catch {
    return false;
  }
}
/** Marked when it starts, so closing the tab halfway still counts as having arrived. */
export function markEntrance() {
  playedThisLoad = true;
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* private mode: it simply plays again next time */
  }
}
export const REPLAY_EVENT = 'nyx:entrance';

/**
 * The doorway between the shelves: two carved doors part, warm light spills out, and you walk through.
 * About three seconds; Skip, Escape or Enter end it at once. With reduced motion it is a single short fade.
 * Animations use the Web Animations API, so the reduced-motion fade still runs under the global CSS rule.
 */
export function Entrance({ onDone }: { onDone: () => void }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const done = useRef(false);
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    // Release the page before handing focus back (unmount cleanup runs too late for that).
    document.getElementById('root')?.removeAttribute('inert');
    onDone();
  }, [onDone]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.getElementById('root');
    root?.setAttribute('inert', '');
    skipRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        finish();
      }
    };
    document.addEventListener('keydown', onKey);

    const q = (s: string) => el.querySelector<HTMLElement>(s)!;
    const anims: Animation[] = [];
    if (reduced) {
      anims.push(el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 600, easing: 'ease-out', fill: 'forwards' }));
    } else {
      const ease = 'cubic-bezier(.6,.04,.28,1)';
      anims.push(q('.entrance__door--l').animate([{ transform: 'perspective(1400px) rotateY(0deg)' }, { transform: 'perspective(1400px) rotateY(-78deg)' }], { duration: 1500, delay: 500, easing: ease, fill: 'forwards' }));
      anims.push(q('.entrance__door--r').animate([{ transform: 'perspective(1400px) rotateY(0deg)' }, { transform: 'perspective(1400px) rotateY(78deg)' }], { duration: 1500, delay: 500, easing: ease, fill: 'forwards' }));
      anims.push(q('.entrance__light').animate([{ opacity: 0.15, transform: 'scale(0.7)' }, { opacity: 1, transform: 'scale(1.25)' }], { duration: 1600, delay: 450, easing: 'ease-out', fill: 'forwards' }));
      anims.push(q('.entrance__word').animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 1100, easing: 'ease-out', fill: 'forwards' }));
      anims.push(q('.entrance__stage').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.55)' }], { duration: 800, delay: 2150, easing: 'ease-in', fill: 'forwards' }));
      anims.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, delay: 2300, easing: 'ease-in', fill: 'forwards' }));
    }
    anims[anims.length - 1].finished.then(finish, () => {});
    const safety = window.setTimeout(finish, reduced ? 1000 : 3400);
    return () => {
      root?.removeAttribute('inert');
      document.removeEventListener('keydown', onKey);
      window.clearTimeout(safety);
      for (const a of anims) a.cancel();
    };
  }, [reduced, finish]);

  return createPortal(
    <div ref={ref} className={`entrance${reduced ? ' entrance--still' : ''}`} role="dialog" aria-modal="true" aria-label="Entering Nyxoria">
      <div className="entrance__shelves" aria-hidden="true">
        <img src={NYX['engraving-bodleian'].src} alt="" className="entrance__shelf entrance__shelf--l" />
        <img src={NYX['engraving-bodleian'].src} alt="" className="entrance__shelf entrance__shelf--r" />
      </div>
      <div className="entrance__stage" aria-hidden="true">
        <div className="entrance__arch">
          <div className="entrance__beyond">
            <img src={NYX['engraving-library'].src} alt="" className="entrance__hall" />
            <div className="entrance__light" />
            <Lantern size={46} className="entrance__lantern" />
          </div>
          <div className="entrance__door entrance__door--l"><span className="entrance__ring" /></div>
          <div className="entrance__door entrance__door--r"><span className="entrance__ring" /></div>
        </div>
        <p className="entrance__word">Nyxoria</p>
      </div>
      <button ref={skipRef} type="button" className="entrance__skip" onClick={finish}>
        Skip the entrance
      </button>
    </div>,
    document.body,
  );
}
