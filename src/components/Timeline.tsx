import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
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
  Sparkles,
  Eye,
  EyeOff,
} from 'lucide-react';
import { MediaAsset, TimelineClip, Track, TrackType, TimelineEffect } from '../types/studio';
import { formatTimecode } from '../utils/mediaProbe';
import { normalizeTrackCategory, sortTracksTopToBottom } from '../utils/trackPlacement';
import {
  attachClipLeftBoundary,
  computeVisualReleasePreview,
  detectTrackTransitionBoundaries,
  isVisualTrackType,
  roundTime3,
} from '../utils/timelineMagnetic';
import { getClipEffectiveAverageSpeed } from '../utils/speedCurve';
import { TransitionPopup, BoundaryTransitionData } from './TransitionPopup';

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
  transitions?: Record<string, BoundaryTransitionData>;
  selectedTransitionBoundary?: string | null;
  openPopupRequest?: { boundaryKey: string; nonce: number } | null;
  onSelectTransitionBoundary?: (boundaryKey: string | null) => void;
  onApplyTransition?: (boundaryKey: string, transition: BoundaryTransitionData) => void;
  onRemoveTransition?: (boundaryKey: string) => void;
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
  onImportFiles?: (
    files: FileList | File[],
    options?: { targetTrackId?: string; dropTime?: number }
  ) => void;
  onDropAssetOnTrack?: (
    assetId: string,
    targetTrackId: string,
    dropTime: number,
    bypassSnap?: boolean
  ) => void;
  onTransferClipToTrack?: (
    clipId: string,
    targetTrackId: string,
    intendedStartTime: number,
    bypassSnap?: boolean
  ) => void;
  onCommitClipRelease?: (
    clipId: string,
    targetTrackId: string,
    releasedStartTime: number,
    movedClipIds?: string[],
    pointerTimeSec?: number
  ) => void;
  onCompactTrack?: (trackId: string) => void;
  onTriggerImportMedia?: () => void;
  onOpenAudioStudio?: () => void;
  effects?: TimelineEffect[];
  selectedEffectId?: string | null;
  onSelectEffect?: (id: string | null) => void;
  onUpdateEffect?: (id: string, updater: (e: TimelineEffect) => TimelineEffect) => void;
  onDeleteEffect?: (id: string) => void;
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
  effects,
  selectedEffectId,
  onSelectEffect,
  onUpdateEffect,
  onDeleteEffect,
  snapEnabled,
  canUndo,
  canRedo,
  hasClipboard,
  isMobile = false,
  transitions,
  selectedTransitionBoundary,
  openPopupRequest,
  onSelectTransitionBoundary,
  onApplyTransition,
  onRemoveTransition,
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
  onDropAssetOnTrack,
  onTransferClipToTrack,
  onCommitClipRelease,
  onCompactTrack,
  onTriggerImportMedia,
  onOpenAudioStudio,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const trackRowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const markerButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const clipsRef = useRef(clips);
  clipsRef.current = clips;

  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(tracks[0]?.id ?? null);
  const [trackSettings, setTrackSettings] = useState<Record<string, { opacity?: number; volume?: number }>>({});
  const multiSelectMode = false;
  const [toolMode] = useState<TimelineToolMode>('select');

  // Drag and drop across tracks + transient reorder preview + magnetic snap guide state
  const [dragTargetTrackId, setDragTargetTrackId] = useState<string | null>(null);
  const [activeDragSourceTrackId, setActiveDragSourceTrackId] = useState<string | null>(null);
  const [activeSnapGuide, setActiveSnapGuide] = useState<{
    trackId: string;
    time: number;
    label?: string;
  } | null>(null);
  const [dragPreview, setDragPreview] = useState<{
    movedClipIds: string[];
    sourceTrackId: string;
    targetTrackId: string;
    deltaSec: number;
    visualGuideTime: number | null;
    insertIdx: number;
  } | null>(null);

  // Transition popup state
  const [activePopupBoundaryKey, setActivePopupBoundaryKey] = useState<string | null>(null);
  const [popupAnchorRect, setPopupAnchorRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!openPopupRequest) return;
    const btn = markerButtonRefs.current.get(openPopupRequest.boundaryKey);
    if (btn) {
      setPopupAnchorRect(btn.getBoundingClientRect());
    } else {
      setPopupAnchorRect(null);
    }
    setActivePopupBoundaryKey(openPopupRequest.boundaryKey);
  }, [openPopupRequest]);

  useEffect(() => {
    if (tracks.length === 0) {
      if (selectedTrackId !== null) setSelectedTrackId(null);
      return;
    }
    if (!selectedTrackId || !tracks.some((t) => t.id === selectedTrackId)) {
      const defaultTrack = orderedTracks.find((t) => t.type === 'video') ?? orderedTracks[0] ?? tracks[0];
      setSelectedTrackId(defaultTrack.id);
    }
  }, [tracks, selectedTrackId]);

  const maxClipEnd = clips.length > 0 ? Math.max(...clips.map((c) => c.startTime + c.duration)) : 20;
  const totalTimelineSec = Math.max(30, Math.ceil(maxClipEnd + 15));
  const timelineWidthPx = Math.max(640, totalTimelineSec * zoomPxPerSec);

  const orderedTracks = React.useMemo(() => sortTracksTopToBottom(tracks), [tracks]);
  const firstVideoTrackId = orderedTracks.find((t) => t.type === 'video')?.id;
  const isAudioTrackType = (t: TrackType) => normalizeTrackCategory(t) === 'audio';
  const trackRowHeightPx = isMobile ? 58 : 50;

  // Dynamic transition boundaries computed uniformly across every visual track
  const boundariesByTrack = React.useMemo(
    () => detectTrackTransitionBoundaries(orderedTracks, clips, transitions),
    [orderedTracks, clips, transitions]
  );

  // Resolve snap position on a track for drop or edge trimming
  const snapTimeToTrack = (
    raw: number,
    targetTrackId: string,
    clipDuration: number,
    ignoreClipId?: string,
    mode: 'drag' | 'drop' = 'drag'
  ) =>
    attachClipLeftBoundary({
      clips: clipsRef.current,
      tracks: orderedTracks,
      targetTrackId,
      intendedStartTime: raw,
      clipDuration,
      ignoreClipId,
      snapEnabled: true,
      zoomPxPerSec,
      mode,
    });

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

  const findTrackAtPointerY = (clientY: number, fallbackTrackIdx: number, dy: number): Track | undefined => {
    for (const t of orderedTracks) {
      const rowEl = trackRowRefs.current.get(t.id);
      if (!rowEl) continue;
      const rect = rowEl.getBoundingClientRect();
      if (clientY >= rect.top && clientY <= rect.bottom) {
        return t;
      }
    }
    const trackStep = Math.round(dy / trackRowHeightPx);
    const targetIdx = Math.max(0, Math.min(orderedTracks.length - 1, fallbackTrackIdx + trackStep));
    return orderedTracks[targetIdx];
  };

  const startClipDrag = (e: React.PointerEvent, clip: TimelineClip, track: Track) => {
    if (track.locked) return;
    e.stopPropagation();

    if (toolMode === 'razor' && onSplitClipAtTime) {
      const laneRect = e.currentTarget.parentElement!.getBoundingClientRect();
      const clickSec = (e.clientX - laneRect.left) / zoomPxPerSec;
      onSplitClipAtTime(clip.id, clickSec);
      return;
    }

    setSelectedTrackId(track.id);
    let nextSelectedIds: string[];
    if (e.shiftKey || e.metaKey || e.ctrlKey || multiSelectMode) {
      if (selectedClipIds.includes(clip.id)) {
        nextSelectedIds = selectedClipIds.filter((id) => id !== clip.id);
      } else {
        nextSelectedIds = [...selectedClipIds, clip.id];
      }
      onSelectClips(nextSelectedIds);
    } else if (!selectedClipIds.includes(clip.id)) {
      nextSelectedIds = [clip.id];
      onSelectClips(nextSelectedIds);
    } else {
      nextSelectedIds = selectedClipIds;
    }

    const origStart = clip.startTime;
    const origTrackId = clip.trackId;
    const origTrackIdx = orderedTracks.findIndex((t) => t.id === origTrackId);

    // Preserve internal timeline order for multi-selected clips on this track
    const groupCandidates = clipsRef.current
      .filter((c) => nextSelectedIds.includes(c.id) && c.trackId === origTrackId)
      .slice()
      .sort((a, b) => a.startTime - b.startTime || a.id.localeCompare(b.id));
    const movedClipsOnTrack = groupCandidates.length > 0 ? groupCandidates : [clip];
    const movedClipIds = movedClipsOnTrack.map((c) => c.id);
    const minOrigStart = Math.min(...movedClipsOnTrack.map((c) => c.startTime));

    const startX = e.clientX;
    const startY = e.clientY;
    const initialLaneEl = e.currentTarget.parentElement as HTMLElement | null;
    const initialLaneLeft = initialLaneEl ? initialLaneEl.getBoundingClientRect().left : startX;
    const pointerStartSec = Math.max(0, (startX - initialLaneLeft) / zoomPxPerSec);

    setActiveDragSourceTrackId(track.id);

    let latestTargetTrackId = origTrackId;
    let latestIntendedStart = origStart;
    let latestPointerSec = pointerStartSec;
    let didDrag = false;
    let finished = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) didDrag = true;
      const rawDt = dx / zoomPxPerSec;
      const deltaSec = Math.max(-minOrigStart, rawDt);

      const candidate = findTrackAtPointerY(ev.clientY, origTrackIdx, dy);
      let nextTrackId = origTrackId;
      if (
        candidate &&
        !candidate.locked &&
        isAudioTrackType(track.type) === isAudioTrackType(candidate.type)
      ) {
        nextTrackId = candidate.id;
        setDragTargetTrackId(candidate.id !== origTrackId ? candidate.id : null);
      } else {
        setDragTargetTrackId(null);
      }

      const rawIntended = Math.max(0, roundTime3(origStart + deltaSec));
      const targetLaneEl = trackRowRefs.current.get(nextTrackId)?.lastElementChild as HTMLElement | null;
      const pointerTimeSec = targetLaneEl
        ? Math.max(0, roundTime3((ev.clientX - targetLaneEl.getBoundingClientRect().left) / zoomPxPerSec))
        : Math.max(0, roundTime3(pointerStartSec + rawDt));

      latestTargetTrackId = nextTrackId;
      latestIntendedStart = rawIntended;
      latestPointerSec = pointerTimeSec;

      // Update transient visual drag feedback ONLY — never mutate permanent project state until release
      if (!isAudioTrackType(track.type)) {
        const preview = computeVisualReleasePreview({
          clips: clipsRef.current,
          tracks: orderedTracks,
          movedClipId: clip.id,
          movedClipIds,
          targetTrackId: nextTrackId,
          releasedStartTime: rawIntended,
          pointerTimeSec,
        });
        setDragPreview({
          movedClipIds,
          sourceTrackId: origTrackId,
          targetTrackId: nextTrackId,
          deltaSec,
          visualGuideTime: preview.visualGuideTime,
          insertIdx: preview.insertIdx,
        });
        if (preview.visualGuideTime !== null) {
          setActiveSnapGuide({
            trackId: nextTrackId,
            time: preview.visualGuideTime,
            label: preview.insertIdx === 0 ? '00:00 · 1st' : 'Insert',
          });
        } else {
          setActiveSnapGuide(null);
        }
      } else {
        setDragPreview({
          movedClipIds,
          sourceTrackId: origTrackId,
          targetTrackId: nextTrackId,
          deltaSec,
          visualGuideTime: null,
          insertIdx: 0,
        });
        setActiveSnapGuide(null);
      }
    };

    const finishDrag = (commit: boolean) => {
      if (finished) return;
      finished = true;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onCancel);
      setDragPreview(null);
      setDragTargetTrackId(null);
      setActiveDragSourceTrackId(null);
      setActiveSnapGuide(null);

      if (!commit || (!didDrag && latestTargetTrackId === origTrackId)) {
        return;
      }

      if (onCommitClipRelease) {
        onCommitClipRelease(
          clip.id,
          latestTargetTrackId,
          latestIntendedStart,
          movedClipIds,
          latestPointerSec
        );
      } else if (latestTargetTrackId !== origTrackId && onTransferClipToTrack) {
        onTransferClipToTrack(clip.id, latestTargetTrackId, latestIntendedStart, false);
      }
    };

    const onUp = () => finishDrag(true);
    const onCancel = () => finishDrag(false);

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onCancel);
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
        const snap = snapTimeToTrack(
          origStart + clampedDt,
          clip.trackId,
          origDuration - clampedDt,
          clip.id,
          'drag'
        );
        const nextStart = snap.startTime;
        const appliedDt = nextStart - origStart;
        const nextDur = Math.max(0.25, origDuration - appliedDt);
        const nextSrcIn = Math.max(0, origSourceIn + appliedDt * clip.speed);
        if (snap.snapGuideTime !== null) {
          setActiveSnapGuide({ trackId: clip.trackId, time: snap.snapGuideTime });
        } else {
          setActiveSnapGuide(null);
        }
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
        const snap = snapTimeToTrack(rawEnd, clip.trackId, 0, clip.id, 'drag');
        const snappedEnd = snap.startTime;
        const nextDur = Math.max(0.25, Math.min(maxTimelineDur, snappedEnd - origStart));
        const nextSrcOut = Math.min(maxSourceDur, origSourceIn + nextDur * clip.speed);
        if (snap.snapGuideTime !== null) {
          setActiveSnapGuide({ trackId: clip.trackId, time: snap.snapGuideTime });
        } else {
          setActiveSnapGuide(null);
        }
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
      setActiveSnapGuide(null);
      if (onCompactTrack) {
        onCompactTrack(clip.trackId);
      } else {
        onUpdateClip(clip.id, (c) => ({ ...c }), true);
      }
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

  // Selected Track & Contextual Clip Calculation
  const explicitSelectedTrack = orderedTracks.find((t) => t.id === selectedTrackId) ?? null;
  const clipTrack = selectedClip
    ? orderedTracks.find((t) => t.id === selectedClip.trackId) ?? null
    : null;
  const selectedTrack = clipTrack ?? explicitSelectedTrack;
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

  const isSelectedClipAudio = Boolean(
    selectedClip && (selectedAsset?.type === 'audio' || isSelectedAudioTrack)
  );
  const isSelectedClipImage = Boolean(selectedClip && selectedAsset?.type === 'image');

  const showOpacityControl = selectedClip
    ? !isSelectedClipAudio
    : Boolean(selectedTrack && !isSelectedAudioTrack);
  const showVolumeControl = selectedClip
    ? isSelectedClipAudio || !isSelectedClipImage
    : Boolean(selectedTrack && (isSelectedAudioTrack || !isPureImageTrack));

  // Opacity: prefer selected clip when active, else track setting / first clip / 1.0
  const currentOpacity = selectedClip
    ? (selectedClip.transform.opacity ?? 1.0)
    : (selectedTrack && trackSettings[selectedTrack.id]?.opacity !== undefined)
    ? trackSettings[selectedTrack.id]!.opacity!
    : (selectedTrack?.opacity !== undefined)
    ? selectedTrack.opacity
    : (selectedTrackClips[0]?.transform.opacity !== undefined)
    ? selectedTrackClips[0].transform.opacity
    : 1.0;

  // Volume: prefer selected clip when active, else track setting / first clip / 1.0
  const currentVolume = selectedClip
    ? (selectedClip.volume ?? 1.0)
    : (selectedTrack && trackSettings[selectedTrack.id]?.volume !== undefined)
    ? trackSettings[selectedTrack.id]!.volume!
    : (selectedTrack?.volume !== undefined)
    ? selectedTrack.volume
    : (selectedTrackClips[0]?.volume !== undefined)
    ? selectedTrackClips[0].volume
    : 1.0;

  const handleOpacityChange = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    if (selectedClip && onUpdateClip) {
      onUpdateClip(
        selectedClip.id,
        (old) => ({
          ...old,
          transform: { ...old.transform, opacity: clamped },
        }),
        true
      );
      return;
    }
    if (!selectedTrack) return;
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
    const maxVal = (selectedClip ? isSelectedClipAudio : isSelectedAudioTrack) ? 2 : 1;
    const clamped = Math.max(0, Math.min(maxVal, val));
    if (selectedClip && onUpdateClip) {
      onUpdateClip(
        selectedClip.id,
        (old) => ({
          ...old,
          volume: clamped,
        }),
        true
      );
      return;
    }
    if (!selectedTrack) return;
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

  const activeBoundaryInfo = React.useMemo(() => {
    if (!activePopupBoundaryKey) return null;
    const parts = activePopupBoundaryKey.split(':');
    if (parts.length < 3) return null;
    const [trackId, leftId, rightId] = parts;
    const track = tracks.find((t) => t.id === trackId);
    const leftClip = clips.find((c) => c.id === leftId);
    const rightClip = clips.find((c) => c.id === rightId);
    if (!track || !leftClip || !rightClip) return null;
    return { trackId, track, leftClip, rightClip };
  }, [activePopupBoundaryKey, tracks, clips]);

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 overflow-hidden bg-[#090C11] border-t border-[#18202D] select-none">
      {/* Hidden file inputs for Add Media (+) and Add Audio (+) */}
      <input
        ref={mediaInputRef}
        type="file"
        multiple
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            if (onImportFiles) {
              const visualTarget =
                selectedTrack && isVisualTrackType(selectedTrack.type) && !selectedTrack.locked
                  ? selectedTrack.id
                  : undefined;
              onImportFiles(
                e.target.files,
                visualTarget ? { targetTrackId: visualTarget, dropTime: currentTime } : undefined
              );
            } else if (onTriggerImportMedia) {
              onTriggerImportMedia();
            }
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

      {/* Horizontal Demarcation Toolbar */}
      <div className="min-h-[42px] shrink-0 flex items-center gap-2 px-3 border-b border-[#161D2A] bg-[#0D1118] overflow-x-auto timeline-scrollbars">
        {/* 1. Split | 2. Undo | 3. Redo | 4. Delete */}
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

          {/* 4. Delete (moved immediately after Redo) */}
          <button
            type="button"
            disabled={!hasSelection && !selectedTrack}
            onClick={() => {
              if (hasSelection) {
                onDeleteSelected();
              } else if (selectedTrack) {
                handleDeleteSelectedTrack(selectedTrack.id);
              }
            }}
            title={
              hasSelection
                ? 'Delete selected clip(s) (Del)'
                : selectedTrack
                ? `Delete ${selectedTrack.name} and clips`
                : 'Select a clip or track to delete'
            }
            aria-label="Delete"
            className="w-7 h-7 flex items-center justify-center rounded text-rose-400 hover:text-rose-200 hover:bg-rose-950/40 border border-transparent hover:border-rose-800/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 5. Opacity & 6. Volume (Contextual adjustment controls) */}
        {(showOpacityControl || showVolumeControl) && (
          <div className="flex items-center gap-2.5 pl-2 border-l border-[#1E2635] shrink-0">
            {showOpacityControl && (
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] text-slate-400">Opacity</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(currentOpacity * 100)}
                  onChange={(e) => handleOpacityChange(Number(e.target.value) / 100)}
                  className="w-16 studio-slider accent-[#38BDF8]"
                  aria-label="Opacity"
                />
                <span className="text-[11px] font-mono text-slate-200 w-8 text-right tabular-nums">
                  {Math.round(currentOpacity * 100)}%
                </span>
              </div>
            )}

            {showVolumeControl && (
              <div
                className={`flex items-center gap-1.5 shrink-0 ${
                  showOpacityControl ? 'pl-2 border-l border-[#1B2332]' : ''
                }`}
              >
                <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={(selectedClip ? isSelectedClipAudio : isSelectedAudioTrack) ? 200 : 100}
                  value={Math.round(currentVolume * 100)}
                  onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                  className="w-16 studio-slider accent-[#38BDF8]"
                  aria-label="Volume"
                />
                <span className="text-[11px] font-mono text-slate-200 w-9 text-right tabular-nums">
                  {Math.round(currentVolume * 100)}%
                </span>
              </div>
            )}
          </div>
        )}

        {/* Right Group: Zoom | 7. Add Media | 8. Add Audio | 9. Selected-Track Indicator */}
        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          {/* Timeline Zoom Out / In (preserved cleanly) */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-[#1E2635] shrink-0">
            <button
              type="button"
              title="Timeline Zoom Out"
              onClick={() => onZoomChange(Math.max(15, zoomPxPerSec - 15))}
              className="w-7 h-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-[#192231] transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Timeline Zoom In"
              onClick={() => onZoomChange(Math.min(160, zoomPxPerSec + 15))}
              className="w-7 h-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-[#192231] transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 7. Add Media */}
          <button
            type="button"
            title={
              selectedTrack && isVisualTrackType(selectedTrack.type)
                ? `Add Media to ${selectedTrack.name}`
                : 'Add Media (Video / Images)'
            }
            onClick={() => mediaInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#131A26] hover:bg-[#1B2536] border border-[#212C3E] text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Add Media</span>
          </button>

          {/* 8. Add Audio */}
          <button
            type="button"
            title="Add Audio"
            onClick={() => audioInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#131A26] hover:bg-[#1B2536] border border-[#212C3E] text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-cyan-400" />
            <span>Add Audio</span>
          </button>

          {/* 9. Legitimate Selected-Track Indicator (blue dot + dynamic track name, far right after Add Audio) */}
          {selectedTrack ? (
            <div
              data-selected-track-indicator="true"
              className="flex items-center gap-2 pl-2.5 ml-1 border-l border-[#1E2635] shrink-0"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] ring-2 ring-[#38BDF8]/40 shadow-[0_0_8px_#38BDF8]" />
              <span className="text-xs font-semibold text-white truncate max-w-[130px]">
                {selectedTrack.name}
              </span>
            </div>
          ) : (
            <div className="text-xs text-slate-500 italic pl-2.5 ml-1 border-l border-[#1E2635] shrink-0 whitespace-nowrap">
              No track selected
            </div>
          )}
        </div>
      </div>

      {/* Multitrack Timeline Unified Body */}
      <div
        ref={scrollContainerRef}
        data-timeline-scroll-container="true"
        className="flex-1 min-h-0 min-w-0 overflow-auto overscroll-contain touch-pan-x touch-pan-y timeline-scrollbars relative bg-[#07090D] select-none"
      >
        <div
          style={{ width: `${timelineWidthPx + (isMobile ? 128 : 176)}px` }}
          className="min-h-full flex flex-col relative"
        >
          {/* Time Ruler Row */}
          <div className="sticky top-0 z-40 shrink-0 flex h-6 border-b border-[#18202D] bg-[#0D1118]">
            {/* Top-left Timecode & Track count sticky header */}
            <div
              className={`${
                isMobile ? 'w-32' : 'w-44'
              } shrink-0 sticky left-0 z-50 border-r border-[#18202D] bg-[#0D1118] px-2.5 flex items-center justify-between text-[11px] font-mono text-slate-300 tabular-nums shadow-sm`}
            >
              <span>{formatTimecode(currentTime)}</span>
              <span className="text-[10px] font-sans text-slate-500">
                {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
              </span>
            </div>

            {/* Time Ruler Ticks Lane */}
            <div
              onPointerDown={handleRulerPointerDown}
              style={{ width: `${timelineWidthPx}px` }}
              className="relative h-6 cursor-ew-resize shrink-0 bg-[#0D1118]"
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
          </div>

          {/* Unified Track Rows (Top-to-Bottom: Overlay N..1 -> Main Track -> Audio) */}
          <div className="flex-1 relative flex flex-col pb-3">
            {orderedTracks.map((track, trackIdx) => {
              const rowClips = clips
                .filter((c) => c.trackId === track.id)
                .slice()
                .sort((a, b) => a.startTime - b.startTime || a.id.localeCompare(b.id));
              const category = normalizeTrackCategory(track.type);
              const isAudio = category === 'audio';
              const isFirstAudio =
                isAudio &&
                (trackIdx === 0 || normalizeTrackCategory(orderedTracks[trackIdx - 1].type) !== 'audio');
              const isMainVideo = category === 'video' && track.id === firstVideoTrackId;
              const isSelected = track.id === selectedTrackId;
              const isDropTarget =
                dragTargetTrackId === track.id && dragTargetTrackId !== activeDragSourceTrackId;
              const boundaries = boundariesByTrack[track.id] ?? [];

              return (
                <React.Fragment key={track.id}>
                  {/* Dedicated Effects Lane rendered above Audio tracks */}
                  {isFirstAudio && (
                    <div className="flex shrink-0 border-b border-[#141A24] bg-[#070A10] h-[44px] relative">
                      <div
                        className={`${
                          isMobile ? 'w-32' : 'w-44'
                        } shrink-0 sticky left-0 z-20 border-r border-[#18202D] px-3 flex items-center justify-between bg-[#080C14] text-[11px] font-semibold text-[#38BDF8] select-none`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Sparkles className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                          <span className="truncate">Effects Lane</span>
                        </div>
                        {(effects?.length ?? 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#101A2B] text-[#7DD3FC] text-[10px] font-mono shrink-0">
                            {effects!.length}
                          </span>
                        )}
                      </div>

                      <div style={{ width: `${timelineWidthPx}px` }} className="relative h-full shrink-0 bg-[#070A0F]">
                        {effects?.map((eff) => {
                          const isSelected = selectedEffectId === eff.id;
                          const leftPx = eff.startTime * zoomPxPerSec;
                          const widthPx = Math.max(48, eff.duration * zoomPxPerSec);
                          const targetTrackObj = tracks.find((t) => t.id === eff.targetTrackId);
                          const targetName = targetTrackObj?.name ?? 'Main Track';

                          return (
                            <div
                              key={eff.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectEffect?.(eff.id);
                              }}
                              style={{
                                left: `${leftPx}px`,
                                width: `${widthPx}px`,
                              }}
                              className={`absolute top-1 bottom-1 rounded-md px-2 flex items-center justify-between text-xs cursor-pointer select-none border transition-all ${
                                isSelected
                                  ? 'bg-[#0E2038] border-[#38BDF8] text-white shadow-lg shadow-[#0284C7]/20 ring-1 ring-[#38BDF8]'
                                  : eff.enabled
                                  ? 'bg-[#0A1424] border-[#1D304D] text-slate-200 hover:border-[#2D4A77]'
                                  : 'bg-[#090D14] border-[#161F2E] text-slate-500 opacity-60'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0 flex-1 mr-1">
                                <Sparkles className="w-3 h-3 text-[#38BDF8] shrink-0" />
                                <span className="font-medium text-[11px] truncate">{eff.name}</span>
                                <span className="text-[9px] px-1 py-0.5 rounded bg-[#111B2B] text-[#7DD3FC] font-mono shrink-0">
                                  {targetName}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateEffect?.(eff.id, (e) => ({ ...e, enabled: !e.enabled }))
                                  }
                                  title={eff.enabled ? 'Disable effect' : 'Enable effect'}
                                  className="p-0.5 text-slate-400 hover:text-white"
                                >
                                  {eff.enabled ? (
                                    <Eye className="w-3 h-3 text-[#38BDF8]" />
                                  ) : (
                                    <EyeOff className="w-3 h-3 text-slate-500" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteEffect?.(eff.id)}
                                  title="Delete effect"
                                  className="p-0.5 text-slate-400 hover:text-rose-400"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Subtle Audio Demarcation divider if entering audio tracks */}
                  {isFirstAudio && (
                    <div className="flex shrink-0 border-b border-[#18202D] bg-[#0A0D15] h-5">
                      <div
                        className={`${
                          isMobile ? 'w-32' : 'w-44'
                        } shrink-0 sticky left-0 z-20 px-3 flex items-center gap-1.5 text-[10px] uppercase font-mono tracking-wider text-slate-400 bg-[#0A0D15] border-r border-[#18202D]`}
                      >
                        <Music className="w-3 h-3 text-[#38BDF8]" />
                        <span>Audio Tracks</span>
                      </div>
                      <div style={{ width: `${timelineWidthPx}px` }} className="shrink-0 bg-[#090C12]" />
                    </div>
                  )}

                  {/* Single Unified Track Row (Header + Clip Lane in one lockstep row) */}
                  <div
                    ref={(el) => {
                      if (el) trackRowRefs.current.set(track.id, el);
                      else trackRowRefs.current.delete(track.id);
                    }}
                    data-track-id={track.id}
                    className={`flex shrink-0 border-b border-[#141A24] relative ${
                      isMobile ? 'h-[58px]' : 'h-[50px]'
                    }`}
                  >
                    {/* Sticky Track Header Cell */}
                    <div
                      onClick={() => setSelectedTrackId(track.id)}
                      className={`${
                        isMobile ? 'w-32' : 'w-44'
                      } shrink-0 sticky left-0 z-20 border-r border-[#18202D] px-3 flex items-center gap-2.5 cursor-pointer transition-colors ${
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

                    {/* Track Clip Lane */}
                    <div
                      style={{ width: `${timelineWidthPx}px` }}
                      onClick={() => {
                        setSelectedTrackId(track.id);
                        onSelectClips([]);
                        onSelectTransitionBoundary?.(null);
                      }}
                      onDragOver={(e) => {
                        if (track.locked) return;
                        const hasAssetDrag = e.dataTransfer.types.includes('application/x-framine-asset-id');
                        const hasFileDrag = e.dataTransfer.types.includes('Files');
                        if (!hasAssetDrag && !hasFileDrag) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'copy';
                        setDragTargetTrackId(track.id);
                        const rect = e.currentTarget.getBoundingClientRect();
                        const hoverSec = Math.max(0, (e.clientX - rect.left) / zoomPxPerSec);
                        const snap = snapTimeToTrack(hoverSec, track.id, 5, undefined, 'drop');
                        if (snap.snapGuideTime !== null) {
                          setActiveSnapGuide({ trackId: track.id, time: snap.snapGuideTime });
                        } else {
                          setActiveSnapGuide(null);
                        }
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                          setDragTargetTrackId((prev) => (prev === track.id ? null : prev));
                          setActiveSnapGuide((prev) => (prev?.trackId === track.id ? null : prev));
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragTargetTrackId(null);
                        setActiveSnapGuide(null);
                        if (track.locked) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const dropSec = Math.max(0, (e.clientX - rect.left) / zoomPxPerSec);
                        const assetId = e.dataTransfer.getData('application/x-framine-asset-id');
                        if (assetId && onDropAssetOnTrack) {
                          onDropAssetOnTrack(assetId, track.id, dropSec, false);
                          setSelectedTrackId(track.id);
                        } else if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && onImportFiles) {
                          onImportFiles(e.dataTransfer.files, {
                            targetTrackId: track.id,
                            dropTime: dropSec,
                          });
                          setSelectedTrackId(track.id);
                        }
                      }}
                      className={`relative shrink-0 transition-colors ${
                        isDropTarget
                          ? 'bg-[#0B1D35] ring-2 ring-[#38BDF8] shadow-[inset_0_0_16px_rgba(56,189,248,0.3)]'
                          : isSelected
                          ? 'bg-[#0B1320]'
                          : isAudio
                          ? 'bg-[#080B10]'
                          : 'bg-[#07090D]'
                      }`}
                    >
                      {/* Target Track Drop Highlight Badge */}
                      {isDropTarget && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20 bg-[#0A1A2F]/60">
                          <span className="px-3 py-1 rounded-md bg-[#1D9BF0] text-[#040810] text-xs font-bold shadow-lg">
                            Drop on {track.name}
                          </span>
                        </div>
                      )}

                      {/* Magnetic Snapping / Insertion Guide Line during Drag/Trim/Drop */}
                      {activeSnapGuide && activeSnapGuide.trackId === track.id && (
                        <div
                          style={{ left: `${activeSnapGuide.time * zoomPxPerSec}px` }}
                          className="absolute top-0 bottom-0 w-[3px] -translate-x-1/2 bg-[#38BDF8] shadow-[0_0_12px_#38BDF8] z-40 pointer-events-none"
                        >
                          <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-[#38BDF8] shadow-[0_0_6px_#38BDF8]" />
                          <span className="absolute -top-0.5 left-2 px-1.5 py-0.5 rounded bg-[#0C1D33] border border-[#38BDF8]/80 text-[9px] font-mono font-semibold text-[#BAE6FD] whitespace-nowrap shadow">
                            {activeSnapGuide.label ?? `${activeSnapGuide.time.toFixed(2)}s`}
                          </span>
                        </div>
                      )}

                      {/* Original slot outlines for dragged clip(s) on source track */}
                      {dragPreview &&
                        dragPreview.sourceTrackId === track.id &&
                        rowClips
                          .filter((c) => dragPreview.movedClipIds.includes(c.id))
                          .map((c) => (
                            <div
                              key={`ghost-${c.id}`}
                              style={{
                                left: `${c.startTime * zoomPxPerSec}px`,
                                width: `${Math.max(24, c.duration * zoomPxPerSec)}px`,
                              }}
                              className="absolute top-1 bottom-1 rounded border border-dashed border-[#38BDF8]/40 bg-[#38BDF8]/5 pointer-events-none"
                            />
                          ))}

                      {/* Stationary Clips + Floating Drag Preview Clips */}
                      {(() => {
                        const movedSet = dragPreview ? new Set(dragPreview.movedClipIds) : null;
                        const stationary = movedSet
                          ? rowClips.filter((c) => !movedSet.has(c.id))
                          : rowClips;
                        const floating =
                          dragPreview && dragPreview.targetTrackId === track.id
                            ? clips
                                .filter((c) => movedSet!.has(c.id))
                                .slice()
                                .sort((a, b) => a.startTime - b.startTime || a.id.localeCompare(b.id))
                                .map((c) => ({
                                  clip: c,
                                  displayStart: Math.max(0, roundTime3(c.startTime + dragPreview.deltaSec)),
                                  isFloating: true,
                                }))
                            : [];
                        const renderEntries = [
                          ...stationary.map((c) => ({
                            clip: c,
                            displayStart: c.startTime,
                            isFloating: false,
                          })),
                          ...floating,
                        ];

                        return renderEntries.map(({ clip, displayStart, isFloating }) => {
                          const asset = assets.find((a) => a.id === clip.assetId);
                          const isSelected = selectedClipIds.includes(clip.id);
                          const leftPx = displayStart * zoomPxPerSec;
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
                              key={isFloating ? `drag-${clip.id}` : clip.id}
                              style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                              onPointerDown={isFloating ? undefined : (e) => startClipDrag(e, clip, track)}
                              onClick={(e) => e.stopPropagation()}
                              className={`absolute top-1 bottom-1 rounded border overflow-hidden flex items-center transition-colors ${
                                isFloating
                                  ? 'cursor-grabbing ring-2 ring-[#38BDF8] border-[#7DD3FC] opacity-95 shadow-[0_8px_24px_rgba(0,0,0,0.7)] z-30 pointer-events-none'
                                  : toolMode === 'razor'
                                  ? 'cursor-crosshair'
                                  : 'cursor-grab active:cursor-grabbing'
                              } ${baseColor} ${
                                !isFloating && isSelected
                                  ? 'ring-1 ring-[#38BDF8] border-[#7DD3FC] z-10'
                                  : !isFloating
                                  ? 'hover:border-[#38BDF8]/70'
                                  : ''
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
                                  {clip.speedMode === 'curve'
                                    ? ` · Curve ${getClipEffectiveAverageSpeed(clip).toFixed(2)}×`
                                    : clip.speed !== 1
                                    ? ` · ${clip.speed.toFixed(2)}×`
                                    : ''}
                                  {clip.muted ? ' · Muted' : ''}
                                </div>
                              </div>

                              {!isFloating && (
                                <>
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
                                </>
                              )}
                            </div>
                          );
                        });
                      })()}

                      {/* Transition Markers between adjacent visual clips */}
                      {!isAudio &&
                        boundaries
                          .filter(
                            (b) =>
                              !dragPreview ||
                              (!dragPreview.movedClipIds.includes(b.leftClip.id) &&
                                !dragPreview.movedClipIds.includes(b.rightClip.id))
                          )
                          .map((b) => {
                          const isSelectedMarker = selectedTransitionBoundary === b.key;
                          return (
                            <div
                              key={b.key}
                              style={{ left: `${b.boundaryTime * zoomPxPerSec}px` }}
                              className="absolute top-0 bottom-0 z-30 -translate-x-1/2 flex items-center justify-center pointer-events-auto"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {/* Long vertical line extending through the track area */}
                              <div
                                className={`absolute top-0 bottom-0 w-[2px] pointer-events-none transition-colors ${
                                  b.hasTransition
                                    ? 'bg-[#FACC15] shadow-[0_0_8px_#FACC15]'
                                    : isSelectedMarker
                                    ? 'bg-[#38BDF8] shadow-[0_0_6px_#38BDF8]'
                                    : 'bg-white/80 shadow-[0_0_4px_rgba(255,255,255,0.4)]'
                                }`}
                              />

                              {/* Noticeably wide Center Plus (+) Button */}
                              <button
                                ref={(el) => {
                                  if (el) markerButtonRefs.current.set(b.key, el);
                                  else markerButtonRefs.current.delete(b.key);
                                }}
                                type="button"
                                data-boundary-key={b.key}
                                title={
                                  b.hasTransition
                                    ? `Active Transition: ${b.transitionData?.transitionId} (Click to adjust controls; double-click to replace)`
                                    : 'Add Transition between clips'
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectTransitionBoundary?.(b.key);
                                  if (b.hasTransition) {
                                    // Clicking active yellow marker focuses TransitionControls in the editing panel
                                    setActivePopupBoundaryKey(null);
                                  } else {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    setPopupAnchorRect(rect);
                                    setActivePopupBoundaryKey(b.key);
                                  }
                                }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  onSelectTransitionBoundary?.(b.key);
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setPopupAnchorRect(rect);
                                  setActivePopupBoundaryKey(b.key);
                                }}
                                className={`relative z-10 w-7 h-5 rounded px-1 flex items-center justify-center font-bold text-xs transition-all shadow-md ${
                                  b.hasTransition
                                    ? 'bg-[#FACC15] text-[#0A0E17] border border-[#FEF08A] hover:bg-yellow-300 shadow-[0_0_10px_rgba(250,204,21,0.8)] scale-105 hover:scale-115'
                                    : isSelectedMarker
                                    ? 'bg-[#38BDF8] text-[#050B14] border border-[#7DD3FC] hover:scale-110 shadow-[0_0_8px_#38BDF8]'
                                    : 'bg-[#0B0E17] text-white border border-white hover:bg-white hover:text-black hover:scale-110'
                                }`}
                              >
                                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </React.Fragment>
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

            {/* Playhead spanning ruler and all track lanes */}
            <div
              style={{
                left: `${(isMobile ? 128 : 176) + currentTime * zoomPxPerSec}px`,
              }}
              className="absolute top-0 bottom-0 w-px bg-[#38BDF8] z-30 pointer-events-none"
            >
              <div className="w-2.5 h-2.5 -ml-[4.5px] bg-[#38BDF8] rotate-45 rounded-[1px] shadow-[0_0_8px_#38BDF8]" />
            </div>
          </div>
        </div>
      </div>

      {/* Transition Selection Popup */}
      {activePopupBoundaryKey && activeBoundaryInfo && (
        <TransitionPopup
          boundaryKey={activePopupBoundaryKey}
          trackId={activeBoundaryInfo.trackId}
          leftClipName={activeBoundaryInfo.leftClip.name}
          rightClipName={activeBoundaryInfo.rightClip.name}
          existingTransition={transitions?.[activePopupBoundaryKey]}
          anchorRect={popupAnchorRect}
          onApplyTransition={(key, trans) => {
            onApplyTransition?.(key, trans);
            setActivePopupBoundaryKey(null);
            onSelectTransitionBoundary?.(key);
          }}
          onRemoveTransition={(key) => {
            onRemoveTransition?.(key);
            setActivePopupBoundaryKey(null);
            onSelectTransitionBoundary?.(null);
          }}
          onClose={() => setActivePopupBoundaryKey(null)}
        />
      )}
    </div>
  );
};
