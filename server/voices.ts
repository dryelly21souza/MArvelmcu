import type { EmotionType, VoiceArchetype, VoiceOption } from '../src/types.js';

export const VERIFIED_VOICES: VoiceOption[] = [
  {
    id: 'pt-BR-AntonioNeural',
    name: 'Antonio (PT-BR)',
    gender: 'male',
    description: 'Voz masculina brasileira natural e versátil',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
  {
    id: 'pt-BR-FranciscaNeural',
    name: 'Francisca (PT-BR)',
    gender: 'female',
    description: 'Voz feminina brasileira clara e expressiva',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
  {
    id: 'pt-BR-ThalitaMultilingualNeural',
    name: 'Thalita (PT-BR Neural HD)',
    gender: 'female',
    description: 'Voz feminina brasileira moderna de alta expressividade',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
  {
    id: 'en-US-AndrewMultilingualNeural',
    name: 'Andrew (Multilíngue — Narrador)',
    gender: 'male',
    description: 'Timbre cinematográfico quente, excelente para narração e heróis',
    defaultPitch: '-2Hz',
    defaultRate: '+0%',
  },
  {
    id: 'en-US-BrianMultilingualNeural',
    name: 'Brian (Multilíngue — Grave)',
    gender: 'male',
    description: 'Voz masculina profunda e firme, ótima para personagens imponentes',
    defaultPitch: '-6Hz',
    defaultRate: '-2%',
  },
  {
    id: 'pt-PT-DuarteNeural',
    name: 'Duarte (PT Épico)',
    gender: 'male',
    description: 'Dicção clássica/teatral, ótima para deuses, anciões e vilões',
    defaultPitch: '-4Hz',
    defaultRate: '-3%',
  },
  {
    id: 'pt-PT-RaquelNeural',
    name: 'Raquel (PT Clássica)',
    gender: 'female',
    description: 'Voz feminina solene e aristocrática',
    defaultPitch: '+0Hz',
    defaultRate: '-2%',
  },
  {
    id: 'en-US-AvaMultilingualNeural',
    name: 'Ava (Multilíngue Feminina)',
    gender: 'female',
    description: 'Voz feminina expressiva e dramática',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
];

export interface ArchetypePreset {
  voiceId: string;
  pitch: string;
  rate: string;
  color: string;
}

export const ARCHETYPE_PRESETS: Record<VoiceArchetype, ArchetypePreset> = {
  narrator: {
    voiceId: 'pt-BR-AntonioNeural',
    pitch: '-5Hz',
    rate: '-4%',
    color: '#f59e0b', // amber
  },
  elder_male: {
    voiceId: 'pt-BR-AntonioNeural',
    pitch: '-15Hz',
    rate: '-8%',
    color: '#d97706', // deep gold
  },
  hero_male: {
    voiceId: 'pt-BR-AntonioNeural',
    pitch: '-3Hz',
    rate: '+2%',
    color: '#ef4444', // crimson
  },
  deep_male: {
    voiceId: 'en-US-BrianMultilingualNeural',
    pitch: '-14Hz',
    rate: '-6%',
    color: '#3b82f6', // frost blue
  },
  villain_male: {
    voiceId: 'pt-PT-DuarteNeural',
    pitch: '-2Hz',
    rate: '-2%',
    color: '#a855f7', // purple
  },
  sarcastic_male: {
    voiceId: 'pt-BR-AntonioNeural',
    pitch: '+9Hz',
    rate: '+5%',
    color: '#10b981', // emerald
  },
  young_male: {
    voiceId: 'pt-BR-AntonioNeural',
    pitch: '+12Hz',
    rate: '+6%',
    color: '#06b6d4', // cyan
  },
  female_strong: {
    voiceId: 'pt-BR-ThalitaMultilingualNeural',
    pitch: '-3Hz',
    rate: '-1%',
    color: '#ec4899', // pink
  },
  female_warm: {
    voiceId: 'pt-BR-FranciscaNeural',
    pitch: '+2Hz',
    rate: '+0%',
    color: '#f472b6', // rose
  },
};

function parseSignedInt(val: string | undefined, unit: 'Hz' | '%'): number {
  if (!val) return 0;
  const cleaned = val.replace(unit, '').trim();
  const num = parseInt(cleaned, 10);
  return Number.isNaN(num) ? 0 : num;
}

function formatSigned(num: number, unit: 'Hz' | '%', min: number, max: number): string {
  const clamped = Math.max(min, Math.min(max, Math.round(num)));
  return `${clamped >= 0 ? '+' : ''}${clamped}${unit}`;
}

/** Combines character baseline voice settings + emotion delta + global playback speed */
export function computeProsody(
  basePitch: string,
  baseRate: string,
  emotion: EmotionType = 'calm',
  speedMultiplier = 1.0,
): { pitch: string; rate: string } {
  let pitchHz = parseSignedInt(basePitch, 'Hz');
  let ratePct = parseSignedInt(baseRate, '%');

  switch (emotion) {
    case 'shouting':
      pitchHz += 6;
      ratePct += 9;
      break;
    case 'angry':
      pitchHz -= 3;
      ratePct += 6;
      break;
    case 'sad':
      pitchHz -= 5;
      ratePct -= 10;
      break;
    case 'whispering':
      pitchHz -= 4;
      ratePct -= 12;
      break;
    case 'dramatic':
      pitchHz -= 3;
      ratePct -= 6;
      break;
    case 'epic':
      pitchHz -= 5;
      ratePct -= 5;
      break;
    case 'sarcastic':
    case 'mocking':
      pitchHz += 4;
      ratePct += 4;
      break;
    case 'calm':
    default:
      break;
  }

  // Apply global user speed multiplier (e.g. 1.15 -> +15%)
  const speedDelta = Math.round((speedMultiplier - 1.0) * 100);
  ratePct += speedDelta;

  return {
    pitch: formatSigned(pitchHz, 'Hz', -35, 35),
    rate: formatSigned(ratePct, '%', -35, 50),
  };
}
