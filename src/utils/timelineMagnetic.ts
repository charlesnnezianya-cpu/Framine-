import { StudioProject, TimelineClip, Track, TrackType } from '../types/studio';
import { BoundaryTransitionData } from '../components/TransitionPopup';

export const BOUNDARY_ADJACENCY_TOLERANCE_SEC = 0.15;

export function roundTime3(t: number): number {
  return Number(Math.max(0, t).toFixed(3));
}

export function isVisualTrackType(type: TrackType): boolean {
  return type === 'video' || type === 'overlay';
}

export interface SnapResult {
  startTime: number;
  snapGuideTime: number | null;
  attachedToClipId: string | null;
}

/**
 * Computes magnetic snapping and automatic left-side attachment for both video and image clips
 * independently per track.
 *
 * - Main Track clips snap ONLY to Main Track clips.
 * - Overlay N clips snap ONLY to Overlay N clips.
 * - Audio tracks do not perform magnetic snapping.
 * - In 'drop' mode (imports, media-library drops, cross-track transfers), when snap is active:
 *   finds the nearest valid preceding clip to the left of `intendedStartTime` on `targetTrackId`
 *   and attaches the incoming clip's left edge cleanly to that preceding clip's right edge.
 * - In 'drag' mode (moving an existing clip along its track):
 *   magnetically snaps left/right edges to track boundaries within threshold and prevents
 *   unintended overlaps while allowing intentional explicit gaps when dragged past threshold or
 *   when `bypassSnap` / `!snapEnabled` is used.
 */
export function attachClipLeftBoundary(params: {
  clips: TimelineClip[];
  tracks: Track[];
  targetTrackId: string;
  intendedStartTime: number;
  clipDuration: number;
  ignoreClipId?: string;
  snapEnabled?: boolean;
  zoomPxPerSec: number;
  mode: 'drop' | 'drag';
  bypassSnap?: boolean;
}): SnapResult {
  const {
    clips,
    tracks,
    targetTrackId,
    intendedStartTime,
    clipDuration,
    ignoreClipId,
    snapEnabled = true,
    zoomPxPerSec,
    mode,
  } = params;

  const clampedRaw = roundTime3(intendedStartTime);
  const targetTrack = tracks.find((t) => t.id === targetTrackId);

  if (!targetTrack || !isVisualTrackType(targetTrack.type) || !snapEnabled) {
    return {
      startTime: clampedRaw,
      snapGuideTime: null,
      attachedToClipId: null,
    };
  }

  // Track-independent clip set
  const trackClips = clips
    .filter((c) => c.trackId === targetTrackId && c.id !== ignoreClipId)
    .slice()
    .sort((a, b) => a.startTime - b.startTime || a.id.localeCompare(b.id));

  if (trackClips.length === 0) {
    if (mode === 'drop') {
      return { startTime: 0, snapGuideTime: 0, attachedToClipId: null };
    }
    const zeroSnapThreshold = Math.max(0.25, 20 / Math.max(15, zoomPxPerSec));
    if (clampedRaw <= zeroSnapThreshold) {
      return { startTime: 0, snapGuideTime: 0, attachedToClipId: null };
    }
    return {
      startTime: clampedRaw,
      snapGuideTime: null,
      attachedToClipId: null,
    };
  }

  const thresholdSec = Math.max(0.2, 20 / Math.max(15, zoomPxPerSec));

  if (mode === 'drop') {
    // Automatic left-side attachment:
    // Find nearest valid preceding clip boundary to the left of intended position.
    let bestPreceding: TimelineClip | null = null;
    for (const c of trackClips) {
      const cEnd = c.startTime + c.duration;
      if (cEnd <= clampedRaw + 0.001) {
        bestPreceding = c;
      } else if (c.startTime <= clampedRaw) {
        if (clampedRaw >= c.startTime + Math.min(0.4, c.duration * 0.25)) {
          bestPreceding = c;
        }
        break;
      }
    }

    if (bestPreceding) {
      const attached = roundTime3(bestPreceding.startTime + bestPreceding.duration);
      return {
        startTime: attached,
        snapGuideTime: attached,
        attachedToClipId: bestPreceding.id,
      };
    }

    return {
      startTime: 0,
      snapGuideTime: 0,
      attachedToClipId: null,
    };
  }

  // 'drag' preview mode: compute nearest magnetic boundary for guide indicator
  const candidates: Array<{ start: number; guide: number; clipId: string | null; dist: number }> = [
    { start: 0, guide: 0, clipId: null, dist: Math.abs(clampedRaw - 0) },
  ];

  for (const c of trackClips) {
    const cEnd = roundTime3(c.startTime + c.duration);
    candidates.push({
      start: cEnd,
      guide: cEnd,
      clipId: c.id,
      dist: Math.abs(clampedRaw - cEnd),
    });
    candidates.push({
      start: roundTime3(c.startTime),
      guide: roundTime3(c.startTime),
      clipId: c.id,
      dist: Math.abs(clampedRaw - c.startTime),
    });
    const flushBefore = roundTime3(c.startTime - clipDuration);
    if (flushBefore >= 0) {
      candidates.push({
        start: flushBefore,
        guide: roundTime3(c.startTime),
        clipId: c.id,
        dist: Math.abs(clampedRaw + clipDuration - c.startTime),
      });
    }
  }

  candidates.sort((a, b) => a.dist - b.dist);
  const nearest = candidates[0];
  if (nearest && nearest.dist <= thresholdSec) {
    return {
      startTime: nearest.start,
      snapGuideTime: nearest.guide,
      attachedToClipId: nearest.clipId,
    };
  }

  return {
    startTime: clampedRaw,
    snapGuideTime: null,
    attachedToClipId: null,
  };
}

