import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Film,
  FolderOpen,
  Mic,
  PanelLeftOpen,
  PanelRightOpen,
  Redo2,
  Scissors,
  Sliders,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import {
  ColorAdjustments,
  MediaAsset,
  ProjectCanvas,
  ServerCapabilities,
  StudioProject,
  TimelineClip,
  Track,
  TrackType,
} from './types/studio';
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_BG_REMOVAL,
  DEFAULT_TRANSFORM,
} from './utils/presets';
import {
  clearAutosaveSnapshot,
  createBlankProject,
  deleteProjectFromDB,
  listProjectsFromDB,
  loadAutosaveSnapshot,
  loadMediaBlobFromDB,
  loadProjectFromDB,
  saveAutosaveSnapshot,
  saveMediaBlobToDB,
  saveProjectToDB,
} from './utils/storage';
import { formatBytes, probeMediaFile } from './utils/mediaProbe';
import {
  createAutoTrack,
  ensureMainAndPrimaryOverlay,
  inferCanvasFromVisualAsset,
  normalizeLoadedProject,
  normalizeTrackCategory,
  placeAssetAtTrackPosition,
  placeExistingAssetOnTimeline,
  placeImportedAssetsOnProject,
  sortTracksTopToBottom,
} from './utils/trackPlacement';
import {
  compactVisualTrackClips,
  deleteClipsWithRipple,
  pruneStaleTransitions,
  resolveTrackOverlapsAfterPlacement,
  roundTime3,
  snapVisualClipOnRelease,
  transferClipBetweenTracks,
} from './utils/timelineMagnetic';
import {
  SpeedOperationPayload,
  applySpeedOperationToProject,
  clampSpeed,
  getClipInstantSpeedAtTimelineTime,
  getClipSourceTimeAtTimelineTime,
} from './utils/speedCurve';
import { LoadedMediaMap, getClipEnvelopeGain } from './engine/compositor';
import { computeTimelineDuration, triggerBlobDownload } from './engine/exporter';
import { MediaLibraryPanel } from './components/MediaLibraryPanel';
import { PreviewQuality, VideoPreview } from './components/VideoPreview';
import { InspectorPanel, InspectorTab } from './components/InspectorPanel';
import { Timeline } from './components/Timeline';
import { CanvasAspectModal } from './components/CanvasAspectModal';
import { ProjectsModal } from './components/ProjectsModal';
import { AudioStudioModal } from './components/AudioStudioModal';
import { EnhanceStudioModal } from './components/EnhanceStudioModal';
import { ExportStudioModal } from './components/ExportStudioModal';
import { FramineHeaderBrand } from './components/FramineBrandMark';
import { FramineLandingHero } from './components/FramineLandingHero';
import { DesktopWorkspace } from './components/DesktopWorkspace';

