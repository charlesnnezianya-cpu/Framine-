import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';

const DEMO_MICS = [
  'Default System Microphone (Demo)',
  'Studio Condenser USB (Demo)',
  'Broadcast Dynamic XLR (Demo)',
  'Wireless Lavalier Receiver (Demo)',
];

function formatTimer(tenths: number): string {
  const totalSec = Math.floor(tenths / 10);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const d = tenths % 10;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

export const AudioVoiceRecordingView: React.FC = () => {
  const [selectedMic, setSelectedMic] = useState(DEMO_MICS[0]);
  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused' | 'recorded'>('idle');
  const [elapsedTenths, setElapsedTenths] = useState(0);
  const [wavePeaks, setWavePeaks] = useState<number[]>(() =>
    Array.from({ length: 44 }, () => 18)
  );

  // Playback preview state after stopping
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [previewTenths, setPreviewTenths] = useState(0);
  const [addedDemo, setAddedDemo] = useState(false);

  // Recording demo timer + waveform envelope updates
  useEffect(() => {
    if (recState !== 'recording') return;
    const interval = window.setInterval(() => {
      setElapsedTenths((t) => t + 1);
      setWavePeaks((prev) => {
        const nextAmp = 22 + Math.round(Math.random() * 68);
        return [...prev.slice(1), nextAmp];
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [recState]);

  // Playback preview timer
  useEffect(() => {
    if (!isPlayingPreview || recState !== 'recorded') return;
    const maxT = Math.max(10, elapsedTenths);
    const interval = window.setInterval(() => {
      setPreviewTenths((prev) => {
        if (prev + 1 >= maxT) {
          setIsPlayingPreview(false);
          return 0;
        }
        return prev + 1;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [isPlayingPreview, recState, elapsedTenths]);

  const handleStartRecord = () => {
    setIsPlayingPreview(false);
    setPreviewTenths(0);
    setElapsedTenths(0);
    setAddedDemo(false);
    setWavePeaks(Array.from({ length: 44 }, () => 14));
    setRecState('recording');
  };

  const handlePauseResume = () => {
    setRecState((prev) => (prev === 'recording' ? 'paused' : prev === 'paused' ? 'recording' : prev));
  };

  const handleStopRecord = () => {
    if (recState === 'recording' || recState === 'paused') {
      setRecState('recorded');
      setPreviewTenths(0);
      if (elapsedTenths < 5) setElapsedTenths(15);
    }
  };

  const handleReRecord = () => {
    setIsPlayingPreview(false);
    setPreviewTenths(0);
    setElapsedTenths(0);
    setAddedDemo(false);
    setWavePeaks(Array.from({ length: 44 }, () => 18));
    setRecState('idle');
  };

  const playbackProgressPct = useMemo(() => {
    if (elapsedTenths <= 0) return 0;
    return Math.min(100, (previewTenths / elapsedTenths) * 100);
  }, [previewTenths, elapsedTenths]);

  return (
    <div className="space-y-3">
      {/* Microphone Selector */}
      <div className="rounded-lg bg-[#0B1018] border border-[#172030] p-2.5 space-y-1.5">
        <label
          htmlFor="voice-mic-select"
          className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300"
        >
          Input Microphone
        </label>
        <select
          id="voice-mic-select"
          value={selectedMic}
          onChange={(e) => setSelectedMic(e.target.value)}
          disabled={recState === 'recording' || recState === 'paused'}
          className="w-full px-2.5 py-1.5 rounded bg-[#06090F] border border-[#1B2536] text-xs text-white focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
        >
          {DEMO_MICS.map((mic) => (
            <option key={mic} value={mic}>
              {mic}
            </option>
          ))}
        </select>
      </div>

      {/* Waveform & Timer Studio Box */}
      <div className="rounded-lg bg-[#0D121B] border border-[#1E283A] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                recState === 'recording'
                  ? 'bg-rose-500 animate-pulse'
                  : recState === 'paused'
                  ? 'bg-amber-400'
                  : recState === 'recorded'
                  ? 'bg-emerald-400'
                  : 'bg-slate-500'
              }`}
            />
            <span className="text-[11px] font-medium text-slate-200">
              {recState === 'idle' && 'Ready to Record'}
              {recState === 'recording' && 'Recording (Demo)'}
              {recState === 'paused' && 'Recording Paused (Demo)'}
              {recState === 'recorded' && 'Take Ready (Demo)'}
            </span>
          </div>
          <span className="font-mono text-sm font-semibold text-[#38BDF8] tabular-nums">
            {formatTimer(recState === 'recorded' && isPlayingPreview ? previewTenths : elapsedTenths)}
          </span>
        </div>

        {/* Waveform Visualisation */}
        <div className="w-full h-16 rounded bg-[#06090F] border border-[#182233] px-2 flex items-center justify-between gap-[2px] overflow-hidden">
          {wavePeaks.map((amp, idx) => {
            const barPct = (idx / Math.max(1, wavePeaks.length - 1)) * 100;
            const highlighted =
              recState === 'recorded' && barPct <= playbackProgressPct;
            return (
              <div
                key={idx}
                style={{ height: `${Math.max(12, Math.min(92, amp))}%` }}
                className={`flex-1 rounded-full transition-all duration-100 ${
                  recState === 'recording'
                    ? 'bg-[#38BDF8]'
                    : highlighted
                    ? 'bg-[#7DD3FC]'
                    : 'bg-[#22324B]'
                }`}
              />
            );
          })}
        </div>

        {/* Transport Controls */}
        <div className="flex items-center gap-2">
          {recState === 'idle' && (
            <button
              type="button"
              onClick={handleStartRecord}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Record</span>
            </button>
          )}

          {(recState === 'recording' || recState === 'paused') && (
            <>
              <button
                type="button"
                onClick={handlePauseResume}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded bg-[#131C2B] hover:bg-[#1B283D] border border-[#253650] text-xs font-semibold text-white transition-colors"
              >
                {recState === 'recording' ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-amber-400" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Resume</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleStopRecord}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            </>
          )}

          {recState === 'recorded' && (
            <>
              <button
                type="button"
                onClick={() => setIsPlayingPreview((p) => !p)}
                className="inline-flex items-center gap-1.5 py-2 px-3 rounded bg-[#121D2E] hover:bg-[#1A2A42] border border-[#263B59] text-xs font-semibold text-[#7DD3FC] transition-colors"
              >
                {isPlayingPreview ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Play Preview</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleReRecord}
                className="inline-flex items-center gap-1.5 py-2 px-2.5 rounded bg-[#101622] hover:bg-[#172030] border border-[#1E293B] text-xs font-medium text-slate-300 hover:text-white transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Re-record</span>
              </button>
            </>
          )}
        </div>

        {/* Recorded Preview Scrub & Add to Timeline */}
        {recState === 'recorded' && (
          <div className="pt-2 border-t border-[#161F2E] space-y-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span>Preview Playback</span>
                <span>
                  {formatTimer(previewTenths)} / {formatTimer(elapsedTenths)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(1, elapsedTenths)}
                value={previewTenths}
                onChange={(e) => setPreviewTenths(Number(e.target.value))}
                className="w-full studio-slider"
              />
            </div>

            <button
              type="button"
              onClick={() => setAddedDemo(true)}
              className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded text-xs font-semibold transition-colors ${
                addedDemo
                  ? 'bg-emerald-950/60 border border-emerald-500/50 text-emerald-300'
                  : 'bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810]'
              }`}
            >
              {addedDemo ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Recording Queued (Demo State)</span>
                </>
              ) : (
                <span>Add Recording to Timeline</span>
              )}
            </button>
          </div>
        )}

        <p className="text-[10px] text-slate-400">
          Frontend recording workspace UI — microphone capture APIs are not connected yet.
        </p>
      </div>
    </div>
  );
};
