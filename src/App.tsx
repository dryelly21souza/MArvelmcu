import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  Settings,
  Upload,
  Sparkles,
  PanelRightClose,
  PanelRightOpen,
  BookOpenCheck,
  Volume2,
  Captions,
  FastForward,
  Rewind,
  FileText,
  Wand2,
} from 'lucide-react';
import type {
  AnalyzedPage,
  CameraMode,
  CharacterVoiceConfig,
  SpeechItem,
  TtsEngine,
  VoiceArchetype,
  VoiceOption,
} from './types';
import { ALL_BUNDLED_VOICES } from './data/voiceCatalog';
import {
  loadPdfFile,
  renderPdfPage,
  type LoadedPdf,
  type RenderedPage,
} from './utils/pdfLoader';
import {
  buildCharacterForArchetype,
  createStarterCast,
  mergeCastFromPage,
  switchCastEngine,
} from './utils/castManager';
import { audioEngine, type TtsApiKeys } from './utils/audioEngine';
import { ComicStage } from './components/ComicStage';
import { Sidebar } from './components/Sidebar';
import { SettingsModal } from './components/SettingsModal';
import { THOR_10_CAST, THOR_10_PAGES } from './data/thor10Preset';

const STORAGE_API_KEY = 'quadrivoz_gemini_api_key';
const STORAGE_ELEVEN_KEY = 'quadrivoz_elevenlabs_api_key';
const STORAGE_MODEL = 'quadrivoz_gemini_model';
const STORAGE_ENGINE = 'quadrivoz_tts_engine';

function getPlayableCoords(
  page: AnalyzedPage | undefined,
  readSfx: boolean,
): Array<{ panelIndex: number; itemIndex: number; item: SpeechItem }> {
  if (!page || page.status !== 'ready') return [];
  const list: Array<{ panelIndex: number; itemIndex: number; item: SpeechItem }> = [];
  page.panels.forEach((panel, pIdx) => {
    panel.items.forEach((item, iIdx) => {
      if (!readSfx && item.type === 'sfx') return;
      list.push({ panelIndex: pIdx, itemIndex: iIdx, item });
    });
  });
  return list;
}

