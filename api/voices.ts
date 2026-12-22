import { VERIFIED_VOICES } from '../server/voices.js';

export async function GET() {
  return Response.json(
    { voices: VERIFIED_VOICES },
    {
      headers: {
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      },
    },
  );
}
