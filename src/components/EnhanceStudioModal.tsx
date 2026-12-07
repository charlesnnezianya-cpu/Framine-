import React, { useEffect, useRef, useState } from 'react';
import { Check, Info, RotateCcw, Sparkles, X } from 'lucide-react';
import { MediaAsset, TimelineClip } from '../types/studio';
import { loadMediaBlobFromDB } from '../utils/storage';

interface EnhanceStudioModalProps {
  open: boolean;
  clip: TimelineClip | null;
  asset: MediaAsset | null;
  originalUrl: string | undefined;
  ffmpegAvailable: boolean;
  onClose: () => void;
  onApplyEnhanced: (
    clipId: string,
    enhancedBlob: Blob,
    label: string,
    replaceClip: boolean
  ) => Promise<void>;
}

type EnhanceMode = 'restore' | 'denoise' | 'deblock' | 'sharpen' | 'interpolate' | 'upscale_lanczos';

const ENHANCE_OPERATIONS: Array<{
  id: EnhanceMode;
  title: string;
  engine: string;
  desc: string;
  videoOnly?: boolean;
}> = [
  {
    id: 'restore',
    title: 'Video Restoration Pipeline',
    engine: 'FFmpeg deblock + hqdn3d + unsharp',
    desc: 'Combined compression artifact reduction, 3D temporal denoising, and edge detail restoration.',
  },
  {
    id: 'denoise',
    title: 'Temporal 3D Denoise',
    engine: 'FFmpeg hqdn3d',
    desc: 'Reduces low-light sensor noise and ISO grain while preserving edges.',
  },
  {
    id: 'deblock',
    title: 'Compression Deblocking',
    engine: 'FFmpeg deblock',
    desc: 'Smooths macroblock compression artifacts from heavily compressed footage.',
  },
  {
    id: 'sharpen',
    title: 'Intelligent Detail Sharpening',
    engine: 'FFmpeg luma unsharp mask',
    desc: 'Enhances crisp texture & edge micro-contrast without chroma noise amplification.',
  },
  {
    id: 'interpolate',
    title: 'Motion-Compensated Frame Interpolation',
    engine: 'FFmpeg minterpolate (Bidirectional)',
    desc: 'Generates intermediate motion-compensated frames for smoother 60 FPS playback.',
    videoOnly: true,
  },
  {
    id: 'upscale_lanczos',
    title: '2× Precision Resampling (Lanczos + Sharpen)',
    engine: 'FFmpeg Lanczos3 + Detail Pass (Not Neural SR)',
    desc: 'High-precision 2× spatial resampling with edge restoration. Distinguishable from neural ESRGAN super-resolution.',
  },
];

