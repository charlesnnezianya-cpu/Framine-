import React from 'react';
import { RotateCcw, Sliders, Upload, UserCheck } from 'lucide-react';
import {
  BACKGROUND_CATALOG,
  BackgroundToolItem,
} from '../data/backgroundCatalog';
import { BackgroundRemovalConfig, TimelineClip } from '../types/studio';
import { BackgroundGifPreview } from './BackgroundGifPreview';

interface BackgroundPanelProps {
  searchQuery: string;
  selectedClip: TimelineClip | null;
  isAudioOnly: boolean;
  activeBackgroundTool: string | null;
  onSelectBackgroundTool: (toolId: string | null) => void;
  onUpdateBgRemoval: (updater: (bg: BackgroundRemovalConfig) => BackgroundRemovalConfig) => void;
  onImportFiles: (files: FileList | File[]) => void;
  isPanelVisible: boolean;
}

export const BackgroundPanel: React.FC<BackgroundPanelProps> = ({
  searchQuery,
  selectedClip,
  isAudioOnly,
  activeBackgroundTool,
  onSelectBackgroundTool,
  onUpdateBgRemoval,
  onImportFiles,
  isPanelVisible,
}) => {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const selectedTool: BackgroundToolItem | null = activeBackgroundTool
    ? BACKGROUND_CATALOG.flatMap((s) => s.tools).find((t) => t.id === activeBackgroundTool) ?? null
    : null;

  return (
    <div className="space-y-3">
      {/* Selected Tool Controls Header / Strip */}
      {selectedTool && selectedClip && !isAudioOnly && (
        <div className="py-2.5 px-3 rounded-lg bg-[#0B111B] border border-[#1E2A3D] space-y-2.5">
          <div className="flex items-center justify-between gap-3 border-b border-[#161E2D] pb-2">
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-white truncate">{selectedTool.name}</h3>
              <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                {selectedTool.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectBackgroundTool(null)}
              className="text-[11px] text-slate-400 hover:text-white whitespace-nowrap shrink-0 px-2 py-1 rounded bg-[#131B2A] border border-[#1E2B40]"
            >
              Back to Grid
            </button>
          </div>

          {/* Contextual Tool Controls */}
          <div className="space-y-2 pt-0.5">
            {selectedTool.categoryId === 'removal' && (
              <div className="space-y-2">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-[11px] font-medium text-slate-200">Enable AI Subject Isolation</span>
                  <input
                    type="checkbox"
                    checked={selectedClip.bgRemoval.enabled}
                    onChange={(e) => onUpdateBgRemoval((bg) => ({ ...bg, enabled: e.target.checked }))}
                    className="accent-[#1D9BF0] w-4 h-4"
                  />
                </label>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">Edge Softness / Feather</span>
                    <span className="font-mono text-[#38BDF8]">{selectedClip.bgRemoval.edgeSoftness}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={selectedClip.bgRemoval.edgeSoftness}
                    onChange={(e) => onUpdateBgRemoval((bg) => ({ ...bg, edgeSoftness: Number(e.target.value) }))}
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            )}

            {selectedTool.categoryId === 'replacement' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateBgRemoval((bg) => ({ ...bg, enabled: true, replacementMode: 'color', replacementColor: '#0f172a' }))}
                    className="py-1.5 px-2 rounded bg-[#131B2A] hover:bg-[#1A263A] border border-[#233148] text-[11px] font-medium text-slate-200 transition-colors"
                  >
                    Studio Dark Backdrop
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateBgRemoval((bg) => ({ ...bg, enabled: true, replacementMode: 'color', replacementColor: '#1e3a8a' }))}
                    className="py-1.5 px-2 rounded bg-[#131B2A] hover:bg-[#1A263A] border border-[#233148] text-[11px] font-medium text-slate-200 transition-colors"
                  >
                    Corporate Blue
                  </button>
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-300">Backdrop Tint</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={selectedClip.bgRemoval.replacementColor || '#0f172a'}
                      onChange={(e) => onUpdateBgRemoval((bg) => ({ ...bg, enabled: true, replacementMode: 'color', replacementColor: e.target.value }))}
                      className="w-8 h-7 rounded bg-[#070A10] border border-[#1E2B40] cursor-pointer"
                    />
                    <span className="text-xs font-mono text-slate-300">
                      {selectedClip.bgRemoval.replacementColor || '#0f172a'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {selectedTool.categoryId === 'chroma' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-300">Chroma Key Color</span>
                  <input
                    type="color"
                    value={selectedClip.bgRemoval.chromaColor || '#00b140'}
                    onChange={(e) => onUpdateBgRemoval((bg) => ({ ...bg, enabled: true, model: 'chromakey', chromaColor: e.target.value }))}
                    className="w-8 h-7 rounded bg-[#070A10] border border-[#1E2B40] cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">Chroma Tolerance</span>
                    <span className="font-mono text-[#38BDF8]">
                      {Math.round((selectedClip.bgRemoval.chromaTolerance || 0.28) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.6}
                    step={0.02}
                    value={selectedClip.bgRemoval.chromaTolerance || 0.28}
                    onChange={(e) => onUpdateBgRemoval((bg) => ({ ...bg, enabled: true, model: 'chromakey', chromaTolerance: Number(e.target.value) }))}
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            )}

            {selectedTool.categoryId === 'blur' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300">Bokeh Blur Intensity</span>
                  <span className="font-mono text-[#38BDF8]">
                    {Math.round((selectedClip.bgRemoval.temporalSmoothing || 0.5) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={selectedClip.bgRemoval.temporalSmoothing || 0.5}
                  onChange={(e) => onUpdateBgRemoval((bg) => ({ ...bg, temporalSmoothing: Number(e.target.value) }))}
                  className="w-full studio-slider"
                />
              </div>
            )}

            {selectedTool.categoryId === 'solid' && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-300">Solid Fill Colour</span>
                <input
                  type="color"
                  value={selectedTool.defaultConfig?.replacementColor || '#000000'}
                  onChange={(e) => {
                    const col = e.target.value;
                    onUpdateBgRemoval((bg) => ({ ...bg, enabled: true, replacementMode: 'color', replacementColor: col }));
                  }}
                  className="w-8 h-7 rounded bg-[#070A10] border border-[#1E2B40] cursor-pointer"
                />
              </div>
            )}

            {(selectedTool.id === 'upload-image' || selectedTool.id === 'upload-video') && (
              <div className="space-y-2">
                <p className="text-[11px] text-slate-300">
                  Import custom background files into FRAMINE STUDIO project library.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.multiple = true;
                    input.accept = selectedTool.id === 'upload-image' ? 'image/*' : 'video/*';
                    input.onchange = (e) => {
                      const files = (e.target as HTMLInputElement).files;
                      if (files && files.length > 0) onImportFiles(files);
                    };
                    input.click();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{selectedTool.id === 'upload-image' ? 'Upload Background Image' : 'Upload Background Video'}</span>
                </button>
              </div>
            )}

            <div className="flex items-center justify-between pt-1 border-t border-[#161E2D]">
              <button
                type="button"
                onClick={() =>
                  onUpdateBgRemoval(() => ({
                    enabled: false,
                    model: 'selfie',
                    replacementMode: 'transparent',
                    replacementColor: '#0f172a',
                    edgeSoftness: 3,
                    threshold: 0.48,
                    temporalSmoothing: 0.65,
                    chromaColor: '#00b140',
                    chromaTolerance: 0.28,
                  }))
                }
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Background Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Four-Column Background Tool Grid Organised by Section Headings */}
      <div className="space-y-4">
        {BACKGROUND_CATALOG.map((section) => {
          const filteredTools = section.tools.filter((t) =>
            !normalizedQuery
              ? true
              : t.name.toLowerCase().includes(normalizedQuery) ||
                t.description.toLowerCase().includes(normalizedQuery)
          );

          if (filteredTools.length === 0) return null;

          return (
            <div key={section.id} className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#7DD3FC] uppercase tracking-wider px-0.5">
                {section.title}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {filteredTools.map((tool) => {
                  const isSelected = activeBackgroundTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      title={tool.description}
                      onClick={() => {
                        onSelectBackgroundTool(isSelected ? null : tool.id);
                        if (tool.defaultConfig && selectedClip && !isAudioOnly) {
                          onUpdateBgRemoval((bg) => ({
                            ...bg,
                            ...tool.defaultConfig,
                          }));
                        }
                      }}
                      className={`group flex flex-col p-1.5 rounded-lg border text-left transition-all ${
                        isSelected
                          ? 'bg-[#0F1B2D] border-[#38BDF8] ring-1 ring-[#38BDF8]/50 shadow-sm'
                          : 'bg-[#0D121B] hover:bg-[#131B2A] border-[#1A2230] hover:border-[#38BDF8]/50'
                      }`}
                    >
                      <BackgroundGifPreview
                        toolId={tool.id}
                        categoryId={tool.categoryId}
                        gifSrc={tool.gifSrc}
                        name={tool.name}
                        isPanelVisible={isPanelVisible}
                      />
                      <span className="mt-1 text-[10px] font-semibold text-white truncate w-full px-0.5">
                        {tool.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
