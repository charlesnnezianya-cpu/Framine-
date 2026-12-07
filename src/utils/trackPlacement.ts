import {
  AspectRatioId,
  MediaAsset,
  ProjectCanvas,
  StudioProject,
  TimelineClip,
  Track,
  TrackType,
} from '../types/studio';
import {
  ASPECT_RATIO_PRESETS,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_BG_REMOVAL,
  DEFAULT_TRANSFORM,
} from './presets';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Validates custom canvas dimensions without rejecting non-preset sizes like 960x540.
 */
export function validateCustomCanvasDimensions(
  rawWidth: number,
  rawHeight: number
): { width: number; height: number; valid: boolean; error?: string } {
  if (!Number.isFinite(rawWidth) || !Number.isFinite(rawHeight)) {
    return { width: 1920, height: 1080, valid: false, error: 'Enter numeric pixel dimensions.' };
  }
  const w = Math.round(rawWidth);
  const h = Math.round(rawHeight);
  if (w < 120 || h < 120) {
    return {
      width: Math.max(120, w),
      height: Math.max(120, h),
      valid: false,
      error: 'Minimum canvas dimension is 120 px.',
    };
  }
  if (w > 7680 || h > 4320) {
    return {
      width: Math.min(7680, w),
      height: Math.min(4320, h),
      valid: false,
      error: 'Maximum canvas dimension is 7680 × 4320 px.',
    };
  }
  return { width: w, height: h, valid: true };
}

/**
 * Infers an AspectRatioId & clean canvas settings for a visual asset's natural dimensions.
 */
export function inferCanvasFromVisualAsset(
  asset: MediaAsset,
  fallbackCanvas: ProjectCanvas
): ProjectCanvas {
  if (!asset.width || !asset.height) return fallbackCanvas;

  const ratio = asset.width / asset.height;
  const matchedPreset = ASPECT_RATIO_PRESETS.find((p) => {
    if (p.id === 'custom') return false;
    const pRatio = p.width / p.height;
    return Math.abs(ratio - pRatio) < 0.03;
  });

  const aspectRatioId: AspectRatioId = matchedPreset ? matchedPreset.id : 'custom';
  const fps = asset.fps && asset.fps >= 15 && asset.fps <= 120 ? asset.fps : fallbackCanvas.fps;

  return {
    ...fallbackCanvas,
    aspectRatioId,
    width: asset.width,
    height: asset.height,
    fps,
  };
}

/**
 * Normalizes any legacy empty default project loaded from IndexedDB so empty projects
 * do not show stale pre-populated empty tracks.
 */
export function normalizeLoadedProject(proj: StudioProject): StudioProject {
  const legacyDefaultIds = new Set([
    'track-overlay-1',
    'track-video-1',
    'track-audio-1',
    'track-voiceover-1',
  ]);
  const allLegacyDefault =
    proj.clips.length === 0 &&
    proj.tracks.length > 0 &&
    proj.tracks.every((t) => legacyDefaultIds.has(t.id));

  if (allLegacyDefault) {
    return { ...proj, tracks: [] };
  }
  return proj;
}

/**
 * Creates a new automatic track following strict FRAMINE track rules:
 * - First visual track -> "Main Track" (type: 'video')
 * - Subsequent visual tracks -> "Overlay 1", "Overlay 2", ... (type: 'overlay')
 * - Audio tracks -> "Audio 1", "Audio 2", ... (type: 'audio')
 */
export function createAutoTrack(
  existingTracks: Track[],
  kind: 'main' | 'overlay' | 'audio'
): { track: Track; tracks: Track[] } {
  const nextTracks = [...existingTracks];

  if (kind === 'main') {
    const track: Track = {
      id: makeId('track-main'),
      name: 'Main Track',
      type: 'video',
      locked: false,
      hidden: false,
      muted: false,
    };
    const firstAudioIdx = nextTracks.findIndex((t) => t.type === 'audio' || t.type === 'voiceover');
    if (firstAudioIdx === -1) nextTracks.push(track);
    else nextTracks.splice(firstAudioIdx, 0, track);
    return { track, tracks: nextTracks };
  }

  if (kind === 'overlay') {
    const overlayCount = nextTracks.filter((t) => t.type === 'overlay').length;
    const track: Track = {
      id: makeId('track-overlay'),
      name: `Overlay ${overlayCount + 1}`,
      type: 'overlay',
      locked: false,
      hidden: false,
      muted: false,
    };
    nextTracks.unshift(track);
    return { track, tracks: nextTracks };
  }

  const audioCount = nextTracks.filter((t) => t.type === 'audio' || t.type === 'voiceover').length;
  const track: Track = {
    id: makeId('track-audio'),
    name: `Audio ${audioCount + 1}`,
    type: 'audio',
    locked: false,
    hidden: false,
    muted: false,
  };
  nextTracks.push(track);
  return { track, tracks: nextTracks };
}

/**
 * Applies automatic timeline track creation & clip placement when importing media assets:
 * - First visual asset creates Main Track and is placed on Main Track.
 * - Additional visual assets create Overlay 1, Overlay 2, ... and are placed on their overlay track.
 * - Audio assets create Audio 1, Audio 2, ... and are placed on their audio track.
 */
