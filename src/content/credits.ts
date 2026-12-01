/**
 * Every image and font Nyxoria ships, with its source and licence. The credits page (#/credits) renders this list,
 * and the test suite checks that every bundled image in src/assets/nyx appears here.
 * Licences were read from each file's Wikimedia Commons page (extmetadata) and the Google Fonts repository.
 */
import engravingLibrary from '../assets/nyx/engraving-library.webp';
import engravingBodleian from '../assets/nyx/engraving-bodleian.webp';
import engravingDrawbridge from '../assets/nyx/engraving-drawbridge.webp';
import engravingStaircase from '../assets/nyx/engraving-staircase.webp';
import roseCentifolia from '../assets/nyx/rose-centifolia.webp';
import roseGallica from '../assets/nyx/rose-gallica.webp';
import mothTiger from '../assets/nyx/moth-tiger.webp';
import mothSpread from '../assets/nyx/moth-spread.webp';
import mothSmall from '../assets/nyx/moth-small.webp';

export interface ImageCredit {
  /** File name in src/assets/nyx, without extension. */
  id: string;
  src: string;
  title: string;
  artist: string;
  date: string;
  /** Where the original appeared. */
  origin: string;
  /** Museum or library that scanned it. */
  holder: string;
  license: 'Public domain' | 'CC0 1.0';
  licenseUrl?: string;
  /** The Wikimedia Commons file page the licence was read from. */
  page: string;
  /** How Nyxoria altered it. */
  changes: string;
  alt: string;
}

const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/';

