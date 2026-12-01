import { useEffect, useState } from 'react';

/**
 * Image/audio assets live in IndexedDB (localStorage is too small for covers and illustrations).
 * Designs store a reference string "asset:<id>". Plain URLs and data URLs pass through unchanged.
 */
const DB = 'kindly-assets';
const STORE = 'assets';
export const ASSET_PREFIX = 'asset:';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function putAsset(blob: Blob): Promise<string> {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  await tx('readwrite', (s) => s.put(blob, id));
  return ASSET_PREFIX + id;
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

const cache = new Map<string, string>();

export async function resolveAsset(ref: string): Promise<string | undefined> {
  if (!ref.startsWith(ASSET_PREFIX)) return ref;
  const hit = cache.get(ref);
  if (hit) return hit;
  const blob = await tx<Blob | undefined>('readonly', (s) => s.get(ref.slice(ASSET_PREFIX.length)) as IDBRequest<Blob | undefined>);
  if (!blob) return undefined;
  const url = URL.createObjectURL(blob);
  cache.set(ref, url);
  return url;
}

export async function deleteAsset(ref: string): Promise<void> {
  if (!ref.startsWith(ASSET_PREFIX)) return;
  const url = cache.get(ref);
  if (url) URL.revokeObjectURL(url);
  cache.delete(ref);
  await tx('readwrite', (s) => s.delete(ref.slice(ASSET_PREFIX.length)));
}

/** Resolves an asset reference (or plain URL) to something an <img> or CSS url() can use. */
export function useAsset(ref: string | null | undefined): string | undefined {
  const [url, setUrl] = useState<string | undefined>(() =>
    ref && !ref.startsWith(ASSET_PREFIX) ? ref : ref ? cache.get(ref) : undefined,
  );
  useEffect(() => {
    let alive = true;
    if (!ref) {
      setUrl(undefined);
      return;
    }
    resolveAsset(ref)
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setUrl(undefined));
    return () => {
      alive = false;
    };
  }, [ref]);
  return url;
}