export const EnhanceStudioModal: React.FC<EnhanceStudioModalProps> = ({
  open,
  clip,
  asset,
  originalUrl,
  ffmpegAvailable,
  onClose,
  onApplyEnhanced,
}) => {
  const [mode, setMode] = useState<EnhanceMode>('restore');
  const [strength, setStrength] = useState(0.65);
  const [targetFps, setTargetFps] = useState(60);
  const [status, setStatus] = useState<'idle' | 'processing' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [enhancedBlob, setEnhancedBlob] = useState<Blob | null>(null);
  const [enhancedUrl, setEnhancedUrl] = useState<string | null>(null);
  const [compareRatio, setCompareRatio] = useState(0.5);
  const [savingChoice, setSavingChoice] = useState(false);

  const activeJobIdRef = useRef<string | null>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    return () => {
      if (enhancedUrl) URL.revokeObjectURL(enhancedUrl);
    };
  }, [enhancedUrl]);

  if (!open || !clip || !asset) return null;

  const isImage = asset.type === 'image';

  const startProcessing = async () => {
    setErrorMsg(null);
    setStatus('processing');
    setProgress(5);
    setStage('Loading original source media...');
    cancelledRef.current = false;

    try {
      const sourceBlob = await loadMediaBlobFromDB(asset.id);
      if (!sourceBlob) {
        throw new Error('Original source file is missing from local storage.');
      }

      const form = new FormData();
      form.append('media', sourceBlob, asset.name);
      form.append('mode', mode);
      form.append('strength', String(strength));
      form.append('scale', mode === 'upscale_lanczos' ? '2' : '1');
      form.append('targetFps', String(targetFps));

      setStage('Uploading to local FFmpeg enhancement worker...');
      const res = await fetch('/api/media/enhance', {
        method: 'POST',
        body: form,
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({ error: 'Failed to start enhancement job.' }));
        throw new Error(d.error || 'Failed to start enhancement.');
      }

      const { jobId } = (await res.json()) as { jobId: string };
      activeJobIdRef.current = jobId;

      while (true) {
        if (cancelledRef.current) {
          await fetch(`/api/media/job/${jobId}/cancel`, { method: 'POST' }).catch(() => {});
          setStatus('idle');
          return;
        }

        const jobRes = await fetch(`/api/media/job/${jobId}`);
        const job = await jobRes.json();

        if (job.status === 'failed') {
          throw new Error(job.error || 'Enhancement processing failed.');
        }
        if (job.status === 'cancelled') {
          setStatus('idle');
          return;
        }
        if (job.status === 'completed') {
          setProgress(98);
          setStage('Fetching enhanced preview...');
          const dl = await fetch(`/api/media/job/${jobId}/download`);
          if (!dl.ok) throw new Error('Failed to load enhanced result.');
          const resultBlob = await dl.blob();
          if (enhancedUrl) URL.revokeObjectURL(enhancedUrl);
          setEnhancedBlob(resultBlob);
          setEnhancedUrl(URL.createObjectURL(resultBlob));
          setProgress(100);
          setStatus('done');
          return;
        }

        setProgress(Math.max(8, job.progress || 10));
        setStage(job.stage || 'Processing frames...');
        await new Promise((r) => setTimeout(r, 450));
      }
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Enhancement failed.');
    }
  };

  const handleCancel = async () => {
    cancelledRef.current = true;
    if (activeJobIdRef.current) {
      await fetch(`/api/media/job/${activeJobIdRef.current}/cancel`, { method: 'POST' }).catch(() => {});
    }
    setStatus('idle');
    setProgress(0);
  };

  const selectedOp = ENHANCE_OPERATIONS.find((o) => o.id === mode)!;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#12161F] border border-[#242B38] rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1E2430]">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-white font-[var(--font-display)]">
              Video &amp; Image Enhancement Studio
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Clip: <span className="text-slate-200">{clip.name}</span> · Original file is preserved non-destructively
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Enhancement Studio"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-[#1C222F]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!ffmpegAvailable && (
            <div className="p-3 rounded-xl bg-[#0B1626] border border-sky-500/40 text-xs text-sky-200">
              Server FFmpeg worker was not detected. Server-side restoration and motion interpolation require FFmpeg.
            </div>
          )}

          {/* Honest architecture note distinguishing DSP/FFmpeg from neural SR */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#161C27] border border-[#252E3E] text-xs text-slate-300">
            <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              This studio runs genuine server-side FFmpeg restoration filters (temporal 3D denoising, macroblock deblocking, edge-aware sharpening, bidirectional motion interpolation, and Lanczos3 resampling). Dedicated neural super-resolution weights (e.g. Real-ESRGAN / Topaz TensorRT models) are external dependencies not bundled locally.
            </div>
          </div>

          {status !== 'done' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Operation Picker */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-200">Enhancement Operation</div>
                <div className="space-y-2">
                  {ENHANCE_OPERATIONS.filter((op) => !(isImage && op.videoOnly)).map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      disabled={status === 'processing'}
                      onClick={() => setMode(op.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        mode === op.id
                          ? 'bg-sky-500/12 border-sky-400 text-white'
                          : 'bg-[#161B24] border-[#252D3B] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{op.title}</span>
                        <span className="text-[10px] font-mono text-sky-300">{op.engine}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">{op.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Parameters & Progress */}
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#161B24] border border-[#242B38] space-y-4">
                  <div className="text-xs font-semibold text-slate-200">Quality Settings</div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300">Restoration Strength</span>
                      <span className="font-mono text-slate-300 tabular-nums">
                        {Math.round(strength * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={strength}
                      disabled={status === 'processing'}
                      onChange={(e) => setStrength(Number(e.target.value))}
                      className="w-full studio-slider"
                    />
                  </div>

                  {mode === 'interpolate' && (
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-300">Interpolated Target Frame Rate</span>
                      <select
                        value={targetFps}
                        disabled={status === 'processing'}
                        onChange={(e) => setTargetFps(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg bg-[#0D1017] border border-[#262F40] text-xs text-white"
                      >
                        <option value={30}>30 FPS</option>
                        <option value={50}>50 FPS</option>
                        <option value={60}>60 FPS (Smooth Motion)</option>
                      </select>
                    </label>
                  )}

                  <div className="text-[11px] text-slate-400 space-y-1 pt-2 border-t border-[#1E2430]">
                    <div>Source resolution: {asset.width} × {asset.height} px</div>
                    <div>
                      Output resolution:{' '}
                      {mode === 'upscale_lanczos'
                        ? `${asset.width * 2} × ${asset.height * 2} px (2× Lanczos3)`
                        : `${asset.width} × ${asset.height} px`}
                    </div>
                  </div>
                </div>

                {status === 'error' && errorMsg && (
                  <div className="p-3 rounded-xl bg-[#0D1624] border border-slate-500/50 text-xs text-slate-200">
                    {errorMsg}
                  </div>
                )}

                {status === 'processing' && (
                  <div className="p-4 rounded-xl bg-[#0D1119] border border-sky-500/40 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200">{stage}</span>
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

                <div className="flex items-center gap-3">
                  {status === 'processing' ? (
                    <button
                      type="button"
                      onClick={() => void handleCancel()}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#1E293B] hover:bg-[#334155] border border-slate-500/50 text-white text-xs font-semibold min-h-[44px]"
                    >
                      Cancel Processing
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!ffmpegAvailable}
                      onClick={() => void startProcessing()}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-[#091018] text-xs font-semibold min-h-[44px]"
                    >
                      <Sparkles className="w-4 h-4" />
                      Process Clip ({selectedOp.title})
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Step 6-8: Compare Original vs Enhanced */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  Original vs. Enhanced Comparison
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400 tabular-nums">
                    Split: {Math.round(compareRatio * 100)}%
                  </span>
                  <input
                    type="range"
                    min={0.05}
                    max={0.95}
                    step={0.01}
                    value={compareRatio}
                    onChange={(e) => setCompareRatio(Number(e.target.value))}
                    className="w-32 studio-slider"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setStatus('idle');
                      setEnhancedBlob(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Re-run
                  </button>
                </div>
              </div>

              <div className="relative w-full h-[320px] sm:h-[380px] rounded-xl bg-[#07090D] border border-[#242B38] overflow-hidden">
                {isImage ? (
                  <>
                    {originalUrl && (
                      <img
                        src={originalUrl}
                        alt="Original"
                        className="absolute inset-0 w-full h-full object-contain"
                      />
                    )}
                    {enhancedUrl && (
                      <img
                        src={enhancedUrl}
                        alt="Enhanced"
                        style={{ clipPath: `inset(0 0 0 ${Math.round(compareRatio * 100)}%)` }}
                        className="absolute inset-0 w-full h-full object-contain"
                      />
                    )}
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2 h-full p-2">
                    <div className="relative flex flex-col bg-black rounded-lg overflow-hidden">
                      <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded bg-black/70 text-[11px] text-slate-200">
                        Original
                      </span>
                      {originalUrl && (
                        <video src={originalUrl} controls playsInline className="w-full h-full object-contain" />
                      )}
                    </div>
                    <div className="relative flex flex-col bg-black rounded-lg overflow-hidden">
                      <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded bg-sky-500/80 text-[11px] font-semibold text-[#081018]">
                        Enhanced ({selectedOp.title})
                      </span>
                      {enhancedUrl && (
                        <video src={enhancedUrl} controls playsInline className="w-full h-full object-contain" />
                      )}
                    </div>
                  </div>
                )}

                {isImage && (
                  <div
                    style={{ left: `${compareRatio * 100}%` }}
                    className="absolute top-0 bottom-0 w-0.5 bg-sky-400 pointer-events-none"
                  >
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/75 text-[10px] text-slate-200 whitespace-nowrap">
                      Original
                    </span>
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-sky-500 text-[10px] font-semibold text-[#081018] whitespace-nowrap">
                      Enhanced
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-[#1C222F]"
                >
                  Keep Original Only
                </button>

                {enhancedBlob && (
                  <>
                    <button
                      type="button"
                      disabled={savingChoice}
                      onClick={async () => {
                        setSavingChoice(true);
                        try {
                          await onApplyEnhanced(clip.id, enhancedBlob, selectedOp.title, false);
                          onClose();
                        } finally {
                          setSavingChoice(false);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-[#1E2534] hover:bg-[#273145] text-xs font-medium text-white"
                    >
                      Save Enhanced to Media Library
                    </button>

                    <button
                      type="button"
                      disabled={savingChoice}
                      onClick={async () => {
                        setSavingChoice(true);
                        try {
                          await onApplyEnhanced(clip.id, enhancedBlob, selectedOp.title, true);
                          onClose();
                        } finally {
                          setSavingChoice(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#091018] text-xs font-semibold"
                    >
                      <Check className="w-4 h-4" />
                      Replace Timeline Clip
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
