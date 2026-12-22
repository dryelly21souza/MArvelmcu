import { fetchElevenLabsAccountVoices } from '../server/ttsProviders.js';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { apiKey?: string };
    const resolved = (body.apiKey || process.env.ELEVENLABS_API_KEY || '').trim();
    if (!resolved) {
      return Response.json({ error: 'Informe sua ElevenLabs API Key.' }, { status: 400 });
    }
    const voices = await fetchElevenLabsAccountVoices(resolved);
    return Response.json({ voices });
  } catch (err) {
    console.error('[Vercel ElevenLabs Voices Error]', err);
    return Response.json(
      { error: err instanceof Error ? err.message : 'Erro ao listar vozes ElevenLabs.' },
      { status: 500 },
    );
  }
}
