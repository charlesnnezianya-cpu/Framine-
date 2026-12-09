import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Film,
  Grid,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { StudioProject } from '../types/studio';
import { LoadedMediaMap, renderCompositeFrame } from '../engine/compositor';
import { formatTimecode } from '../utils/mediaProbe';

export type PreviewQuality = 'full' | 'balanced' | 'draft';
export type MonitorZoomMode = 'fit' | 'fill' | 0.5 | 0.75 | 1 | 1.5 | 2;

interface VideoPreviewProps {
  project: StudioProject;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  mediaMap: LoadedMediaMap;
  selectedClipId: string | null;
  compareEnabled: boolean;
  compareSplitX: number;
  previewScaleFactor?: number;
  previewQuality?: PreviewQuality;
  isMobile?: boolean;
  onChangePreviewQuality?: (quality: PreviewQuality) => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onStepFrame: (dir: -1 | 1) => void;
  onOpenCanvasModal: () => void;
  onChangeCompareSplit: (x: number) => void;
  onTriggerImportMedia?: () => void;
  onOpenAudioStudio?: () => void;
}

export const VideoPreview: React.FC<VideoPreviewProps> = ({
  project,
  currentTime,
  duration,
  isPlaying,
  mediaMap,
  selectedClipId,
  compareEnabled,
  compareSplitX,
  previewScaleFactor = 1,
  previewQuality = 'full',
  isMobile = false,
  onChangePreviewQuality,
  onTogglePlay,
  onSeek,
  onStepFrame,
  onOpenCanvasModal,
  onChangeCompareSplit,
  onTriggerImportMedia,
  onOpenAudioStudio,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const monitorRootRef = useRef<HTMLDivElement>(null);
  const stageMeasureRef = useRef<HTMLDivElement>(null);

  const [zoomMode, setZoomMode] = useState<MonitorZoomMode>('fit');
  const [safeGuidesEnabled, setSafeGuidesEnabled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoSeekTick, setVideoSeekTick] = useState(0);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 640,
    height: 360,
  });

  useEffect(() => {
    const el = stageMeasureRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const el = monitorRootRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted inside sandboxed frames
    }
  };

  // Redraw preview canvas immediately after any asynchronous video seek finishes (e.g. paused scrubbing or speed curve edits)
  useEffect(() => {
    const onSeeked = () => {
      setVideoSeekTick((t) => (t + 1) % 100000);
    };
    const attached: HTMLVideoElement[] = [];
    for (const vid of mediaMap.videos.values()) {
      vid.addEventListener('seeked', onSeeked);
      attached.push(vid);
    }
    return () => {
      for (const vid of attached) {
        vid.removeEventListener('seeked', onSeeked);
      }
    };
  }, [mediaMap, project.assets, project.clips.length]);

  // Render preview frame whenever time, project, quality, or media changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const qualityMultiplier =
      previewQuality === 'full' ? 1 : previewQuality === 'balanced' ? 0.72 : 0.45;
    const maxRenderDim = Math.round(1280 * previewScaleFactor * qualityMultiplier);
    const scale = Math.min(1, maxRenderDim / Math.max(project.canvas.width, project.canvas.height));
    const rw = Math.max(16, Math.round(project.canvas.width * scale));
    const rh = Math.max(16, Math.round(project.canvas.height * scale));

    if (canvas.width !== rw || canvas.height !== rh) {
      canvas.width = rw;
      canvas.height = rh;
    }

    const activeBgRemoval = project.clips.some(
      (c) =>
        currentTime >= c.startTime &&
        currentTime < c.startTime + c.duration &&
        c.bgRemoval.enabled &&
        c.bgRemoval.replacementMode === 'transparent'
    );

    renderCompositeFrame({
      project,
      currentTime,
      mediaMap,
      targetCtx: ctx,
      targetWidth: rw,
      targetHeight: rh,
      selectedClipId,
      compareSplitX: compareEnabled ? compareSplitX : null,
      transparentCanvas: activeBgRemoval,
    });
  }, [
    project,
    currentTime,
    mediaMap,
    selectedClipId,
    compareEnabled,
    compareSplitX,
    previewScaleFactor,
    previewQuality,
    videoSeekTick,
  ]);

  const canvasW = Math.max(16, project.canvas.width);
  const canvasH = Math.max(16, project.canvas.height);
  const availW = Math.max(80, stageSize.width - (isMobile ? 16 : 28));
  const availH = Math.max(80, stageSize.height - (isMobile ? 16 : 24));

  let frameWidthPx: number;
  let frameHeightPx: number;

  if (zoomMode === 'fit') {
    const scale = Math.min(availW / canvasW, availH / canvasH);
    frameWidthPx = Math.max(40, Math.round(canvasW * scale));
    frameHeightPx = Math.max(40, Math.round(canvasH * scale));
  } else if (zoomMode === 'fill') {
    const scale = Math.max(availW / canvasW, availH / canvasH);
    frameWidthPx = Math.max(40, Math.round(canvasW * scale));
    frameHeightPx = Math.max(40, Math.round(canvasH * scale));
  } else {
    frameWidthPx = Math.max(40, Math.round(canvasW * zoomMode));
    frameHeightPx = Math.max(40, Math.round(canvasH * zoomMode));
  }

  const isScrollableStage = zoomMode !== 'fit';

  return (
    <div
      ref={monitorRootRef}
      className="flex flex-col h-full bg-[#050609] select-none"
    >
      {/* Compact Monitor Controls Bar */}
      <div className="h-8 shrink-0 px-3 border-b border-[#161C27] bg-[#0A0D13] flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300 tabular-nums whitespace-nowrap">
            <span>
              {project.canvas.width}×{project.canvas.height}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-400">{project.canvas.fps || 30} fps</span>
          </div>

          {onChangePreviewQuality && !isMobile && (
            <div className="flex items-center gap-0.5 p-0.5 rounded bg-[#0E121A] border border-[#1B2230]">
              {(
                [
                  { id: 'full', label: 'Full' },
                  { id: 'balanced', label: '1/2' },
                  { id: 'draft', label: 'Draft' },
                ] as const
              ).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onChangePreviewQuality(q.id)}
                  title={`Preview quality: ${q.label}`}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors whitespace-nowrap ${
                    previewQuality === q.id
                      ? 'bg-[#1C2636] text-[#7DD3FC]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSafeGuidesEnabled((s) => !s)}
            title="Toggle title-safe and action-safe guides"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              safeGuidesEnabled
                ? 'bg-[#1D9BF0]/15 border-[#1D9BF0]/60 text-[#7DD3FC]'
                : 'bg-[#0F131B] border-[#1E2533] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Grid className="w-3 h-3" />
            <span className="hidden sm:inline">Guides</span>
          </button>

          <div className="flex items-center rounded bg-[#0F131B] border border-[#1E2533] overflow-hidden">
            <button
              type="button"
              onClick={() => setZoomMode('fit')}
              title="Fit canvas within preview monitor"
              className={`px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                zoomMode === 'fit'
                  ? 'bg-[#1D283A] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Fit
            </button>
            <button
              type="button"
              onClick={() => setZoomMode('fill')}
              title="Fill preview monitor while preserving aspect ratio"
              className={`px-2 py-0.5 text-[11px] font-medium border-l border-[#1E2533] transition-colors whitespace-nowrap ${
                zoomMode === 'fill'
                  ? 'bg-[#1D283A] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Fill
            </button>
            <select
              aria-label="Preview zoom level"
              value={String(zoomMode)}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'fit' || v === 'fill') setZoomMode(v);
                else setZoomMode(Number(v) as MonitorZoomMode);
              }}
              className="bg-[#0F131B] text-[11px] font-mono text-slate-300 px-1.5 py-0.5 border-l border-[#1E2533] focus:outline-none cursor-pointer tabular-nums"
            >
              <option value="fit">Fit</option>
              <option value="fill">Fill</option>
              <option value="0.5">50%</option>
              <option value="0.75">75%</option>
              <option value="1">100%</option>
              <option value="1.5">150%</option>
              <option value="2">200%</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            title={isFullscreen ? 'Exit fullscreen preview' : 'Fullscreen preview'}
            className="inline-flex items-center justify-center w-6 h-6 rounded bg-[#0F131B] border border-[#1E2533] text-slate-300 hover:text-white hover:border-[#2C374B] transition-colors shrink-0"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Expand className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Centered Aspect-True Monitor Stage */}
      <div
        ref={stageMeasureRef}
        className={`flex-1 min-h-0 flex relative ${
          isScrollableStage ? 'overflow-auto p-3' : 'overflow-hidden p-2 sm:p-3.5'
        }`}
      >
        <div
          style={{
            width: `${frameWidthPx}px`,
            height: `${frameHeightPx}px`,
            flexShrink: 0,
          }}
          className="relative m-auto checkerboard-bg rounded-sm overflow-hidden border border-[#1E2634] flex items-center justify-center bg-[#040507] shadow-[0_0_0_1px_rgba(12,18,28,0.6)]"
        >
          <canvas ref={canvasRef} className="w-full h-full block" />

          {/* Clean Empty Canvas Prompt (Zero Brand Watermark/Logo) */}
          {project.clips.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 sm:p-6 text-center bg-[#07090D]">
              <div className="pointer-events-none absolute inset-4 sm:inset-6">
                <div className="absolute top-0 left-0 w-3 h-3 border-t border-l border-[#253146]" />
                <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-[#253146]" />
                <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-[#253146]" />
                <div className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-[#253146]" />
              </div>

              <div className="relative z-10 max-w-sm space-y-3">
                <div className="w-10 h-10 mx-auto rounded-lg bg-[#0E131D] border border-[#1F293B] flex items-center justify-center text-[#38BDF8]">
                  <Film className="w-5 h-5" />
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-100">Empty Canvas</h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {project.canvas.width} × {project.canvas.height} · {project.canvas.aspectRatioId} ·{' '}
                    {project.canvas.fps || 30} fps
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {onTriggerImportMedia && (
                    <button
                      type="button"
                      onClick={onTriggerImportMedia}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors whitespace-nowrap min-h-[36px]"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Import Media
                    </button>
                  )}
                  {onOpenAudioStudio && (
                    <button
                      type="button"
                      onClick={onOpenAudioStudio}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#121822] hover:bg-[#192130] border border-[#242E40] text-slate-200 text-xs font-medium transition-colors whitespace-nowrap min-h-[36px]"
                    >
                      <Music className="w-3.5 h-3.5 text-[#38BDF8]" />
                      Add Audio
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenCanvasModal}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#121822] hover:bg-[#192130] border border-[#242E40] text-slate-300 text-xs font-medium transition-colors whitespace-nowrap min-h-[36px]"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                    Ratio
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Safe-Area Broadcast Overlay Guides */}
          {safeGuidesEnabled && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none z-10"
              aria-hidden="true"
            >
              <rect
                x="5"
                y="5"
                width="90"
                height="90"
                fill="none"
                stroke="#38BDF8"
                strokeOpacity="0.45"
                strokeWidth="0.3"
                strokeDasharray="1.5 1.5"
              />
              <rect
                x="10"
                y="10"
                width="80"
                height="80"
                fill="none"
                stroke="#E2E8F0"
                strokeOpacity="0.35"
                strokeWidth="0.3"
              />
              <line x1="48" y1="50" x2="52" y2="50" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="0.35" />
              <line x1="50" y1="48" x2="50" y2="52" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="0.35" />
            </svg>
          )}

          {/* Before / After Comparison Interactive Divider */}
          {compareEnabled && (
            <div
              onPointerDown={(e) => {
                const rect = e.currentTarget.parentElement!.getBoundingClientRect();
                const update = (clientX: number) => {
                  const ratio = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / rect.width));
                  onChangeCompareSplit(ratio);
                };
                update(e.clientX);
                const onMove = (ev: PointerEvent) => update(ev.clientX);
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
              }}
              style={{ left: `${compareSplitX * 100}%` }}
              className="absolute top-0 bottom-0 w-0.5 -ml-px bg-[#38BDF8] cursor-ew-resize z-20"
            >
              <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/85 border border-[#243044] text-[10px] text-slate-200 whitespace-nowrap">
                Before
              </span>
              <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#1D9BF0] text-[10px] font-semibold text-[#040810] whitespace-nowrap">
                After
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Compact Transport & Playback Bar */}
      <div className="h-10 shrink-0 px-3 sm:px-4 border-t border-[#161C27] bg-[#0A0D13] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-mono font-medium text-white tabular-nums">
            {formatTimecode(currentTime)}
          </span>
          <span className="text-xs font-mono text-slate-500 tabular-nums hidden sm:inline">
            / {formatTimecode(duration)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSeek(0)}
            title="Jump to start"
            className="min-w-[32px] min-h-[30px] flex items-center justify-center rounded-md text-slate-300 hover:text-white hover:bg-[#171E2A] transition-colors"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onStepFrame(-1)}
            title="Previous frame (Left Arrow)"
            className="min-w-[32px] min-h-[30px] flex items-center justify-center rounded-md text-slate-300 hover:text-white hover:bg-[#171E2A] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            title="Play / Pause (Space)"
            className="min-w-[38px] min-h-[30px] px-3 flex items-center justify-center rounded-md bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] transition-colors"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          </button>

          <button
            type="button"
            onClick={() => onStepFrame(1)}
            title="Next frame (Right Arrow)"
            className="min-w-[32px] min-h-[30px] flex items-center justify-center rounded-md text-slate-300 hover:text-white hover:bg-[#171E2A] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(duration)}
            title="Jump to end"
            className="min-w-[32px] min-h-[30px] flex items-center justify-center rounded-md text-slate-300 hover:text-white hover:bg-[#171E2A] transition-colors"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenCanvasModal}
          title="Canvas aspect ratio & dimensions"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#111620] hover:bg-[#18202E] border border-[#1E2634] text-[11px] font-mono text-slate-200 tabular-nums whitespace-nowrap shrink-0 transition-colors"
        >
          <Maximize2 className="w-3 h-3 text-[#38BDF8]" />
          <span>{project.canvas.aspectRatioId}</span>
          <span className="hidden md:inline text-slate-400">
            · {project.canvas.width}×{project.canvas.height}
          </span>
        </button>
      </div>
    </div>
  );
};
