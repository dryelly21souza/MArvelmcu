import { analyzeComicPage } from '../server/vision.js';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      imageBase64?: string;
      mimeType?: string;
      pageNumber?: number;
      totalPages?: number;
      apiKey?: string;
      model?: string;
      knownCharacters?: string[];
      previousSummary?: string;
    };

    const resolvedKey = (body.apiKey || process.env.GEMINI_API_KEY || '').trim();
    if (!resolvedKey) {
      return Response.json(
        {
          error:
            'Chave da API Gemini não configurada. Adicione sua Gemini API Key nas configurações (canto superior direito) ou carregue o roteiro pré-analisado do Thor #10.',
        },
        { status: 400 },
      );
    }

    if (!body.imageBase64 || !body.pageNumber || !body.totalPages) {
      return Response.json({ error: 'Dados da página incompletos.' }, { status: 400 });
    }

    const strippedBase64 = body.imageBase64.includes(',')
      ? body.imageBase64.split(',')[1]
      : body.imageBase64;

    const result = await analyzeComicPage({
      imageBase64: strippedBase64,
      mimeType: body.mimeType || 'image/jpeg',
      pageNumber: body.pageNumber,
      totalPages: body.totalPages,
      apiKey: resolvedKey,
      model: body.model || 'gemini-2.5-flash',
      knownCharacters: body.knownCharacters || [],
      previousSummary: body.previousSummary || '',
    });

    return Response.json(result);
  } catch (err) {
    console.error('[Vercel Analyze Page Error]', err);
    return Response.json(
      { error: err instanceof Error ? err.message : 'Erro ao analisar página com IA.' },
      { status: 500 },
    );
  }
}
