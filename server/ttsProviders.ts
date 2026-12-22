import { GoogleGenAI, Modality } from '@google/genai';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import type { EmotionType, TtsEngine, VoiceOption } from '../src/types.js';
import {
  ALL_BUNDLED_VOICES,
  GEMINI_VOICE_CATALOG,
} from '../src/data/voiceCatalog.js';
import { EDGE_PROVIDER_VOICE_IDS, computeProsody } from './voices.js';

export interface TtsSynthesizeParams {
  text: string;
  voice?: string;
  engine?: TtsEngine;
  pitch?: string;
  rate?: string;
  emotion?: EmotionType;
  speaker?: string;
  actingPrompt?: string;
  speedMultiplier?: number;
  geminiApiKey?: string;
  elevenLabsApiKey?: string;
}

export interface TtsSynthesizeResult {
  buffer: Buffer;
  contentType: string;
  engineUsed: TtsEngine;
}

const EMOTION_DIRECTIONS_PT: Record<EmotionType, string> = {
  calm: 'em tom natural, firme e conversacional',
  dramatic: 'com carga dramática cinematográfica e intensidade contida',
  angry: 'com raiva, tensão na voz e rispidez',
  shouting: 'gritando com fúria e potência máxima de batalha',
  sad: 'com tristeza profunda, voz cansada e melancolia',
  sarcastic: 'com ironia afiada, sarcasmo e leve sorriso no tom',
  whispering: 'em tom baixo, íntimo e sussurrado',
  epic: 'com imponência épica, solene e grandiosa',
  mocking: 'com deboche provocativo e arrogância',
};

/** Wraps raw 16-bit signed little-endian PCM into a standard 44-byte RIFF WAV file */
function pcm16ToWav(pcmBuffer: Buffer, sampleRate = 24000, numChannels = 1): Buffer {
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  header.writeUInt16LE(1, 20);  // AudioFormat (1 = PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

export async function synthesizeEdgeTts(
  text: string,
  providerVoice: string,
  pitch: string,
  rate: string,
): Promise<Buffer> {
  const safeVoice = EDGE_PROVIDER_VOICE_IDS.has(providerVoice)
    ? providerVoice
    : 'pt-BR-AntonioNeural';
  const tts = new MsEdgeTTS();
  await tts.setMetadata(safeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text, { pitch, rate });

  const chunks: Buffer[] = [];
  for await (const chunk of audioStream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const buffer = Buffer.concat(chunks);
  if (buffer.length === 0) {
    throw new Error('Edge TTS retornou áudio vazio.');
  }
  return buffer;
}

export async function synthesizeGeminiTts(params: {
  text: string;
  providerVoice: string;
  emotion: EmotionType;
  speaker?: string;
  actingPrompt?: string;
  apiKey: string;
}): Promise<{ buffer: Buffer; contentType: string }> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const validGeminiVoices = new Set(GEMINI_VOICE_CATALOG.map((v) => v.providerVoice));
  const voiceName = validGeminiVoices.has(params.providerVoice)
    ? params.providerVoice
    : 'Fenrir';

  const emotionDir = EMOTION_DIRECTIONS_PT[params.emotion] || EMOTION_DIRECTIONS_PT.calm;
  const charNote = params.actingPrompt
    ? `Estilo de voz do personagem: ${params.actingPrompt}. `
    : params.speaker
      ? `Personagem: ${params.speaker}. `
      : '';

  const prompt = `Atue como dublador profissional brasileiro de cinema. ${charNote}Fale em português do Brasil ${emotionDir}. Leia APENAS o texto da fala abaixo, sem acrescentar nenhuma palavra antes ou depois:\n"${params.text}"`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-preview-tts',
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const inline = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inline?.data) {
    throw new Error('Gemini TTS não retornou áudio para esta fala.');
  }

  const rawBuf = Buffer.from(inline.data, 'base64');
  const mime = (inline.mimeType || '').toLowerCase();

  if (mime.includes('wav')) {
    return { buffer: rawBuf, contentType: 'audio/wav' };
  }
  if (mime.includes('mpeg') || mime.includes('mp3')) {
    return { buffer: rawBuf, contentType: 'audio/mpeg' };
  }

  // Default Gemini TTS output: audio/L16;codec=pcm;rate=24000
  const rateMatch = mime.match(/rate=(\d+)/);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  return {
    buffer: pcm16ToWav(rawBuf, sampleRate, 1),
    contentType: 'audio/wav',
  };
}

export async function synthesizeElevenLabsTts(params: {
  text: string;
  providerVoice: string;
  emotion: EmotionType;
  apiKey: string;
}): Promise<{ buffer: Buffer; contentType: string }> {
  const isIntense =
    params.emotion === 'shouting' ||
    params.emotion === 'angry' ||
    params.emotion === 'dramatic' ||
    params.emotion === 'epic';

  const stability = isIntense ? 0.35 : 0.55;
  const style = isIntense ? 0.45 : 0.18;

  const resp = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(params.providerVoice)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': params.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: params.text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability,
          similarity_boost: 0.78,
          style,
          use_speaker_boost: true,
        },
      }),
    },
  );

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`ElevenLabs erro (${resp.status}): ${errText.slice(0, 140)}`);
  }

  const arrayBuffer = await resp.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType: 'audio/mpeg',
  };
}

