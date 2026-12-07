import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
  Layers,
  Music,
  Plus,
  Redo2,
  Scissors,
  Trash2,
  Undo2,
  Upload,
  Volume2,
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
  onUpdateTrack?: (trackId: string, updater: (t: Track) => Track) => void;
  onUpdateTrackClips?: (trackId: string, updater: (c: TimelineClip) => TimelineClip, recordHistory?: boolean) => void;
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
  onToggleTrackLock?: (trackId: string) => void;
  onToggleTrackHide?: (trackId: string) => void;
  onToggleTrackMute?: (trackId: string) => void;
  onImportFiles?: (files: FileList | File[]) => void;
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
  onUpdateTrack,
  onUpdateTrackClips,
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
  onImportFiles,
  onTriggerImportMedia,
  onOpenAudioStudio,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(tracks[0]?.id ?? null);
  const [trackSettings, setTrackSettings] = useState<Record<string, { opacity?: number; volume?: number }>>({});
  const multiSelectMode = false;
  const [toolMode] = useState<TimelineToolMode>('select');

  useEffect(() => {
    if (tracks.length === 0) {
      if (selectedTrackId !== null) setSelectedTrackId(null);
      return;
    }
    if (!selectedTrackId || !tracks.some((t) => t.id === selectedTrackId)) {
      setSelectedTrackId(tracks[0].id);
    }
  }, [tracks, selectedTrackId]);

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

  // Selected Track calculation & controls
  const selectedTrack = tracks.find((t) => t.id === selectedTrackId) ?? null;
  const selectedTrackCategory = selectedTrack ? normalizeTrackCategory(selectedTrack.type) : null;
  const isSelectedAudioTrack = selectedTrackCategory === 'audio';
  const selectedTrackClips = selectedTrack ? clips.filter((c) => c.trackId === selectedTrack.id) : [];

  // Check if pure image track (all clips are images, no audio)
  const isPureImageTrack =
    selectedTrackClips.length > 0 &&
    selectedTrackClips.every((c) => {
      const asset = assets.find((a) => a.id === c.assetId);
      return asset?.type === 'image';
    });

  const showOpacityControl = Boolean(selectedTrack && !isSelectedAudioTrack);
  const showVolumeControl = Boolean(selectedTrack && (isSelectedAudioTrack || !isPureImageTrack));

  // Opacity: prefer local trackSettings, then track.opacity, then clip opacity, then 1.0
  const currentOpacity =
    (selectedTrack && trackSettings[selectedTrack.id]?.opacity !== undefined)
      ? trackSettings[selectedTrack.id]!.opacity!
      : (selectedTrack?.opacity !== undefined)
      ? selectedTrack.opacity
      : (selectedTrackClips[0]?.transform.opacity !== undefined)
      ? selectedTrackClips[0].transform.opacity
      : 1.0;

  // Volume: prefer local trackSettings, then track.volume, then clip volume, then 1.0
  const currentVolume =
    (selectedTrack && trackSettings[selectedTrack.id]?.volume !== undefined)
      ? trackSettings[selectedTrack.id]!.volume!
      : (selectedTrack?.volume !== undefined)
      ? selectedTrack.volume
      : (selectedTrackClips[0]?.volume !== undefined)
      ? selectedTrackClips[0].volume
      : 1.0;

  const handleOpacityChange = (val: number) => {
    if (!selectedTrack) return;
    const clamped = Math.max(0, Math.min(1, val));
    setTrackSettings((prev) => ({
      ...prev,
      [selectedTrack.id]: {
        ...prev[selectedTrack.id],
        opacity: clamped,
      },
    }));
    if (onUpdateTrack) {
      onUpdateTrack(selectedTrack.id, (t) => ({ ...t, opacity: clamped }));
    }
    if (onUpdateTrackClips) {
      onUpdateTrackClips(
        selectedTrack.id,
        (c) => ({
          ...c,
          transform: { ...c.transform, opacity: clamped },
        }),
        true
      );
    } else if (onUpdateClip) {
      for (const c of selectedTrackClips) {
        onUpdateClip(
          c.id,
          (old) => ({
            ...old,
            transform: { ...old.transform, opacity: clamped },
          }),
          true
        );
      }
    }
  };

  const handleVolumeChange = (val: number) => {
    if (!selectedTrack) return;
    const maxVal = isSelectedAudioTrack ? 2 : 1;
    const clamped = Math.max(0, Math.min(maxVal, val));
    setTrackSettings((prev) => ({
      ...prev,
      [selectedTrack.id]: {
        ...prev[selectedTrack.id],
        volume: clamped,
      },
    }));
    if (onUpdateTrack) {
      onUpdateTrack(selectedTrack.id, (t) => ({ ...t, volume: clamped }));
    }
    if (onUpdateTrackClips) {
      onUpdateTrackClips(
        selectedTrack.id,
        (c) => ({
          ...c,
          volume: clamped,
        }),
        true
      );
    } else if (onUpdateClip) {
      for (const c of selectedTrackClips) {
        onUpdateClip(
          c.id,
          (old) => ({
            ...old,
            volume: clamped,
          }),
          true
        );
      }
    }
  };

  const handleDeleteSelectedTrack = (trackId: string) => {
    if (!onRemoveTrack) return;
    const currentIndex = tracks.findIndex((t) => t.id === trackId);
    const remaining = tracks.filter((t) => t.id !== trackId);
    if (remaining.length > 0) {
      const nextIdx = Math.min(currentIndex, remaining.length - 1);
      setSelectedTrackId(remaining[nextIdx].id);
    } else {
      setSelectedTrackId(null);
    }
    onRemoveTrack(trackId);
  };

  return (
    <div className="flex flex-col h-full bg-[#090C11] border-t border-[#18202D] select-none">
      {/* Hidden file inputs for Add Media (+) and Add Audio (+) */}
      <input
        ref={mediaInputRef}
        type="file"
        multiple
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            if (onImportFiles) onImportFiles(e.target.files);
            else if (onTriggerImportMedia) onTriggerImportMedia();
            e.target.value = '';
          }
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        multiple
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            if (onImportFiles) onImportFiles(e.target.files);
            else if (onTriggerImportMedia) onTriggerImportMedia();
            e.target.value = '';
          }
        }}
      />

      {/* Redesigned Horizontal Timeline Toolbar & Shared Track Controls */}
      <div className="min-h-[42px] shrink-0 flex items-center justify-between gap-3 px-3 border-b border-[#161D2A] bg-[#0D1118] overflow-x-auto">
        {/* Left: 7 Toolbar Controls arranged in specified order */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* 1. Split */}
          <button
            type="button"
            title="Split selected clip at playhead (S)"
            onClick={onSplitAtPlayhead}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#141A25] hover:bg-[#1D2738] border border-[#222C3E] hover:border-[#38BDF8]/60 text-xs font-medium text-slate-100 whitespace-nowrap transition-colors shadow-sm"
          >
            <Scissors className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Split</span>
          </button>

          {/* 2. Undo */}
          <button
            type="button"
            title="Undo last action (Ctrl+Z)"
            disabled={!canUndo}
            onClick={onUndo}
            className="w-7 h-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-[#192231] disabled:opacity-30 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>

          {/* 3. Redo */}
          <button
            type="button"
            title="Redo action (Ctrl+Y)"
            disabled={!canRedo}
            onClick={onRedo}
            className="w-7 h-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-[#192231] disabled:opacity-30 transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          {/* 4. Timeline Zoom Out */}
          <button
            type="button"
            title="Timeline Zoom Out"
            onClick={() => onZoomChange(Math.max(15, zoomPxPerSec - 15))}
            className="w-7 h-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-[#192231] transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          {/* 5. Timeline Zoom In */}
          <button
            type="button"
            title="Timeline Zoom In"
            onClick={() => onZoomChange(Math.min(160, zoomPxPerSec + 15))}
            className="w-7 h-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-[#192231] transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          {/* 6. Add Media (+) */}
          <button
            type="button"
            title="Add Media (Video / Images)"
            onClick={() => mediaInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#131A26] hover:bg-[#1B2536] border border-[#212C3E] text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Add Media</span>
          </button>

          {/* 7. Add Audio (+) */}
          <button
            type="button"
            title="Add Audio"
            onClick={() => audioInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#131A26] hover:bg-[#1B2536] border border-[#212C3E] text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-cyan-400" />
            <span>Add Audio</span>
          </button>
        </div>

        {/* Vertical divider */}
        <div className="w-px h-5 bg-[#1E2635] shrink-0" />

        {/* Right: Shared Horizontal Selected-Track Control Area */}
        <div className="flex items-center gap-3 shrink-0 ml-auto">
          {selectedTrack ? (
            <div className="flex items-center gap-3 bg-[#0A0D13] border border-[#1C2536] rounded-lg px-3 py-1 shadow-sm">
              {/* Selected Track Identity */}
              <div className="flex items-center gap-2 shrink-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] ring-2 ring-[#38BDF8]/40 shadow-[0_0_8px_#38BDF8]" />
                <span className="text-xs font-semibold text-white truncate max-w-[130px]">
                  {selectedTrack.name}
                </span>
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#121A26] text-[#7DD3FC] border border-[#21354D]">
                  {isSelectedAudioTrack
                    ? 'Audio'
                    : selectedTrackCategory === 'overlay'
                    ? 'Overlay'
                    : 'Main Track'}
                </span>
              </div>

              {/* Opacity Control (Video / Overlay / Image track) */}
              {showOpacityControl && (
                <div className="flex items-center gap-1.5 pl-2 border-l border-[#1B2332] shrink-0">
                  <span className="text-[11px] text-slate-400">Opacity</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(currentOpacity * 100)}
                    onChange={(e) => handleOpacityChange(Number(e.target.value) / 100)}
                    className="w-16 studio-slider accent-[#38BDF8]"
                    aria-label="Track opacity"
                  />
                  <span className="text-[11px] font-mono text-slate-200 w-8 text-right tabular-nums">
                    {Math.round(currentOpacity * 100)}%
                  </span>
                </div>
              )}

              {/* Volume Control (Audio track OR visual track with audio) */}
              {showVolumeControl && (
                <div className="flex items-center gap-1.5 pl-2 border-l border-[#1B2332] shrink-0">
                  <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="range"
                    min={0}
                    max={isSelectedAudioTrack ? 200 : 100}
                    value={Math.round(currentVolume * 100)}
                    onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                    className="w-16 studio-slider accent-[#38BDF8]"
                    aria-label="Track volume"
                  />
                  <span className="text-[11px] font-mono text-slate-200 w-9 text-right tabular-nums">
                    {Math.round(currentVolume * 100)}%
                  </span>
                </div>
              )}

              {/* Delete Track Button (immediate delete, no confirmation popup, undoable) */}
              <div className="pl-2 border-l border-[#1B2332] shrink-0">
                <button
                  type="button"
                  onClick={() => handleDeleteSelectedTrack(selectedTrack.id)}
                  title={`Delete ${selectedTrack.name} and clips`}
                  className="w-7 h-7 flex items-center justify-center rounded text-rose-400 hover:text-rose-200 hover:bg-rose-950/40 border border-transparent hover:border-rose-800/40 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500 italic px-2">
              Select a track to adjust properties
            </div>
          )}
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
            const isSelected = track.id === selectedTrackId;

            return (
              <div
                key={track.id}
                onClick={() => setSelectedTrackId(track.id)}
                className={`${
                  isMobile ? 'h-[58px]' : 'h-[50px]'
                } px-3 border-b border-[#141A24] flex items-center gap-2.5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#121B2A] border-l-2 border-l-[#38BDF8]'
                    : 'bg-[#0B0E14] hover:bg-[#0E131C] border-l-2 border-l-transparent'
                }`}
                title={`Select ${track.name}`}
              >
                {/* Track-selection dot */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedTrackId(track.id);
                  }}
                  aria-label={`Select ${track.name}`}
                  className="p-0.5 rounded-full shrink-0 focus:outline-none"
                >
                  <span
                    className={`block w-2.5 h-2.5 rounded-full transition-all ${
                      isSelected
                        ? 'bg-[#38BDF8] ring-2 ring-[#38BDF8]/40 shadow-[0_0_8px_#38BDF8]'
                        : 'bg-[#2A3649] hover:bg-slate-400'
                    }`}
                  />
                </button>

                {/* Track name */}
                <span
                  className={`text-xs truncate transition-colors ${
                    isSelected ? 'text-white font-semibold' : 'text-slate-300'
                  }`}
                >
                  {track.name}
                </span>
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
              const isSelected = track.id === selectedTrackId;

              return (
                <div
                  key={track.id}
                  onClick={() => {
                    setSelectedTrackId(track.id);
                    onSelectClips([]);
                  }}
                  className={`${
                    isMobile ? 'h-[58px]' : 'h-[50px]'
                  } border-b border-[#141A24] relative ${
                    isSelected
                      ? 'bg-[#0B1320]'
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
