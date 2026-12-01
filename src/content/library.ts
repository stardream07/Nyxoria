import rawCatalog from './library/catalog.json';
import { sanitizeStory } from './index';
import type { Story } from '../types';

/**
 * The public-domain library: complete works shelved beside the fan works.
 * Loaded on demand (see store.tsx) so the ~650 KB of text stays out of the main bundle.
 * Metadata lives in ./library/catalog.json, chapter text in ./library/text/*.txt.
 */
const texts = import.meta.glob<string>('./library/text/*.txt', { query: '?raw', import: 'default', eager: true });

export const libraryStories: Story[] = (Array.isArray(rawCatalog) ? (rawCatalog as unknown[]) : [])
  .map((s) => sanitizeStory(s, 'bundled', (file) => texts[`./library/text/${file}`]))
  .filter((s): s is Story => s !== null && s.publicDomain !== undefined);
