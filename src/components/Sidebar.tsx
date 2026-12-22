import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Users,
  Grid,
  Volume2,
  Pencil,
  Check,
  X,
  Trash2,
  RefreshCw,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Plus,
  Sliders,
} from 'lucide-react';
import type {
  AnalyzedPage,
  AudioFxPreset,
  CharacterVoiceConfig,
  EmotionType,
  SpeechItem,
  TtsEngine,
  VoiceArchetype,
  VoiceOption,
} from '../types';
import { AUDIO_FX_LABELS, resolveVoiceOption } from '../data/voiceCatalog';
import { ARCHETYPE_LABELS } from '../utils/castManager';
import { audioEngine, type TtsApiKeys } from '../utils/audioEngine';

interface SidebarProps {
  currentPage: number;
  totalPages: number;
  pages: Record<number, AnalyzedPage>;
  thumbnails: Record<number, string>;
  activePanelIndex: number;
  activeItemIndex: number;
  isPlaying: boolean;
  cast: Record<string, CharacterVoiceConfig>;
  voices: VoiceOption[];
  preferredEngine: TtsEngine;
  ttsKeys: TtsApiKeys;
  isBatchAnalyzing: boolean;
  onSelectPage: (pageNum: number) => void;
  onSelectBubble: (panelIndex: number, itemIndex: number) => void;
  onUpdateItem: (panelIndex: number, itemIndex: number, updated: SpeechItem) => void;
  onDeleteItem: (panelIndex: number, itemIndex: number) => void;
  onUpdateCast: (speaker: string, patch: Partial<CharacterVoiceConfig>) => void;
  onAddCharacter: (speaker: string, archetype: VoiceArchetype) => void;
  onSwitchEngine: (engine: TtsEngine) => void;
  onAnalyzePage: (pageNum: number) => void;
  onBatchAnalyze: (count: number) => void;
  onNotify: (msg: string) => void;
}

const EMOTION_LABELS: Record<EmotionType, string> = {
  calm: 'Calmo',
  dramatic: 'Dramático',
  angry: 'Irritado',
  shouting: 'Gritando',
  sad: 'Triste',
  sarcastic: 'Sarcástico',
  whispering: 'Sussurro',
  epic: 'Épico',
  mocking: 'Deboche',
};

