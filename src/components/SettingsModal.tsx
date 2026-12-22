import React, { useRef } from 'react';
import {
  X,
  Key,
  Download,
  Upload,
  Sparkles,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  onChangeApiKey: (key: string) => void;
  elevenLabsKey: string;
  onChangeElevenLabsKey: (key: string) => void;
  onSyncElevenLabsVoices: () => void;
  isSyncingElevenLabs: boolean;
  model: string;
  onChangeModel: (model: string) => void;
  hasEnvKey: boolean;
  hasEnvElevenLabsKey: boolean;
  readSfx: boolean;
  onToggleReadSfx: () => void;
  autoAdvancePages: boolean;
  onToggleAutoAdvancePages: () => void;
  onExportScript: () => void;
  onImportScript: (file: File) => void;
  onLoadThor10Preset: () => void;
  hasComicLoaded: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  apiKey,
  onChangeApiKey,
  elevenLabsKey,
  onChangeElevenLabsKey,
  onSyncElevenLabsVoices,
  isSyncingElevenLabs,
  model,
  onChangeModel,
  hasEnvKey,
  hasEnvElevenLabsKey,
  readSfx,
  onToggleReadSfx,
  autoAdvancePages,
  onToggleAutoAdvancePages,
  onExportScript,
  onImportScript,
  onLoadThor10Preset,
  hasComicLoaded,
}) => {
  const importRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-amber-400" />
            <h2 className="text-base font-bold text-white">IA, Vozes & Configurações</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Gemini API Key */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-200">
                1. Chave Google Gemini (Leitura de PDFs + Vozes Gemini com Atuação)
              </label>
              {hasEnvKey && !apiKey && (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                  <CheckCircle2 className="w-3 h-3" /> Ativa no servidor
                </span>
              )}
            </div>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => onChangeApiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
            />
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Habilita tanto a leitura automática de qualquer HQ PDF quanto as{' '}
              <strong className="text-amber-300">10 vozes Gemini IA com atuação dramática</strong>. Crie grátis no{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-amber-400 hover:underline"
              >
                Google AI Studio
              </a>
              .
            </p>
          </div>

          {/* ElevenLabs API Key */}
          <div className="space-y-2 pt-1 border-t border-zinc-800/80">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-200">
                2. Chave ElevenLabs (Opcional — Dublagem Estúdio + Suas Vozes)
              </label>
              {hasEnvElevenLabsKey && !elevenLabsKey && (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                  <CheckCircle2 className="w-3 h-3" /> Ativa no servidor
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={elevenLabsKey}
                onChange={(e) => onChangeElevenLabsKey(e.target.value)}
                placeholder="sk_..."
                className="flex-1 rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={onSyncElevenLabsVoices}
                disabled={isSyncingElevenLabs || (!elevenLabsKey.trim() && !hasEnvElevenLabsKey)}
                className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncingElevenLabs ? 'animate-spin' : ''}`}
                />
                <span>Sincronizar</span>
              </button>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Se você tiver vozes adicionadas ou licenciadas na sua conta ElevenLabs, clique em{' '}
              <strong>Sincronizar</strong> para trazê-las direto para o seletor de personagens.
            </p>
          </div>

          {/* Model selector */}
          <div className="space-y-2 pt-1 border-t border-zinc-800/80">
            <label className="text-xs font-semibold text-zinc-200">
              Modelo de Visão para leitura dos quadrinhos
            </label>
            <select
              value={model}
              onChange={(e) => onChangeModel(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
            >
              <option value="gemini-2.5-flash">
                Gemini 2.5 Flash (Recomendado — rápido e preciso)
              </option>
              <option value="gemini-2.5-pro">
                Gemini 2.5 Pro (Máxima precisão em layouts complexos)
              </option>
            </select>
          </div>

          {/* Toggles */}
          <div className="space-y-2.5 pt-1">
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  Ler onomatopeias (SFX)
                </div>
                <div className="text-[11px] text-zinc-400">
                  Ex.: &ldquo;KRAKKAKOOOM!&rdquo;, &ldquo;SLAP!&rdquo;, &ldquo;CRACK!&rdquo;
                </div>
              </div>
              <input
                type="checkbox"
                checked={readSfx}
                onChange={onToggleReadSfx}
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  Virar páginas automaticamente
                </div>
                <div className="text-[11px] text-zinc-400">
                  Continua a narrativa fluidamente de uma página para a próxima
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoAdvancePages}
                onChange={onToggleAutoAdvancePages}
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </label>
          </div>

          {/* Preset & Import/Export */}
          {hasComicLoaded && (
            <div className="pt-2 border-t border-zinc-800 space-y-2.5">
              <div className="text-xs font-semibold text-zinc-300">
                Roteiro da HQ atual
              </div>

              <button
                type="button"
                onClick={() => {
                  onLoadThor10Preset();
                  onClose();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-semibold transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Carregar Roteiro Pré-Analisado: Thor #10 (22 págs)</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onExportScript}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importar JSON</span>
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportScript(f);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-950/60 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs transition cursor-pointer"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
