export type EasingPresetName =
  | 'linear'
  | 'smooth'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'fast-start'
  | 'slow-start'
  | 'fast-end'
  | 'slow-end'
  | 'sharp-acceleration'
  | 'gentle-deceleration'
  | 'smooth-stop';

export interface BezierControlPoints {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export const EASING_PRESETS: Record<EasingPresetName, { name: string; points: BezierControlPoints }> = {
  linear: { name: 'Linear', points: { x1: 0, y1: 0, x2: 1, y2: 1 } },
  smooth: { name: 'Smooth', points: { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 } },
  'ease-in': { name: 'Ease In', points: { x1: 0.42, y1: 0, x2: 1, y2: 1 } },
  'ease-out': { name: 'Ease Out', points: { x1: 0, y1: 0, x2: 0.58, y2: 1 } },
  'ease-in-out': { name: 'Ease In-Out', points: { x1: 0.42, y1: 0, x2: 0.58, y2: 1 } },
  'fast-start': { name: 'Fast Start', points: { x1: 0.1, y1: 0.8, x2: 0.3, y2: 1 } },
  'slow-start': { name: 'Slow Start', points: { x1: 0.7, y1: 0, x2: 0.9, y2: 0.2 } },
  'fast-end': { name: 'Fast End', points: { x1: 0.7, y1: 0, x2: 0.9, y2: 0.9 } },
  'slow-end': { name: 'Slow End', points: { x1: 0.1, y1: 0.1, x2: 0.3, y2: 1 } },
  'sharp-acceleration': { name: 'Sharp Acceleration', points: { x1: 0.8, y1: 0, x2: 1, y2: 1 } },
  'gentle-deceleration': { name: 'Gentle Deceleration', points: { x1: 0, y1: 0, x2: 0.2, y2: 1 } },
  'smooth-stop': { name: 'Smooth Stop', points: { x1: 0.3, y1: 0, x2: 0.7, y2: 1 } },
};

function sampleCurveY(t: number, p: BezierControlPoints): number {
  const cx = 3 * p.x1;
  const bx = 3 * (p.x2 - p.x1) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * p.y1;
  const by = 3 * (p.y2 - p.y1) - cy;
  const ay = 1 - cy - by;

  let t2 = t;
  for (let i = 0; i < 5; i++) {
    const x2 = ((ax * t2 + bx) * t2 + cx) * t2 - t;
    if (Math.abs(x2) < 1e-5) break;
    const d2 = (3 * ax * t2 + 2 * bx) * t2 + cx;
    if (Math.abs(d2) < 1e-6) break;
    t2 = t2 - x2 / d2;
  }

  return ((ay * t2 + by) * t2 + cy) * t2;
}

export function evaluateEasingProgress(progress: number, interpolation: string, easingParams?: number[]): number {
  const p = Math.max(0, Math.min(1, progress));
  if (p === 0 || p === 1) return p;

  if (interpolation === 'linear') {
    return p;
  }
  if (interpolation === 'hold') {
    return 0;
  }

  let pts: BezierControlPoints;
  if (easingParams && easingParams.length === 4) {
    pts = { x1: easingParams[0], y1: easingParams[1], x2: easingParams[2], y2: easingParams[3] };
  } else if (interpolation === 'ease-in') {
    pts = EASING_PRESETS['ease-in'].points;
  } else if (interpolation === 'ease-out') {
    pts = EASING_PRESETS['ease-out'].points;
  } else if (interpolation === 'ease-in-out') {
    pts = EASING_PRESETS['ease-in-out'].points;
  } else {
    pts = EASING_PRESETS.linear.points;
  }

  return sampleCurveY(p, pts);
}
