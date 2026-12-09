import {
  MediaAsset,
  SpeedCurveConfig,
  SpeedCurvePoint,
  SpeedCurvePresetId,
  SpeedMode,
  StudioProject,
  TimelineClip,
  Track,
} from '../types/studio';
import {
  compactVisualTrackClips,
  isVisualTrackType,
  pruneStaleTransitions,
  roundTime3,
} from './timelineMagnetic';

export const MIN_SPEED = 0.25;
export const MAX_SPEED = 2.0;
export const DEFAULT_SPEED = 1.0;

export const NORMAL_SPEED_PRESETS = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0] as const;

export interface SpeedCurvePresetMeta {
  id: Exclude<SpeedCurvePresetId, 'custom'>;
  name: string;
  description: string;
  points: Array<{ position: number; speed: number; handleTension?: number; interpolation?: 'smooth' | 'linear' }>;
}

export const SPEED_CURVE_PRESETS: SpeedCurvePresetMeta[] = [
  {
    id: 'montage',
    name: 'Montage',
    description: 'Rhythmic fast-slow-fast energy ramps',
    points: [
      { position: 0, speed: 1.65, handleTension: 0.75, interpolation: 'smooth' },
      { position: 0.28, speed: 0.65, handleTension: 0.85, interpolation: 'smooth' },
      { position: 0.55, speed: 1.8, handleTension: 0.85, interpolation: 'smooth' },
      { position: 0.78, speed: 0.7, handleTension: 0.85, interpolation: 'smooth' },
      { position: 1, speed: 1.55, handleTension: 0.75, interpolation: 'smooth' },
    ],
  },
  {
    id: 'hero',
    name: 'Hero',
    description: 'Fast rush into dramatic slow-motion focus',
    points: [
      { position: 0, speed: 1.85, handleTension: 0.8, interpolation: 'smooth' },
      { position: 0.3, speed: 0.45, handleTension: 0.85, interpolation: 'smooth' },
      { position: 0.68, speed: 0.45, handleTension: 0.85, interpolation: 'smooth' },
      { position: 1, speed: 1.8, handleTension: 0.8, interpolation: 'smooth' },
    ],
  },
  {
    id: 'bullet-time',
    name: 'Bullet Time',
    description: 'Deep mid-clip slow-motion freeze ramp',
    points: [
      { position: 0, speed: 1.7, handleTension: 0.8, interpolation: 'smooth' },
      { position: 0.25, speed: 0.3, handleTension: 0.9, interpolation: 'smooth' },
      { position: 0.5, speed: 0.25, handleTension: 0.9, interpolation: 'smooth' },
      { position: 0.75, speed: 0.3, handleTension: 0.9, interpolation: 'smooth' },
      { position: 1, speed: 1.7, handleTension: 0.8, interpolation: 'smooth' },
    ],
  },
  {
    id: 'flash-in',
    name: 'Flash In',
    description: 'High-speed burst easing into normal pace',
    points: [
      { position: 0, speed: 2.0, handleTension: 0.85, interpolation: 'smooth' },
      { position: 0.26, speed: 1.3, handleTension: 0.85, interpolation: 'smooth' },
      { position: 0.58, speed: 1.0, handleTension: 0.8, interpolation: 'smooth' },
      { position: 1, speed: 1.0, handleTension: 0.7, interpolation: 'smooth' },
    ],
  },
  {
    id: 'flash-out',
    name: 'Flash Out',
    description: 'Steady pace accelerating into a fast exit',
    points: [
      { position: 0, speed: 1.0, handleTension: 0.7, interpolation: 'smooth' },
      { position: 0.42, speed: 1.0, handleTension: 0.8, interpolation: 'smooth' },
      { position: 0.74, speed: 1.35, handleTension: 0.85, interpolation: 'smooth' },
      { position: 1, speed: 2.0, handleTension: 0.85, interpolation: 'smooth' },
    ],
  },
];

let ptCounter = 0;
export function makeCurvePointId(prefix = 'scp'): string {
  ptCounter = (ptCounter + 1) % 100000;
  return `${prefix}-${Date.now().toString(36)}-${ptCounter}`;
}

export function clampSpeed(val: number): number {
  if (!Number.isFinite(val)) return DEFAULT_SPEED;
  return Number(Math.max(MIN_SPEED, Math.min(MAX_SPEED, val)).toFixed(3));
}

export function createDefaultSpeedCurve(): SpeedCurveConfig {
  return {
    presetId: 'custom',
    points: [
      { id: makeCurvePointId(), position: 0, speed: 1, handleTension: 0.75, interpolation: 'smooth' },
      { id: makeCurvePointId(), position: 0.5, speed: 1, handleTension: 0.75, interpolation: 'smooth' },
      { id: makeCurvePointId(), position: 1, speed: 1, handleTension: 0.75, interpolation: 'smooth' },
    ],
  };
}

