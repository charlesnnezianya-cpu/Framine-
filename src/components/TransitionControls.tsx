import React, { useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { TRANSITIONS_BY_ID } from '../data/transitionsCatalog';
import { BoundaryTransitionData } from './TransitionPopup';

interface TransitionControlsProps {
  boundaryKey: string;
  leftClipName: string;
  rightClipName: string;
  transitionData: BoundaryTransitionData;
  onUpdateTransition: (boundaryKey: string, updater: (t: BoundaryTransitionData) => BoundaryTransitionData) => void;
  onRemoveTransition: (boundaryKey: string) => void;
  onOpenPopup: () => void;
}

export const TransitionControls: React.FC<TransitionControlsProps> = ({
  boundaryKey,
  leftClipName,
  rightClipName,
  transitionData,
  onUpdateTransition,
  onRemoveTransition,
  onOpenPopup,
}) => {
  const transitionInfo = TRANSITIONS_BY_ID[transitionData.transitionId];

  return (
    <div className="space-y-3">
      {/* Active Transition Info & Replace Button */}
      <div className="py-2.5 px-3 rounded-lg bg-[#0B111B] border border-[#1E2A3D] space-y-2.5">
        <div className="flex items-center justify-between gap-3 border-b border-[#161E2D] pb-2">
          <div className="min-w-0">
            <div className="text-[10px] text-[#38BDF8] font-mono truncate">
              {leftClipName} ⇄ {rightClipName}
            </div>
            <h3 className="text-xs font-semibold text-white truncate mt-0.5">
              {transitionInfo?.name ?? transitionData.transitionId}
            </h3>
          </div>
          <button
            type="button"
            onClick={onOpenPopup}
            className="text-[11px] text-[#7DD3FC] hover:text-white whitespace-nowrap shrink-0 px-2.5 py-1 rounded bg-[#131B2A] border border-[#1E2B40] transition-colors"
          >
            Replace Transition
          </button>
        </div>

        {/* Transition Parameter Controls */}
        <div className="space-y-2.5 pt-0.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300">Transition Duration</span>
              <span className="font-mono text-[#38BDF8]">
                {transitionData.duration.toFixed(1)}s
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={3.0}
              step={0.1}
              value={transitionData.duration}
              onChange={(e) =>
                onUpdateTransition(boundaryKey, (t) => ({
                  ...t,
                  duration: Number(e.target.value),
                }))
              }
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300">Transition Intensity</span>
              <span className="font-mono text-[#38BDF8]">
                {transitionData.intensity ?? 75}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={1}
              value={transitionData.intensity ?? 75}
              onChange={(e) =>
                onUpdateTransition(boundaryKey, (t) => ({
                  ...t,
                  intensity: Number(e.target.value),
                }))
              }
              className="w-full studio-slider"
            />
          </div>

          {/* Direction Controls (for slide, wipe, push, zoom, pan) */}
          <div className="space-y-1 pt-1 border-t border-[#161E2D]">
            <div className="text-[11px] text-slate-300">Direction</div>
            <div className="grid grid-cols-4 gap-1">
              {(['left', 'right', 'up', 'down'] as const).map((dir) => {
                const isActive = (transitionData.direction ?? 'left') === dir;
                return (
                  <button
                    key={dir}
                    type="button"
                    onClick={() =>
                      onUpdateTransition(boundaryKey, (t) => ({
                        ...t,
                        direction: dir,
                      }))
                    }
                    className={`py-1 rounded text-[10px] font-medium capitalize border transition-all ${
                      isActive
                        ? 'bg-[#1D2B42] text-[#7DD3FC] border-[#38BDF8]'
                        : 'bg-[#0E131C] text-slate-400 hover:text-white border-[#1A2230]'
                    }`}
                  >
                    {dir}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Easing Options */}
          <div className="space-y-1 pt-1 border-t border-[#161E2D]">
            <div className="text-[11px] text-slate-300">Motion Curve / Easing</div>
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'linear', label: 'Linear' },
                  { id: 'ease-in', label: 'Ease In' },
                  { id: 'ease-out', label: 'Ease Out' },
                  { id: 'ease-in-out', label: 'Ease In-Out' },
                ] as const
              ).map((ease) => {
                const isActive = (transitionData.easing ?? 'ease-in-out') === ease.id;
                return (
                  <button
                    key={ease.id}
                    type="button"
                    onClick={() =>
                      onUpdateTransition(boundaryKey, (t) => ({
                        ...t,
                        easing: ease.id,
                      }))
                    }
                    className={`py-1 rounded text-[10px] font-medium border transition-all ${
                      isActive
                        ? 'bg-[#1D2B42] text-[#7DD3FC] border-[#38BDF8]'
                        : 'bg-[#0E131C] text-slate-400 hover:text-white border-[#1A2230]'
                    }`}
                  >
                    {ease.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-[#161E2D]">
            <button
              type="button"
              onClick={() => onRemoveTransition(boundaryKey)}
              className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:text-white transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Remove Transition</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
