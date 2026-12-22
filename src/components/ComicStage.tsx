import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Sparkles, Maximize2, Focus, ScanEye } from 'lucide-react';
import type {
  AnalyzedPage,
  BoundingBox,
  CameraMode,
  ComicPanel,
  SpeechItem,
} from '../types';
import type { RenderedPage } from '../utils/pdfLoader';

interface ComicStageProps {
  renderedPage: RenderedPage | null;
  analyzedPage: AnalyzedPage | undefined;
  activePanelIndex: number;
  activeItemIndex: number;
  cameraMode: CameraMode;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  onSelectBubble: (panelIndex: number, itemIndex: number) => void;
  onAnalyzeCurrentPage: () => void;
  onChangeCameraMode: (mode: CameraMode) => void;
}

export const ComicStage: React.FC<ComicStageProps> = ({
  renderedPage,
  analyzedPage,
  activePanelIndex,
  activeItemIndex,
  cameraMode,
  isPlaying,
  isLoadingAudio,
  onSelectBubble,
  onAnalyzeCurrentPage,
  onChangeCameraMode,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 900, height: 700 });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setStageSize({ width, height });
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const activePanel: ComicPanel | undefined = analyzedPage?.panels[activePanelIndex];
  const activeItem: SpeechItem | undefined = activePanel?.items[activeItemIndex];

  // Fit the full page inside the stage with comfortable padding
  const baseDims = useMemo(() => {
    if (!renderedPage) return { width: 500, height: 750 };
    const padX = 40;
    const padY = 36;
    const availW = Math.max(200, stageSize.width - padX);
    const availH = Math.max(200, stageSize.height - padY);
    const ratio = renderedPage.width / renderedPage.height;
    let width = availW;
    let height = width / ratio;
    if (height > availH) {
      height = availH;
      width = height * ratio;
    }
    return { width, height };
  }, [renderedPage, stageSize]);

  // Compute cinematic camera transform targeting active panel or bubble
  const cameraTransform = useMemo(() => {
    if (cameraMode === 'page' || !activePanel) {
      return 'scale(1) translate(0px, 0px)';
    }

    let targetBox: BoundingBox = activePanel.box;
    let maxZoom = 2.85;

    if (cameraMode === 'bubble' && activeItem?.bubbleBox) {
      // Blend bubble box with generous context padding so the artwork stays visible around the bubble
      const [by1, bx1, by2, bx2] = activeItem.bubbleBox;
      const [py1, px1, py2, px2] = activePanel.box;
      const padY = 120;
      const padX = 150;
      targetBox = [
        Math.max(py1, by1 - padY),
        Math.max(px1, bx1 - padX),
        Math.min(py2, by2 + padY),
        Math.min(px2, bx2 + padX),
      ];
      maxZoom = 3.2;
    }

    const [ymin, xmin, ymax, xmax] = targetBox;
    const boxW = Math.max(12, ((xmax - xmin) / 1000) * baseDims.width);
    const boxH = Math.max(12, ((ymax - ymin) / 1000) * baseDims.height);

    const fitScaleX = (stageSize.width * 0.88) / boxW;
    const fitScaleY = (stageSize.height * 0.84) / boxH;
    const zoom = Math.max(1.0, Math.min(maxZoom, fitScaleX, fitScaleY));

    const cx = (xmin + xmax) / 2000;
    const cy = (ymin + ymax) / 2000;

    const tx = (0.5 - cx) * baseDims.width;
    const ty = (0.5 - cy) * baseDims.height;

    return `scale(${zoom.toFixed(3)}) translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
  }, [cameraMode, activePanel, activeItem, baseDims, stageSize]);

  const panelMaskStyles = useMemo(() => {
    if (!activePanel) return null;
    const [ymin, xmin, ymax, xmax] = activePanel.box;
    return {
      top: `${ymin / 10}%`,
      left: `${xmin / 10}%`,
      width: `${(xmax - xmin) / 10}%`,
      height: `${(ymax - ymin) / 10}%`,
    };
  }, [activePanel]);

  return (
    <div
      ref={stageRef}
      className="relative flex-1 overflow-hidden bg-zinc-950 flex items-center justify-center select-none"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 45%, rgba(245, 158, 11, 0.06), rgba(9, 9, 11, 1) 68%)',
      }}
    >
      {/* Floating top-left camera mode switcher */}
      <div className="absolute top-3 left-3 z-30 flex items-center gap-1 rounded-xl bg-zinc-900/85 backdrop-blur-md border border-zinc-800/80 p-1 shadow-xl">
        <button
          onClick={() => onChangeCameraMode('panel')}
          title="Zoom cinematográfico no quadrinho ativo (Tecla C)"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
            cameraMode === 'panel'
              ? 'bg-amber-500 text-zinc-950 shadow-sm'
              : 'text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          <Focus className="w-3.5 h-3.5" />
          <span>Quadrinho</span>
        </button>
        <button
          onClick={() => onChangeCameraMode('bubble')}
          title="Zoom mais próximo no balão sendo falado"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
            cameraMode === 'bubble'
              ? 'bg-amber-500 text-zinc-950 shadow-sm'
              : 'text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          <ScanEye className="w-3.5 h-3.5" />
          <span>Balão</span>
        </button>
        <button
          onClick={() => onChangeCameraMode('page')}
          title="Ver página inteira com destaque no quadrinho"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
            cameraMode === 'page'
              ? 'bg-amber-500 text-zinc-950 shadow-sm'
              : 'text-zinc-300 hover:bg-zinc-800'
          }`}
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Página</span>
        </button>
      </div>

      {/* Panel counter pill top-right */}
      {analyzedPage && analyzedPage.status === 'ready' && analyzedPage.panels.length > 0 && (
        <div className="absolute top-3 right-3 z-30 flex items-center gap-2 rounded-xl bg-zinc-900/85 backdrop-blur-md border border-zinc-800/80 px-3 py-1.5 text-xs text-zinc-300 shadow-xl">
          <span className="text-amber-400 font-semibold">
            Quadrinho {activePanelIndex + 1}/{analyzedPage.panels.length}
          </span>
          {activePanel && activePanel.items.length > 0 && (
            <>
              <span className="text-zinc-600">•</span>
              <span className="text-zinc-400">
                Balão {activeItemIndex + 1}/{activePanel.items.length}
              </span>
            </>
          )}
          {isLoadingAudio && (
            <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin ml-1" />
          )}
        </div>
      )}

      {/* Rendered page + cinematic camera transform */}
      {renderedPage ? (
        <div
          className="relative will-change-transform"
          style={{
            width: `${baseDims.width}px`,
            height: `${baseDims.height}px`,
            transform: cameraTransform,
            transformOrigin: 'center center',
            transition: 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <img
            src={renderedPage.dataUrl}
            alt="Página da HQ"
            draggable={false}
            className="w-full h-full object-contain rounded-sm shadow-[0_20px_70px_rgba(0,0,0,0.85)]"
          />

          {/* Subtle dark spotlight veil dimming outside the active panel */}
          {panelMaskStyles && analyzedPage?.status === 'ready' && (
            <>
              <div
                className="pointer-events-none absolute inset-0 transition-all duration-500"
                style={{
                  background: 'rgba(5, 5, 8, 0.62)',
                  clipPath: `polygon(
                    0% 0%, 100% 0%, 100% 100%, 0% 100%,
                    0% ${panelMaskStyles.top},
                    ${panelMaskStyles.left} ${panelMaskStyles.top},
                    ${panelMaskStyles.left} calc(${panelMaskStyles.top} + ${panelMaskStyles.height}),
                    calc(${panelMaskStyles.left} + ${panelMaskStyles.width}) calc(${panelMaskStyles.top} + ${panelMaskStyles.height}),
                    calc(${panelMaskStyles.left} + ${panelMaskStyles.width}) ${panelMaskStyles.top},
                    0% ${panelMaskStyles.top}
                  )`,
                }}
              />
              {/* Crisp subtle frame around active panel */}
              <div
                className="pointer-events-none absolute rounded-sm border border-amber-400/55 shadow-[0_0_25px_rgba(245,158,11,0.22)] transition-all duration-500"
                style={panelMaskStyles}
              />
            </>
          )}

          {/* Clickable panel hitboxes so user can click any quadrinho to jump right there */}
          {analyzedPage?.status === 'ready' &&
            analyzedPage.panels.map((panel, pIdx) => {
              const [ymin, xmin, ymax, xmax] = panel.box;
              const isActivePanel = pIdx === activePanelIndex;
              return (
                <button
                  key={panel.id}
                  type="button"
                  onClick={() => onSelectBubble(pIdx, 0)}
                  title={`Quadrinho ${pIdx + 1}: ${panel.sceneNote}`}
                  className={`absolute transition-colors ${
                    isActivePanel
                      ? 'z-10 cursor-default'
                      : 'z-10 hover:bg-amber-400/10 hover:ring-1 hover:ring-amber-400/50 cursor-pointer'
                  }`}
                  style={{
                    top: `${ymin / 10}%`,
                    left: `${xmin / 10}%`,
                    width: `${(xmax - xmin) / 10}%`,
                    height: `${(ymax - ymin) / 10}%`,
                  }}
                />
              );
            })}

          {/* Highlight active speech bubble + clickable bubbles inside active panel */}
          {activePanel &&
            activePanel.items.map((item, iIdx) => {
              if (!item.bubbleBox) return null;
              const [ymin, xmin, ymax, xmax] = item.bubbleBox;
              const isCurrent = iIdx === activeItemIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectBubble(activePanelIndex, iIdx);
                  }}
                  title={`${item.speaker}: ${item.text}`}
                  className={`absolute z-20 rounded-lg transition-all duration-300 cursor-pointer ${
                    isCurrent
                      ? isPlaying
                        ? 'bubble-highlight bg-amber-300/10'
                        : 'ring-2 ring-amber-400/90 bg-amber-300/10'
                      : 'hover:ring-1 hover:ring-amber-300/60 hover:bg-amber-300/5'
                  }`}
                  style={{
                    top: `${ymin / 10}%`,
                    left: `${xmin / 10}%`,
                    width: `${Math.max(2, (xmax - xmin) / 10)}%`,
                    height: `${Math.max(2, (ymax - ymin) / 10)}%`,
                  }}
                />
              );
            })}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 text-zinc-400">
          <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
          <span className="text-sm">Renderizando página em alta resolução...</span>
        </div>
      )}

      {/* Overlay prompt if current page hasn't been analyzed yet */}
      {renderedPage && (!analyzedPage || analyzedPage.status === 'idle') && (
        <div className="absolute inset-0 z-30 bg-zinc-950/55 backdrop-blur-[2px] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-zinc-900/95 border border-zinc-700/80 p-6 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-6 h-6 text-amber-400" />
            </div>
            <h3 className="text-lg font-bold text-white mb-1.5">
              Página ainda não roteirizada
            </h3>
            <p className="text-sm text-zinc-400 mb-5">
              A IA vai mapear cada quadrinho na ordem ocidental, transcrever todos os balões literalmente e atribuir vozes aos personagens.
            </p>
            <button
              onClick={onAnalyzeCurrentPage}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition shadow-lg shadow-amber-500/20 cursor-pointer"
            >
              Analisar esta página com IA
            </button>
          </div>
        </div>
      )}

      {analyzedPage?.status === 'analyzing' && (
        <div className="absolute inset-0 z-30 bg-zinc-950/65 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="rounded-2xl bg-zinc-900/95 border border-amber-500/30 px-7 py-6 flex flex-col items-center gap-3 shadow-2xl">
            <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
            <p className="text-sm font-semibold text-white">
              Mapeando quadrinhos e balões...
            </p>
            <p className="text-xs text-zinc-400">
              Identificando personagens, ordem de leitura e entonação
            </p>
          </div>
        </div>
      )}

      {analyzedPage?.status === 'error' && (
        <div className="absolute inset-0 z-30 bg-zinc-950/70 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-zinc-900 border border-red-500/40 p-6 text-center shadow-2xl">
            <h3 className="text-base font-bold text-red-400 mb-2">
              Não foi possível analisar esta página
            </h3>
            <p className="text-xs text-zinc-300 mb-4 leading-relaxed">
              {analyzedPage.error || 'Erro desconhecido.'}
            </p>
            <button
              onClick={onAnalyzeCurrentPage}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs transition cursor-pointer"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
