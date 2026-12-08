import React, { useEffect, useRef, useState } from 'react';
import {
  Scissors,
  Sparkles,
  Sliders,
  Volume2,
  Gauge,
  Palette,
  UserCheck,
  Maximize2,
  Search,
  Plus,
  Copy,
  RotateCcw,
  Film,
  SlidersHorizontal,
  Zap,
  Crop,
  ScissorsLineDashed,
  Undo2,
  PauseCircle,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  Sun,
  Contrast,
  SunMedium,
  Rainbow,
  Droplets,
  Activity,
  Moon,
  Thermometer,
  CircleDot,
  Triangle,
} from 'lucide-react';
import {
  ColorAdjustments,
  MediaAsset,
  StudioProject,
  TimelineClip,
  Track,
  TrackType,
} from '../types/studio';
import { PreviewQuality, VideoPreview } from './VideoPreview';
import { Timeline } from './Timeline';
import { CutToolGifPreview, CutToolId } from './CutToolGifPreview';
import { EffectsLibrary } from './EffectsLibrary';
import { FiltersLibrary } from './FiltersLibrary';
import { AdjustGifPreview } from './AdjustGifPreview';
import { AdjustToolControls } from './AdjustToolControls';
import { AudioPanel } from './AudioPanel';
import { BackgroundPanel } from './BackgroundPanel';
import { ADJUST_TOOLS, AdjustToolId } from '../data/adjustCatalog';
import {
  ASPECT_RATIO_PRESETS,
  DEFAULT_TRANSFORM,
  SPEED_PRESETS,
  createDefaultAdjustments,
} from '../utils/presets';
import { LoadedMediaMap } from '../engine/compositor';

export type EditCategory =
  | 'cut'
  | 'effects'
  | 'adjust'
  | 'audio'
  | 'speed'
  | 'filters'
  | 'background'
  | 'aspect'
  | 'enhance';

interface DesktopWorkspaceProps {
  project: StudioProject;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  mediaMap: LoadedMediaMap;
  selectedClipIds: string[];
  zoomPxPerSec: number;
  snapEnabled: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hasClipboard: boolean;
  capabilities: { ffmpegAvailable: boolean; geminiConfigured: boolean };
  compareEnabled: boolean;
  compareSplitX: number;
  previewQuality: PreviewQuality;
  timelineHeight: number;
  onSeek: (time: number) => void;
  onSelectClips: (ids: string[]) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, recordHistory?: boolean) => void;
  onSplitAtPlayhead: () => void;
  onSplitClipAtTime?: (clipId: string, splitTime: number) => void;
  onTrimLeftToPlayhead: () => void;
  onTrimRightToPlayhead: () => void;
  onCutSelected: () => void;
  onCopySelected: () => void;
  onPasteAtPlayhead: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onRippleDeleteSelected?: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomChange: (px: number) => void;
  onToggleSnap: () => void;
  onAddTrack: (type: TrackType) => void;
  onRemoveTrack: (trackId: string) => void;
  onUpdateTrack?: (trackId: string, updater: (t: Track) => Track) => void;
  onUpdateTrackClips?: (trackId: string, updater: (c: TimelineClip) => TimelineClip, recordHistory?: boolean) => void;
  onToggleTrackLock: (trackId: string) => void;
  onToggleTrackHide: (trackId: string) => void;
  onToggleTrackMute: (trackId: string) => void;
  onImportFiles: (files: FileList | File[]) => void;
  onAddToTimeline: (asset: MediaAsset, asOverlay: boolean) => void;
  onToggleCompare: () => void;
  onChangeCompareSplit: (x: number) => void;
  onOpenEnhance: () => void;
  onOpenCanvasModal: () => void;
  onSuggestAiGrade: (clipId: string) => Promise<void>;
  onOpenAudioStudio: () => void;
  onChangePreviewQuality: (q: PreviewQuality) => void;
  onTogglePlay: () => void;
  onStepFrame: (dir: -1 | 1) => void;
  onResizeTimeline: (e: React.PointerEvent<HTMLDivElement>) => void;
  onUpdateCanvas: (nextCanvas: StudioProject['canvas']) => void;
}

