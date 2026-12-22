import { VERIFIED_VOICES } from '../server/voices.js';

export async function GET() {
  return Response.json({
    ok: true,
    hasEnvGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    hasEnvElevenLabsKey: Boolean(process.env.ELEVENLABS_API_KEY),
    voicesCount: VERIFIED_VOICES.length,
    runtime: 'vercel',
  });
}