export async function synthesizeMultiEngine(
  params: TtsSynthesizeParams,
): Promise<TtsSynthesizeResult> {
  const cleanText = (params.text || '').trim();
  if (!cleanText) {
    throw new Error('Texto vazio para síntese de voz.');
  }

  const emotion = params.emotion || 'calm';
  const speed = params.speedMultiplier ?? 1.0;

  // Determine engine & providerVoice from voice ID (e.g. "gemini:Fenrir", "elevenlabs:xxx", "edge:hero-antonio")
  const catalogMatch = ALL_BUNDLED_VOICES.find(
    (v) => v.id === params.voice || v.providerVoice === params.voice,
  );

  let engine: TtsEngine = params.engine || catalogMatch?.engine || 'edge';
  let providerVoice = catalogMatch?.providerVoice || params.voice || 'pt-BR-AntonioNeural';

  if (params.voice?.startsWith('gemini:')) {
    engine = 'gemini';
    providerVoice = params.voice.slice('gemini:'.length);
  } else if (params.voice?.startsWith('elevenlabs:')) {
    engine = 'elevenlabs';
    providerVoice = params.voice.slice('elevenlabs:'.length);
  } else if (params.voice?.startsWith('edge:')) {
    engine = 'edge';
    providerVoice = catalogMatch?.providerVoice || 'pt-BR-AntonioNeural';
  }

  const geminiKey = (params.geminiApiKey || process.env.GEMINI_API_KEY || '').trim();
  const elevenKey = (params.elevenLabsApiKey || process.env.ELEVENLABS_API_KEY || '').trim();

  // 1. Try Gemini Acting TTS
  if (engine === 'gemini') {
    if (!geminiKey) {
      throw new Error(
        'Para usar as vozes Gemini com atuação IA, adicione sua Gemini API Key em "IA & Config" (ou troque o motor para Edge Neural Gratuito).',
      );
    }
    const res = await synthesizeGeminiTts({
      text: cleanText,
      providerVoice,
      emotion,
      speaker: params.speaker,
      actingPrompt: params.actingPrompt || catalogMatch?.actingHint,
      apiKey: geminiKey,
    });
    return { ...res, engineUsed: 'gemini' };
  }

  // 2. Try ElevenLabs Studio TTS
  if (engine === 'elevenlabs') {
    if (!elevenKey) {
      throw new Error(
        'Para usar vozes da ElevenLabs, adicione sua ElevenLabs API Key em "IA & Config" (ou troque o motor para Edge Neural Gratuito / Gemini IA).',
      );
    }
    const res = await synthesizeElevenLabsTts({
      text: cleanText,
      providerVoice,
      emotion,
      apiKey: elevenKey,
    });
    return { ...res, engineUsed: 'elevenlabs' };
  }

  // 3. Edge Neural TTS (Free)
  const basePitch = params.pitch || catalogMatch?.defaultPitch || '+0Hz';
  const baseRate = params.rate || catalogMatch?.defaultRate || '+0%';
  const prosody = computeProsody(basePitch, baseRate, emotion, speed);

  let audioBuffer: Buffer;
  try {
    audioBuffer = await synthesizeEdgeTts(
      cleanText,
      providerVoice,
      prosody.pitch,
      prosody.rate,
    );
  } catch (firstErr) {
    console.error('[Edge TTS] Fallback to pt-BR-AntonioNeural:', firstErr);
    audioBuffer = await synthesizeEdgeTts(
      cleanText,
      'pt-BR-AntonioNeural',
      prosody.pitch,
      prosody.rate,
    );
  }

  return {
    buffer: audioBuffer,
    contentType: 'audio/mpeg',
    engineUsed: 'edge',
  };
}

export async function fetchElevenLabsAccountVoices(apiKey: string): Promise<VoiceOption[]> {
  const resp = await fetch('https://api.elevenlabs.io/v1/voices', {
    headers: { 'xi-api-key': apiKey.trim() },
  });
  if (!resp.ok) {
    throw new Error(`Não foi possível listar vozes da ElevenLabs (${resp.status}).`);
  }
  const data = (await resp.json()) as {
    voices?: Array<{
      voice_id: string;
      name: string;
      category?: string;
      labels?: Record<string, string>;
      description?: string;
    }>;
  };

  return (data.voices || []).map((v) => {
    const genderLabel = (v.labels?.gender || '').toLowerCase();
    const gender: 'male' | 'female' = genderLabel === 'female' ? 'female' : 'male';
    const tag = v.category === 'cloned' || v.category === 'generated' ? 'Sua Voz' : 'ElevenLabs';
    return {
      id: `elevenlabs:${v.voice_id}`,
      engine: 'elevenlabs',
      providerVoice: v.voice_id,
      name: `${v.name} (${tag})`,
      gender,
      description: v.description || `Voz ${tag} da sua conta ElevenLabs`,
      defaultPitch: '+0Hz',
      defaultRate: '+0%',
    };
  });
}