export const DesktopWorkspace: React.FC<DesktopWorkspaceProps> = ({
  project,
  currentTime,
  duration,
  isPlaying,
  mediaMap,
  selectedClipIds,
  zoomPxPerSec,
  snapEnabled,
  canUndo,
  canRedo,
  hasClipboard,
  compareEnabled,
  compareSplitX,
  previewQuality,
  timelineHeight,
  onSeek,
  onSelectClips,
  onUpdateClip,
  onSplitAtPlayhead,
  onSplitClipAtTime,
  onTrimLeftToPlayhead,
  onTrimRightToPlayhead,
  onCutSelected,
  onCopySelected,
  onPasteAtPlayhead,
  onDuplicateSelected,
  onDeleteSelected,
  onRippleDeleteSelected,
  onUndo,
  onRedo,
  onZoomChange,
  onToggleSnap,
  onAddTrack,
  onRemoveTrack,
  onUpdateTrack,
  onUpdateTrackClips,
  onToggleTrackLock,
  onToggleTrackHide,
  onToggleTrackMute,
  onImportFiles,
  onAddToTimeline,
  onToggleCompare,
  onChangeCompareSplit,
  onOpenEnhance,
  onOpenCanvasModal,
  onSuggestAiGrade,
  onChangePreviewQuality,
  onTogglePlay,
  onStepFrame,
  onResizeTimeline,
  onUpdateCanvas,
}) => {
  // Cut selected automatically by default
  const [activeCategory, setActiveCategory] = useState<EditCategory>('cut');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEffectId, setSelectedEffectId] = useState<string | null>(null);
  const [activeCutTool, setActiveCutTool] = useState<CutToolId | null>(null);
  const [activeAdjustTool, setActiveAdjustTool] = useState<AdjustToolId | null>(null);
  const [activeBackgroundTool, setActiveBackgroundTool] = useState<string | null>(null);
  const [freezeHoldDuration, setFreezeHoldDuration] = useState<number>(2);
  const toolsScrollRef = useRef<HTMLDivElement>(null);
  const adjustControlsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeCategory === 'adjust' && activeAdjustTool && adjustControlsRef.current) {
      adjustControlsRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeAdjustTool, activeCategory]);

  const selectedClip = project.clips.find((c) => c.id === selectedClipIds[0]) ?? null;
  const selectedAsset = selectedClip ? project.assets.find((a) => a.id === selectedClip.assetId) ?? null : null;
  const isImageMedia = selectedAsset?.type === 'image';
  const isVideoMedia = selectedAsset?.type === 'video';

  const row1Categories: Array<{ id: EditCategory; label: string; icon: React.ReactNode }> = [
    { id: 'cut', label: 'Cut', icon: <Scissors className="w-4 h-4 text-[#38BDF8]" /> },
    { id: 'effects', label: 'Effects', icon: <Sparkles className="w-4 h-4 text-[#38BDF8]" /> },
    { id: 'adjust', label: 'Adjust', icon: <Sliders className="w-4 h-4 text-[#38BDF8]" /> },
    { id: 'audio', label: 'Audio', icon: <Volume2 className="w-4 h-4 text-[#38BDF8]" /> },
    { id: 'speed', label: 'Speed', icon: <Gauge className="w-4 h-4 text-[#38BDF8]" /> },
  ];

  const row2Categories: Array<{ id: EditCategory; label: string; icon: React.ReactNode }> = [
    { id: 'filters', label: 'Filters', icon: <Palette className="w-4 h-4 text-[#38BDF8]" /> },
    { id: 'background', label: 'Background', icon: <UserCheck className="w-4 h-4 text-[#38BDF8]" /> },
    { id: 'enhance', label: 'Enhance', icon: <Zap className="w-4 h-4 text-[#38BDF8]" /> },
  ];

  const categories: Array<{ id: EditCategory; label: string; icon: React.ReactNode }> = [
    ...row1Categories,
    ...row2Categories,
    { id: 'aspect', label: 'Aspect Ratio', icon: <Maximize2 className="w-4 h-4 text-[#38BDF8]" /> },
  ];

  const isWideLibrary = activeCategory === 'effects' || activeCategory === 'filters';

  const patchAdjustments = (patch: Partial<ColorAdjustments>, recordHistory = true) => {
    if (!selectedClip) return;
    onUpdateClip(
      selectedClip.id,
      (c) => ({
        ...c,
        adjustments: { ...c.adjustments, ...patch },
      }),
      recordHistory
    );
  };

  const resetAllAdjustments = () => {
    if (!selectedClip) return;
    onUpdateClip(
      selectedClip.id,
      (c) => ({
        ...c,
        adjustments: createDefaultAdjustments(),
      }),
      true
    );
  };

  const isAdjustModified = (toolId: AdjustToolId): boolean => {
    const a = selectedClip?.adjustments;
    if (!a) return false;
    switch (toolId) {
      case 'brightness': return a.brightness !== 0;
      case 'contrast': return a.contrast !== 0;
      case 'exposure': return a.exposure !== 0;
      case 'hue': return (a.hue ?? 0) !== 0;
      case 'saturation': return a.saturation !== 0;
      case 'hsl-adjustment':
        return !!a.hslAdjustment && Object.values(a.hslAdjustment).some((b) => b.h !== 0 || b.s !== 0 || b.l !== 0);
      case 'color-curves':
        return (
          (!!a.colorCurves && a.colorCurves.some((p) => Math.abs(p.x - p.y) > 0.008)) ||
          (!!a.rgbCurves && (
            a.rgbCurves.r.some((p) => Math.abs(p.x - p.y) > 0.008) ||
            a.rgbCurves.g.some((p) => Math.abs(p.x - p.y) > 0.008) ||
            a.rgbCurves.b.some((p) => Math.abs(p.x - p.y) > 0.008)
          ))
        );
      case 'highlights': return a.highlights !== 0;
      case 'shadows': return a.shadows !== 0;
      case 'temperature': return a.temperature !== 0;
      case 'tint': return a.tint !== 0;
      case 'vignette': return a.vignette !== 0;
      case 'sharpness': return a.sharpening !== 0;
    }
  };

  const getAdjustIcon = (toolId: AdjustToolId): React.ReactNode => {
    switch (toolId) {
      case 'brightness': return <Sun className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'contrast': return <Contrast className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'exposure': return <SunMedium className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'hue': return <Rainbow className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'saturation': return <Droplets className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'hsl-adjustment': return <Palette className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'color-curves': return <Activity className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'highlights': return <Sparkles className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'shadows': return <Moon className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'temperature': return <Thermometer className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'tint': return <Sliders className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'vignette': return <CircleDot className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
      case 'sharpness': return <Triangle className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />;
    }
  };

  const hasAnyAdjustModified = ADJUST_TOOLS.some((t) => isAdjustModified(t.id));

  // Animated visual thumbnail for Sub-Tools
  const renderToolThumbnail = (type: string, subKey?: string) => {
    switch (type) {
      case 'split':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] relative overflow-hidden flex items-center px-2">
            <div className="absolute inset-y-2 left-2 right-10 bg-[#1D9BF0]/30 border border-[#38BDF8] rounded-sm flex items-center justify-between px-2 text-[9px] text-[#BAE6FD]">
              <span>Clip A</span>
              <span>Clip B</span>
            </div>
            <div className="absolute top-0 bottom-0 left-[62%] w-0.5 bg-rose-500 shadow-[0_0_8px_#f43f5e] animate-pulse" />
            <Scissors className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-rose-400 animate-bounce" />
          </div>
        );
      case 'duplicate':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] relative flex items-center justify-center p-2">
            <div className="w-20 h-8 rounded bg-[#111927] border border-[#26354D] absolute left-3 top-2 opacity-60 animate-pulse" />
            <div className="w-20 h-8 rounded bg-[#1D2B42] border border-[#38BDF8] absolute left-6 top-5 shadow-md flex items-center justify-center text-[10px] font-mono text-[#BAE6FD]">
              Copy x2
            </div>
          </div>
        );
      case 'stabilize':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center relative overflow-hidden">
            <div className="absolute inset-0 opacity-25 bg-[radial-gradient(#38BDF8_1px,transparent_1px)] [background-size:12px_12px] animate-pulse" />
            <div className="px-2.5 py-1 rounded bg-[#101826] border border-[#38BDF8]/50 text-[10px] text-[#BAE6FD] font-mono">
              Smooth Motion Lock
            </div>
          </div>
        );
      case 'denoise':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-around px-3 text-[10px] font-mono text-slate-300">
            <span className="text-rose-400 line-through animate-pulse">Grainy</span>
            <span className="text-[#38BDF8] font-bold animate-pulse">Neural Clean</span>
          </div>
        );
      case 'bloom':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center bg-gradient-to-r from-[#05070B] via-[#0E2038] to-[#05070B]">
            <Sparkles className="w-6 h-6 text-[#38BDF8] animate-pulse" />
          </div>
        );
      case 'sharpen':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center text-[11px] font-mono text-cyan-300 tracking-wider animate-pulse">
            [ ULTRA-CRISP EDGES ]
          </div>
        );
      case 'brightness':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center px-4 gap-2">
            <div className="w-4 h-4 rounded-full bg-amber-400 shadow-[0_0_10px_#fbbf24] animate-ping" />
            <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden animate-pulse">
              <div className="w-3/4 h-full bg-amber-400" />
            </div>
          </div>
        );
      case 'contrast':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center">
            <div className="w-12 h-8 bg-gradient-to-r from-black via-gray-500 to-white rounded border border-slate-700 animate-pulse" />
          </div>
        );
      case 'exposure':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center text-xs font-mono text-amber-300 animate-pulse">
            EV +1.25 Stops
          </div>
        );
      case 'saturation':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center bg-gradient-to-r from-blue-900 via-purple-900 to-rose-900 animate-pulse" />
        );
      case 'temperature':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center bg-gradient-to-r from-blue-600 via-slate-800 to-amber-600 animate-pulse" />
        );
      case 'blur':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center backdrop-blur-sm animate-pulse">
            <span className="text-[11px] font-mono text-slate-300 blur-[0.5px]">Gaussian Blur</span>
          </div>
        );
      case 'audio':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center gap-1 px-3">
            {[35, 60, 90, 45, 100, 75, 40, 85, 55, 30, 70, 95].map((h, i) => (
              <div
                key={i}
                style={{ height: `${h}%`, animationDelay: `${i * 0.1}s` }}
                className="w-1 bg-[#38BDF8] rounded-full animate-pulse"
              />
            ))}
          </div>
        );
      case 'speed':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center font-mono text-xs text-[#38BDF8] animate-pulse">
            ⚡ {subKey ?? '1.0'}x SPEED
          </div>
        );
      case 'filter':
        return (
          <div
            className={`w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center text-xs font-semibold text-white animate-pulse ${
              subKey === 'bw-noir'
                ? 'bg-gradient-to-tr from-black via-zinc-800 to-zinc-500 grayscale'
                : subKey === 'warm-golden'
                ? 'bg-gradient-to-tr from-amber-950 via-amber-700 to-yellow-500 text-black'
                : subKey === 'cool-nordic'
                ? 'bg-gradient-to-tr from-slate-950 via-sky-900 to-cyan-400 text-black'
                : subKey === 'cinema-teal'
                ? 'bg-gradient-to-tr from-slate-950 via-teal-800 to-orange-500'
                : subKey === 'matte-film'
                ? 'bg-gradient-to-tr from-neutral-900 via-stone-700 to-neutral-400'
                : 'bg-gradient-to-tr from-slate-900 to-cyan-950'
            }`}
          >
            {subKey === 'bw-noir' ? 'Noir Monochrome' : subKey === 'warm-golden' ? 'Golden Hour' : subKey === 'cool-nordic' ? 'Cool Nordic' : subKey === 'cinema-teal' ? 'Amber-Teal' : subKey === 'matte-film' ? 'Matte Film' : 'Original'}
          </div>
        );
      case 'background':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center text-xs font-medium text-emerald-400 animate-pulse">
            👤 Subject Matte Mask
          </div>
        );
      case 'aspect':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center">
            <div className="text-xs font-mono text-[#38BDF8] font-bold animate-pulse">{subKey ?? '16:9'} Canvas</div>
          </div>
        );
      case 'upscale':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center text-xs font-mono text-[#38BDF8] gap-2 animate-pulse">
            <span>HD</span>
            <span>→</span>
            <span className="font-bold text-white">4K UHD</span>
          </div>
        );
      case 'clarity':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center text-[11px] font-mono text-cyan-400 animate-pulse">
            Local Contrast Boost
          </div>
        );
      case 'detail':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center text-[11px] font-mono text-amber-300 animate-pulse">
            Restore Fine Textures
          </div>
        );
      case 'restore':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center text-[11px] font-mono text-emerald-300 animate-pulse">
            Degraded Footage Fix
          </div>
        );
      default:
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex items-center justify-center text-slate-500 text-xs">
            Preview
          </div>
        );
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#06070A] select-none overflow-hidden">
      {/* Upper Workspace: Left Editing Panel (widens slightly to 46% for Effects Library) | Right Preview Monitor */}
      <div className="flex-1 flex flex-row min-h-0">
        {/* Left Editing Panel */}
        <div
          className={`${
            isWideLibrary ? 'w-[46%]' : 'w-[40%]'
          } h-full flex flex-col border-r border-[#161C27] bg-[#0A0D13] min-w-0`}
        >
          {/* Top Search + Horizontal Category Navigation Bar */}
          <div className="px-3 py-2 border-b border-[#161C27] bg-[#080B12] space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    activeCategory === 'effects'
                      ? 'Search effects...'
                      : activeCategory === 'filters'
                      ? 'Search filters...'
                      : activeCategory === 'background'
                      ? 'Search background tools...'
                      : 'Search tools...'
                  }
                  className="w-full pl-8 pr-3 py-1.5 rounded-md bg-[#05070A] border border-[#1A2230] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.multiple = true;
                    input.accept = 'video/*,image/*,audio/*';
                    input.onchange = (e) => {
                      const files = (e.target as HTMLInputElement).files;
                      if (files && files.length > 0) onImportFiles(files);
                    };
                    input.click();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Import
                </button>
              </div>
            </div>

            {/* Two-Row Horizontal Category Navigation Bar */}
            <div className="space-y-1.5">
              {/* Row 1: Cut, Effects, Adjust, Audio, Speed */}
              <div className="flex items-center gap-2 overflow-x-auto px-0.5 scrollbar-none">
                {row1Categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    title={cat.label}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                      activeCategory === cat.id
                        ? 'bg-[#1D283A] text-[#7DD3FC] border border-[#38BDF8]/40 shadow-sm'
                        : 'bg-[#0E131D] text-slate-400 hover:text-white border border-[#18202E]'
                    }`}
                  >
                    {cat.icon}
                    <span>{cat.label}</span>
                  </button>
                ))}
              </div>

              {/* Row 2: Filters, Background, Enhance */}
              <div className="flex items-center gap-2 overflow-x-auto px-0.5 scrollbar-none">
                {row2Categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    title={cat.label}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                      activeCategory === cat.id
                        ? 'bg-[#1D283A] text-[#7DD3FC] border border-[#38BDF8]/40 shadow-sm'
                        : 'bg-[#0E131D] text-slate-400 hover:text-white border border-[#18202E]'
                    }`}
                  >
                    {cat.icon}
                    <span>{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Active Category Tools Area */}
          <div
            ref={toolsScrollRef}
            className="flex-1 overflow-y-auto px-5 pt-2.5 pb-4 space-y-2.5"
          >
            {/* Selected Category Heading */}
            <div className="flex items-center justify-between pb-1.5 border-b border-[#161C27]">
              <div className="text-xs font-bold text-[#7DD3FC] uppercase tracking-wider">
                {activeCategory === 'effects'
                  ? 'Effects Library'
                  : activeCategory === 'filters'
                  ? 'Filters Library'
                  : activeCategory === 'background'
                  ? 'Background Tools'
                  : `${categories.find((c) => c.id === activeCategory)?.label ?? 'Cut'} Tools`}
              </div>
              {activeCategory === 'adjust' && selectedClip && (
                <button
                  type="button"
                  disabled={!hasAnyAdjustModified}
                  onClick={resetAllAdjustments}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset All
                </button>
              )}
            </div>

            {!selectedClip && activeCategory !== 'aspect' && activeCategory !== 'effects' && activeCategory !== 'adjust' && activeCategory !== 'audio' && activeCategory !== 'cut' && activeCategory !== 'filters' && activeCategory !== 'background' && activeCategory !== 'enhance' ? (
              <div className="py-8 px-4 text-center space-y-2.5">
                <div className="w-10 h-10 mx-auto rounded-xl bg-[#111722] border border-[#1F293B] flex items-center justify-center text-slate-400">
                  <Film className="w-5 h-5 text-[#38BDF8]" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xs font-semibold text-slate-200">No Clip Selected</h3>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
                    Select a video, image, or audio clip on the timeline to configure {activeCategory}.
                  </p>
                </div>
              </div>
            ) : null}

            {/* CUT CATEGORY TOOLS (7 Tools in 3-Column Grid with Professional Animated GIF Previews) */}
            {activeCategory === 'cut' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'trim' as CutToolId,
                        name: 'Trim',
                        description: 'Adjust the beginning and ending points of a selected video or image clip.',
                        gifSrc: '/assets/gifs/cut/trim.gif',
                        icon: <SlidersHorizontal className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />,
                      },
                      {
                        id: 'crop' as CutToolId,
                        name: 'Crop',
                        description: 'Remove unwanted areas from a selected video or image.',
                        gifSrc: '/assets/gifs/cut/crop.gif',
                        icon: <Crop className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />,
                      },
                      {
                        id: 'ripple-delete' as CutToolId,
                        name: 'Ripple Delete',
                        description: 'Remove a selected clip or timeline section and close the resulting gap.',
                        gifSrc: '/assets/gifs/cut/ripple-delete.gif',
                        icon: <ScissorsLineDashed className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />,
                      },
                      {
                        id: 'duplicate' as CutToolId,
                        name: 'Duplicate',
                        description: 'Create a copy of the selected clip.',
                        gifSrc: '/assets/gifs/cut/duplicate.gif',
                        icon: <Copy className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />,
                      },
                      {
                        id: 'reverse' as CutToolId,
                        name: 'Reverse',
                        description: 'Reverse the playback direction of a selected video clip.',
                        gifSrc: '/assets/gifs/cut/reverse.gif',
                        icon: <Undo2 className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />,
                      },
                      {
                        id: 'freeze-frame' as CutToolId,
                        name: 'Freeze Frame',
                        description: 'Create a still-frame segment from a selected moment in a video.',
                        gifSrc: '/assets/gifs/cut/freeze-frame.gif',
                        icon: <PauseCircle className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />,
                      },
                      {
                        id: 'rotate-flip' as CutToolId,
                        name: 'Rotate & Flip',
                        description: 'Rotate or mirror a selected video or image.',
                        gifSrc: '/assets/gifs/cut/rotate-flip.gif',
                        icon: <RotateCw className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />,
                      },
                    ] as const
                  )
                    .filter((t) =>
                      !searchQuery.trim()
                        ? true
                        : t.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
                    )
                    .map((tool) => {
                      const isSelected = activeCutTool === tool.id;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          title={tool.description}
                          onClick={() =>
                            setActiveCutTool((prev) => (prev === tool.id ? null : tool.id))
                          }
                          className={`group flex flex-col p-2 rounded-lg border text-left transition-all ${
                            isSelected
                              ? 'bg-[#0F1B2D] border-[#38BDF8] ring-1 ring-[#38BDF8]/50 shadow-sm'
                              : 'bg-[#0D121B] hover:bg-[#131B2A] border-[#1A2230] hover:border-[#38BDF8]/50'
                          }`}
                        >
                          <CutToolGifPreview
                            toolId={tool.id}
                            gifSrc={tool.gifSrc}
                            label={tool.name}
                            isPanelVisible={activeCategory === 'cut'}
                          />
                          <div className="flex items-center gap-1.5 mt-1.5 px-0.5 min-w-0">
                            {tool.icon}
                            <span className="text-[11px] font-semibold text-white truncate">
                              {tool.name}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                </div>

                {/* Contextual Controls for Selected Cut Tool */}
                {activeCutTool && (
                  <div className="rounded-lg bg-[#0D121B] border border-[#1E283A] px-3.5 py-2.5 space-y-2">
                    <div className="flex items-center justify-between border-b border-[#172030] pb-1.5">
                      <span className="text-xs font-semibold text-white">
                        {activeCutTool === 'trim' && 'Trim Clip'}
                        {activeCutTool === 'crop' && 'Crop Frame'}
                        {activeCutTool === 'ripple-delete' && 'Ripple Delete'}
                        {activeCutTool === 'duplicate' && 'Duplicate Clip'}
                        {activeCutTool === 'reverse' && 'Reverse Playback'}
                        {activeCutTool === 'freeze-frame' && 'Freeze Frame'}
                        {activeCutTool === 'rotate-flip' && 'Rotate & Flip'}
                      </span>
                      {selectedClip ? (
                        <span className="text-[10px] font-mono text-[#7DD3FC] truncate max-w-[160px]">
                          {selectedClip.name}
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500">No clip selected</span>
                      )}
                    </div>

                    {activeCutTool === 'trim' && (
                      selectedClip ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={onTrimLeftToPlayhead}
                              className="py-1.5 px-2.5 rounded bg-[#131C2B] hover:bg-[#1A263A] border border-[#243248] text-[11px] font-medium text-slate-200 transition-colors"
                            >
                              Trim Start to Playhead
                            </button>
                            <button
                              type="button"
                              onClick={onTrimRightToPlayhead}
                              className="py-1.5 px-2.5 rounded bg-[#131C2B] hover:bg-[#1A263A] border border-[#243248] text-[11px] font-medium text-slate-200 transition-colors"
                            >
                              Trim End to Playhead
                            </button>
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-400">Clip Duration</span>
                              <span className="font-mono text-[#38BDF8] tabular-nums">
                                {selectedClip.duration.toFixed(2)}s
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.25}
                              max={
                                selectedAsset && selectedAsset.type !== 'image'
                                  ? Math.max(0.5, (selectedAsset.duration - selectedClip.sourceIn) / Math.max(0.25, selectedClip.speed))
                                  : 60
                              }
                              step={0.05}
                              value={selectedClip.duration}
                              onChange={(e) => {
                                const nextDur = Number(e.target.value);
                                onUpdateClip(selectedClip.id, (c) => ({
                                  ...c,
                                  duration: Number(nextDur.toFixed(3)),
                                  sourceOut: Number((c.sourceIn + nextDur * c.speed).toFixed(3)),
                                }));
                              }}
                              className="w-full studio-slider"
                            />
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400">
                          Select a video or image clip on the timeline to trim its In/Out boundaries.
                        </p>
                      )
                    )}

                    {activeCutTool === 'crop' && (
                      selectedClip && selectedAsset?.type !== 'audio' ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                            {(
                              [
                                { key: 'cropTop', label: 'Top' },
                                { key: 'cropBottom', label: 'Bottom' },
                                { key: 'cropLeft', label: 'Left' },
                                { key: 'cropRight', label: 'Right' },
                              ] as const
                            ).map((edge) => (
                              <div key={edge.key} className="space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-slate-300">{edge.label}</span>
                                  <span className="font-mono text-[#38BDF8] tabular-nums">
                                    {Math.round(selectedClip.transform[edge.key] * 100)}%
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={45}
                                  value={Math.round(selectedClip.transform[edge.key] * 100)}
                                  onChange={(e) =>
                                    onUpdateClip(selectedClip.id, (c) => ({
                                      ...c,
                                      transform: {
                                        ...c.transform,
                                        [edge.key]: Number(e.target.value) / 100,
                                      },
                                    }))
                                  }
                                  className="w-full studio-slider"
                                />
                              </div>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateClip(selectedClip.id, (c) => ({
                                ...c,
                                transform: {
                                  ...c.transform,
                                  cropTop: 0,
                                  cropBottom: 0,
                                  cropLeft: 0,
                                  cropRight: 0,
                                },
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-white"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reset Crop
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400">
                          Select a video or image clip on the timeline to adjust crop edges.
                        </p>
                      )
                    )}

                    {activeCutTool === 'ripple-delete' && (
                      selectedClip ? (
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            Removes the selected clip and shifts following clips left to close the gap.
                          </p>
                          <button
                            type="button"
                            onClick={() => (onRippleDeleteSelected ? onRippleDeleteSelected() : onDeleteSelected())}
                            className="shrink-0 py-1.5 px-3 rounded bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-semibold transition-colors"
                          >
                            Ripple Delete
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400">
                          Select a clip on the timeline to remove it and close the resulting gap.
                        </p>
                      )
                    )}

                    {activeCutTool === 'duplicate' && (
                      selectedClip ? (
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            Creates an identical copy immediately following the selected clip.
                          </p>
                          <button
                            type="button"
                            onClick={onDuplicateSelected}
                            className="shrink-0 py-1.5 px-3 rounded bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-[11px] font-semibold transition-colors"
                          >
                            Duplicate Clip
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400">
                          Select a clip on the timeline to create a duplicate copy.
                        </p>
                      )
                    )}

                    {activeCutTool === 'reverse' && (
                      selectedClip && isVideoMedia ? (
                        <div className="flex items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="text-[11px] font-medium text-slate-200">
                              Direction: {selectedClip.reversed ? 'Reversed (-1.0×)' : 'Forward (+1.0×)'}
                            </div>
                            <p className="text-[10px] text-slate-400">
                              Plays video frames in reverse order during preview and export.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateClip(selectedClip.id, (c) => ({
                                ...c,
                                reversed: !c.reversed,
                              }))
                            }
                            className={`shrink-0 py-1.5 px-3 rounded border text-[11px] font-semibold transition-colors ${
                              selectedClip.reversed
                                ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-[#7DD3FC]'
                                : 'bg-[#131C2B] hover:bg-[#1A263A] border-[#243248] text-slate-200'
                            }`}
                          >
                            {selectedClip.reversed ? 'Disable Reverse' : 'Reverse Clip'}
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400">
                          Select a video clip on the timeline to reverse its playback direction.
                        </p>
                      )
                    )}

                    {activeCutTool === 'freeze-frame' && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-300">Prepared Hold Duration</span>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3].map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() => setFreezeHoldDuration(sec)}
                                className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                                  freezeHoldDuration === sec
                                    ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-[#7DD3FC]'
                                    : 'bg-[#111620] border-[#1F293B] text-slate-400 hover:text-white'
                                }`}
                              >
                                {sec}s
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <p className="text-[10px] text-slate-400 leading-relaxed">
                            Still-frame hold extraction ({freezeHoldDuration}s) is prepared in this interface and not yet active in the timeline engine.
                          </p>
                          <button
                            type="button"
                            disabled
                            className="shrink-0 py-1.5 px-2.5 rounded bg-[#131924] border border-[#1E2736] text-[11px] font-medium text-slate-500 cursor-not-allowed"
                          >
                            Engine Pending
                          </button>
                        </div>
                      </div>
                    )}

                    {activeCutTool === 'rotate-flip' && (
                      selectedClip && selectedAsset?.type !== 'audio' ? (
                        <div className="space-y-2">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-300">Rotation</span>
                              <span className="font-mono text-[#38BDF8] tabular-nums">
                                {selectedClip.transform.rotation}°
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-180}
                              max={180}
                              value={selectedClip.transform.rotation}
                              onChange={(e) =>
                                onUpdateClip(selectedClip.id, (c) => ({
                                  ...c,
                                  transform: {
                                    ...c.transform,
                                    rotation: Number(e.target.value),
                                  },
                                }))
                              }
                              className="w-full studio-slider"
                            />
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateClip(selectedClip.id, (c) => ({
                                  ...c,
                                  transform: {
                                    ...c.transform,
                                    rotation: ((c.transform.rotation - 90 + 540) % 360) - 180,
                                  },
                                }))
                              }
                              className="py-1.5 rounded bg-[#131C2B] hover:bg-[#1A263A] border border-[#243248] text-[11px] text-slate-200"
                            >
                              -90°
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateClip(selectedClip.id, (c) => ({
                                  ...c,
                                  transform: {
                                    ...c.transform,
                                    rotation: ((c.transform.rotation + 90 + 540) % 360) - 180,
                                  },
                                }))
                              }
                              className="py-1.5 rounded bg-[#131C2B] hover:bg-[#1A263A] border border-[#243248] text-[11px] text-slate-200"
                            >
                              +90°
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateClip(selectedClip.id, (c) => ({
                                  ...c,
                                  transform: { ...c.transform, flipH: !c.transform.flipH },
                                }))
                              }
                              className={`inline-flex items-center justify-center gap-1 py-1.5 rounded border text-[11px] transition-colors ${
                                selectedClip.transform.flipH
                                  ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-[#7DD3FC]'
                                  : 'bg-[#131C2B] hover:bg-[#1A263A] border-[#243248] text-slate-200'
                              }`}
                            >
                              <FlipHorizontal className="w-3 h-3" />
                              Flip H
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateClip(selectedClip.id, (c) => ({
                                  ...c,
                                  transform: { ...c.transform, flipV: !c.transform.flipV },
                                }))
                              }
                              className={`inline-flex items-center justify-center gap-1 py-1.5 rounded border text-[11px] transition-colors ${
                                selectedClip.transform.flipV
                                  ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-[#7DD3FC]'
                                  : 'bg-[#131C2B] hover:bg-[#1A263A] border-[#243248] text-slate-200'
                              }`}
                            >
                              <FlipVertical className="w-3 h-3" />
                              Flip V
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateClip(selectedClip.id, (c) => ({
                                ...c,
                                transform: {
                                  ...c.transform,
                                  rotation: DEFAULT_TRANSFORM.rotation,
                                  flipH: DEFAULT_TRANSFORM.flipH,
                                  flipV: DEFAULT_TRANSFORM.flipV,
                                },
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-white"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reset Orientation
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400">
                          Select a video or image clip on the timeline to rotate or mirror it.
                        </p>
                      )
                    )}
                  </div>
                )}
              </div>
            )}

            {/* EFFECTS LIBRARY (Main text navigation + Dedicated 4-Column Category Views) */}
            {activeCategory === 'effects' && (
              <EffectsLibrary
                searchQuery={searchQuery}
                selectedEffectId={selectedEffectId}
                onSelectEffect={setSelectedEffectId}
                isPanelVisible={activeCategory === 'effects'}
                scrollContainerRef={toolsScrollRef}
              />
            )}

            {/* ADJUST CATEGORY TOOLS (13 Tools in 3-Column Cut-Style Grid with Animated GIF Previews) */}
            {activeCategory === 'adjust' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2.5">
                  {ADJUST_TOOLS.filter((t) =>
                    !searchQuery.trim()
                      ? true
                      : t.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
                  ).map((tool) => {
                    const isSelected = activeAdjustTool === tool.id;
                    const modified = isAdjustModified(tool.id);
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        title={tool.description}
                        onClick={() =>
                          setActiveAdjustTool((prev) => (prev === tool.id ? null : tool.id))
                        }
                        className={`group flex flex-col p-2 rounded-lg border text-left transition-all ${
                          isSelected
                            ? 'bg-[#0F1B2D] border-[#38BDF8] ring-1 ring-[#38BDF8]/50 shadow-sm'
                            : 'bg-[#0D121B] hover:bg-[#131B2A] border-[#1A2230] hover:border-[#38BDF8]/50'
                        }`}
                      >
                        <AdjustGifPreview
                          toolId={tool.id}
                          gifSrc={tool.gifSrc}
                          label={tool.name}
                          isPanelVisible={activeCategory === 'adjust'}
                        />
                        <div className="flex items-center gap-1.5 mt-1.5 px-0.5 min-w-0">
                          {getAdjustIcon(tool.id)}
                          <span className="text-[11px] font-semibold text-white truncate flex-1">
                            {tool.name}
                          </span>
                          {modified && (
                            <span
                              aria-label="Modified"
                              className="w-1.5 h-1.5 rounded-full bg-[#38BDF8] shrink-0"
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Contextual Controls for Selected Adjustment Tool */}
                {activeAdjustTool && (
                  <div ref={adjustControlsRef}>
                    <AdjustToolControls
                      toolId={activeAdjustTool}
                      selectedClip={selectedClip}
                      isAudioOnly={selectedAsset?.type === 'audio'}
                      onPatchAdjustments={patchAdjustments}
                    />
                  </div>
                )}
              </div>
            )}

            {/* AUDIO PANEL (Compact Vertical 4-Tool Workspace + Dedicated Sub-Interfaces) */}
            {activeCategory === 'audio' && (
              <AudioPanel
                searchQuery={searchQuery}
                assets={project.assets}
                mediaMap={mediaMap}
                scrollContainerRef={toolsScrollRef}
                onImportFiles={onImportFiles}
                onAddToTimeline={onAddToTimeline}
              />
            )}

            {/* SPEED CATEGORY TOOLS (3-Column Grid) */}
            {activeCategory === 'speed' && selectedClip && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2.5">
                  {SPEED_PRESETS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() =>
                        onUpdateClip(selectedClip.id, (c) => ({ ...c, speed: spd }))
                      }
                      className={`group flex flex-col px-2.5 py-2 rounded-lg border text-left transition-all ${
                        Math.abs(selectedClip.speed - spd) < 0.02
                          ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-white ring-1 ring-[#38BDF8]'
                          : 'bg-[#0D121B] border-[#1A2230] text-slate-300 hover:border-[#324058]'
                      }`}
                    >
                      {renderToolThumbnail('speed', String(spd))}
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <Gauge className="w-3.5 h-3.5 text-[#38BDF8]" />
                        <span className="text-[11px] font-semibold text-white truncate">{spd}× Speed</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* FILTERS LIBRARY (Main text navigation + Dedicated Responsive Category Views) */}
            {activeCategory === 'filters' && (
              <FiltersLibrary
                searchQuery={searchQuery}
                selectedClip={selectedClip}
                isAudioOnly={selectedAsset?.type === 'audio'}
                onPatchAdjustments={patchAdjustments}
                isPanelVisible={activeCategory === 'filters'}
                scrollContainerRef={toolsScrollRef}
              />
            )}

            {/* BACKGROUND CATEGORY TOOLS (4-Column Grid with 51 Professional Background Tools) */}
            {activeCategory === 'background' && (
              <BackgroundPanel
                searchQuery={searchQuery}
                selectedClip={selectedClip}
                isAudioOnly={selectedAsset?.type === 'audio'}
                activeBackgroundTool={activeBackgroundTool}
                onSelectBackgroundTool={setActiveBackgroundTool}
                onUpdateBgRemoval={(updater) => {
                  if (!selectedClip) return;
                  onUpdateClip(selectedClip.id, (c) => ({
                    ...c,
                    bgRemoval: updater(c.bgRemoval),
                  }));
                }}
                onImportFiles={onImportFiles}
                isPanelVisible={activeCategory === 'background'}
              />
            )}

            {/* ASPECT RATIO CATEGORY TOOLS (3-Column Grid) */}
            {activeCategory === 'aspect' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={onOpenCanvasModal}
                    className="text-xs text-[#38BDF8] hover:underline"
                  >
                    Custom Dialog
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {ASPECT_RATIO_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        onUpdateCanvas({
                          ...project.canvas,
                          aspectRatioId: p.id,
                          width: p.width,
                          height: p.height,
                        })
                      }
                      className={`px-2.5 py-2 rounded-lg border text-left transition-colors flex flex-col justify-between ${
                        project.canvas.aspectRatioId === p.id
                          ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-white ring-1 ring-[#38BDF8]'
                          : 'bg-[#0D121B] border-[#1A2230] text-slate-300 hover:border-[#324058]'
                      }`}
                    >
                      {renderToolThumbnail('aspect', `${p.width}x${p.height}`)}
                      <div className="mt-1.5 space-y-0.5">
                        <div className="text-[11px] font-semibold text-white truncate">{p.label}</div>
                        <div className="text-[10px] font-mono text-[#38BDF8]">{p.width} × {p.height}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ENHANCE CATEGORY TOOLS (3-Column Grid) */}
            {activeCategory === 'enhance' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400">
                    {isImageMedia ? 'Image Mode' : isVideoMedia ? 'Video Mode' : 'General Mode'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'upscale',
                      name: 'AI Upscale',
                      icon: <Zap className="w-3.5 h-3.5 text-[#38BDF8]" />,
                      thumbType: 'upscale',
                      desc: 'Increase resolution',
                      action: onOpenEnhance,
                    },
                    {
                      id: 'sharpen',
                      name: 'Sharpen Edges',
                      icon: <Sparkles className="w-3.5 h-3.5 text-cyan-400" />,
                      thumbType: 'sharpen',
                      desc: 'Edge clarity boost',
                      action: onOpenEnhance,
                    },
                    {
                      id: 'denoise',
                      name: 'Neural Denoise',
                      icon: <UserCheck className="w-3.5 h-3.5 text-emerald-400" />,
                      thumbType: 'denoise',
                      desc: 'Remove sensor grain',
                      action: onOpenEnhance,
                    },
                    {
                      id: 'clarity',
                      name: 'Clarity & Contrast',
                      icon: <Sliders className="w-3.5 h-3.5 text-amber-400" />,
                      thumbType: 'clarity',
                      desc: 'Local micro-contrast',
                      action: onOpenEnhance,
                    },
                    {
                      id: 'detail',
                      name: 'Detail Recovery',
                      icon: <Palette className="w-3.5 h-3.5 text-purple-400" />,
                      thumbType: 'detail',
                      desc: 'Restore fine textures',
                      action: onOpenEnhance,
                    },
                    {
                      id: 'restore',
                      name: 'Video Restoration',
                      icon: <Film className="w-3.5 h-3.5 text-rose-400" />,
                      thumbType: 'restore',
                      desc: 'Fix degraded footage',
                      action: onOpenEnhance,
                    },
                  ].map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={tool.action}
                      className="group flex flex-col px-2.5 py-2 rounded-lg bg-[#0D121B] hover:bg-[#131B2A] border border-[#1A2230] hover:border-[#38BDF8]/60 text-left transition-all"
                    >
                      {renderToolThumbnail(tool.thumbType)}
                      <div className="flex items-center gap-1.5 mt-1.5">
                        {tool.icon}
                        <span className="text-[11px] font-semibold text-white truncate">{tool.name}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5 truncate">{tool.desc}</p>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onOpenEnhance}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#121926] hover:bg-[#192336] border border-[#243248] text-xs font-semibold text-[#7DD3FC] transition-colors shadow-lg"
                >
                  <Zap className="w-4 h-4 text-[#38BDF8]" />
                  <span>Open Complete AI Enhance Studio</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Preview Monitor (adjusts cleanly to 54% when Effects Library is open, 60% otherwise) */}
        <div
          className={`${
            isWideLibrary ? 'w-[54%]' : 'w-[60%]'
          } h-full flex flex-col min-w-0 bg-[#040507]`}
        >
          <VideoPreview
            project={project}
            currentTime={currentTime}
            duration={duration}
            isPlaying={isPlaying}
            mediaMap={mediaMap}
            selectedClipId={selectedClipIds[0] ?? null}
            compareEnabled={compareEnabled}
            compareSplitX={compareSplitX}
            previewQuality={previewQuality}
            onChangePreviewQuality={onChangePreviewQuality}
            onTogglePlay={onTogglePlay}
            onSeek={onSeek}
            onStepFrame={onStepFrame}
            onOpenCanvasModal={onOpenCanvasModal}
            onChangeCompareSplit={onChangeCompareSplit}
          />
        </div>
      </div>

      {/* Vertical Drag-Resize Splitter for Timeline */}
      <div
        onPointerDown={onResizeTimeline}
        title="Drag to resize timeline height"
        className="h-1 shrink-0 bg-[#111620] hover:bg-[#1D9BF0]/70 cursor-row-resize transition-colors w-full"
      />

      {/* Lower Workspace: Timeline stretching across entire available workspace width */}
      <div style={{ height: `${timelineHeight}px` }} className="w-full shrink-0">
        <Timeline
          tracks={project.tracks}
          clips={project.clips}
          assets={project.assets}
          currentTime={currentTime}
          selectedClipIds={selectedClipIds}
          zoomPxPerSec={zoomPxPerSec}
          snapEnabled={snapEnabled}
          canUndo={canUndo}
          canRedo={canRedo}
          hasClipboard={hasClipboard}
          onSeek={onSeek}
          onSelectClips={onSelectClips}
          onUpdateClip={onUpdateClip}
          onSplitAtPlayhead={onSplitAtPlayhead}
          onSplitClipAtTime={onSplitClipAtTime}
          onTrimLeftToPlayhead={onTrimLeftToPlayhead}
          onTrimRightToPlayhead={onTrimRightToPlayhead}
          onCutSelected={onCutSelected}
          onCopySelected={onCopySelected}
          onPasteAtPlayhead={onPasteAtPlayhead}
          onDuplicateSelected={onDuplicateSelected}
          onDeleteSelected={onDeleteSelected}
          onUndo={onUndo}
          onRedo={onRedo}
          onZoomChange={onZoomChange}
          onToggleSnap={onToggleSnap}
          onAddTrack={onAddTrack}
          onRemoveTrack={onRemoveTrack}
          onUpdateTrack={onUpdateTrack}
          onUpdateTrackClips={onUpdateTrackClips}
          onImportFiles={onImportFiles}
          onToggleTrackLock={onToggleTrackLock}
          onToggleTrackHide={onToggleTrackHide}
          onToggleTrackMute={onToggleTrackMute}
        />
      </div>
    </div>
  );
};