export function placeImportedAssetsOnProject(
  prev: StudioProject,
  newAssets: MediaAsset[],
  playheadTime: number,
  options?: { allowAutoCanvasAdapt?: boolean; appendThumbnail?: boolean }
): { nextProject: StudioProject; lastClipId: string | null } {
  let tracks = [...prev.tracks];
  const clips = [...prev.clips];
  let canvas = prev.canvas;
  let adaptedCanvas = false;
  let lastClipId: string | null = null;

  for (const asset of newAssets) {
    if (asset.type === 'audio') {
      const created = createAutoTrack(tracks, 'audio');
      tracks = created.tracks;

      const clip: TimelineClip = {
        id: makeId('clip'),
        trackId: created.track.id,
        assetId: asset.id,
        name: asset.name,
        startTime: Number(Math.max(0, playheadTime).toFixed(3)),
        duration: Math.max(0.5, asset.duration || 5),
        sourceIn: 0,
        sourceOut: Math.max(0.5, asset.duration || 5),
        speed: 1,
        reversed: false,
        volume: 1,
        fadeIn: 0,
        fadeOut: 0,
        muted: false,
        transform: { ...DEFAULT_TRANSFORM },
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        bgRemoval: { ...DEFAULT_BG_REMOVAL },
      };
      clips.push(clip);
      lastClipId = clip.id;
    } else {
      const hasMainTrack = tracks.some((t) => t.type === 'video');
      if (!hasMainTrack) {
        const created = createAutoTrack(tracks, 'main');
        tracks = created.tracks;

        if (options?.allowAutoCanvasAdapt && !adaptedCanvas && prev.clips.length === 0) {
          canvas = inferCanvasFromVisualAsset(asset, canvas);
          adaptedCanvas = true;
        }

        const clip: TimelineClip = {
          id: makeId('clip'),
          trackId: created.track.id,
          assetId: asset.id,
          name: asset.name,
          startTime: 0,
          duration: Math.max(0.5, asset.duration || 5),
          sourceIn: 0,
          sourceOut: Math.max(0.5, asset.duration || 5),
          speed: 1,
          reversed: false,
          volume: 1,
          fadeIn: 0,
          fadeOut: 0,
          muted: false,
          transform: { ...DEFAULT_TRANSFORM },
          adjustments: { ...DEFAULT_ADJUSTMENTS },
          bgRemoval: { ...DEFAULT_BG_REMOVAL },
        };
        clips.push(clip);
        lastClipId = clip.id;
      } else {
        const created = createAutoTrack(tracks, 'overlay');
        tracks = created.tracks;

        const clip: TimelineClip = {
          id: makeId('clip'),
          trackId: created.track.id,
          assetId: asset.id,
          name: asset.name,
          startTime: Number(Math.max(0, playheadTime).toFixed(3)),
          duration: Math.max(0.5, asset.duration || 5),
          sourceIn: 0,
          sourceOut: Math.max(0.5, asset.duration || 5),
          speed: 1,
          reversed: false,
          volume: 1,
          fadeIn: 0,
          fadeOut: 0,
          muted: false,
          transform: { ...DEFAULT_TRANSFORM },
          adjustments: { ...DEFAULT_ADJUSTMENTS },
          bgRemoval: { ...DEFAULT_BG_REMOVAL },
        };
        clips.push(clip);
        lastClipId = clip.id;
      }
    }
  }

  const nextAssets = [...prev.assets, ...newAssets];
  const nextThumb =
    prev.thumbnailDataUrl ||
    (options?.appendThumbnail !== false
      ? newAssets.find((a) => a.thumbnailDataUrl)?.thumbnailDataUrl || ''
      : '');

  return {
    nextProject: {
      ...prev,
      canvas,
      thumbnailDataUrl: nextThumb,
      assets: nextAssets,
      tracks,
      clips,
    },
    lastClipId,
  };
}

/**
 * Places an existing media library asset onto the timeline.
 */
export function placeExistingAssetOnTimeline(
  prev: StudioProject,
  asset: MediaAsset,
  asOverlay: boolean,
  playheadTime: number
): { nextProject: StudioProject; clipId: string } {
  let tracks = [...prev.tracks];
  let targetTrack: Track | undefined;
  let startAt = Math.max(0, playheadTime);

  if (asset.type === 'audio') {
    const created = createAutoTrack(tracks, 'audio');
    tracks = created.tracks;
    targetTrack = created.track;
  } else {
    const mainTrack = tracks.find((t) => t.type === 'video' && !t.locked);
    if (!mainTrack) {
      const created = createAutoTrack(tracks, 'main');
      tracks = created.tracks;
      targetTrack = created.track;
      startAt = 0;
    } else if (asOverlay) {
      const created = createAutoTrack(tracks, 'overlay');
      tracks = created.tracks;
      targetTrack = created.track;
    } else {
      targetTrack = mainTrack;
      const existingOnMain = prev.clips.filter((c) => c.trackId === mainTrack.id);
      startAt =
        existingOnMain.length > 0
          ? Math.max(...existingOnMain.map((c) => c.startTime + c.duration))
          : 0;
    }
  }

  const newClip: TimelineClip = {
    id: makeId('clip'),
    trackId: targetTrack.id,
    assetId: asset.id,
    name: asset.name,
    startTime: Number(startAt.toFixed(3)),
    duration: Math.max(0.5, asset.duration || 5),
    sourceIn: 0,
    sourceOut: Math.max(0.5, asset.duration || 5),
    speed: 1,
    reversed: false,
    volume: 1,
    fadeIn: 0,
    fadeOut: 0,
    muted: false,
    transform: { ...DEFAULT_TRANSFORM },
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    bgRemoval: { ...DEFAULT_BG_REMOVAL },
  };

  return {
    nextProject: {
      ...prev,
      tracks,
      clips: [...prev.clips, newClip],
    },
    clipId: newClip.id,
  };
}

export function normalizeTrackCategory(type: TrackType): 'video' | 'overlay' | 'audio' {
  if (type === 'voiceover') return 'audio';
  return type;
}
