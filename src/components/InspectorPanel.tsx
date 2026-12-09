import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpFromLine,
  ChevronDown,
  ChevronRight,
  FlipHorizontal,
  FlipVertical,
  Layers,
  Music,
  PanelRightClose,
  RotateCcw,
  Save,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Upload,
  UserCheck,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import {
  BackgroundRemovalConfig,
  ColorAdjustments,
  ColorPreset,
  MediaAsset,
  ProjectCanvas,
  TimelineClip,
  Track,
  TransformProps,
  WaveformDisplayConfig,
} from '../types/studio';
import {
  BUILT_IN_COLOR_PRESETS,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_BG_REMOVAL,
  DEFAULT_TRANSFORM,
  SPEED_PRESETS,
} from '../utils/presets';
import {
  MAX_SPEED,
  MIN_SPEED,
  clampSpeed,
  computeClipDurationForSpeedConfig,
  getClipEffectiveAverageSpeed,
} from '../utils/speedCurve';
import { segmentationService } from '../engine/segmentation';

export type InspectorTab = 'transform' | 'effects' | 'audio';

interface InspectorPanelProps {
  clip: TimelineClip | null;
  track: Track | null;
  asset: MediaAsset | null;
  allAssets: MediaAsset[];
  projectCanvas?: ProjectCanvas;
  customPresets: ColorPreset[];
  geminiConfigured: boolean;
  compareEnabled: boolean;
  compareSplitX: number;
  hasTimelineClips?: boolean;
  onToggleCompare: () => void;
  onChangeCompareSplit: (x: number) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip) => void;
  onPromoteOverlay: (clipId: string) => void;
  onMoveClipLayer?: (clipId: string, direction: 'up' | 'down') => void;
  onSaveColorPreset: (name: string, adjustments: ColorAdjustments) => void;
  onOpenEnhance: () => void;
  onOpenCanvasModal?: () => void;
  onSuggestAiGrade: (clipId: string) => Promise<void>;
  onTriggerImportMedia?: () => void;
  onOpenAudioStudio?: () => void;
  onCollapse?: () => void;
  activeTab?: InspectorTab;
  onTabChange?: (tab: InspectorTab) => void;
}

interface SliderRowProps {
  label: string;
  value: number;
  defaultValue?: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  defaultValue,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}) => {
  const showReset =
    defaultValue !== undefined && Math.abs(value - defaultValue) > (step < 1 ? step * 0.45 : 0.45);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs gap-2">
        <span className="text-slate-300 truncate">{label}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          {showReset && (
            <button
              type="button"
              onClick={() => onChange(defaultValue!)}
              title={`Reset ${label} to default`}
              className="p-0.5 rounded text-slate-400 hover:text-[#7DD3FC] transition-colors"
            >
              <RotateCcw className="w-2.5 h-2.5" />
            </button>
          )}
          <span className="font-mono text-slate-400 tabular-nums text-[11px] min-w-[40px] text-right">
            {Number.isInteger(step) ? Math.round(value) : value.toFixed(2)}
            {unit}
          </span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full studio-slider"
      />
    </div>
  );
};

interface CollapsibleCategoryProps {
  title: string;
  defaultOpen?: boolean;
  onReset?: () => void;
  badgeText?: string;
  children: React.ReactNode;
}

