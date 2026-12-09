import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Gauge,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  MediaAsset,
  SpeedCurveConfig,
  SpeedCurvePoint,
  SpeedCurvePresetId,
  StudioProject,
  TimelineClip,
} from '../types/studio';
import {
  DEFAULT_SPEED,
  MAX_SPEED,
  MIN_SPEED,
  NORMAL_SPEED_PRESETS,
  SPEED_CURVE_PRESETS,
  SpeedOperationPayload,
  buildPresetSpeedCurve,
  clampSpeed,
  cloneSpeedCurve,
  computeAverageCurveSpeed,
  computeClipDurationForSpeedConfig,
  createDefaultSpeedCurve,
  evaluateSpeedCurveAt,
  getClipSourceSpan,
  getEligibleSpeedClips,
  isClipEligibleForSpeed,
  makeCurvePointId,
  normalizeSpeedCurvePoints,
} from '../utils/speedCurve';

export type SpeedSubView = 'menu' | 'normal' | 'curve';

interface SpeedPanelProps {
  project: StudioProject;
  selectedClip: TimelineClip | null;
  selectedAsset: MediaAsset | null;
  currentTime: number;
  speedView: SpeedSubView;
  onChangeSpeedView: (view: SpeedSubView) => void;
  onApplySpeedToClip: (
    clipId: string,
    payload: SpeedOperationPayload,
    recordHistory: boolean
  ) => void;
  onApplySpeedToAll: (payload: SpeedOperationPayload) => void;
}

const SVG_W = 360;
const SVG_H = 192;
const PAD_L = 38;
const PAD_R = 14;
const PAD_T = 14;
const PAD_B = 26;
const PLOT_W = SVG_W - PAD_L - PAD_R;
const PLOT_H = SVG_H - PAD_T - PAD_B;

function posToSvgX(pos: number): number {
  return PAD_L + Math.max(0, Math.min(1, pos)) * PLOT_W;
}

