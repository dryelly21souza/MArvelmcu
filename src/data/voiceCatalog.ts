import type { AudioFxPreset, TtsEngine, VoiceArchetype, VoiceOption } from '../types.js';

export const AUDIO_FX_LABELS: Record<AudioFxPreset, { label: string; hint: string }> = {
  none: { label: 'Estúdio Limpo', hint: 'Voz natural sem filtro' },
  helmet: { label: 'Armadura / Rádio', hint: 'Efeito metálico estilo capacete Homem de Ferro' },
  god_echo: { label: 'Eco Divino / Mente', hint: 'Reverb cinematográfico para deuses e pensamentos' },
  monster: { label: 'Titã / Monstro', hint: 'Grave profundo e cavernoso para gigantes/criaturas' },
  cosmic: { label: 'Cósmico / Místico', hint: 'Ambiência espacial dupla para magia e entidades' },
};

/**
 * 1. EDGE NEURAL PROFILES (100% Free, works immediately with zero API keys)
 * Includes distinct dubbing profiles combining neural voices + tuned pitch/rate/FX.
 */
export const EDGE_VOICE_CATALOG: VoiceOption[] = [
  {
    id: 'edge:hero-antonio',
    engine: 'edge',
    providerVoice: 'pt-BR-AntonioNeural',
    name: 'Herói Trovão — Antonio (PT-BR)',
    gender: 'male',
    description: 'Firme, imponente e heróico (ideal para Thor, Capitão, protagonistas)',
    defaultPitch: '-4Hz',
    defaultRate: '+2%',
  },
  {
    id: 'edge:elder-antonio',
    engine: 'edge',
    providerVoice: 'pt-BR-AntonioNeural',
    name: 'Rei Ancião — Antonio Grave (PT-BR)',
    gender: 'male',
    description: 'Voz pesada, madura e rouca (ideal para Odin, Magneto, mentores)',
    defaultPitch: '-16Hz',
    defaultRate: '-7%',
  },
  {
    id: 'edge:iron-antonio',
    engine: 'edge',
    providerVoice: 'pt-BR-AntonioNeural',
    name: 'Gênio / Armadura — Antonio Ágil (PT-BR)',
    gender: 'male',
    description: 'Rápido, confiante e irônico (ótimo com filtro Armadura)',
    defaultPitch: '+4Hz',
    defaultRate: '+5%',
    defaultFx: 'helmet',
  },
  {
    id: 'edge:trickster-antonio',
    engine: 'edge',
    providerVoice: 'pt-BR-AntonioNeural',
    name: 'Trapaceiro / Sarcástico — Antonio (PT-BR)',
    gender: 'male',
    description: 'Tom afiado e teatral (ideal para Loki, vilões irônicos)',
    defaultPitch: '+9Hz',
    defaultRate: '+5%',
  },
  {
    id: 'edge:young-antonio',
    engine: 'edge',
    providerVoice: 'pt-BR-AntonioNeural',
    name: 'Jovem Herói — Antonio Jovem (PT-BR)',
    gender: 'male',
    description: 'Leve e energético (ideal para Homem-Aranha, jovens)',
    defaultPitch: '+14Hz',
    defaultRate: '+7%',
  },
  {
    id: 'edge:narrator-andrew',
    engine: 'edge',
    providerVoice: 'en-US-AndrewMultilingualNeural',
    name: 'Narrador de Cinema — Andrew HD',
    gender: 'male',
    description: 'Timbre quente de trailer/audiolivro em português fluente',
    defaultPitch: '-4Hz',
    defaultRate: '-4%',
  },
  {
    id: 'edge:titan-brian',
    engine: 'edge',
    providerVoice: 'en-US-BrianMultilingualNeural',
    name: 'Colosso / Gigante — Brian Grave',
    gender: 'male',
    description: 'Profundo e ameaçador (ideal para Thanos, Laufey, Hulk)',
    defaultPitch: '-18Hz',
    defaultRate: '-7%',
    defaultFx: 'monster',
  },
  {
    id: 'edge:classic-duarte',
    engine: 'edge',
    providerVoice: 'pt-PT-DuarteNeural',
    name: 'Vilão / Nobre Clássico — Duarte',
    gender: 'male',
    description: 'Dicção solene e teatral (ideal para Malekith, Cul, Destino)',
    defaultPitch: '-4Hz',
    defaultRate: '-2%',
  },
  {
    id: 'edge:queen-thalita',
    engine: 'edge',
    providerVoice: 'pt-BR-ThalitaMultilingualNeural',
    name: 'Guerreira / Rainha — Thalita HD (PT-BR)',
    gender: 'female',
    description: 'Voz feminina brasileira forte e expressiva (Freya, Viúva, Valquíria)',
    defaultPitch: '-2Hz',
    defaultRate: '-1%',
  },
  {
    id: 'edge:heroine-francisca',
    engine: 'edge',
    providerVoice: 'pt-BR-FranciscaNeural',
    name: 'Heroína Expressiva — Francisca (PT-BR)',
    gender: 'female',
    description: 'Clara, natural e emotiva (Jane Foster, Wanda, Jean Grey)',
    defaultPitch: '+2Hz',
    defaultRate: '+0%',
  },
  {
    id: 'edge:mystic-ava',
    engine: 'edge',
    providerVoice: 'en-US-AvaMultilingualNeural',
    name: 'Mística / Dramática — Ava HD',
    gender: 'female',
    description: 'Suave e intensa para cenas dramáticas',
    defaultPitch: '+0Hz',
    defaultRate: '-2%',
  },
  {
    id: 'edge:noble-raquel',
    engine: 'edge',
    providerVoice: 'pt-PT-RaquelNeural',
    name: 'Solene / Aristocrática — Raquel',
    gender: 'female',
    description: 'Entonação clássica para deusas e rainhas',
    defaultPitch: '+0Hz',
    defaultRate: '-2%',
  },
];

