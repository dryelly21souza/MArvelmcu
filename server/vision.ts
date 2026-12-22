import { GoogleGenAI, Type } from '@google/genai';
import type { AnalyzedPage, BoundingBox, ComicPanel, SpeechItem } from '../src/types.js';

export interface AnalyzePageInput {
  imageBase64: string;
  mimeType: string;
  pageNumber: number;
  totalPages: number;
  apiKey: string;
  model?: string;
  knownCharacters?: string[];
  previousSummary?: string;
}

const SYSTEM_INSTRUCTION = `Você é um diretor de áudio-drama e especialista em análise visual de HQs ocidentais (quadrinhos americanos/europeus).
Sua missão é analisar uma página de HQ quadrinho por quadrinho (cena por cena), na ORDEM OCIDENTAL exata de leitura (de cima para baixo, da esquerda para a direita) e extrair LITERALMENTE todos os textos dos balões e caixas de narração, sem inventar ou resumir falas.

REGRAS CRÍTICAS DE FIDELIDADE E LEITURA:
1. ORDEM DOS QUADRINHOS (PANELS):
   - Siga rigorosamente o fluxo ocidental de leitura: fileira superior (esquerda → direita), depois fileira do meio, depois inferior.
   - Se houver uma coluna alta à esquerda com dois quadrinhos empilhados à direita, leia primeiro a coluna esquerda se ela começar no topo esquerdo, ou respeite o fluxo visual natural de causa/efeito da cena.
   - Cada quadrinho (panel) deve ter sua caixa delimitadora precisa \`box: [ymin, xmin, ymax, xmax]\` em escala normalizada de 0 a 1000 (onde 0 é topo/esquerda e 1000 é base/direita).
   - Para páginas de capa (cover), resumo/recap (recap) ou splash pages (imagem de página inteira), crie 1 ou mais painéis lógicos cobrindo a leitura natural.

2. FIDELIDADE LITERAL AOS BALÕES:
   - Transcreva o texto EXATAMENTE como está escrito nos balões de fala, balões de pensamento e recordatórios (caixas de narração retangulares), corrigindo apenas quebras de linha/hifenizações de fim de linha (ex: "ES-\nPADA" -> "espada") e capitalização natural para leitura fluida em voz alta (não escreva tudo em CAIXA ALTA, use pontuação e maiúsculas normais para o TTS entoar bem!).
   - Preserve ênfases naturais usando pontuação (!, ?, ...).
   - Dentro de cada quadrinho, ordene os balões pela ordem exata da conversa (geralmente do mais alto/à esquerda para o mais baixo/à direita, respeitando balões conectados em sequência).
   - Forneça \`bubbleBox: [ymin, xmin, ymax, xmax]\` (0..1000) ao redor de cada balão/caixa de narração!

3. PERSONAGENS E NARRAÇÃO:
   - Identifique quem está falando observando o rabicho do balão, aparência visual e contexto da página anterior.
   - Reutilize EXATAMENTE os nomes dos personagens já conhecidos quando aparecerem de novo (consistência de elenco!).
   - Caixas retangulares de narração em 1ª pessoa: identifique quem narra (ex: "Odin (Narração)" ou "Narrador").
   - Caixas de local/tempo (ex: "SEMANAS ATRÁS. VELHA ASGARD." ou "JOTUNHEIM."): use speaker "Narrador", type "title".
   - Onomatopeias grandes desenhadas na arte (ex: "KRAKKAKOOOM!", "SLAP!", "CRACK!"): marque como type "sfx", speaker "SFX", para o usuário poder escolher se quer ouvir ou pular.

4. FLUIDEZ E RITMO (PACING):
   - Defina \`emotion\` fiel à expressão facial e tipografia do balão: calm, dramatic, angry, shouting, sad, sarcastic, whispering, epic, mocking.
   - Defina \`pauseAfterMs\`:
     * 180–250ms entre dois balões conectados do mesmo personagem.
     * 380–500ms quando muda de personagem no mesmo quadrinho.
     * 650–900ms no último item de um quadrinho ou momento dramático.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    pageType: {
      type: Type.STRING,
      enum: ['cover', 'recap', 'story', 'credits'],
    },
    summary: {
      type: Type.STRING,
      description: 'Resumo de 1 frase do que aconteceu nesta página para dar contexto à página seguinte.',
    },
    panels: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          order: { type: Type.INTEGER },
          box: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
            description: '[ymin, xmin, ymax, xmax] de 0 a 1000',
          },
          sceneNote: {
            type: Type.STRING,
            description: 'Descrição breve da cena visual deste quadrinho (máx 12 palavras).',
          },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: {
                  type: Type.STRING,
                  enum: ['narration', 'dialogue', 'thought', 'sfx', 'title'],
                },
                speaker: { type: Type.STRING },
                voiceArchetype: {
                  type: Type.STRING,
                  enum: [
                    'elder_male',
                    'hero_male',
                    'deep_male',
                    'villain_male',
                    'sarcastic_male',
                    'young_male',
                    'female_strong',
                    'female_warm',
                    'narrator',
                  ],
                },
                emotion: {
                  type: Type.STRING,
                  enum: [
                    'calm',
                    'dramatic',
                    'angry',
                    'shouting',
                    'sad',
                    'sarcastic',
                    'whispering',
                    'epic',
                    'mocking',
                  ],
                },
                text: { type: Type.STRING },
                bubbleBox: {
                  type: Type.ARRAY,
                  items: { type: Type.INTEGER },
                  description: '[ymin, xmin, ymax, xmax] de 0 a 1000 ao redor do balão/caixa',
                },
                pauseAfterMs: { type: Type.INTEGER },
              },
              required: ['type', 'speaker', 'emotion', 'text'],
            },
          },
        },
        required: ['order', 'box', 'sceneNote', 'items'],
      },
    },
  },
  required: ['pageType', 'panels'],
};

function clampBox(raw: unknown, fallback: BoundingBox = [0, 0, 1000, 1000]): BoundingBox {
  if (!Array.isArray(raw) || raw.length < 4) return fallback;
  const nums = raw.slice(0, 4).map((v) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(1000, Math.round(n)));
  });
  const [y1, x1, y2, x2] = nums;
  const ymin = Math.min(y1, y2);
  const ymax = Math.max(y1, y2);
  const xmin = Math.min(x1, x2);
  const xmax = Math.max(x1, x2);
  if (ymax - ymin < 15 || xmax - xmin < 15) return fallback;
  return [ymin, xmin, ymax, xmax];
}

export async function analyzeComicPage(input: AnalyzePageInput): Promise<AnalyzedPage> {
  const ai = new GoogleGenAI({ apiKey: input.apiKey });
  const modelName = input.model || 'gemini-2.5-flash';

  const contextParts: string[] = [
    `Analise a PÁGINA ${input.pageNumber} de ${input.totalPages} desta HQ ocidental.`,
  ];

  if (input.knownCharacters && input.knownCharacters.length > 0) {
    contextParts.push(
      `Personagens já identificados em páginas anteriores (reutilize estes mesmos nomes se aparecerem): ${input.knownCharacters.join(', ')}.`,
    );
  }
  if (input.previousSummary) {
    contextParts.push(`Contexto da página anterior: ${input.previousSummary}`);
  }
  contextParts.push(
    'Retorne o JSON estrito com todos os quadrinhos na ordem ocidental e cada balão transcrito literalmente em português natural para narração fluida.',
  );

  let response;
  try {
    response = await ai.models.generateContent({
      model: modelName,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: input.mimeType || 'image/jpeg',
                data: input.imageBase64,
              },
            },
            { text: contextParts.join('\n') },
          ],
        },
      ],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.15,
      },
    });
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
      throw new Error(
        'Limite temporário da cota gratuita do Gemini atingido. Aguarde ~1 minuto e clique em tentar novamente.',
      );
    }
    throw err;
  }

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Gemini retornou resposta vazia para esta página.');
  }

  const parsed = JSON.parse(rawText) as {
    pageType?: AnalyzedPage['pageType'];
    summary?: string;
    panels?: Array<{
      order?: number;
      box?: number[];
      sceneNote?: string;
      items?: Array<Partial<SpeechItem>>;
    }>;
  };

  const panels: ComicPanel[] = (parsed.panels || []).map((p, idx) => {
    const panelBox = clampBox(p.box, [0, 0, 1000, 1000]);
    const items: SpeechItem[] = (p.items || [])
      .filter((it) => typeof it.text === 'string' && it.text.trim().length > 0)
      .map((it, iIdx) => ({
        id: `p${input.pageNumber}-q${idx + 1}-i${iIdx + 1}`,
        type: it.type || 'dialogue',
        speaker: (it.speaker || 'Narrador').trim(),
        voiceArchetype: it.voiceArchetype || (it.type === 'narration' ? 'narrator' : 'hero_male'),
        emotion: it.emotion || 'calm',
        text: it.text!.trim(),
        bubbleBox: it.bubbleBox ? clampBox(it.bubbleBox, panelBox) : undefined,
        pauseAfterMs: typeof it.pauseAfterMs === 'number' ? it.pauseAfterMs : 350,
      }));

    return {
      id: `p${input.pageNumber}-q${idx + 1}`,
      order: typeof p.order === 'number' ? p.order : idx + 1,
      box: panelBox,
      sceneNote: p.sceneNote || `Quadrinho ${idx + 1}`,
      items,
    };
  });

  panels.sort((a, b) => a.order - b.order);

  return {
    pageNumber: input.pageNumber,
    pageType: parsed.pageType || 'story',
    summary: parsed.summary || '',
    panels,
    status: 'ready',
  };
}
