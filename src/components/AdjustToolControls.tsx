import React, { useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { ADJUST_TOOLS_BY_ID, AdjustToolId } from '../data/adjustCatalog';
import {
  ColorAdjustments,
  CurvePoint,
  HslColorBand,
  TimelineClip,
} from '../types/studio';
import {
  DEFAULT_CURVE_POINTS,
  DEFAULT_HSL_ADJUSTMENT,
  DEFAULT_RGB_CURVES,
} from '../utils/presets';

interface AdjustToolControlsProps {
  toolId: AdjustToolId;
  selectedClip: TimelineClip | null;
  isAudioOnly: boolean;
  onPatchAdjustments: (patch: Partial<ColorAdjustments>, recordHistory?: boolean) => void;
}

const BANDS: Array<{ id: HslColorBand; label: string; dot: string }> = [
  { id: 'reds', label: 'Reds', dot: '#ef4444' },
  { id: 'yellows', label: 'Yellows', dot: '#eab308' },
  { id: 'greens', label: 'Greens', dot: '#22c55e' },
  { id: 'cyans', label: 'Cyans', dot: '#06b6d4' },
  { id: 'blues', label: 'Blues', dot: '#3b82f6' },
  { id: 'magentas', label: 'Magentas', dot: '#ec4899' },
];

interface SingleSliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  displayValue?: string;
  trackGradient?: string;
  onUpdate: (next: number, recordHistory: boolean) => void;
}

const SingleSliderRow: React.FC<SingleSliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  displayValue,
  trackGradient,
  onUpdate,
}) => {
  const dragRecordedRef = useRef(false);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="font-mono text-[#38BDF8] tabular-nums">
          {displayValue ?? `${value > 0 && min < 0 ? '+' : ''}${value}${unit}`}
        </span>
      </div>
      {trackGradient && (
        <div
          className="h-1 w-full rounded-full opacity-85"
          style={{ background: trackGradient }}
        />
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={() => {
          dragRecordedRef.current = false;
        }}
        onPointerUp={() => {
          dragRecordedRef.current = false;
        }}
        onChange={(e) => {
          const val = Number(e.target.value);
          const shouldRecord = !dragRecordedRef.current;
          dragRecordedRef.current = true;
          onUpdate(val, shouldRecord);
        }}
        className="w-full studio-slider"
      />
    </div>
  );
};

interface CurveEditorProps {
  points: CurvePoint[];
  strokeColor: string;
  secondaryCurves?: Array<{ points: CurvePoint[]; color: string }>;
  onChange: (next: CurvePoint[], recordHistory: boolean) => void;
}

const CurveEditorWidget: React.FC<CurveEditorProps> = ({
  points,
  strokeColor,
  secondaryCurves,
  onChange,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const dragRecordedRef = useRef(false);

  const sorted = points.slice().sort((a, b) => a.x - b.x);
  const toSvg = (p: CurvePoint) => ({ sx: 8 + p.x * 184, sy: 8 + (1 - p.y) * 124 });

  const buildPath = (pts: CurvePoint[]) => {
    const s = pts.slice().sort((a, b) => a.x - b.x);
    return s
      .map((p, idx) => {
        const { sx, sy } = toSvg(p);
        return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
      })
      .join(' ');
  };

  const clientToNorm = (clientX: number, clientY: number): CurvePoint | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, ((clientX - rect.left) / rect.width - 8 / 200) / (184 / 200)));
    const y = Math.max(0, Math.min(1, 1 - ((clientY - rect.top) / rect.height - 8 / 140) / (124 / 140)));
    return { x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) };
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = clientToNorm(e.clientX, e.clientY);
    if (!pt) return;
    let nearest = -1;
    let bestDist = 0.08;
    sorted.forEach((p, i) => {
      const d = Math.hypot(p.x - pt.x, p.y - pt.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = i;
      }
    });

    e.currentTarget.setPointerCapture(e.pointerId);
    dragRecordedRef.current = false;
    if (nearest >= 0) {
      setDragIdx(nearest);
    } else if (sorted.length < 9) {
      const next = [...sorted, pt].sort((a, b) => a.x - b.x);
      const insertedIdx = next.findIndex((p) => p === pt);
      onChange(next, true);
      dragRecordedRef.current = true;
      setDragIdx(insertedIdx >= 0 ? insertedIdx : null);
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIdx === null) return;
    const pt = clientToNorm(e.clientX, e.clientY);
    if (!pt) return;
    const next = sorted.map((p) => ({ ...p }));
    const isStart = dragIdx === 0;
    const isEnd = dragIdx === next.length - 1;
    const minX = isStart ? 0 : next[dragIdx - 1].x + 0.03;
    const maxX = isEnd ? 1 : next[dragIdx + 1].x - 0.03;
    next[dragIdx] = {
      x: isStart ? 0 : isEnd ? 1 : Math.max(minX, Math.min(maxX, pt.x)),
      y: pt.y,
    };
    const shouldRec = !dragRecordedRef.current;
    dragRecordedRef.current = true;
    onChange(next, shouldRec);
  };

  return (
    <div className="space-y-1">
      <svg
        ref={svgRef}
        viewBox="0 0 200 140"
        className="w-full h-[132px] rounded bg-[#06090F] border border-[#1B2536] cursor-crosshair touch-none select-none"
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={() => {
          setDragIdx(null);
          dragRecordedRef.current = false;
        }}
      >
        {[0.25, 0.5, 0.75].map((t) => (
          <g key={t}>
            <line
              x1={8 + t * 184}
              y1={8}
              x2={8 + t * 184}
              y2={132}
              stroke="#141C2A"
              strokeWidth="1"
            />
            <line
              x1={8}
              y1={8 + t * 124}
              x2={192}
              y2={8 + t * 124}
              stroke="#141C2A"
              strokeWidth="1"
            />
          </g>
        ))}
        <line x1="8" y1="132" x2="192" y2="8" stroke="#223047" strokeDasharray="3 3" strokeWidth="1" />

        {secondaryCurves?.map((sc, i) => (
          <path
            key={i}
            d={buildPath(sc.points)}
            fill="none"
            stroke={sc.color}
            strokeWidth="1.2"
            opacity="0.35"
          />
        ))}

        <path d={buildPath(sorted)} fill="none" stroke={strokeColor} strokeWidth="2.2" />

        {sorted.map((p, idx) => {
          const { sx, sy } = toSvg(p);
          return (
            <circle
              key={idx}
              cx={sx}
              cy={sy}
              r={dragIdx === idx ? 5 : 4}
              fill={dragIdx === idx ? '#ffffff' : strokeColor}
              stroke="#05080D"
              strokeWidth="1.5"
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (idx > 0 && idx < sorted.length - 1) {
                  onChange(
                    sorted.filter((_, j) => j !== idx),
                    true
                  );
                }
              }}
            />
          );
        })}
      </svg>
      <p className="text-[10px] text-slate-400">
        Drag points to shape curve. Click to add, double-click interior point to remove.
      </p>
    </div>
  );
};

