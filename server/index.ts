import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERIFIED_VOICES } from './voices.js';
import { analyzeComicPage } from './vision.js';
import {
  fetchElevenLabsAccountVoices,
  synthesizeMultiEngine,
  type TtsSynthesizeParams,
} from './ttsProviders.js';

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

const audioMemoryCache = new Map<string, { buffer: Buffer; contentType: string }>();
const MAX_MEM_ITEMS = 250;

function rememberAudio(key: string, entry: { buffer: Buffer; contentType: string }) {
  if (audioMemoryCache.size >= MAX_MEM_ITEMS) {
    const oldest = audioMemoryCache.keys().next().value;
    if (oldest) audioMemoryCache.delete(oldest);
  }
  audioMemoryCache.set(key, entry);
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasEnvGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    hasEnvElevenLabsKey: Boolean(process.env.ELEVENLABS_API_KEY),
    voicesCount: VERIFIED_VOICES.length,
  });
});

app.get('/api/voices', (_req, res) => {
  res.json({ voices: VERIFIED_VOICES });
});

app.post('/api/elevenlabs-voices', async (req, res) => {
  try {
    const { apiKey } = req.body as { apiKey?: string };
    const resolved = (apiKey || process.env.ELEVENLABS_API_KEY || '').trim();
    if (!resolved) {
      return res.status(400).json({ error: 'Informe sua ElevenLabs API Key.' });
    }
    const voices = await fetchElevenLabsAccountVoices(resolved);
    res.json({ voices });
  } catch (err) {
    console.error('[ElevenLabs Voices Error]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao sincronizar vozes ElevenLabs.',
    });
  }
});

app.post('/api/tts', async (req, res) => {
  try {
    const body = req.body as TtsSynthesizeParams;
    const cleanText = (body.text || '').trim();
    if (!cleanText) {
      return res.status(400).json({ error: 'Texto vazio para síntese de voz.' });
    }

    const hashKey = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          v: body.voice,
          e: body.engine,
          p: body.pitch,
          r: body.rate,
          em: body.emotion,
          sp: body.speaker,
          ap: body.actingPrompt,
          sm: body.speedMultiplier,
          t: cleanText,
        }),
      )
      .digest('hex')
      .slice(0, 28);

    const memHit = audioMemoryCache.get(hashKey);
    if (memHit) {
      res.setHeader('Content-Type', memHit.contentType);
      res.setHeader('X-Cache', 'MEM');
      return res.send(memHit.buffer);
    }

    const ext = body.engine === 'gemini' || body.voice?.startsWith('gemini:') ? 'wav' : 'mp3';
    const diskPath = path.join(AUDIO_CACHE_DIR, `${hashKey}.${ext}`);
    try {
      const diskBuf = await fs.readFile(diskPath);
      if (diskBuf.length > 0) {
        const contentType = ext === 'wav' ? 'audio/wav' : 'audio/mpeg';
        rememberAudio(hashKey, { buffer: diskBuf, contentType });
        res.setHeader('Content-Type', contentType);
        res.setHeader('X-Cache', 'DISK');
        return res.send(diskBuf);
      }
    } catch {
      // Cache miss
    }

    const result = await synthesizeMultiEngine(body);
    rememberAudio(hashKey, { buffer: result.buffer, contentType: result.contentType });
    const saveExt = result.contentType.includes('wav') ? 'wav' : 'mp3';
    fs.writeFile(path.join(AUDIO_CACHE_DIR, `${hashKey}.${saveExt}`), result.buffer).catch(
      () => {},
    );

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('X-Engine-Used', result.engineUsed);
    if (result.fallbackReason) {
      res.setHeader('X-Fallback-Reason', result.fallbackReason);
    }
    return res.send(result.buffer);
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
  } catch {
    res.status(500).json({ error: 'Erro ao salvar cache do projeto.' });
  }
});

app.listen(PORT, () => {
  console.log(`[QuadriVoz API] Rodando em http://localhost:${PORT}`);
});