type MobileSheet = 'none' | 'media' | 'inspector' | 'audio' | 'projects';
type AppView = 'home' | 'studio';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() =>
    typeof window !== 'undefined' && window.location.hash === '#studio' ? 'studio' : 'home'
  );
  const [project, setProject] = useState<StudioProject>(() => createBlankProject());
  const [savedProjects, setSavedProjects] = useState<StudioProject[]>([]);
  const [recoveryCandidate, setRecoveryCandidate] = useState<{
    project: StudioProject;
    savedAt: number;
  } | null>(null);

  const [historyPast, setHistoryPast] = useState<StudioProject[]>([]);
  const [historyFuture, setHistoryFuture] = useState<StudioProject[]>([]);
  const [clipboardClips, setClipboardClips] = useState<TimelineClip[]>([]);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedClipIds, setSelectedClipIds] = useState<string[]>([]);
  const [zoomPxPerSec, setZoomPxPerSec] = useState(60);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [previewQuality, setPreviewQuality] = useState<PreviewQuality>('full');

  // Desktop workspace layout panels & timeline height (prioritizes large preview monitor)
  const [leftPanelCollapsed, setLeftPanelCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 && window.innerWidth < 1024 : false
  );
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 && window.innerWidth < 1024 : false
  );
  const [leftPanelWidth, setLeftPanelWidth] = useState(248);
  const [rightPanelWidth, setRightPanelWidth] = useState(296);
  // Default timeline height: 35% of available editor workspace height
  const [timelineHeight, setTimelineHeight] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const availableH = window.innerHeight - 48; // minus 48px header
      return Math.max(160, Math.round(availableH * 0.35));
    }
    return 260;
  });

  // Before/After comparison state
  const [compareEnabled, setCompareEnabled] = useState(false);
  const [compareSplitX, setCompareSplitX] = useState(0.5);

  // Responsive viewport detection (mobile < 640px preserved untouched; >= 640px uses desktop workspace)
  const [isMobileLayout, setIsMobileLayout] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [mobileSheet, setMobileSheet] = useState<MobileSheet>('none');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('transform');

  // Modals
  const [canvasModalOpen, setCanvasModalOpen] = useState(false);
  const [projectsModalOpen, setProjectsModalOpen] = useState(false);
  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [enhanceModalOpen, setEnhanceModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Notices & capabilities
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [warningBanner, setWarningBanner] = useState<string | null>(null);
  const [saveLabel, setSaveLabel] = useState<string>('Saved locally');
  const [capabilities, setCapabilities] = useState<ServerCapabilities>({
    ffmpegAvailable: false,
    encoders: { h264: false, h265: false, vp9: false, gif: false },
    geminiConfigured: false,
  });

  const globalImportInputRef = useRef<HTMLInputElement>(null);
  const canvasManuallyConfiguredRef = useRef(false);

  // Live Media Element Cache (never stored in project JSON)
  const mediaMapRef = useRef<LoadedMediaMap>({
    videos: new Map(),
    images: new Map(),
    audioElements: new Map(),
    urls: new Map(),
  });
  const [mediaVersion, setMediaVersion] = useState(0);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  // Viewport listener
  useEffect(() => {
    const onResize = () => setIsMobileLayout(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Load server capabilities & IndexedDB projects/autosave recovery
  useEffect(() => {
    fetch('/api/capabilities')
      .then((r) => r.json())
      .then((data: ServerCapabilities) => setCapabilities(data))
      .catch(() => {});

    (async () => {
      try {
        const list = await listProjectsFromDB();
        setSavedProjects(list);
        const auto = await loadAutosaveSnapshot();
        if (auto && auto.project && auto.project.clips.length > 0) {
          const matchingSaved = list.find((p) => p.id === auto.project.id);
          if (!matchingSaved || auto.savedAt > matchingSaved.updatedAt + 1500) {
            setRecoveryCandidate({
              ...auto,
              project: normalizeLoadedProject(auto.project),
            });
          }
        }
        if (list.length > 0) {
          const normalized = normalizeLoadedProject(list[0]);
          const checkedAssets = await hydrateProjectMedia(normalized);
          canvasManuallyConfiguredRef.current = normalized.clips.length > 0;
          setProject({ ...normalized, assets: checkedAssets });
        }
      } catch {
        // IndexedDB unavailable in restricted mode
      }
    })();
  }, []);

  // Hydrate HTMLVideoElement / HTMLImageElement / HTMLAudioElement from IndexedDB blobs
  const hydrateProjectMedia = useCallback(async (proj: StudioProject) => {
    const map = mediaMapRef.current;
    // Revoke previous object URLs that are no longer in assets
    const validIds = new Set(proj.assets.map((a) => a.id));
    for (const [id, url] of map.urls.entries()) {
      if (!validIds.has(id)) {
        URL.revokeObjectURL(url);
        map.urls.delete(id);
        map.videos.delete(id);
        map.images.delete(id);
        map.audioElements.delete(id);
      }
    }

    const updatedAssets: MediaAsset[] = [];
    for (const asset of proj.assets) {
      if (map.urls.has(asset.id)) {
        updatedAssets.push({ ...asset, missing: false });
        continue;
      }
      const blob = await loadMediaBlobFromDB(asset.id);
      if (!blob) {
        updatedAssets.push({ ...asset, missing: true });
        continue;
      }

      const url = URL.createObjectURL(blob);
      map.urls.set(asset.id, url);

      if (asset.type === 'video') {
        const vid = document.createElement('video');
        vid.src = url;
        vid.playsInline = true;
        vid.preload = 'auto';
        map.videos.set(asset.id, vid);
      } else if (asset.type === 'image') {
        const img = new Image();
        img.src = url;
        map.images.set(asset.id, img);
      } else if (asset.type === 'audio') {
        const aud = document.createElement('audio');
        aud.src = url;
        aud.preload = 'auto';
        map.audioElements.set(asset.id, aud);
      }
      updatedAssets.push({ ...asset, missing: false });
    }

    setMediaVersion((v) => v + 1);
    return updatedAssets;
  }, []);

  // Autosave debounce
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        setSaveLabel('Saving...');
        await saveAutosaveSnapshot(project);
        await saveProjectToDB(project);
        const list = await listProjectsFromDB();
        setSavedProjects(list);
        setSaveLabel('Autosaved locally');
      } catch {
        setSaveLabel('Local storage unavailable');
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [project]);

  const commitProject = useCallback(
    (updater: (prev: StudioProject) => StudioProject, recordHistory = true) => {
      setProject((prev) => {
        if (recordHistory) {
          setHistoryPast((past) => [...past.slice(-29), prev]);
          setHistoryFuture([]);
        }
        return updater(prev);
      });
    },
    []
  );

  const timelineDuration = useMemo(() => computeTimelineDuration(project), [project]);

  // Playback engine synced with requestAnimationFrame + media elements
  const lastFrameRef = useRef<number>(0);
  useEffect(() => {
    if (!isPlaying) {
      for (const vid of mediaMapRef.current.videos.values()) {
        if (!vid.paused) vid.pause();
      }
      for (const aud of mediaMapRef.current.audioElements.values()) {
        if (!aud.paused) aud.pause();
      }
      return;
    }

    lastFrameRef.current = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;

      setCurrentTime((prev) => {
        const next = prev + dt;
        if (timelineDuration > 0 && next >= timelineDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, timelineDuration]);

  // Sync video & audio elements to currentTime
  useEffect(() => {
    const map = mediaMapRef.current;
    const activeAssetTimes = new Map<string, { srcTime: number; speed: number; gain: number; reversed: boolean }>();

    for (const clip of project.clips) {
      const track = project.tracks.find((t) => t.id === clip.trackId);
      if (!track) continue;
      if (currentTime >= clip.startTime && currentTime < clip.startTime + clip.duration) {
        const srcTime = getClipSourceTimeAtTimelineTime(clip, currentTime);
        const instantSpeed = getClipInstantSpeedAtTimelineTime(clip, currentTime);
        const gain = getClipEnvelopeGain(clip, currentTime, track.muted);
        activeAssetTimes.set(clip.assetId, {
          srcTime,
          speed: instantSpeed,
          gain,
          reversed: clip.reversed,
        });
      }
    }

    // Keep adjacent transition video frames decoded when playhead is inside a transition window
    if (project.transitions) {
      for (const [key, trans] of Object.entries(project.transitions)) {
        const parts = key.split(':');
        if (parts.length < 3) continue;
        const left = project.clips.find((c) => c.id === parts[1]);
        const right = project.clips.find((c) => c.id === parts[2]);
        if (!left || !right) continue;
        const boundaryTime = left.startTime + left.duration;
        const half = trans.duration / 2;
        if (currentTime >= boundaryTime - half && currentTime <= boundaryTime + half) {
          if (!activeAssetTimes.has(left.assetId)) {
            activeAssetTimes.set(left.assetId, {
              srcTime: left.reversed ? left.sourceIn : left.sourceOut,
              speed: getClipInstantSpeedAtTimelineTime(left, boundaryTime),
              gain: 0,
              reversed: left.reversed,
            });
          }
          if (!activeAssetTimes.has(right.assetId)) {
            activeAssetTimes.set(right.assetId, {
              srcTime: right.reversed ? right.sourceOut : right.sourceIn,
              speed: getClipInstantSpeedAtTimelineTime(right, boundaryTime),
              gain: 0,
              reversed: right.reversed,
            });
          }
        }
      }
    }

    for (const [assetId, vid] of map.videos.entries()) {
      const target = activeAssetTimes.get(assetId);
      if (!target) {
        if (!vid.paused) vid.pause();
        continue;
      }
      vid.volume = Math.min(1, target.gain);
      vid.muted = target.gain <= 0.001;
      if (isPlaying && !target.reversed) {
        vid.playbackRate = Math.max(0.25, Math.min(4, target.speed));
        if (Math.abs(vid.currentTime - target.srcTime) > 0.25) {
          vid.currentTime = target.srcTime;
        }
        if (vid.paused) vid.play().catch(() => {});
      } else {
        if (!vid.paused) vid.pause();
        if (Math.abs(vid.currentTime - target.srcTime) > 0.03) {
          vid.currentTime = target.srcTime;
        }
      }
    }

    for (const [assetId, aud] of map.audioElements.entries()) {
      const target = activeAssetTimes.get(assetId);
      if (!target) {
        if (!aud.paused) aud.pause();
        continue;
      }
      aud.volume = Math.min(1, target.gain);
      aud.muted = target.gain <= 0.001;
      if (isPlaying) {
        aud.playbackRate = Math.max(0.25, Math.min(4, target.speed));
        if (Math.abs(aud.currentTime - target.srcTime) > 0.25) {
          aud.currentTime = target.srcTime;
        }
        if (aud.paused) aud.play().catch(() => {});
      } else {
        if (!aud.paused) aud.pause();
        if (Math.abs(aud.currentTime - target.srcTime) > 0.04) {
          aud.currentTime = target.srcTime;
        }
      }
    }
  }, [currentTime, isPlaying, project.clips, project.tracks, project.transitions, mediaVersion]);

  // Import multiple media files safely (optionally onto a specific track and timeline position)
  const handleImportFiles = useCallback(
    async (
      fileList: FileList | File[],
      options?: { targetTrackId?: string; dropTime?: number }
    ) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const sizeThreshold = isMobileLayout ? 250 * 1024 * 1024 : 1024 * 1024 * 1024;
      const newAssets: MediaAsset[] = [];

      for (const file of files) {
        if (file.size > sizeThreshold) {
          setWarningBanner(
            `Large file "${file.name}" (${formatBytes(file.size)}) may exceed browser memory on ${
              isMobileLayout ? 'mobile devices' : 'this device'
            }. Preview resolution is automatically reduced.`
          );
        }

        try {
          const asset = await probeMediaFile(file);
          await saveMediaBlobToDB(asset.id, file);
          const url = URL.createObjectURL(file);
          mediaMapRef.current.urls.set(asset.id, url);

          if (asset.type === 'video') {
            const v = document.createElement('video');
            v.src = url;
            v.playsInline = true;
            v.preload = 'auto';
            mediaMapRef.current.videos.set(asset.id, v);
          } else if (asset.type === 'image') {
            const img = new Image();
            img.src = url;
            mediaMapRef.current.images.set(asset.id, img);
          } else {
            const a = document.createElement('audio');
            a.src = url;
            a.preload = 'auto';
            mediaMapRef.current.audioElements.set(asset.id, a);
          }

          newAssets.push(asset);
        } catch (err) {
          notify(err instanceof Error ? err.message : `Failed to import ${file.name}`);
        }
      }

      if (newAssets.length > 0) {
        setMediaVersion((v) => v + 1);
        let placedClipId: string | null = null;
        commitProject((prev) => {
          const { nextProject, lastClipId } = placeImportedAssetsOnProject(
            prev,
            newAssets,
            options?.dropTime ?? currentTime,
            {
              allowAutoCanvasAdapt: !canvasManuallyConfiguredRef.current,
              targetTrackId: options?.targetTrackId,
              snapEnabled,
              zoomPxPerSec,
            }
          );
          placedClipId = lastClipId;
          return nextProject;
        });
        if (placedClipId) {
          setSelectedClipIds([placedClipId]);
        }
        notify(
          `Imported ${newAssets.length} media file${newAssets.length > 1 ? 's' : ''} onto timeline`
        );
      }
    },
    [commitProject, currentTime, isMobileLayout, notify, snapEnabled, zoomPxPerSec]
  );

  // Add asset to timeline (Main Track, Overlay N, or Audio N)
  const handleAddToTimeline = useCallback(
    (asset: MediaAsset, asOverlay: boolean, targetTrackId?: string) => {
      let createdClipId: string | null = null;
      commitProject((prev) => {
        const shouldAdaptCanvas =
          !canvasManuallyConfiguredRef.current &&
          prev.clips.length === 0 &&
          asset.type !== 'audio';
        const baseProj = shouldAdaptCanvas
          ? { ...prev, canvas: inferCanvasFromVisualAsset(asset, prev.canvas) }
          : prev;
        const { nextProject, clipId } = placeExistingAssetOnTimeline(
          baseProj,
          asset,
          asOverlay,
          currentTime,
          { targetTrackId, snapEnabled, zoomPxPerSec }
        );
        createdClipId = clipId;
        return nextProject;
      });
      if (createdClipId) {
        setSelectedClipIds([createdClipId]);
      }
      if (isMobileLayout) setMobileSheet('none');
    },
    [commitProject, currentTime, isMobileLayout, snapEnabled, zoomPxPerSec]
  );

  // Drop an existing media asset directly onto a timeline track lane
  const handleDropAssetOnTrack = useCallback(
    (assetId: string, targetTrackId: string, dropTime: number, bypassSnap = false) => {
      let createdClipId: string | null = null;
      commitProject((prev) => {
        const asset = prev.assets.find((a) => a.id === assetId);
        if (!asset) return prev;
        const placed = placeAssetAtTrackPosition(prev, asset, targetTrackId, dropTime, {
          snapEnabled,
          zoomPxPerSec,
          bypassSnap,
        });
        if (!placed) return prev;
        createdClipId = placed.clipId;
        return placed.nextProject;
      });
      if (createdClipId) {
        setSelectedClipIds([createdClipId]);
      }
    },
    [commitProject, snapEnabled, zoomPxPerSec]
  );

  // Transfer an existing clip between compatible visual tracks with magnetic left attachment
  const handleTransferClipToTrack = useCallback(
    (clipId: string, targetTrackId: string, intendedStartTime: number, bypassSnap = false) => {
      commitProject((prev) =>
        transferClipBetweenTracks({
          project: prev,
          clipId,
          targetTrackId,
          intendedStartTime,
          snapEnabled,
          zoomPxPerSec,
          bypassSnap,
        })
      );
    },
    [commitProject, snapEnabled, zoomPxPerSec]
  );

  // Commit drag release on same or destination visual/audio track with zero-point anchoring & reordering
  const handleCommitClipRelease = useCallback(
    (
      clipId: string,
      targetTrackId: string,
      releasedStartTime: number,
      movedClipIds?: string[],
      pointerTimeSec?: number
    ) => {
      commitProject((prev) =>
        snapVisualClipOnRelease({
          project: prev,
          movedClipId: clipId,
          movedClipIds,
          targetTrackId,
          releasedStartTime,
          pointerTimeSec,
        })
      );
    },
    [commitProject]
  );

  // Compact a single visual track after trimming to prevent unwanted empty gaps
  const handleCompactTrack = useCallback(
    (trackId: string) => {
      commitProject((prev) => {
        const nextClips = compactVisualTrackClips(prev.clips, prev.tracks, trackId);
        const nextTransitions = pruneStaleTransitions(prev.transitions, prev.tracks, nextClips);
        return {
          ...prev,
          clips: nextClips,
          transitions: nextTransitions,
        };
      });
    },
    [commitProject]
  );

  // Replace or relink asset preserving timeline clips
  const handleReplaceAsset = useCallback(
    async (assetId: string, file: File) => {
      try {
        const probed = await probeMediaFile(file, assetId);
        await saveMediaBlobToDB(assetId, file);
        const oldUrl = mediaMapRef.current.urls.get(assetId);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        const url = URL.createObjectURL(file);
        mediaMapRef.current.urls.set(assetId, url);
        if (probed.type === 'video') {
          const v = document.createElement('video');
          v.src = url;
          v.playsInline = true;
          mediaMapRef.current.videos.set(assetId, v);
        } else if (probed.type === 'image') {
          const img = new Image();
          img.src = url;
          mediaMapRef.current.images.set(assetId, img);
        } else {
          const a = document.createElement('audio');
          a.src = url;
          mediaMapRef.current.audioElements.set(assetId, a);
        }
        setMediaVersion((v) => v + 1);
        commitProject((prev) => ({
          ...prev,
          assets: prev.assets.map((a) => (a.id === assetId ? { ...probed, missing: false } : a)),
        }));
        notify(`Replaced media with ${file.name}`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to replace media.');
      }
    },
    [commitProject, notify]
  );

  const handleRemoveAsset = useCallback(
    (assetId: string) => {
      const url = mediaMapRef.current.urls.get(assetId);
      if (url) URL.revokeObjectURL(url);
      mediaMapRef.current.urls.delete(assetId);
      mediaMapRef.current.videos.delete(assetId);
      mediaMapRef.current.images.delete(assetId);
      mediaMapRef.current.audioElements.delete(assetId);
      setMediaVersion((v) => v + 1);

      commitProject((prev) => ({
        ...prev,
        assets: prev.assets.filter((a) => a.id !== assetId),
        clips: prev.clips.filter((c) => c.assetId !== assetId),
      }));
    },
    [commitProject]
  );

  // Timeline Core Editing Actions
  const handleSplitAtPlayhead = useCallback(() => {
    commitProject((prev) => {
      const targetClips = prev.clips.filter(
        (c) =>
          (selectedClipIds.length === 0 || selectedClipIds.includes(c.id)) &&
          currentTime > c.startTime + 0.15 &&
          currentTime < c.startTime + c.duration - 0.15
      );
      if (targetClips.length === 0) return prev;

      const nextClips: TimelineClip[] = [];
      const newIds: string[] = [];

      for (const clip of prev.clips) {
        if (!targetClips.some((t) => t.id === clip.id)) {
          nextClips.push(clip);
          continue;
        }
        const leftDur = roundTime3(currentTime - clip.startTime);
        const rightDur = roundTime3(clip.duration - leftDur);
        const splitSourceTime = roundTime3(getClipSourceTimeAtTimelineTime(clip, currentTime));
        const isCurved = clip.speedMode === 'curve';

        const leftClip: TimelineClip = {
          ...clip,
          duration: leftDur,
          sourceOut: splitSourceTime,
          ...(isCurved
            ? {
                speedMode: 'normal' as const,
                speed: clampSpeed((splitSourceTime - clip.sourceIn) / Math.max(0.05, leftDur)),
                speedCurve: undefined,
              }
            : {}),
        };
        const rightClip: TimelineClip = {
          ...clip,
          id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          startTime: roundTime3(leftClip.startTime + leftClip.duration),
          duration: rightDur,
          sourceIn: splitSourceTime,
          ...(isCurved
            ? {
                speedMode: 'normal' as const,
                speed: clampSpeed((clip.sourceOut - splitSourceTime) / Math.max(0.05, rightDur)),
                speedCurve: undefined,
              }
            : {}),
        };
        nextClips.push(leftClip, rightClip);
        newIds.push(rightClip.id);
      }

      if (newIds.length > 0) setSelectedClipIds(newIds);
      return { ...prev, clips: nextClips };
    });
  }, [commitProject, currentTime, selectedClipIds]);

  const handleTrimEdgeToPlayhead = useCallback(
    (edge: 'left' | 'right') => {
      if (selectedClipIds.length === 0) return;
      commitProject((prev) => {
        const touchedTrackIds = new Set<string>();
        let nextClips = prev.clips.map((c) => {
          if (!selectedClipIds.includes(c.id)) return c;
          if (edge === 'left' && currentTime > c.startTime && currentTime < c.startTime + c.duration - 0.2) {
            touchedTrackIds.add(c.trackId);
            const dt = currentTime - c.startTime;
            const nextSourceIn =
              c.speedMode === 'curve'
                ? roundTime3(getClipSourceTimeAtTimelineTime(c, currentTime))
                : Number((c.sourceIn + dt * c.speed).toFixed(3));
            return {
              ...c,
              startTime: Number(currentTime.toFixed(3)),
              duration: Number((c.duration - dt).toFixed(3)),
              sourceIn: nextSourceIn,
            };
          }
          if (edge === 'right' && currentTime > c.startTime + 0.2 && currentTime < c.startTime + c.duration) {
            touchedTrackIds.add(c.trackId);
            const newDur = currentTime - c.startTime;
            const nextSourceOut =
              c.speedMode === 'curve'
                ? roundTime3(getClipSourceTimeAtTimelineTime(c, currentTime))
                : Number((c.sourceIn + newDur * c.speed).toFixed(3));
            return {
              ...c,
              duration: Number(newDur.toFixed(3)),
              sourceOut: nextSourceOut,
            };
          }
          return c;
        });
        for (const tid of touchedTrackIds) {
          nextClips = compactVisualTrackClips(nextClips, prev.tracks, tid);
        }
        return {
          ...prev,
          clips: nextClips,
          transitions: pruneStaleTransitions(prev.transitions, prev.tracks, nextClips),
        };
      });
    },
    [commitProject, currentTime, selectedClipIds]
  );

  const handleDeleteSelected = useCallback(() => {
    if (selectedClipIds.length === 0) return;
    commitProject((prev) => deleteClipsWithRipple(prev, selectedClipIds, true));
    setSelectedClipIds([]);
  }, [commitProject, selectedClipIds]);

  const handleApplyTransition = useCallback(
    (
      boundaryKey: string,
      transition: {
        transitionId: string;
        duration: number;
        intensity?: number;
        direction?: 'left' | 'right' | 'up' | 'down';
        easing?: string;
      }
    ) => {
      commitProject((prev) => ({
        ...prev,
        transitions: {
          ...(prev.transitions || {}),
          [boundaryKey]: transition,
        },
      }));
    },
    [commitProject]
  );

  const handleRemoveTransition = useCallback(
    (boundaryKey: string) => {
      commitProject((prev) => {
        if (!prev.transitions || !prev.transitions[boundaryKey]) return prev;
        const next = { ...prev.transitions };
        delete next[boundaryKey];
        return {
          ...prev,
          transitions: next,
        };
      });
    },
    [commitProject]
  );

  const handleUpdateTransition = useCallback(
    (
      boundaryKey: string,
      updater: (t: any) => any
    ) => {
      commitProject((prev) => {
        const current = prev.transitions?.[boundaryKey];
        if (!current) return prev;
        return {
          ...prev,
          transitions: {
            ...(prev.transitions || {}),
            [boundaryKey]: updater(current),
          },
        };
      });
    },
    [commitProject]
  );

  const handleRippleDeleteSelected = useCallback(() => {
    if (selectedClipIds.length === 0) return;
    commitProject((prev) => deleteClipsWithRipple(prev, selectedClipIds, true));
    setSelectedClipIds([]);
    notify('Ripple deleted selection and closed gap');
  }, [commitProject, notify, selectedClipIds]);

  const handleCopySelected = useCallback(() => {
    const picked = project.clips.filter((c) => selectedClipIds.includes(c.id));
    if (picked.length > 0) {
      setClipboardClips(picked.map((c) => ({ ...c })));
      notify(`Copied ${picked.length} clip${picked.length > 1 ? 's' : ''}`);
    }
  }, [notify, project.clips, selectedClipIds]);

  const handleCutSelected = useCallback(() => {
    handleCopySelected();
    handleDeleteSelected();
  }, [handleCopySelected, handleDeleteSelected]);

  const handlePasteAtPlayhead = useCallback(() => {
    if (clipboardClips.length === 0) return;
    const minStart = Math.min(...clipboardClips.map((c) => c.startTime));
    const pasted = clipboardClips.map((c) => ({
      ...c,
      id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      startTime: Number((currentTime + (c.startTime - minStart)).toFixed(3)),
    }));
    commitProject((prev) => {
      let nextClips = [...prev.clips, ...pasted];
      for (const p of pasted) {
        nextClips = resolveTrackOverlapsAfterPlacement(nextClips, p.trackId, p.id);
        nextClips = compactVisualTrackClips(nextClips, prev.tracks, p.trackId);
      }
      return {
        ...prev,
        clips: nextClips,
        transitions: pruneStaleTransitions(prev.transitions, prev.tracks, nextClips),
      };
    });
    setSelectedClipIds(pasted.map((c) => c.id));
  }, [clipboardClips, commitProject, currentTime]);

  const handleDuplicateSelected = useCallback(() => {
    const picked = project.clips.filter((c) => selectedClipIds.includes(c.id));
    if (picked.length === 0) return;
    const dupes = picked.map((c) => ({
      ...c,
      id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      startTime: Number((c.startTime + c.duration).toFixed(3)),
    }));
    commitProject((prev) => {
      let nextClips = [...prev.clips, ...dupes];
      for (const d of dupes) {
        nextClips = resolveTrackOverlapsAfterPlacement(nextClips, d.trackId, d.id);
        nextClips = compactVisualTrackClips(nextClips, prev.tracks, d.trackId);
      }
      return {
        ...prev,
        clips: nextClips,
        transitions: pruneStaleTransitions(prev.transitions, prev.tracks, nextClips),
      };
    });
    setSelectedClipIds(dupes.map((c) => c.id));
  }, [commitProject, project.clips, selectedClipIds]);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((fut) => [project, ...fut]);
      setProject(previous);
      return past.slice(0, -1);
    });
  }, [project]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((fut) => {
      if (fut.length === 0) return fut;
      const next = fut[0];
      setHistoryPast((past) => [...past, project]);
      setProject(next);
      return fut.slice(1);
    });
  }, [project]);

  const handleSplitClipAtTime = useCallback(
    (clipId: string, splitTime: number) => {
      commitProject((prev) => {
        const target = prev.clips.find((c) => c.id === clipId);
        if (
          !target ||
          splitTime <= target.startTime + 0.15 ||
          splitTime >= target.startTime + target.duration - 0.15
        ) {
          return prev;
        }
        const leftDur = roundTime3(splitTime - target.startTime);
        const rightDur = roundTime3(target.duration - leftDur);
        const splitSourceTime = roundTime3(getClipSourceTimeAtTimelineTime(target, splitTime));
        const isCurved = target.speedMode === 'curve';

        const leftClip: TimelineClip = {
          ...target,
          duration: leftDur,
          sourceOut: splitSourceTime,
          ...(isCurved
            ? {
                speedMode: 'normal' as const,
                speed: clampSpeed((splitSourceTime - target.sourceIn) / Math.max(0.05, leftDur)),
                speedCurve: undefined,
              }
            : {}),
        };
        const rightClip: TimelineClip = {
          ...target,
          id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          startTime: roundTime3(leftClip.startTime + leftClip.duration),
          duration: rightDur,
          sourceIn: splitSourceTime,
          ...(isCurved
            ? {
                speedMode: 'normal' as const,
                speed: clampSpeed((target.sourceOut - splitSourceTime) / Math.max(0.05, rightDur)),
                speedCurve: undefined,
              }
            : {}),
        };
        setSelectedClipIds([rightClip.id]);
        return {
          ...prev,
          clips: prev.clips.flatMap((c) => (c.id === clipId ? [leftClip, rightClip] : [c])),
        };
      });
    },
    [commitProject]
  );

  const handleApplySpeedToClip = useCallback(
    (clipId: string, payload: SpeedOperationPayload, recordHistory = true) => {
      commitProject(
        (prev) =>
          applySpeedOperationToProject(prev, payload, {
            scope: 'single',
            clipId,
          }),
        recordHistory
      );
    },
    [commitProject]
  );

  const handleApplySpeedToAll = useCallback(
    (payload: SpeedOperationPayload) => {
      commitProject((prev) =>
        applySpeedOperationToProject(prev, payload, {
          scope: 'all',
        })
      );
    },
    [commitProject]
  );

  const handleMoveClipLayer = useCallback(
    (clipId: string, direction: 'up' | 'down') => {
      commitProject((prev) => {
        const clip = prev.clips.find((c) => c.id === clipId);
        if (!clip) return prev;
        const visualTracks = prev.tracks.filter(
          (t) => (t.type === 'video' || t.type === 'overlay') && !t.locked
        );
        const curIdx = visualTracks.findIndex((t) => t.id === clip.trackId);
        if (curIdx === -1) return prev;
        const targetIdx = direction === 'up' ? curIdx - 1 : curIdx + 1;
        if (targetIdx < 0 || targetIdx >= visualTracks.length) {
          notify(direction === 'up' ? 'Already on topmost visual layer' : 'Already on bottom visual layer');
          return prev;
        }
        const targetTrack = visualTracks[targetIdx];
        notify(`Moved clip to ${targetTrack.name}`);
        return snapVisualClipOnRelease({
          project: prev,
          movedClipId: clipId,
          targetTrackId: targetTrack.id,
          releasedStartTime: clip.startTime,
        });
      });
    },
    [commitProject, notify]
  );

  const handlePromoteOverlay = useCallback(
    (clipId: string) => {
      commitProject((prev) => {
        const clip = prev.clips.find((c) => c.id === clipId);
        const primaryTrack = prev.tracks.find((t) => t.type === 'video' && !t.locked);
        if (!clip || !primaryTrack) return prev;
        const sourceTrackId = clip.trackId;
        const primaryClips = prev.clips.filter((c) => c.trackId === primaryTrack.id && c.id !== clipId);
        const endOfPrimary =
          primaryClips.length > 0 ? Math.max(...primaryClips.map((c) => c.startTime + c.duration)) : 0;

        let nextClips = prev.clips.map((c) =>
          c.id === clipId
            ? {
                ...c,
                trackId: primaryTrack.id,
                startTime: endOfPrimary,
                transform: { ...c.transform, x: 0, y: 0, scale: 1 },
              }
            : c
        );
        nextClips = compactVisualTrackClips(nextClips, prev.tracks, sourceTrackId);
        nextClips = compactVisualTrackClips(nextClips, prev.tracks, primaryTrack.id);
        return {
          ...prev,
          clips: nextClips,
          transitions: pruneStaleTransitions(prev.transitions, prev.tracks, nextClips),
        };
      });
      notify('Overlay promoted to primary video track');
    },
    [commitProject, notify]
  );

  // Desktop Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentTime((t) => Math.max(0, t - 1 / (project.canvas.fps || 30)));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentTime((t) => t + 1 / (project.canvas.fps || 30));
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopySelected();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePasteAtPlayhead();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    project.canvas.fps,
    handleSplitAtPlayhead,
    handleDeleteSelected,
    handleUndo,
    handleRedo,
    handleCopySelected,
    handlePasteAtPlayhead,
  ]);

  // Add recorded voice or Gemini TTS blob directly to timeline
  const handleAddAudioBlobToTimeline = async (
    blob: Blob,
    filename: string,
    meta?: { isVoiceRecording?: boolean; isAiVoiceOver?: boolean }
  ) => {
    const file = new File([blob], filename, { type: blob.type || 'audio/wav' });
    const asset = await probeMediaFile(file);
    asset.isVoiceRecording = meta?.isVoiceRecording;
    asset.isAiVoiceOver = meta?.isAiVoiceOver;

    await saveMediaBlobToDB(asset.id, file);
    const url = URL.createObjectURL(file);
    mediaMapRef.current.urls.set(asset.id, url);
    const aud = document.createElement('audio');
    aud.src = url;
    aud.preload = 'auto';
    mediaMapRef.current.audioElements.set(asset.id, aud);
    setMediaVersion((v) => v + 1);

    let createdClipId: string | null = null;
    commitProject((prev) => {
      const { nextProject, lastClipId } = placeImportedAssetsOnProject(
        prev,
        [asset],
        currentTime,
        { allowAutoCanvasAdapt: false, appendThumbnail: false }
      );
      createdClipId = lastClipId;
      return nextProject;
    });
    if (createdClipId) {
      setSelectedClipIds([createdClipId]);
    }
    notify(`Added ${filename} to Audio track`);
  };

  // Apply enhanced video/image from EnhanceStudioModal
  const handleApplyEnhanced = async (
    clipId: string,
    enhancedBlob: Blob,
    label: string,
    replaceClip: boolean
  ) => {
    const clip = project.clips.find((c) => c.id === clipId);
    const origAsset = project.assets.find((a) => a.id === clip?.assetId);
    if (!clip || !origAsset) return;

    const ext = origAsset.type === 'image' ? 'png' : 'mp4';
    const file = new File([enhancedBlob], `${origAsset.name.replace(/\.[^.]+$/, '')}-${label.replace(/\s+/g, '_')}.${ext}`, {
      type: enhancedBlob.type || (origAsset.type === 'image' ? 'image/png' : 'video/mp4'),
    });
    const newAsset = await probeMediaFile(file);
    newAsset.enhancedFromId = origAsset.id;
    newAsset.enhancementNote = `Enhanced: ${label}`;

    await saveMediaBlobToDB(newAsset.id, file);
    const url = URL.createObjectURL(file);
    mediaMapRef.current.urls.set(newAsset.id, url);
    if (newAsset.type === 'video') {
      const v = document.createElement('video');
      v.src = url;
      v.playsInline = true;
      mediaMapRef.current.videos.set(newAsset.id, v);
    } else {
      const img = new Image();
      img.src = url;
      mediaMapRef.current.images.set(newAsset.id, img);
    }
    setMediaVersion((v) => v + 1);

    commitProject((prev) => ({
      ...prev,
      assets: [...prev.assets, newAsset],
      clips: replaceClip
        ? prev.clips.map((c) =>
            c.id === clipId
              ? { ...c, assetId: newAsset.id, name: `${c.name} (${label})` }
              : c
          )
        : prev.clips,
    }));
    notify(replaceClip ? 'Timeline clip replaced with enhanced media' : 'Enhanced copy saved to Media Library');
  };

  // Gemini AI Color Grade suggestion
  const handleSuggestAiGrade = async (clipId: string) => {
    const clip = project.clips.find((c) => c.id === clipId);
    if (!clip) return;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = 480;
    tempCanvas.height = Math.round((480 * project.canvas.height) / project.canvas.width);
    const ctx = tempCanvas.getContext('2d');
    if (!ctx) return;
    const vid = mediaMapRef.current.videos.get(clip.assetId);
    const img = mediaMapRef.current.images.get(clip.assetId);
    if (vid && vid.videoWidth > 0) ctx.drawImage(vid, 0, 0, tempCanvas.width, tempCanvas.height);
    else if (img && img.naturalWidth > 0) ctx.drawImage(img, 0, 0, tempCanvas.width, tempCanvas.height);
    else return;

    const imageBase64 = tempCanvas.toDataURL('image/jpeg', 0.8);
    const resp = await fetch('/api/ai/suggest-grade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64 }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      notify(data.error || 'Auto grade failed.');
      return;
    }

    commitProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) =>
        c.id === clipId
          ? {
              ...c,
              adjustments: {
                ...c.adjustments,
                brightness: data.brightness ?? c.adjustments.brightness,
                exposure: data.exposure ?? c.adjustments.exposure,
                contrast: data.contrast ?? c.adjustments.contrast,
                saturation: data.saturation ?? c.adjustments.saturation,
                temperature: data.temperature ?? c.adjustments.temperature,
                tint: data.tint ?? c.adjustments.tint,
                highlights: data.highlights ?? c.adjustments.highlights,
                shadows: data.shadows ?? c.adjustments.shadows,
                clarity: data.clarity ?? c.adjustments.clarity,
                vignette: data.vignette ?? c.adjustments.vignette,
                presetId: 'custom-ai',
              },
            }
          : c
      ),
    }));
    notify(data.rationale || 'Applied AI color grade');
  };

  // Project Management Helpers
  const handleNewProject = () => {
    const fresh = createBlankProject(`Project ${savedProjects.length + 1}`);
    canvasManuallyConfiguredRef.current = false;
    setProject(fresh);
    setSelectedClipIds([]);
    setCurrentTime(0);
    setHistoryPast([]);
    setHistoryFuture([]);
    setCanvasModalOpen(true);
  };

  const handleOpenProject = async (id: string) => {
    const loaded = await loadProjectFromDB(id);
    if (!loaded) return;
    const normalized = normalizeLoadedProject(loaded);
    const checkedAssets = await hydrateProjectMedia(normalized);
    canvasManuallyConfiguredRef.current = normalized.clips.length > 0;
    setProject({ ...normalized, assets: checkedAssets });
    setSelectedClipIds([]);
    setCurrentTime(0);
    setHistoryPast([]);
    setHistoryFuture([]);
  };

  const handleDuplicateProject = async (id: string) => {
    const src = await loadProjectFromDB(id);
    if (!src) return;
    const copy: StudioProject = {
      ...src,
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${src.name} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await saveProjectToDB(copy);
    setSavedProjects(await listProjectsFromDB());
    notify(`Duplicated "${src.name}"`);
  };

  const handleRenameProject = async (id: string, name: string) => {
    if (id === project.id) {
      commitProject((p) => ({ ...p, name }), false);
    } else {
      const target = await loadProjectFromDB(id);
      if (target) {
        await saveProjectToDB({ ...target, name });
        setSavedProjects(await listProjectsFromDB());
      }
    }
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProjectFromDB(id);
    setSavedProjects(await listProjectsFromDB());
  };

  const handleExportProjectFile = () => {
    const json = JSON.stringify(project, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const safeName = project.name.replace(/[^a-z0-9-_]+/gi, '_').toLowerCase() || 'framine_studio';
    triggerBlobDownload(blob, `${safeName}.framine.json`);
  };

  const handleImportProjectFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StudioProject;
      if (!parsed.canvas || !Array.isArray(parsed.tracks)) {
        throw new Error('Invalid FRAMINE STUDIO project file.');
      }
      const normalized = normalizeLoadedProject(parsed);
      const checkedAssets = await hydrateProjectMedia(normalized);
      const nextProj = {
        ...normalized,
        id: `proj-${Date.now()}`,
        assets: checkedAssets,
      };
      canvasManuallyConfiguredRef.current = nextProj.clips.length > 0;
      setProject(nextProj);
      setSelectedClipIds([]);
      setCurrentTime(0);
      notify(`Loaded project "${nextProj.name}"`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to open project file.');
    }
  };

  const primarySelectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipIds[0]) ?? null,
    [project.clips, selectedClipIds]
  );
  const primarySelectedTrack = useMemo(
    () => (primarySelectedClip ? project.tracks.find((t) => t.id === primarySelectedClip.trackId) ?? null : null),
    [project.tracks, primarySelectedClip]
  );
  const primarySelectedAsset = useMemo(
    () => (primarySelectedClip ? project.assets.find((a) => a.id === primarySelectedClip.assetId) ?? null : null),
    [project.assets, primarySelectedClip]
  );

  const addTrackHandler = useCallback(
    (type: TrackType) => {
      commitProject((prev) => {
        const category = normalizeTrackCategory(type);
        if (category === 'overlay' && !prev.tracks.some((t) => t.type === 'video')) {
          const ensured = ensureMainAndPrimaryOverlay(prev.tracks);
          return { ...prev, tracks: ensured.tracks };
        }
        const kind =
          category === 'audio'
            ? 'audio'
            : category === 'video' && !prev.tracks.some((t) => t.type === 'video')
            ? 'main'
            : 'overlay';
        const { tracks } = createAutoTrack(prev.tracks, kind);
        return { ...prev, tracks: sortTracksTopToBottom(tracks) };
      });
    },
    [commitProject]
  );

  const removeTrackHandler = useCallback(
    (trackId: string) => {
      commitProject((prev) => ({
        ...prev,
        tracks: prev.tracks.filter((t) => t.id !== trackId),
        clips: prev.clips.filter((c) => c.trackId !== trackId),
      }));
    },
    [commitProject]
  );

  const handleUpdateTrack = useCallback(
    (trackId: string, updater: (t: Track) => Track) => {
      commitProject((prev) => ({
        ...prev,
        tracks: prev.tracks.map((t) => (t.id === trackId ? updater(t) : t)),
      }));
    },
    [commitProject]
  );

  const handleUpdateTrackClips = useCallback(
    (trackId: string, updater: (c: TimelineClip) => TimelineClip, record: boolean = true) => {
      commitProject(
        (prev) => ({
          ...prev,
          clips: prev.clips.map((c) => (c.trackId === trackId ? updater(c) : c)),
        }),
        record
      );
    },
    [commitProject]
  );

  const triggerGlobalImport = useCallback(() => {
    globalImportInputRef.current?.click();
  }, []);

  const startTimelineResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const origH = timelineHeight;
    const onMove = (ev: PointerEvent) => {
      const dy = startY - ev.clientY;
      setTimelineHeight(Math.max(150, Math.min(420, origH + dy)));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startLeftPanelResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const origW = leftPanelWidth;
    const onMove = (ev: PointerEvent) => {
      setLeftPanelWidth(Math.max(196, Math.min(360, origW + (ev.clientX - startX))));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startRightPanelResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const origW = rightPanelWidth;
    const onMove = (ev: PointerEvent) => {
      setRightPanelWidth(Math.max(240, Math.min(420, origW - (ev.clientX - startX))));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const openStudioWorkspace = useCallback(() => {
    setActiveView('studio');
    if (typeof window !== 'undefined') {
      window.location.hash = 'studio';
    }
  }, []);

  const returnToHomepage = useCallback(() => {
    setIsPlaying(false);
    setActiveView('home');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      window.scrollTo({ top: 0 });
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setActiveView(window.location.hash === '#studio' ? 'studio' : 'home');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (activeView === 'home') {
    return (
      <FramineLandingHero
        onLaunchStudio={openStudioWorkspace}
      />
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#06070A] text-[#E6ECF5]">
      <input
        ref={globalImportInputRef}
        type="file"
        multiple
        accept="video/*,image/*,audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleImportFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Compact Top Application Bar */}
      <header className="h-11 shrink-0 px-3 sm:px-4 border-b border-[#161C27] bg-[#080A0F] flex items-center justify-between gap-3">
        {/* Left: Brand + Editable Project Name & Save Status */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={returnToHomepage}
            title="Return to FRAMINE STUDIO homepage"
            className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] cursor-pointer"
          >
            <FramineHeaderBrand compact={isMobileLayout} />
          </button>

          <div className="hidden sm:block w-px h-4 bg-[#1B2230] shrink-0" />

          <div className="hidden sm:flex items-center gap-2 min-w-0">
            <input
              value={project.name}
              onChange={(e) =>
                commitProject((prev) => ({ ...prev, name: e.target.value }), false)
              }
              aria-label="Project name"
              className="bg-transparent text-xs font-semibold text-slate-100 border-b border-transparent hover:border-[#283346] focus:border-[#38BDF8] focus:outline-none py-0.5 truncate w-[110px] md:w-[140px] xl:w-[175px]"
            />
          </div>
        </div>

        {/* Center: Clean Studio Navigation Links (Desktop >= 640px) */}
        <nav className="hidden sm:flex items-center gap-3 md:gap-5 text-xs font-medium text-slate-300 overflow-x-auto min-w-0">
          <button
            type="button"
            onClick={() => setProjectsModalOpen(true)}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#38BDF8]/60"
          >
            Projects
          </button>
          <button
            type="button"
            onClick={() => setCanvasModalOpen(true)}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#38BDF8]/60"
          >
            Canvas
          </button>
        </nav>

        {/* Right: Undo/Redo + Export Primary Action */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyPast.length === 0}
              title="Undo (Ctrl+Z)"
              className="w-8 h-8 flex items-center justify-center rounded-md text-slate-300 hover:text-white hover:bg-[#171E2A] disabled:opacity-30 transition-colors"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyFuture.length === 0}
              title="Redo (Ctrl+Y)"
              className="w-8 h-8 flex items-center justify-center rounded-md text-slate-300 hover:text-white hover:bg-[#171E2A] disabled:opacity-30 transition-colors"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="w-px h-4 bg-[#1B2230]" />

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
        </div>
      </header>

      {/* Recovery / Large File Banners */}
      {recoveryCandidate && (
        <div className="px-4 py-2 bg-[#0A1728] border-b border-[#1D9BF0]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-sky-100">
            Recover unsaved edits for <strong>{recoveryCandidate.project.name}</strong> from{' '}
            {new Date(recoveryCandidate.savedAt).toLocaleTimeString()}?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const checked = await hydrateProjectMedia(recoveryCandidate.project);
                setProject({ ...recoveryCandidate.project, assets: checked });
                setRecoveryCandidate(null);
                notify('Recovered previous studio session');
              }}
              className="px-3 py-1 rounded bg-[#1D9BF0] text-[#040810] font-semibold"
            >
              Recover Session
            </button>
            <button
              type="button"
              onClick={async () => {
                await clearAutosaveSnapshot();
                setRecoveryCandidate(null);
              }}
              className="px-2.5 py-1 rounded text-slate-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {warningBanner && (
        <div className="px-4 py-2 bg-[#0B1626] border-b border-[#1D9BF0]/40 flex items-center justify-between gap-2 text-xs text-sky-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#38BDF8]" />
            <span>{warningBanner}</span>
          </div>
          <button type="button" onClick={() => setWarningBanner(null)} className="p-1">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Workspace Body */}
      {isMobileLayout ? (
        /* TOUCH-FIRST MOBILE & TABLET WORKSPACE */
        <div className="flex-1 flex flex-col min-h-0 relative">
          {/* Compact Mobile Project Strip */}
          <div className="px-3 py-1.5 border-b border-[#161C27] bg-[#0B0E14] flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => setProjectsModalOpen(true)}
              className="font-medium text-slate-200 truncate max-w-[55%] text-left"
            >
              {project.name}
            </button>
            <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {saveLabel}
            </span>
          </div>

          {/* Large Touch Preview Monitor */}
          <div className="h-[36vh] min-h-[210px] shrink-0">
            <VideoPreview
              project={project}
              currentTime={currentTime}
              duration={timelineDuration}
              isPlaying={isPlaying}
              mediaMap={mediaMapRef.current}
              selectedClipId={selectedClipIds[0] ?? null}
              compareEnabled={compareEnabled}
              compareSplitX={compareSplitX}
              previewScaleFactor={0.65}
              previewQuality={previewQuality}
              isMobile
              onChangePreviewQuality={setPreviewQuality}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onSeek={(t) => setCurrentTime(Math.max(0, t))}
              onStepFrame={(dir) =>
                setCurrentTime((t) => Math.max(0, t + dir / (project.canvas.fps || 30)))
              }
              onOpenCanvasModal={() => setCanvasModalOpen(true)}
              onChangeCompareSplit={setCompareSplitX}
              onTriggerImportMedia={triggerGlobalImport}
              onOpenAudioStudio={() => setAudioModalOpen(true)}
            />
          </div>

          {/* Horizontally and Vertically Scrollable Touch Timeline */}
          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            <Timeline
              tracks={project.tracks}
              clips={project.clips}
              assets={project.assets}
              currentTime={currentTime}
              selectedClipIds={selectedClipIds}
              zoomPxPerSec={zoomPxPerSec}
              snapEnabled={snapEnabled}
              canUndo={historyPast.length > 0}
              canRedo={historyFuture.length > 0}
              hasClipboard={clipboardClips.length > 0}
              isMobile
              onSeek={(t) => setCurrentTime(Math.max(0, t))}
              onSelectClips={setSelectedClipIds}
              onUpdateClip={(clipId, updater, record = true) =>
                commitProject(
                  (prev) => ({
                    ...prev,
                    clips: prev.clips.map((c) => (c.id === clipId ? updater(c) : c)),
                  }),
                  record
                )
              }
              onSplitAtPlayhead={handleSplitAtPlayhead}
              onSplitClipAtTime={handleSplitClipAtTime}
              onTrimLeftToPlayhead={() => handleTrimEdgeToPlayhead('left')}
              onTrimRightToPlayhead={() => handleTrimEdgeToPlayhead('right')}
              onCropSelected={() => {
                setInspectorTab('transform');
                setMobileSheet('inspector');
              }}
              onCutSelected={handleCutSelected}
              onCopySelected={handleCopySelected}
              onPasteAtPlayhead={handlePasteAtPlayhead}
              onDuplicateSelected={handleDuplicateSelected}
              onDeleteSelected={handleDeleteSelected}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onZoomChange={setZoomPxPerSec}
              onToggleSnap={() => setSnapEnabled((s) => !s)}
              onAddTrack={addTrackHandler}
              onRemoveTrack={removeTrackHandler}
              onToggleTrackLock={(trackId) =>
                commitProject((prev) => ({
                  ...prev,
                  tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, locked: !t.locked } : t)),
                }))
              }
              onToggleTrackHide={(trackId) =>
                commitProject((prev) => ({
                  ...prev,
                  tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, hidden: !t.hidden } : t)),
                }))
              }
              onToggleTrackMute={(trackId) =>
                commitProject((prev) => ({
                  ...prev,
                  tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, muted: !t.muted } : t)),
                }))
              }
              onImportFiles={handleImportFiles}
              onDropAssetOnTrack={handleDropAssetOnTrack}
              onTransferClipToTrack={handleTransferClipToTrack}
              onCommitClipRelease={handleCommitClipRelease}
              onCompactTrack={handleCompactTrack}
              onTriggerImportMedia={triggerGlobalImport}
              onOpenAudioStudio={() => setAudioModalOpen(true)}
            />
          </div>

          {/* Mobile Bottom Editing Toolbar (Thumb Zone >=44px targets) */}
          <div className="shrink-0 bg-[#0B0E14] border-t border-[#18202D] grid grid-cols-5 h-14 pb-safe">
            <button
              type="button"
              onClick={() => setMobileSheet(mobileSheet === 'media' ? 'none' : 'media')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                mobileSheet === 'media' ? 'text-[#38BDF8]' : 'text-slate-300'
              }`}
            >
              <Film className="w-5 h-5" />
              <span>Media</span>
            </button>

            <button
              type="button"
              onClick={handleSplitAtPlayhead}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-slate-300 active:text-[#38BDF8]"
            >
              <Scissors className="w-5 h-5" />
              <span>Split</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileSheet(mobileSheet === 'inspector' ? 'none' : 'inspector')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                mobileSheet === 'inspector' ? 'text-[#38BDF8]' : 'text-slate-300'
              }`}
            >
              <Sliders className="w-5 h-5" />
              <span>Adjust</span>
            </button>

            <button
              type="button"
              onClick={() => setAudioModalOpen(true)}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-slate-300"
            >
              <Mic className="w-5 h-5" />
              <span>Voice</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!primarySelectedClip) {
                  setProjectsModalOpen(true);
                } else {
                  setEnhanceModalOpen(true);
                }
              }}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-slate-300"
            >
              {primarySelectedClip ? <Sparkles className="w-5 h-5" /> : <FolderOpen className="w-5 h-5" />}
              <span>{primarySelectedClip ? 'Enhance' : 'Projects'}</span>
            </button>
          </div>

          {/* Mobile Bottom Sheet Overlay for Media or Inspector */}
          {mobileSheet !== 'none' && (
            <div className="fixed inset-x-0 bottom-14 top-16 z-40 bg-[#0A0D13] border-t border-[#222B3B] rounded-t-2xl shadow-2xl flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 border-b border-[#161C27]">
                <div className="w-10 h-1 bg-slate-600 rounded-full mx-auto" />
                <button
                  type="button"
                  onClick={() => setMobileSheet('none')}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-hidden">
                {mobileSheet === 'media' && (
                  <MediaLibraryPanel
                    assets={project.assets}
                    mediaUrls={mediaMapRef.current.urls}
                    onImportFiles={handleImportFiles}
                    onAddToTimeline={handleAddToTimeline}
                    onReplaceAsset={handleReplaceAsset}
                    onRemoveAsset={handleRemoveAsset}
                    onOpenAudioStudio={() => setAudioModalOpen(true)}
                  />
                )}
                {mobileSheet === 'inspector' && (
                    <InspectorPanel
                    clip={primarySelectedClip}
                    track={primarySelectedTrack}
                    asset={primarySelectedAsset}
                    allAssets={project.assets}
                    projectCanvas={project.canvas}
                    customPresets={project.customPresets}
                    geminiConfigured={capabilities.geminiConfigured}
                    compareEnabled={compareEnabled}
                    compareSplitX={compareSplitX}
                    hasTimelineClips={project.clips.length > 0}
                    onToggleCompare={() => setCompareEnabled((c) => !c)}
                    onChangeCompareSplit={setCompareSplitX}
                    onUpdateClip={(clipId, updater) =>
                      commitProject((prev) => ({
                        ...prev,
                        clips: prev.clips.map((c) => (c.id === clipId ? updater(c) : c)),
                      }))
                    }
                    onPromoteOverlay={handlePromoteOverlay}
                    onMoveClipLayer={handleMoveClipLayer}
                    onSaveColorPreset={(name, adj: ColorAdjustments) => {
                      commitProject((prev) => ({
                        ...prev,
                        customPresets: [
                          ...prev.customPresets,
                          {
                            id: `custom-${Date.now()}`,
                            name,
                            category: 'custom',
                            adjustments: { ...adj },
                          },
                        ],
                      }));
                      notify(`Saved color preset "${name}"`);
                    }}
                    onOpenEnhance={() => setEnhanceModalOpen(true)}
                    onOpenCanvasModal={() => setCanvasModalOpen(true)}
                    onSuggestAiGrade={handleSuggestAiGrade}
                    onTriggerImportMedia={triggerGlobalImport}
                    onOpenAudioStudio={() => setAudioModalOpen(true)}
                    activeTab={inspectorTab}
                    onTabChange={setInspectorTab}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* DESKTOP STUDIO WORKSPACE (>= 640px) */
        <DesktopWorkspace
          project={project}
          currentTime={currentTime}
          duration={timelineDuration}
          isPlaying={isPlaying}
          mediaMap={mediaMapRef.current}
          selectedClipIds={selectedClipIds}
          zoomPxPerSec={zoomPxPerSec}
          snapEnabled={snapEnabled}
          canUndo={historyPast.length > 0}
          canRedo={historyFuture.length > 0}
          hasClipboard={clipboardClips.length > 0}
          capabilities={capabilities}
          compareEnabled={compareEnabled}
          compareSplitX={compareSplitX}
          previewQuality={previewQuality}
          timelineHeight={timelineHeight}
          onSeek={(t) => setCurrentTime(Math.max(0, t))}
          onSelectClips={setSelectedClipIds}
          onUpdateClip={(clipId, updater, record = true) =>
            commitProject(
              (prev) => ({
                ...prev,
                clips: prev.clips.map((c) => (c.id === clipId ? updater(c) : c)),
              }),
              record
            )
          }
          onUpdateProjectEffects={(effects) =>
            commitProject((prev) => ({
              ...prev,
              effects,
            }))
          }
          onSplitAtPlayhead={handleSplitAtPlayhead}
          onSplitClipAtTime={handleSplitClipAtTime}
          onTrimLeftToPlayhead={() => handleTrimEdgeToPlayhead('left')}
          onTrimRightToPlayhead={() => handleTrimEdgeToPlayhead('right')}
          onCutSelected={handleCutSelected}
          onCopySelected={handleCopySelected}
          onPasteAtPlayhead={handlePasteAtPlayhead}
          onDuplicateSelected={handleDuplicateSelected}
          onDeleteSelected={handleDeleteSelected}
          onRippleDeleteSelected={handleRippleDeleteSelected}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onZoomChange={setZoomPxPerSec}
          onToggleSnap={() => setSnapEnabled((s) => !s)}
          onAddTrack={addTrackHandler}
          onRemoveTrack={removeTrackHandler}
          onUpdateTrack={handleUpdateTrack}
          onUpdateTrackClips={handleUpdateTrackClips}
          onToggleTrackLock={(trackId) =>
            commitProject((prev) => ({
              ...prev,
              tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, locked: !t.locked } : t)),
            }))
          }
          onToggleTrackHide={(trackId) =>
            commitProject((prev) => ({
              ...prev,
              tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, hidden: !t.hidden } : t)),
            }))
          }
          onToggleTrackMute={(trackId) =>
            commitProject((prev) => ({
              ...prev,
              tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, muted: !t.muted } : t)),
            }))
          }
          onImportFiles={handleImportFiles}
          onAddToTimeline={handleAddToTimeline}
          onDropAssetOnTrack={handleDropAssetOnTrack}
          onTransferClipToTrack={handleTransferClipToTrack}
          onCommitClipRelease={handleCommitClipRelease}
          onCompactTrack={handleCompactTrack}
          onToggleCompare={() => setCompareEnabled((c) => !c)}
          onChangeCompareSplit={setCompareSplitX}
          onOpenEnhance={() => setEnhanceModalOpen(true)}
          onOpenCanvasModal={() => setCanvasModalOpen(true)}
          onSuggestAiGrade={handleSuggestAiGrade}
          onOpenAudioStudio={() => setAudioModalOpen(true)}
          onChangePreviewQuality={setPreviewQuality}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onStepFrame={(dir) =>
            setCurrentTime((t) => Math.max(0, t + dir / (project.canvas.fps || 30)))
          }
          onResizeTimeline={(e: React.PointerEvent<HTMLDivElement>) => {
            e.preventDefault();
            const startY = e.clientY;
            const origH = timelineHeight;
            const maxH = typeof window !== 'undefined' ? Math.round((window.innerHeight - 48) * 0.75) : 550;
            const onMove = (ev: PointerEvent) => {
              const dy = startY - ev.clientY;
              setTimelineHeight(Math.max(140, Math.min(maxH, origH + dy)));
            };
            const onUp = () => {
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', onUp);
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
          }}
          onUpdateCanvas={(nextCanvas) => {
            canvasManuallyConfiguredRef.current = true;
            commitProject((prev) => ({ ...prev, canvas: nextCanvas }));
            notify(`Canvas set to ${nextCanvas.width}×${nextCanvas.height} (${nextCanvas.aspectRatioId})`);
          }}
          onApplyTransition={handleApplyTransition}
          onRemoveTransition={handleRemoveTransition}
          onUpdateTransition={handleUpdateTransition}
          onApplySpeedToClip={handleApplySpeedToClip}
          onApplySpeedToAll={handleApplySpeedToAll}
        />
      )}

      {/* Modals */}
      <CanvasAspectModal
        open={canvasModalOpen}
        canvas={project.canvas}
        hasExistingClips={project.clips.length > 0}
        onClose={() => setCanvasModalOpen(false)}
        onApply={(nextCanvas: ProjectCanvas) => {
          canvasManuallyConfiguredRef.current = true;
          commitProject((prev) => ({ ...prev, canvas: nextCanvas }));
          notify(`Canvas set to ${nextCanvas.width}×${nextCanvas.height} (${nextCanvas.aspectRatioId})`);
        }}
      />

      <ProjectsModal
        open={projectsModalOpen}
        currentProject={project}
        projects={savedProjects}
        onClose={() => setProjectsModalOpen(false)}
        onNewProject={handleNewProject}
        onOpenProject={(id) => void handleOpenProject(id)}
        onDuplicateProject={(id) => void handleDuplicateProject(id)}
        onRenameProject={(id, name) => void handleRenameProject(id, name)}
        onDeleteProject={(id) => void handleDeleteProject(id)}
        onImportProjectFile={(f) => void handleImportProjectFile(f)}
        onExportProjectFile={handleExportProjectFile}
      />

      <AudioStudioModal
        open={audioModalOpen}
        geminiConfigured={capabilities.geminiConfigured}
        onClose={() => setAudioModalOpen(false)}
        onAddAudioBlobToTimeline={handleAddAudioBlobToTimeline}
      />

      <EnhanceStudioModal
        open={enhanceModalOpen}
        clip={primarySelectedClip}
        asset={primarySelectedAsset}
        originalUrl={primarySelectedAsset ? mediaMapRef.current.urls.get(primarySelectedAsset.id) : undefined}
        ffmpegAvailable={capabilities.ffmpegAvailable}
        onClose={() => setEnhanceModalOpen(false)}
        onApplyEnhanced={handleApplyEnhanced}
      />

      <ExportStudioModal
        open={exportModalOpen}
        project={project}
        currentTime={currentTime}
        mediaMap={mediaMapRef.current}
        capabilities={capabilities}
        onClose={() => setExportModalOpen(false)}
        onExportProjectFile={handleExportProjectFile}
      />

      {/* Non-intrusive studio toast notification */}
      {toastMsg && (
        <div className="fixed bottom-16 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl bg-[#18202C] border border-[#2C374C] text-xs font-medium text-white shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
