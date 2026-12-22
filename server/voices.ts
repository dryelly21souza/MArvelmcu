import type { EmotionType } from '../src/types.js';
import { ALL_BUNDLED_VOICES, EDGE_VOICE_CATALOG } from '../src/data/voiceCatalog.js';

export const VERIFIED_VOICES = ALL_BUNDLED_VOICES;
export const EDGE_PROVIDER_VOICE_IDS = new Set(
  EDGE_VOICE_CATALOG.map((v) => v.providerVoice),
);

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

  const speedDelta = Math.round((speedMultiplier - 1.0) * 100);
  ratePct += speedDelta;

  return {
    pitch: formatSigned(pitchHz, 'Hz', -35, 35),
    rate: formatSigned(ratePct, '%', -35, 50),
  };
}