function speedToSvgY(spd: number): number {
  const norm = (clampSpeed(spd) - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
  return PAD_T + (1 - norm) * PLOT_H;
}

function svgToPos(sx: number): number {
  return Math.max(0, Math.min(1, (sx - PAD_L) / PLOT_W));
}

function svgToSpeed(sy: number): number {
  const norm = 1 - Math.max(0, Math.min(1, (sy - PAD_T) / PLOT_H));
  return clampSpeed(MIN_SPEED + norm * (MAX_SPEED - MIN_SPEED));
}

export const SpeedPanel: React.FC<SpeedPanelProps> = ({
  project,
  selectedClip,
  selectedAsset,
  currentTime,
  speedView,
  onChangeSpeedView,
  onApplySpeedToClip,
  onApplySpeedToAll,
}) => {
  const eligibleClips = useMemo(() => getEligibleSpeedClips(project), [project]);
  const isSelectedEligible = Boolean(
    selectedClip && isClipEligibleForSpeed(selectedClip, project.assets, project.tracks)
  );

  // Local editable state synced to selected clip while preserving drafts across Back navigation
  const [normalDraft, setNormalDraft] = useState<number>(() =>
    selectedClip ? clampSpeed(selectedClip.speed) : DEFAULT_SPEED
  );
  const [numericText, setNumericText] = useState<string>(() =>
    (selectedClip ? clampSpeed(selectedClip.speed) : DEFAULT_SPEED).toFixed(2)
  );
  const initialCurve = selectedClip?.speedCurve
    ? cloneSpeedCurve(selectedClip.speedCurve)
    : createDefaultSpeedCurve();
  const [curveDraft, setCurveDraft] = useState<SpeedCurveConfig>(() => initialCurve);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(
    () => initialCurve.points[1]?.id ?? initialCurve.points[0]?.id ?? null
  );
  const [confirmApplyAllMode, setConfirmApplyAllMode] = useState<'normal' | 'curve' | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const sliderRecordedRef = useRef(false);
  const curveDragRecordedRef = useRef(false);
  const lastClipIdRef = useRef<string | null>(selectedClip?.id ?? null);

  // Sync panel controls when user selects a different clip or Undo/Redo updates the clip
  useEffect(() => {
    if (!selectedClip) {
      lastClipIdRef.current = null;
      return;
    }
    const nextSpeed = clampSpeed(selectedClip.speed || DEFAULT_SPEED);
    setNormalDraft(nextSpeed);
    setNumericText(nextSpeed.toFixed(2));
    if (selectedClip.speedCurve && selectedClip.speedCurve.points.length >= 2) {
      const cloned = cloneSpeedCurve(selectedClip.speedCurve);
      setCurveDraft(cloned);
      setSelectedPointId((prev) =>
        prev && cloned.points.some((p) => p.id === prev) ? prev : cloned.points[1]?.id ?? cloned.points[0].id
      );
    } else if (lastClipIdRef.current !== selectedClip.id) {
      const def = createDefaultSpeedCurve();
      setCurveDraft(def);
      setSelectedPointId(def.points[1]?.id ?? def.points[0].id);
    }
    lastClipIdRef.current = selectedClip.id;
    setConfirmApplyAllMode(null);
  }, [
    selectedClip?.id,
    selectedClip?.speed,
    selectedClip?.speedMode,
    selectedClip?.speedCurve,
  ]);

  useEffect(() => {
    if (!feedbackMsg) return;
    const t = window.setTimeout(() => setFeedbackMsg(null), 3000);
    return () => window.clearTimeout(t);
  }, [feedbackMsg]);

  // Select default interior point on curve mount
  useEffect(() => {
    if (!selectedPointId || !curveDraft.points.some((p) => p.id === selectedPointId)) {
      setSelectedPointId(curveDraft.points[1]?.id ?? curveDraft.points[0]?.id ?? null);
    }
  }, [curveDraft.points, selectedPointId]);

  const showFeedback = (msg: string) => {
    setFeedbackMsg(msg);
  };

  // Normal Speed preview & commit helper
  const updateNormalSpeed = (rawVal: number, recordHistory: boolean, syncText = true) => {
    const clamped = clampSpeed(rawVal);
    setNormalDraft(clamped);
    if (syncText) setNumericText(clamped.toFixed(2));
    if (selectedClip && isSelectedEligible) {
      onApplySpeedToClip(
        selectedClip.id,
        { speedMode: 'normal', normalSpeed: clamped },
        recordHistory
      );
    }
  };

  // Speed Curve preview & commit helper
  const updateSpeedCurve = (
    nextPoints: SpeedCurvePoint[],
    presetId: SpeedCurvePresetId,
    recordHistory: boolean
  ) => {
    const normalized = normalizeSpeedCurvePoints(nextPoints);
    const nextConfig: SpeedCurveConfig = { presetId, points: normalized };
    setCurveDraft(nextConfig);
    if (selectedClip && isSelectedEligible) {
      const avg = computeAverageCurveSpeed(nextConfig);
      onApplySpeedToClip(
        selectedClip.id,
        { speedMode: 'curve', normalSpeed: avg, speedCurve: nextConfig },
        recordHistory
      );
    }
  };

  const baseSourceSpan = selectedClip ? getClipSourceSpan(selectedClip) : 5;
  const normalPreviewDuration = selectedClip
    ? computeClipDurationForSpeedConfig(selectedClip, 'normal', normalDraft)
    : Number((baseSourceSpan / normalDraft).toFixed(2));

  const curveAvgSpeed = useMemo(() => computeAverageCurveSpeed(curveDraft), [curveDraft]);
  const curvePreviewDuration = selectedClip
    ? computeClipDurationForSpeedConfig(selectedClip, 'curve', curveAvgSpeed, curveDraft)
    : Number((baseSourceSpan / Math.max(MIN_SPEED, curveAvgSpeed)).toFixed(2));

  // Sampled SVG polyline points for the active curve
  const { curvePathD, areaPathD } = useMemo(() => {
    const samples = 72;
    const coords: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const spd = evaluateSpeedCurveAt(curveDraft.points, u);
      coords.push({ x: posToSvgX(u), y: speedToSvgY(spd) });
    }
    const lineD = coords
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
      .join(' ');
    const areaD = `${lineD} L ${posToSvgX(1).toFixed(2)} ${(PAD_T + PLOT_H).toFixed(2)} L ${posToSvgX(0).toFixed(2)} ${(PAD_T + PLOT_H).toFixed(2)} Z`;
    return { curvePathD: lineD, areaPathD: areaD };
  }, [curveDraft.points]);

  // Mini sparkline path for the 2-option menu card
  const miniSparkPath = useMemo(() => {
    const samples = 24;
    const pts: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const spd = evaluateSpeedCurveAt(curveDraft.points, u);
      const x = 4 + u * 88;
      const norm = (spd - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
      const y = 30 - norm * 24;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [curveDraft.points]);

  const selectedPointIdx = curveDraft.points.findIndex((p) => p.id === selectedPointId);
  const selectedPoint = selectedPointIdx >= 0 ? curveDraft.points[selectedPointIdx] : null;
  const isSelectedBoundary =
    selectedPointIdx === 0 || selectedPointIdx === curveDraft.points.length - 1;

  // Clip playhead position inside graph (if playhead sits inside selectedClip)
  const playheadProgress =
    selectedClip &&
    currentTime >= selectedClip.startTime &&
    currentTime <= selectedClip.startTime + selectedClip.duration &&
    selectedClip.duration > 0.01
      ? (currentTime - selectedClip.startTime) / selectedClip.duration
      : null;

  // Pointer helpers for interactive SVG control point drag & click-to-add
  const clientToSvgPoint = (clientX: number, clientY: number): { sx: number; sy: number } => {
    const svg = svgRef.current;
    if (!svg) return { sx: PAD_L, sy: PAD_T + PLOT_H / 2 };
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * SVG_W;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * SVG_H;
    return { sx, sy };
  };

  const beginDragPoint = (pointId: string, initialPoints: SpeedCurvePoint[]) => {
    curveDragRecordedRef.current = false;
    let workingPoints = initialPoints;

    const onMove = (ev: PointerEvent) => {
      const { sx, sy } = clientToSvgPoint(ev.clientX, ev.clientY);
      const idx = workingPoints.findIndex((p) => p.id === pointId);
      if (idx === -1) return;

      const isFirst = idx === 0;
      const isLast = idx === workingPoints.length - 1;
      const nextSpeed = svgToSpeed(sy);

      let nextPos = workingPoints[idx].position;
      if (!isFirst && !isLast) {
        const minPos = workingPoints[idx - 1].position + 0.03;
        const maxPos = workingPoints[idx + 1].position - 0.03;
        nextPos = Math.max(minPos, Math.min(maxPos, svgToPos(sx)));
      }

      const updated = workingPoints.map((p) =>
        p.id === pointId
          ? { ...p, position: Number(nextPos.toFixed(4)), speed: nextSpeed }
          : p
      );
      workingPoints = updated;
      const shouldRecord = !curveDragRecordedRef.current;
      curveDragRecordedRef.current = true;
      updateSpeedCurve(updated, 'custom', shouldRecord);
    };

    const onUp = () => {
      curveDragRecordedRef.current = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleGraphPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const { sx, sy } = clientToSvgPoint(e.clientX, e.clientY);

    // Hit-test existing control points first
    let hitPoint: SpeedCurvePoint | null = null;
    let bestDist = 14;
    for (const pt of curveDraft.points) {
      const px = posToSvgX(pt.position);
      const py = speedToSvgY(pt.speed);
      const d = Math.hypot(sx - px, sy - py);
      if (d < bestDist) {
        bestDist = d;
        hitPoint = pt;
      }
    }

    if (hitPoint) {
      setSelectedPointId(hitPoint.id);
      beginDragPoint(hitPoint.id, curveDraft.points);
      return;
    }

    // Clicked inside plot area away from existing points -> add a new interior control point
    if (sx >= PAD_L + 4 && sx <= PAD_L + PLOT_W - 4 && sy >= PAD_T - 6 && sy <= PAD_T + PLOT_H + 6) {
      const clickPos = Math.max(0.03, Math.min(0.97, svgToPos(sx)));
      const clickSpeed = svgToSpeed(sy);
      const newPt: SpeedCurvePoint = {
        id: makeCurvePointId(),
        position: Number(clickPos.toFixed(4)),
        speed: clickSpeed,
        handleTension: 0.8,
        interpolation: 'smooth',
      };
      const nextPoints = normalizeSpeedCurvePoints([...curveDraft.points, newPt]);
      setSelectedPointId(newPt.id);
      updateSpeedCurve(nextPoints, 'custom', true);
      beginDragPoint(newPt.id, nextPoints);
    }
  };

  const handleInsertPointBetween = () => {
    const pts = curveDraft.points;
    let insertPos = 0.5;
    if (selectedPointIdx >= 0 && selectedPointIdx < pts.length - 1) {
      insertPos = (pts[selectedPointIdx].position + pts[selectedPointIdx + 1].position) * 0.5;
    } else if (selectedPointIdx > 0) {
      insertPos = (pts[selectedPointIdx - 1].position + pts[selectedPointIdx].position) * 0.5;
    }
    const newPt: SpeedCurvePoint = {
      id: makeCurvePointId(),
      position: Number(insertPos.toFixed(4)),
      speed: evaluateSpeedCurveAt(pts, insertPos),
      handleTension: 0.8,
      interpolation: 'smooth',
    };
    const nextPoints = normalizeSpeedCurvePoints([...pts, newPt]);
    setSelectedPointId(newPt.id);
    updateSpeedCurve(nextPoints, 'custom', true);
  };

  const handleDeleteSelectedPoint = () => {
    if (!selectedPoint || isSelectedBoundary || curveDraft.points.length <= 2) return;
    const nextPoints = curveDraft.points.filter((p) => p.id !== selectedPoint.id);
    const fallback = nextPoints[Math.max(0, selectedPointIdx - 1)] ?? nextPoints[0];
    setSelectedPointId(fallback?.id ?? null);
    updateSpeedCurve(nextPoints, 'custom', true);
  };

  const handleApplyToSelected = (mode: 'normal' | 'curve') => {
    if (!selectedClip) {
      showFeedback('Select a video or image clip on the timeline first.');
      return;
    }
    if (!isSelectedEligible) {
      showFeedback('Speed editing targets video and image clips. Audio-only clips are excluded.');
      return;
    }
    if (mode === 'normal') {
      onApplySpeedToClip(
        selectedClip.id,
        { speedMode: 'normal', normalSpeed: normalDraft },
        true
      );
      showFeedback(`Applied ${normalDraft.toFixed(2)}× speed to "${selectedClip.name}"`);
    } else {
      onApplySpeedToClip(
        selectedClip.id,
        {
          speedMode: 'curve',
          normalSpeed: curveAvgSpeed,
          speedCurve: curveDraft,
        },
        true
      );
      showFeedback(`Applied Speed Curve (${curveAvgSpeed.toFixed(2)}× avg) to "${selectedClip.name}"`);
    }
  };

  const handleRequestApplyToAll = (mode: 'normal' | 'curve') => {
    if (eligibleClips.length === 0) {
      showFeedback('No eligible video or image clips on Main Track or Overlay tracks.');
      return;
    }
    setConfirmApplyAllMode(mode);
  };

  const handleConfirmApplyToAll = () => {
    if (!confirmApplyAllMode) return;
    const count = eligibleClips.length;
    if (confirmApplyAllMode === 'normal') {
      onApplySpeedToAll({ speedMode: 'normal', normalSpeed: normalDraft });
      showFeedback(`Applied ${normalDraft.toFixed(2)}× speed to ${count} eligible clip${count > 1 ? 's' : ''}`);
    } else {
      onApplySpeedToAll({
        speedMode: 'curve',
        normalSpeed: curveAvgSpeed,
        speedCurve: curveDraft,
      });
      showFeedback(`Applied Speed Curve to ${count} eligible clip${count > 1 ? 's' : ''}`);
    }
    setConfirmApplyAllMode(null);
  };

  // Status banner when clip is selected vs none vs audio-only
  const renderTargetSummary = () => {
    if (!selectedClip) {
      return (
        <div className="text-[11px] text-slate-400 flex items-center justify-between gap-2 pb-1">
          <span>No timeline clip selected — configure values and select a clip to apply.</span>
        </div>
      );
    }
    if (!isSelectedEligible) {
      return (
        <div className="px-2.5 py-2 rounded-lg bg-[#14171F] border border-amber-500/30 text-[11px] text-amber-200">
          Selected clip ({selectedClip.name}) is audio-only. Select a video or image clip on Main Track or Overlay tracks.
        </div>
      );
    }
    return (
      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 tabular-nums">
        <span className="truncate font-medium text-white">{selectedClip.name}</span>
        <span className="text-slate-400 shrink-0 font-mono">
          {selectedAsset?.type === 'image' ? 'Image' : 'Video'} ·{' '}
          {selectedClip.speedMode === 'curve' ? `Curve (${curveAvgSpeed.toFixed(2)}×)` : `${selectedClip.speed.toFixed(2)}×`} ·{' '}
          {selectedClip.duration.toFixed(2)}s
        </span>
      </div>
    );
  };

  const renderApplyActions = (mode: 'normal' | 'curve') => (
    <div className="pt-2 border-t border-[#161E2D] space-y-2">
      {confirmApplyAllMode === mode && (
        <div className="p-2.5 rounded-lg bg-[#0D1624] border border-[#38BDF8]/50 space-y-2">
          <p className="text-[11px] text-slate-200 leading-relaxed">
            Apply {mode === 'normal' ? `Normal Speed (${normalDraft.toFixed(2)}×)` : 'Speed Curve pattern'} to{' '}
            <strong className="text-[#7DD3FC] tabular-nums">{eligibleClips.length}</strong>{' '}
            eligible video/image clip{eligibleClips.length === 1 ? '' : 's'} across Main Track and Overlay tracks?
            Audio-only clips will be excluded.
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmApplyAllMode(null)}
              className="px-2.5 py-1 rounded bg-[#141C2A] hover:bg-[#1C273A] border border-[#253248] text-[11px] text-slate-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmApplyToAll}
              className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-[11px] font-semibold transition-colors"
            >
              <Check className="w-3 h-3" />
              Confirm Apply ({eligibleClips.length})
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => handleApplyToSelected(mode)}
          className="py-2 px-2.5 rounded-lg bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors whitespace-nowrap truncate"
        >
          + Add to Selected Clip
        </button>
        <button
          type="button"
          onClick={() => handleRequestApplyToAll(mode)}
          className="py-2 px-2.5 rounded-lg bg-[#111927] hover:bg-[#182336] border border-[#25344B] text-slate-100 text-xs font-medium transition-colors whitespace-nowrap truncate"
        >
          + Apply to All Clips
        </button>
      </div>

      {feedbackMsg && (
        <div className="text-[11px] text-[#7DD3FC] font-medium pt-0.5">{feedbackMsg}</div>
      )}
    </div>
  );

  // 1. TWO-OPTION SPEED SELECTION MENU
  if (speedView === 'menu') {
    return (
      <div className="space-y-3">
        {renderTargetSummary()}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Option 1: Normal Speed */}
          <button
            type="button"
            onClick={() => {
              setConfirmApplyAllMode(null);
              onChangeSpeedView('normal');
            }}
            className={`group flex flex-col justify-between p-3.5 rounded-xl border text-left transition-all ${
              selectedClip?.speedMode !== 'curve' && selectedClip && selectedClip.speed !== 1
                ? 'bg-[#0F1B2D] border-[#38BDF8]/70 hover:border-[#38BDF8]'
                : 'bg-[#0D121B] hover:bg-[#131C2B] border-[#1A2434] hover:border-[#38BDF8]/70'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#121D2E] border border-[#21334E] flex items-center justify-center">
                  <Gauge className="w-4 h-4 text-[#38BDF8]" />
                </div>
                <span className="text-xs font-mono font-semibold text-[#7DD3FC] tabular-nums">
                  {normalDraft.toFixed(2)}×
                </span>
              </div>
              <div>
                <div className="text-xs font-semibold text-white">Normal Speed</div>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  Constant playback rate from 0.25× slow motion up to 2.00× fast forward.
                </p>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-[#161F2E] text-[11px] font-medium text-[#38BDF8] group-hover:text-[#7DD3FC]">
              Open Normal Speed →
            </div>
          </button>

          {/* Option 2: Speed Curve */}
          <button
            type="button"
            onClick={() => {
              setConfirmApplyAllMode(null);
              onChangeSpeedView('curve');
            }}
            className={`group flex flex-col justify-between p-3.5 rounded-xl border text-left transition-all ${
              selectedClip?.speedMode === 'curve'
                ? 'bg-[#0F1B2D] border-[#38BDF8]/70 hover:border-[#38BDF8]'
                : 'bg-[#0D121B] hover:bg-[#131C2B] border-[#1A2434] hover:border-[#38BDF8]/70'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#121D2E] border border-[#21334E] flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-[#38BDF8]" />
                </div>
                <svg viewBox="0 0 96 34" className="w-20 h-7 overflow-visible" aria-hidden="true">
                  <line x1="4" y1="19" x2="92" y2="19" stroke="#1E293B" strokeDasharray="2 2" strokeWidth="1" />
                  <path d={miniSparkPath} fill="none" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </div>
              <div>
                <div className="text-xs font-semibold text-white">Speed Curve</div>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  Interactive speed-ramping graph with smooth acceleration and presets.
                </p>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-[#161F2E] text-[11px] font-medium text-[#38BDF8] group-hover:text-[#7DD3FC]">
              Open Speed Curve →
            </div>
          </button>
        </div>
      </div>
    );
  }

  // 2. NORMAL SPEED INTERFACE
  if (speedView === 'normal') {
    return (
      <div className="space-y-3">
        {/* Sub-view Navigation Header */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#161E2D]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                setConfirmApplyAllMode(null);
                onChangeSpeedView('menu');
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#121A28] hover:bg-[#192437] border border-[#212F45] text-[11px] font-medium text-slate-200 transition-colors shrink-0"
            >
              <ArrowLeft className="w-3 h-3" />
              Back
            </button>
            <span className="text-xs font-semibold text-white truncate">Normal Speed</span>
          </div>
          <button
            type="button"
            onClick={() => updateNormalSpeed(DEFAULT_SPEED, true)}
            className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white px-2 py-1 rounded bg-[#111722] border border-[#1E293B] transition-colors shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            Reset 1.00×
          </button>
        </div>

        {renderTargetSummary()}

        {/* Current Speed + Numeric Input + Duration Readout */}
        <div className="p-3 rounded-lg bg-[#0D121B] border border-[#1B2536] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-slate-400">Playback Rate</div>
              <div className="text-lg font-mono font-bold text-[#7DD3FC] tabular-nums">
                {normalDraft.toFixed(2)}×
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-400" htmlFor="normal-speed-numeric">
                Exact
              </label>
              <input
                id="normal-speed-numeric"
                type="number"
                min={MIN_SPEED}
                max={MAX_SPEED}
                step={0.05}
                value={numericText}
                onChange={(e) => {
                  const rawStr = e.target.value;
                  setNumericText(rawStr);
                  const parsed = parseFloat(rawStr);
                  if (Number.isFinite(parsed) && parsed >= MIN_SPEED && parsed <= MAX_SPEED) {
                    updateNormalSpeed(parsed, true, false);
                  }
                }}
                onBlur={() => {
                  const parsed = parseFloat(numericText);
                  updateNormalSpeed(Number.isFinite(parsed) ? parsed : normalDraft, true, true);
                }}
                className="w-20 px-2 py-1 rounded bg-[#070A0F] border border-[#243248] text-xs font-mono text-white text-right tabular-nums focus:outline-none focus:border-[#38BDF8]"
              />
              <span className="text-xs font-mono text-slate-400">×</span>
            </div>
          </div>

          {/* Continuous Slider */}
          <div className="space-y-1.5">
            <input
              type="range"
              aria-label="Normal Speed Slider"
              min={MIN_SPEED}
              max={MAX_SPEED}
              step={0.01}
              value={normalDraft}
              onPointerDown={() => {
                sliderRecordedRef.current = false;
              }}
              onPointerUp={() => {
                sliderRecordedRef.current = false;
              }}
              onChange={(e) => {
                const val = Number(e.target.value);
                const shouldRecord = !sliderRecordedRef.current;
                sliderRecordedRef.current = true;
                updateNormalSpeed(val, shouldRecord);
              }}
              className="w-full studio-slider"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
              <span>0.25×</span>
              <span>0.50×</span>
              <span>1.00×</span>
              <span>1.50×</span>
              <span>2.00×</span>
            </div>
          </div>

          {/* Original Source Span -> Resulting Duration */}
          <div className="pt-2 border-t border-[#162030] flex items-center justify-between text-[11px] tabular-nums">
            <span className="text-slate-400">
              Source Span: <span className="font-mono text-slate-200">{baseSourceSpan.toFixed(2)}s</span>
            </span>
            <span className="text-slate-400">
              Resulting Duration:{' '}
              <span className="font-mono font-semibold text-[#38BDF8]">
                {normalPreviewDuration.toFixed(2)}s
              </span>
            </span>
          </div>
        </div>

        {/* Speed Presets */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-slate-300">Speed Presets</div>
          <div className="grid grid-cols-4 gap-1.5">
            {NORMAL_SPEED_PRESETS.map((spd) => {
              const active = Math.abs(normalDraft - spd) < 0.015;
              const label = spd === 1 ? '1.0×' : spd === 2 ? '2.0×' : spd === 0.5 ? '0.5×' : spd === 1.5 ? '1.5×' : `${spd}×`;
              return (
                <button
                  key={spd}
                  type="button"
                  onClick={() => updateNormalSpeed(spd, true)}
                  className={`py-1.5 px-2 rounded-md border text-xs font-mono font-semibold tabular-nums transition-colors ${
                    active
                      ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-[#7DD3FC]'
                      : 'bg-[#0D121B] hover:bg-[#141D2C] border-[#1A2434] text-slate-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {renderApplyActions('normal')}
      </div>
    );
  }

  // 3. SPEED CURVE INTERFACE
  return (
    <div className="space-y-3">
      {/* Sub-view Navigation Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#161E2D]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              setConfirmApplyAllMode(null);
              onChangeSpeedView('menu');
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#121A28] hover:bg-[#192437] border border-[#212F45] text-[11px] font-medium text-slate-200 transition-colors shrink-0"
          >
            <ArrowLeft className="w-3 h-3" />
            Back
          </button>
          <span className="text-xs font-semibold text-white truncate">Speed Curve</span>
        </div>
        <button
          type="button"
          onClick={() => {
            const def = createDefaultSpeedCurve();
            setSelectedPointId(def.points[1]?.id ?? def.points[0].id);
            updateSpeedCurve(def.points, 'custom', true);
          }}
          className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white px-2 py-1 rounded bg-[#111722] border border-[#1E293B] transition-colors shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          Reset Curve
        </button>
      </div>

      {renderTargetSummary()}

      {/* Editable Curve Presets */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-300">Curve Presets (Editable)</span>
          <span className="text-slate-500 font-mono">
            Avg <span className="text-[#7DD3FC] tabular-nums">{curveAvgSpeed.toFixed(2)}×</span> ·{' '}
            <span className="text-[#38BDF8] tabular-nums">{curvePreviewDuration.toFixed(2)}s</span>
          </span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
          {SPEED_CURVE_PRESETS.map((preset) => {
            const isActive = curveDraft.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.description}
                onClick={() => {
                  const built = buildPresetSpeedCurve(preset.id);
                  setSelectedPointId(built.points[1]?.id ?? built.points[0].id);
                  updateSpeedCurve(built.points, preset.id, true);
                }}
                className={`py-1.5 px-2 rounded-md border text-[11px] font-medium transition-colors truncate ${
                  isActive
                    ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-[#7DD3FC]'
                    : 'bg-[#0D121B] hover:bg-[#141D2C] border-[#1A2434] text-slate-300 hover:text-white'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Speed-Ramping Graph */}
      <div className="rounded-lg bg-[#070A10] border border-[#1B2536] p-2 space-y-2">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          onPointerDown={handleGraphPointerDown}
          className="w-full h-auto cursor-crosshair select-none touch-none"
          role="img"
          aria-label="Interactive Speed Curve Graph"
        >
          <defs>
            <linearGradient id="speedCurveAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Plot Background */}
          <rect
            x={PAD_L}
            y={PAD_T}
            width={PLOT_W}
            height={PLOT_H}
            fill="#0A0F18"
            stroke="#1A2434"
            strokeWidth="1"
            rx="3"
          />

          {/* Horizontal Speed Gridlines & Labels */}
          {[2.0, 1.5, 1.0, 0.5, 0.25].map((spd) => {
            const y = speedToSvgY(spd);
            const isBase = spd === 1.0;
            return (
              <g key={spd}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={PAD_L + PLOT_W}
                  y2={y}
                  stroke={isBase ? '#334155' : '#151E2C'}
                  strokeDasharray={isBase ? '4 3' : undefined}
                  strokeWidth={isBase ? 1.2 : 1}
                />
                <text
                  x={PAD_L - 5}
                  y={y + 3}
                  textAnchor="end"
                  fill={isBase ? '#94A3B8' : '#64748B'}
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {spd.toFixed(spd === 0.25 ? 2 : 1)}×
                </text>
              </g>
            );
          })}

          {/* Vertical Progression Gridlines & Axis Labels */}
          {[0, 0.25, 0.5, 0.75, 1].map((pos) => {
            const x = posToSvgX(pos);
            return (
              <g key={pos}>
                <line
                  x1={x}
                  y1={PAD_T}
                  x2={x}
                  y2={PAD_T + PLOT_H}
                  stroke="#151E2C"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={PAD_T + PLOT_H + 13}
                  textAnchor={pos === 0 ? 'start' : pos === 1 ? 'end' : 'middle'}
                  fill="#64748B"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {Math.round(pos * 100)}%
                </text>
              </g>
            );
          })}

          {/* Curve Fill & Stroke */}
          <path d={areaPathD} fill="url(#speedCurveAreaFill)" />
          <path
            d={curvePathD}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Live Playhead Indicator */}
          {playheadProgress !== null && (
            <line
              x1={posToSvgX(playheadProgress)}
              y1={PAD_T}
              x2={posToSvgX(playheadProgress)}
              y2={PAD_T + PLOT_H}
              stroke="#FACC15"
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
          )}

          {/* Selected Point Tangent Handle Preview */}
          {selectedPoint && selectedPoint.interpolation !== 'linear' && (
            <g opacity="0.8">
              {(() => {
                const cx = posToSvgX(selectedPoint.position);
                const cy = speedToSvgY(selectedPoint.speed);
                const arm = 12 + (selectedPoint.handleTension ?? 0.75) * 18;
                const leftX = Math.max(PAD_L, cx - arm);
                const rightX = Math.min(PAD_L + PLOT_W, cx + arm);
                return (
                  <>
                    <line x1={leftX} y1={cy} x2={rightX} y2={cy} stroke="#7DD3FC" strokeWidth="1" strokeDasharray="2 2" />
                    {selectedPointIdx > 0 && <circle cx={leftX} cy={cy} r="2.5" fill="#7DD3FC" />}
                    {selectedPointIdx < curveDraft.points.length - 1 && <circle cx={rightX} cy={cy} r="2.5" fill="#7DD3FC" />}
                  </>
                );
              })()}
            </g>
          )}

          {/* Draggable Control Points */}
          {curveDraft.points.map((pt, idx) => {
            const cx = posToSvgX(pt.position);
            const cy = speedToSvgY(pt.speed);
            const isSel = pt.id === selectedPointId;
            const isBoundary = idx === 0 || idx === curveDraft.points.length - 1;
            return (
              <g key={pt.id}>
                {isSel && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r="10"
                    fill="#38BDF8"
                    fillOpacity="0.18"
                    stroke="#38BDF8"
                    strokeWidth="1"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSel ? 5.5 : 4.5}
                  fill={isSel ? '#38BDF8' : isBoundary ? '#E2E8F0' : '#0F172A'}
                  stroke={isSel ? '#FFFFFF' : '#38BDF8'}
                  strokeWidth="1.8"
                />
              </g>
            );
          })}
        </svg>

        {/* Point Toolbar: Add / Delete / Selected Point Inspector */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#141C29]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleInsertPointBetween}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#111B2B] hover:bg-[#19283F] border border-[#223450] text-[11px] font-medium text-slate-200 transition-colors"
            >
              <Plus className="w-3 h-3 text-[#38BDF8]" />
              Add Point
            </button>
            <button
              type="button"
              disabled={!selectedPoint || isSelectedBoundary}
              onClick={handleDeleteSelectedPoint}
              title={
                isSelectedBoundary
                  ? 'Boundary start/end points are required and cannot be deleted'
                  : 'Delete selected control point'
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#141720] hover:bg-rose-950/60 border border-[#252A36] hover:border-rose-500/40 text-[11px] font-medium text-slate-300 hover:text-rose-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              Delete Point
            </button>
          </div>

          <span className="text-[10px] text-slate-400">
            Click graph to insert · Drag points to ramp
          </span>
        </div>

        {/* Selected Point Fine Controls & Handle Tension */}
        {selectedPoint && (
          <div className="p-2.5 rounded bg-[#0C121D] border border-[#192334] space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
              <span className="text-slate-300 font-medium">
                {isSelectedBoundary
                  ? selectedPointIdx === 0
                    ? 'Start Anchor (0%)'
                    : 'End Anchor (100%)'
                  : `Point ${selectedPointIdx + 1} (${Math.round(selectedPoint.position * 100)}%)`}
              </span>
              <span className="font-mono font-semibold text-[#7DD3FC]">
                {selectedPoint.speed.toFixed(2)}×
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Vertical Speed Fine Control */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Point Speed</span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {selectedPoint.speed.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Selected Point Speed"
                  min={MIN_SPEED}
                  max={MAX_SPEED}
                  step={0.01}
                  value={selectedPoint.speed}
                  onPointerDown={() => {
                    sliderRecordedRef.current = false;
                  }}
                  onPointerUp={() => {
                    sliderRecordedRef.current = false;
                  }}
                  onChange={(e) => {
                    const val = clampSpeed(Number(e.target.value));
                    const next = curveDraft.points.map((p) =>
                      p.id === selectedPoint.id ? { ...p, speed: val } : p
                    );
                    const shouldRecord = !sliderRecordedRef.current;
                    sliderRecordedRef.current = true;
                    updateSpeedCurve(next, 'custom', shouldRecord);
                  }}
                  className="w-full studio-slider"
                />
              </div>

              {/* Curve Handle Tension / Smoothing */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <SlidersHorizontal className="w-2.5 h-2.5 text-[#38BDF8]" />
                    Curve Handle
                  </span>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {Math.round((selectedPoint.handleTension ?? 0.75) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Curve Handle Smoothness"
                  min={0}
                  max={1}
                  step={0.05}
                  value={selectedPoint.handleTension ?? 0.75}
                  onPointerDown={() => {
                    sliderRecordedRef.current = false;
                  }}
                  onPointerUp={() => {
                    sliderRecordedRef.current = false;
                  }}
                  onChange={(e) => {
                    const tension = Number(e.target.value);
                    const next = curveDraft.points.map((p) =>
                      p.id === selectedPoint.id
                        ? {
                            ...p,
                            handleTension: tension,
                            interpolation: tension <= 0.05 ? ('linear' as const) : ('smooth' as const),
                          }
                        : p
                    );
                    const shouldRecord = !sliderRecordedRef.current;
                    sliderRecordedRef.current = true;
                    updateSpeedCurve(next, 'custom', shouldRecord);
                  }}
                  className="w-full studio-slider"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {renderApplyActions('curve')}
    </div>
  );
};
