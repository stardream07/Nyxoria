/**
 * Public-domain illustrations hung in the Gallery beside readers' fan art. Read-only: merged in at read time,
 * never stored in a profile, and nobody can edit or take them down. Readers can love and discuss them.
 * Every licence was read from the file's Wikimedia Commons page (extmetadata, December 2026). All the artists
 * died more than 70 years ago and every plate was published before 1929, so each is public domain both in the
 * United States and in countries with a life-plus-70-years term.
 * Changes: resized and re-encoded as WebP; where noted per plate, printed captions and page margins were cropped
 * away, or a blank text-wrap corner was made transparent.
 */
import type { Artwork } from '../../community';
import tennielCheshire from '../../assets/gallery/tenniel-cheshire.webp';
import tennielTeaparty from '../../assets/gallery/tenniel-teaparty.webp';
import pagetFire from '../../assets/gallery/paget-fire.webp';
import pagetPhotograph from '../../assets/gallery/paget-photograph.webp';
import leechMarley from '../../assets/gallery/leech-marley.webp';
import leechFezziwig from '../../assets/gallery/leech-fezziwig.webp';
import clarkeUsher from '../../assets/gallery/clarke-usher.webp';
import clarkeMasque from '../../assets/gallery/clarke-masque.webp';
import rackhamWillows from '../../assets/gallery/rackham-6.webp';
import rackhamGossips from '../../assets/gallery/rackham-10.webp';
import cranePrince from '../../assets/gallery/crane-prince.webp';
import hoodSwallows from '../../assets/gallery/hood-24.webp';

/** The person credited for archive plates; no profile can have this id. */
export const ARCHIVE_ID = 'archive:public-domain';

export interface PlateCredit {
  artist: string;
  /** Year of first publication. */
  year: number;
  origin: string;
  holder: string;
  license: 'Public domain' | 'CC0 1.0';
  /** Wikimedia Commons file page the licence was read from. */
  page: string;
  /** How Nyxoria altered the scan. Defaults to the caption-and-margins crop. */
  changes?: string;
}
export const PLATE_CHANGES = 'Caption and page margins cropped, resized.';
const AS_SCANNED = 'Resized and re-encoded; otherwise as scanned.';
export type ArchivePlate = Artwork & { credit: PlateCredit };

/** Commons file page for a file title. */
const C = (s: string) => `https://commons.wikimedia.org/wiki/${encodeURIComponent(s.replace(/ /g, '_')).replace('%3A', ':')}`;
const base = { ownerId: ARCHIVE_ID, description: '', characters: [] as string[], tags: [] as string[], warnings: ['No warnings apply'], spoiler: false };
const at = (year: number) => Date.UTC(year, 0, 1);

