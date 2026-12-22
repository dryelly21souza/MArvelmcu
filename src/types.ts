/** Normalized bounding box in 0..1000 space: [ymin, xmin, ymax, xmax] */
export type BoundingBox = [number, number, number, number];

export type SpeechItemType = 'narration' | 'dialogue' | 'thought' | 'sfx' | 'title';

export type EmotionType =
  | 'calm'
  | 'dramatic'
  | 'angry'
  | 'shouting'
  | 'sad'
  | 'sarcastic'
  | 'whispering'
  | 'epic'
  | 'mocking';

export type VoiceArchetype =
  | 'elder_male'
  | 'hero_male'
  | 'deep_male'
  | 'villain_male'
  | 'sarcastic_male'
  | 'young_male'
  | 'female_strong'
  | 'female_warm'
  | 'narrator';

export type TtsEngine = 'edge' | 'gemini' | 'elevenlabs';

export type AudioFxPreset = 'none' | 'helmet' | 'god_echo' | 'monster' | 'cosmic';

export interface SpeechItem {
  id: string;
  type: SpeechItemType;
  speaker: string;
  voiceArchetype?: VoiceArchetype;
  emotion: EmotionType;
  /** Literal text from the speech bubble / caption box */
  text: string;
  /** Normalized [ymin, xmin, ymax, xmax] 0..1000 around the bubble */
  bubbleBox?: BoundingBox;
  /** Natural pause after finishing this line (ms) */
  pauseAfterMs?: number;
}

export interface ComicPanel {
  id: string;
  order: number;
  /** Normalized [ymin, xmin, ymax, xmax] 0..1000 around the panel */
  box: BoundingBox;
  /** Short scene description for UI reference */
  sceneNote: string;
  items: SpeechItem[];
}

export interface AnalyzedPage {
  pageNumber: number;
  pageType: 'cover' | 'recap' | 'story' | 'credits';
  summary?: string;
  panels: ComicPanel[];
  status: 'idle' | 'analyzing' | 'ready' | 'error';
  error?: string;
}

export interface VoiceOption {
  id: string;
  engine: TtsEngine;
  /** Underlying provider voice identifier (e.g. pt-BR-AntonioNeural, Charon, pNInz6obpgDQGcFmaJgB) */
  providerVoice: string;
  name: string;
  gender: 'male' | 'female';
  description: string;
  defaultPitch: string;
  defaultRate: string;
  defaultFx?: AudioFxPreset;
  actingHint?: string;
}

export interface CharacterVoiceConfig {
  speaker: string;
  /** VoiceOption.id or raw providerVoice */
  voiceId: string;
  engine?: TtsEngine;
  pitch: string; // e.g. "-8Hz", "+0Hz", "+6Hz"
  rate: string;  // e.g. "-5%", "+0%", "+8%"
  fx?: AudioFxPreset;
  actingPrompt?: string;
  color: string;
  archetype: VoiceArchetype;
}

export type CameraMode = 'panel' | 'bubble' | 'page';

export interface PlaybackCursor {
  pageNumber: number;
  panelIndex: number;
  itemIndex: number;
}

export interface ComicProject {
  id: string;
  title: string;
  totalPages: number;
  pages: Record<number, AnalyzedPage>;
  cast: Record<string, CharacterVoiceConfig>;
}
