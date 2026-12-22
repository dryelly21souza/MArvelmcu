import {
  synthesizeMultiEngine,
  type TtsSynthesizeParams,
} from '../server/ttsProviders.js';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TtsSynthesizeParams;
    const result = await synthesizeMultiEngine(body);

    const headers: Record<string, string> = {
      'Content-Type': result.contentType,
      'X-Engine-Used': result.engineUsed,
      'Cache-Control': result.fallbackReason
        ? 'no-store'
        : 'public, max-age=86400, s-maxage=86400',
    };
    if (result.fallbackReason) {
      headers['X-Fallback-Reason'] = result.fallbackReason;
    }

    return new Response(new Uint8Array(result.buffer), {
      status: 200,
      headers,
    });
  } catch (err) {
    console.error('[Vercel TTS Error]', err);
    return Response.json(
      { error: err instanceof Error ? err.message : 'Falha ao gerar áudio.' },
      { status: 500 },
    );
  }
}