/**
 * Compacts all clips on a single visual track so the first clip anchors at 00:00
 * and every subsequent clip attaches flush to the preceding clip's end,
 * without modifying any clip on any other track or audio tracks.
 */
export function compactVisualTrackClips(
  clips: TimelineClip[],
  tracks: Track[],
  trackId: string
): TimelineClip[] {
  const track = tracks.find((t) => t.id === trackId);
  if (!track || !isVisualTrackType(track.type)) return clips;

  const trackClips = clips
    .filter((c) => c.trackId === trackId)
    .slice()
    .sort((a, b) => a.startTime - b.startTime || a.id.localeCompare(b.id));

  if (trackClips.length === 0) return clips;

  let cursor = 0;
  const nextStarts = new Map<string, number>();

  for (const c of trackClips) {
    const start = roundTime3(cursor);
    if (Math.abs(c.startTime - start) > 0.0005) {
      nextStarts.set(c.id, start);
    }
    cursor = roundTime3(start + c.duration);
  }

  if (nextStarts.size === 0) return clips;

  return clips.map((c) => {
    const startTime = nextStarts.get(c.id);
    return startTime !== undefined ? { ...c, startTime } : c;
  });
}

function getOrderedMovedGroup(
  clips: TimelineClip[],
  movedIdsInput: string[],
  sourceTrackId: string
): TimelineClip[] {
  const wanted = new Set(movedIdsInput);
  return clips
    .filter((c) => wanted.has(c.id) && c.trackId === sourceTrackId)
    .slice()
    .sort((a, b) => a.startTime - b.startTime || a.id.localeCompare(b.id));
}

function computeInsertionIndex(
  others: TimelineClip[],
  anchorTimeSec: number
): number {
  for (let i = 0; i < others.length; i++) {
    const c = others[i];
    const midpoint = c.startTime + c.duration * 0.5;
    if (anchorTimeSec < midpoint) {
      return i;
    }
  }
  return others.length;
}

/**
 * Computes insertion-position feedback and resulting zero-point-anchored order
 * while dragging a single clip or multi-selected group, without mutating permanent state.
 */
