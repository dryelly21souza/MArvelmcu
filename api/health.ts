import { VERIFIED_VOICES } from '../server/voices.ts';

export async function GET() {
  return Response.json({
    ok: true,
    hasEnvGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    voicesCount: VERIFIED_VOICES.length,
    runtime: 'vercel',
  });
}
