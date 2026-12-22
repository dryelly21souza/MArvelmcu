import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { VERIFIED_VOICES, computeProsody } from './voices.js';
import { analyzeComicPage } from './vision.js';
import type { EmotionType } from '../src/types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.join(__dirname, 'cache');
const AUDIO_CACHE_DIR = path.join(CACHE_DIR, 'audio');
const PROJECT_CACHE_DIR = path.join(CACHE_DIR, 'projects');

await fs.mkdir(AUDIO_CACHE_DIR, { recursive: true });
await fs.mkdir(PROJECT_CACHE_DIR, { recursive: true });

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));

const PORT = Number(process.env.PORT || 3001);

// In-memory LRU-like cache for instant replay
const audioMemoryCache = new Map<string, Buffer>();
const MAX_MEM_ITEMS = 250;

function rememberAudio(key: string, buf: Buffer) {
  if (audioMemoryCache.size >= MAX_MEM_ITEMS) {
    const oldest = audioMemoryCache.keys().next().value;
    if (oldest) audioMemoryCache.delete(oldest);
  }
  audioMemoryCache.set(key, buf);
}

async function synthesizeEdgeTts(
  text: string,
  voice: string,
  pitch: string,
  rate: string,
): Promise<Buffer> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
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

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasEnvGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    voicesCount: VERIFIED_VOICES.length,
  });
});

app.get('/api/voices', (_req, res) => {
  res.json({ voices: VERIFIED_VOICES });
});

app.post('/api/tts', async (req, res) => {
  try {
    const {
      text,
      voice = 'pt-BR-AntonioNeural',
      pitch = '+0Hz',
      rate = '+0%',
      emotion = 'calm',
      speedMultiplier = 1.0,
    } = req.body as {
      text?: string;
      voice?: string;
      pitch?: string;
      rate?: string;
      emotion?: EmotionType;
      speedMultiplier?: number;
    };

    const cleanText = (text || '').trim();
    if (!cleanText) {
      return res.status(400).json({ error: 'Texto vazio para síntese de voz.' });
    }

    const validVoiceIds = new Set(VERIFIED_VOICES.map((v) => v.id));
    const safeVoice = validVoiceIds.has(voice) ? voice : 'pt-BR-AntonioNeural';
    const prosody = computeProsody(pitch, rate, emotion, speedMultiplier);

    const hashKey = crypto
      .createHash('sha256')
      .update(`${safeVoice}|${prosody.pitch}|${prosody.rate}|${cleanText}`)
      .digest('hex')
      .slice(0, 28);

    // 1. Check memory cache
    const memHit = audioMemoryCache.get(hashKey);
    if (memHit) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('X-Cache', 'MEM');
      return res.send(memHit);
    }

    // 2. Check disk cache
    const diskPath = path.join(AUDIO_CACHE_DIR, `${hashKey}.mp3`);
    try {
      const diskBuf = await fs.readFile(diskPath);
      if (diskBuf.length > 0) {
        rememberAudio(hashKey, diskBuf);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('X-Cache', 'DISK');
        return res.send(diskBuf);
      }
    } catch {
      // Cache miss
    }

    // 3. Synthesize via Edge TTS (with one retry + fallback voice if needed)
    let audioBuffer: Buffer;
    try {
      audioBuffer = await synthesizeEdgeTts(cleanText, safeVoice, prosody.pitch, prosody.rate);
    } catch (firstErr) {
      console.warn(`[TTS] Retry with fallback pt-BR-AntonioNeural after error:`, firstErr);
      audioBuffer = await synthesizeEdgeTts(
        cleanText,
        'pt-BR-AntonioNeural',
        prosody.pitch,
        prosody.rate,
      );
    }

    rememberAudio(hashKey, audioBuffer);
    fs.writeFile(diskPath, audioBuffer).catch(() => {});

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('X-Cache', 'MISS');
    return res.send(audioBuffer);
  } catch (err) {
    console.error('[TTS Error]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Falha ao gerar áudio.',
    });
  }
});

app.post('/api/analyze-page', async (req, res) => {
  try {
    const {
      imageBase64,
      mimeType = 'image/jpeg',
      pageNumber,
      totalPages,
      apiKey,
      model = 'gemini-2.5-flash',
      knownCharacters = [],
      previousSummary = '',
    } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      pageNumber?: number;
      totalPages?: number;
      apiKey?: string;
      model?: string;
      knownCharacters?: string[];
      previousSummary?: string;
    };

    const resolvedKey = (apiKey || process.env.GEMINI_API_KEY || '').trim();
    if (!resolvedKey) {
      return res.status(400).json({
        error:
          'Chave da API Gemini não configurada. Adicione sua Gemini API Key nas configurações (canto superior direito) ou carregue o roteiro pré-analisado do Thor #10.',
      });
    }

    if (!imageBase64 || !pageNumber || !totalPages) {
      return res.status(400).json({ error: 'Dados da página incompletos.' });
    }

    const strippedBase64 = imageBase64.includes(',')
      ? imageBase64.split(',')[1]
      : imageBase64;

    const result = await analyzeComicPage({
      imageBase64: strippedBase64,
      mimeType,
      pageNumber,
      totalPages,
      apiKey: resolvedKey,
      model,
      knownCharacters,
      previousSummary,
    });

    res.json(result);
  } catch (err) {
    console.error('[Analyze Page Error]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao analisar página com IA.',
    });
  }
});

// Save & Load project scripts locally so reopening the same PDF is instant
app.get('/api/projects/:id', async (req, res) => {
  const safeId = req.params.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const filePath = path.join(PROJECT_CACHE_DIR, `${safeId}.json`);
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    res.json(JSON.parse(raw));
  } catch {
    res.status(404).json({ error: 'Projeto não encontrado no cache local.' });
  }
});

app.post('/api/projects/:id', async (req, res) => {
  const safeId = req.params.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const filePath = path.join(PROJECT_CACHE_DIR, `${safeId}.json`);
  try {
    await fs.writeFile(filePath, JSON.stringify(req.body, null, 2), 'utf-8');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao salvar cache do projeto.' });
  }
});

app.listen(PORT, () => {
  console.log(`[QuadriVoz API] Rodando em http://localhost:${PORT}`);
});