export function computeVisualReleasePreview(params: {
  clips: TimelineClip[];
  tracks: Track[];
  movedClipId: string;
  movedClipIds?: string[];
  targetTrackId: string;
  releasedStartTime: number;
  pointerTimeSec?: number;
}): {
  snapTime: number;
  guideTime: number | null;
  visualGuideTime: number | null;
  insertIdx: number;
  orderedIds: string[];
} {
  const {
    clips,
    tracks,
    movedClipId,
    movedClipIds,
    targetTrackId,
    releasedStartTime,
    pointerTimeSec,
  } = params;
  const primaryClip = clips.find((c) => c.id === movedClipId);
  const targetTrack = tracks.find((t) => t.id === targetTrackId);
  const clampedRelease = roundTime3(releasedStartTime);

  if (!primaryClip || !targetTrack || !isVisualTrackType(targetTrack.type)) {
    return {
      snapTime: clampedRelease,
      guideTime: null,
      visualGuideTime: null,
      insertIdx: 0,
      orderedIds: movedClipIds?.length ? movedClipIds : [movedClipId],
    };
  }

  const groupIds =
    movedClipIds && movedClipIds.length > 0 ? movedClipIds : [movedClipId];
  const movedGroup = getOrderedMovedGroup(clips, groupIds, primaryClip.trackId);
  const movedSet = new Set(movedGroup.map((c) => c.id));
  const groupDuration = movedGroup.reduce((sum, c) => sum + c.duration, 0);

  const others = clips
    .filter((c) => c.trackId === targetTrackId && !movedSet.has(c.id))
    .slice()
    .sort((a, b) => a.startTime - b.startTime || a.id.localeCompare(b.id));

  if (others.length === 0) {
    return {
      snapTime: 0,
      guideTime: 0,
      visualGuideTime: 0,
      insertIdx: 0,
      orderedIds: movedGroup.map((c) => c.id),
    };
  }

  const anchorTime =
    pointerTimeSec !== undefined
      ? Math.max(0, pointerTimeSec)
      : roundTime3(clampedRelease + groupDuration * 0.5);
  const insertIdx = computeInsertionIndex(others, anchorTime);

  // Visual insertion guide on the currently displayed pre-release track layout
  const visualGuideTime =
    insertIdx === 0
      ? roundTime3(others[0].startTime)
      : roundTime3(others[insertIdx - 1].startTime + others[insertIdx - 1].duration);

  const ordered = [...others.slice(0, insertIdx), ...movedGroup, ...others.slice(insertIdx)];
  let cursor = 0;
  let movedSnapStart = 0;
  for (const c of ordered) {
    const start = roundTime3(cursor);
    if (c.id === movedGroup[0]?.id) {
      movedSnapStart = start;
    }
    cursor = roundTime3(start + c.duration);
  }

  return {
    snapTime: movedSnapStart,
    guideTime: visualGuideTime,
    visualGuideTime,
    insertIdx,
    orderedIds: ordered.map((c) => c.id),
  };
}

/**
 * Commits a clip or multi-clip group drag release cleanly:
 * - Audio tracks: moves to target track preserving audio independence without visual reordering.
 * - Visual tracks (Main Track + all Overlays):
 *   1. If transferred from another visual track, closes the source track gap and anchors its first clip at 00:00.
 *   2. Inserts the dragged clip or multi-selected group (preserving internal order) at the intended destination.
 *   3. Recalculates every affected clip position on the destination track starting at 00:00 with zero gaps.
 *   4. Preserves all clip IDs, media sources, durations, in/out points, effects, filters, transforms, keyframes, and valid transitions.
 */
export function snapVisualClipOnRelease(params: {
  project: StudioProject;
  movedClipId: string;
  movedClipIds?: string[];
  targetTrackId: string;
  releasedStartTime: number;
  pointerTimeSec?: number;
}): StudioProject {
  const {
    project,
    movedClipId,
    movedClipIds,
    targetTrackId,
    releasedStartTime,
    pointerTimeSec,
  } = params;

  const primaryClip = project.clips.find((c) => c.id === movedClipId);
  if (!primaryClip) return project;

  const srcTrack = project.tracks.find((t) => t.id === primaryClip.trackId);
  const dstTrack = project.tracks.find((t) => t.id === targetTrackId);
  if (!srcTrack || !dstTrack || dstTrack.locked) return project;

  // Never cross between audio and visual tracks
  if (isVisualTrackType(srcTrack.type) !== isVisualTrackType(dstTrack.type)) {
    return project;
  }

  const requestedIds =
    movedClipIds && movedClipIds.length > 0 ? movedClipIds : [movedClipId];
  const movedGroup = getOrderedMovedGroup(project.clips, requestedIds, primaryClip.trackId);
  if (movedGroup.length === 0) return project;

  const movedSet = new Set(movedGroup.map((c) => c.id));
  const clampedRelease = roundTime3(releasedStartTime);

  // Audio tracks retain independent free positioning
  if (!isVisualTrackType(dstTrack.type)) {
    const delta = roundTime3(clampedRelease - primaryClip.startTime);
    const nextClips = project.clips.map((c) =>
      movedSet.has(c.id)
        ? {
            ...c,
            trackId: targetTrackId,
            startTime: roundTime3(Math.max(0, c.startTime + delta)),
          }
        : c
    );
    return { ...project, clips: nextClips };
  }

  const oldTrackId = primaryClip.trackId;
  const groupDuration = movedGroup.reduce((sum, c) => sum + c.duration, 0);

  // Determine destination insertion index relative to existing destination clips
  const dstOthers = project.clips
    .filter((c) => c.trackId === targetTrackId && !movedSet.has(c.id))
    .slice()
    .sort((a, b) => a.startTime - b.startTime || a.id.localeCompare(b.id));

  const anchorTime =
    pointerTimeSec !== undefined
      ? Math.max(0, pointerTimeSec)
      : roundTime3(clampedRelease + groupDuration * 0.5);
  const insertIdx = computeInsertionIndex(dstOthers, anchorTime);

  const orderedDestination = [
    ...dstOthers.slice(0, insertIdx),
    ...movedGroup,
    ...dstOthers.slice(insertIdx),
  ];

  const destinationStarts = new Map<string, number>();
  let cursor = 0;
  for (const c of orderedDestination) {
    const start = roundTime3(cursor);
    destinationStarts.set(c.id, start);
    cursor = roundTime3(start + c.duration);
  }

  let nextClips = project.clips.map((c) => {
    if (movedSet.has(c.id)) {
      return {
        ...c,
        trackId: targetTrackId,
        startTime: destinationStarts.get(c.id) ?? clampedRelease,
      };
    }
    const nextStart = destinationStarts.get(c.id);
    return nextStart !== undefined ? { ...c, startTime: nextStart } : c;
  });

  // If transferred away from another visual track, compact that source track cleanly to 00:00
  if (oldTrackId !== targetTrackId) {
    nextClips = compactVisualTrackClips(nextClips, project.tracks, oldTrackId);
  }

  const nextTransitions = pruneStaleTransitions(project.transitions, project.tracks, nextClips);

  return {
    ...project,
    clips: nextClips,
    transitions: nextTransitions,
  };
}

