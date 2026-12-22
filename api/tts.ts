import {
  synthesizeMultiEngine,
  type TtsSynthesizeParams,
} from '../server/ttsProviders.js';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TtsSynthesizeParams;
    const result = await synthesizeMultiEngine(body);

    return new Response(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        'Content-Type': result.contentType,
        'X-Engine-Used': result.engineUsed,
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
