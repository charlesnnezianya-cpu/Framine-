import React, { useState } from 'react';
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
  Trash2,
  Copy,
  Clipboard,
  RotateCcw,
  Film,
  Music,
  SlidersHorizontal,
  Zap,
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
import { ASPECT_RATIO_PRESETS, DEFAULT_ADJUSTMENTS, SPEED_PRESETS } from '../utils/presets';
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
  onOpenAudioStudio,
  onChangePreviewQuality,
  onTogglePlay,
  onStepFrame,
  onResizeTimeline,
  onUpdateCanvas,
}) => {
  // Cut selected automatically by default
  const [activeCategory, setActiveCategory] = useState<EditCategory>('cut');
  const [searchQuery, setSearchQuery] = useState('');
  const [selected3DEffectActive, setSelected3DEffectActive] = useState(false);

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

  const row1Filtered = row1Categories.filter((cat) =>
    cat.label.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const row2Filtered = row2Categories.filter((cat) =>
    cat.label.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const patchAdjustments = (patch: Partial<ColorAdjustments>) => {
    if (!selectedClip) return;
    onUpdateClip(selectedClip.id, (c) => ({
      ...c,
      adjustments: { ...c.adjustments, ...patch },
    }));
  };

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
      case 'trim':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] relative flex items-center px-3">
            <div className="w-full h-8 bg-[#121A28] border border-[#2E3F59] rounded relative flex items-center px-2">
              <div className="absolute left-0 inset-y-0 w-2 bg-[#38BDF8] rounded-l animate-pulse" />
              <div className="absolute right-0 inset-y-0 w-2 bg-[#38BDF8] rounded-r animate-pulse" />
              <div className="mx-auto text-[10px] text-slate-300 font-mono">In / Out Range</div>
            </div>
          </div>
        );
      case 'delete':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] flex flex-col items-center justify-center text-rose-400">
            <Trash2 className="w-6 h-6 mb-1 animate-bounce" />
            <span className="text-[10px] font-medium text-rose-300">Remove Selected</span>
          </div>
        );
      case '3d':
        return (
          <div className="w-full h-16 rounded bg-[#05070B] border border-[#1A2230] relative flex items-center justify-center overflow-hidden">
            <div className="w-16 h-10 bg-gradient-to-tr from-[#1D9BF0] to-[#38BDF8] rounded transform perspective-[200px] rotate-x-12 rotate-y-12 shadow-[0_0_15px_rgba(56,189,248,0.4)] flex items-center justify-center text-[10px] font-bold text-black animate-pulse">
              3D PERSPECTIVE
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
      {/* Upper Workspace: 50% Left Editing Panel | 50% Right Preview Monitor */}
      <div className="flex-1 flex flex-row min-h-0">
        {/* Left Editing Panel (50% width) */}
        <div className="w-1/2 h-full flex flex-col border-r border-[#161C27] bg-[#0A0D13] min-w-0">
          {/* Top Search + Horizontal Category Navigation Bar */}
          <div className="p-3 border-b border-[#161C27] bg-[#080B12] space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tools..."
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
            <div className="space-y-2 pt-1">
              {/* Row 1: Cut, Effects, Adjust, Audio, Speed */}
              <div className="flex items-center gap-2 overflow-x-auto px-0.5 py-0.5 scrollbar-none">
                {(searchQuery ? row1Filtered : row1Categories).map((cat) => (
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
              <div className="flex items-center gap-2 overflow-x-auto px-0.5 py-0.5 scrollbar-none">
                {(searchQuery ? row2Filtered : row2Categories).map((cat) => (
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

          {/* Active Category Tools Area with comfortable vertical spacing */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Selected Category Heading */}
            <div className="flex items-center justify-between pb-2 border-b border-[#161C27]">
              <div className="text-xs font-bold text-[#7DD3FC] uppercase tracking-wider">
                {categories.find((c) => c.id === activeCategory)?.label ?? 'Cut'} Tools
              </div>
            </div>

            {!selectedClip && activeCategory !== 'aspect' && activeCategory !== 'effects' && activeCategory !== 'cut' && activeCategory !== 'enhance' ? (
              <div className="py-12 px-4 text-center space-y-3">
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

            {/* CUT CATEGORY TOOLS (3-Column Grid) */}
            {activeCategory === 'cut' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'split',
                      name: 'Split at Playhead',
                      icon: <Scissors className="w-3.5 h-3.5 text-[#38BDF8]" />,
                      thumbType: 'split',
                      action: onSplitAtPlayhead,
                      disabled: false,
                    },
                    {
                      id: 'duplicate',
                      name: 'Duplicate Clip',
                      icon: <Copy className="w-3.5 h-3.5 text-slate-300" />,
                      thumbType: 'duplicate',
                      action: onDuplicateSelected,
                      disabled: !selectedClip,
                    },
                    {
                      id: 'trim-left',
                      name: 'Trim In Point',
                      icon: <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />,
                      thumbType: 'trim',
                      action: onTrimLeftToPlayhead,
                      disabled: !selectedClip,
                    },
                    {
                      id: 'trim-right',
                      name: 'Trim Out Point',
                      icon: <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />,
                      thumbType: 'trim',
                      action: onTrimRightToPlayhead,
                      disabled: !selectedClip,
                    },
                    {
                      id: 'cut',
                      name: 'Cut Clip',
                      icon: <Clipboard className="w-3.5 h-3.5 text-amber-400" />,
                      thumbType: 'split',
                      action: onCutSelected,
                      disabled: !selectedClip,
                    },
                    {
                      id: 'delete',
                      name: 'Delete Clip',
                      icon: <Trash2 className="w-3.5 h-3.5 text-rose-400" />,
                      thumbType: 'delete',
                      action: onDeleteSelected,
                      disabled: !selectedClip,
                    },
                  ].map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      disabled={tool.disabled}
                      onClick={tool.action}
                      className="group flex flex-col p-2.5 rounded-lg bg-[#0D121B] hover:bg-[#131B2A] border border-[#1A2230] hover:border-[#38BDF8]/60 text-left transition-all disabled:opacity-40"
                    >
                      {renderToolThumbnail(tool.thumbType)}
                      <div className="flex items-center gap-1.5 mt-2">
                        {tool.icon}
                        <span className="text-[11px] font-semibold text-white truncate">{tool.name}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* EFFECTS CATEGORY TOOLS (3-Column Grid) */}
            {activeCategory === 'effects' && (
              <div className="space-y-4">
                <div
                  onClick={() => setSelected3DEffectActive(!selected3DEffectActive)}
                  className={`group rounded-xl border p-3.5 cursor-pointer transition-all ${
                    selected3DEffectActive
                      ? 'bg-[#0E2038] border-[#38BDF8] ring-1 ring-[#38BDF8]'
                      : 'bg-[#0D121B] border-[#1D2738] hover:border-[#38BDF8]/60'
                  }`}
                >
                  {renderToolThumbnail('3d')}
                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                      <Sparkles className="w-4 h-4 text-[#38BDF8]" />
                      <span>Cinematic 3D Depth &amp; Perspective</span>
                    </div>
                    {selected3DEffectActive && (
                      <span className="px-2 py-0.5 rounded bg-[#1D9BF0] text-[#040810] text-[10px] font-bold">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    Transforms planar clips into volumetric 3D surfaces with realistic specular depth.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: 'fx-stabilize', name: 'Stabilization', thumb: 'stabilize', desc: 'Smooth motion' },
                    { id: 'fx-denoise', name: 'Neural Denoise', thumb: 'denoise', desc: 'Remove grain' },
                    { id: 'fx-glow', name: 'Cinematic Bloom', thumb: 'bloom', desc: 'Light halation' },
                    { id: 'fx-sharpen', name: 'Micro Sharpen', thumb: 'sharpen', desc: 'Crisp edges' },
                    { id: 'fx-blur', name: 'Lens Blur', thumb: 'blur', desc: 'Shallow depth' },
                    { id: 'fx-grade', name: 'AI Color Grade', thumb: 'aspect', desc: 'Cinematic tone' },
                  ].map((fx) => (
                    <div
                      key={fx.id}
                      className="rounded-lg bg-[#0D121B] border border-[#18212F] p-2.5 flex flex-col justify-between hover:border-[#2C3A52] transition-colors"
                    >
                      {renderToolThumbnail(fx.thumb)}
                      <div className="mt-2 space-y-0.5">
                        <div className="text-[11px] font-semibold text-white truncate">{fx.name}</div>
                        <div className="text-[10px] text-slate-400">{fx.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onOpenEnhance}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#121926] hover:bg-[#192336] border border-[#243248] text-xs font-semibold text-[#7DD3FC] transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Open Advanced AI Enhance Studio</span>
                </button>
              </div>
            )}

            {/* ADJUST CATEGORY TOOLS (3-Column Grid) */}
            {activeCategory === 'adjust' && selectedClip && (
              <div className="space-y-4">
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => patchAdjustments(DEFAULT_ADJUSTMENTS)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: 'brightness', label: 'Brightness', thumb: 'brightness', key: 'brightness' as const },
                    { id: 'contrast', label: 'Contrast', thumb: 'contrast', key: 'contrast' as const },
                    { id: 'exposure', label: 'Exposure', thumb: 'exposure', key: 'exposure' as const },
                    { id: 'saturation', label: 'Saturation', thumb: 'saturation', key: 'saturation' as const },
                    { id: 'temperature', label: 'Temperature', thumb: 'temperature', key: 'temperature' as const },
                    { id: 'sharpening', label: 'Sharpening', thumb: 'sharpen', key: 'sharpening' as const },
                  ].map((adj) => (
                    <div
                      key={adj.id}
                      className="rounded-lg bg-[#0D121B] border border-[#1A2230] p-2.5 space-y-2 flex flex-col justify-between"
                    >
                      {renderToolThumbnail(adj.thumb)}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-200 font-medium">{adj.label}</span>
                          <span className="font-mono text-[#38BDF8] tabular-nums">
                            {selectedClip.adjustments[adj.key]}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={adj.key === 'sharpening' ? 0 : -100}
                          max={100}
                          value={selectedClip.adjustments[adj.key]}
                          onChange={(e) => patchAdjustments({ [adj.key]: Number(e.target.value) })}
                          className="w-full studio-slider"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg bg-[#0D121B] border border-[#1A2230] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-medium">Gaussian Blur</span>
                    <span className="font-mono text-[#38BDF8] tabular-nums">
                      {selectedClip.adjustments.blur}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={selectedClip.adjustments.blur}
                    onChange={(e) => patchAdjustments({ blur: Number(e.target.value) })}
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            )}

            {/* AUDIO CATEGORY TOOLS (3-Column Grid) */}
            {activeCategory === 'audio' && selectedClip && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-3 rounded-lg bg-[#0D121B] border border-[#1A2230] p-3 space-y-2">
                    {renderToolThumbnail('audio')}
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-200 font-medium">Clip Volume Gain</span>
                      <span className="font-mono text-[#38BDF8] tabular-nums">
                        {Math.round(selectedClip.volume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      value={Math.round(selectedClip.volume * 100)}
                      onChange={(e) =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          volume: Number(e.target.value) / 100,
                        }))
                      }
                      className="w-full studio-slider"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenAudioStudio}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#111722] hover:bg-[#182132] border border-[#1F293B] text-xs font-medium text-slate-200 transition-colors"
                >
                  <Music className="w-4 h-4 text-[#38BDF8]" />
                  <span>Open Audio Studio / AI Voice-Over Recorder</span>
                </button>
              </div>
            )}

            {/* SPEED CATEGORY TOOLS (3-Column Grid) */}
            {activeCategory === 'speed' && selectedClip && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2.5">
                  {SPEED_PRESETS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() =>
                        onUpdateClip(selectedClip.id, (c) => ({ ...c, speed: spd }))
                      }
                      className={`group flex flex-col p-2.5 rounded-lg border text-left transition-all ${
                        Math.abs(selectedClip.speed - spd) < 0.02
                          ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-white ring-1 ring-[#38BDF8]'
                          : 'bg-[#0D121B] border-[#1A2230] text-slate-300 hover:border-[#324058]'
                      }`}
                    >
                      {renderToolThumbnail('speed', String(spd))}
                      <div className="flex items-center gap-1.5 mt-2">
                        <Gauge className="w-3.5 h-3.5 text-[#38BDF8]" />
                        <span className="text-[11px] font-semibold text-white truncate">{spd}× Speed</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* FILTERS CATEGORY TOOLS (3-Column Grid) */}
            {activeCategory === 'filters' && selectedClip && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: 'none', name: 'Original' },
                    { id: 'bw-noir', name: 'Noir Monochrome' },
                    { id: 'warm-golden', name: 'Golden Hour' },
                    { id: 'cool-nordic', name: 'Cool Nordic' },
                    { id: 'cinema-teal', name: 'Amber-Teal' },
                    { id: 'matte-film', name: 'Matte Film Stock' },
                  ].map((flt) => (
                    <button
                      key={flt.id}
                      type="button"
                      onClick={() =>
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          adjustments: { ...c.adjustments, presetId: flt.id },
                        }))
                      }
                      className={`p-2.5 rounded-lg border text-left flex flex-col justify-between transition-colors ${
                        selectedClip.adjustments.presetId === flt.id
                          ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-white ring-1 ring-[#38BDF8]'
                          : 'bg-[#0D121B] border-[#1A2230] text-slate-300 hover:border-[#324058]'
                      }`}
                    >
                      {renderToolThumbnail('filter', flt.id)}
                      <span className="text-xs font-semibold text-white mt-2 truncate">{flt.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* BACKGROUND CATEGORY TOOLS (3-Column Grid) */}
            {activeCategory === 'background' && selectedClip && (
              <div className="space-y-4">
                {renderToolThumbnail('background')}
                <label className="flex items-center justify-between p-3.5 rounded-lg bg-[#0D121B] border border-[#1A2230] cursor-pointer hover:border-[#38BDF8]/50 transition-colors">
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-white">Enable Subject Removal</span>
                    <p className="text-[10px] text-slate-400">AI matte extraction and background isolation</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={selectedClip.bgRemoval.enabled}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, (c) => ({
                        ...c,
                        bgRemoval: { ...c.bgRemoval, enabled: e.target.checked },
                      }))
                    }
                    className="accent-[#1D9BF0] w-4 h-4"
                  />
                </label>
              </div>
            )}

            {/* ASPECT RATIO CATEGORY TOOLS (3-Column Grid) */}
            {activeCategory === 'aspect' && (
              <div className="space-y-4">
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
                      className={`p-2.5 rounded-lg border text-left transition-colors flex flex-col justify-between ${
                        project.canvas.aspectRatioId === p.id
                          ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-white ring-1 ring-[#38BDF8]'
                          : 'bg-[#0D121B] border-[#1A2230] text-slate-300 hover:border-[#324058]'
                      }`}
                    >
                      {renderToolThumbnail('aspect', `${p.width}x${p.height}`)}
                      <div className="mt-2 space-y-0.5">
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
              <div className="space-y-4">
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
                      className="group flex flex-col p-2.5 rounded-lg bg-[#0D121B] hover:bg-[#131B2A] border border-[#1A2230] hover:border-[#38BDF8]/60 text-left transition-all"
                    >
                      {renderToolThumbnail(tool.thumbType)}
                      <div className="flex items-center gap-1.5 mt-2">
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

        {/* Right Preview Monitor (50% width) */}
        <div className="w-1/2 h-full flex flex-col min-w-0 bg-[#040507]">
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