const TYPE_LABELS: Record<SpeechItem['type'], string> = {
  dialogue: 'Fala',
  narration: 'Narração',
  thought: 'Pensamento',
  sfx: 'SFX',
  title: 'Título',
};

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  totalPages,
  pages,
  thumbnails,
  activePanelIndex,
  activeItemIndex,
  isPlaying,
  cast,
  voices,
  preferredEngine,
  ttsKeys,
  isBatchAnalyzing,
  onSelectPage,
  onSelectBubble,
  onUpdateItem,
  onDeleteItem,
  onUpdateCast,
  onAddCharacter,
  onSwitchEngine,
  onAnalyzePage,
  onBatchAnalyze,
  onNotify,
}) => {
  const [tab, setTab] = useState<'script' | 'cast' | 'pages'>('script');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftSpeaker, setDraftSpeaker] = useState('');
  const [draftEmotion, setDraftEmotion] = useState<EmotionType>('calm');

  // Add manual character state
  const [newCharName, setNewCharName] = useState('');
  const [newCharArchetype, setNewCharArchetype] = useState<VoiceArchetype>('hero_male');

  const analyzedPage = pages[currentPage];

  const groupedVoices = useMemo(() => {
    return {
      edge: voices.filter((v) => v.engine === 'edge'),
      gemini: voices.filter((v) => v.engine === 'gemini'),
      elevenlabs: voices.filter((v) => v.engine === 'elevenlabs'),
    };
  }, [voices]);

  const startEdit = (panelIdx: number, itemIdx: number, item: SpeechItem) => {
    setEditingKey(`${panelIdx}-${itemIdx}`);
    setDraftText(item.text);
    setDraftSpeaker(item.speaker);
    setDraftEmotion(item.emotion);
  };

  const commitEdit = (panelIdx: number, itemIdx: number, item: SpeechItem) => {
    onUpdateItem(panelIdx, itemIdx, {
      ...item,
      text: draftText.trim() || item.text,
      speaker: draftSpeaker.trim() || item.speaker,
      emotion: draftEmotion,
    });
    setEditingKey(null);
  };

  const handleCreateChar = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCharName.trim();
    if (!trimmed) return;
    onAddCharacter(trimmed, newCharArchetype);
    setNewCharName('');
  };

  const castList = Object.values(cast).filter((c) => c.speaker !== 'SFX');

  return (
    <aside className="w-80 xl:w-96 shrink-0 border-l border-zinc-800/80 bg-zinc-900/90 backdrop-blur-md flex flex-col h-full">
      {/* Tab Bar */}
      <div className="flex border-b border-zinc-800/80 p-1.5 gap-1">
        <button
          onClick={() => setTab('script')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            tab === 'script'
              ? 'bg-zinc-800 text-amber-400'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Cenas</span>
        </button>
        <button
          onClick={() => setTab('cast')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            tab === 'cast'
              ? 'bg-zinc-800 text-amber-400'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Vozes ({castList.length})</span>
        </button>
        <button
          onClick={() => setTab('pages')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
            tab === 'pages'
              ? 'bg-zinc-800 text-amber-400'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
          <span>Páginas</span>
        </button>
      </div>

      {/* TAB 1: SCRIPT (PANEL-BY-PANEL) */}
      {tab === 'script' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Página {currentPage} de {totalPages}
              </h2>
              {analyzedPage?.summary && (
                <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-2">
                  {analyzedPage.summary}
                </p>
              )}
            </div>
            <button
              onClick={() => onAnalyzePage(currentPage)}
              disabled={analyzedPage?.status === 'analyzing'}
              title="Reanalisar esta página com IA"
              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  analyzedPage?.status === 'analyzing' ? 'animate-spin text-amber-400' : ''
                }`}
              />
            </button>
          </div>

          {!analyzedPage || analyzedPage.status !== 'ready' ? (
            <div className="rounded-xl border border-dashed border-zinc-800 p-5 text-center space-y-3">
              <p className="text-xs text-zinc-400 leading-relaxed">
                {analyzedPage?.status === 'analyzing'
                  ? 'Analisando quadrinhos e identificando personagens...'
                  : 'Esta página ainda não foi analisada. Você já pode configurar vozes na aba "Vozes" ou clicar em Analisar.'}
              </p>
              {analyzedPage?.status !== 'analyzing' && (
                <button
                  type="button"
                  onClick={() => setTab('cast')}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-400 text-xs font-semibold transition cursor-pointer"
                >
                  Ver Catálogo de Vozes ({voices.length} opções)
                </button>
              )}
            </div>
          ) : analyzedPage.panels.length === 0 ? (
            <div className="rounded-xl border border-zinc-800 p-5 text-center text-xs text-zinc-400">
              Esta página não possui falas ou balões.
            </div>
          ) : (
            analyzedPage.panels.map((panel, pIdx) => {
              const isCurrentPanel = pIdx === activePanelIndex;
              return (
                <div
                  key={panel.id}
                  className={`rounded-xl border transition overflow-hidden ${
                    isCurrentPanel
                      ? 'border-amber-500/50 bg-zinc-800/55'
                      : 'border-zinc-800/80 bg-zinc-900/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectBubble(pIdx, 0)}
                    className="w-full px-3 py-2 flex items-center justify-between text-left bg-zinc-900/60 border-b border-zinc-800/70 hover:bg-zinc-800/60 transition cursor-pointer"
                  >
                    <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wide">
                      Quadrinho {pIdx + 1}
                    </span>
                    <span className="text-[11px] text-zinc-400 truncate max-w-[180px]">
                      {panel.sceneNote}
                    </span>
                  </button>

                  <div className="divide-y divide-zinc-800/50">
                    {panel.items.map((item, iIdx) => {
                      const isCurrent = isCurrentPanel && iIdx === activeItemIndex;
                      const key = `${pIdx}-${iIdx}`;
                      const isEditing = editingKey === key;
                      const charColor = cast[item.speaker]?.color || '#f59e0b';

                      if (isEditing) {
                        return (
                          <div key={item.id} className="p-2.5 bg-zinc-900 space-y-2">
                            <div className="flex gap-1.5">
                              <input
                                value={draftSpeaker}
                                onChange={(e) => setDraftSpeaker(e.target.value)}
                                className="flex-1 bg-zinc-800 border border-zinc-700 rounded-md px-2 py-1 text-xs text-white focus:outline-none focus:border-amber-500"
                                placeholder="Personagem"
                              />
                              <select
                                value={draftEmotion}
                                onChange={(e) =>
                                  setDraftEmotion(e.target.value as EmotionType)
                                }
                                className="bg-zinc-800 border border-zinc-700 rounded-md px-1.5 py-1 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
                              >
                                {Object.entries(EMOTION_LABELS).map(([k, label]) => (
                                  <option key={k} value={k}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <textarea
                              value={draftText}
                              onChange={(e) => setDraftText(e.target.value)}
                              rows={3}
                              className="w-full bg-zinc-800 border border-zinc-700 rounded-md px-2 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => setEditingKey(null)}
                                className="px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3 h-3" /> Cancelar
                              </button>
                              <button
                                onClick={() => commitEdit(pIdx, iIdx, item)}
                                className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3 h-3" /> Salvar
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={item.id}
                          onClick={() => onSelectBubble(pIdx, iIdx)}
                          className={`group px-3 py-2.5 cursor-pointer transition ${
                            isCurrent
                              ? 'bg-amber-500/12 border-l-2 border-l-amber-400'
                              : 'hover:bg-zinc-800/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: charColor }}
                              />
                              <span className="text-xs font-semibold text-zinc-100 truncate">
                                {item.speaker}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                                {TYPE_LABELS[item.type]}
                              </span>
                              {isCurrent && isPlaying && (
                                <span className="flex items-end gap-[2px] h-3 ml-1">
                                  <span className="w-[2px] h-full bg-amber-400 rounded-full animate-eq-1" />
                                  <span className="w-[2px] h-full bg-amber-400 rounded-full animate-eq-2" />
                                  <span className="w-[2px] h-full bg-amber-400 rounded-full animate-eq-3" />
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  startEdit(pIdx, iIdx, item);
                                }}
                                title="Editar fala"
                                className="p-1 rounded hover:bg-zinc-700 text-zinc-400 hover:text-white cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteItem(pIdx, iIdx);
                                }}
                                title="Remover item"
                                className="p-1 rounded hover:bg-red-500/20 text-zinc-400 hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <p
                            className={`text-xs leading-relaxed ${
                              item.type === 'narration'
                                ? 'italic text-zinc-300'
                                : item.type === 'sfx'
                                  ? 'font-comic text-amber-300 text-sm tracking-wider'
                                  : 'text-zinc-200'
                            }`}
                          >
                            {item.text}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: CAST & VOICE STUDIO */}
      {tab === 'cast' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* Global TTS Engine Switcher */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Motor de Dublagem
              </span>
              <span className="text-[10px] text-amber-400 font-medium">
                {voices.length} vozes disponíveis
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => onSwitchEngine('edge')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  preferredEngine === 'edge'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                Gratuito HD
              </button>
              <button
                type="button"
                onClick={() => onSwitchEngine('gemini')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  preferredEngine === 'gemini'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                Gemini IA
              </button>
              <button
                type="button"
                onClick={() => onSwitchEngine('elevenlabs')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  preferredEngine === 'elevenlabs'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                ElevenLabs
              </button>
            </div>
            <p className="text-[10px] text-zinc-500 leading-snug">
              {preferredEngine === 'edge' &&
                '100% gratuito e imediato, com perfis de dublagem + filtros de estúdio.'}
              {preferredEngine === 'gemini' &&
                'Atuação IA (o plano gratuito do Google limita o áudio Gemini a 10 falas/dia; após isso continua automático no Gratuito HD).'}
              {preferredEngine === 'elevenlabs' &&
                'Qualidade estúdio ElevenLabs Multilingual v2 (configure sua chave em IA & Config).'}
            </p>
          </div>

          {/* Add Character Manually anytime */}
          <form
            onSubmit={handleCreateChar}
            className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-2.5 space-y-2"
          >
            <div className="text-[11px] font-semibold text-zinc-300">
              Pré-configurar ou adicionar personagem
            </div>
            <div className="flex gap-1.5">
              <input
                value={newCharName}
                onChange={(e) => setNewCharName(e.target.value)}
                placeholder="Ex.: Thor, Homem-Aranha..."
                className="flex-1 min-w-0 bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                disabled={!newCharName.trim()}
                title="Adicionar personagem ao elenco"
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Criar</span>
              </button>
            </div>
            <select
              value={newCharArchetype}
              onChange={(e) => setNewCharArchetype(e.target.value as VoiceArchetype)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-[11px] text-zinc-300 focus:outline-none focus:border-amber-500"
            >
              {Object.entries(ARCHETYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  Arquétipo: {label}
                </option>
              ))}
            </select>
          </form>

          {/* Character Cards */}
          {castList.map((char) => {
            const resolvedOpt = resolveVoiceOption(char.voiceId, voices);
            const activeEngine = char.engine || resolvedOpt.engine || 'edge';
            const pitchVal = parseInt((char.pitch || '+0Hz').replace('Hz', ''), 10) || 0;
            const rateVal = parseInt((char.rate || '+0%').replace('%', ''), 10) || 0;
            const fxVal: AudioFxPreset = char.fx || 'none';

            return (
              <div
                key={char.speaker}
                className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: char.color }}
                    />
                    <span className="text-xs font-bold text-white truncate">
                      {char.speaker}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      audioEngine.previewCharacterVoice(
                        char,
                        `Eu sou ${char.speaker}. Prepare-se para a próxima cena!`,
                        ttsKeys,
                        onNotify,
                      )
                    }
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-amber-500 hover:text-zinc-950 text-amber-300 text-[11px] font-semibold transition cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>Ouvir</span>
                  </button>
                </div>

                {/* Grouped Voice Selector (ALWAYS POPULATED!) */}
                <div className="space-y-1">
                  <select
                    value={resolvedOpt.id}
                    onChange={(e) => {
                      const chosen = resolveVoiceOption(e.target.value, voices);
                      onUpdateCast(char.speaker, {
                        voiceId: chosen.id,
                        engine: chosen.engine,
                        pitch: chosen.defaultPitch,
                        rate: chosen.defaultRate,
                        fx:
                          char.fx && char.fx !== 'none'
                            ? char.fx
                            : chosen.defaultFx || 'none',
                        actingPrompt: char.actingPrompt || chosen.actingHint || '',
                      });
                    }}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                  >
                    <optgroup label="Vozes Neurais Gratuitas (Edge HD)">
                      {groupedVoices.edge.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Gemini IA — Atuação Dramática">
                      {groupedVoices.gemini.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="ElevenLabs — Estúdio Profissional">
                      {groupedVoices.elevenlabs.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <p className="text-[10px] text-zinc-500 px-0.5">
                    {resolvedOpt.description}
                  </p>
                </div>

                {/* Studio Audio FX Filter */}
                <div className="flex items-center gap-2">
                  <Sliders className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <select
                    value={fxVal}
                    onChange={(e) =>
                      onUpdateCast(char.speaker, {
                        fx: e.target.value as AudioFxPreset,
                      })
                    }
                    title="Filtro de estúdio em tempo real (Web Audio)"
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-[11px] text-zinc-200 focus:outline-none focus:border-amber-500"
                  >
                    {Object.entries(AUDIO_FX_LABELS).map(([k, info]) => (
                      <option key={k} value={k}>
                        FX: {info.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Acting Direction for Gemini TTS */}
                {activeEngine === 'gemini' && (
                  <div>
                    <label className="block text-[10px] text-zinc-400 mb-1">
                      Direção de atuação (como o dublador IA deve interpretar)
                    </label>
                    <input
                      value={char.actingPrompt || ''}
                      onChange={(e) =>
                        onUpdateCast(char.speaker, { actingPrompt: e.target.value })
                      }
                      placeholder="Ex.: Voz rouca, idosa e cansada de rei nórdico"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                )}

                {/* Pitch & Rate Sliders for Edge Neural */}
                {activeEngine === 'edge' && (
                  <div className="grid grid-cols-2 gap-3 pt-0.5">
                    <div>
                      <div className="flex justify-between text-[10px] text-zinc-400 mb-1">
                        <span>Tom (Pitch)</span>
                        <span className="text-amber-400 font-mono">{char.pitch}</span>
                      </div>
                      <input
                        type="range"
                        min={-24}
                        max={20}
                        step={2}
                        value={pitchVal}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          onUpdateCast(char.speaker, {
                            pitch: `${n >= 0 ? '+' : ''}${n}Hz`,
                          });
                        }}
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-zinc-400 mb-1">
                        <span>Ritmo</span>
                        <span className="text-amber-400 font-mono">{char.rate}</span>
                      </div>
                      <input
                        type="range"
                        min={-20}
                        max={20}
                        step={2}
                        value={rateVal}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          onUpdateCast(char.speaker, {
                            rate: `${n >= 0 ? '+' : ''}${n}%`,
                          });
                        }}
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: PAGES GRID */}
      {tab === 'pages' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-zinc-800/80 flex gap-2">
            <button
              onClick={() => onBatchAnalyze(5)}
              disabled={isBatchAnalyzing}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
            >
              {isBatchAnalyzing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Analisar +5 págs</span>
            </button>
            <button
              onClick={() => onBatchAnalyze(totalPages)}
              disabled={isBatchAnalyzing}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
            >
              <span>HQ inteira</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2.5 content-start">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
              const pData = pages[pageNum];
              const thumb = thumbnails[pageNum];
              const isCurrent = pageNum === currentPage;

              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => onSelectPage(pageNum)}
                  className={`group relative rounded-xl overflow-hidden border text-left transition cursor-pointer ${
                    isCurrent
                      ? 'border-amber-500 ring-2 ring-amber-500/30'
                      : 'border-zinc-800 hover:border-zinc-600'
                  }`}
                >
                  <div className="aspect-[2/3] bg-zinc-950 flex items-center justify-center overflow-hidden">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={`Página ${pageNum}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <span className="text-xs text-zinc-600">Pág. {pageNum}</span>
                    )}
                  </div>

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-2 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-white">
                      Pág. {pageNum}
                    </span>
                    {pData?.status === 'ready' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                    {pData?.status === 'analyzing' && (
                      <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                    )}
                    {pData?.status === 'error' && (
                      <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
};
