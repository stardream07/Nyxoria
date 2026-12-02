import { defaultCustomFx, normalizeCustomFx } from '../customFx';
import { uid, type AmbienceKey, type MotifKey, type NarrativeLayer } from '../design';
import { anchorTextOf } from '../narrative';
import { PRESETS } from '../themes';
import type { CustomEffect, PresetKey, Story } from '../types';
import { storyPayload } from './director';
import type { CoverConcept, EffectSuggestion, IdentitySuggestion, SceneSuggestion } from './shapes';

/**
 * Rule-based suggestions for when no AI service is connected. This is keyword matching over the
 * brief, tags and text, not a language model, and the UI labels it that way.
 */
type Mood = 'horror' | 'angelic' | 'war' | 'grief' | 'romance' | 'mystery' | 'dream' | 'winter' | 'humor' | 'night';
const LEXICON: Record<Mood, RegExp> = {
  horror: /\b(horror|unsettl|uncanny|creep|monster|blood|scream|dread|eerie|wrong|corpse|stitched)\w*/gi,
  angelic: /\b(angel|halo|holy|innocen|feather|wing|heaven|seraph|light|pure|lil(y|ies))\w*/gi,
  war: /\b(war|battle|soldier|spear|sword|armou?r|dust|siege|trench|army|bronze|plain)\w*/gi,
  grief: /\b(grief|mourn|funeral|grave|tears|cry|loss|dead|death|weep|stone)\w*/gi,
  romance: /\b(love|kiss|romance|heart|darling|rose|garden|wedding|tender|soft)\w*/gi,
  mystery: /\b(mystery|detective|clue|case|deduc|fog|secret|missing|letter)\w*/gi,
  dream: /\b(dream|sleep|asleep|sunset|surreal|float|drift|stars)\w*/gi,
  winter: /\b(snow|frost|winter|cold|ice|november)\w*/gi,
  humor: /\b(humou?r|laugh|crack|absurd|offended|comedy|funny)\w*/gi,
  night: /\b(night|moon|dark|lantern|candle|midnight|shadow)\w*/gi,
};

function score(text: string): Record<Mood, number> {
  const out = {} as Record<Mood, number>;
  for (const [k, re] of Object.entries(LEXICON) as [Mood, RegExp][]) out[k] = (text.match(re) ?? []).length;
  return out;
}

const ranked = (s: Record<Mood, number>) => (Object.keys(s) as Mood[]).filter((k) => s[k] > 0).sort((a, b) => s[b] - s[a]);

const PRESET_FOR: Record<Mood, PresetKey> = {
  horror: 'gothic', angelic: 'seraph', war: 'battlefield', grief: 'cold-rain', romance: 'romance',
  mystery: 'dark-academia', dream: 'dreamscape', winter: 'cold-rain', humor: 'plain', night: 'celestial',
};
const MOTIF_FOR: Record<Mood, MotifKey> = {
  horror: 'eye', angelic: 'halo', war: 'sword', grief: 'feather', romance: 'rose', mystery: 'key', dream: 'moon', winter: 'star', humor: 'star', night: 'moon',
};
const SOUND_FOR: Record<Mood, AmbienceKey> = {
  horror: 'drone', angelic: 'chimes', war: 'wind', grief: 'rain', romance: 'chimes', mystery: 'fire', dream: 'chimes', winter: 'wind', humor: 'none', night: 'wind',
};

function corpus(story: Story, brief: string) {
  // The brief counts triple: it is the author's stated intent.
  const tags = [...story.tags, ...story.warnings, ...story.fandoms].join(' ');
  const body = story.chapters.map((c) => c.body).join(' ').slice(0, 40000);
  return `${brief} ${brief} ${brief} ${tags} ${tags} ${story.summary ?? ''} ${body}`;
}