export const AdjustToolControls: React.FC<AdjustToolControlsProps> = ({
  toolId,
  selectedClip,
  isAudioOnly,
  onPatchAdjustments,
}) => {
  const [curveChannel, setCurveChannel] = useState<'master' | 'r' | 'g' | 'b'>('master');
  const [hslBand, setHslBand] = useState<HslColorBand>('reds');

  const tool = ADJUST_TOOLS_BY_ID[toolId];
  const adj = selectedClip?.adjustments;

  const handleResetTool = () => {
    if (!adj) return;
    switch (toolId) {
      case 'brightness':
        onPatchAdjustments({ brightness: 0 }, true);
        break;
      case 'contrast':
        onPatchAdjustments({ contrast: 0 }, true);
        break;
      case 'exposure':
        onPatchAdjustments({ exposure: 0 }, true);
        break;
      case 'hue':
        onPatchAdjustments({ hue: 0 }, true);
        break;
      case 'saturation':
        onPatchAdjustments({ saturation: 0 }, true);
        break;
      case 'hsl-adjustment':
        onPatchAdjustments(
          {
            hslAdjustment: {
              reds: { ...DEFAULT_HSL_ADJUSTMENT.reds },
              yellows: { ...DEFAULT_HSL_ADJUSTMENT.yellows },
              greens: { ...DEFAULT_HSL_ADJUSTMENT.greens },
              cyans: { ...DEFAULT_HSL_ADJUSTMENT.cyans },
              blues: { ...DEFAULT_HSL_ADJUSTMENT.blues },
              magentas: { ...DEFAULT_HSL_ADJUSTMENT.magentas },
            },
          },
          true
        );
        break;
      case 'color-curves':
        onPatchAdjustments(
          {
            colorCurves: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
            rgbCurves: {
              r: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
              g: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
              b: DEFAULT_CURVE_POINTS.map((p) => ({ ...p })),
            },
          },
          true
        );
        break;
      case 'highlights':
        onPatchAdjustments({ highlights: 0 }, true);
        break;
      case 'shadows':
        onPatchAdjustments({ shadows: 0 }, true);
        break;
      case 'temperature':
        onPatchAdjustments({ temperature: 0 }, true);
        break;
      case 'tint':
        onPatchAdjustments({ tint: 0 }, true);
        break;
      case 'vignette':
        onPatchAdjustments({ vignette: 0 }, true);
        break;
      case 'sharpness':
        onPatchAdjustments({ sharpening: 0 }, true);
        break;
    }
  };

  if (!selectedClip || isAudioOnly || !adj) {
    return (
      <div className="rounded-lg bg-[#0D121B] border border-[#1E283A] px-3.5 py-2.5 space-y-1">
        <div className="flex items-center justify-between border-b border-[#172030] pb-1.5">
          <span className="text-xs font-semibold text-white">{tool.name}</span>
          <span className="text-[10px] text-slate-500">No clip selected</span>
        </div>
        <p className="text-[11px] text-slate-400">
          Select a video or image clip on the timeline to adjust {tool.name.toLowerCase()}.
        </p>
      </div>
    );
  }

  const renderBody = () => {
    switch (toolId) {
      case 'brightness':
        return (
          <SingleSliderRow
            label="Brightness"
            value={adj.brightness}
            min={-100}
            max={100}
            onUpdate={(v, r) => onPatchAdjustments({ brightness: v }, r)}
          />
        );
      case 'contrast':
        return (
          <SingleSliderRow
            label="Contrast"
            value={adj.contrast}
            min={-100}
            max={100}
            onUpdate={(v, r) => onPatchAdjustments({ contrast: v }, r)}
          />
        );
      case 'exposure': {
        const stops = (adj.exposure / 50).toFixed(2);
        return (
          <SingleSliderRow
            label="Exposure"
            value={adj.exposure}
            min={-100}
            max={100}
            displayValue={`${adj.exposure > 0 ? '+' : ''}${stops} EV`}
            onUpdate={(v, r) => onPatchAdjustments({ exposure: v }, r)}
          />
        );
      }
      case 'hue':
        return (
          <SingleSliderRow
            label="Hue"
            value={adj.hue ?? 0}
            min={-180}
            max={180}
            unit="°"
            trackGradient="linear-gradient(90deg, #ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #ec4899, #ef4444)"
            onUpdate={(v, r) => onPatchAdjustments({ hue: v }, r)}
          />
        );
      case 'saturation':
        return (
          <SingleSliderRow
            label="Saturation"
            value={adj.saturation}
            min={-100}
            max={100}
            onUpdate={(v, r) => onPatchAdjustments({ saturation: v }, r)}
          />
        );
      case 'hsl-adjustment': {
        const hsl = adj.hslAdjustment ?? DEFAULT_HSL_ADJUSTMENT;
        const current = hsl[hslBand] ?? { h: 0, s: 0, l: 0 };
        return (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1">
              {BANDS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setHslBand(b.id)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors ${
                    hslBand === b.id
                      ? 'bg-[#121D2E] border-[#38BDF8] text-white font-medium'
                      : 'bg-[#080C13] border-[#182232] text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: b.dot }} />
                  {b.label}
                </button>
              ))}
            </div>
            <SingleSliderRow
              label="Hue"
              value={current.h}
              min={-60}
              max={60}
              unit="°"
              onUpdate={(v, r) =>
                onPatchAdjustments(
                  { hslAdjustment: { ...hsl, [hslBand]: { ...current, h: v } } },
                  r
                )
              }
            />
            <SingleSliderRow
              label="Saturation"
              value={current.s}
              min={-100}
              max={100}
              onUpdate={(v, r) =>
                onPatchAdjustments(
                  { hslAdjustment: { ...hsl, [hslBand]: { ...current, s: v } } },
                  r
                )
              }
            />
            <SingleSliderRow
              label="Luminance"
              value={current.l}
              min={-100}
              max={100}
              onUpdate={(v, r) =>
                onPatchAdjustments(
                  { hslAdjustment: { ...hsl, [hslBand]: { ...current, l: v } } },
                  r
                )
              }
            />
          </div>
        );
      }
      case 'color-curves': {
        const master = adj.colorCurves ?? DEFAULT_CURVE_POINTS;
        const rgb = adj.rgbCurves ?? DEFAULT_RGB_CURVES;
        const activePoints = curveChannel === 'master' ? master : rgb[curveChannel];
        const chColor =
          curveChannel === 'master'
            ? '#38BDF8'
            : curveChannel === 'r'
            ? '#ef4444'
            : curveChannel === 'g'
            ? '#22c55e'
            : '#3b82f6';
        return (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'master', label: 'Master', color: '#38BDF8' },
                  { id: 'r', label: 'Red', color: '#ef4444' },
                  { id: 'g', label: 'Green', color: '#22c55e' },
                  { id: 'b', label: 'Blue', color: '#3b82f6' },
                ] as const
              ).map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setCurveChannel(ch.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                    curveChannel === ch.id
                      ? 'bg-[#121D2E] border-[#38BDF8] text-white'
                      : 'bg-[#080C13] border-[#182232] text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ch.color }} />
                  {ch.label}
                </button>
              ))}
            </div>
            <CurveEditorWidget
              points={activePoints}
              strokeColor={chColor}
              secondaryCurves={[
                ...(curveChannel !== 'master' ? [{ points: master, color: '#38BDF8' }] : []),
                ...(curveChannel !== 'r' ? [{ points: rgb.r, color: '#ef4444' }] : []),
                ...(curveChannel !== 'g' ? [{ points: rgb.g, color: '#22c55e' }] : []),
                ...(curveChannel !== 'b' ? [{ points: rgb.b, color: '#3b82f6' }] : []),
              ]}
              onChange={(next, r) => {
                if (curveChannel === 'master') {
                  onPatchAdjustments({ colorCurves: next }, r);
                } else {
                  onPatchAdjustments({ rgbCurves: { ...rgb, [curveChannel]: next } }, r);
                }
              }}
            />
          </div>
        );
      }
      case 'highlights':
        return (
          <SingleSliderRow
            label="Highlights"
            value={adj.highlights}
            min={-100}
            max={100}
            onUpdate={(v, r) => onPatchAdjustments({ highlights: v }, r)}
          />
        );
      case 'shadows':
        return (
          <SingleSliderRow
            label="Shadows"
            value={adj.shadows}
            min={-100}
            max={100}
            onUpdate={(v, r) => onPatchAdjustments({ shadows: v }, r)}
          />
        );
      case 'temperature':
        return (
          <SingleSliderRow
            label="Temperature"
            value={adj.temperature}
            min={-100}
            max={100}
            trackGradient="linear-gradient(90deg, #2563eb 0%, #64748b 50%, #f59e0b 100%)"
            onUpdate={(v, r) => onPatchAdjustments({ temperature: v }, r)}
          />
        );
      case 'tint':
        return (
          <SingleSliderRow
            label="Tint"
            value={adj.tint}
            min={-100}
            max={100}
            trackGradient="linear-gradient(90deg, #10b981 0%, #64748b 50%, #ec4899 100%)"
            onUpdate={(v, r) => onPatchAdjustments({ tint: v }, r)}
          />
        );
      case 'vignette':
        return (
          <SingleSliderRow
            label="Vignette"
            value={adj.vignette}
            min={0}
            max={100}
            unit="%"
            onUpdate={(v, r) => onPatchAdjustments({ vignette: v }, r)}
          />
        );
      case 'sharpness':
        return (
          <SingleSliderRow
            label="Sharpen"
            value={adj.sharpening}
            min={0}
            max={100}
            onUpdate={(v, r) => onPatchAdjustments({ sharpening: v }, r)}
          />
        );
    }
  };

  return (
    <div className="rounded-lg bg-[#0D121B] border border-[#1E283A] px-3.5 py-2.5 space-y-2">
      <div className="flex items-center justify-between border-b border-[#172030] pb-1.5 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-white truncate">{tool.name}</span>
          <span className="text-[10px] font-mono text-[#7DD3FC] truncate max-w-[150px]">
            {selectedClip.name}
          </span>
        </div>
        <button
          type="button"
          onClick={handleResetTool}
          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
      </div>
      {renderBody()}
    </div>
  );
};