export function buildPresetSpeedCurve(presetId: Exclude<SpeedCurvePresetId, 'custom'>): SpeedCurveConfig {
  const preset = SPEED_CURVE_PRESETS.find((p) => p.id === presetId) ?? SPEED_CURVE_PRESETS[0];
  return {
    presetId: preset.id,
    points: preset.points.map((p) => ({
      id: makeCurvePointId(),
      position: p.position,
      speed: clampSpeed(p.speed),
      handleTension: p.handleTension ?? 0.75,
      interpolation: p.interpolation ?? 'smooth',
    })),
  };
}

export function cloneSpeedCurve(curve?: SpeedCurveConfig): SpeedCurveConfig {
  if (!curve || !Array.isArray(curve.points) || curve.points.length < 2) {
    return createDefaultSpeedCurve();
  }
  return {
    presetId: curve.presetId ?? 'custom',
    points: normalizeSpeedCurvePoints(
      curve.points.map((p) => ({
        id: p.id || makeCurvePointId(),
        position: p.position,
        speed: p.speed,
        handleTension: p.handleTension ?? 0.75,
        interpolation: p.interpolation ?? 'smooth',
      }))
    ),
  };
}

/**
 * Ensures points are sorted by position, clamped to [0, 1] and [MIN_SPEED, MAX_SPEED],
 * with boundary points pinned cleanly at position 0 and position 1.
 */
export function normalizeSpeedCurvePoints(points: SpeedCurvePoint[]): SpeedCurvePoint[] {
  if (!points || points.length === 0) {
    return createDefaultSpeedCurve().points;
  }

  const sorted = points
    .map((p) => ({
      id: p.id || makeCurvePointId(),
      position: Math.max(0, Math.min(1, Number(p.position.toFixed(4)))),
      speed: clampSpeed(p.speed),
      handleTension: Math.max(0, Math.min(1, p.handleTension ?? 0.75)),
      interpolation: p.interpolation ?? ('smooth' as const),
    }))
    .sort((a, b) => a.position - b.position);

  if (sorted.length === 1) {
    return [
      { ...sorted[0], position: 0 },
      { ...sorted[0], id: makeCurvePointId(), position: 1 },
    ];
  }

  // Enforce exact 0.0 and 1.0 boundary anchors and minimum spacing for interior points
  sorted[0] = { ...sorted[0], position: 0 };
  sorted[sorted.length - 1] = { ...sorted[sorted.length - 1], position: 1 };

  const minGap = 0.025;
  for (let i = 1; i < sorted.length - 1; i++) {
    const minPos = sorted[i - 1].position + minGap;
    const maxPos = 1 - (sorted.length - 1 - i) * minGap;
    sorted[i] = {
      ...sorted[i],
      position: Math.max(minPos, Math.min(maxPos, sorted[i].position)),
    };
  }

  return sorted;
}

/**
 * Evaluates instantaneous playback speed at normalized timeline progress `u` in [0, 1].
 * Uses monotone Hermite / smoothstep blending weighted by each segment's handleTension
 * so curves are C1 smooth and never overshoot [MIN_SPEED, MAX_SPEED].
 */
export function evaluateSpeedCurveAt(points: SpeedCurvePoint[], rawU: number): number {
  const pts = normalizeSpeedCurvePoints(points);
  const u = Math.max(0, Math.min(1, rawU));

  if (u <= 0) return pts[0].speed;
  if (u >= 1) return pts[pts.length - 1].speed;

  // Compute Fritsch-Carlson monotone tangents for smooth interpolation without ringing
  const n = pts.length;
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = Math.max(0.0001, pts[i + 1].position - pts[i].position);
    slopes.push((pts[i + 1].speed - pts[i].speed) / dx);
  }

  const tangents = new Array<number>(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      const dxPrev = Math.max(0.0001, pts[i].position - pts[i - 1].position);
      const dxNext = Math.max(0.0001, pts[i + 1].position - pts[i].position);
      const w1 = 2 * dxNext + dxPrev;
      const w2 = dxNext + 2 * dxPrev;
      tangents[i] = (w1 + w2) / (w1 / slopes[i - 1] + w2 / slopes[i]);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    if (u >= p0.position && u <= p1.position) {
      const h = Math.max(0.0001, p1.position - p0.position);
      const t = (u - p0.position) / h;

      if (p0.interpolation === 'linear' && p1.interpolation === 'linear') {
        return clampSpeed(p0.speed + (p1.speed - p0.speed) * t);
      }

      const tension = ((p0.handleTension ?? 0.75) + (p1.handleTension ?? 0.75)) * 0.5;
      const linearVal = p0.speed + (p1.speed - p0.speed) * t;

      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;

      const m0 = p0.interpolation === 'linear' ? slopes[i] : tangents[i];
      const m1 = p1.interpolation === 'linear' ? slopes[i] : tangents[i + 1];
      const hermiteVal = h00 * p0.speed + h10 * h * m0 + h01 * p1.speed + h11 * h * m1;

      const blended = linearVal * (1 - tension) + hermiteVal * tension;
      return clampSpeed(blended);
    }
  }

  return pts[n - 1].speed;
}