export function rulesIdentity(story: Story, brief: string): IdentitySuggestion {
  const moods = ranked(score(corpus(story, brief)));
  const main = moods[0] ?? 'angelic';
  const second = moods[1];
  const p = PRESETS[PRESET_FOR[main]];
  // "innocent ... becomes unsettling": start angelic, let scenes darken later.
  const turning = /becom|gradual|slowly|turns?|shift/i.test(brief) && second;
  return {
    id: uid('id'),
    source: 'rules',
    summary: `Leaning ${main}${second ? `, with notes of ${second}` : ''}, based on keywords in your brief, tags and text.`,
    rationale: `Most frequent mood words: ${moods.slice(0, 4).join(', ') || 'none found'}. ${turning ? `Your brief describes a change over time, so try the scene suggestions to move from ${main} toward ${second}.` : ''}`,
    theme: { ...p, preset: PRESET_FOR[main] },
    cover: { style: main === 'war' || main === 'horror' ? 'engraved' : 'painted', motif: MOTIF_FOR[main], frame: main === 'horror' ? 'thorn' : main === 'angelic' ? 'halo' : 'gilded', titleFont: p.headingFont, bg: p.bg, bg2: p.gradientTo, ink: p.text, accent: p.accent },
    motif: MOTIF_FOR[main],
    ambience: SOUND_FOR[main],
    motion: { pageTransition: main === 'horror' || main === 'angelic' ? 'veil' : 'fade', sceneFade: main === 'humor' ? 0.8 : 1.8, reveal: main === 'dream' || main === 'horror' ? 'blur' : 'rise' },
    chapterLayout: { layout: main === 'war' ? 'wide' : 'classic', dropCap: true, opening: main === 'humor' ? 'fade' : 'veil', ending: main === 'grief' || main === 'war' ? 'fade-out' : 'seal' },
    coverPrompt: coverPrompt(story, brief, main),
  };
}

export function rulesScenes(story: Story, brief: string): SceneSuggestion[] {
  const p = storyPayload(story);
  const out: SceneSuggestion[] = [];
  const all = p.chapters.flatMap((c) => {
    const n = Math.max(1, ...c.scenes.map((s) => s + 1));
    return Array.from({ length: n }, (_, scene) => ({ c, scene }));
  });
  all.forEach(({ c, scene }, i) => {
    const text = c.paragraphs.filter((_, j) => c.scenes[j] === scene).join(' ');
    const moods = ranked(score(`${text} ${i === 0 ? brief : ''}`));
    const m = moods[0];
    if (!m) return;
    const pre = PRESETS[PRESET_FOR[m]];
    // Progression: later scenes get progressively less saturated when the brief asks for decay.
    const decay = /unsettl|decay|darken|becom|gradual/i.test(brief) ? Math.min(0.6, (i / Math.max(1, all.length - 1)) * 0.6) : pre.desaturate;
    out.push({
      id: uid('sc'),
      source: 'rules',
      chapterId: c.id,
      scene,
      note: `Scene ${scene + 1} of "${c.title}" reads as ${m}${moods[1] ? ` and ${moods[1]}` : ''}.`,
      theme: { bg: pre.bg, gradientTo: pre.gradientTo, text: pre.text, accent: pre.accent, effect: pre.effect, effectColor: pre.effectColor, effectIntensity: pre.effectIntensity, desaturate: decay },
    });
  });
  return out;
}