/**
 * Removes any transition entries whose trackId:leftId:rightId boundary no longer exists cleanly.
 */
export function pruneStaleTransitions(
  transitions: Record<string, BoundaryTransitionData> | undefined,
  tracks: Track[],
  clips: TimelineClip[]
): Record<string, BoundaryTransitionData> | undefined {
  if (!transitions) return transitions;
  const boundaries = detectTrackTransitionBoundaries(tracks, clips, transitions);
  const validKeys = new Set<string>();
  for (const list of Object.values(boundaries)) {
    for (const b of list) {
      validKeys.add(b.key);
    }
  }
  let changed = false;
  const cleaned: Record<string, BoundaryTransitionData> = {};
  for (const [key, val] of Object.entries(transitions)) {
    if (validKeys.has(key)) {
      cleaned[key] = val;
    } else {
      changed = true;
    }
  }
  return changed ? cleaned : transitions;
}

/**
 * Resolves any overlap on `targetTrackId` after inserting or dropping `placedClipId`
 * by shifting colliding subsequent clips on `targetTrackId` rightward cleanly so zero overlap occurs.
 * Clips on all other tracks remain completely untouched.
 */
export function resolveTrackOverlapsAfterPlacement(
  clips: TimelineClip[],
  targetTrackId: string,
  placedClipId: string
): TimelineClip[] {
  const placed = clips.find((c) => c.id === placedClipId);
  if (!placed || placed.trackId !== targetTrackId) return clips;

  const trackOthers = clips
    .filter((c) => c.trackId === targetTrackId && c.id !== placedClipId)
    .slice()
    .sort((a, b) => a.startTime - b.startTime || a.id.localeCompare(b.id));

  let cursorEnd = roundTime3(placed.startTime + placed.duration);
  const updatedStarts = new Map<string, number>();

  for (const c of trackOthers) {
    if (c.startTime >= placed.startTime - 0.01 && c.startTime < cursorEnd - 0.001) {
      const newStart = cursorEnd;
      updatedStarts.set(c.id, newStart);
      cursorEnd = roundTime3(newStart + c.duration);
    } else if (c.startTime + c.duration > cursorEnd) {
      cursorEnd = roundTime3(c.startTime + c.duration);
    }
  }

  if (updatedStarts.size === 0) return clips;

  return clips.map((c) => {
    const nextStart = updatedStarts.get(c.id);
    return nextStart !== undefined ? { ...c, startTime: nextStart } : c;
  });
}

/**
 * Transfers a clip cleanly from its current visual track to `targetTrackId` without creating duplicates,
 * preserving identity, asset, duration, in/out points, and properties, closing source-track gap,
 * and applying destination-track magnetic return/attachment rules.
 */
