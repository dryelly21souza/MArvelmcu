import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { VERIFIED_VOICES, computeProsody } from '../server/voices.ts';
import type { EmotionType } from '../src/types.ts';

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

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string;
      voice?: string;
      pitch?: string;
      rate?: string;
      emotion?: EmotionType;
      speedMultiplier?: number;
    };

    const cleanText = (body.text || '').trim();
    if (!cleanText) {
      return Response.json({ error: 'Texto vazio para síntese de voz.' }, { status: 400 });
    }

    const validVoiceIds = new Set(VERIFIED_VOICES.map((v) => v.id));
    const safeVoice =
      body.voice && validVoiceIds.has(body.voice) ? body.voice : 'pt-BR-AntonioNeural';

    const prosody = computeProsody(
      body.pitch || '+0Hz',
      body.rate || '+0%',
      body.emotion || 'calm',
      body.speedMultiplier ?? 1.0,
    );

    let audioBuffer: Buffer;
    try {
      audioBuffer = await synthesizeEdgeTts(cleanText, safeVoice, prosody.pitch, prosody.rate);
    } catch (firstErr) {
      console.error('[Vercel TTS] Fallback to pt-BR-AntonioNeural:', firstErr);
      audioBuffer = await synthesizeEdgeTts(
        cleanText,
        'pt-BR-AntonioNeural',
        prosody.pitch,
        prosody.rate,
      );
    }

    return new Response(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
      },
    });
  } catch (err) {
    console.error('[Vercel TTS Error]', err);
    return Response.json(
      { error: err instanceof Error ? err.message : 'Falha ao gerar áudio.' },
      { status: 500 },
    );
  }
}
