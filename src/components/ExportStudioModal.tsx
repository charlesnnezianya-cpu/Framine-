import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Film,
  FolderKanban,
  Image as ImageIcon,
  Sparkles,
  X,
} from 'lucide-react';
import { ServerCapabilities, StudioProject } from '../types/studio';
import { LoadedMediaMap } from '../engine/compositor';
import {
  computeTimelineDuration,
  estimateFileSizeBytes,
  exportCurrentFrameImage,
  exportFrameSequenceImages,
  exportPDFDocument,
  exportTimelineVideo,
  triggerBlobDownload,
} from '../engine/exporter';
import {
  EXPORT_FPS_OPTIONS,
  EXPORT_RESOLUTIONS,
  QUALITY_PRESETS,
} from '../utils/presets';
import { formatBytes, formatTimecode } from '../utils/mediaProbe';

interface ExportStudioModalProps {
  open: boolean;
  project: StudioProject;
  currentTime: number;
  mediaMap: LoadedMediaMap;
  capabilities: ServerCapabilities;
  onClose: () => void;
  onExportProjectFile: () => void;
}

type ExportCategory = 'video' | 'image' | 'gif' | 'pdf' | 'project';

export const ExportStudioModal: React.FC<ExportStudioModalProps> = ({
  open,
  project,
  currentTime,
  mediaMap,
  capabilities,
  onClose,
  onExportProjectFile,
}) => {
  const [category, setCategory] = useState<ExportCategory>('video');

  // Video options
  const [videoFormat, setVideoFormat] = useState<'mp4' | 'mov' | 'webm'>('mp4');
  const [codec, setCodec] = useState<'h264' | 'h265' | 'vp9'>('h264');
  const [resolutionId, setResolutionId] = useState('canvas');
  const [customWidth, setCustomWidth] = useState(project.canvas.width);
  const [customHeight, setCustomHeight] = useState(project.canvas.height);
  const [fpsValue, setFpsValue] = useState(String(project.canvas.fps || 30));
  const [qualityId, setQualityId] = useState('high');
  const [customBitrateKbps, setCustomBitrateKbps] = useState(12000);
  const [includeAudio, setIncludeAudio] = useState(true);

  useEffect(() => {
    if (open) {
      setCustomWidth(project.canvas.width);
      setCustomHeight(project.canvas.height);
      setFpsValue(String(project.canvas.fps || 30));
    }
  }, [open, project.canvas.width, project.canvas.height, project.canvas.fps]);

  // Image options
  const [imageFormat, setImageFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [imageMode, setImageMode] = useState<'current' | 'custom_time' | 'sequence'>('current');
  const [imageTimeSec, setImageTimeSec] = useState(currentTime);
  const [sequenceCount, setSequenceCount] = useState(5);
  const [transparentAlpha, setTransparentAlpha] = useState(false);

  // PDF options
  const [pdfMode, setPdfMode] = useState<'storyboard' | 'contact_sheet' | 'overview'>('storyboard');
  const [pdfOrientation, setPdfOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [pdfQuality, setPdfQuality] = useState<'standard' | 'high'>('high');

  // Execution state
  const [exportState, setExportState] = useState<'idle' | 'running' | 'completed' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedFileInfo, setCompletedFileInfo] = useState<{ filename: string; size: number } | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const timelineDuration = useMemo(() => computeTimelineDuration(project), [project]);
  const canvasRatio = project.canvas.width / Math.max(1, project.canvas.height);

  const computedDimensions = useMemo(() => {
    if (resolutionId === 'canvas') {
      const w = Math.max(16, Math.round(project.canvas.width / 2) * 2);
      const h = Math.max(16, Math.round(project.canvas.height / 2) * 2);
      return { w, h };
    }
    if (resolutionId === 'custom') {
      const w = Math.max(16, Math.round(customWidth / 2) * 2);
      const h = Math.max(16, Math.round(customHeight / 2) * 2);
      return { w, h };
    }
    const preset = EXPORT_RESOLUTIONS.find((r) => r.id === resolutionId) ?? EXPORT_RESOLUTIONS[4];
    const h = preset.height;
    const w = Math.max(16, Math.round((h * canvasRatio) / 2) * 2);
    return { w, h };
  }, [resolutionId, customWidth, customHeight, canvasRatio, project.canvas.width, project.canvas.height]);

  const effectiveBitrateKbps = useMemo(() => {
    if (qualityId === 'custom') return customBitrateKbps;
    return QUALITY_PRESETS.find((q) => q.id === qualityId)?.bitrateKbps ?? 8000;
  }, [qualityId, customBitrateKbps]);

  const estimatedBytes = useMemo(
    () =>
      estimateFileSizeBytes(
        timelineDuration,
        effectiveBitrateKbps,
        category === 'gif' ? 'gif' : videoFormat
      ),
    [timelineDuration, effectiveBitrateKbps, category, videoFormat]
  );

  if (!open) return null;

  const saveBlobWithPickerOrDownload = async (blob: Blob, filename: string) => {
    const win = window as unknown as {
      showSaveFilePicker?: (opts: unknown) => Promise<{
        createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }>;
      }>;
    };
    if (typeof win.showSaveFilePicker === 'function') {
      try {
        const ext = filename.split('.').pop() || 'bin';
        const handle = await win.showSaveFilePicker({
          suggestedName: filename,
          types: [
            {
              description: `${ext.toUpperCase()} File`,
              accept: { [blob.type || 'application/octet-stream']: [`.${ext}`] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          throw new Error('Save dialog cancelled.');
        }
        // Fallback to standard download if picker blocked inside iframe
      }
    }
    triggerBlobDownload(blob, filename);
  };

  const handleRunExport = async () => {
    setErrorMsg(null);
    setCompletedFileInfo(null);
    setExportState('running');
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (category === 'video' || category === 'gif') {
        if (timelineDuration <= 0) {
          throw new Error('Add at least one clip to the timeline before exporting video.');
        }
        const fmt = category === 'gif' ? 'gif' : videoFormat;
        const selectedCodec =
          fmt === 'gif' ? 'gif' : fmt === 'webm' ? 'vp9' : codec === 'vp9' ? 'h264' : codec;

        const { blob, filename } = await exportTimelineVideo(
          project,
          mediaMap,
          {
            format: fmt,
            codec: selectedCodec,
            width: computedDimensions.w,
            height: computedDimensions.h,
            fps: parseFloat(fpsValue) || 30,
            bitrateKbps: effectiveBitrateKbps,
            hasAudio: fmt !== 'gif' && includeAudio,
          },
          (u) => {
            setStage(u.stage);
            setProgress(u.progress);
          },
          controller.signal
        );

        await saveBlobWithPickerOrDownload(blob, filename);
        setCompletedFileInfo({ filename, size: blob.size });
        setExportState('completed');
        return;
      }

      if (category === 'image') {
        setStage('Rendering frame(s)...');
        setProgress(40);
        if (imageMode === 'sequence') {
          const dur = Math.max(0.5, timelineDuration);
          const times = Array.from({ length: sequenceCount }, (_, idx) =>
            (idx / Math.max(1, sequenceCount - 1)) * Math.max(0, dur - 0.05)
          );
          const files = await exportFrameSequenceImages(
            project,
            mediaMap,
            times,
            imageFormat,
            computedDimensions.w,
            computedDimensions.h
          );
          for (let i = 0; i < files.length; i++) {
            triggerBlobDownload(files[i].blob, files[i].filename);
            setProgress(40 + Math.round(((i + 1) / files.length) * 60));
          }
          setCompletedFileInfo({
            filename: `${files.length} ${imageFormat.toUpperCase()} sequence frames`,
            size: files.reduce((acc, f) => acc + f.blob.size, 0),
          });
        } else {
          const targetT = imageMode === 'current' ? currentTime : imageTimeSec;
          const { blob, filename } = await exportCurrentFrameImage(
            project,
            targetT,
            mediaMap,
            imageFormat,
            computedDimensions.w,
            computedDimensions.h,
            transparentAlpha
          );
          setProgress(90);
          await saveBlobWithPickerOrDownload(blob, filename);
          setCompletedFileInfo({ filename, size: blob.size });
        }
        setProgress(100);
        setExportState('completed');
        return;
      }

      if (category === 'pdf') {
        setStage(`Generating ${pdfMode.replace('_', ' ')} PDF...`);
        setProgress(45);
        const { blob, filename } = await exportPDFDocument(
          project,
          mediaMap,
          pdfMode,
          pdfQuality,
          pdfOrientation
        );
        setProgress(95);
        await saveBlobWithPickerOrDownload(blob, filename);
        setCompletedFileInfo({ filename, size: blob.size });
        setProgress(100);
        setExportState('completed');
        return;
      }

      if (category === 'project') {
        onExportProjectFile();
        setCompletedFileInfo({
          filename: `${project.name}.framine.json`,
          size: JSON.stringify(project).length,
        });
        setProgress(100);
        setExportState('completed');
      }
    } catch (err) {
      setExportState('error');
      setErrorMsg(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#12161F] border border-[#242B38] rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E2430]">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-white font-[var(--font-display)]">
              Export Studio
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              Project: {project.name} · Canvas {project.canvas.width}×{project.canvas.height} · Duration {formatTimecode(timelineDuration)}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Export Studio"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#1C222F]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Selector */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-[#0B0E14] rounded-xl border border-[#1E2430]">
            {[
              { id: 'video' as const, label: 'Video', icon: Film },
              { id: 'image' as const, label: 'Image / Frames', icon: ImageIcon },
              { id: 'gif' as const, label: 'Animated GIF', icon: Sparkles },
              { id: 'pdf' as const, label: 'PDF Document', icon: FileText },
              { id: 'project' as const, label: 'Project File', icon: FolderKanban },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={exportState === 'running'}
                  onClick={() => {
                    setCategory(item.id);
                    setExportState('idle');
                    setErrorMsg(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    category === item.id ? 'bg-[#1F2736] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {(category === 'video' || category === 'gif' || category === 'image') && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Left column: Format & Dimensions */}
              <div className="space-y-4">
                {category === 'video' && (
                  <div className="p-4 rounded-xl bg-[#161B24] border border-[#242B38] space-y-3">
                    <div className="text-xs font-semibold text-slate-200">Container &amp; Codec</div>
                    <div className="grid grid-cols-3 gap-2">
                      {(['mp4', 'mov', 'webm'] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => {
                            setVideoFormat(fmt);
                            if (fmt === 'webm') setCodec('vp9');
                            else if (codec === 'vp9') setCodec('h264');
                          }}
                          className={`py-2 rounded-lg border text-xs font-semibold uppercase ${
                            videoFormat === fmt
                              ? 'bg-sky-500/15 border-sky-400 text-sky-200'
                              : 'bg-[#0E1118] border-[#252D3B] text-slate-300'
                          }`}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <span className="text-xs text-slate-400 block">Video Codec</span>
                      {videoFormat === 'webm' ? (
                        <div className="p-2.5 rounded-lg bg-[#0E1118] border border-[#252D3B] text-xs text-slate-200">
                          VP9 + Opus — Open web standard with high compression efficiency
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setCodec('h264')}
                            className={`p-2.5 rounded-lg border text-left ${
                              codec === 'h264'
                                ? 'bg-sky-500/15 border-sky-400 text-white'
                                : 'bg-[#0E1118] border-[#252D3B] text-slate-300'
                            }`}
                          >
                            <div className="text-xs font-semibold">H.264 (AVC)</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              Universal playback across iOS, Android, macOS, Windows
                            </div>
                          </button>
                          <button
                            type="button"
                            disabled={!capabilities.encoders.h265}
                            onClick={() => setCodec('h265')}
                            className={`p-2.5 rounded-lg border text-left disabled:opacity-40 ${
                              codec === 'h265'
                                ? 'bg-sky-500/15 border-sky-400 text-white'
                                : 'bg-[#0E1118] border-[#252D3B] text-slate-300'
                            }`}
                          >
                            <div className="text-xs font-semibold">H.265 (HEVC)</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              Higher 4K/8K efficiency; requires modern hardware decoding
                            </div>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {category === 'image' && (
                  <div className="p-4 rounded-xl bg-[#161B24] border border-[#242B38] space-y-3">
                    <div className="text-xs font-semibold text-slate-200">Image Format &amp; Scope</div>
                    <div className="grid grid-cols-3 gap-2">
                      {(['png', 'jpeg', 'webp'] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setImageFormat(fmt)}
                          className={`py-2 rounded-lg border text-xs font-semibold uppercase ${
                            imageFormat === fmt
                              ? 'bg-sky-500/15 border-sky-400 text-sky-200'
                              : 'bg-[#0E1118] border-[#252D3B] text-slate-300'
                          }`}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs text-slate-400 block">Frame Selection</span>
                      <select
                        value={imageMode}
                        onChange={(e) => setImageMode(e.target.value as typeof imageMode)}
                        className="w-full px-3 py-2 rounded-lg bg-[#0E1118] border border-[#252D3B] text-xs text-white"
                      >
                        <option value="current">Current Playhead Frame ({formatTimecode(currentTime)})</option>
                        <option value="custom_time">Selected Timestamp Frame</option>
                        <option value="sequence">Frame Sequence (Multiple Frames)</option>
                      </select>
                    </div>

                    {imageMode === 'custom_time' && (
                      <label className="block space-y-1">
                        <span className="text-xs text-slate-400">Timestamp (seconds)</span>
                        <input
                          type="number"
                          min={0}
                          max={Math.max(0, timelineDuration)}
                          step={0.1}
                          value={imageTimeSec}
                          onChange={(e) => setImageTimeSec(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-lg bg-[#0E1118] border border-[#252D3B] text-xs font-mono text-white"
                        />
                      </label>
                    )}

                    {imageMode === 'sequence' && (
                      <label className="block space-y-1">
                        <span className="text-xs text-slate-400">Frames to Export</span>
                        <input
                          type="number"
                          min={2}
                          max={24}
                          value={sequenceCount}
                          onChange={(e) => setSequenceCount(Math.max(2, Math.min(24, Number(e.target.value))))}
                          className="w-full px-3 py-2 rounded-lg bg-[#0E1118] border border-[#252D3B] text-xs font-mono text-white"
                        />
                      </label>
                    )}

                    {imageFormat !== 'jpeg' && (
                      <label className="flex items-center justify-between text-xs text-slate-300 pt-1">
                        <span>Preserve Transparent Canvas</span>
                        <input
                          type="checkbox"
                          checked={transparentAlpha}
                          onChange={(e) => setTransparentAlpha(e.target.checked)}
                          className="accent-sky-400 w-4 h-4"
                        />
                      </label>
                    )}
                  </div>
                )}

                {/* Resolution Selector */}
                <div className="p-4 rounded-xl bg-[#161B24] border border-[#242B38] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">Output Resolution</span>
                    <span className="text-xs font-mono text-sky-300 tabular-nums">
                      {computedDimensions.w} × {computedDimensions.h} px
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setResolutionId('canvas')}
                      className={`py-2 px-2 rounded-lg border text-center transition-colors ${
                        resolutionId === 'canvas'
                          ? 'bg-sky-500/15 border-sky-400 text-white'
                          : 'bg-[#0E1118] border-[#252D3B] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-semibold">Canvas</div>
                      <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                        {project.canvas.width}×{project.canvas.height}
                      </div>
                    </button>
                    {EXPORT_RESOLUTIONS.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => setResolutionId(res.id)}
                        className={`py-2 px-2 rounded-lg border text-center transition-colors ${
                          resolutionId === res.id
                            ? 'bg-sky-500/15 border-sky-400 text-white'
                            : 'bg-[#0E1118] border-[#252D3B] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="text-xs font-semibold">{res.shortName}</div>
                        <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                          {res.id === 'custom'
                            ? 'Manual'
                            : `${Math.round((res.height * canvasRatio) / 2) * 2}×${res.height}`}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="text-[11px] text-slate-400">
                    {resolutionId === 'canvas'
                      ? `Native project canvas (${project.canvas.width} × ${project.canvas.height})`
                      : EXPORT_RESOLUTIONS.find((r) => r.id === resolutionId)?.note}
                  </div>

                  {resolutionId === 'custom' && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <label className="block">
                        <span className="text-[11px] text-slate-400">Width (px)</span>
                        <input
                          type="number"
                          min={16}
                          max={7680}
                          value={customWidth}
                          onChange={(e) => setCustomWidth(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded bg-[#0B0E14] border border-[#262F40] text-xs font-mono text-white"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-slate-400">Height (px)</span>
                        <input
                          type="number"
                          min={16}
                          max={4320}
                          value={customHeight}
                          onChange={(e) => setCustomHeight(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded bg-[#0B0E14] border border-[#262F40] text-xs font-mono text-white"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>

              {/* Right column: Frame Rate, Bitrate & Summary */}
              <div className="space-y-4">
                {(category === 'video' || category === 'gif') && (
                  <div className="p-4 rounded-xl bg-[#161B24] border border-[#242B38] space-y-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-200">Frame Rate (FPS)</span>
                      <select
                        value={fpsValue}
                        onChange={(e) => setFpsValue(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#0E1118] border border-[#252D3B] text-xs text-white"
                      >
                        {EXPORT_FPS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    {category === 'video' && (
                      <>
                        <div className="space-y-1.5 pt-1">
                          <span className="text-xs font-semibold text-slate-200 block">
                            Quality &amp; Bitrate
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                            {QUALITY_PRESETS.map((q) => (
                              <button
                                key={q.id}
                                type="button"
                                onClick={() => setQualityId(q.id)}
                                className={`p-2 rounded-lg border text-left ${
                                  qualityId === q.id
                                    ? 'bg-sky-500/15 border-sky-400 text-white'
                                    : 'bg-[#0E1118] border-[#252D3B] text-slate-300'
                                }`}
                              >
                                <div className="text-xs font-medium">{q.label}</div>
                                <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                                  {q.id === 'custom' ? 'Manual' : `${(q.bitrateKbps / 1000).toFixed(1)} Mbps`}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>

                        {qualityId === 'custom' && (
                          <label className="block space-y-1">
                            <span className="text-xs text-slate-400">Custom Bitrate (Kbps)</span>
                            <input
                              type="number"
                              min={400}
                              max={80000}
                              step={500}
                              value={customBitrateKbps}
                              onChange={(e) => setCustomBitrateKbps(Number(e.target.value))}
                              className="w-full px-3 py-2 rounded-lg bg-[#0E1118] border border-[#252D3B] text-xs font-mono text-white"
                            />
                          </label>
                        )}

                        <label className="flex items-center justify-between pt-2 text-xs text-slate-300">
                          <span>Include Mixed Audio Track</span>
                          <input
                            type="checkbox"
                            checked={includeAudio}
                            onChange={(e) => setIncludeAudio(e.target.checked)}
                            className="accent-sky-400 w-4 h-4"
                          />
                        </label>
                      </>
                    )}
                  </div>
                )}

                {/* Export Preview Summary */}
                <div className="p-4 rounded-xl bg-[#0E1219] border border-[#242B38] space-y-2 text-xs">
                  <div className="font-semibold text-white mb-2">Export Specification Summary</div>
                  <div className="flex justify-between text-slate-400">
                    <span>Output Format</span>
                    <span className="text-slate-200 font-mono uppercase">
                      {category === 'video' ? `${videoFormat} (${codec})` : category === 'image' ? imageFormat : 'GIF'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Pixel Dimensions</span>
                    <span className="text-slate-200 font-mono tabular-nums">
                      {computedDimensions.w} × {computedDimensions.h}
                    </span>
                  </div>
                  {(category === 'video' || category === 'gif') && (
                    <>
                      <div className="flex justify-between text-slate-400">
                        <span>Frame Rate</span>
                        <span className="text-slate-200 font-mono tabular-nums">{fpsValue} FPS</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Estimated Size</span>
                        <span className="text-sky-300 font-mono tabular-nums">
                          ~{formatBytes(estimatedBytes)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* PDF Export Options */}
          {category === 'pdf' && (
            <div className="p-4 rounded-xl bg-[#161B24] border border-[#242B38] space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Document Export (PDF)</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Produces structured print/review documents with rendered scene frames — distinct from rendered video exports.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  { id: 'storyboard' as const, title: 'Storyboard PDF', desc: 'Scene-by-scene visual frames with timecodes and clip speed' },
                  { id: 'contact_sheet' as const, title: 'Frame Contact Sheet', desc: 'Uniformly sampled timeline grid for color & continuity review' },
                  { id: 'overview' as const, title: 'Project Documentation', desc: 'Canvas specs, asset inventory, and hero frame reference' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPdfMode(opt.id)}
                    className={`p-3 rounded-xl border text-left ${
                      pdfMode === opt.id
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-[#0E1118] border-[#252D3B] text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.title}</div>
                    <div className="text-[11px] text-slate-400 mt-1">{opt.desc}</div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Page Orientation</span>
                  <select
                    value={pdfOrientation}
                    onChange={(e) => setPdfOrientation(e.target.value as 'landscape' | 'portrait')}
                    className="w-full px-3 py-2 rounded-lg bg-[#0E1118] border border-[#252D3B] text-xs text-white"
                  >
                    <option value="landscape">Landscape (A4)</option>
                    <option value="portrait">Portrait (A4)</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">Frame Image Quality</span>
                  <select
                    value={pdfQuality}
                    onChange={(e) => setPdfQuality(e.target.value as 'standard' | 'high')}
                    className="w-full px-3 py-2 rounded-lg bg-[#0E1118] border border-[#252D3B] text-xs text-white"
                  >
                    <option value="high">High Quality (Print)</option>
                    <option value="standard">Standard (Compact Share)</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* Editable Project File */}
          {category === 'project' && (
            <div className="p-5 rounded-xl bg-[#0D1119] border border-[#1E2634] space-y-2">
              <h3 className="text-sm font-semibold text-white">Editable Project Package (.framine.json)</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Saves your timeline structure, aspect ratio, transforms, color grades, background segmentation settings, and asset manifests into an editable project file. This is an editable project blueprint rather than a rendered video file.
              </p>
            </div>
          )}

          {/* Progress / Error / Completion Status */}
          {exportState === 'running' && (
            <div className="p-4 rounded-xl bg-[#0D1119] border border-sky-500/40 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-200">{stage || 'Processing export...'}</span>
                <span className="font-mono text-sky-300 tabular-nums">{progress}%</span>
              </div>
              <div className="h-2 bg-[#050608] rounded-full overflow-hidden">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-sky-400 transition-all duration-300"
                />
              </div>
            </div>
          )}

          {exportState === 'error' && errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#0D1624] border border-slate-500/50 text-xs text-slate-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {exportState === 'completed' && completedFileInfo && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#0A1929] border border-sky-400/50 text-xs text-sky-100">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-sky-400" />
              <span>
                Exported <strong>{completedFileInfo.filename}</strong> ({formatBytes(completedFileInfo.size)}) successfully.
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-[#1A2230] bg-[#07090D]">
          {exportState === 'running' ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="px-5 py-2.5 rounded-xl bg-[#1E293B] hover:bg-[#334155] border border-slate-500/50 text-white text-xs font-semibold"
            >
              Cancel Export
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-[#1B222F]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void handleRunExport()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#091018] text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                {category === 'project' ? 'Download Project File' : 'Start Export'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
