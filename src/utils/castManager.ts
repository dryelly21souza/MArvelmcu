import type {
  AnalyzedPage,
  CharacterVoiceConfig,
  TtsEngine,
  VoiceArchetype,
} from '../types';
import {
  ARCHETYPE_VOICE_BY_ENGINE,
  resolveVoiceOption,
} from '../data/voiceCatalog';

const PALETTE = [
  '#f59e0b',
  '#ef4444',
  '#38bdf8',
  '#10b981',
  '#a855f7',
  '#ec4899',
  '#f97316',
  '#06b6d4',
  '#eab308',
  '#84cc16',
];

export const ARCHETYPE_LABELS: Record<VoiceArchetype, string> = {
  narrator: 'Narrador Épico',
  hero_male: 'Herói / Guerreiro',
  elder_male: 'Rei Ancião / Mentor',
  sarcastic_male: 'Irônico / Gênio / Trapaceiro',
  deep_male: 'Titã / Monstro / Gigante',
  villain_male: 'Vilão Sombrio',
  young_male: 'Jovem Herói',
  female_strong: 'Guerreira / Rainha',
  female_warm: 'Heroína Expressiva',
};

export function buildCharacterForArchetype(
  speaker: string,
  archetype: VoiceArchetype,
  engine: TtsEngine,
  colorIndex: number,
  usedVoiceIds: Set<string> = new Set(),
): CharacterVoiceConfig {
  const candidates =
    ARCHETYPE_VOICE_BY_ENGINE[engine][archetype] ||
    ARCHETYPE_VOICE_BY_ENGINE[engine].hero_male;

  const chosenId =
    candidates.find((id) => !usedVoiceIds.has(id)) ||
    candidates[colorIndex % candidates.length];

  usedVoiceIds.add(chosenId);
  const opt = resolveVoiceOption(chosenId);

  return {
    speaker,
    voiceId: opt.id,
    engine: opt.engine,
    pitch: opt.defaultPitch,
    rate: opt.defaultRate,
    fx: opt.defaultFx || 'none',
    actingPrompt: opt.actingHint || '',
    color: PALETTE[colorIndex % PALETTE.length],
    archetype,
  };
}

/** Default starter cast when uploading any new PDF so Elenco is never empty! */
export function createStarterCast(
  engine: TtsEngine = 'edge',
): Record<string, CharacterVoiceConfig> {
  const used = new Set<string>();
  return {
    Narrador: buildCharacterForArchetype('Narrador', 'narrator', engine, 0, used),
    'Herói Principal': buildCharacterForArchetype(
      'Herói Principal',
      'hero_male',
      engine,
      1,
      used,
    ),
  };
}

export function mergeCastFromPage(
  currentCast: Record<string, CharacterVoiceConfig>,
  page: AnalyzedPage,
  preferredEngine: TtsEngine = 'edge',
): Record<string, CharacterVoiceConfig> {
  const nextCast = { ...currentCast };
  // Remove unused placeholder 'Herói Principal' once real characters arrive
  if (
    nextCast['Herói Principal'] &&
    page.panels.some((p) => p.items.some((i) => i.speaker !== 'Narrador'))
  ) {
    delete nextCast['Herói Principal'];
  }

  const usedVoiceIds = new Set(Object.values(nextCast).map((c) => c.voiceId));

  for (const panel of page.panels) {
    for (const item of panel.items) {
      const speaker = item.speaker.trim();
      if (!speaker || nextCast[speaker]) continue;

      const archetype: VoiceArchetype =
        item.voiceArchetype ||
        (item.type === 'narration' || item.type === 'title' ? 'narrator' : 'hero_male');

      nextCast[speaker] = buildCharacterForArchetype(
        speaker,
        archetype,
        preferredEngine,
        Object.keys(nextCast).length,
        usedVoiceIds,
      );
    }
  }

  return nextCast;
}

/** Remaps all characters in the cast to a target TTS engine while preserving FX, colors & acting hints */
export function switchCastEngine(
  currentCast: Record<string, CharacterVoiceConfig>,
  targetEngine: TtsEngine,
): Record<string, CharacterVoiceConfig> {
  const nextCast: Record<string, CharacterVoiceConfig> = {};
  const used = new Set<string>();
  let idx = 0;

  for (const [speaker, cfg] of Object.entries(currentCast)) {
    const remapped = buildCharacterForArchetype(
      speaker,
      cfg.archetype || 'hero_male',
      targetEngine,
      idx++,
      used,
    );
    nextCast[speaker] = {
      ...remapped,
      color: cfg.color,
      fx: cfg.fx && cfg.fx !== 'none' ? cfg.fx : remapped.fx,
      actingPrompt: cfg.actingPrompt || remapped.actingPrompt,
    };
  }

  return nextCast;
}