export default function App() {
  // PDF & rendered images
  const [pdf, setPdf] = useState<LoadedPdf | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const [renderedPages, setRenderedPages] = useState<Record<number, RenderedPage>>({});
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});

  // Settings & API Keys
  const [apiKey, setApiKey] = useState(() => localStorage.getItem(STORAGE_API_KEY) || '');
  const [elevenLabsKey, setElevenLabsKey] = useState(
    () => localStorage.getItem(STORAGE_ELEVEN_KEY) || '',
  );
  const [model, setModel] = useState(
    () => localStorage.getItem(STORAGE_MODEL) || 'gemini-2.5-flash',
  );
  const [preferredEngine, setPreferredEngine] = useState<TtsEngine>(
    () => (localStorage.getItem(STORAGE_ENGINE) as TtsEngine) || 'edge',
  );

  // Comic script & cast (voices initialized synchronously from bundle — NEVER empty!)
  const [pages, setPages] = useState<Record<number, AnalyzedPage>>({});
  const [cast, setCast] = useState<Record<string, CharacterVoiceConfig>>(() =>
    createStarterCast('edge'),
  );
  const [customElevenVoices, setCustomElevenVoices] = useState<VoiceOption[]>([]);
  const [isSyncingElevenLabs, setIsSyncingElevenLabs] = useState(false);
  const [hasEnvKey, setHasEnvKey] = useState(false);
  const [hasEnvElevenLabsKey, setHasEnvElevenLabsKey] = useState(false);

  // Navigation & Playback
  const [currentPage, setCurrentPage] = useState(1);
  const [activePanelIndex, setActivePanelIndex] = useState(0);
  const [activeItemIndex, setActiveItemIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('panel');
  const [speed, setSpeed] = useState(1.0);
  const [readSfx, setReadSfx] = useState(true);
  const [autoAdvancePages, setAutoAdvancePages] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isBatchAnalyzing, setIsBatchAnalyzing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const analyzingPagesRef = useRef<Set<number>>(new Set());
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const castRef = useRef(cast);
  castRef.current = cast;

  const voices = useMemo(() => {
    if (customElevenVoices.length === 0) return ALL_BUNDLED_VOICES;
    const bundledIds = new Set(ALL_BUNDLED_VOICES.map((v) => v.id));
    const extras = customElevenVoices.filter((v) => !bundledIds.has(v.id));
    return [...ALL_BUNDLED_VOICES, ...extras];
  }, [customElevenVoices]);

  const ttsKeys: TtsApiKeys = useMemo(
    () => ({
      geminiApiKey: apiKey.trim() || undefined,
      elevenLabsApiKey: elevenLabsKey.trim() || undefined,
    }),
    [apiKey, elevenLabsKey],
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  // Persist user settings
  useEffect(() => {
    localStorage.setItem(STORAGE_API_KEY, apiKey);
  }, [apiKey]);

  useEffect(() => {
    localStorage.setItem(STORAGE_ELEVEN_KEY, elevenLabsKey);
  }, [elevenLabsKey]);

  useEffect(() => {
    localStorage.setItem(STORAGE_MODEL, model);
  }, [model]);

  useEffect(() => {
    localStorage.setItem(STORAGE_ENGINE, preferredEngine);
  }, [preferredEngine]);

  // Listen for transparent TTS quota fallbacks so playback never crashes!
  useEffect(() => {
    audioEngine.setFallbackListener((reason) => {
      if (reason === 'gemini_quota') {
        showToast(
          'Limite gratuito do Gemini TTS (10 falas/dia) atingido — continuando automaticamente no Gratuito HD sem parar!',
        );
        setPreferredEngine('edge');
        setCast((prev) => switchCastEngine(prev, 'edge'));
      } else if (reason === 'elevenlabs_quota') {
        showToast(
          'Cota da ElevenLabs atingida — continuando automaticamente no Gratuito HD!',
        );
        setPreferredEngine('edge');
        setCast((prev) => switchCastEngine(prev, 'edge'));
      }
    });
    return () => audioEngine.setFallbackListener(null);
  }, [showToast]);

  // Fetch backend health
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => {
        setHasEnvKey(Boolean(d.hasEnvGeminiKey));
        setHasEnvElevenLabsKey(Boolean(d.hasEnvElevenLabsKey));
      })
      .catch(() => {});
  }, []);

  // Sync custom ElevenLabs voices
  const handleSyncElevenLabsVoices = useCallback(async () => {
    setIsSyncingElevenLabs(true);
    try {
      const resp = await fetch('/api/elevenlabs-voices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: elevenLabsKey.trim() || undefined }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Erro ao sincronizar ElevenLabs.');
      }
      if (Array.isArray(data.voices)) {
        setCustomElevenVoices(data.voices);
        showToast(`${data.voices.length} vozes da ElevenLabs sincronizadas!`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Falha ao sincronizar ElevenLabs.');
    } finally {
      setIsSyncingElevenLabs(false);
    }
  }, [elevenLabsKey, showToast]);

  // Switch engine across entire cast
  const handleSwitchEngine = useCallback(
    (targetEngine: TtsEngine) => {
      if (targetEngine === 'gemini' && !apiKey.trim() && !hasEnvKey) {
        setSettingsOpen(true);
        showToast('Adicione sua Gemini API Key para ativar as vozes com atuação IA.');
      } else if (
        targetEngine === 'elevenlabs' &&
        !elevenLabsKey.trim() &&
        !hasEnvElevenLabsKey
      ) {
        setSettingsOpen(true);
        showToast('Adicione sua ElevenLabs API Key para usar o motor ElevenLabs.');
      }
      setPreferredEngine(targetEngine);
      setCast((prev) => switchCastEngine(prev, targetEngine));
    },
    [apiKey, hasEnvKey, elevenLabsKey, hasEnvElevenLabsKey, showToast],
  );

  // Add manual character
  const handleAddCharacter = useCallback(
    (speaker: string, archetype: VoiceArchetype) => {
      setCast((prev) => {
        if (prev[speaker]) return prev;
        const used = new Set(Object.values(prev).map((c) => c.voiceId));
        return {
          ...prev,
          [speaker]: buildCharacterForArchetype(
            speaker,
            archetype,
            preferredEngine,
            Object.keys(prev).length,
            used,
          ),
        };
      });
      showToast(`Personagem "${speaker}" adicionado ao elenco!`);
    },
    [preferredEngine, showToast],
  );

  // Ensure a rendered high-res page exists in memory
  const ensureRenderedPage = useCallback(
    async (doc: LoadedPdf['doc'], pageNum: number): Promise<RenderedPage> => {
      const existing = renderedPages[pageNum];
      if (existing) return existing;
      const rendered = await renderPdfPage(doc, pageNum, { maxDimension: 1750, quality: 0.88 });
      setRenderedPages((prev) => ({ ...prev, [pageNum]: rendered }));
      return rendered;
    },
    [renderedPages],
  );

  // Render current page + pre-render next page
  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    (async () => {
      if (!renderedPages[currentPage]) {
        const res = await renderPdfPage(pdf.doc, currentPage, {
          maxDimension: 1750,
          quality: 0.88,
        });
        if (!cancelled) {
          setRenderedPages((prev) => ({ ...prev, [currentPage]: res }));
        }
      }
      if (currentPage < pdf.totalPages && !renderedPages[currentPage + 1]) {
        const nextRes = await renderPdfPage(pdf.doc, currentPage + 1, {
          maxDimension: 1750,
          quality: 0.88,
        });
        if (!cancelled) {
          setRenderedPages((prev) => ({ ...prev, [currentPage + 1]: nextRes }));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdf, currentPage, renderedPages]);

  // Lazily generate sidebar thumbnails
  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    (async () => {
      for (let p = 1; p <= pdf.totalPages; p++) {
        if (cancelled) return;
        try {
          const thumb = await renderPdfPage(pdf.doc, p, { maxDimension: 260, quality: 0.7 });
          if (!cancelled) {
            setThumbnails((prev) => ({ ...prev, [p]: thumb.dataUrl }));
          }
        } catch {
          // ignore
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdf]);

  // Persist project script & cast in BOTH localStorage (works on Vercel!) and local server cache
  useEffect(() => {
    if (!pdf) return;
    const readyCount = Object.values(pages).filter((p) => p.status === 'ready').length;
    if (readyCount === 0 && Object.keys(cast).length <= 2) return;

    const timer = window.setTimeout(() => {
      const payload = {
        id: pdf.projectId,
        title: pdf.title,
        totalPages: pdf.totalPages,
        pages,
        cast,
      };
      try {
        localStorage.setItem(`quadrivoz_proj_${pdf.projectId}`, JSON.stringify(payload));
      } catch {
        // storage quota full
      }
      fetch(`/api/projects/${pdf.projectId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }, 800);

    return () => window.clearTimeout(timer);
  }, [pdf, pages, cast]);

  // Analyze a single page via Gemini Vision
  const analyzePage = useCallback(
    async (pageNum: number, force = false): Promise<AnalyzedPage | null> => {
      if (!pdf) return null;
      if (analyzingPagesRef.current.has(pageNum)) return null;
      const existing = pagesRef.current[pageNum];
      if (!force && existing?.status === 'ready') return existing;

      analyzingPagesRef.current.add(pageNum);
      setPages((prev) => ({
        ...prev,
        [pageNum]: {
          pageNumber: pageNum,
          pageType: 'story',
          panels: prev[pageNum]?.panels || [],
          status: 'analyzing',
        },
      }));

      try {
        const rendered =
          renderedPages[pageNum] || (await ensureRenderedPage(pdf.doc, pageNum));

        const knownCharacters = Object.keys(castRef.current).filter(
          (s) => s !== 'SFX' && s !== 'Herói Principal',
        );
        const prevSummary = pagesRef.current[pageNum - 1]?.summary || '';

        const resp = await fetch('/api/analyze-page', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: rendered.dataUrl,
            mimeType: 'image/jpeg',
            pageNumber: pageNum,
            totalPages: pdf.totalPages,
            apiKey: apiKey.trim() || undefined,
            model,
            knownCharacters,
            previousSummary: prevSummary,
          }),
        });

        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || `Falha HTTP ${resp.status}`);
        }

        const analyzed = data as AnalyzedPage;
        setPages((prev) => ({ ...prev, [pageNum]: analyzed }));
        setCast((prev) => mergeCastFromPage(prev, analyzed, preferredEngine));
        return analyzed;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro ao analisar página.';
        setPages((prev) => ({
          ...prev,
          [pageNum]: {
            pageNumber: pageNum,
            pageType: 'story',
            panels: [],
            status: 'error',
            error: message,
          },
        }));
        return null;
      } finally {
        analyzingPagesRef.current.delete(pageNum);
      }
    },
    [pdf, renderedPages, ensureRenderedPage, apiKey, model, preferredEngine],
  );

  const handleBatchAnalyze = useCallback(
    async (count: number) => {
      if (!pdf || isBatchAnalyzing) return;
      if (!apiKey.trim() && !hasEnvKey) {
        setSettingsOpen(true);
        showToast('Configure sua chave da API Gemini para analisar páginas automaticamente.');
        return;
      }
      setIsBatchAnalyzing(true);
      let done = 0;
      try {
        for (let p = currentPage; p <= pdf.totalPages && done < count; p++) {
          if (pagesRef.current[p]?.status === 'ready') continue;
          const res = await analyzePage(p);
          if (!res) break;
          done++;
        }
        if (done > 0) {
          showToast(
            `${done} página${done > 1 ? 's' : ''} analisada${done > 1 ? 's' : ''} com sucesso!`,
          );
        }
      } finally {
        setIsBatchAnalyzing(false);
      }
    },
    [pdf, isBatchAnalyzing, currentPage, analyzePage, apiKey, hasEnvKey, showToast],
  );

  // Handle PDF file selection
  const handleFileUpload = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        showToast('Por favor, envie um arquivo PDF da sua HQ.');
        return;
      }

      audioEngine.stop();
      setIsPlaying(false);
      setIsLoadingPdf(true);
      setRenderedPages({});
      setThumbnails({});
      setPages({});
      setCast(createStarterCast(preferredEngine));
      setCurrentPage(1);
      setActivePanelIndex(0);
      setActiveItemIndex(0);

      try {
        const loaded = await loadPdfFile(file);
        setPdf(loaded);

        // 1. Check browser localStorage cache first (instant on Vercel & local!)
        let restored = false;
        try {
          const localRaw = localStorage.getItem(`quadrivoz_proj_${loaded.projectId}`);
          if (localRaw) {
            const parsed = JSON.parse(localRaw);
            if (parsed.pages && Object.keys(parsed.pages).length > 0) {
              setPages(parsed.pages);
              if (parsed.cast && Object.keys(parsed.cast).length > 0) {
                setCast(parsed.cast);
              }
              restored = true;
              showToast('Roteiro e vozes restaurados automaticamente!');
            }
          }
        } catch {
          // ignore
        }

        // 2. Fallback to local server disk cache
        if (!restored) {
          try {
            const cacheResp = await fetch(`/api/projects/${loaded.projectId}`);
            if (cacheResp.ok) {
              const cached = await cacheResp.json();
              if (cached.pages && Object.keys(cached.pages).length > 0) {
                setPages(cached.pages);
                if (cached.cast && Object.keys(cached.cast).length > 0) {
                  setCast(cached.cast);
                }
                showToast('Roteiro salvo carregado do cache local!');
              }
            }
          } catch {
            // no cache yet
          }
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Não foi possível abrir este PDF.',
        );
      } finally {
        setIsLoadingPdf(false);
      }
    },
    [preferredEngine, showToast],
  );

  // Load bundled 22-page Thor #10 faithful script (adapted to active engine!)
  const handleLoadThor10Preset = useCallback(() => {
    audioEngine.stop();
    setIsPlaying(false);
    setPages(THOR_10_PAGES);
    const presetCast =
      preferredEngine === 'edge'
        ? THOR_10_CAST
        : switchCastEngine(THOR_10_CAST, preferredEngine);
    setCast(presetCast);
    setCurrentPage((prev) => (prev === 1 ? 2 : prev));
    setActivePanelIndex(0);
    setActiveItemIndex(0);
    showToast('Roteiro completo de Thor #10 (22 páginas + 13 vozes) carregado!');
  }, [preferredEngine, showToast]);

  const currentAnalyzedPage = pages[currentPage];
  const currentPanel = currentAnalyzedPage?.panels[activePanelIndex];
  const currentItem = currentPanel?.items[activeItemIndex];

  const isThor10Candidate = useMemo(() => {
    if (!pdf) return false;
    const hasAnyReady = Object.values(pages).some((p) => p.status === 'ready');
    if (hasAnyReady) return false;
    return pdf.totalPages === 22 || pdf.title.toLowerCase().includes('thor');
  }, [pdf, pages]);

  const goToPage = useCallback(
    (pageNum: number, autoStart = false) => {
      if (!pdf) return;
      const clamped = Math.max(1, Math.min(pdf.totalPages, pageNum));
      audioEngine.stop();
      setCurrentPage(clamped);
      setActivePanelIndex(0);
      setActiveItemIndex(0);
      if (!autoStart) {
        setIsPlaying(false);
      }
    },
    [pdf],
  );

  const advanceNextBubble = useCallback(
    (keepPlaying: boolean) => {
      const coords = getPlayableCoords(pagesRef.current[currentPage], readSfx);
      const currIdx = coords.findIndex(
        (c) => c.panelIndex === activePanelIndex && c.itemIndex === activeItemIndex,
      );

      if (currIdx >= 0 && currIdx + 1 < coords.length) {
        const next = coords[currIdx + 1];
        setActivePanelIndex(next.panelIndex);
        setActiveItemIndex(next.itemIndex);
        return;
      }

      const nextAfter = coords.find(
        (c) =>
          c.panelIndex > activePanelIndex ||
          (c.panelIndex === activePanelIndex && c.itemIndex > activeItemIndex),
      );
      if (nextAfter) {
        setActivePanelIndex(nextAfter.panelIndex);
        setActiveItemIndex(nextAfter.itemIndex);
        return;
      }

      if (pdf && autoAdvancePages && currentPage < pdf.totalPages) {
        setCurrentPage((p) => p + 1);
        setActivePanelIndex(0);
        setActiveItemIndex(0);
        if (!keepPlaying) setIsPlaying(false);
      } else {
        setIsPlaying(false);
        audioEngine.stop();
      }
    },
    [currentPage, activePanelIndex, activeItemIndex, readSfx, pdf, autoAdvancePages],
  );

  const stepPrevBubble = useCallback(() => {
    const coords = getPlayableCoords(pagesRef.current[currentPage], readSfx);
    const currIdx = coords.findIndex(
      (c) => c.panelIndex === activePanelIndex && c.itemIndex === activeItemIndex,
    );
    if (currIdx > 0) {
      const prev = coords[currIdx - 1];
      setActivePanelIndex(prev.panelIndex);
      setActiveItemIndex(prev.itemIndex);
    } else if (currentPage > 1) {
      const prevPageNum = currentPage - 1;
      const prevCoords = getPlayableCoords(pagesRef.current[prevPageNum], readSfx);
      setCurrentPage(prevPageNum);
      if (prevCoords.length > 0) {
        const last = prevCoords[prevCoords.length - 1];
        setActivePanelIndex(last.panelIndex);
        setActiveItemIndex(last.itemIndex);
      } else {
        setActivePanelIndex(0);
        setActiveItemIndex(0);
      }
    }
  }, [currentPage, activePanelIndex, activeItemIndex, readSfx]);

  const stepPanel = useCallback(
    (delta: 1 | -1) => {
      const page = pagesRef.current[currentPage];
      if (!page || page.status !== 'ready') return;
      const nextPanelIdx = activePanelIndex + delta;
      if (nextPanelIdx >= 0 && nextPanelIdx < page.panels.length) {
        setActivePanelIndex(nextPanelIdx);
        setActiveItemIndex(0);
      } else if (delta > 0 && pdf && currentPage < pdf.totalPages) {
        goToPage(currentPage + 1, isPlaying);
      } else if (delta < 0 && currentPage > 1) {
        goToPage(currentPage - 1, isPlaying);
      }
    },
    [currentPage, activePanelIndex, pdf, goToPage, isPlaying],
  );

  // Lookahead page analysis while playing
  useEffect(() => {
    if (!isPlaying || !pdf) return;
    if (!apiKey.trim() && !hasEnvKey) return;
    const nextPage = currentPage + 1;
    if (nextPage <= pdf.totalPages && !pages[nextPage]) {
      analyzePage(nextPage).catch(() => {});
    }
  }, [isPlaying, pdf, currentPage, pages, apiKey, hasEnvKey, analyzePage]);

  // Core fluid playback effect
  useEffect(() => {
    if (!isPlaying) {
      audioEngine.stop();
      setIsLoadingAudio(false);
      return;
    }

    const page = pages[currentPage];
    if (!page || page.status === 'idle') {
      if (apiKey.trim() || hasEnvKey) {
        analyzePage(currentPage);
      } else {
        setIsPlaying(false);
        setSettingsOpen(true);
        showToast(
          'Configure sua Gemini API Key para analisar esta HQ ou carregue o roteiro pronto do Thor #10.',
        );
      }
      return;
    }

    if (page.status === 'analyzing') {
      return;
    }

    if (page.status === 'error') {
      setIsPlaying(false);
      return;
    }

    const coords = getPlayableCoords(page, readSfx);
    if (coords.length === 0) {
      const timer = window.setTimeout(() => {
        if (pdf && autoAdvancePages && currentPage < pdf.totalPages) {
          setCurrentPage((p) => p + 1);
          setActivePanelIndex(0);
          setActiveItemIndex(0);
        } else {
          setIsPlaying(false);
        }
      }, 1600);
      return () => window.clearTimeout(timer);
    }

    const matchIdx = coords.findIndex(
      (c) => c.panelIndex === activePanelIndex && c.itemIndex === activeItemIndex,
    );

    if (matchIdx === -1) {
      const firstAfter = coords.findIndex(
        (c) =>
          c.panelIndex > activePanelIndex ||
          (c.panelIndex === activePanelIndex && c.itemIndex >= activeItemIndex),
      );
      const target = coords[firstAfter >= 0 ? firstAfter : 0];
      setActivePanelIndex(target.panelIndex);
      setActiveItemIndex(target.itemIndex);
      return;
    }

    const targetItem = coords[matchIdx].item;

    // Prefetch upcoming bubbles (3 ahead on Edge, 1 ahead on Gemini/ElevenLabs to save API quota!)
    const maxLookahead = preferredEngine === 'edge' ? 3 : 1;
    const lookahead: SpeechItem[] = [];
    for (let i = matchIdx + 1; i < coords.length && lookahead.length < maxLookahead; i++) {
      lookahead.push(coords[i].item);
    }
    if (lookahead.length < maxLookahead && pdf && currentPage < pdf.totalPages) {
      const nextCoords = getPlayableCoords(pages[currentPage + 1], readSfx);
      for (let i = 0; i < nextCoords.length && lookahead.length < maxLookahead; i++) {
        lookahead.push(nextCoords[i].item);
      }
    }
    audioEngine.prefetch(lookahead, cast, speed, ttsKeys);

    setIsLoadingAudio(true);
    let cancelled = false;

    audioEngine.playItem(targetItem, cast, speed, ttsKeys, {
      onAudioStart: () => {
        if (!cancelled) setIsLoadingAudio(false);
      },
      onFinished: () => {
        if (!cancelled) {
          advanceNextBubble(true);
        }
      },
      onError: (err) => {
        if (!cancelled) {
          setIsLoadingAudio(false);
          showToast(err.message);
          setIsPlaying(false);
        }
      },
    });

    return () => {
      cancelled = true;
      audioEngine.stop();
    };
  }, [
    isPlaying,
    currentPage,
    activePanelIndex,
    activeItemIndex,
    pages,
    cast,
    speed,
    readSfx,
    autoAdvancePages,
    pdf,
    apiKey,
    hasEnvKey,
    preferredEngine,
    ttsKeys,
    analyzePage,
    advanceNextBubble,
    showToast,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!pdf || settingsOpen) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === 'ArrowRight' && e.shiftKey) {
        e.preventDefault();
        stepPanel(1);
      } else if (e.code === 'ArrowLeft' && e.shiftKey) {
        e.preventDefault();
        stepPanel(-1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        advanceNextBubble(isPlaying);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        stepPrevBubble();
      } else if (e.code === 'PageDown') {
        e.preventDefault();
        goToPage(currentPage + 1);
      } else if (e.code === 'PageUp') {
        e.preventDefault();
        goToPage(currentPage - 1);
      } else if (e.key.toLowerCase() === 'c') {
        setCameraMode((m) => (m === 'panel' ? 'bubble' : m === 'bubble' ? 'page' : 'panel'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    pdf,
    settingsOpen,
    stepPanel,
    advanceNextBubble,
    stepPrevBubble,
    goToPage,
    currentPage,
    isPlaying,
  ]);

  const handleUpdateItem = useCallback(
    (panelIndex: number, itemIndex: number, updated: SpeechItem) => {
      setPages((prev) => {
        const page = prev[currentPage];
        if (!page) return prev;
        const panels = page.panels.map((p, pIdx) =>
          pIdx !== panelIndex
            ? p
            : {
                ...p,
                items: p.items.map((it, iIdx) => (iIdx === itemIndex ? updated : it)),
              },
        );
        const nextPage = { ...page, panels };
        setCast((c) => mergeCastFromPage(c, nextPage, preferredEngine));
        return { ...prev, [currentPage]: nextPage };
      });
    },
    [currentPage, preferredEngine],
  );

  const handleDeleteItem = useCallback(
    (panelIndex: number, itemIndex: number) => {
      setPages((prev) => {
        const page = prev[currentPage];
        if (!page) return prev;
        const panels = page.panels.map((p, pIdx) =>
          pIdx !== panelIndex
            ? p
            : { ...p, items: p.items.filter((_, iIdx) => iIdx !== itemIndex) },
        );
        return { ...prev, [currentPage]: { ...page, panels } };
      });
    },
    [currentPage],
  );

  const handleUpdateCast = useCallback(
    (speaker: string, patch: Partial<CharacterVoiceConfig>) => {
      setCast((prev) => ({
        ...prev,
        [speaker]: { ...prev[speaker], ...patch },
      }));
    },
    [],
  );

  const handleExportScript = useCallback(() => {
    if (!pdf) return;
    const payload = {
      id: pdf.projectId,
      title: pdf.title,
      totalPages: pdf.totalPages,
      pages,
      cast,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pdf.title.replace(/\s+/g, '_')}_roteiro.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [pdf, pages, cast]);

  const handleImportScript = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (parsed.pages) setPages(parsed.pages);
        if (parsed.cast) setCast(parsed.cast);
        showToast('Roteiro JSON importado com sucesso!');
      } catch {
        showToast('Arquivo JSON inválido.');
      }
    },
    [showToast],
  );

  const totalPlayableOnPage = useMemo(
    () => getPlayableCoords(currentAnalyzedPage, readSfx),
    [currentAnalyzedPage, readSfx],
  );

  const currentFlatIndex = useMemo(
    () =>
      totalPlayableOnPage.findIndex(
        (c) => c.panelIndex === activePanelIndex && c.itemIndex === activeItemIndex,
      ),
    [totalPlayableOnPage, activePanelIndex, activeItemIndex],
  );

  const speakerColor = currentItem ? cast[currentItem.speaker]?.color || '#f59e0b' : '#f59e0b';

  return (
    <div className="h-screen w-screen flex flex-col bg-zinc-950 text-zinc-100 overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFileUpload(f);
          e.target.value = '';
        }}
      />

      {/* TOP HEADER BAR */}
      <header className="h-14 shrink-0 border-b border-zinc-800/80 bg-zinc-950/95 backdrop-blur-md px-4 flex items-center justify-between gap-3 z-40">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20 shrink-0">
            <Volume2 className="w-5 h-5 text-zinc-950" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-comic text-xl tracking-wider text-amber-400 leading-none">
                QUADRIVOZ
              </span>
              {pdf && (
                <>
                  <span className="text-zinc-700">/</span>
                  <span className="text-xs font-semibold text-zinc-200 truncate max-w-[260px] sm:max-w-[380px]">
                    {pdf.title}
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-zinc-500 leading-none mt-0.5 hidden sm:block">
              30+ vozes (Edge HD, Gemini Atuação IA e ElevenLabs) + Filtros de Estúdio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {pdf && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Trocar PDF</span>
            </button>
          )}

          <button
            onClick={() => setSettingsOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">IA & Vozes</span>
            {!apiKey && !hasEnvKey && (
              <span className="w-2 h-2 rounded-full bg-amber-400" title="Sem Gemini API Key configurada" />
            )}
          </button>

          {pdf && (
            <button
              onClick={() => setSidebarOpen((o) => !o)}
              title={sidebarOpen ? 'Recolher painel lateral' : 'Expandir painel lateral'}
              className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition cursor-pointer"
            >
              {sidebarOpen ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </header>

      {/* SMART PRESET BANNER FOR THOR #10 */}
      {pdf && isThor10Candidate && (
        <div className="shrink-0 bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-amber-500/15 border-b border-amber-500/30 px-4 py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-200">
            <Wand2 className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>Thor #10 detectado!</strong> Carregue o elenco completo (13 personagens com efeitos de estúdio: armadura do Homem de Ferro, eco de Odin, voz de Laufey).
            </span>
          </div>
          <button
            onClick={handleLoadThor10Preset}
            className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs transition shadow-md shadow-amber-500/20 cursor-pointer"
          >
            Carregar Roteiro & Elenco Thor #10
          </button>
        </div>
      )}

      {/* MAIN CONTENT */}
      {!pdf ? (
        <main className="flex-1 flex items-center justify-center p-6 overflow-y-auto">
          <div className="max-w-2xl w-full space-y-6">
            <div className="text-center space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-medium">
                <Sparkles className="w-3.5 h-3.5" />
                <span>3 Motores de Voz • Filtros de Estúdio • Zoom por Quadrinho</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                Transforme sua HQ em um{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-500">
                  áudio-drama de cinema
                </span>
              </h1>
              <p className="text-sm text-zinc-400 max-w-xl mx-auto leading-relaxed">
                Suba qualquer HQ em PDF. Escolha entre vozes neurais gratuitas, Gemini IA com atuação dramática ou ElevenLabs, com efeitos em tempo real (armadura metálica, eco divino, voz de titã).
              </p>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleFileUpload(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`group rounded-3xl border-2 border-dashed p-10 text-center transition cursor-pointer ${
                isDragging
                  ? 'border-amber-400 bg-amber-500/10 scale-[1.01]'
                  : 'border-zinc-700/80 bg-zinc-900/50 hover:border-amber-500/60 hover:bg-zinc-900/80'
              }`}
            >
              <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto mb-4 group-hover:scale-105 transition">
                <FileText className="w-8 h-8 text-amber-400" />
              </div>
              <h2 className="text-lg font-bold text-white mb-1">
                {isLoadingPdf ? 'Abrindo sua HQ...' : 'Arraste o PDF da sua HQ aqui'}
              </h2>
              <p className="text-xs text-zinc-400 mb-5">
                ou clique para selecionar do computador (suporta PDFs escaneados sem texto)
              </p>
              <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 group-hover:bg-amber-400 text-zinc-950 font-bold text-sm transition shadow-lg shadow-amber-500/20">
                <Upload className="w-4 h-4" />
                <span>Escolher HQ em PDF</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-4">
                <div className="text-amber-400 font-bold text-xs mb-1">
                  1. Fiel aos balões
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Lê literalmente cada balão de fala, pensamento e recordatório na ordem ocidental.
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-4">
                <div className="text-amber-400 font-bold text-xs mb-1">
                  2. 30+ vozes & atuação IA
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Alterne entre Edge HD gratuito, Gemini TTS com direção de cena ou ElevenLabs.
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800/80 p-4">
                <div className="text-amber-400 font-bold text-xs mb-1">
                  3. Filtros de estúdio
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Capacete metálico (Homem de Ferro), eco divino, voz de monstro/gigante e chorus cósmico.
                </p>
              </div>
            </div>
          </div>
        </main>
      ) : (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <div className="flex-1 flex flex-col min-w-0">
            <ComicStage
              renderedPage={renderedPages[currentPage] || null}
              analyzedPage={currentAnalyzedPage}
              activePanelIndex={activePanelIndex}
              activeItemIndex={activeItemIndex}
              cameraMode={cameraMode}
              isPlaying={isPlaying}
              isLoadingAudio={isLoadingAudio}
              onSelectBubble={(pIdx, iIdx) => {
                setActivePanelIndex(pIdx);
                setActiveItemIndex(iIdx);
                setIsPlaying(true);
              }}
              onAnalyzeCurrentPage={() => analyzePage(currentPage, true)}
              onChangeCameraMode={setCameraMode}
            />

            {/* CINEMA SUBTITLE & PLAYBACK DOCK */}
            <div className="shrink-0 border-t border-zinc-800/80 bg-zinc-950/95 backdrop-blur-md">
              {showSubtitles && currentItem && (
                <div className="px-5 pt-3 pb-2 border-b border-zinc-900 flex items-start gap-3">
                  <div className="flex items-center gap-2 shrink-0 pt-0.5">
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-zinc-950 shadow-sm"
                      style={{ backgroundColor: speakerColor }}
                    >
                      {currentItem.speaker}
                    </span>
                    {isPlaying && !isLoadingAudio && (
                      <span className="flex items-end gap-[2px] h-3.5">
                        <span className="w-[2.5px] h-full bg-amber-400 rounded-full animate-eq-1" />
                        <span className="w-[2.5px] h-full bg-amber-400 rounded-full animate-eq-2" />
                        <span className="w-[2.5px] h-full bg-amber-400 rounded-full animate-eq-3" />
                        <span className="w-[2.5px] h-full bg-amber-400 rounded-full animate-eq-4" />
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-sm leading-snug flex-1 ${
                      currentItem.type === 'narration'
                        ? 'italic text-amber-100/90'
                        : currentItem.type === 'sfx'
                          ? 'font-comic text-lg text-amber-400 tracking-wider'
                          : 'text-zinc-100 font-medium'
                    }`}
                  >
                    {currentItem.text}
                  </p>
                </div>
              )}

              {totalPlayableOnPage.length > 0 && (
                <div className="h-1 bg-zinc-900 w-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
                    style={{
                      width: `${
                        ((Math.max(0, currentFlatIndex) + 1) / totalPlayableOnPage.length) * 100
                      }%`,
                    }}
                  />
                </div>
              )}

              <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage <= 1}
                    title="Página anterior (PageUp)"
                    className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 disabled:opacity-35 transition cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="flex items-center gap-1 text-xs font-semibold text-zinc-300 px-1.5">
                    <BookOpenCheck className="w-3.5 h-3.5 text-amber-400 hidden sm:block" />
                    <span>
                      Pág. <strong className="text-white">{currentPage}</strong>/{pdf.totalPages}
                    </span>
                  </div>
                  <button
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage >= pdf.totalPages}
                    title="Próxima página (PageDown)"
                    className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 disabled:opacity-35 transition cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    onClick={() => stepPanel(-1)}
                    title="Quadrinho anterior (Shift + ←)"
                    className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
                  >
                    <Rewind className="w-4 h-4" />
                  </button>
                  <button
                    onClick={stepPrevBubble}
                    title="Balão anterior (←)"
                    className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-300 hover:text-white transition cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => setIsPlaying((p) => !p)}
                    title="Play / Pausar (Espaço)"
                    className="w-11 h-11 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 flex items-center justify-center shadow-lg shadow-amber-500/25 transition active:scale-95 cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-5 h-5 fill-current" />
                    ) : (
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    )}
                  </button>

                  <button
                    onClick={() => advanceNextBubble(isPlaying)}
                    title="Próximo balão (→)"
                    className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-300 hover:text-white transition cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => stepPanel(1)}
                    title="Próximo quadrinho (Shift + →)"
                    className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
                  >
                    <FastForward className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      setSpeed((s) =>
                        s === 0.9 ? 1.0 : s === 1.0 ? 1.1 : s === 1.1 ? 1.25 : 0.9,
                      )
                    }
                    title="Velocidade da narração"
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-mono font-semibold text-amber-400 transition cursor-pointer"
                  >
                    {speed.toFixed(2).replace(/0$/, '')}x
                  </button>
                  <button
                    onClick={() => setShowSubtitles((s) => !s)}
                    title="Mostrar/ocultar legendas"
                    className={`p-1.5 rounded-lg border transition cursor-pointer ${
                      showSubtitles
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Captions className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {sidebarOpen && (
            <Sidebar
              currentPage={currentPage}
              totalPages={pdf.totalPages}
              pages={pages}
              thumbnails={thumbnails}
              activePanelIndex={activePanelIndex}
              activeItemIndex={activeItemIndex}
              isPlaying={isPlaying}
              cast={cast}
              voices={voices}
              preferredEngine={preferredEngine}
              ttsKeys={ttsKeys}
              isBatchAnalyzing={isBatchAnalyzing}
              onSelectPage={(p) => goToPage(p)}
              onSelectBubble={(pIdx, iIdx) => {
                setActivePanelIndex(pIdx);
                setActiveItemIndex(iIdx);
                setIsPlaying(true);
              }}
              onUpdateItem={handleUpdateItem}
              onDeleteItem={handleDeleteItem}
              onUpdateCast={handleUpdateCast}
              onAddCharacter={handleAddCharacter}
              onSwitchEngine={handleSwitchEngine}
              onAnalyzePage={(p) => analyzePage(p, true)}
              onBatchAnalyze={handleBatchAnalyze}
              onNotify={showToast}
            />
          )}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-zinc-900/95 border border-amber-500/40 text-xs font-medium text-amber-100 shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        apiKey={apiKey}
        onChangeApiKey={setApiKey}
        elevenLabsKey={elevenLabsKey}
        onChangeElevenLabsKey={setElevenLabsKey}
        onSyncElevenLabsVoices={handleSyncElevenLabsVoices}
        isSyncingElevenLabs={isSyncingElevenLabs}
        model={model}
        onChangeModel={setModel}
        hasEnvKey={hasEnvKey}
        hasEnvElevenLabsKey={hasEnvElevenLabsKey}
        readSfx={readSfx}
        onToggleReadSfx={() => setReadSfx((v) => !v)}
        autoAdvancePages={autoAdvancePages}
        onToggleAutoAdvancePages={() => setAutoAdvancePages((v) => !v)}
        onExportScript={handleExportScript}
        onImportScript={handleImportScript}
        onLoadThor10Preset={handleLoadThor10Preset}
        hasComicLoaded={Boolean(pdf)}
      />
    </div>
  );
}
