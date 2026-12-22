# MArvelmcu — QuadriVoz (Narrador Cinematográfico de HQs)

Software para subir HQs ocidentais em PDF e narrar a história **quadrinho por quadrinho, fiel aos balões**, com câmera cinematográfica, destaque de balão e vozes neurais distintas por personagem.

## Funcionalidades da Versão Inicial (v0.1)

- **Upload de qualquer HQ em PDF** (inclusive escaneadas sem texto embutido, renderizadas com `pdfjs-dist`).
- **Câmera cinematográfica por quadrinho:** zoom e enquadramento suave em cada cena (`Quadrinho`, `Balão` e `Página`), com destaque animado no balão ativo.
- **Narração fluida com vozes neurais PT-BR (Edge TTS):** gratuita, sem chave de API, com pré-carregamento antecipado (*lookahead*) e cache em memória/disco.
- **Elenco configurável:** cada personagem recebe voz, tom (*pitch*) e ritmo próprios editáveis ao vivo.
- **Leitura automática por IA (Gemini Vision):** mapeia quadrinhos na ordem ocidental, transcreve balões literalmente e mantém consistência de personagens entre páginas.
- **Roteiro pré-analisado embutido:** *Thor #10 — Um Filho e Seu Pai-de-Todos* (22 páginas) pronto para teste imediato.

## Infraestrutura conectada

- **GitHub:** https://github.com/dryelly21souza/MArvelmcu
- **Vercel (Produção):** https://marvelmcu-ecru.vercel.app (`marvelmcu`, deploy automático na branch `main`)
- **Supabase:** `MArvelmcu` (`butrvhcqhmvkdozryblv`, região `us-west-2`, PostgreSQL 17)
- **Dashboard Supabase:** https://supabase.com/dashboard/project/butrvhcqhmvkdozryblv

## Como rodar localmente

```bash
npm install
npm run dev
```

Acesse **http://localhost:5173** (API local rodando em `http://localhost:3001`).

## Variáveis de ambiente

Copie `.env.example` para `.env.local` (ignorado pelo Git):

```env
VITE_SUPABASE_URL="https://SEU_PROJECT_REF.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_SUA_CHAVE_AQUI"
GEMINI_API_KEY=""
```
