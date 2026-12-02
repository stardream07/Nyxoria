import type { EngravingId } from '../components/Nyx';

/**
 * Hidden rooms of the labyrinth. Each one is found by doing something, never by paying or waiting.
 * Until it is found, its page shows only the riddle. Discoveries are saved per profile (library.discoveries).
 */
export interface Room {
  id: string;
  name: string;
  /** One line under the name once it is found. */
  line: string;
  /** What a locked door says. It should point the way without giving the answer away. */
  riddle: string;
  art: EngravingId;
  /** Short handwritten note pinned inside. */
  note: string;
}

/** How many public-domain books must be finished before the Gothic Stair appears. */
export const STAIR_BOOKS = 3;

export const ROOMS: Room[] = [
  {
    id: 'lantern',
    name: "The Lamplighter's Room",
    line: 'Where the quiet volumes wait for their first readers',
    riddle: 'One light on the Threshold does not burn like the others. Find the lantern that flickers, and ask it in.',
    art: 'library',
    note: 'leave a light on for the next one',
  },
  {
    id: 'gothic-stair',
    name: 'The Gothic Stair',
    line: 'Ghosts, cursed houses and things that knock at night',
    riddle: `A stair winds down behind the oldest shelves. It shows itself to those who have read ${STAIR_BOOKS} of the rare books to their last page.`,
    art: 'staircase',
    note: 'do not count the steps',
  },
  {
    id: 'alcove',
    name: "The Translators' Alcove",
    line: 'For the people who carry words from one language to another',
    riddle: 'In the Babel Cabinet, some words lean towards words in other languages. Follow one of those threads across.',
    art: 'bodleian',
    note: 'no word crosses alone',
  },
];

export const roomById = (id: string) => ROOMS.find((r) => r.id === id);

/** Tags that belong on the Gothic Stair. */
export const GOTHIC_TAGS = ['Gothic Horror', 'Gothic', 'Ghost Story', 'Horror', 'Psychological Horror', 'Haunted House', 'Supernatural', 'Eerie'];
