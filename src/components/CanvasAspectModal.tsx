import React, { useEffect, useState } from 'react';
import { Check, Lock, Unlock, X } from 'lucide-react';
import { AspectRatioId, CanvasFitMode, ProjectCanvas } from '../types/studio';
import { ASPECT_RATIO_PRESETS } from '../utils/presets';
import { validateCustomCanvasDimensions } from '../utils/trackPlacement';

interface CanvasAspectModalProps {
  open: boolean;
  canvas: ProjectCanvas;
  hasExistingClips: boolean;
  onClose: () => void;
  onApply: (nextCanvas: ProjectCanvas) => void;
}

const CUSTOM_DIMENSION_SHORTCUTS = [
  { label: '960 × 540', w: 960, h: 540 },
  { label: '1920 × 1080', w: 1920, h: 1080 },
  { label: '1080 × 1920', w: 1080, h: 1920 },
  { label: '1080 × 1080', w: 1080, h: 1080 },
  { label: '2560 × 1440', w: 2560, h: 1440 },
  { label: '3840 × 2160', w: 3840, h: 2160 },
];

export const CanvasAspectModal: React.FC<CanvasAspectModalProps> = ({
  open,
  canvas,
  hasExistingClips,
  onClose,
  onApply,
}) => {
  const [selectedId, setSelectedId] = useState<AspectRatioId>(canvas.aspectRatioId);
  const [width, setWidth] = useState<number>(canvas.width);
  const [height, setHeight] = useState<number>(canvas.height);
  const [fitMode, setFitMode] = useState<CanvasFitMode>(canvas.fitMode);
  const [fps, setFps] = useState<number>(canvas.fps);
  const [lockAspect, setLockAspect] = useState<boolean>(false);
  const [lockedRatio, setLockedRatio] = useState<number>(canvas.width / Math.max(1, canvas.height));

  useEffect(() => {
    if (open) {
      setSelectedId(canvas.aspectRatioId);
      setWidth(canvas.width);
      setHeight(canvas.height);
      setFitMode(canvas.fitMode);
      setFps(canvas.fps);
      setLockedRatio(canvas.width / Math.max(1, canvas.height));
    }
  }, [open, canvas]);

  if (!open) return null;

  const validation = validateCustomCanvasDimensions(width, height);

  const handleSelectPreset = (id: AspectRatioId, w: number, h: number) => {
    setSelectedId(id);
    if (id !== 'custom') {
      setWidth(w);
      setHeight(h);
      setLockedRatio(w / Math.max(1, h));
    }
  };

  const handleWidthChange = (val: number) => {
    setWidth(val);
    if (lockAspect && Number.isFinite(val) && val > 0) {
      const nextH = Math.max(120, Math.round(val / lockedRatio));
      setHeight(nextH);
    } else {
      setSelectedId('custom');
    }
  };

  const handleHeightChange = (val: number) => {
    setHeight(val);
    if (lockAspect && Number.isFinite(val) && val > 0) {
      const nextW = Math.max(120, Math.round(val * lockedRatio));
      setWidth(nextW);
    } else {
      setSelectedId('custom');
    }
  };

  const handleConfirm = () => {
    if (!validation.valid) return;
    const matchedPreset = ASPECT_RATIO_PRESETS.find(
      (p) => p.id !== 'custom' && Math.abs(p.width / p.height - validation.width / validation.height) < 0.01
    );
    onApply({
      aspectRatioId: selectedId === 'custom' && matchedPreset ? matchedPreset.id : selectedId,
      width: validation.width,
      height: validation.height,
      fitMode,
      fps,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#12161F] border border-[#242B38] rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E2430]">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-white font-[var(--font-display)]">
              Project Canvas &amp; Aspect Ratio
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Set project canvas dimensions independently from monitor zoom and export scaling
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close canvas settings"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#1C222F] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Visual Aspect Ratio Grid */}
          <div>
            <div className="text-xs font-medium text-slate-300 mb-3">Canvas Aspect Ratio Presets</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {ASPECT_RATIO_PRESETS.map((preset) => {
                const isSelected = selectedId === preset.id;
                const boxRatio =
                  preset.id === 'custom'
                    ? Math.max(0.35, Math.min(2.4, width / Math.max(1, height)))
                    : preset.width / preset.height;

                const maxW = 46;
                const maxH = 34;
                let frameW = maxW;
                let frameH = frameW / boxRatio;
                if (frameH > maxH) {
                  frameH = maxH;
                  frameW = frameH * boxRatio;
                }

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id, preset.width, preset.height)}
                    className={`group relative flex flex-col items-center text-center p-3 rounded-xl border transition-all min-h-[116px] ${
                      isSelected
                        ? 'bg-sky-500/12 border-sky-400 shadow-sm'
                        : 'bg-[#171C26] border-[#252D3B] hover:border-slate-500 hover:bg-[#1B212D]'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-sky-400 text-[#0B0D11] flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[2.5]" />
                      </span>
                    )}

                    <div className="h-11 w-14 flex items-center justify-center mb-2">
                      <div
                        style={{
                          width: `${Math.round(frameW)}px`,
                          height: `${Math.round(frameH)}px`,
                        }}
                        className={`rounded-[3px] border-2 transition-colors flex items-center justify-center ${
                          isSelected
                            ? 'border-sky-400 bg-sky-400/20'
                            : 'border-slate-400/70 bg-slate-700/30 group-hover:border-slate-200'
                        }`}
                      >
                        <div className="w-1.5 h-1.5 rounded-full bg-current opacity-40" />
                      </div>
                    </div>

                    <div className="text-sm font-semibold text-white tabular-nums">{preset.label}</div>
                    <div className="text-[11px] text-slate-400 leading-tight mt-0.5">{preset.useCase}</div>
                    {preset.id !== 'custom' && (
                      <div className="text-[10px] font-mono text-slate-500 tabular-nums mt-1">
                        {preset.width}×{preset.height}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom / Exact Dimensions */}
          <div className="bg-[#161B24] border border-[#242B38] rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-medium text-white">Canvas Dimensions &amp; Frame Rate</h3>
                <p className="text-xs text-slate-400">
                  Supports any custom resolution (e.g. 960×540, 1080×1350, 3840×2160) within 120–7680 px
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !lockAspect;
                    setLockAspect(next);
                    if (next && width > 0 && height > 0) {
                      setLockedRatio(width / height);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors ${
                    lockAspect
                      ? 'bg-sky-500/15 border-sky-400 text-sky-200'
                      : 'bg-[#10141C] border-[#2A3242] text-slate-300 hover:text-white'
                  }`}
                >
                  {lockAspect ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  Lock Aspect
                </button>
                <span className="text-xs font-mono text-sky-300 tabular-nums">
                  {validation.width} × {validation.height} px
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs text-slate-400 block mb-1">Width (px)</span>
                <input
                  type="number"
                  min={120}
                  max={7680}
                  value={width}
                  onChange={(e) => handleWidthChange(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#0E1117] border border-[#2A3242] text-sm font-mono text-white tabular-nums focus:outline-none focus:border-sky-400"
                />
              </label>

              <label className="block">
                <span className="text-xs text-slate-400 block mb-1">Height (px)</span>
                <input
                  type="number"
                  min={120}
                  max={4320}
                  value={height}
                  onChange={(e) => handleHeightChange(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#0E1117] border border-[#2A3242] text-sm font-mono text-white tabular-nums focus:outline-none focus:border-sky-400"
                />
              </label>

              <label className="block">
                <span className="text-xs text-slate-400 block mb-1">Timeline FPS</span>
                <select
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#0E1117] border border-[#2A3242] text-sm font-mono text-white tabular-nums focus:outline-none focus:border-sky-400"
                >
                  <option value={23.976}>23.976 fps</option>
                  <option value={24}>24 fps</option>
                  <option value={25}>25 fps</option>
                  <option value={29.97}>29.97 fps</option>
                  <option value={30}>30 fps</option>
                  <option value={50}>50 fps</option>
                  <option value={60}>60 fps</option>
                </select>
              </label>
            </div>

            {!validation.valid && validation.error && (
              <div className="text-xs text-amber-300">{validation.error}</div>
            )}

            <div className="flex flex-wrap gap-2">
              {CUSTOM_DIMENSION_SHORTCUTS.map((sc) => (
                <button
                  key={sc.label}
                  type="button"
                  onClick={() => {
                    setWidth(sc.w);
                    setHeight(sc.h);
                    setLockedRatio(sc.w / sc.h);
                    const matched = ASPECT_RATIO_PRESETS.find((p) => p.width === sc.w && p.height === sc.h);
                    setSelectedId(matched ? matched.id : 'custom');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1E2532] hover:bg-[#273041] text-xs font-mono text-slate-200 tabular-nums transition-colors whitespace-nowrap shrink-0"
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          {/* Media Reframing Policy when changing aspect ratio */}
          <div className="bg-[#161B24] border border-[#242B38] rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-white">
                Media Scaling Policy {hasExistingClips ? '(Applies to Timeline Clips)' : ''}
              </h3>
              <span className="text-xs text-slate-400">Proportions are always preserved</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                { id: 'fit' as CanvasFitMode, title: 'Fit Existing Media', desc: 'Letterbox inside canvas without cropping' },
                { id: 'fill' as CanvasFitMode, title: 'Fill New Canvas', desc: 'Scale proportionally to cover entire frame' },
                { id: 'crop' as CanvasFitMode, title: 'Crop to Canvas', desc: 'Center-crop edges to match new ratio' },
                { id: 'preserve' as CanvasFitMode, title: 'Preserve Original Size', desc: 'Keep native pixels without upscaling' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFitMode(opt.id)}
                  className={`text-left p-3 rounded-lg border transition-colors ${
                    fitMode === opt.id
                      ? 'bg-sky-500/12 border-sky-400 text-white'
                      : 'bg-[#10141C] border-[#252D3B] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.title}</div>
                  <div className="text-[11px] text-slate-400 mt-1 leading-snug">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-[#1E2430] bg-[#0F131A]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-[#1B222F] transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-5 py-2 rounded-lg text-sm font-semibold bg-sky-500 hover:bg-sky-400 text-[#091018] transition-colors whitespace-nowrap shrink-0"
          >
            Apply Canvas ({width}×{height})
          </button>
        </div>
      </div>
    </div>
  );
};
