import { uid, type AmbienceKey, type MotifKey, type NarrativeLayer } from '../design';
import { anchorTextOf } from '../narrative';
import { PRESETS } from '../themes';
import type { PresetKey, Story } from '../types';
import { storyPayload } from './director';
import type { CoverConcept, IdentitySuggestion, SceneSuggestion } from './shapes';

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