export const IMAGE_CREDITS: ImageCredit[] = [
  {
    id: 'engraving-library',
    src: engravingLibrary,
    title: 'The library of the Abbey of Sainte-Geneviève, Paris',
    artist: 'Franz Ertinger',
    date: '1689',
    origin: 'Used in Claude du Molinet, Le cabinet de la bibliothèque de Sainte Geneviève (Paris, 1692)',
    holder: 'Rijksmuseum, Amsterdam (RP-P-2015-26-1483)',
    license: 'CC0 1.0',
    licenseUrl: CC0,
    page: "https://commons.wikimedia.org/wiki/File:Bibliotheek_van_de_abdij_van_Sainte-Genevi%C3%A8ve_te_Parijs,_RP-P-2015-26-1483.jpg",
    changes: 'Cropped to the plate, converted to greyscale, levels adjusted, resized.',
    alt: 'An engraving of a long vaulted library gallery lined with bookcases, two figures walking on a chequered floor.',
  },
  {
    id: 'engraving-bodleian',
    src: engravingBodleian,
    title: 'The inside of the Bodleian Library, Oxford, from the east',
    artist: 'David Loggan',
    date: '1675',
    origin: 'Oxonia Illustrata (Oxford, 1675)',
    holder: 'Rijksmuseum, Amsterdam (RP-P-2015-26-2083)',
    license: 'CC0 1.0',
    licenseUrl: CC0,
    page: 'https://commons.wikimedia.org/wiki/File:Interieur_van_de_Bodleian_Library_te_Oxford,_RP-P-2015-26-2083.jpg',
    changes: 'Cropped to the upper view, greyscale, levels adjusted, resized.',
    alt: 'An engraving of a wood-panelled reading room with chained bookcases and tall windows.',
  },
  {
    id: 'engraving-drawbridge',
    src: engravingDrawbridge,
    title: 'The Drawbridge, plate VII of Carceri d’invenzione (second edition)',
    artist: 'Giovanni Battista Piranesi',
    date: '1761',
    origin: "Carceri d'invenzione (Imaginary Prisons), second edition",
    holder: 'Princeton University Art Museum',
    license: 'Public domain',
    page: "https://commons.wikimedia.org/wiki/File:Giovanni_Battista_Piranesi_-_Le_Carceri_d%27Invenzione_-_Second_Edition_-_1761_-_07_-_The_Drawbridge.jpg",
    changes: 'Cropped to the plate, greyscale, levels adjusted, resized.',
    alt: 'An etching of vast vaulted halls crossed by bridges, stairways and ropes.',
  },
  {
    id: 'engraving-staircase',
    src: engravingStaircase,
    title: 'The Staircase with Trophies, from Carceri d’invenzione',
    artist: 'Giovanni Battista Piranesi',
    date: 'c. 1749',
    origin: "Carceri d'invenzione (Imaginary Prisons), first edition",
    holder: 'The Metropolitan Museum of Art (DP828192)',
    license: 'CC0 1.0',
    licenseUrl: CC0,
    page: "https://commons.wikimedia.org/wiki/File:The_Staircase_with_Trophies,_from_Carceri_d%27invenzione_(Imaginary_Prisons)_MET_DP828192.jpg",
    changes: 'Cropped, greyscale, levels adjusted, resized.',
    alt: 'An etching of a great staircase climbing between stone arches, with small figures below.',
  },
  {
    id: 'rose-centifolia',
    src: roseCentifolia,
    title: 'Rosa centifolia foliacea',
    artist: 'Pierre-Joseph Redouté',
    date: '1817–1824',
    origin: 'Les Roses (Paris, 1817–1824)',
    holder: 'Book scan via Wikimedia Commons',
    license: 'Public domain',
    page: 'https://commons.wikimedia.org/wiki/File:Redoute_-_Rosa_centifolia_foliacea.jpg',
    changes: 'Cropped to the blooms, paper made transparent, resized.',
    alt: 'Pale pink cabbage roses with leaves and buds.',
  },
  {
    id: 'rose-gallica',
    src: roseGallica,
    title: 'Rosa gallica flore giganteo',
    artist: 'Pierre-Joseph Redouté',
    date: '1817–1824',
    origin: 'Les Roses (Paris, 1817–1824)',
    holder: 'Book scan via Wikimedia Commons',
    license: 'Public domain',
    page: 'https://commons.wikimedia.org/wiki/File:Redoute_-_Rosa_gallica_flore_giganteo.jpg',
    changes: 'Cropped to the bloom, paper made transparent, resized.',
    alt: 'A deep crimson rose in full bloom with dark leaves.',
  },
  ...(
    [
      ['moth-tiger', mothTiger, 'A banded moth'],
      ['moth-spread', mothSpread, 'A moth with marbled wings spread'],
      ['moth-small', mothSmall, 'A small speckled moth'],
    ] as const
  ).map(([id, src, alt]) => ({
    id,
    src,
    title: 'Moths, plate XVIII of The Aurelian',
    artist: 'Moses Harris (new edition by J. O. Westwood)',
    date: '1766; edition of 1840',
    origin: 'The Aurelian, or Natural History of English Insects',
    holder: 'Biodiversity Heritage Library',
    license: 'Public domain' as const,
    page: 'https://commons.wikimedia.org/wiki/File:The_Aurelian_(PL._XVIII)_(7351348576).jpg',
    changes: 'One moth cut from the plate, greyscale, paper made transparent.',
    alt: `${alt}, from an eighteenth-century engraving.`,
  })),
];

export interface FontCredit {
  name: string;
  designer: string;
  use: string;
}
export const FONT_LICENSE = { name: 'SIL Open Font License 1.1', url: 'https://openfontlicense.org/' };
export const FONT_CREDITS: FontCredit[] = [
  { name: 'Cormorant Garamond', designer: 'Christian Thalmann', use: 'Headings' },
  { name: 'EB Garamond', designer: 'Georg Duffner and Octavio Pardo', use: 'Body text' },
  { name: 'Cinzel', designer: 'Natanael Gama', use: 'Small capitals and labels' },
  { name: 'La Belle Aurore', designer: 'Kimberly Geswein', use: 'Handwritten margin notes' },
  { name: 'IM Fell English', designer: 'Igino Marini', use: 'Story typography option' },
  { name: 'Spectral', designer: 'Production Type', use: 'Story typography option' },
  { name: 'Great Vibes', designer: 'Robert Leuschke', use: 'Story typography option' },
  { name: 'UnifrakturCook', designer: "j. 'mach' wust", use: 'Story typography option' },
];

/** Bundled images by id, for components. */
export const NYX: Record<string, ImageCredit> = Object.fromEntries(IMAGE_CREDITS.map((c) => [c.id, c]));
