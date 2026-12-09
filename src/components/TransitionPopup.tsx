import React, { useMemo, useState } from 'react';
import { Search, X, RotateCcw, Trash2 } from 'lucide-react';
import {
  TRANSITION_CATALOG,
  TRANSITIONS_BY_ID,
  TransitionCategoryId,
  TransitionItem,
} from '../data/transitionsCatalog';
import { TransitionGifPreview } from './TransitionGifPreview';

export interface BoundaryTransitionData {
  transitionId: string;
  duration: number; // seconds, default 1.0
  intensity?: number; // 0 to 100
  direction?: 'left' | 'right' | 'up' | 'down';
  easing?: string;
}

interface TransitionPopupProps {
  boundaryKey: string; // e.g. `${trackId}:${clipId1}:${clipId2}`
  trackId: string;
  leftClipName: string;
  rightClipName: string;
  existingTransition?: BoundaryTransitionData;
  onApplyTransition: (boundaryKey: string, transition: BoundaryTransitionData) => void;
  onRemoveTransition: (boundaryKey: string) => void;
  onClose: () => void;
  anchorRect?: DOMRect | null;
}

export const TransitionPopup: React.FC<TransitionPopupProps> = ({
  boundaryKey,
  leftClipName,
  rightClipName,
  existingTransition,
  onApplyTransition,
  onRemoveTransition,
  onClose,
  anchorRect,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState<TransitionCategoryId>('cinematic');

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const activeSection = TRANSITION_CATALOG.find((s) => s.id === activeCategoryId) ?? TRANSITION_CATALOG[0];

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    const matches: TransitionItem[] = [];
    for (const sec of TRANSITION_CATALOG) {
      for (const t of sec.transitions) {
        if (
          t.name.toLowerCase().includes(normalizedQuery) ||
          sec.title.toLowerCase().includes(normalizedQuery)
        ) {
          matches.push(t);
        }
      }
    }
    return matches;
  }, [normalizedQuery]);

  const displayedTransitions = useMemo(() => {
    if (normalizedQuery) return searchResults;
    return activeSection.transitions;
  }, [normalizedQuery, searchResults, activeSection]);

  const currentTransitionItem = existingTransition
    ? TRANSITIONS_BY_ID[existingTransition.transitionId] ?? null
    : null;

  const popupStyle: React.CSSProperties = anchorRect
    ? {
        position: 'fixed',
        left: `${Math.max(16, Math.min((typeof window !== 'undefined' ? window.innerWidth : 1200) - 480, anchorRect.left + anchorRect.width / 2 - 230))}px`,
        ...(anchorRect.top < 360
          ? {
              top: `${Math.min((typeof window !== 'undefined' ? window.innerHeight : 800) - 380, anchorRect.bottom + 8)}px`,
              maxHeight: `${Math.max(260, (typeof window !== 'undefined' ? window.innerHeight : 800) - anchorRect.bottom - 24)}px`,
            }
          : {
              bottom: `${Math.max(16, (typeof window !== 'undefined' ? window.innerHeight : 800) - anchorRect.top + 8)}px`,
              maxHeight: `${Math.max(260, anchorRect.top - 24)}px`,
            }),
        zIndex: 9999,
      }
    : {};

  return (
    <>
      <div
        className="fixed inset-0 z-[9990] bg-black/30"
        onClick={onClose}
      />
      <div
        style={popupStyle}
        className={`${
          anchorRect ? 'fixed' : 'absolute bottom-full left-1/2 -translate-x-1/2 mb-3'
        } w-[460px] max-w-[92vw] bg-[#0A0E17] border border-[#1E2B40] rounded-xl shadow-2xl z-[9999] overflow-hidden flex flex-col select-none animate-in fade-in zoom-in-95 duration-150`}
      >
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#162030] bg-[#070A10]">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">
            Transition: <span className="text-[#38BDF8]">{leftClipName}</span> ⇄ <span className="text-[#38BDF8]">{rightClipName}</span>
          </div>
          {currentTransitionItem && (
            <div className="text-[10px] text-emerald-400 mt-0.5">
              Active: {currentTransitionItem.name} ({existingTransition?.duration ?? 1.0}s)
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {existingTransition && (
            <button
              type="button"
              onClick={() => {
                onRemoveTransition(boundaryKey);
                onClose();
              }}
              title="Remove Transition"
              className="p-1 rounded text-rose-400 hover:text-white hover:bg-rose-500/20 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#162030] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="px-3.5 pt-2.5 pb-2 bg-[#090D15] border-b border-[#162030]">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search 74 cinematic transitions..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#05070B] border border-[#1A2434] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#38BDF8]"
          />
        </div>
      </div>

      {/* Categories Bar */}
      {!normalizedQuery && (
        <div className="flex items-center gap-1 overflow-x-auto px-3 py-2 bg-[#080B12] border-b border-[#162030] scrollbar-none">
          {TRANSITION_CATALOG.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategoryId(cat.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                activeCategoryId === cat.id
                  ? 'bg-[#1D2B42] text-[#7DD3FC] border border-[#38BDF8]/40 shadow-sm'
                  : 'bg-[#0D121C] text-slate-400 hover:text-white border border-[#162030]'
              }`}
            >
              {cat.title}
            </button>
          ))}
        </div>
      )}

      {/* Transition Grid */}
      <div className="p-3 max-h-[280px] overflow-y-auto space-y-2">
        {displayedTransitions.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No transitions match &ldquo;{searchQuery}&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {displayedTransitions.map((t) => {
              const isSelected = existingTransition?.transitionId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onApplyTransition(boundaryKey, {
                      transitionId: t.id,
                      duration: existingTransition?.duration ?? 1.0,
                      intensity: existingTransition?.intensity ?? 75,
                    });
                    onClose();
                  }}
                  title={t.name}
                  className={`group flex flex-col p-1.5 rounded-lg border text-left transition-all ${
                    isSelected
                      ? 'bg-[#0F1B2D] border-[#38BDF8] ring-1 ring-[#38BDF8]/50 shadow-sm'
                      : 'bg-[#0D121B] hover:bg-[#131B2A] border-[#1A2230] hover:border-[#38BDF8]/50'
                  }`}
                >
                  <TransitionGifPreview
                    transitionId={t.id}
                    categoryId={t.categoryId}
                    gifSrc={t.gifSrc}
                    name={t.name}
                    isPopupVisible={true}
                  />
                  <span className="mt-1.5 text-[11px] font-semibold text-white truncate w-full px-0.5">
                    {t.name}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  </>
);
};
