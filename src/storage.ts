import { useCallback, useRef, useState } from 'react';

export type NoticeKind = 'error' | 'info';
export interface Notice {
  message: string;
  kind: NoticeKind;
  /** An optional link shown after the message. */
  link?: { href: string; label: string };
}

const NOTICE_EVENT = 'kindly:notice';

export function notify(message: string, kind: NoticeKind = 'info', link?: Notice['link']): void {
  window.dispatchEvent(new CustomEvent<Notice>(NOTICE_EVENT, { detail: { message, kind, link } }));
}
export const NOTICE_EVENT_NAME = NOTICE_EVENT;

const isPlain = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (isPlain(fallback) && isPlain(parsed)) return { ...fallback, ...parsed } as T;
    if (Array.isArray(fallback) !== Array.isArray(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): { ok: true } | { ok: false; error: string } {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (e) {
    const quota =
      e instanceof DOMException &&
      (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return {
      ok: false,
      error: quota
        ? 'This device has no room left to save that. Try a smaller image or remove saved images in the Studio. Your change is visible now but will not survive a reload.'
        : 'Saving on this device failed (storage may be blocked in this browser). Your change is visible now but will not survive a reload.',
    };
  }
}

/** useState that mirrors to localStorage and reports save failures to the user. */
export function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => readJSON(key, initial));
  const ref = useRef(value);

  const set = useCallback(
    (update: T | ((prev: T) => T)) => {
      const next = typeof update === 'function' ? (update as (p: T) => T)(ref.current) : update;
      ref.current = next;
      setValue(next);
      const result = writeJSON(key, next);
      if (!result.ok) notify(result.error, 'error');
    },
    [key],
  );

  return [value, set] as const;
}
