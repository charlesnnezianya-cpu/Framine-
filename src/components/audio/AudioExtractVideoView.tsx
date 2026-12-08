import React, { useMemo, useState } from 'react';
import { AudioLines, CheckCircle2, Film, Loader2, Plus } from 'lucide-react';
import { MediaAsset } from '../../types/studio';

interface AudioExtractVideoViewProps {
  assets: MediaAsset[];
  onImportFiles: (files: FileList | File[]) => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const AudioExtractVideoView: React.FC<AudioExtractVideoViewProps> = ({
  assets,
  onImportFiles,
}) => {
  const videoAssets = useMemo(
    () => assets.filter((a) => a.type === 'video'),
    [assets]
  );

  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(
    () => videoAssets[0]?.id ?? null
  );
  const [extractState, setExtractState] = useState<'idle' | 'extracting' | 'ready'>('idle');
  const [extractedForVideoId, setExtractedForVideoId] = useState<string | null>(null);
  const [addedToTimelineDemo, setAddedToTimelineDemo] = useState(false);

  const activeVideo =
    videoAssets.find((v) => v.id === selectedVideoId) ?? videoAssets[0] ?? null;

  const handleSelectVideo = (id: string) => {
    setSelectedVideoId(id);
    if (extractedForVideoId !== id) {
      setExtractState('idle');
      setAddedToTimelineDemo(false);
    }
  };

  const handleExtractAudio = () => {
    if (!activeVideo) return;
    setExtractState('extracting');
    setAddedToTimelineDemo(false);
    window.setTimeout(() => {
      setExtractedForVideoId(activeVideo.id);
      setExtractState('ready');
    }, 550);
  };

  const triggerVideoImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'video/*';
    input.onchange = (e) => {
      const files = (e.target as HTMLInputElement).files;
      if (files && files.length > 0) onImportFiles(files);
    };
    input.click();
  };

  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-[#0B1018] border border-[#172030] p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            Imported Video Clips
          </span>
          <span className="text-[10px] font-mono text-slate-500">
            {videoAssets.length} {videoAssets.length === 1 ? 'video' : 'videos'}
          </span>
        </div>

        {videoAssets.length === 0 ? (
          <div className="py-4 text-center space-y-2">
            <p className="text-xs text-slate-400">
              No imported video clips available to extract audio from.
            </p>
            <button
              type="button"
              onClick={triggerVideoImport}
              className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded bg-[#121D2E] hover:bg-[#19283F] border border-[#223552] text-xs font-medium text-[#7DD3FC]"
            >
              <Plus className="w-3.5 h-3.5" />
              Import Video
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#151D2B] border-t border-[#151D2B]">
            {videoAssets.map((video) => {
              const isSelected = activeVideo?.id === video.id;
              return (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => handleSelectVideo(video.id)}
                  className={`w-full flex items-center justify-between gap-2 py-1.5 px-2 text-left transition-colors rounded-sm ${
                    isSelected
                      ? 'bg-[#0F1B2D] text-white'
                      : 'hover:bg-[#101622] text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Film
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-[#38BDF8]' : 'text-slate-500'
                      }`}
                    />
                    <span className="text-xs font-medium truncate">{video.name}</span>
                  </div>
                  <span className="text-[11px] font-mono text-[#7DD3FC] shrink-0 tabular-nums">
                    {formatDuration(video.duration)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {activeVideo && (
        <div className="rounded-lg bg-[#0D121B] border border-[#1E283A] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 border-b border-[#161F2E] pb-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {activeVideo.name}
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                Source duration: {formatDuration(activeVideo.duration)} · Original video preserved
              </div>
            </div>
            <button
              type="button"
              disabled={extractState === 'extracting'}
              onClick={handleExtractAudio}
              className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded bg-[#1D9BF0] hover:bg-[#38BDF8] disabled:opacity-60 text-[#040810] text-xs font-semibold whitespace-nowrap transition-colors shrink-0"
            >
              {extractState === 'extracting' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Extracting...</span>
                </>
              ) : (
                <>
                  <AudioLines className="w-3.5 h-3.5" />
                  <span>Extract Audio</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Extraction Status</span>
            <span
              className={`font-medium ${
                extractState === 'ready' && extractedForVideoId === activeVideo.id
                  ? 'text-emerald-400'
                  : extractState === 'extracting'
                  ? 'text-[#38BDF8]'
                  : 'text-slate-300'
              }`}
            >
              {extractState === 'extracting'
                ? 'Separating audio stream (Demo)...'
                : extractState === 'ready' && extractedForVideoId === activeVideo.id
                ? 'Audio Track Ready (Demo Preview)'
                : 'Ready to Extract'}
            </span>
          </div>

          {extractState === 'ready' && extractedForVideoId === activeVideo.id && (
            <div className="rounded bg-[#080D15] border border-[#1D314B] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">
                      {activeVideo.name.replace(/\.[^/.]+$/, '')} — Extracted Audio
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      Separate Audio Clip · {formatDuration(activeVideo.duration)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAddedToTimelineDemo(true)}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                    addedToTimelineDemo
                      ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                      : 'bg-[#121D2E] hover:bg-[#1D9BF0] hover:text-[#040810] border-[#253B59] text-[#7DD3FC]'
                  }`}
                >
                  {addedToTimelineDemo ? 'Queued (Demo State)' : 'Add to Timeline'}
                </button>
              </div>
              <p className="text-[10px] text-slate-400">
                Frontend demonstration state: audio separation engine is not connected yet. The source video clip remains intact.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
