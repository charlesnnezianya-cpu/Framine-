import React, { useState } from 'react';
import { RotateCcw, Zap, Sparkles } from 'lucide-react';
import {
  ENHANCE_TOOLS_CATALOG,
  EnhanceToolItem,
} from '../data/enhanceCatalog';
import { TimelineClip } from '../types/studio';
import { EnhanceGifPreview } from './EnhanceGifPreview';
import { ToolGifGrid, toolGifCardClassName } from './ToolGifGrid';

interface EnhancePanelProps {
  searchQuery: string;
  selectedClip: TimelineClip | null;
  isAudioOnly: boolean;
  activeEnhanceTool: string | null;
  onSelectEnhanceTool: (toolId: string | null) => void;
  compareEnabled: boolean;
  onToggleCompare: () => void;
  onOpenEnhanceStudio?: () => void;
  isPanelVisible: boolean;
}

export const EnhancePanel: React.FC<EnhancePanelProps> = ({
  searchQuery,
  selectedClip,
  isAudioOnly,
  activeEnhanceTool,
  onSelectEnhanceTool,
  compareEnabled,
  onToggleCompare,
  onOpenEnhanceStudio,
  isPanelVisible,
}) => {
  const [strength, setStrength] = useState<number>(75);
  const [detailRecovery, setDetailRecovery] = useState<number>(65);
  const [resolutionTarget, setResolutionTarget] = useState<'1080p' | '2k' | '4k'>('4k');
  const [fpsTarget, setFpsTarget] = useState<'30' | '60' | '120'>('60');

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const selectedTool: EnhanceToolItem | null = activeEnhanceTool
    ? ENHANCE_TOOLS_CATALOG.find((t) => t.id === activeEnhanceTool) ?? null
    : null;

  const filteredTools = ENHANCE_TOOLS_CATALOG.filter((t) =>
    !normalizedQuery
      ? true
      : t.name.toLowerCase().includes(normalizedQuery) ||
        t.description.toLowerCase().includes(normalizedQuery)
  );

  return (
    <div className="space-y-3">
      {/* Selected Tool Controls Header / Strip */}
      {selectedTool && (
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
              onClick={() => onSelectEnhanceTool(null)}
              className="text-[11px] text-slate-400 hover:text-white whitespace-nowrap shrink-0 px-2 py-1 rounded bg-[#131B2A] border border-[#1E2B40]"
            >
              Back to Grid
            </button>
          </div>

          {/* Contextual Tool Controls */}
          <div className="space-y-2.5 pt-0.5">
            {selectedTool.id === 'ultra-ai-4k-upscale' && (
              <div className="space-y-2">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-300">Target Resolution</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['1080p', '2k', '4k'] as const).map((res) => (
                      <button
                        key={res}
                        type="button"
                        onClick={() => setResolutionTarget(res)}
                        className={`py-1.5 rounded text-xs font-semibold uppercase border transition-colors ${
                          resolutionTarget === res
                            ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-[#7DD3FC]'
                            : 'bg-[#121926] border-[#1F2B3E] text-slate-300 hover:text-white'
                        }`}
                      >
                        {res}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">Upscale Enhancement Strength</span>
                    <span className="font-mono text-[#38BDF8]">{strength}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={strength}
                    onChange={(e) => setStrength(Number(e.target.value))}
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            )}

            {selectedTool.id === 'frame-interpolation' && (
              <div className="space-y-2">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-300">Target Frame Rate</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['30', '60', '120'] as const).map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        onClick={() => setFpsTarget(fps)}
                        className={`py-1.5 rounded text-xs font-semibold border transition-colors ${
                          fpsTarget === fps
                            ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-[#7DD3FC]'
                            : 'bg-[#121926] border-[#1F2B3E] text-slate-300 hover:text-white'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">Detail Recovery</span>
                <span className="font-mono text-[#38BDF8]">{detailRecovery}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={detailRecovery}
                onChange={(e) => setDetailRecovery(Number(e.target.value))}
                className="w-full studio-slider"
              />
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-[#161E2D]">
              <button
                type="button"
                onClick={onToggleCompare}
                className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded border transition-colors ${
                  compareEnabled
                    ? 'bg-[#1D9BF0]/20 border-[#38BDF8] text-[#7DD3FC]'
                    : 'bg-[#121926] border-[#1F2B3E] text-slate-300 hover:text-white'
                }`}
              >
                <Zap className="w-3 h-3 text-[#38BDF8]" />
                <span>{compareEnabled ? 'Before / After Active' : 'Enable Before / After Split'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStrength(75);
                  setDetailRecovery(65);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>

            {onOpenEnhanceStudio && selectedClip && (
              <div className="pt-2 border-t border-[#161E2D] flex justify-end">
                <button
                  type="button"
                  onClick={onOpenEnhanceStudio}
                  className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-xs font-semibold transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Launch Enhancement Studio
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Four-Column Enhance Tool Grid */}
      <div className="space-y-2">
        <ToolGifGrid>
          {filteredTools.map((tool) => {
            const isSelected = activeEnhanceTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                title={tool.description}
                onClick={() => onSelectEnhanceTool(isSelected ? null : tool.id)}
                className={toolGifCardClassName(isSelected)}
              >
                <EnhanceGifPreview
                  toolId={tool.id}
                  gifSrc={tool.gifSrc}
                  name={tool.name}
                  isPanelVisible={isPanelVisible}
                />
                <span className="mt-1.5 text-[11px] font-medium leading-tight text-white truncate w-full px-0.5">
                  {tool.name}
                </span>
              </button>
            );
          })}
        </ToolGifGrid>
      </div>
    </div>
  );
};