export function rulesMoments(story: Story, existing: NarrativeLayer[]): NarrativeLayer[] {
  const p = storyPayload(story);
  const out: NarrativeLayer[] = [];
  const taken = new Set(existing.map((l) => `${l.chapterId}:${l.anchor}`));
  for (const c of p.chapters) {
    c.paragraphs.forEach((para, i) => {
      if (out.length >= 8 || taken.has(`${c.id}:${i}`)) return;
      const s = score(para);
      const words = para.split(/\s+/).length;
      const layer = (o: Partial<NarrativeLayer>): NarrativeLayer => ({
        id: uid('ly'), chapterId: c.id, anchor: i, anchorText: anchorTextOf(para), kind: 'margin', trigger: 'reach', approved: false, source: 'rules', ...o,
      });
      if (/\b(eyes?|watch\w*|stare\w*|gaze)\b/i.test(para) && s.horror + s.night > 0) {
        out.push(layer({ kind: 'margin', motif: 'eye', note: 'Mentions eyes or watching in a tense passage.' }));
      } else if (/\b(suddenly|realis|realiz|at last|finally|understood|revelation)\w*/i.test(para) && words > 25) {
        const m = ranked(s)[0] ?? 'night';
        const pre = PRESETS[PRESET_FOR[m]];
        out.push(layer({ kind: 'mood', mood: { bg: pre.bg, gradientTo: pre.gradientTo, text: pre.text, accent: pre.accent, effect: pre.effect, effectColor: pre.effectColor, desaturate: pre.desaturate }, note: 'Reads like a turning point.' }));
      } else if (words > 70 && s.war + s.dream + s.night + s.winter > 1) {
        out.push(layer({ kind: 'illustration', trigger: 'visible', prompt: illustrationPrompt(story, para), caption: undefined, note: 'A long descriptive passage that could carry a full-width image.' }));
      } else if (words <= 14 && words >= 3 && i > 0 && !/^["“']/.test(para.trim())) {
        out.push(layer({ kind: 'quote', trigger: 'visible', text: para.trim(), note: 'A short, standalone line that could stand as an inscription.' }));
      }
    });
  }
  return out;
}

export function rulesCovers(story: Story, brief: string): CoverConcept[] {
  const moods = ranked(score(corpus(story, brief)));
  return moods.slice(0, 3).map((m) => ({ id: uid('cv'), source: 'rules', title: `${m[0].toUpperCase()}${m.slice(1)} cover`, description: `Built from the ${m} words in your story.`, prompt: coverPrompt(story, brief, m) }));
}

const STYLE_WORDS: Record<Mood, string> = {
  horror: 'uncanny, quiet dread, soft focus, pale highlights, deep shadows',
  angelic: 'luminous, ivory and gold, gentle light rays, feathers, serene but slightly uncanny',
  war: 'dusty, desaturated, sepia haze, distant figures, low sun',
  grief: 'muted blue-grey, rain, empty space, soft melancholy',
  romance: 'soft pastel, garden light, delicate florals, warm',
  mystery: 'gaslight, fog, Victorian interior, amber and charcoal',
  dream: 'surreal sunset sky, floating petals, violet and coral',
  winter: 'snowfall, cold light, quiet woods, pale blue',
  humor: 'bright, whimsical, playful composition',
  night: 'moonlight, deep indigo, lantern glow',
};

export function coverPrompt(story: Story, brief: string, mood?: string): string {
  const m = (mood as Mood) in STYLE_WORDS ? (mood as Mood) : 'angelic';
  return [
    `Book cover illustration for a ${story.fandoms.join(' / ') || 'original'} story called "${story.title}".`,
    brief ? `Author's direction: ${brief}.` : '',
    `Mood: ${STYLE_WORDS[m]}.`,
    'Painterly, high detail, centred composition with space at the top for a title. No text, letters or logos in the image.',
  ].filter(Boolean).join(' ');
}

export function illustrationPrompt(story: Story, passage: string): string {
  const excerpt = passage.replace(/\s+/g, ' ').slice(0, 420);
  return `Wide atmospheric illustration for a scene in "${story.title}" (${story.fandoms.join(' / ') || 'original fiction'}). The scene: ${excerpt} Painterly, cinematic, no text or lettering.`;
}

/* ---------- "Describe it in words": a word list, not a language model ---------- */

type EffectRule = { re: RegExp; meaning: string; apply: (fx: CustomEffect, flags: Set<string>) => void };

const COLOR_WORDS: [RegExp, string, string][] = [
  [/^gold(en)?$/, '#e8c25a', 'gold'],
  [/^amber$/, '#e8a33a', 'amber'],
  [/^(copper|bronze)$/, '#c07a4a', 'copper'],
  [/^(red|crimson|scarlet|blood(y)?)$/, '#c4283c', 'red'],
  [/^(rose|pink|blush)$/, '#e8a3b8', 'rose pink'],
  [/^(white|pale)$/, '#f6f3ee', 'white'],
  [/^(cream|ivory)$/, '#f3ead3', 'cream'],
  [/^(silver|silvery|moon(lit)?)$/, '#d8dde6', 'silver'],
  [/^(blue|azure|sapphire)$/, '#6a8fd8', 'blue'],
  [/^(teal|cyan|turquoise)$/, '#4fb3b0', 'teal'],
  [/^(violet|purple|lavender|lilac|amethyst)$/, '#a58ad8', 'violet'],
  [/^(green|emerald|jade|moss)$/, '#5fae7a', 'green'],
  [/^orange$/, '#e88a3a', 'orange'],
  [/^(black|ink|inky|shadow(y)?)$/, '#2a2230', 'ink black'],
  [/^(grey|gray|ash(en)?|smoke|smoky)$/, '#9a9590', 'grey'],
];

const EFFECT_RULES: EffectRule[] = [
  { re: /^(sparks?|embers?|lights?|specks?|orbs?|fireflies|firefly)$/, meaning: 'shape: dots of light', apply: (f, s) => { f.shape = 'dot'; s.add('shape'); } },
  { re: /^(dust|motes?|pollen|glitter)$/, meaning: 'shape: tiny dots', apply: (f, s) => { f.shape = 'dot'; f.size = 3; s.add('shape').add('size'); } },
  { re: /^(petals?|blossoms?|sakura|cherry)$/, meaning: 'shape: petals', apply: (f, s) => { f.shape = 'petal'; s.add('shape'); } },
  { re: /^(leaf|leaves|autumn|fall's)$/, meaning: 'shape: leaves', apply: (f, s) => { f.shape = 'leaf'; s.add('shape'); } },
  { re: /^(feathers?|plumes?)$/, meaning: 'shape: feathers', apply: (f, s) => { f.shape = 'feather'; s.add('shape'); } },
  { re: /^(stars?|starlight|starry)$/, meaning: 'shape: stars', apply: (f, s) => { f.shape = 'star'; s.add('shape'); } },
  { re: /^(streaks?|meteors?|comets?|rain|raindrops?)$/, meaning: 'shape: streaks', apply: (f, s) => { f.shape = 'streak'; s.add('shape'); } },
  { re: /^(moths?|butterfl(y|ies))$/, meaning: 'shape: moths', apply: (f, s) => { f.shape = 'moth'; s.add('shape'); } },
  { re: /^(snow|snowflakes?|flakes?|frost|frosty|winter)$/, meaning: 'shape: snowflakes', apply: (f, s) => { f.shape = 'flake'; s.add('shape'); } },
  { re: /^(fall|falls|falling|drop|dropping|drifting-down|settling)$/, meaning: 'motion: fall', apply: (f, s) => { f.motion = 'fall'; s.add('motion'); } },
  { re: /^(drift|drifts|drifting|blow|blowing|blown|sideways|across)$/, meaning: 'motion: drift sideways', apply: (f, s) => { f.motion = 'drift'; s.add('motion'); } },
  { re: /^(rise|rises|rising|ascend|ascending|upward|upwards|up)$/, meaning: 'motion: rise', apply: (f, s) => { f.motion = 'rise'; s.add('motion'); } },
  { re: /^(swirl|swirls|swirling|spiral|spiralling|spiraling|whirl|whirling|vortex|eddy)$/, meaning: 'motion: swirl', apply: (f, s) => { f.motion = 'swirl'; s.add('motion'); } },
  { re: /^(float|floats|floating|wander|wandering|hover|hovering|flutter|fluttering)$/, meaning: 'motion: float and wander', apply: (f, s) => { f.motion = 'float'; s.add('motion'); } },
  { re: /^(twinkle|twinkling|sparkle|sparkling|shimmer|shimmering|glimmer|glimmering)$/, meaning: 'motion: stay and twinkle', apply: (f, s) => { f.motion = 'twinkle'; s.add('motion'); } },
  { re: /^(slow|slowly|gentle|gently|lazy|lazily|soft|softly|calm|quiet)$/, meaning: 'slower', apply: (f) => { f.speed = 0.5; } },
  { re: /^(fast|quick|quickly|rapid|rushing|wild|frantic|storm|stormy)$/, meaning: 'faster', apply: (f) => { f.speed = 2; } },
  { re: /^(few|sparse|scattered|handful|lone|single)$/, meaning: 'fewer', apply: (f) => { f.density = 0.2; } },
  { re: /^(many|lots|thick|heavy|dense|blizzard|flurry|swarm|countless)$/, meaning: 'more', apply: (f) => { f.density = 0.9; } },
  { re: /^(tiny|small|little|fine)$/, meaning: 'smaller', apply: (f, s) => { f.size = 4; s.add('size'); } },
  { re: /^(big|large|huge|giant)$/, meaning: 'bigger', apply: (f, s) => { f.size = 18; s.add('size'); } },
  { re: /^(glow|glows|glowing|luminous|bright|shining|radiant|lantern|lanterns|lit)$/, meaning: 'glow', apply: (f) => { f.glow = 0.7; } },
  { re: /^(spin|spins|spinning|tumble|tumbling|twirl|twirling)$/, meaning: 'spin', apply: (f) => { f.spin = 0.8; } },
  { re: /^(left|westward|leftward)$/, meaning: 'wind to the left', apply: (f) => { f.wind = -0.6; } },
  { re: /^(right|eastward|rightward)$/, meaning: 'wind to the right', apply: (f) => { f.wind = 0.6; } },
  { re: /^(windy|wind|breeze|breezy|gust|gusts|gusting)$/, meaning: 'some wind', apply: (f) => { if (Math.abs(f.wind) < 0.3) f.wind = 0.5; } },
];

/** Little words that carry no meaning for an effect and shouldn't be reported as "not understood". */
const FILLER = new Set('a an the and or of with in on at to from like as is are be some very bit little-bit softly that this into over under through around its it their my our like'.split(' '));

/** Turns a description like "slow golden sparks rising with a soft glow" into settings, and reports which words it used. */
export function rulesEffect(description: string): EffectSuggestion {
  const fx: CustomEffect = { ...defaultCustomFx(), shape: 'dot', motion: 'fall', spin: 0.2, wind: 0, colors: [] };
  const set = new Set<string>();
  const understood: { word: string; meaning: string }[] = [];
  const unknown: string[] = [];
  const words = description.toLowerCase().replace(/[^a-z\s'-]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 60);
  for (const w of words) {
    const color = COLOR_WORDS.find(([re]) => re.test(w));
    if (color) {
      if (fx.colors.length < 3 && !fx.colors.includes(color[1])) fx.colors.push(color[1]);
      understood.push({ word: w, meaning: `colour: ${color[2]}` });
      continue;
    }
    const rule = EFFECT_RULES.find((r) => r.re.test(w));
    if (rule) {
      rule.apply(fx, set);
      understood.push({ word: w, meaning: rule.meaning });
      continue;
    }
    if (!FILLER.has(w) && w.length > 2 && !unknown.includes(w)) unknown.push(w);
  }
  // Sensible colours when none were named.
  if (!fx.colors.length) fx.colors = fx.shape === 'leaf' ? ['#c0612b', '#d9a441'] : fx.shape === 'flake' ? ['#ffffff'] : fx.shape === 'petal' ? ['#e8a3b8'] : fx.shape === 'moth' ? ['#d8cdb8'] : ['#f6cf7d'];
  if (!set.has('size')) fx.size = { dot: 4, petal: 9, leaf: 11, feather: 14, star: 6, streak: 12, moth: 10, flake: 7, image: 16 }[fx.shape];
  if (fx.shape === 'streak' && !set.has('motion')) fx.motion = 'fall';
  const clean = normalizeCustomFx(fx);
  return {
    source: 'rules',
    fx: clean,
    understood,
    unknown: unknown.slice(0, 12),
    summary: understood.length ? `Understood: ${understood.map((u) => u.word).join(', ')}.` : 'No words matched the list, so this is a plain starting point.',
  };
}
