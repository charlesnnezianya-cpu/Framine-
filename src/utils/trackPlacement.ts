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
import {
  attachClipLeftBoundary,
  compactVisualTrackClips,
  resolveTrackOverlapsAfterPlacement,
  roundTime3,
} from './timelineMagnetic';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeTrackCategory(type: TrackType): 'video' | 'overlay' | 'audio' {
  if (type === 'voiceover') return 'audio';
  return type;
}

export function parseOverlayNumber(name: string): number | null {
  const m = /overlay\s+(\d+)/i.exec(name);
  return m ? Number(m[1]) : null;
}

export function parseAudioNumber(name: string): number | null {
  const m = /(?:audio|voice)\s*(\d+)/i.exec(name);
  return m ? Number(m[1]) : null;
}

/**
 * Enforces exact vertical timeline track order from TOP to BOTTOM:
 * 1. Highest overlay tracks (Overlay N, ..., Overlay 2)
 * 2. Overlay 1 (immediately above Main Track)
 * 3. Main Track (type: 'video')
 * 4. Audio tracks (Audio 1, Audio 2, ...) at the very bottom
 *
 * Preserves track IDs so clip ownership and positions are never mutated.
 */
export function sortTracksTopToBottom(tracks: Track[]): Track[] {
  const indexed = tracks.map((t, idx) => ({ t, idx }));
  const overlays = indexed
    .filter((x) => normalizeTrackCategory(x.t.type) === 'overlay')
    .sort((a, b) => {
      const na = parseOverlayNumber(a.t.name);
      const nb = parseOverlayNumber(b.t.name);
      if (na !== null && nb !== null && na !== nb) return nb - na; // Highest Overlay N on top, Overlay 1 just above Main Track
      if (na !== null && nb === null) return -1;
      if (na === null && nb !== null) return 1;
      return b.idx - a.idx;
    })
    .map((x) => x.t);

  const mains = indexed
    .filter((x) => normalizeTrackCategory(x.t.type) === 'video')
    .map((x) => x.t);

  const audios = indexed
    .filter((x) => normalizeTrackCategory(x.t.type) === 'audio')
    .sort((a, b) => {
      const na = parseAudioNumber(a.t.name);
      const nb = parseAudioNumber(b.t.name);
      if (na !== null && nb !== null && na !== nb) return na - nb;
      return a.idx - b.idx;
    })
    .map((x) => x.t);

  return [...overlays, ...mains, ...audios];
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
 * Ensures Main Track exists and exactly ONE primary Overlay 1 exists immediately above Main Track.
 * Never automatically creates Overlay 2, Overlay 3, or duplicate overlays.
 */
export function ensureMainAndPrimaryOverlay(existingTracks: Track[]): {
  mainTrack: Track;
  overlay1Track: Track;
  tracks: Track[];
} {
  let working = [...existingTracks];

  let mainTrack = working.find((t) => t.type === 'video');
  if (!mainTrack) {
    mainTrack = {
      id: makeId('track-main'),
      name: 'Main Track',
      type: 'video',
      locked: false,
      hidden: false,
      muted: false,
    };
    working.push(mainTrack);
  }

  let overlay1Track =
    working.find((t) => t.type === 'overlay' && parseOverlayNumber(t.name) === 1) ??
    working.find((t) => t.type === 'overlay');

  if (!overlay1Track) {
    overlay1Track = {
      id: makeId('track-overlay'),
      name: 'Overlay 1',
      type: 'overlay',
      locked: false,
      hidden: false,
      muted: false,
    };
    working.push(overlay1Track);
  }

  return {
    mainTrack,
    overlay1Track,
    tracks: sortTracksTopToBottom(working),
  };
}

/**
 * Normalizes loaded projects:
 * - Clears legacy pre-populated empty tracks if project has 0 clips.
 * - Ensures any project with visual tracks has Overlay 1 immediately above Main Track
 *   and enforces top-to-bottom track ordering without modifying clip ownership or positions.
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

  if (proj.tracks.length === 0) return proj;

  const hasMain = proj.tracks.some((t) => t.type === 'video');
  const nextTracks = hasMain
    ? ensureMainAndPrimaryOverlay(proj.tracks).tracks
    : sortTracksTopToBottom(proj.tracks);

  return { ...proj, tracks: nextTracks };
}

/**
 * Creates a new automatic track following strict FRAMINE track order rules:
 * - Main Track ('main') -> 'Main Track' (video), only one primary main track
 * - Overlay ('overlay') -> 'Overlay 1', 'Overlay 2', ... stacked above lower overlays
 * - Audio ('audio') -> 'Audio 1', 'Audio 2', ... placed at the bottom below Main Track
 */
export function createAutoTrack(
  existingTracks: Track[],
  kind: 'main' | 'overlay' | 'audio'
): { track: Track; tracks: Track[] } {
  const nextTracks = [...existingTracks];

  if (kind === 'main') {
    const existingMain = nextTracks.find((t) => t.type === 'video');
    if (existingMain) {
      return { track: existingMain, tracks: sortTracksTopToBottom(nextTracks) };
    }
    const track: Track = {
      id: makeId('track-main'),
      name: 'Main Track',
      type: 'video',
      locked: false,
      hidden: false,
      muted: false,
    };
    nextTracks.push(track);
    return { track, tracks: sortTracksTopToBottom(nextTracks) };
  }

  if (kind === 'overlay') {
    const existingOverlays = nextTracks.filter((t) => t.type === 'overlay');
    const maxNum = existingOverlays.reduce((max, t, idx) => {
      const parsed = parseOverlayNumber(t.name);
      return Math.max(max, parsed ?? idx + 1);
    }, 0);
    const nextNum = maxNum + 1;
    const track: Track = {
      id: makeId('track-overlay'),
      name: `Overlay ${nextNum}`,
      type: 'overlay',
      locked: false,
      hidden: false,
      muted: false,
    };
    nextTracks.push(track);
    return { track, tracks: sortTracksTopToBottom(nextTracks) };
  }

  const existingAudios = nextTracks.filter((t) => normalizeTrackCategory(t.type) === 'audio');
  const maxAudioNum = existingAudios.reduce((max, t, idx) => {
    const parsed = parseAudioNumber(t.name);
    return Math.max(max, parsed ?? idx + 1);
  }, 0);
  const track: Track = {
    id: makeId('track-audio'),
    name: `Audio ${maxAudioNum + 1}`,
    type: 'audio',
    locked: false,
    hidden: false,
    muted: false,
  };
  nextTracks.push(track);
  return { track, tracks: sortTracksTopToBottom(nextTracks) };
}

function buildClipFromAsset(asset: MediaAsset, trackId: string, startTime: number): TimelineClip {
  const dur = Math.max(0.5, asset.duration || 5);
  return {
    id: makeId('clip'),
    trackId,
    assetId: asset.id,
    name: asset.name,
    startTime: roundTime3(startTime),
    duration: dur,
    sourceIn: 0,
    sourceOut: dur,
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
}

/**
 * Places imported media assets onto the timeline:
 * - Visual assets with NO explicit targetTrackId go onto Main Track with magnetic left-side
 *   attachment, while ensuring ONE empty Overlay 1 lane sits immediately above Main Track.
 *   Never auto-creates Overlay 2 or higher.
 * - Visual assets dropped onto a specific track (e.g., Overlay 1 or Overlay 2) attach magnetically on that track.
 * - Audio assets go onto an Audio track at the bottom below Main Track.
 */
export function placeImportedAssetsOnProject(
  prev: StudioProject,
  newAssets: MediaAsset[],
  playheadTime: number,
  options?: {
    allowAutoCanvasAdapt?: boolean;
    appendThumbnail?: boolean;
    targetTrackId?: string;
    snapEnabled?: boolean;
    zoomPxPerSec?: number;
  }
): { nextProject: StudioProject; lastClipId: string | null } {
  let tracks = [...prev.tracks];
  let clips = [...prev.clips];
  let canvas = prev.canvas;
  let adaptedCanvas = false;
  let lastClipId: string | null = null;
  const zoomPxPerSec = options?.zoomPxPerSec ?? 60;
  let runningIntendedTime = Math.max(0, playheadTime);

  const explicitTargetTrack = options?.targetTrackId
    ? tracks.find((t) => t.id === options.targetTrackId && !t.locked)
    : undefined;

  for (const asset of newAssets) {
    if (asset.type === 'audio') {
      const targetAudioTrack =
        explicitTargetTrack && normalizeTrackCategory(explicitTargetTrack.type) === 'audio'
          ? explicitTargetTrack
          : (() => {
              const existingEmptyAudio = tracks.find(
                (t) =>
                  normalizeTrackCategory(t.type) === 'audio' &&
                  !t.locked &&
                  !clips.some((c) => c.trackId === t.id)
              );
              if (existingEmptyAudio) return existingEmptyAudio;
              const created = createAutoTrack(tracks, 'audio');
              tracks = created.tracks;
              return created.track;
            })();

      const clip = buildClipFromAsset(asset, targetAudioTrack.id, runningIntendedTime);
      clips = [...clips, clip];
      runningIntendedTime = roundTime3(clip.startTime + clip.duration);
      lastClipId = clip.id;
    } else if (
      explicitTargetTrack &&
      normalizeTrackCategory(explicitTargetTrack.type) !== 'audio'
    ) {
      if (!tracks.some((t) => t.type === 'overlay')) {
        const ensured = ensureMainAndPrimaryOverlay(tracks);
        tracks = ensured.tracks;
      }
      const dur = Math.max(0.5, asset.duration || 5);
      const snap = attachClipLeftBoundary({
        clips,
        tracks,
        targetTrackId: explicitTargetTrack.id,
        intendedStartTime: runningIntendedTime,
        clipDuration: dur,
        snapEnabled: true,
        zoomPxPerSec,
        mode: 'drop',
      });
      const clip = buildClipFromAsset(asset, explicitTargetTrack.id, snap.startTime);
      clips = resolveTrackOverlapsAfterPlacement([...clips, clip], explicitTargetTrack.id, clip.id);
      clips = compactVisualTrackClips(clips, tracks, explicitTargetTrack.id);
      const placed = clips.find((c) => c.id === clip.id) ?? clip;
      runningIntendedTime = roundTime3(placed.startTime + placed.duration);
      lastClipId = clip.id;
    } else {
      const hadNoVisualClips = !clips.some((c) => {
        const tr = tracks.find((t) => t.id === c.trackId);
        return tr && normalizeTrackCategory(tr.type) !== 'audio';
      });
      const ensured = ensureMainAndPrimaryOverlay(tracks);
      tracks = ensured.tracks;
      const mainTrack = ensured.mainTrack;

      if (options?.allowAutoCanvasAdapt && !adaptedCanvas && hadNoVisualClips && prev.clips.length === 0) {
        canvas = inferCanvasFromVisualAsset(asset, canvas);
        adaptedCanvas = true;
      }

      const mainClips = clips.filter((c) => c.trackId === mainTrack.id);
      const intendedOnMain =
        mainClips.length > 0
          ? Math.max(...mainClips.map((c) => c.startTime + c.duration))
          : 0;
      const dur = Math.max(0.5, asset.duration || 5);
      const snap = attachClipLeftBoundary({
        clips,
        tracks,
        targetTrackId: mainTrack.id,
        intendedStartTime: intendedOnMain,
        clipDuration: dur,
        snapEnabled: true,
        zoomPxPerSec,
        mode: 'drop',
      });
      const clip = buildClipFromAsset(asset, mainTrack.id, snap.startTime);
      clips = resolveTrackOverlapsAfterPlacement([...clips, clip], mainTrack.id, clip.id);
      clips = compactVisualTrackClips(clips, tracks, mainTrack.id);
      lastClipId = clip.id;
    }
  }

  tracks = sortTracksTopToBottom(tracks);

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
 * Places an existing media library asset onto a specific track and timeline position,
 * enforcing magnetic left-side attachment for both videos and pictures on visual tracks.
 */
export function placeAssetAtTrackPosition(
  prev: StudioProject,
  asset: MediaAsset,
  targetTrackId: string,
  intendedStartTime: number,
  options?: { snapEnabled?: boolean; zoomPxPerSec?: number; bypassSnap?: boolean }
): { nextProject: StudioProject; clipId: string } | null {
  const track = prev.tracks.find((t) => t.id === targetTrackId);
  if (!track || track.locked) return null;

  const trackIsAudio = normalizeTrackCategory(track.type) === 'audio';
  if ((asset.type === 'audio') !== trackIsAudio) return null;

  const dur = Math.max(0.5, asset.duration || 5);
  const snap = attachClipLeftBoundary({
    clips: prev.clips,
    tracks: prev.tracks,
    targetTrackId: track.id,
    intendedStartTime,
    clipDuration: dur,
    snapEnabled: true,
    zoomPxPerSec: options?.zoomPxPerSec ?? 60,
    mode: 'drop',
  });

  const newClip = buildClipFromAsset(asset, track.id, snap.startTime);
  let nextClips = [...prev.clips, newClip];
  if (!trackIsAudio) {
    nextClips = resolveTrackOverlapsAfterPlacement(nextClips, track.id, newClip.id);
    nextClips = compactVisualTrackClips(nextClips, prev.tracks, track.id);
  }

  return {
    nextProject: {
      ...prev,
      tracks: sortTracksTopToBottom(prev.tracks),
      clips: nextClips,
    },
    clipId: newClip.id,
  };
}

/**
 * Places an existing media library asset onto the timeline:
 * - Ensures Main Track + single Overlay 1 exist for visual footage (never auto-creating Overlay 2+).
 * - Adds visual clips to Main Track (or existing Overlay 1 if asOverlay=true) with magnetic attachment.
 */
export function placeExistingAssetOnTimeline(
  prev: StudioProject,
  asset: MediaAsset,
  asOverlay: boolean,
  playheadTime: number,
  options?: { targetTrackId?: string; snapEnabled?: boolean; zoomPxPerSec?: number }
): { nextProject: StudioProject; clipId: string } {
  let tracks = [...prev.tracks];
  let targetTrack: Track | undefined;
  let startAt = Math.max(0, playheadTime);
  const dur = Math.max(0.5, asset.duration || 5);
  const zoomPxPerSec = options?.zoomPxPerSec ?? 60;

  if (asset.type === 'audio') {
    const requestedAudio = options?.targetTrackId
      ? tracks.find(
          (t) =>
            t.id === options.targetTrackId &&
            !t.locked &&
            normalizeTrackCategory(t.type) === 'audio'
        )
      : undefined;
    if (requestedAudio) {
      targetTrack = requestedAudio;
    } else {
      const existingEmptyAudio = tracks.find(
        (t) =>
          normalizeTrackCategory(t.type) === 'audio' &&
          !t.locked &&
          !prev.clips.some((c) => c.trackId === t.id)
      );
      if (existingEmptyAudio) {
        targetTrack = existingEmptyAudio;
      } else {
        const created = createAutoTrack(tracks, 'audio');
        tracks = created.tracks;
        targetTrack = created.track;
      }
    }
  } else {
    const ensured = ensureMainAndPrimaryOverlay(tracks);
    tracks = ensured.tracks;

    if (asOverlay) {
      const requestedOverlay = options?.targetTrackId
        ? tracks.find((t) => t.id === options.targetTrackId && !t.locked && t.type === 'overlay')
        : undefined;
      targetTrack = requestedOverlay ?? ensured.overlay1Track;

      const existingOnOverlay = prev.clips.filter((c) => c.trackId === targetTrack!.id);
      const intended =
        existingOnOverlay.length > 0
          ? Math.max(...existingOnOverlay.map((c) => c.startTime + c.duration), startAt)
          : startAt;
      const snap = attachClipLeftBoundary({
        clips: prev.clips,
        tracks,
        targetTrackId: targetTrack.id,
        intendedStartTime: intended,
        clipDuration: dur,
        snapEnabled: true,
        zoomPxPerSec,
        mode: 'drop',
      });
      startAt = snap.startTime;
    } else {
      const requestedVisual = options?.targetTrackId
        ? tracks.find(
            (t) =>
              t.id === options.targetTrackId &&
              !t.locked &&
              normalizeTrackCategory(t.type) !== 'audio'
          )
        : undefined;
      targetTrack = requestedVisual ?? ensured.mainTrack;

      const existingOnTrack = prev.clips.filter((c) => c.trackId === targetTrack!.id);
      const intended =
        existingOnTrack.length > 0
          ? Math.max(...existingOnTrack.map((c) => c.startTime + c.duration))
          : 0;
      const snap = attachClipLeftBoundary({
        clips: prev.clips,
        tracks,
        targetTrackId: targetTrack.id,
        intendedStartTime: intended,
        clipDuration: dur,
        snapEnabled: true,
        zoomPxPerSec,
        mode: 'drop',
      });
      startAt = snap.startTime;
    }
  }

  tracks = sortTracksTopToBottom(tracks);

  const newClip = buildClipFromAsset(asset, targetTrack.id, startAt);
  let nextClips = [...prev.clips, newClip];
  if (normalizeTrackCategory(targetTrack.type) !== 'audio') {
    nextClips = resolveTrackOverlapsAfterPlacement(nextClips, targetTrack.id, newClip.id);
    nextClips = compactVisualTrackClips(nextClips, tracks, targetTrack.id);
  }

  return {
    nextProject: {
      ...prev,
      tracks,
      clips: nextClips,
    },
    clipId: newClip.id,
  };
}
