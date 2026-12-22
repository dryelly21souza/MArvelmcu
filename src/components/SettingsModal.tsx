import React, { useRef } from 'react';
import { X, Key, Download, Upload, Sparkles, CheckCircle2 } from 'lucide-react';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  onChangeApiKey: (key: string) => void;
  model: string;
  onChangeModel: (model: string) => void;
  hasEnvKey: boolean;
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
  model,
  onChangeModel,
  hasEnvKey,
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
            <h2 className="text-base font-bold text-white">Configurações & IA</h2>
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
                Chave da API Google Gemini (para analisar qualquer HQ PDF)
              </label>
              {hasEnvKey && !apiKey && (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                  <CheckCircle2 className="w-3 h-3" /> Detectada no .env
                </span>
              )}
            </div>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => onChangeApiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
            />
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Salva apenas localmente no seu navegador. Você pode gerar uma chave gratuita no{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-amber-400 hover:underline"
              >
                Google AI Studio
              </a>
              . As vozes neurais (Edge TTS) são <strong>100% gratuitas</strong> e não precisam de chave.
            </p>
          </div>

          {/* Model selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-200">
              Modelo de Visão para leitura dos quadrinhos
            </label>
            <select
              value={model}
              onChange={(e) => onChangeModel(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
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
          <div className="space-y-3 pt-1">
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
