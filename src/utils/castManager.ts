import type {
  AnalyzedPage,
  CharacterVoiceConfig,
  VoiceArchetype,
} from '../types';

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

const ARCHETYPE_DEFAULTS: Record<
  VoiceArchetype,
  Array<{ voiceId: string; pitch: string; rate: string }>
> = {
  narrator: [
    { voiceId: 'en-US-AndrewMultilingualNeural', pitch: '-4Hz', rate: '-4%' },
    { voiceId: 'pt-BR-AntonioNeural', pitch: '-6Hz', rate: '-4%' },
  ],
  elder_male: [
    { voiceId: 'pt-BR-AntonioNeural', pitch: '-16Hz', rate: '-7%' },
    { voiceId: 'en-US-BrianMultilingualNeural', pitch: '-12Hz', rate: '-7%' },
    { voiceId: 'pt-PT-DuarteNeural', pitch: '-10Hz', rate: '-6%' },
  ],
  hero_male: [
    { voiceId: 'pt-BR-AntonioNeural', pitch: '-3Hz', rate: '+2%' },
    { voiceId: 'en-US-AndrewMultilingualNeural', pitch: '+0Hz', rate: '+1%' },
    { voiceId: 'en-US-BrianMultilingualNeural', pitch: '-4Hz', rate: '+0%' },
  ],
  deep_male: [
    { voiceId: 'en-US-BrianMultilingualNeural', pitch: '-16Hz', rate: '-6%' },
    { voiceId: 'pt-BR-AntonioNeural', pitch: '-18Hz', rate: '-5%' },
  ],
  villain_male: [
    { voiceId: 'pt-PT-DuarteNeural', pitch: '-2Hz', rate: '-1%' },
    { voiceId: 'en-US-BrianMultilingualNeural', pitch: '-8Hz', rate: '-2%' },
    { voiceId: 'pt-BR-AntonioNeural', pitch: '-10Hz', rate: '+0%' },
  ],
  sarcastic_male: [
    { voiceId: 'pt-BR-AntonioNeural', pitch: '+9Hz', rate: '+5%' },
    { voiceId: 'en-US-AndrewMultilingualNeural', pitch: '+6Hz', rate: '+4%' },
  ],
  young_male: [
    { voiceId: 'pt-BR-AntonioNeural', pitch: '+13Hz', rate: '+6%' },
    { voiceId: 'en-US-AndrewMultilingualNeural', pitch: '+10Hz', rate: '+5%' },
  ],
  female_strong: [
    { voiceId: 'pt-BR-ThalitaMultilingualNeural', pitch: '-2Hz', rate: '-1%' },
    { voiceId: 'pt-BR-FranciscaNeural', pitch: '-3Hz', rate: '+0%' },
    { voiceId: 'pt-PT-RaquelNeural', pitch: '-1Hz', rate: '-2%' },
  ],
  female_warm: [
    { voiceId: 'pt-BR-FranciscaNeural', pitch: '+2Hz', rate: '+0%' },
    { voiceId: 'pt-BR-ThalitaMultilingualNeural', pitch: '+3Hz', rate: '+1%' },
    { voiceId: 'en-US-AvaMultilingualNeural', pitch: '+1Hz', rate: '+0%' },
  ],
};

export function mergeCastFromPage(
  currentCast: Record<string, CharacterVoiceConfig>,
  page: AnalyzedPage,
): Record<string, CharacterVoiceConfig> {
  const nextCast = { ...currentCast };
  const usedSignatures = new Set(
    Object.values(nextCast).map((c) => `${c.voiceId}|${c.pitch}`),
  );

  for (const panel of page.panels) {
    for (const item of panel.items) {
      const speaker = item.speaker.trim();
      if (!speaker || nextCast[speaker]) continue;

      const archetype: VoiceArchetype =
        item.voiceArchetype ||
        (item.type === 'narration' || item.type === 'title' ? 'narrator' : 'hero_male');

      const candidates = ARCHETYPE_DEFAULTS[archetype] || ARCHETYPE_DEFAULTS.hero_male;
      let chosen = candidates.find((c) => !usedSignatures.has(`${c.voiceId}|${c.pitch}`));

      if (!chosen) {
        const base = candidates[Object.keys(nextCast).length % candidates.length];
        const offset = ((Object.keys(nextCast).length % 5) - 2) * 4;
        const basePitchNum = parseInt(base.pitch.replace('Hz', ''), 10) || 0;
        const adjustedPitch = Math.max(-24, Math.min(20, basePitchNum + offset));
        chosen = {
          voiceId: base.voiceId,
          pitch: `${adjustedPitch >= 0 ? '+' : ''}${adjustedPitch}Hz`,
          rate: base.rate,
        };
      }

      usedSignatures.add(`${chosen.voiceId}|${chosen.pitch}`);
      const color = PALETTE[Object.keys(nextCast).length % PALETTE.length];

      nextCast[speaker] = {
        speaker,
        voiceId: chosen.voiceId,
        pitch: chosen.pitch,
        rate: chosen.rate,
        color,
        archetype,
      };
    }
  }

  return nextCast;
}
