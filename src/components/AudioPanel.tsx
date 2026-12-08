import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  AudioLines,
  ChevronRight,
  Mic,
  Music,
  Speech,
} from 'lucide-react';
import { AUDIO_MAIN_TOOLS, AudioToolId } from '../data/audioCatalog';
import { MediaAsset } from '../types/studio';
import { LoadedMediaMap } from '../engine/compositor';
import { AudioImportMusicView } from './audio/AudioImportMusicView';
import { AudioExtractVideoView } from './audio/AudioExtractVideoView';
import { AudioVoiceRecordingView } from './audio/AudioVoiceRecordingView';
import { AudioTextToSpeechView } from './audio/AudioTextToSpeechView';

interface AudioPanelProps {
  searchQuery: string;
  assets: MediaAsset[];
  mediaMap: LoadedMediaMap;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  onImportFiles: (files: FileList | File[]) => void;
  onAddToTimeline: (asset: MediaAsset, asOverlay: boolean) => void;
}

function getAudioToolIcon(id: AudioToolId): React.ReactNode {
  switch (id) {
    case 'import-music':
      return <Music className="w-4 h-4 text-[#38BDF8] shrink-0" />;
    case 'extract-video':
      return <AudioLines className="w-4 h-4 text-[#38BDF8] shrink-0" />;
    case 'voice-recording':
      return <Mic className="w-4 h-4 text-[#38BDF8] shrink-0" />;
    case 'text-to-speech':
      return <Speech className="w-4 h-4 text-[#38BDF8] shrink-0" />;
  }
}

export const AudioPanel: React.FC<AudioPanelProps> = ({
  searchQuery,
  assets,
  mediaMap,
  scrollContainerRef,
  onImportFiles,
  onAddToTimeline,
}) => {
  const [activeToolId, setActiveToolId] = useState<AudioToolId | null>(null);
  const savedScrollTopRef = useRef<number>(0);
  const pendingScrollRef = useRef<'top' | 'restore' | null>(null);

  useLayoutEffect(() => {
    const action = pendingScrollRef.current;
    if (!action) return;
    pendingScrollRef.current = null;
    const el = scrollContainerRef?.current;
    if (!el) return;
    el.scrollTop = action === 'top' ? 0 : savedScrollTopRef.current;
  }, [activeToolId, scrollContainerRef]);

  const visibleMainTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return AUDIO_MAIN_TOOLS;
    return AUDIO_MAIN_TOOLS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const activeTool = useMemo(
    () =>
      activeToolId
        ? AUDIO_MAIN_TOOLS.find((t) => t.id === activeToolId) ?? null
        : null,
    [activeToolId]
  );

  const handleOpenTool = (toolId: AudioToolId) => {
    if (scrollContainerRef?.current) {
      savedScrollTopRef.current = scrollContainerRef.current.scrollTop;
    }
    pendingScrollRef.current = 'top';
    setActiveToolId(toolId);
  };

  const handleBack = () => {
    pendingScrollRef.current = 'restore';
    setActiveToolId(null);
  };

  if (activeTool === null) {
    return (
      <div className="space-y-2">
        {visibleMainTools.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-xs text-slate-400">
              No audio tools match &ldquo;{searchQuery.trim()}&rdquo;.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#151D2B] border-y border-[#151D2B]">
            {visibleMainTools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => handleOpenTool(tool.id)}
                className="w-full flex items-center justify-between gap-3 py-2.5 px-2 text-left hover:bg-[#0E1522] transition-colors group focus-visible:outline-none focus-visible:bg-[#0F1828]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-[#0B111B] border border-[#192334] group-hover:border-[#38BDF8]/50 flex items-center justify-center shrink-0 transition-colors">
                    {getAudioToolIcon(tool.id)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white group-hover:text-[#7DD3FC] transition-colors truncate">
                      {tool.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {tool.description}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-[#38BDF8] transition-colors shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Dedicated Sub-Interface Header with Clear Back Navigation */}
      <div className="space-y-1 pb-2 border-b border-[#161C27]">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7DD3FC] hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          <span>Back to Audio</span>
        </button>

        <div className="flex items-center gap-2">
          {getAudioToolIcon(activeTool.id)}
          <h2 className="text-sm font-semibold text-white tracking-tight">
            {activeTool.name}
          </h2>
        </div>
      </div>

      {activeTool.id === 'import-music' && (
        <AudioImportMusicView
          assets={assets}
          mediaMap={mediaMap}
          onImportFiles={onImportFiles}
          onAddToTimeline={onAddToTimeline}
        />
      )}

      {activeTool.id === 'extract-video' && (
        <AudioExtractVideoView
          assets={assets}
          onImportFiles={onImportFiles}
        />
      )}

      {activeTool.id === 'voice-recording' && <AudioVoiceRecordingView />}

      {activeTool.id === 'text-to-speech' && <AudioTextToSpeechView />}
    </div>
  );
};
