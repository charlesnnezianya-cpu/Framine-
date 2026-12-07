import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clipboard,
  Copy,
  Crop,
  Eye,
  EyeOff,
  Film,
  Layers,
  Lock,
  Magnet,
  Maximize2,
  MoreHorizontal,
  MousePointer2,
  Music,
  Plus,
  Redo2,
  Scissors,
  Slice,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { MediaAsset, TimelineClip, Track, TrackType } from '../types/studio';
import { formatTimecode } from '../utils/mediaProbe';
import { normalizeTrackCategory } from '../utils/trackPlacement';

export type TimelineToolMode = 'select' | 'razor';

interface TimelineProps {
  tracks: Track[];
  clips: TimelineClip[];
  assets: MediaAsset[];
  currentTime: number;
  selectedClipIds: string[];
  zoomPxPerSec: number;
  snapEnabled: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hasClipboard: boolean;
  isMobile?: boolean;
  onSeek: (time: number) => void;
  onSelectClips: (ids: string[]) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, recordHistory?: boolean) => void;
  onSplitAtPlayhead: () => void;
  onSplitClipAtTime?: (clipId: string, splitTime: number) => void;
  onTrimLeftToPlayhead: () => void;
  onTrimRightToPlayhead: () => void;
  onCropSelected?: () => void;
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
  onRemoveTrack?: (trackId: string) => void;
  onToggleTrackLock: (trackId: string) => void;
  onToggleTrackHide: (trackId: string) => void;
  onToggleTrackMute: (trackId: string) => void;
  onTriggerImportMedia?: () => void;
  onOpenAudioStudio?: () => void;
}

function formatRulerTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const Timeline: React.FC<TimelineProps> = ({
  tracks,
  clips,
  assets,
  currentTime,
  selectedClipIds,
  zoomPxPerSec,
  snapEnabled,
  canUndo,
  canRedo,
  hasClipboard,
  isMobile = false,
  onSeek,
  onSelectClips,
  onUpdateClip,
  onSplitAtPlayhead,
  onSplitClipAtTime,
  onTrimLeftToPlayhead,
  onTrimRightToPlayhead,
  onCropSelected,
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
  onToggleTrackLock,
  onToggleTrackHide,
  onToggleTrackMute,
  onTriggerImportMedia,
  onOpenAudioStudio,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [toolMode, setToolMode] = useState<TimelineToolMode>('select');
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [moreOpen]);

  const maxClipEnd = clips.length > 0 ? Math.max(...clips.map((c) => c.startTime + c.duration)) : 20;
  const totalTimelineSec = Math.max(30, Math.ceil(maxClipEnd + 15));
  const timelineWidthPx = Math.max(640, totalTimelineSec * zoomPxPerSec);

  const firstVideoTrackId = tracks.find((t) => t.type === 'video')?.id;

  const snapTime = (raw: number, ignoreClipId?: string): number => {
    const clamped = Math.max(0, raw);
    if (!snapEnabled) return Number(clamped.toFixed(3));
    const snapTargets = [0, currentTime];
    for (const c of clips) {
      if (c.id === ignoreClipId) continue;
      snapTargets.push(c.startTime, c.startTime + c.duration);
    }
    const thresholdSec = 10 / zoomPxPerSec;
    let best = clamped;
    let bestDist = thresholdSec;
    for (const target of snapTargets) {
      const dist = Math.abs(clamped - target);
      if (dist < bestDist) {
        best = target;
        bestDist = dist;
      }
    }
    return Number(best.toFixed(3));
  };

  const handleFitZoom = () => {
    const el = scrollContainerRef.current;
    if (!el || maxClipEnd <= 0) return;
    const targetSpan = clips.length > 0 ? Math.max(8, maxClipEnd + 2) : 25;
    const fitted = Math.max(15, Math.min(160, Math.floor((el.clientWidth - 40) / targetSpan)));
    onZoomChange(fitted);
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const updatePos = (clientX: number) => {
      const x = Math.max(0, clientX - rect.left);
      onSeek(Number((x / zoomPxPerSec).toFixed(3)));
    };
    updatePos(e.clientX);
    const onMove = (ev: PointerEvent) => updatePos(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const isAudioTrackType = (t: TrackType) => normalizeTrackCategory(t) === 'audio';
  const trackRowHeightPx = isMobile ? 58 : 50;

  const startClipDrag = (e: React.PointerEvent, clip: TimelineClip, track: Track) => {
    if (track.locked) return;
    e.stopPropagation();

    if (toolMode === 'razor' && onSplitClipAtTime) {
      const laneRect = e.currentTarget.parentElement!.getBoundingClientRect();
      const clickSec = (e.clientX - laneRect.left) / zoomPxPerSec;
      onSplitClipAtTime(clip.id, clickSec);
      return;
    }

    if (e.shiftKey || e.metaKey || e.ctrlKey || multiSelectMode) {
      if (selectedClipIds.includes(clip.id)) {
        onSelectClips(selectedClipIds.filter((id) => id !== clip.id));
      } else {
        onSelectClips([...selectedClipIds, clip.id]);
      }
    } else if (!selectedClipIds.includes(clip.id)) {
      onSelectClips([clip.id]);
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const origStart = clip.startTime;
    const origTrackIdx = tracks.findIndex((t) => t.id === clip.trackId);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const dt = dx / zoomPxPerSec;
      const nextStart = snapTime(origStart + dt, clip.id);

      const trackStep = Math.round(dy / trackRowHeightPx);
      let nextTrackId = clip.trackId;
      if (trackStep !== 0) {
        const candidate = tracks[origTrackIdx + trackStep];
        if (
          candidate &&
          !candidate.locked &&
          isAudioTrackType(track.type) === isAudioTrackType(candidate.type)
        ) {
          nextTrackId = candidate.id;
        }
      }

      onUpdateClip(
        clip.id,
        (c) => ({ ...c, startTime: nextStart, trackId: nextTrackId }),
        false
      );
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      onUpdateClip(clip.id, (c) => ({ ...c }), true);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startTrimDrag = (
    e: React.PointerEvent,
    clip: TimelineClip,
    edge: 'left' | 'right',
    asset: MediaAsset | undefined,
    locked: boolean
  ) => {
    if (locked) return;
    e.stopPropagation();
    const startX = e.clientX;
    const origStart = clip.startTime;
    const origDuration = clip.duration;
    const origSourceIn = clip.sourceIn;
    const maxSourceDur = asset?.type === 'image' ? 300 : asset?.duration ?? 60;

    const onMove = (ev: PointerEvent) => {
      const dt = (ev.clientX - startX) / zoomPxPerSec;
      if (edge === 'left') {
        const clampedDt = Math.max(
          -origSourceIn / clip.speed,
          Math.min(origDuration - 0.25, dt)
        );
        const nextStart = snapTime(origStart + clampedDt, clip.id);
        const appliedDt = nextStart - origStart;
        const nextDur = Math.max(0.25, origDuration - appliedDt);
        const nextSrcIn = Math.max(0, origSourceIn + appliedDt * clip.speed);
        onUpdateClip(
          clip.id,
          (c) => ({
            ...c,
            startTime: nextStart,
            duration: Number(nextDur.toFixed(3)),
            sourceIn: Number(nextSrcIn.toFixed(3)),
          }),
          false
        );
      } else {
        const maxTimelineDur = (maxSourceDur - origSourceIn) / clip.speed;
        const rawEnd = origStart + origDuration + dt;
        const snappedEnd = snapTime(rawEnd, clip.id);
        const nextDur = Math.max(0.25, Math.min(maxTimelineDur, snappedEnd - origStart));
        const nextSrcOut = Math.min(maxSourceDur, origSourceIn + nextDur * clip.speed);
        onUpdateClip(
          clip.id,
          (c) => ({
            ...c,
            duration: Number(nextDur.toFixed(3)),
            sourceOut: Number(nextSrcOut.toFixed(3)),
          }),
          false
        );
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      onUpdateClip(clip.id, (c) => ({ ...c }), true);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const hasSelection = selectedClipIds.length > 0;
  const selectedClip = clips.find((c) => c.id === selectedClipIds[0]);
  const selectedAsset = selectedClip ? assets.find((a) => a.id === selectedClip.assetId) : undefined;
  const canCropSelected = Boolean(selectedClip && selectedAsset && selectedAsset.type !== 'audio');

  const tickIntervalSec = zoomPxPerSec >= 85 ? 1 : zoomPxPerSec >= 45 ? 2 : zoomPxPerSec >= 22 ? 5 : 10;
  const ticks: number[] = [];
  for (let s = 0; s <= totalTimelineSec; s += tickIntervalSec) {
    ticks.push(s);
  }

  return (
    <div className="flex flex-col h-full bg-[#090C11] border-t border-[#18202D] select-none">
      {/* Simplified Timeline Editing Toolbar */}
      <div className="h-9 shrink-0 flex items-center justify-between gap-2 px-3 border-b border-[#161D2A] bg-[#0D1118] relative">
        {/* Left: Primary Frequent Controls + Secondary More Menu */}
        <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setToolMode('select')}
            title="Select & move clips"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              toolMode === 'select'
                ? 'bg-[#1D283A] text-white'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#151C28]'
            }`}
          >
            <MousePointer2 className="w-3 h-3" />
            <span>Select</span>
          </button>

          {toolMode === 'razor' && (
            <button
              type="button"
              onClick={() => setToolMode('select')}
              title="Razor split active — click to switch back to Select"
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1D9BF0]/20 border border-[#38BDF8]/50 text-[#7DD3FC] text-[11px] font-medium whitespace-nowrap shrink-0"
            >
              <Slice className="w-3 h-3" />
              <span>Razor</span>
            </button>
          )}

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              title="Undo (Ctrl+Z)"
              disabled={!canUndo}
              onClick={onUndo}
              className="w-7 h-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-[#192130] disabled:opacity-30 transition-colors"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Redo (Ctrl+Y)"
              disabled={!canRedo}
              onClick={onRedo}
              className="w-7 h-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-[#192130] disabled:opacity-30 transition-colors"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="w-px h-4 bg-[#1E2635] shrink-0" />

          <button
            type="button"
            title="Split clip at playhead (S)"
            onClick={onSplitAtPlayhead}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#141A25] hover:bg-[#1C2535] border border-[#222C3E] text-[11px] font-medium text-slate-100 whitespace-nowrap shrink-0 transition-colors"
          >
            <Scissors className="w-3 h-3 text-[#38BDF8]" />
            <span>Split</span>
          </button>

          <button
            type="button"
            title="Cut selected"
            disabled={!hasSelection}
            onClick={onCutSelected}
            className="px-2 py-1 rounded text-[11px] text-slate-300 hover:text-white hover:bg-[#192130] disabled:opacity-30 whitespace-nowrap shrink-0 transition-colors"
          >
            Cut
          </button>

          <button
            type="button"
            title="Duplicate selected"
            disabled={!hasSelection}
            onClick={onDuplicateSelected}
            className="px-2 py-1 rounded text-[11px] text-slate-300 hover:text-white hover:bg-[#192130] disabled:opacity-30 whitespace-nowrap shrink-0 transition-colors"
          >
            Duplicate
          </button>

          <button
            type="button"
            title="Delete selected (Del)"
            disabled={!hasSelection}
            onClick={onDeleteSelected}
            className="w-7 h-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-[#192130] disabled:opacity-30 shrink-0 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          {/* Secondary Actions Overflow Menu */}
          <div ref={moreMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              title="More timeline actions"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium whitespace-nowrap transition-colors ${
                moreOpen
                  ? 'bg-[#1A2232] border-[#38BDF8]/50 text-white'
                  : 'bg-[#111620] border-[#1E2634] text-slate-300 hover:text-white'
              }`}
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
              <span>More</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {moreOpen && (
              <div className="fixed sm:absolute left-3 sm:left-0 mt-1.5 w-48 rounded-lg bg-[#10151F] border border-[#242F42] shadow-2xl py-1 z-50 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setToolMode((m) => (m === 'razor' ? 'select' : 'razor'));
                    setMoreOpen(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center justify-between text-left text-slate-200 hover:bg-[#192232]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Slice className="w-3.5 h-3.5 text-[#38BDF8]" />
                    Razor Split Tool
                  </span>
                  {toolMode === 'razor' && <Check className="w-3.5 h-3.5 text-[#38BDF8]" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMultiSelectMode((m) => !m);
                    setMoreOpen(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center justify-between text-left text-slate-200 hover:bg-[#192232]"
                >
                  <span>Multi-Select Clips</span>
                  {multiSelectMode && <Check className="w-3.5 h-3.5 text-[#38BDF8]" />}
                </button>
                <div className="my-1 border-t border-[#1B2332]" />
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    onTrimLeftToPlayhead();
                    setMoreOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-slate-200 hover:bg-[#192232] disabled:opacity-35"
                >
                  Trim Start to Playhead
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    onTrimRightToPlayhead();
                    setMoreOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-slate-200 hover:bg-[#192232] disabled:opacity-35"
                >
                  Trim End to Playhead
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={() => {
                    onCopySelected();
                    setMoreOpen(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 text-left text-slate-200 hover:bg-[#192232] disabled:opacity-35"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  Copy Selected
                </button>
                <button
                  type="button"
                  disabled={!hasClipboard}
                  onClick={() => {
                    onPasteAtPlayhead();
                    setMoreOpen(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 text-left text-slate-200 hover:bg-[#192232] disabled:opacity-35"
                >
                  <Clipboard className="w-3.5 h-3.5 text-slate-400" />
                  Paste at Playhead
                </button>
                {onCropSelected && (
                  <button
                    type="button"
                    disabled={!canCropSelected}
                    onClick={() => {
                      onCropSelected();
                      setMoreOpen(false);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 text-left text-slate-200 hover:bg-[#192232] disabled:opacity-35"
                  >
                    <Crop className="w-3.5 h-3.5 text-slate-400" />
                    Crop Visual Clip
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Snap, Timeline Zoom, Single Overlay & Audio Track Additions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            title="Snap clips to edges & playhead"
            onClick={onToggleSnap}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border whitespace-nowrap transition-colors ${
              snapEnabled
                ? 'bg-[#1D9BF0]/15 border-[#38BDF8]/60 text-[#BAE6FD]'
                : 'bg-[#111620] border-[#1E2634] text-slate-400 hover:text-white'
            }`}
          >
            <Magnet className="w-3 h-3" />
            <span className="hidden sm:inline">Snap</span>
          </button>

          <div className="flex items-center gap-1 bg-[#07090D] border border-[#1B2230] rounded px-1.5 py-0.5">
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(15, zoomPxPerSec - 15))}
              className="p-0.5 text-slate-400 hover:text-white"
              aria-label="Zoom out timeline"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <input
              type="range"
              min={15}
              max={160}
              value={zoomPxPerSec}
              onChange={(e) => onZoomChange(Number(e.target.value))}
              className="w-12 sm:w-16 studio-slider"
              aria-label="Timeline zoom"
            />
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(160, zoomPxPerSec + 15))}
              className="p-0.5 text-slate-400 hover:text-white"
              aria-label="Zoom in timeline"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={handleFitZoom}
              title="Zoom to fit timeline"
              className="p-0.5 pl-1 border-l border-[#1B2230] text-slate-400 hover:text-white"
              aria-label="Fit timeline"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>

          <div className="w-px h-4 bg-[#1E2635] hidden md:block" />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onAddTrack('overlay')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#111620] hover:bg-[#192130] border border-[#1E2634] text-[11px] text-slate-200 whitespace-nowrap transition-colors"
              title="Add Overlay Track"
            >
              <Plus className="w-3 h-3 text-[#38BDF8]" />
              Overlay
            </button>
            <button
              type="button"
              onClick={() => onAddTrack('audio')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#111620] hover:bg-[#192130] border border-[#1E2634] text-[11px] text-slate-200 whitespace-nowrap transition-colors"
              title="Add Audio Track"
            >
              <Plus className="w-3 h-3 text-slate-300" />
              Audio
            </button>
          </div>
        </div>
      </div>

      {/* Multitrack Timeline Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Track Headers Column */}
        <div
          className={`${
            isMobile ? 'w-32' : 'w-44'
          } shrink-0 border-r border-[#18202D] bg-[#0B0E14] overflow-y-auto`}
        >
          <div className="h-6 border-b border-[#18202D] px-2.5 flex items-center justify-between text-[11px] font-mono text-slate-300 tabular-nums bg-[#0D1118]">
            <span>{formatTimecode(currentTime)}</span>
            <span className="text-[10px] font-sans text-slate-500">
              {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
            </span>
          </div>

          {tracks.map((track) => {
            const category = normalizeTrackCategory(track.type);
            const isMainVideo = category === 'video' && track.id === firstVideoTrackId;
            const rowClips = clips.filter((c) => c.trackId === track.id);
            const canDeleteEmptyTrack = Boolean(onRemoveTrack && rowClips.length === 0);

            const typeColorClass =
              category === 'overlay'
                ? 'text-[#38BDF8]'
                : isMainVideo
                ? 'text-[#60A5FA]'
                : category === 'video'
                ? 'text-[#93C5FD]'
                : 'text-slate-300';

            const headerTag =
              category === 'overlay' ? 'Overlay' : isMainVideo ? 'Main' : category === 'video' ? 'Main' : 'Audio';

            return (
              <div
                key={track.id}
                className={`${
                  isMobile ? 'h-[58px]' : 'h-[50px]'
                } px-2.5 border-b border-[#141A24] flex flex-col justify-center gap-0.5 ${
                  track.locked ? 'bg-[#080A0F]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {category === 'overlay' && <Layers className={`w-3 h-3 shrink-0 ${typeColorClass}`} />}
                    {category === 'video' && <Film className={`w-3 h-3 shrink-0 ${typeColorClass}`} />}
                    {category === 'audio' && <Music className={`w-3 h-3 shrink-0 ${typeColorClass}`} />}
                    <span className="text-[11px] font-medium text-slate-200 truncate">
                      {track.name}
                    </span>
                  </div>
                  {!isMobile && (
                    <span className="text-[10px] text-slate-500 shrink-0">{headerTag}</span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onToggleTrackLock(track.id)}
                      title={track.locked ? 'Unlock track' : 'Lock track'}
                      className={`p-0.5 rounded transition-colors ${
                        track.locked
                          ? 'text-[#7DD3FC] bg-[#1D9BF0]/15'
                          : 'text-slate-500 hover:text-slate-200'
                      }`}
                    >
                      {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>

                    {category !== 'audio' && (
                      <button
                        type="button"
                        onClick={() => onToggleTrackHide(track.id)}
                        title={track.hidden ? 'Show track' : 'Hide track'}
                        className={`p-0.5 rounded transition-colors ${
                          track.hidden
                            ? 'text-slate-200 bg-slate-700/40'
                            : 'text-slate-500 hover:text-slate-200'
                        }`}
                      >
                        {track.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleTrackMute(track.id)}
                      title={track.muted ? 'Unmute track' : 'Mute track'}
                      className={`p-0.5 rounded transition-colors ${
                        track.muted
                          ? 'text-slate-200 bg-slate-700/40'
                          : 'text-slate-500 hover:text-slate-200'
                      }`}
                    >
                      {track.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                    </button>
                  </div>

                  {canDeleteEmptyTrack && (
                    <button
                      type="button"
                      onClick={() => onRemoveTrack!(track.id)}
                      title="Remove empty track"
                      className="p-0.5 rounded text-slate-600 hover:text-slate-300 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Scrollable Track Lanes + Time Ruler */}
        <div ref={scrollContainerRef} className="flex-1 overflow-auto relative bg-[#07090D]">
          <div style={{ width: `${timelineWidthPx}px` }} className="relative min-h-full">
            {/* Time Ruler */}
            <div
              onPointerDown={handleRulerPointerDown}
              className="h-6 border-b border-[#18202D] bg-[#0D1118] relative cursor-ew-resize sticky top-0 z-20"
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: `${sec * zoomPxPerSec}px` }}
                  className="absolute top-0 bottom-0 border-l border-[#273143] pl-1 text-[10px] font-mono text-slate-400 tabular-nums flex items-start pt-0.5"
                >
                  <span>{formatRulerTime(sec)}</span>
                  {[0.25, 0.5, 0.75].map((sub) => (
                    <span
                      key={sub}
                      style={{ left: `${sub * tickIntervalSec * zoomPxPerSec}px` }}
                      className="absolute bottom-0 h-1.5 w-px bg-[#1C2432]"
                    />
                  ))}
                </div>
              ))}
            </div>

            {/* Track Lanes */}
            {tracks.map((track) => {
              const rowClips = clips.filter((c) => c.trackId === track.id);
              const category = normalizeTrackCategory(track.type);
              const isAudio = category === 'audio';
              const isMainVideo = category === 'video' && track.id === firstVideoTrackId;

              return (
                <div
                  key={track.id}
                  onClick={() => onSelectClips([])}
                  className={`${
                    isMobile ? 'h-[58px]' : 'h-[50px]'
                  } border-b border-[#141A24] relative ${
                    track.locked
                      ? 'bg-[#0A0C11]/90'
                      : isAudio
                      ? 'bg-[#080B10]'
                      : 'bg-[#07090D]'
                  }`}
                >
                  {rowClips.map((clip) => {
                    const asset = assets.find((a) => a.id === clip.assetId);
                    const isSelected = selectedClipIds.includes(clip.id);
                    const leftPx = clip.startTime * zoomPxPerSec;
                    const widthPx = Math.max(24, clip.duration * zoomPxPerSec);

                    const baseColor =
                      category === 'overlay'
                        ? 'bg-[#0B1C32] border-[#1D9BF0]/45'
                        : isMainVideo
                        ? 'bg-[#0C1829] border-[#2563EB]/55'
                        : 'bg-[#101622] border-[#475569]/55';

                    const wfScale = clip.waveformDisplay?.amplitude ?? 1;
                    const wfNormalize = clip.waveformDisplay?.normalize ?? false;
                    const peakMax =
                      wfNormalize && asset?.waveformPeaks?.length
                        ? Math.max(0.05, ...asset.waveformPeaks)
                        : 1;

                    return (
                      <div
                        key={clip.id}
                        style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                        onPointerDown={(e) => startClipDrag(e, clip, track)}
                        onClick={(e) => e.stopPropagation()}
                        className={`absolute top-1 bottom-1 rounded border overflow-hidden flex items-center transition-colors ${
                          toolMode === 'razor'
                            ? 'cursor-crosshair'
                            : 'cursor-grab active:cursor-grabbing'
                        } ${baseColor} ${
                          isSelected
                            ? 'ring-1 ring-[#38BDF8] border-[#7DD3FC] z-10'
                            : 'hover:border-[#38BDF8]/70'
                        }`}
                      >
                        {asset?.thumbnailDataUrl && !isAudio && (
                          <img
                            src={asset.thumbnailDataUrl}
                            alt=""
                            draggable={false}
                            className="h-full w-10 object-cover opacity-55 shrink-0 pointer-events-none border-r border-white/10"
                          />
                        )}

                        {isAudio && asset?.waveformPeaks && (
                          <div className="absolute inset-0 flex items-center gap-[2px] px-2 opacity-55 pointer-events-none">
                            {asset.waveformPeaks.map((pk, idx) => {
                              const pct = Math.min(
                                96,
                                Math.max(12, Math.round((pk / peakMax) * 82 * wfScale))
                              );
                              return (
                                <div
                                  key={idx}
                                  style={{ height: `${pct}%` }}
                                  className="flex-1 rounded-full min-w-[1px] bg-[#7DD3FC]"
                                />
                              );
                            })}
                          </div>
                        )}

                        {clip.fadeIn > 0 && (
                          <div
                            style={{ width: `${Math.min(widthPx / 2, clip.fadeIn * zoomPxPerSec)}px` }}
                            className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-black/50 to-transparent pointer-events-none"
                          />
                        )}
                        {clip.fadeOut > 0 && (
                          <div
                            style={{ width: `${Math.min(widthPx / 2, clip.fadeOut * zoomPxPerSec)}px` }}
                            className="absolute right-0 top-0 bottom-0 bg-gradient-to-l from-black/50 to-transparent pointer-events-none"
                          />
                        )}

                        <div className="relative z-10 px-2 min-w-0 flex-1 pointer-events-none">
                          <div className="text-[11px] font-medium text-white truncate">
                            {clip.name}
                          </div>
                          <div className="text-[10px] font-mono text-slate-300/80 tabular-nums">
                            {clip.duration.toFixed(1)}s
                            {clip.speed !== 1 ? ` · ${clip.speed.toFixed(2)}×` : ''}
                            {clip.muted ? ' · Muted' : ''}
                          </div>
                        </div>

                        <div
                          onPointerDown={(e) => startTrimDrag(e, clip, 'left', asset, track.locked)}
                          className="absolute left-0 top-0 bottom-0 w-1.5 bg-white/10 hover:bg-[#38BDF8]/80 cursor-ew-resize z-20 transition-colors"
                          title="Drag to trim start"
                        />
                        <div
                          onPointerDown={(e) => startTrimDrag(e, clip, 'right', asset, track.locked)}
                          className="absolute right-0 top-0 bottom-0 w-1.5 bg-white/10 hover:bg-[#38BDF8]/80 cursor-ew-resize z-20 transition-colors"
                          title="Drag to trim end"
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Clean Empty Timeline Prompt when no tracks & no clips exist */}
            {tracks.length === 0 && clips.length === 0 && (
              <div className="sticky left-0 w-full max-w-[700px] px-4 py-4 pointer-events-none">
                <div className="pointer-events-auto inline-flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-lg bg-[#0D121B]/95 border border-[#1E2738]">
                  <div className="text-xs text-slate-300">
                    Timeline is empty — import video, photos, or audio to automatically create tracks.
                  </div>
                  <div className="flex items-center gap-2">
                    {onTriggerImportMedia && (
                      <button
                        type="button"
                        onClick={onTriggerImportMedia}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Import Media
                      </button>
                    )}
                    {onOpenAudioStudio && (
                      <button
                        type="button"
                        onClick={onOpenAudioStudio}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#141B27] hover:bg-[#1C2535] border border-[#243044] text-slate-200 text-xs font-medium transition-colors whitespace-nowrap"
                      >
                        <Music className="w-3.5 h-3.5 text-[#38BDF8]" />
                        Add Audio
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Playhead */}
            <div
              style={{ left: `${currentTime * zoomPxPerSec}px` }}
              className="absolute top-0 bottom-0 w-px bg-[#38BDF8] z-30 pointer-events-none"
            >
              <div className="w-2.5 h-2.5 -ml-[4.5px] bg-[#38BDF8] rotate-45 rounded-[1px]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