export function transferClipBetweenTracks(params: {
  project: StudioProject;
  clipId: string;
  targetTrackId: string;
  intendedStartTime: number;
  snapEnabled?: boolean;
  zoomPxPerSec?: number;
  bypassSnap?: boolean;
}): StudioProject {
  const { project, clipId, targetTrackId, intendedStartTime } = params;
  return snapVisualClipOnRelease({
    project,
    movedClipId: clipId,
    targetTrackId,
    releasedStartTime: intendedStartTime,
  });
}

/**
 * Deletes the specified clips and (when `rippleVisualTracks` is enabled) automatically closes
 * gaps on each clip's track independently while pruning orphaned transitions.
 */
export function deleteClipsWithRipple(
  project: StudioProject,
  clipIdsToRemove: string[],
  rippleVisualTracks: boolean
): StudioProject {
  if (clipIdsToRemove.length === 0) return project;
  const removeSet = new Set(clipIdsToRemove);
  const removedClips = project.clips.filter((c) => removeSet.has(c.id));
  if (removedClips.length === 0) return project;

  const visualTrackIds = new Set(
    project.tracks.filter((t) => isVisualTrackType(t.type)).map((t) => t.id)
  );

  let nextClips = project.clips.filter((c) => !removeSet.has(c.id));

  if (rippleVisualTracks) {
    const byTrack = new Map<string, TimelineClip[]>();
    for (const rc of removedClips) {
      if (visualTrackIds.has(rc.trackId)) {
        const list = byTrack.get(rc.trackId) ?? [];
        list.push(rc);
        byTrack.set(rc.trackId, list);
      }
    }

    for (const [trackId, trackRemoved] of byTrack.entries()) {
      const sortedDesc = [...trackRemoved].sort((a, b) => b.startTime - a.startTime);
      for (const rc of sortedDesc) {
        const gapEnd = rc.startTime + rc.duration;
        nextClips = nextClips.map((c) => {
          if (c.trackId === trackId && c.startTime >= gapEnd - 0.005) {
            return {
              ...c,
              startTime: roundTime3(c.startTime - rc.duration),
            };
          }
          return c;
        });
      }
      nextClips = compactVisualTrackClips(nextClips, project.tracks, trackId);
    }
  }

  const nextTransitions = pruneStaleTransitions(project.transitions, project.tracks, nextClips);

  return {
    ...project,
    clips: nextClips,
    transitions: nextTransitions,
  };
}

export interface TrackTransitionBoundary {
  key: string;
  trackId: string;
  leftClip: TimelineClip;
  rightClip: TimelineClip;
  boundaryTime: number;
  hasTransition: boolean;
  transitionData?: BoundaryTransitionData;
}

/**
 * Dynamically computes every adjacent clip boundary across all visual tracks (Main Track + Overlay tracks).
 * Works uniformly for any number of clips (2 -> 1 boundary, 3 -> 2 boundaries, 4 -> 3, 6 -> 5, N -> N-1).
 * Excludes audio/voiceover tracks.
 */
export function detectTrackTransitionBoundaries(
  tracks: Track[],
  clips: TimelineClip[],
  transitions?: Record<string, BoundaryTransitionData>
): Record<string, TrackTransitionBoundary[]> {
  const result: Record<string, TrackTransitionBoundary[]> = {};

  for (const track of tracks) {
    if (!isVisualTrackType(track.type)) {
      result[track.id] = [];
      continue;
    }

    const rowClips = clips
      .filter((c) => c.trackId === track.id)
      .slice()
      .sort((a, b) => a.startTime - b.startTime || a.id.localeCompare(b.id));

    const boundaries: TrackTransitionBoundary[] = [];
    for (let i = 0; i < rowClips.length - 1; i++) {
      const left = rowClips[i];
      const right = rowClips[i + 1];
      const leftEnd = left.startTime + left.duration;
      if (Math.abs(right.startTime - leftEnd) <= BOUNDARY_ADJACENCY_TOLERANCE_SEC) {
        const boundaryKey = `${track.id}:${left.id}:${right.id}`;
        const existing = transitions?.[boundaryKey];
        boundaries.push({
          key: boundaryKey,
          trackId: track.id,
          leftClip: left,
          rightClip: right,
          boundaryTime: roundTime3((leftEnd + right.startTime) / 2),
          hasTransition: Boolean(existing),
          transitionData: existing,
        });
      }
    }

    result[track.id] = boundaries;
  }

  return result;
}
