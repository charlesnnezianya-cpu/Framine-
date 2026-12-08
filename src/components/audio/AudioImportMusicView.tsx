import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Music,
  Pause,
  Play,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import {
  BUILT_IN_MUSIC_TRACKS,
  BuiltInMusicTrack,
  MUSIC_CATEGORIES,
  MusicCategory,
} from '../../data/audioCatalog';
import { MediaAsset } from '../../types/studio';
import { LoadedMediaMap } from '../../engine/compositor';

interface AudioImportMusicViewProps {
  assets: MediaAsset[];
  mediaMap: LoadedMediaMap;
  onImportFiles: (files: FileList | File[]) => void;
  onAddToTimeline: (asset: MediaAsset, asOverlay: boolean) => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const AudioImportMusicView: React.FC<AudioImportMusicViewProps> = ({
  assets,
  mediaMap,
  onImportFiles,
  onAddToTimeline,
}) => {
  const [musicSearch, setMusicSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | MusicCategory>('All');

  // Built-in track demonstration preview state
  const [previewBuiltInId, setPreviewBuiltInId] = useState<string | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewElapsed, setPreviewElapsed] = useState(0);
  const [addedDemoTrackId, setAddedDemoTrackId] = useState<string | null>(null);

  // Device-imported audio real playback state
  const [playingAssetId, setPlayingAssetId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const deviceAudioAssets = useMemo(
    () => assets.filter((a) => a.type === 'audio'),
    [assets]
  );

  const filteredBuiltIn = useMemo(() => {
    const q = musicSearch.trim().toLowerCase();
    return BUILT_IN_MUSIC_TRACKS.filter((track) => {
      if (selectedCategory !== 'All' && track.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        track.title.toLowerCase().includes(q) ||
        track.category.toLowerCase().includes(q)
      );
    });
  }, [musicSearch, selectedCategory]);

  // Demonstration timer for built-in track preview
  useEffect(() => {
    if (!previewPlaying || !previewBuiltInId) return;
    const track = BUILT_IN_MUSIC_TRACKS.find((t) => t.id === previewBuiltInId);
    const maxSec = track?.durationSec ?? 120;
    const timer = window.setInterval(() => {
      setPreviewElapsed((prev) => (prev + 1 >= maxSec ? 0 : prev + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [previewPlaying, previewBuiltInId]);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
    };
  }, []);

  const triggerDeviceAudioImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'audio/*';
    input.onchange = (e) => {
      const files = (e.target as HTMLInputElement).files;
      if (files && files.length > 0) onImportFiles(files);
    };
    input.click();
  };

  const toggleBuiltInPreview = (track: BuiltInMusicTrack) => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPlayingAssetId(null);
    }
    if (previewBuiltInId === track.id) {
      setPreviewPlaying((p) => !p);
    } else {
      setPreviewBuiltInId(track.id);
      setPreviewElapsed(0);
      setPreviewPlaying(true);
    }
  };

  const toggleDeviceAssetPreview = (asset: MediaAsset) => {
    setPreviewPlaying(false);
    const url = mediaMap.urls.get(asset.id);
    if (!url) return;

    if (playingAssetId === asset.id && previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPlayingAssetId(null);
      return;
    }

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    const audio = new Audio(url);
    previewAudioRef.current = audio;
    audio.onended = () => setPlayingAssetId(null);
    audio.play().catch(() => setPlayingAssetId(null));
    setPlayingAssetId(asset.id);
  };

  const activeBuiltInTrack = previewBuiltInId
    ? BUILT_IN_MUSIC_TRACKS.find((t) => t.id === previewBuiltInId) ?? null
    : null;

  return (
    <div className="space-y-3">
      {/* Primary Device Import Action */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={triggerDeviceAudioImport}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span>Import Music</span>
        </button>
        <button
          type="button"
          onClick={triggerDeviceAudioImport}
          className="inline-flex items-center gap-1.5 py-2 px-3 rounded-md bg-[#0E1420] hover:bg-[#141D2E] border border-[#1E2B40] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
          <span>From Device</span>
        </button>
      </div>

      {/* Section 1: Music Imported from User's Device */}
      <div className="rounded-lg bg-[#0B1018] border border-[#172030] p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            Imported from Device
          </span>
          <span className="text-[10px] font-mono text-slate-500">
            {deviceAudioAssets.length} {deviceAudioAssets.length === 1 ? 'file' : 'files'}
          </span>
        </div>

        {deviceAudioAssets.length === 0 ? (
          <p className="text-[11px] text-slate-400 leading-snug">
            No device audio imported yet. Use Import Music to add MP3, WAV, or AAC files from your computer.
          </p>
        ) : (
          <div className="divide-y divide-[#151D2B] border-t border-[#151D2B]">
            {deviceAudioAssets.map((asset) => {
              const isPlayingThis = playingAssetId === asset.id;
              return (
                <div
                  key={asset.id}
                  className="flex items-center justify-between gap-2 py-1.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleDeviceAssetPreview(asset)}
                      title={isPlayingThis ? 'Pause audio' : 'Preview audio'}
                      className="w-6 h-6 rounded bg-[#121B2B] hover:bg-[#1A283F] border border-[#22324A] flex items-center justify-center text-[#38BDF8] shrink-0"
                    >
                      {isPlayingThis ? (
                        <Pause className="w-3 h-3" />
                      ) : (
                        <Play className="w-3 h-3 ml-0.5" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-100 truncate">
                        {asset.name}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        Device Audio · {formatDuration(asset.duration)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddToTimeline(asset, false)}
                    className="px-2 py-1 rounded bg-[#121D2E] hover:bg-[#1D9BF0] hover:text-[#040810] border border-[#22344D] text-[10px] font-semibold text-[#7DD3FC] whitespace-nowrap transition-colors shrink-0"
                  >
                    Add to Timeline
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Built-in Music Library */}
      <div className="rounded-lg bg-[#0B1018] border border-[#172030] p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7DD3FC]">
            Built-in Music Library
          </span>
          <span className="text-[10px] text-slate-400">Sample Catalog</span>
        </div>

        {/* Music Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            type="text"
            value={musicSearch}
            onChange={(e) => setMusicSearch(e.target.value)}
            placeholder="Search built-in music..."
            className="w-full pl-8 pr-3 py-1.5 rounded bg-[#06090F] border border-[#192232] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#38BDF8]"
          />
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
          {(['All', ...MUSIC_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap border transition-colors shrink-0 ${
                selectedCategory === cat
                  ? 'bg-[#132136] border-[#38BDF8] text-[#BAE6FD]'
                  : 'bg-[#080C14] border-[#172030] text-slate-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Active Built-in Preview Bar */}
        {activeBuiltInTrack && (
          <div className="rounded bg-[#070B12] border border-[#1F314A] px-2.5 py-1.5 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-200 font-medium truncate">
                {activeBuiltInTrack.title}
              </span>
              <span className="text-[10px] font-mono text-[#7DD3FC] shrink-0">
                {formatDuration(previewElapsed)} / {activeBuiltInTrack.durationLabel}
              </span>
            </div>
            <div className="w-full h-1 bg-[#141D2C] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#38BDF8] transition-all"
                style={{
                  width: `${Math.min(100, (previewElapsed / Math.max(1, activeBuiltInTrack.durationSec)) * 100)}%`,
                }}
              />
            </div>
            <div className="text-[10px] text-slate-400">
              Demonstration preview UI — external music streaming is not connected in this frontend stage.
            </div>
          </div>
        )}

        {/* Track List */}
        {filteredBuiltIn.length === 0 ? (
          <p className="py-3 text-center text-xs text-slate-400">
            No built-in tracks match your filter.
          </p>
        ) : (
          <div className="divide-y divide-[#151D2B] border-t border-[#151D2B]">
            {filteredBuiltIn.map((track) => {
              const isPreviewing = previewBuiltInId === track.id && previewPlaying;
              const isAddedDemo = addedDemoTrackId === track.id;
              return (
                <div
                  key={track.id}
                  className="flex items-center justify-between gap-2 py-1.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleBuiltInPreview(track)}
                      title={isPreviewing ? 'Pause sample preview' : 'Preview sample track'}
                      className={`w-6 h-6 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        isPreviewing
                          ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-[#7DD3FC]'
                          : 'bg-[#101724] hover:bg-[#172235] border-[#1F2C40] text-slate-300'
                      }`}
                    >
                      {isPreviewing ? (
                        <Pause className="w-3 h-3" />
                      ) : (
                        <Play className="w-3 h-3 ml-0.5" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Music className="w-3 h-3 text-[#38BDF8] shrink-0" />
                        <span className="text-xs font-medium text-slate-100 truncate">
                          {track.title}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {track.category} · {track.durationLabel} · {track.tempoLabel}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddedDemoTrackId(track.id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isAddedDemo
                        ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                        : 'bg-[#101724] hover:bg-[#19263B] border-[#213047] text-[#7DD3FC]'
                    }`}
                  >
                    {isAddedDemo ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Demo Queued</span>
                      </>
                    ) : (
                      <span>Add to Timeline</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
