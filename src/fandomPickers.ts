import type { PickerGroup } from './components/TagPicker';
import { shipCharacters } from './content/fandomSeed';
import { sameTag, shipNamesOf } from './taxonomy';
import type { Fandom } from './types';

/** Fandom picker groups, one per shelf, searchable by other names ("Kimetsu no Yaiba" finds Demon Slayer). */
export function fandomPickerGroups(fandoms: Fandom[]): PickerGroup[] {
  return [...new Set(fandoms.map((f) => f.group))].map((g) => {
    const list = fandoms.filter((f) => f.group === g);
    return { group: g, options: list.map((f) => f.name), keywords: Object.fromEntries(list.filter((f) => f.aliases.length).map((f) => [f.name, f.aliases])) };
  });
}

/** Ship nicknames for a fandom's relationships, as picker notes ("Drarry"). */
export function shipNotes(f: Fandom): Record<string, string> {
  return Object.fromEntries(f.relationships.map((r) => [r, shipNamesOf(f, r).join(', ')]).filter(([, n]) => n));
}

/** Relationship picker groups for the chosen fandoms. */
export function shipPickerGroups(chosen: Fandom[]): PickerGroup[] {
  return chosen.filter((f) => f.relationships.length).map((f) => ({ group: f.name, options: f.relationships, notes: shipNotes(f) }));
}

/** Same people, same kind, in any order: "Sherlock Holmes/John Watson" is "John Watson/Sherlock Holmes". */
function samePair(a: string, b: string) {
  if (sameTag(a, b)) return true;
  if (a.includes('/') !== b.includes('/')) return false;
  const people = (s: string) => shipCharacters(s).map((c) => c.toLowerCase()).sort().join('|');
  return people(a) === people(b);
}

/** Every nickname of a relationship across the library, for search ("Johnlock" finds John Watson/Sherlock Holmes). */
export function nicknamesFor(fandoms: Fandom[], rel: string): string[] {
  return [...new Set(fandoms.flatMap((f) => f.relationships.filter((r) => samePair(r, rel)).flatMap((r) => shipNamesOf(f, r))))];
}
