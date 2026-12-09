import React, { useState } from 'react';
import { Sliders, RotateCcw, Check, Sparkles } from 'lucide-react';
import { Keyframe } from '../../types/toolConfig';
import { EASING_PRESETS, EasingPresetName, BezierControlPoints } from '../../utils/easing';

interface BezierCurveEditorProps {
  keyframe: Keyframe;
  parameterName: string;
  onUpdateKeyframe: (updated: Partial<Keyframe>) => void;
  onClose: () => void;
}

export const BezierCurveEditor: React.FC<BezierCurveEditorProps> = ({
  keyframe,
  parameterName,
  onUpdateKeyframe,
  onClose,
}) => {
  const initialPoints: BezierControlPoints =
    keyframe.easingParams && keyframe.easingParams.length === 4
      ? { x1: keyframe.easingParams[0], y1: keyframe.easingParams[1], x2: keyframe.easingParams[2], y2: keyframe.easingParams[3] }
      : { x1: 0.42, y1: 0, x2: 0.58, y2: 1 };

  const [points, setPoints] = useState<BezierControlPoints>(initialPoints);
  const [selectedPreset, setSelectedPreset] = useState<string>(keyframe.interpolation);

  const handlePresetSelect = (presetKey: string) => {
    setSelectedPreset(presetKey);
    if (EASING_PRESETS[presetKey as EasingPresetName]) {
      const p = EASING_PRESETS[presetKey as EasingPresetName].points;
      setPoints({ ...p });
      onUpdateKeyframe({
        interpolation: presetKey as any,
        easingParams: [p.x1, p.y1, p.x2, p.y2],
      });
    } else if (presetKey === 'linear' || presetKey === 'hold') {
      onUpdateKeyframe({
        interpolation: presetKey as any,
        easingParams: undefined,
      });
    }
  };

  const handlePointChange = (key: keyof BezierControlPoints, value: number) => {
    const next = { ...points, [key]: Math.max(0, Math.min(1, value)) };
    setPoints(next);
    setSelectedPreset('custom');
    onUpdateKeyframe({
      interpolation: 'bezier',
      easingParams: [next.x1, next.y1, next.x2, next.y2],
    });
  };

  const handleReset = () => {
    handlePresetSelect('linear');
  };

  // SVG dimensions for curve graph
  const size = 220;
  const pad = 25;
  const graphSize = size - pad * 2;

  // Convert normalized [0,1] to SVG coordinates
  const toSvgX = (x: number) => pad + x * graphSize;
  const toSvgY = (y: number) => pad + (1 - y) * graphSize;

  const p1x = toSvgX(points.x1);
  const p1y = toSvgY(points.y1);
  const p2x = toSvgX(points.x2);
  const p2y = toSvgY(points.y2);

  const pathString = `M ${toSvgX(0)} ${toSvgY(0)} C ${p1x} ${p1y}, ${p2x} ${p2y}, ${toSvgX(1)} ${toSvgY(1)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0B0F17] border border-[#1E293B] shadow-2xl p-5 space-y-4 select-none animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#182236]">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#121A28] border border-[#22304A] flex items-center justify-center text-[#38BDF8]">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white">Bézier Easing Curve Editor</h3>
              <p className="text-[10px] text-slate-400">Property: {parameterName} (Keyframe @ {keyframe.time}s)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleReset}
            title="Reset to Linear"
            className="text-slate-400 hover:text-white p-1 rounded bg-[#131B2B] border border-[#202E48]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Graphical Curve Canvas */}
        <div className="flex flex-col items-center justify-center bg-[#06090F] rounded-xl border border-[#162136] p-3 relative">
          <svg width={size} height={size} className="overflow-visible">
            {/* Grid lines */}
            <line x1={pad} y1={pad} x2={pad} y2={size - pad} stroke="#1E293B" strokeWidth="1" strokeDasharray="3 3" />
            <line x1={pad} y1={size - pad} x2={size - pad} y2={size - pad} stroke="#1E293B" strokeWidth="1" strokeDasharray="3 3" />
            <line x1={size - pad} y1={pad} x2={size - pad} y2={size - pad} stroke="#1E293B" strokeWidth="1" strokeDasharray="3 3" />
            <line x1={pad} y1={pad} x2={size - pad} y2={pad} stroke="#1E293B" strokeWidth="1" strokeDasharray="3 3" />

            {/* Diagonal reference */}
            <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(1)} y2={toSvgY(1)} stroke="#1E293B" strokeWidth="1.5" />

            {/* Tangent handles */}
            <line x1={toSvgX(0)} y1={toSvgY(0)} x2={p1x} y2={p1y} stroke="#38BDF8" strokeWidth="1.5" strokeOpacity="0.6" />
            <line x1={toSvgX(1)} y1={toSvgY(1)} x2={p2x} y2={p2y} stroke="#38BDF8" strokeWidth="1.5" strokeOpacity="0.6" />

            {/* Easing curve path */}
            <path d={pathString} fill="none" stroke="#1D9BF0" strokeWidth="3" strokeLinecap="round" />

            {/* Control points */}
            <circle cx={toSvgX(0)} cy={toSvgY(0)} r="4" fill="#94A3B8" />
            <circle cx={toSvgX(1)} cy={toSvgY(1)} r="4" fill="#94A3B8" />
            <circle cx={p1x} cy={p1y} r="5.5" fill="#38BDF8" className="cursor-pointer hover:scale-125 transition-transform" />
            <circle cx={p2x} cy={p2y} r="5.5" fill="#38BDF8" className="cursor-pointer hover:scale-125 transition-transform" />
          </svg>
        </div>

        {/* Presets Grid */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-300">Easing Presets</label>
          <div className="grid grid-cols-3 gap-1.5 max-h-32 overflow-y-auto pr-1">
            {Object.entries(EASING_PRESETS).map(([key, preset]) => {
              const active = selectedPreset === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handlePresetSelect(key)}
                  className={`py-1.5 px-2 rounded text-[11px] font-medium border transition-colors truncate ${
                    active
                      ? 'bg-[#1D9BF0]/25 border-[#38BDF8] text-[#7DD3FC]'
                      : 'bg-[#101724] border-[#1D293E] text-slate-300 hover:text-white'
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Numerical Handle Sliders */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="space-y-1 p-2 rounded-lg bg-[#0E1420] border border-[#192439]">
            <span className="text-[11px] font-medium text-slate-300">Handle 1 (X1, Y1)</span>
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={Number(points.x1.toFixed(2))}
                onChange={(e) => handlePointChange('x1', Number(e.target.value))}
                className="w-full px-1.5 py-0.5 rounded bg-[#05070B] border border-[#222E44] font-mono text-white text-right text-[11px]"
              />
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={Number(points.y1.toFixed(2))}
                onChange={(e) => handlePointChange('y1', Number(e.target.value))}
                className="w-full px-1.5 py-0.5 rounded bg-[#05070B] border border-[#222E44] font-mono text-white text-right text-[11px]"
              />
            </div>
          </div>
          <div className="space-y-1 p-2 rounded-lg bg-[#0E1420] border border-[#192439]">
            <span className="text-[11px] font-medium text-slate-300">Handle 2 (X2, Y2)</span>
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={Number(points.x2.toFixed(2))}
                onChange={(e) => handlePointChange('x2', Number(e.target.value))}
                className="w-full px-1.5 py-0.5 rounded bg-[#05070B] border border-[#222E44] font-mono text-white text-right text-[11px]"
              />
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={Number(points.y2.toFixed(2))}
                onChange={(e) => handlePointChange('y2', Number(e.target.value))}
                className="w-full px-1.5 py-0.5 rounded bg-[#05070B] border border-[#222E44] font-mono text-white text-right text-[11px]"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-[#182236] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 py-1.5 px-4 rounded-lg bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