const INTEGRAL_STEPS = 200;

/**
 * Computes normalized cumulative source-progress table across u in [0, 1]
 * and exact integral average speed (sum v(u) du).
 */
export function buildCurveIntegralTable(points: SpeedCurvePoint[]): {
  cumulative: Float64Array;
  totalIntegral: number;
  avgSpeed: number;
} {
  const cumulative = new Float64Array(INTEGRAL_STEPS + 1);
  cumulative[0] = 0;
  const du = 1 / INTEGRAL_STEPS;
  let prevV = evaluateSpeedCurveAt(points, 0);

  for (let i = 1; i <= INTEGRAL_STEPS; i++) {
    const v = evaluateSpeedCurveAt(points, i * du);
    cumulative[i] = cumulative[i - 1] + 0.5 * (prevV + v) * du;
    prevV = v;
  }

  const totalIntegral = Math.max(MIN_SPEED, cumulative[INTEGRAL_STEPS]);
  return {
    cumulative,
    totalIntegral,
    avgSpeed: Number(totalIntegral.toFixed(3)),
  };
}

export function computeAverageCurveSpeed(curve?: SpeedCurveConfig): number {
  if (!curve || !curve.points || curve.points.length < 2) return DEFAULT_SPEED;
  return buildCurveIntegralTable(curve.points).avgSpeed;
}

export function getClipSourceSpan(clip: TimelineClip): number {
  return Math.max(0.1, clip.sourceOut - clip.sourceIn);
}

export function getClipEffectiveAverageSpeed(clip: TimelineClip): number {
  if (clip.speedMode === 'curve' && clip.speedCurve && clip.speedCurve.points.length >= 2) {
    return computeAverageCurveSpeed(clip.speedCurve);
  }
  return clampSpeed(clip.speed || DEFAULT_SPEED);
}

export function computeClipDurationForSpeedConfig(
  clip: TimelineClip,
  speedMode: SpeedMode,
  normalSpeed: number,
  speedCurve?: SpeedCurveConfig
): number {
  const sourceSpan = getClipSourceSpan(clip);
  const avg =
    speedMode === 'curve' && speedCurve && speedCurve.points.length >= 2
      ? computeAverageCurveSpeed(speedCurve)
      : clampSpeed(normalSpeed);
  return Math.max(0.15, roundTime3(sourceSpan / Math.max(MIN_SPEED, avg)));
}

/**
 * Returns instantaneous playback rate at a global timeline time for a given clip.
 */
export function getClipInstantSpeedAtTimelineTime(clip: TimelineClip, timelineTime: number): number {
  if (clip.speedMode === 'curve' && clip.speedCurve && clip.speedCurve.points.length >= 2) {
    const local = Math.max(0, Math.min(clip.duration, timelineTime - clip.startTime));
    const u = clip.duration > 0.001 ? local / clip.duration : 0;
    return evaluateSpeedCurveAt(clip.speedCurve.points, u);
  }
  return Math.max(MIN_SPEED, Math.min(4, clip.speed || DEFAULT_SPEED));
}

/**
 * Returns source media offset (0..sourceSpan) corresponding to local clip offset (0..clip.duration).
 */
export function getClipSourceOffsetAtLocalTime(clip: TimelineClip, localTime: number): number {
  const clampedLocal = Math.max(0, Math.min(clip.duration, localTime));
  const sourceSpan = getClipSourceSpan(clip);

  if (clip.speedMode === 'curve' && clip.speedCurve && clip.speedCurve.points.length >= 2) {
    const u = clip.duration > 0.001 ? clampedLocal / clip.duration : 0;
    const { cumulative, totalIntegral } = buildCurveIntegralTable(clip.speedCurve.points);
    const exactStep = Math.max(0, Math.min(INTEGRAL_STEPS, u * INTEGRAL_STEPS));
    const idx0 = Math.floor(exactStep);
    const idx1 = Math.min(INTEGRAL_STEPS, idx0 + 1);
    const frac = exactStep - idx0;
    const integ = cumulative[idx0] + (cumulative[idx1] - cumulative[idx0]) * frac;
    const fractionOfSource = integ / totalIntegral;
    return Math.max(0, Math.min(sourceSpan, sourceSpan * fractionOfSource));
  }

  return Math.max(0, Math.min(sourceSpan, clampedLocal * (clip.speed || DEFAULT_SPEED)));
}