/**
 * 2. GEMINI NATIVE ACTING VOICES (gemini-2.5-flash-preview-tts)
 * Uses the user's Gemini API Key — genuine emotional acting in PT-BR!
 */
export const GEMINI_VOICE_CATALOG: VoiceOption[] = [
  {
    id: 'gemini:Fenrir',
    engine: 'gemini',
    providerVoice: 'Fenrir',
    name: 'Fenrir — Guerreiro / Deus do Trovão (IA)',
    gender: 'male',
    description: 'Voz intensa, visceral e heróica com atuação dramática real',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
    actingHint: 'Voz potente, heróica e intensa de guerreiro asgardiano',
  },
  {
    id: 'gemini:Charon',
    engine: 'gemini',
    providerVoice: 'Charon',
    name: 'Charon — Rei Ancião / Pai-de-Todos (IA)',
    gender: 'male',
    description: 'Timbre profundo, grave, cansado e imponente',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
    actingHint: 'Voz grave, rouca, antiga e carregada de peso emocional',
  },
  {
    id: 'gemini:Puck',
    engine: 'gemini',
    providerVoice: 'Puck',
    name: 'Puck — Sarcástico / Trapaceiro / Gênio (IA)',
    gender: 'male',
    description: 'Expressivo, irônico e ágil (perfeito para Loki ou Tony Stark)',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
    actingHint: 'Tom irônico, perspicaz, carismático e levemente debochado',
  },
  {
    id: 'gemini:Orus',
    engine: 'gemini',
    providerVoice: 'Orus',
    name: 'Orus — Líder Nobre / Herói Clássico (IA)',
    gender: 'male',
    description: 'Firme, confiante e honrado (Balder, Capitão América, Ciclope)',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
    actingHint: 'Voz firme, nobre e determinada de líder heróico',
  },
  {
    id: 'gemini:Algenib',
    engine: 'gemini',
    providerVoice: 'Algenib',
    name: 'Algenib — Titã / Gigante / Bruto (IA)',
    gender: 'male',
    description: 'Áspero, pesado e ameaçador (Laufey, Thanos, Hulk)',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
    defaultFx: 'monster',
    actingHint: 'Voz gutural, pesada, colossal e intimidadora',
  },
  {
    id: 'gemini:Enceladus',
    engine: 'gemini',
    providerVoice: 'Enceladus',
    name: 'Enceladus — Vilão Sombrio / Calculista (IA)',
    gender: 'male',
    description: 'Sussurrado, frio e sinistro (Malekith, Ultron, Gorr)',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
    actingHint: 'Tom frio, calculista, cruel e ameaçadoramente calmo',
  },
  {
    id: 'gemini:Iapetus',
    engine: 'gemini',
    providerVoice: 'Iapetus',
    name: 'Iapetus — Narrador Cinematográfico (IA)',
    gender: 'male',
    description: 'Narração épica e envolvente estilo cinema/audiolivro',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
    actingHint: 'Narrador cinematográfico épico, solene e envolvente',
  },
  {
    id: 'gemini:Kore',
    engine: 'gemini',
    providerVoice: 'Kore',
    name: 'Kore — Rainha / Guerreira Firme (IA)',
    gender: 'female',
    description: 'Voz feminina imponente, madura e forte (Freya, Hela, Capitã)',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
    actingHint: 'Voz feminina imponente, nobre e cheia de autoridade',
  },
  {
    id: 'gemini:Aoede',
    engine: 'gemini',
    providerVoice: 'Aoede',
    name: 'Aoede — Heroína Expressiva (IA)',
    gender: 'female',
    description: 'Calorosa, natural e emocional (Jane Foster, Wanda)',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
    actingHint: 'Voz feminina expressiva, humana e emocionante',
  },
  {
    id: 'gemini:Zephyr',
    engine: 'gemini',
    providerVoice: 'Zephyr',
    name: 'Zephyr — Jovem Heroína / Ágil (IA)',
    gender: 'female',
    description: 'Clara, vibrante e dinâmica',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
    actingHint: 'Voz feminina jovem, viva e expressiva',
  },
];

