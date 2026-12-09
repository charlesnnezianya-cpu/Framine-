import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  Film,
  Image as ImageIcon,
  Layers,
  Music,
  PanelLeftClose,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { MediaAsset, MediaType } from '../types/studio';
import { formatBytes, formatTimecode } from '../utils/mediaProbe';

interface MediaLibraryPanelProps {
  assets: MediaAsset[];
  mediaUrls: Map<string, string>;
  onImportFiles: (files: FileList | File[]) => void;
  onAddToTimeline: (asset: MediaAsset, asOverlay: boolean) => void;
  onReplaceAsset: (assetId: string, file: File) => void;
  onRemoveAsset: (assetId: string) => void;
  onOpenAudioStudio?: () => void;
  onCollapse?: () => void;
}

export const MediaLibraryPanel: React.FC<MediaLibraryPanelProps> = ({
  assets,
  mediaUrls,
  onImportFiles,
  onAddToTimeline,
  onReplaceAsset,
  onRemoveAsset,
  onOpenAudioStudio,
  onCollapse,
}) => {
  const [filter, setFilter] = useState<'all' | MediaType>('all');
  const [dragOver, setDragOver] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<MediaAsset | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);

  const filtered = assets.filter((a) => (filter === 'all' ? true : a.type === filter));

  return (
    <div
      className="flex flex-col h-full bg-[#0A0D13] select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onImportFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Header & Import Controls */}
      <div className="p-3 border-b border-[#161C27] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-xs font-semibold text-slate-100 tracking-tight whitespace-nowrap">
              Media Library
            </h2>
            <span className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
              {assets.length} {assets.length === 1 ? 'item' : 'items'}
            </span>
          </div>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              title="Collapse Media panel"
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-[#171E2A] transition-colors shrink-0"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => importInputRef.current?.click()}
          className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-medium transition-colors min-h-[40px] whitespace-nowrap ${
            dragOver
              ? 'border-[#38BDF8] bg-[#1D9BF0]/15 text-[#BAE6FD]'
              : 'border-dashed border-[#273144] bg-[#101520] hover:border-[#1D9BF0]/60 hover:bg-[#141B29] text-slate-200'
          }`}
        >
          <Upload className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
          <span>Import Media</span>
        </button>

        <input
          ref={importInputRef}
          type="file"
          multiple
          accept="video/*,image/*,audio/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onImportFiles(e.target.files);
            }
            e.target.value = '';
          }}
        />

        <input
          ref={replaceInputRef}
          type="file"
          accept="video/*,image/*,audio/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && replacingId) {
              onReplaceAsset(replacingId, file);
            }
            setReplacingId(null);
            e.target.value = '';
          }}
        />

        {/* Type Filter Segmented Control */}
        <div className="grid grid-cols-4 gap-1 p-0.5 bg-[#07090D] rounded-md border border-[#171E2A]">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'video', label: 'Video' },
              { id: 'image', label: 'Image' },
              { id: 'audio', label: 'Audio' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-[#192130] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Asset List or Empty State */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {filtered.length === 0 ? (
          <div className="py-8 px-3 text-center space-y-3">
            <div className="w-9 h-9 mx-auto rounded-lg bg-[#111621] border border-[#1E2635] flex items-center justify-center text-slate-400">
              {filter === 'audio' ? <Music className="w-4 h-4" /> : <Film className="w-4 h-4" />}
            </div>
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-200">
                {assets.length === 0
                  ? 'No media imported'
                  : `No ${filter} files in project`}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Drop video, photo, or audio files here, or import from your device.
              </p>
            </div>
            <div className="flex flex-col gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors min-h-[38px]"
              >
                <Upload className="w-3.5 h-3.5" />
                Import Files
              </button>
              {onOpenAudioStudio && (
                <button
                  type="button"
                  onClick={onOpenAudioStudio}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#121722] hover:bg-[#192130] border border-[#222B3C] text-slate-200 text-xs font-medium transition-colors min-h-[38px]"
                >
                  <Music className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Add Audio / Voice-Over
                </button>
              )}
            </div>
          </div>
        ) : (
          filtered.map((asset) => (
            <div
              key={asset.id}
              draggable={!asset.missing}
              onDragStart={(e) => {
                if (asset.missing) return;
                e.dataTransfer.setData('application/x-framine-asset-id', asset.id);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              className={`group rounded-lg border p-2.5 transition-colors ${
                asset.missing
                  ? 'bg-[#0C1524] border-[#1D9BF0]/50'
                  : 'bg-[#0E121A] border-[#1A2230] hover:border-[#2C3A52] cursor-grab active:cursor-grabbing'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {/* Thumbnail */}
                <button
                  type="button"
                  onClick={() => setPreviewAsset(asset)}
                  title="Preview source media"
                  className="relative w-16 h-11 rounded bg-[#07090D] border border-[#1E2634] overflow-hidden shrink-0 flex items-center justify-center"
                >
                  {asset.thumbnailDataUrl ? (
                    <img
                      src={asset.thumbnailDataUrl}
                      alt={asset.name}
                      className="w-full h-full object-cover"
                    />
                  ) : asset.type === 'audio' ? (
                    <Music className="w-4 h-4 text-[#38BDF8]" />
                  ) : (
                    <Film className="w-4 h-4 text-slate-500" />
                  )}
                  <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <Eye className="w-3.5 h-3.5 text-white" />
                  </span>
                </button>

                {/* Metadata */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {asset.type === 'video' && <Film className="w-3 h-3 text-[#38BDF8] shrink-0" />}
                    {asset.type === 'image' && <ImageIcon className="w-3 h-3 text-slate-300 shrink-0" />}
                    {asset.type === 'audio' && <Music className="w-3 h-3 text-[#38BDF8] shrink-0" />}
                    <span className="text-xs font-medium text-slate-100 truncate">{asset.name}</span>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-1 tabular-nums">
                    <span>{formatTimecode(asset.duration)}</span>
                    {asset.width > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {asset.width}×{asset.height}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatBytes(asset.sizeBytes)}</span>
                  </div>

                  {asset.enhancementNote && (
                    <div className="text-[10px] text-[#7DD3FC] mt-0.5 truncate">
                      {asset.enhancementNote}
                    </div>
                  )}

                  {asset.missing && (
                    <div className="flex items-center gap-1 text-[11px] text-[#7DD3FC] mt-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>Missing — relink source file</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between gap-1.5 mt-2 pt-2 border-t border-[#171E2B]">
                <div className="flex items-center gap-1">
                  {asset.missing ? (
                    <button
                      type="button"
                      onClick={() => {
                        setReplacingId(asset.id);
                        replaceInputRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-[11px] font-semibold whitespace-nowrap"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Relink
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onAddToTimeline(asset, false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1D9BF0]/15 hover:bg-[#1D9BF0]/25 text-[#7DD3FC] text-[11px] font-medium transition-colors whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3" />
                        Add
                      </button>

                      {asset.type !== 'audio' && (
                        <button
                          type="button"
                          onClick={() => onAddToTimeline(asset, true)}
                          title="Add as Overlay track layer"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#161D2A] hover:bg-[#1F293B] text-slate-200 text-[11px] font-medium transition-colors whitespace-nowrap"
                        >
                          <Layers className="w-3 h-3" />
                          Overlay
                        </button>
                      )}
                    </>
                  )}
                </div>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    title="Replace media file"
                    onClick={() => {
                      setReplacingId(asset.id);
                      replaceInputRef.current?.click();
                    }}
                    className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-[#192130] transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>

                  {confirmRemoveId === asset.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        onRemoveAsset(asset.id);
                        setConfirmRemoveId(null);
                      }}
                      className="px-2 py-1 rounded bg-[#1D9BF0] text-[#040810] text-[11px] font-semibold whitespace-nowrap"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      title="Remove from project"
                      onClick={() => setConfirmRemoveId(asset.id)}
                      className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-[#192130] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Source Media Preview Modal */}
      {previewAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl bg-[#0F131B] border border-[#222B3B] rounded-xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#1B2230]">
              <span className="text-sm font-semibold text-white truncate">{previewAsset.name}</span>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                className="p-1.5 rounded-md text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#06080C] flex items-center justify-center min-h-[240px] max-h-[60vh]">
              {previewAsset.type === 'video' && mediaUrls.get(previewAsset.id) && (
                <video
                  src={mediaUrls.get(previewAsset.id)}
                  controls
                  playsInline
                  className="max-h-[52vh] max-w-full rounded"
                />
              )}
              {previewAsset.type === 'image' && mediaUrls.get(previewAsset.id) && (
                <img
                  src={mediaUrls.get(previewAsset.id)}
                  alt={previewAsset.name}
                  className="max-h-[52vh] max-w-full rounded object-contain"
                />
              )}
              {previewAsset.type === 'audio' && mediaUrls.get(previewAsset.id) && (
                <div className="w-full space-y-4 p-4">
                  <div className="h-16 flex items-center justify-center gap-1">
                    {(previewAsset.waveformPeaks || []).map((pk, idx) => (
                      <div
                        key={idx}
                        style={{ height: `${Math.max(12, Math.round(pk * 100))}%` }}
                        className="w-1 bg-[#38BDF8]/80 rounded-full"
                      />
                    ))}
                  </div>
                  <audio src={mediaUrls.get(previewAsset.id)} controls className="w-full" />
                </div>
              )}
            </div>
            <div className="flex items-center justify-between px-4 py-3 border-t border-[#1B2230] bg-[#0B0E14]">
              <div className="text-xs text-slate-400 tabular-nums">
                {formatTimecode(previewAsset.duration)} · {formatBytes(previewAsset.sizeBytes)}
              </div>
              <div className="flex items-center gap-2">
                {previewAsset.type !== 'audio' && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddToTimeline(previewAsset, true);
                      setPreviewAsset(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#1A2230] hover:bg-[#232E40] text-xs font-medium text-white whitespace-nowrap"
                  >
                    Add as Overlay
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onAddToTimeline(previewAsset, false);
                    setPreviewAsset(null);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold whitespace-nowrap"
                >
                  Add to Timeline
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