const CollapsibleCategory: React.FC<CollapsibleCategoryProps> = ({
  title,
  defaultOpen = true,
  onReset,
  badgeText,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-lg border border-[#18202E] bg-[#0D1119] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-[#101520]">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex-1 flex items-center gap-1.5 text-left text-xs font-semibold text-slate-200 hover:text-white transition-colors min-w-0"
        >
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
          <span className="truncate">{title}</span>
          {badgeText && (
            <span className="text-[10px] font-mono text-[#7DD3FC] shrink-0 ml-1">
              {badgeText}
            </span>
          )}
        </button>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            title={`Reset ${title}`}
            className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-white pl-2 shrink-0 transition-colors"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Reset
          </button>
        )}
      </div>
      {open && <div className="p-3 space-y-3 border-t border-[#161C27]">{children}</div>}
    </div>
  );
};

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  clip,
  track,
  asset,
  allAssets,
  projectCanvas,
  customPresets,
  geminiConfigured,
  compareEnabled,
  compareSplitX,
  hasTimelineClips = false,
  onToggleCompare,
  onChangeCompareSplit,
  onUpdateClip,
  onPromoteOverlay,
  onMoveClipLayer,
  onSaveColorPreset,
  onOpenEnhance,
  onOpenCanvasModal,
  onSuggestAiGrade,
  onTriggerImportMedia,
  onOpenAudioStudio,
  onCollapse,
  activeTab: controlledTab,
  onTabChange,
}) => {
  const [internalTab, setInternalTab] = useState<InspectorTab>('transform');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (t: InspectorTab) => {
    setInternalTab(t);
    onTabChange?.(t);
  };

  const [presetNameInput, setPresetNameInput] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);
  const [aiGradingBusy, setAiGradingBusy] = useState(false);
  const [segLoadError, setSegLoadError] = useState<string | null>(null);

  // Contextual Empty State when no clip is selected
  if (!clip || !asset) {
    return (
      <div className="h-full flex flex-col bg-[#0A0D13] select-none">
        <div className="px-3.5 py-2.5 border-b border-[#161C27] flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-100">Inspector</span>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              title="Collapse Inspector panel"
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-[#171E2A] transition-colors"
            >
              <PanelRightClose className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-5 text-center space-y-3">
          <div className="w-9 h-9 rounded-lg bg-[#111621] border border-[#1E2635] flex items-center justify-center text-slate-400">
            <Sliders className="w-4 h-4" />
          </div>
          <div className="space-y-1 max-w-[230px]">
            <h3 className="text-xs font-semibold text-slate-200">No Clip Selected</h3>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {hasTimelineClips
                ? 'Select a video, image, or audio clip on the timeline to edit its properties and effects.'
                : 'Import media to the timeline to access contextual transform, colour, matte, or audio controls.'}
            </p>
          </div>

          {projectCanvas && (
            <div className="w-full max-w-[220px] rounded-lg bg-[#0E121B] border border-[#192130] p-2.5 text-left space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Project Canvas</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {projectCanvas.aspectRatioId}
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                {projectCanvas.width} × {projectCanvas.height} · {projectCanvas.fps} fps
              </div>
              {onOpenCanvasModal && (
                <button
                  type="button"
                  onClick={onOpenCanvasModal}
                  className="w-full mt-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded bg-[#141B27] hover:bg-[#1C2536] border border-[#222D40] text-[11px] font-medium text-slate-200 transition-colors"
                >
                  <SlidersHorizontal className="w-3 h-3 text-[#38BDF8]" />
                  Canvas Settings
                </button>
              )}
            </div>
          )}

          {!hasTimelineClips && (onTriggerImportMedia || onOpenAudioStudio) && (
            <div className="flex flex-col gap-1.5 w-full max-w-[220px] pt-1">
              {onTriggerImportMedia && (
                <button
                  type="button"
                  onClick={onTriggerImportMedia}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Import Media
                </button>
              )}
              {onOpenAudioStudio && (
                <button
                  type="button"
                  onClick={onOpenAudioStudio}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#121722] hover:bg-[#192130] border border-[#222B3C] text-slate-200 text-xs font-medium transition-colors"
                >
                  <Music className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Add Audio
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const isAudioOnly = asset.type === 'audio';
  const isImage = asset.type === 'image';
  const isVideo = asset.type === 'video';
  const isOverlay = track?.type === 'overlay';

  const effectiveTab: InspectorTab = isAudioOnly
    ? 'audio'
    : isImage && activeTab === 'audio'
    ? 'transform'
    : activeTab;

  const patchTransform = (patch: Partial<TransformProps>) => {
    onUpdateClip(clip.id, (c) => ({
      ...c,
      transform: { ...c.transform, ...patch },
    }));
  };

  const patchAdjustments = (patch: Partial<ColorAdjustments>) => {
    onUpdateClip(clip.id, (c) => ({
      ...c,
      adjustments: { ...c.adjustments, ...patch },
    }));
  };

  const patchBg = (patch: Partial<BackgroundRemovalConfig>) => {
    onUpdateClip(clip.id, (c) => ({
      ...c,
      bgRemoval: { ...c.bgRemoval, ...patch },
    }));
  };

  const patchWaveform = (patch: Partial<WaveformDisplayConfig>) => {
    onUpdateClip(clip.id, (c) => ({
      ...c,
      waveformDisplay: {
        amplitude: c.waveformDisplay?.amplitude ?? 1,
        normalize: c.waveformDisplay?.normalize ?? false,
        ...patch,
      },
    }));
  };

  const handleSpeedChange = (newSpeed: number) => {
    const clamped = clampSpeed(newSpeed);
    onUpdateClip(clip.id, (c) => {
      const nextDuration = computeClipDurationForSpeedConfig(c, 'normal', clamped);
      return {
        ...c,
        speedMode: 'normal',
        speed: clamped,
        duration: nextDuration,
      };
    });
  };

  const maxEditableDuration = isImage
    ? 120
    : Math.max(0.5, Number(((asset.duration - clip.sourceIn) / clip.speed).toFixed(2)));

  const handleDurationChange = (rawDur: number) => {
    const clampedDur = Math.max(0.25, Math.min(maxEditableDuration, rawDur));
    onUpdateClip(clip.id, (c) => {
      if (isImage) {
        return {
          ...c,
          duration: Number(clampedDur.toFixed(3)),
          sourceOut: Number(clampedDur.toFixed(3)),
        };
      }
      const nextSourceOut = Math.min(asset.duration, c.sourceIn + clampedDur * c.speed);
      return {
        ...c,
        duration: Number(clampedDur.toFixed(3)),
        sourceOut: Number(nextSourceOut.toFixed(3)),
      };
    });
  };

  const handleEnableBgRemoval = async (enabled: boolean, model = clip.bgRemoval.model) => {
    setSegLoadError(null);
    patchBg({ enabled, model });
    if (enabled && model !== 'chromakey') {
      try {
        await segmentationService.ensureLoaded(model);
      } catch (err) {
        setSegLoadError(
          err instanceof Error ? err.message : 'Segmentation model failed to initialize.'
        );
      }
    }
  };

  const segStatus = segmentationService.getStatus();
  const visualBgAssets = allAssets.filter((a) => a.type === 'image' || a.type === 'video');
  const allPresets = [...BUILT_IN_COLOR_PRESETS, ...customPresets];
  const waveformAmplitude = clip.waveformDisplay?.amplitude ?? 1;
  const waveformNormalize = clip.waveformDisplay?.normalize ?? false;

  return (
    <div className="flex flex-col h-full bg-[#0A0D13] select-none">
      {/* Contextual Header */}
      <div className="px-3.5 py-2.5 border-b border-[#161C27] space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">{clip.name}</div>
            <div className="text-[11px] text-slate-400 tabular-nums mt-0.5 truncate">
              {track?.name} · {asset.type.charAt(0).toUpperCase() + asset.type.slice(1)} ·{' '}
              {clip.duration.toFixed(2)}s
              {!isImage && ` · ${clip.speed.toFixed(2)}×`}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!isAudioOnly && (
              <button
                type="button"
                onClick={onOpenEnhance}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#1D9BF0]/15 hover:bg-[#1D9BF0]/25 border border-[#1D9BF0]/40 text-[#7DD3FC] text-[11px] font-medium transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3" />
                Enhance
              </button>
            )}
            {onCollapse && (
              <button
                type="button"
                onClick={onCollapse}
                title="Collapse Inspector panel"
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-[#171E2A] transition-colors"
              >
                <PanelRightClose className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Contextual Navigation Tabs */}
        {isAudioOnly ? (
          <div className="px-2.5 py-1.5 rounded-md bg-[#0E131C] border border-[#1B2230] text-[11px] font-medium text-slate-200 flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Audio Properties</span>
          </div>
        ) : (
          <div
            className={`grid gap-1 p-0.5 bg-[#07090D] rounded-md border border-[#171E2A] ${
              isVideo ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveTab('transform')}
              className={`py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                effectiveTab === 'transform' ? 'bg-[#192130] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Transform
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('effects')}
              className={`py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                effectiveTab === 'effects' ? 'bg-[#192130] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Effects
            </button>
            {isVideo && (
              <button
                type="button"
                onClick={() => setActiveTab('audio')}
                className={`py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                  effectiveTab === 'audio' ? 'bg-[#192130] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Audio
              </button>
            )}
          </div>
        )}
      </div>

      {/* Inspector Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {/* TRANSFORM TAB */}
        {!isAudioOnly && effectiveTab === 'transform' && (
          <>
            <CollapsibleCategory
              title="Transform"
              defaultOpen
              onReset={() =>
                patchTransform({
                  x: DEFAULT_TRANSFORM.x,
                  y: DEFAULT_TRANSFORM.y,
                  scale: DEFAULT_TRANSFORM.scale,
                  rotation: DEFAULT_TRANSFORM.rotation,
                  opacity: DEFAULT_TRANSFORM.opacity,
                  flipH: DEFAULT_TRANSFORM.flipH,
                  flipV: DEFAULT_TRANSFORM.flipV,
                })
              }
            >
              <SliderRow
                label="Position X"
                value={clip.transform.x}
                defaultValue={DEFAULT_TRANSFORM.x}
                min={-100}
                max={100}
                unit="%"
                onChange={(v) => patchTransform({ x: v })}
              />
              <SliderRow
                label="Position Y"
                value={clip.transform.y}
                defaultValue={DEFAULT_TRANSFORM.y}
                min={-100}
                max={100}
                unit="%"
                onChange={(v) => patchTransform({ y: v })}
              />
              <SliderRow
                label="Scale"
                value={clip.transform.scale}
                defaultValue={DEFAULT_TRANSFORM.scale}
                min={0.1}
                max={3.5}
                step={0.05}
                unit="×"
                onChange={(v) => patchTransform({ scale: v })}
              />
              <SliderRow
                label="Rotation"
                value={clip.transform.rotation}
                defaultValue={DEFAULT_TRANSFORM.rotation}
                min={-180}
                max={180}
                unit="°"
                onChange={(v) => patchTransform({ rotation: v })}
              />
              <SliderRow
                label="Opacity"
                value={Math.round(clip.transform.opacity * 100)}
                defaultValue={100}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => patchTransform({ opacity: v / 100 })}
              />

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => patchTransform({ flipH: !clip.transform.flipH })}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded border text-xs font-medium transition-colors ${
                    clip.transform.flipH
                      ? 'bg-[#1D9BF0]/15 border-[#38BDF8]/60 text-[#BAE6FD]'
                      : 'bg-[#111620] border-[#1F2736] text-slate-300 hover:text-white'
                  }`}
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                  Flip H
                </button>
                <button
                  type="button"
                  onClick={() => patchTransform({ flipV: !clip.transform.flipV })}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded border text-xs font-medium transition-colors ${
                    clip.transform.flipV
                      ? 'bg-[#1D9BF0]/15 border-[#38BDF8]/60 text-[#BAE6FD]'
                      : 'bg-[#111620] border-[#1F2736] text-slate-300 hover:text-white'
                  }`}
                >
                  <FlipVertical className="w-3.5 h-3.5" />
                  Flip V
                </button>
              </div>
            </CollapsibleCategory>

            <CollapsibleCategory
              title="Crop Frame"
              defaultOpen={false}
              onReset={() =>
                patchTransform({
                  cropTop: 0,
                  cropBottom: 0,
                  cropLeft: 0,
                  cropRight: 0,
                })
              }
            >
              <SliderRow
                label="Top"
                value={Math.round(clip.transform.cropTop * 100)}
                defaultValue={0}
                min={0}
                max={45}
                unit="%"
                onChange={(v) => patchTransform({ cropTop: v / 100 })}
              />
              <SliderRow
                label="Bottom"
                value={Math.round(clip.transform.cropBottom * 100)}
                defaultValue={0}
                min={0}
                max={45}
                unit="%"
                onChange={(v) => patchTransform({ cropBottom: v / 100 })}
              />
              <SliderRow
                label="Left"
                value={Math.round(clip.transform.cropLeft * 100)}
                defaultValue={0}
                min={0}
                max={45}
                unit="%"
                onChange={(v) => patchTransform({ cropLeft: v / 100 })}
              />
              <SliderRow
                label="Right"
                value={Math.round(clip.transform.cropRight * 100)}
                defaultValue={0}
                min={0}
                max={45}
                unit="%"
                onChange={(v) => patchTransform({ cropRight: v / 100 })}
              />
            </CollapsibleCategory>

            <CollapsibleCategory title="Duration & Layer Order" defaultOpen={false}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-300">Exact Duration</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0.25}
                    max={maxEditableDuration}
                    step={0.1}
                    value={Number(clip.duration.toFixed(2))}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 0.25) handleDurationChange(val);
                    }}
                    className="w-16 px-2 py-1 rounded bg-[#07090D] border border-[#222B3B] text-right text-xs font-mono text-white tabular-nums focus:outline-none focus:border-[#38BDF8]"
                  />
                  <span className="text-[11px] text-slate-400">s</span>
                </div>
              </div>
              <SliderRow
                label="Clip Length"
                value={clip.duration}
                min={0.25}
                max={Math.max(0.5, maxEditableDuration)}
                step={0.1}
                unit="s"
                onChange={handleDurationChange}
              />

              {(isImage || isOverlay || onMoveClipLayer) && (
                <div className="pt-2 border-t border-[#161C27] space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <Layers className="w-3.5 h-3.5 text-slate-400" />
                      Layer Track
                    </span>
                    <span className="text-slate-400 truncate max-w-[120px]">{track?.name}</span>
                  </div>
                  {onMoveClipLayer && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onMoveClipLayer(clip.id, 'up')}
                        className="flex items-center justify-center gap-1.5 py-1.5 rounded bg-[#111620] hover:bg-[#192130] border border-[#1F2736] text-xs font-medium text-slate-200 transition-colors"
                      >
                        <ArrowUp className="w-3.5 h-3.5 text-[#38BDF8]" />
                        Move Up
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveClipLayer(clip.id, 'down')}
                        className="flex items-center justify-center gap-1.5 py-1.5 rounded bg-[#111620] hover:bg-[#192130] border border-[#1F2736] text-xs font-medium text-slate-200 transition-colors"
                      >
                        <ArrowDown className="w-3.5 h-3.5 text-slate-400" />
                        Move Down
                      </button>
                    </div>
                  )}
                  {isOverlay && (
                    <button
                      type="button"
                      onClick={() => onPromoteOverlay(clip.id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded bg-[#111620] hover:bg-[#192130] border border-[#1F2736] text-xs font-medium text-slate-200 transition-colors"
                    >
                      <ArrowUpFromLine className="w-3.5 h-3.5 text-[#38BDF8]" />
                      Move to Main Track
                    </button>
                  )}
                </div>
              )}
            </CollapsibleCategory>

            {isVideo && (
              <CollapsibleCategory
                title="Speed & Direction"
                defaultOpen={false}
                badgeText={
                  clip.speedMode === 'curve'
                    ? `Curve · ${getClipEffectiveAverageSpeed(clip).toFixed(2)}×`
                    : `${clip.speed.toFixed(2)}×`
                }
                onReset={() => {
                  handleSpeedChange(1);
                  onUpdateClip(clip.id, (c) => ({ ...c, reversed: false }));
                }}
              >
                <div className="grid grid-cols-4 gap-1.5">
                  {SPEED_PRESETS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => handleSpeedChange(spd)}
                      className={`py-1 rounded text-xs font-mono tabular-nums border transition-colors ${
                        Math.abs(clip.speed - spd) < 0.02
                          ? 'bg-[#1D9BF0]/15 border-[#38BDF8]/60 text-[#BAE6FD]'
                          : 'bg-[#111620] border-[#1F2736] text-slate-300 hover:text-white'
                      }`}
                    >
                      {spd}×
                    </button>
                  ))}
                </div>

                <SliderRow
                  label="Custom Speed"
                  value={clampSpeed(clip.speed)}
                  defaultValue={1}
                  min={MIN_SPEED}
                  max={MAX_SPEED}
                  step={0.05}
                  unit="×"
                  onChange={handleSpeedChange}
                />

                <label className="flex items-center justify-between p-2 rounded bg-[#111620] border border-[#1F2736] cursor-pointer">
                  <span className="text-xs text-slate-200">Reverse Playback</span>
                  <input
                    type="checkbox"
                    checked={clip.reversed}
                    onChange={(e) =>
                      onUpdateClip(clip.id, (c) => ({ ...c, reversed: e.target.checked }))
                    }
                    className="accent-[#1D9BF0] w-4 h-4"
                  />
                </label>
              </CollapsibleCategory>
            )}
          </>
        )}

        {/* EFFECTS TAB (ALL COLLAPSIBLE CATEGORIES WITH PER-SLIDER & CATEGORY RESETS) */}
        {!isAudioOnly && effectiveTab === 'effects' && (
          <>
            <CollapsibleCategory
              title="Basic Adjustments"
              defaultOpen
              onReset={() =>
                patchAdjustments({
                  brightness: DEFAULT_ADJUSTMENTS.brightness,
                  contrast: DEFAULT_ADJUSTMENTS.contrast,
                  exposure: DEFAULT_ADJUSTMENTS.exposure,
                  fade: DEFAULT_ADJUSTMENTS.fade,
                })
              }
            >
              <SliderRow
                label="Brightness"
                value={clip.adjustments.brightness}
                defaultValue={DEFAULT_ADJUSTMENTS.brightness}
                min={-100}
                max={100}
                onChange={(v) => patchAdjustments({ brightness: v })}
              />
              <SliderRow
                label="Contrast"
                value={clip.adjustments.contrast}
                defaultValue={DEFAULT_ADJUSTMENTS.contrast}
                min={-100}
                max={100}
                onChange={(v) => patchAdjustments({ contrast: v })}
              />
              <SliderRow
                label="Exposure"
                value={clip.adjustments.exposure}
                defaultValue={DEFAULT_ADJUSTMENTS.exposure}
                min={-100}
                max={100}
                onChange={(v) => patchAdjustments({ exposure: v })}
              />
              <SliderRow
                label="Fade"
                value={clip.adjustments.fade}
                defaultValue={DEFAULT_ADJUSTMENTS.fade}
                min={0}
                max={100}
                onChange={(v) => patchAdjustments({ fade: v })}
              />
            </CollapsibleCategory>

            <CollapsibleCategory
              title="Colour"
              defaultOpen={false}
              onReset={() =>
                patchAdjustments({
                  saturation: DEFAULT_ADJUSTMENTS.saturation,
                  temperature: DEFAULT_ADJUSTMENTS.temperature,
                  tint: DEFAULT_ADJUSTMENTS.tint,
                  highlights: DEFAULT_ADJUSTMENTS.highlights,
                  shadows: DEFAULT_ADJUSTMENTS.shadows,
                  whites: DEFAULT_ADJUSTMENTS.whites,
                  blacks: DEFAULT_ADJUSTMENTS.blacks,
                })
              }
            >
              <div className="flex items-center justify-between gap-2 pb-1">
                <button
                  type="button"
                  onClick={onToggleCompare}
                  className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                    compareEnabled
                      ? 'bg-[#1D9BF0]/15 border-[#38BDF8]/60 text-[#BAE6FD]'
                      : 'bg-[#111620] border-[#1F2736] text-slate-300 hover:text-white'
                  }`}
                >
                  Before / After
                </button>
                <button
                  type="button"
                  onClick={() => patchAdjustments(DEFAULT_ADJUSTMENTS)}
                  className="text-[11px] text-slate-400 hover:text-white"
                >
                  Reset All Look
                </button>
              </div>

              {compareEnabled && (
                <SliderRow
                  label="Comparison Split"
                  value={Math.round(compareSplitX * 100)}
                  defaultValue={50}
                  min={5}
                  max={95}
                  unit="%"
                  onChange={(v) => onChangeCompareSplit(v / 100)}
                />
              )}

              <div className="grid grid-cols-2 gap-1.5">
                {allPresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      patchAdjustments({
                        ...DEFAULT_ADJUSTMENTS,
                        ...preset.adjustments,
                        presetId: preset.id,
                      })
                    }
                    className={`px-2 py-1 rounded border text-left text-[11px] transition-colors truncate ${
                      clip.adjustments.presetId === preset.id
                        ? 'bg-[#1D9BF0]/15 border-[#38BDF8]/60 text-white'
                        : 'bg-[#111620] border-[#1D2432] text-slate-300 hover:border-[#324058]'
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {geminiConfigured && (
                  <button
                    type="button"
                    disabled={aiGradingBusy}
                    onClick={async () => {
                      setAiGradingBusy(true);
                      try {
                        await onSuggestAiGrade(clip.id);
                      } finally {
                        setAiGradingBusy(false);
                      }
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-[#121926] hover:bg-[#192336] border border-[#243147] text-[11px] font-medium text-[#7DD3FC] disabled:opacity-50"
                  >
                    <Wand2 className="w-3 h-3" />
                    {aiGradingBusy ? 'Grading...' : 'Auto Grade'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSavingPreset(!savingPreset)}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-[#111620] hover:bg-[#192130] border border-[#1F2736] text-[11px] font-medium text-slate-200"
                >
                  <Save className="w-3 h-3" />
                  Save Preset
                </button>
              </div>

              {savingPreset && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (presetNameInput.trim()) {
                      onSaveColorPreset(presetNameInput.trim(), clip.adjustments);
                      setPresetNameInput('');
                      setSavingPreset(false);
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    value={presetNameInput}
                    onChange={(e) => setPresetNameInput(e.target.value)}
                    placeholder="Preset name..."
                    className="flex-1 px-2 py-1 rounded bg-[#07090D] border border-[#252E3F] text-xs text-white focus:outline-none focus:border-[#38BDF8]"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded bg-[#1D9BF0] text-[#040810] text-xs font-semibold"
                  >
                    Save
                  </button>
                </form>
              )}

              <SliderRow
                label="Saturation"
                value={clip.adjustments.saturation}
                defaultValue={DEFAULT_ADJUSTMENTS.saturation}
                min={-100}
                max={100}
                onChange={(v) => patchAdjustments({ saturation: v })}
              />
              <SliderRow
                label="Temperature"
                value={clip.adjustments.temperature}
                defaultValue={DEFAULT_ADJUSTMENTS.temperature}
                min={-100}
                max={100}
                onChange={(v) => patchAdjustments({ temperature: v })}
              />
              <SliderRow
                label="Tint"
                value={clip.adjustments.tint}
                defaultValue={DEFAULT_ADJUSTMENTS.tint}
                min={-100}
                max={100}
                onChange={(v) => patchAdjustments({ tint: v })}
              />
              <SliderRow
                label="Highlights"
                value={clip.adjustments.highlights}
                defaultValue={DEFAULT_ADJUSTMENTS.highlights}
                min={-100}
                max={100}
                onChange={(v) => patchAdjustments({ highlights: v })}
              />
              <SliderRow
                label="Shadows"
                value={clip.adjustments.shadows}
                defaultValue={DEFAULT_ADJUSTMENTS.shadows}
                min={-100}
                max={100}
                onChange={(v) => patchAdjustments({ shadows: v })}
              />
              <SliderRow
                label="Whites"
                value={clip.adjustments.whites}
                defaultValue={DEFAULT_ADJUSTMENTS.whites}
                min={-100}
                max={100}
                onChange={(v) => patchAdjustments({ whites: v })}
              />
              <SliderRow
                label="Blacks"
                value={clip.adjustments.blacks}
                defaultValue={DEFAULT_ADJUSTMENTS.blacks}
                min={-100}
                max={100}
                onChange={(v) => patchAdjustments({ blacks: v })}
              />
            </CollapsibleCategory>

            <CollapsibleCategory
              title="Blur and Sharpening"
              defaultOpen={false}
              onReset={() =>
                patchAdjustments({
                  sharpening: DEFAULT_ADJUSTMENTS.sharpening,
                  blur: DEFAULT_ADJUSTMENTS.blur,
                  clarity: DEFAULT_ADJUSTMENTS.clarity,
                })
              }
            >
              <SliderRow
                label="Sharpening"
                value={clip.adjustments.sharpening}
                defaultValue={DEFAULT_ADJUSTMENTS.sharpening}
                min={0}
                max={100}
                onChange={(v) => patchAdjustments({ sharpening: v })}
              />
              <SliderRow
                label="Blur"
                value={clip.adjustments.blur}
                defaultValue={DEFAULT_ADJUSTMENTS.blur}
                min={0}
                max={100}
                onChange={(v) => patchAdjustments({ blur: v })}
              />
              <SliderRow
                label="Clarity"
                value={clip.adjustments.clarity}
                defaultValue={DEFAULT_ADJUSTMENTS.clarity}
                min={0}
                max={100}
                onChange={(v) => patchAdjustments({ clarity: v })}
              />
            </CollapsibleCategory>

            <CollapsibleCategory
              title="Visual Effects"
              defaultOpen={false}
              onReset={() =>
                patchAdjustments({
                  vignette: DEFAULT_ADJUSTMENTS.vignette,
                  grain: DEFAULT_ADJUSTMENTS.grain,
                })
              }
            >
              <SliderRow
                label="Vignette"
                value={clip.adjustments.vignette}
                defaultValue={DEFAULT_ADJUSTMENTS.vignette}
                min={0}
                max={100}
                onChange={(v) => patchAdjustments({ vignette: v })}
              />
              <SliderRow
                label="Film Grain"
                value={clip.adjustments.grain}
                defaultValue={DEFAULT_ADJUSTMENTS.grain}
                min={0}
                max={100}
                onChange={(v) => patchAdjustments({ grain: v })}
              />
            </CollapsibleCategory>

            <CollapsibleCategory
              title="Background Removal"
              defaultOpen={false}
              badgeText={clip.bgRemoval.enabled ? 'Active' : undefined}
              onReset={() => patchBg(DEFAULT_BG_REMOVAL)}
            >
              <label className="flex items-center justify-between p-2.5 rounded bg-[#111620] border border-[#1F2736] cursor-pointer">
                <div>
                  <div className="text-xs font-medium text-white flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
                    Enable Matte
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    MediaPipe ML segmentation or chroma key
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={clip.bgRemoval.enabled}
                  onChange={(e) => void handleEnableBgRemoval(e.target.checked)}
                  className="accent-[#1D9BF0] w-4 h-4"
                />
              </label>

              {segLoadError && (
                <div className="p-2 rounded bg-[#0D1624] border border-slate-600/50 text-[11px] text-slate-200">
                  {segLoadError}
                </div>
              )}

              {clip.bgRemoval.enabled && (
                <>
                  <div className="text-[11px] text-slate-400">
                    Engine:{' '}
                    <span className="text-slate-200 font-medium">
                      {clip.bgRemoval.model === 'chromakey'
                        ? 'Real-time Chroma Matte'
                        : segStatus.status === 'ready'
                        ? 'MediaPipe WASM/GPU Ready'
                        : segStatus.status === 'loading'
                        ? 'Loading weights...'
                        : segStatus.status === 'error'
                        ? `Unavailable (${segStatus.error})`
                        : 'Initializing on first frame'}
                    </span>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs text-slate-300">Detection Model</span>
                    <select
                      value={clip.bgRemoval.model}
                      onChange={(e) =>
                        void handleEnableBgRemoval(
                          true,
                          e.target.value as BackgroundRemovalConfig['model']
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#07090D] border border-[#222B3B] text-xs text-white focus:outline-none focus:border-[#38BDF8]"
                    >
                      <option value="selfie">Portrait / Person Subject</option>
                      <option value="general">General Foreground Object</option>
                      <option value="chromakey">Chroma Key (Green / Blue Screen)</option>
                    </select>
                  </label>

                  {clip.bgRemoval.model === 'chromakey' ? (
                    <div className="space-y-3">
                      <label className="flex items-center justify-between text-xs text-slate-300">
                        <span>Key Color</span>
                        <input
                          type="color"
                          value={clip.bgRemoval.chromaColor}
                          onChange={(e) => patchBg({ chromaColor: e.target.value })}
                          className="w-9 h-6 rounded bg-transparent border border-[#2D3648]"
                        />
                      </label>
                      <SliderRow
                        label="Color Tolerance"
                        value={clip.bgRemoval.chromaTolerance}
                        defaultValue={DEFAULT_BG_REMOVAL.chromaTolerance}
                        min={0.05}
                        max={0.6}
                        step={0.02}
                        onChange={(v) => patchBg({ chromaTolerance: v })}
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <SliderRow
                        label="Subject Threshold"
                        value={clip.bgRemoval.threshold}
                        defaultValue={DEFAULT_BG_REMOVAL.threshold}
                        min={0.15}
                        max={0.85}
                        step={0.02}
                        onChange={(v) => patchBg({ threshold: v })}
                      />
                      <SliderRow
                        label="Temporal Smoothing"
                        value={clip.bgRemoval.temporalSmoothing}
                        defaultValue={DEFAULT_BG_REMOVAL.temporalSmoothing}
                        min={0}
                        max={0.9}
                        step={0.05}
                        onChange={(v) => patchBg({ temporalSmoothing: v })}
                      />
                    </div>
                  )}

                  <SliderRow
                    label="Edge Feathering"
                    value={clip.bgRemoval.edgeSoftness}
                    defaultValue={DEFAULT_BG_REMOVAL.edgeSoftness}
                    min={0}
                    max={10}
                    step={0.5}
                    onChange={(v) => patchBg({ edgeSoftness: v })}
                  />

                  <div className="pt-2 border-t border-[#161C27] space-y-2">
                    <span className="text-[11px] font-semibold text-slate-300 block">
                      Background Replacement
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'transparent', label: 'Transparent' },
                          { id: 'color', label: 'Solid Color' },
                          { id: 'image', label: 'Image Layer' },
                          { id: 'video', label: 'Video Layer' },
                        ] as const
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => patchBg({ replacementMode: mode.id })}
                          className={`py-1 px-2 rounded border text-[11px] font-medium ${
                            clip.bgRemoval.replacementMode === mode.id
                              ? 'bg-[#1D9BF0]/15 border-[#38BDF8]/60 text-white'
                              : 'bg-[#111620] border-[#1F2736] text-slate-300 hover:text-white'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>

                    {clip.bgRemoval.replacementMode === 'color' && (
                      <label className="flex items-center justify-between p-2 rounded bg-[#111620] border border-[#1F2736] text-xs text-slate-200">
                        <span>Backdrop Color</span>
                        <input
                          type="color"
                          value={clip.bgRemoval.replacementColor}
                          onChange={(e) => patchBg({ replacementColor: e.target.value })}
                          className="w-9 h-6 rounded bg-transparent border border-[#2D3648]"
                        />
                      </label>
                    )}

                    {(clip.bgRemoval.replacementMode === 'image' ||
                      clip.bgRemoval.replacementMode === 'video') && (
                      <select
                        value={clip.bgRemoval.replacementAssetId ?? ''}
                        onChange={(e) => patchBg({ replacementAssetId: e.target.value || undefined })}
                        className="w-full px-2.5 py-1.5 rounded bg-[#07090D] border border-[#222B3B] text-xs text-white"
                      >
                        <option value="">Choose replacement asset...</option>
                        {visualBgAssets
                          .filter((a) => a.type === clip.bgRemoval.replacementMode)
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                      </select>
                    )}
                  </div>
                </>
              )}
            </CollapsibleCategory>

            <CollapsibleCategory title="AI Enhancement" defaultOpen={false}>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Run FFmpeg or canvas-backed denoise, detail sharpening, stabilization, and 2× upscaling in Enhance Studio.
              </p>
              <button
                type="button"
                onClick={onOpenEnhance}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Open AI Enhance Studio
              </button>
            </CollapsibleCategory>
          </>
        )}

        {/* AUDIO PROPERTIES TAB */}
        {(effectiveTab === 'audio' || isAudioOnly) && (
          <div className="space-y-2.5">
            <CollapsibleCategory
              title="Audio Level & Fades"
              defaultOpen
              onReset={() =>
                onUpdateClip(clip.id, (c) => ({
                  ...c,
                  volume: 1,
                  fadeIn: 0,
                  fadeOut: 0,
                  muted: false,
                }))
              }
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-300">Track State</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateClip(clip.id, (c) => ({ ...c, muted: !c.muted }))
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium ${
                    clip.muted
                      ? 'bg-[#1D9BF0]/15 border-[#38BDF8]/60 text-[#BAE6FD]'
                      : 'bg-[#111620] border-[#1F2736] text-slate-200'
                  }`}
                >
                  {clip.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  {clip.muted ? 'Muted' : 'Active'}
                </button>
              </div>

              <SliderRow
                label="Clip Volume"
                value={Math.round(clip.volume * 100)}
                defaultValue={100}
                min={0}
                max={200}
                unit="%"
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, volume: v / 100 }))}
              />

              <SliderRow
                label="Fade In"
                value={clip.fadeIn}
                defaultValue={0}
                min={0}
                max={Math.min(10, clip.duration / 2)}
                step={0.1}
                unit="s"
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, fadeIn: v }))}
              />

              <SliderRow
                label="Fade Out"
                value={clip.fadeOut}
                defaultValue={0}
                min={0}
                max={Math.min(10, clip.duration / 2)}
                step={0.1}
                unit="s"
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, fadeOut: v }))}
              />
            </CollapsibleCategory>

            {isAudioOnly && (
              <>
                <CollapsibleCategory
                  title="Speed & Duration"
                  defaultOpen={false}
                  onReset={() => handleSpeedChange(1)}
                >
                  <SliderRow
                    label="Playback Speed"
                    value={clip.speed}
                    defaultValue={1}
                    min={0.5}
                    max={2}
                    step={0.05}
                    unit="×"
                    onChange={handleSpeedChange}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">Duration</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0.25}
                        max={maxEditableDuration}
                        step={0.1}
                        value={Number(clip.duration.toFixed(2))}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (Number.isFinite(val) && val >= 0.25) handleDurationChange(val);
                        }}
                        className="w-16 px-2 py-1 rounded bg-[#07090D] border border-[#222B3B] text-right text-xs font-mono text-white tabular-nums focus:outline-none focus:border-[#38BDF8]"
                      />
                      <span className="text-[11px] text-slate-400">s</span>
                    </div>
                  </div>
                </CollapsibleCategory>

                <CollapsibleCategory
                  title="Waveform Display"
                  defaultOpen={false}
                  onReset={() => patchWaveform({ amplitude: 1, normalize: false })}
                >
                  <SliderRow
                    label="Waveform Scale"
                    value={waveformAmplitude}
                    defaultValue={1}
                    min={0.5}
                    max={2.5}
                    step={0.1}
                    unit="×"
                    onChange={(v) => patchWaveform({ amplitude: v })}
                  />
                  <label className="flex items-center justify-between p-2 rounded bg-[#111620] border border-[#1F2736] cursor-pointer">
                    <span className="text-xs text-slate-200">Normalize Peak Display</span>
                    <input
                      type="checkbox"
                      checked={waveformNormalize}
                      onChange={(e) => patchWaveform({ normalize: e.target.checked })}
                      className="accent-[#1D9BF0] w-4 h-4"
                    />
                  </label>
                </CollapsibleCategory>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