/**
 * 3. ELEVENLABS MULTILINGUAL V2 STUDIO VOICES
 * Requires ElevenLabs API Key; user can also sync their own account voices!
 */
export const ELEVENLABS_VOICE_CATALOG: VoiceOption[] = [
  {
    id: 'elevenlabs:pNInz6obpgDQGcFmaJgB',
    engine: 'elevenlabs',
    providerVoice: 'pNInz6obpgDQGcFmaJgB',
    name: 'Adam — Narrador Grave de Cinema (ElevenLabs)',
    gender: 'male',
    description: 'Clássica voz profunda de trailer e narração épica',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
  {
    id: 'elevenlabs:TxGEqnHWrfWFTfGW9XjX',
    engine: 'elevenlabs',
    providerVoice: 'TxGEqnHWrfWFTfGW9XjX',
    name: 'Josh — Herói Intenso (ElevenLabs)',
    gender: 'male',
    description: 'Timbre masculino forte, jovem-adulto heróico',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
  {
    id: 'elevenlabs:VR6AewLTigWG4xSOukaG',
    engine: 'elevenlabs',
    providerVoice: 'VR6AewLTigWG4xSOukaG',
    name: 'Arnold — Guerreiro Pesado (ElevenLabs)',
    gender: 'male',
    description: 'Voz encorpada e poderosa para guerreiros e brutos',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
  {
    id: 'elevenlabs:N2lVS1w4EtoT3dr4eOWO',
    engine: 'elevenlabs',
    providerVoice: 'N2lVS1w4EtoT3dr4eOWO',
    name: 'Callum — Rouco / Ancião / Vilão (ElevenLabs)',
    gender: 'male',
    description: 'Textura rouca cinematográfica excelente para Odin ou vilões',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
  {
    id: 'elevenlabs:IKne3meq5aSn9XLyUdCD',
    engine: 'elevenlabs',
    providerVoice: 'IKne3meq5aSn9XLyUdCD',
    name: 'Charlie — Irônico / Carismático (ElevenLabs)',
    gender: 'male',
    description: 'Natural, ágil e conversacional (ótimo para Tony Stark / Loki)',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
  {
    id: 'elevenlabs:2EiwWnXFnvU5JabPnv8n',
    engine: 'elevenlabs',
    providerVoice: '2EiwWnXFnvU5JabPnv8n',
    name: 'Clyde — Veterano de Guerra (ElevenLabs)',
    gender: 'male',
    description: 'Grave, intenso e dramático',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
  {
    id: 'elevenlabs:21m00Tcm4TlvDq8ikWAM',
    engine: 'elevenlabs',
    providerVoice: '21m00Tcm4TlvDq8ikWAM',
    name: 'Rachel — Protagonista Feminina (ElevenLabs)',
    gender: 'female',
    description: 'Expressiva, equilibrada e cristalina',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
  {
    id: 'elevenlabs:XB0fDUnXU5powFXDhCwa',
    engine: 'elevenlabs',
    providerVoice: 'XB0fDUnXU5powFXDhCwa',
    name: 'Charlotte — Rainha / Sedutora / Firme (ElevenLabs)',
    gender: 'female',
    description: 'Sofisticada e dramática para personagens imponentes',
    defaultPitch: '+0Hz',
    defaultRate: '+0%',
  },
];

export const ALL_BUNDLED_VOICES: VoiceOption[] = [
  ...EDGE_VOICE_CATALOG,
  ...GEMINI_VOICE_CATALOG,
  ...ELEVENLABS_VOICE_CATALOG,
];

/** Map legacy raw Edge voice IDs (e.g. pt-BR-AntonioNeural) or catalog IDs to VoiceOption */
export function resolveVoiceOption(
  voiceId: string | undefined,
  customVoices: VoiceOption[] = [],
): VoiceOption {
  const pool = [...ALL_BUNDLED_VOICES, ...customVoices];
  if (!voiceId) return EDGE_VOICE_CATALOG[0];

  const exact = pool.find((v) => v.id === voiceId);
  if (exact) return exact;

  const byProvider = pool.find((v) => v.providerVoice === voiceId);
  if (byProvider) return byProvider;

  return EDGE_VOICE_CATALOG[0];
}

/** Recommended voice ID per archetype for each engine so switching engines remaps characters smartly! */
export const ARCHETYPE_VOICE_BY_ENGINE: Record<
  TtsEngine,
  Record<VoiceArchetype, string[]>
> = {
  edge: {
    narrator: ['edge:narrator-andrew', 'edge:elder-antonio'],
    elder_male: ['edge:elder-antonio', 'edge:classic-duarte', 'edge:titan-brian'],
    hero_male: ['edge:hero-antonio', 'edge:narrator-andrew'],
    deep_male: ['edge:titan-brian', 'edge:elder-antonio'],
    villain_male: ['edge:classic-duarte', 'edge:titan-brian'],
    sarcastic_male: ['edge:trickster-antonio', 'edge:iron-antonio'],
    young_male: ['edge:young-antonio', 'edge:iron-antonio'],
    female_strong: ['edge:queen-thalita', 'edge:noble-raquel'],
    female_warm: ['edge:heroine-francisca', 'edge:mystic-ava'],
  },
  gemini: {
    narrator: ['gemini:Iapetus', 'gemini:Charon'],
    elder_male: ['gemini:Charon', 'gemini:Iapetus'],
    hero_male: ['gemini:Fenrir', 'gemini:Orus'],
    deep_male: ['gemini:Algenib', 'gemini:Charon'],
    villain_male: ['gemini:Enceladus', 'gemini:Algenib'],
    sarcastic_male: ['gemini:Puck', 'gemini:Orus'],
    young_male: ['gemini:Puck', 'gemini:Zephyr'],
    female_strong: ['gemini:Kore', 'gemini:Aoede'],
    female_warm: ['gemini:Aoede', 'gemini:Zephyr'],
  },
  elevenlabs: {
    narrator: ['elevenlabs:pNInz6obpgDQGcFmaJgB', 'elevenlabs:2EiwWnXFnvU5JabPnv8n'],
    elder_male: ['elevenlabs:N2lVS1w4EtoT3dr4eOWO', 'elevenlabs:2EiwWnXFnvU5JabPnv8n'],
    hero_male: ['elevenlabs:TxGEqnHWrfWFTfGW9XjX', 'elevenlabs:VR6AewLTigWG4xSOukaG'],
    deep_male: ['elevenlabs:VR6AewLTigWG4xSOukaG', 'elevenlabs:pNInz6obpgDQGcFmaJgB'],
    villain_male: ['elevenlabs:N2lVS1w4EtoT3dr4eOWO', 'elevenlabs:2EiwWnXFnvU5JabPnv8n'],
    sarcastic_male: ['elevenlabs:IKne3meq5aSn9XLyUdCD', 'elevenlabs:TxGEqnHWrfWFTfGW9XjX'],
    young_male: ['elevenlabs:IKne3meq5aSn9XLyUdCD', 'elevenlabs:TxGEqnHWrfWFTfGW9XjX'],
    female_strong: ['elevenlabs:XB0fDUnXU5powFXDhCwa', 'elevenlabs:21m00Tcm4TlvDq8ikWAM'],
    female_warm: ['elevenlabs:21m00Tcm4TlvDq8ikWAM', 'elevenlabs:XB0fDUnXU5powFXDhCwa'],
  },
};