/**
 * Resolves exact source media timestamp (respecting sourceIn, sourceOut, reversed, normal speed & speed curve).
 */
export function getClipSourceTimeAtTimelineTime(clip: TimelineClip, timelineTime: number): number {
  const offset = getClipSourceOffsetAtLocalTime(clip, timelineTime - clip.startTime);
  return clip.reversed
    ? Math.max(clip.sourceIn, clip.sourceOut - offset)
    : Math.min(clip.sourceOut, clip.sourceIn + offset);
}

/**
 * Generates Web Audio playbackRate curve samples for smooth speed-curve audio rendering during export.
 */
export function buildWebAudioPlaybackRateCurve(clip: TimelineClip, sampleCount = 64): Float32Array {
  const arr = new Float32Array(Math.max(2, sampleCount));
  if (clip.speedMode === 'curve' && clip.speedCurve && clip.speedCurve.points.length >= 2) {
    for (let i = 0; i < arr.length; i++) {
      const u = i / (arr.length - 1);
      arr[i] = evaluateSpeedCurveAt(clip.speedCurve.points, u);
    }
  } else {
    const rate = clampSpeed(clip.speed || DEFAULT_SPEED);
    arr.fill(rate);
  }
  return arr;
}

/**
 * Eligible clips for Speed operations across Main Track and Overlay tracks (excludes audio-only clips).
 */
export function isClipEligibleForSpeed(
  clip: TimelineClip,
  assets: MediaAsset[],
  tracks: Track[]
): boolean {
  const track = tracks.find((t) => t.id === clip.trackId);
  if (!track || !isVisualTrackType(track.type)) return false;
  const asset = assets.find((a) => a.id === clip.assetId);
  if (!asset) return true;
  return asset.type === 'video' || asset.type === 'image';
}

export function getEligibleSpeedClips(project: StudioProject): TimelineClip[] {
  return project.clips.filter((c) => isClipEligibleForSpeed(c, project.assets, project.tracks));
}

export interface SpeedOperationPayload {
  speedMode: SpeedMode;
  normalSpeed: number;
  speedCurve?: SpeedCurveConfig;
}

function applySpeedToClipRecord(clip: TimelineClip, payload: SpeedOperationPayload): TimelineClip {
  const nextMode: SpeedMode = payload.speedMode;
  if (nextMode === 'curve') {
    const clonedCurve = cloneSpeedCurve(payload.speedCurve);
    const avg = computeAverageCurveSpeed(clonedCurve);
    const nextDuration = computeClipDurationForSpeedConfig(clip, 'curve', avg, clonedCurve);
    return {
      ...clip,
      speedMode: 'curve',
      speed: avg,
      speedCurve: clonedCurve,
      duration: nextDuration,
    };
  }

  const clamped = clampSpeed(payload.normalSpeed);
  const nextDuration = computeClipDurationForSpeedConfig(clip, 'normal', clamped);
  return {
    ...clip,
    speedMode: 'normal',
    speed: clamped,
    speedCurve: clip.speedCurve ? cloneSpeedCurve(clip.speedCurve) : undefined,
    duration: nextDuration,
  };
}

/**
 * Applies Normal Speed or Speed Curve to either a single clip or all eligible visual clips,
 * preserving sourceIn/sourceOut, recalculating duration, compacting affected visual tracks
 * from 00:00 without overwriting/deleting neighbouring clips, and keeping transitions valid.
 */
export function applySpeedOperationToProject(
  project: StudioProject,
  payload: SpeedOperationPayload,
  target: { scope: 'single'; clipId: string } | { scope: 'all' }
): StudioProject {
  const touchedTracks = new Set<string>();
  let changed = false;

  let nextClips = project.clips.map((clip) => {
    const shouldApply =
      target.scope === 'single'
        ? clip.id === target.clipId && isClipEligibleForSpeed(clip, project.assets, project.tracks)
        : isClipEligibleForSpeed(clip, project.assets, project.tracks);

    if (!shouldApply) return clip;
    changed = true;
    touchedTracks.add(clip.trackId);
    return applySpeedToClipRecord(clip, payload);
  });

  if (!changed) return project;

  for (const trackId of touchedTracks) {
    nextClips = compactVisualTrackClips(nextClips, project.tracks, trackId);
  }

  const nextTransitions = pruneStaleTransitions(project.transitions, project.tracks, nextClips);

  return {
    ...project,
    clips: nextClips,
    transitions: nextTransitions,
  };
}