export const ARCHIVE_PLATES: ArchivePlate[] = [
  {
    ...base,
    id: 'pd-tenniel-cheshire',
    title: 'The Cheshire Cat',
    image: tennielCheshire,
    alt: 'Alice, seen from behind with her hands clasped, looks up at a large striped cat grinning down from the branch of a tree.',
    description: 'Alice meets the Cheshire Cat, from the first edition of Alice’s Adventures in Wonderland.',
    fandoms: ['Alice in Wonderland'],
    characters: ['Alice', 'Cheshire Cat'],
    tags: ['Engraving'],
    rating: 'general',
    storyId: 'alices-adventures-in-wonderland',
    at: at(1865),
    credit: { artist: 'John Tenniel', year: 1865, origin: 'Alice’s Adventures in Wonderland (London: Macmillan, 1865)', holder: 'Scan via Wikimedia Commons', license: 'Public domain', page: C('File:Alice par John Tenniel 23.png'), changes: AS_SCANNED },
  },
  {
    ...base,
    id: 'pd-tenniel-teaparty',
    title: 'A Mad Tea-Party',
    image: tennielTeaparty,
    alt: 'Alice sits sulking in a large armchair at a long table laid with teacups, beside the March Hare, a sleeping Dormouse and the Hatter in his tall hat.',
    description: 'The tea-party that never ends, from the first edition.',
    fandoms: ['Alice in Wonderland'],
    characters: ['Alice', 'March Hare', 'Dormouse', 'The Hatter'],
    tags: ['Engraving', 'Humor'],
    rating: 'general',
    storyId: 'alices-adventures-in-wonderland',
    at: at(1865),
    credit: { artist: 'John Tenniel', year: 1865, origin: 'Alice’s Adventures in Wonderland (London: Macmillan, 1865)', holder: 'Scan via Wikimedia Commons', license: 'Public domain', page: C('File:Alice par John Tenniel 25.png'), changes: AS_SCANNED },
  },
  {
    ...base,
    id: 'pd-paget-fire',
    title: '“Then he stood before the fire”',
    image: pagetFire,
    alt: 'Sherlock Holmes stands with his hands in his pockets by the mantelpiece while Dr Watson sits in an armchair, one hand raised as he talks.',
    description: 'Holmes and Watson at Baker Street, from the first publication of A Scandal in Bohemia in The Strand Magazine.',
    fandoms: ['Sherlock Holmes'],
    characters: ['Sherlock Holmes', 'John Watson'],
    tags: ['Victorian London'],
    rating: 'general',
    storyId: 'a-scandal-in-bohemia',
    at: at(1891),
    credit: { artist: 'Sidney Paget', year: 1891, origin: 'The Strand Magazine, July 1891, p. 62', holder: 'Scan via Wikimedia Commons', license: 'Public domain', page: C('File:A Scandal in Bohemia-01.jpg'), changes: 'The blank corner the magazine left for its text made transparent, resized.' },
  },
  {
    ...base,
    id: 'pd-paget-photograph',
    title: '“This photograph!”',
    image: pagetPhotograph,
    alt: 'The King of Bohemia in a fur-trimmed coat and tall boots stands facing Holmes, who holds out a photograph, while Watson looks on.',
    description: 'The case closes with a photograph and a request, from The Strand Magazine.',
    fandoms: ['Sherlock Holmes'],
    characters: ['Sherlock Holmes', 'John Watson', 'King of Bohemia'],
    tags: ['Victorian London'],
    rating: 'general',
    storyId: 'a-scandal-in-bohemia',
    at: at(1891),
    credit: { artist: 'Sidney Paget', year: 1891, origin: 'The Strand Magazine, July 1891, p. 74', holder: 'Scan via Wikimedia Commons', license: 'Public domain', page: C('File:A Scandal in Bohemia-10.jpg'), changes: AS_SCANNED },
  },
  {
    ...base,
    id: 'pd-leech-marley',
    title: 'Marley’s Ghost',
    image: leechMarley,
    alt: 'Scrooge in a nightcap and gown shrinks back in his chair by the fire as the pale ghost of Marley, wrapped in chains and cash boxes, stands before him beside a candle.',
    description: 'A hand-coloured etching from the first edition of A Christmas Carol.',
    fandoms: ['A Christmas Carol'],
    characters: ['Ebenezer Scrooge', 'Jacob Marley'],
    tags: ['Ghost Story', 'Christmas'],
    rating: 'general',
    storyId: 'a-christmas-carol',
    at: at(1843),
    credit: { artist: 'John Leech', year: 1843, origin: 'A Christmas Carol (London: Chapman & Hall, 1843)', holder: 'Scan via Wikimedia Commons', license: 'Public domain', page: C("File:Marley's Ghost-John Leech, 1843.jpg") },
  },
  {
    ...base,
    id: 'pd-leech-fezziwig',
    title: 'Mr Fezziwig’s Ball',
    image: leechFezziwig,
    alt: 'Round, red-cheeked Mr and Mrs Fezziwig dance hand in hand under a sprig of mistletoe while a fiddler plays and a crowd of guests and children watch.',
    description: 'The frontispiece of the first edition, hand-coloured.',
    fandoms: ['A Christmas Carol'],
    characters: ['Mr Fezziwig', 'Mrs Fezziwig'],
    tags: ['Christmas', 'Hopeful'],
    rating: 'general',
    storyId: 'a-christmas-carol',
    at: at(1843),
    credit: { artist: 'John Leech', year: 1843, origin: 'A Christmas Carol (London: Chapman & Hall, 1843), frontispiece', holder: 'The British Library', license: 'CC0 1.0', page: C("File:Mr Fezziwig's Ball - A Christmas Carol (1843), frontispiece - BL.jpg") },
  },
  {
    ...base,
    id: 'pd-clarke-masque',
    title: '“The dagger dropped gleaming upon the sable carpet”',
    image: clarkeMasque,
    alt: 'A tall masked figure wrapped in pale grave-cloths holds up a mask in a black-and-white ballroom, while a crowd of revellers shrinks back beside a great clock.',
    description: 'The Masque of the Red Death, from Tales of Mystery and Imagination.',
    fandoms: ['Tales of Edgar Allan Poe'],
    characters: ['The Red Death'],
    tags: ['Gothic Horror'],
    rating: 'teen',
    storyId: 'the-masque-of-the-red-death',
    at: at(1919),
    credit: { artist: 'Harry Clarke', year: 1919, origin: 'Tales of Mystery and Imagination (London: Harrap, 1919)', holder: 'The British Library (12703.i.43)', license: 'Public domain', page: C('File:The dagger dropped gleaming upon the sable carpet - Harry Clarke (BL 12703.i.43).tif') },
  },
  {
    ...base,
    id: 'pd-clarke-usher',
    title: '“Say, rather, the rending of her coffin”',
    image: clarkeUsher,
    alt: 'Two wide-eyed men lean over an open book at the top of the picture; below them swirl grotesque faces, a bat and a serpent, and a pale, bloodied woman lies across splintered boards.',
    description: 'The Fall of the House of Usher, in colour, from the 1923 edition of Tales of Mystery and Imagination.',
    fandoms: ['Tales of Edgar Allan Poe'],
    characters: ['Roderick Usher', 'Madeline Usher', 'Narrator'],
    tags: ['Gothic Horror', 'Haunted House'],
    rating: 'mature',
    warnings: ['Blood and injury'],
    storyId: 'the-fall-of-the-house-of-usher',
    at: at(1923),
    credit: { artist: 'Harry Clarke', year: 1923, origin: 'Tales of Mystery and Imagination (London: Harrap, 1923)', holder: 'Scan via Wikimedia Commons', license: 'Public domain', page: C('File:Harry Clarke The Fall of the House of Usher.jpg'), changes: AS_SCANNED },
  },
  {
    ...base,
    id: 'pd-rackham-willows',
    title: 'Hurrying past the willows',
    image: rackhamWillows,
    alt: 'Two women with a basket and an umbrella hurry a small boy and a dachshund along a brick wall, past gnarled willows with faces in their bark and a black cat in the branches.',
    description: 'A plate from The Legend of Sleepy Hollow.',
    fandoms: ['The Legend of Sleepy Hollow'],
    tags: ['Autumn', 'Eerie'],
    rating: 'general',
    storyId: 'the-legend-of-sleepy-hollow',
    at: at(1928),
    credit: { artist: 'Arthur Rackham', year: 1928, origin: 'The Legend of Sleepy Hollow (London: Harrap, 1928)', holder: 'Maastricht University Library', license: 'Public domain', page: C('File:MU KPB 019 The Legend of Sleepy Hollow - Illustrated by Arthur Rackham 6.jpg') },
  },
  {
    ...base,
    id: 'pd-rackham-gossips',
    title: 'Village gossip',
    image: rackhamGossips,
    alt: 'Three women in bonnets and a small girl holding a doll chat in a village street between two bare trees, while a shadowy figure crouches high in one of the branches.',
    description: 'A plate from The Legend of Sleepy Hollow.',
    fandoms: ['The Legend of Sleepy Hollow'],
    tags: ['Folklore'],
    rating: 'general',
    storyId: 'the-legend-of-sleepy-hollow',
    at: at(1928),
    credit: { artist: 'Arthur Rackham', year: 1928, origin: 'The Legend of Sleepy Hollow (London: Harrap, 1928)', holder: 'Maastricht University Library', license: 'Public domain', page: C('File:MU KPB 019 The Legend of Sleepy Hollow - Illustrated by Arthur Rackham 10.jpg') },
  },
  {
    ...base,
    id: 'pd-crane-prince',
    title: 'The Happy Prince',
    image: cranePrince,
    alt: 'The statue of a young prince in armour, hands resting on a sword, stands on its pedestal above the roofs and towers of a city, with a swallow perched on his shoulder.',
    description: 'The first plate of The Happy Prince and Other Tales.',
    fandoms: ['The Happy Prince and Other Tales'],
    characters: ['The Happy Prince', 'The Swallow'],
    tags: ['Fairy Tale'],
    rating: 'general',
    storyId: 'the-happy-prince',
    at: at(1888),
    credit: { artist: 'Walter Crane', year: 1888, origin: 'The Happy Prince and Other Tales (London: Nutt, 1888)', holder: 'Brigham Young University (via Internet Archive)', license: 'Public domain', page: C('File:Plate 1 of The Happy Prince and Other Tales (1888).png'), changes: AS_SCANNED },
  },
  {
    ...base,
    id: 'pd-hood-swallows',
    title: 'Two swallows',
    image: hoodSwallows,
    alt: 'A pen drawing of two swallows, one perched on a rounded stone and one swooping with wings spread, above the rooftops of a town.',
    description: 'A small drawing set into the text of The Happy Prince.',
    fandoms: ['The Happy Prince and Other Tales'],
    characters: ['The Swallow'],
    tags: ['Fairy Tale', 'Bittersweet'],
    rating: 'general',
    storyId: 'the-happy-prince',
    at: at(1888),
    credit: { artist: 'George Percy Jacomb-Hood', year: 1888, origin: 'The Happy Prince and Other Tales (London: Nutt, 1888), p. 24', holder: 'Brigham Young University (via Internet Archive)', license: 'Public domain', page: C('File:Page 24 illustration of The Happy Prince and Other Tales (1888).png'), changes: AS_SCANNED },
  },
];

export const isPlate = (a: Artwork): a is ArchivePlate => a.ownerId === ARCHIVE_ID && 'credit' in a;
