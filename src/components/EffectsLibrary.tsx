import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import {
  EFFECTS_BY_ID,
  EFFECTS_CATALOG,
  EffectCategoryId,
  EffectItem,
} from '../data/effectsCatalog';
import { EffectGifPreview } from './EffectGifPreview';

interface EffectsLibraryProps {
  searchQuery: string;
  selectedEffectId: string | null;
  onSelectEffect: (effectId: string | null) => void;
  isPanelVisible: boolean;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
}

interface SearchMatch {
  effect: EffectItem;
  categoryTitle: string;
}

export const EffectsLibrary: React.FC<EffectsLibraryProps> = ({
  searchQuery,
  selectedEffectId,
  onSelectEffect,
  isPanelVisible,
  scrollContainerRef,
}) => {
  const [activeCategoryId, setActiveCategoryId] = useState<EffectCategoryId | null>(null);
  const [skipFilterInCategory, setSkipFilterInCategory] = useState(false);

  const savedMainScrollTopRef = useRef<number>(0);
  const pendingScrollActionRef = useRef<
    | { type: 'top' }
    | { type: 'restore' }
    | { type: 'locate'; effectId: string }
    | null
  >(null);
  const effectButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const prevQueryRef = useRef<string>(searchQuery);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // If the user edits the search query while inside a category, re-enable live search filtering
  useEffect(() => {
    if (prevQueryRef.current !== searchQuery) {
      prevQueryRef.current = searchQuery;
      if (skipFilterInCategory) {
        setSkipFilterInCategory(false);
      }
    }
  }, [searchQuery, skipFilterInCategory]);

  // Execute pending scroll restoration, category-top scroll, or located search-result scroll
  useLayoutEffect(() => {
    const action = pendingScrollActionRef.current;
    if (!action) return;
    pendingScrollActionRef.current = null;

    const container = scrollContainerRef?.current;
    if (action.type === 'top') {
      if (container) container.scrollTop = 0;
    } else if (action.type === 'restore') {
      if (container) container.scrollTop = savedMainScrollTopRef.current;
    } else if (action.type === 'locate') {
      const targetEl = effectButtonRefs.current[action.effectId];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (container) {
        container.scrollTop = 0;
      }
    }
  }, [activeCategoryId, scrollContainerRef, selectedEffectId]);

  const activeSection = useMemo(
    () =>
      activeCategoryId
        ? EFFECTS_CATALOG.find((section) => section.id === activeCategoryId) ?? null
        : null,
    [activeCategoryId]
  );

  // Global search across all 10 categories
  const globalEffectMatches: SearchMatch[] = useMemo(() => {
    if (!normalizedQuery) return [];
    const matches: SearchMatch[] = [];
    for (const section of EFFECTS_CATALOG) {
      for (const effect of section.effects) {
        if (
          effect.name.toLowerCase().includes(normalizedQuery) ||
          section.title.toLowerCase().includes(normalizedQuery)
        ) {
          matches.push({ effect, categoryTitle: section.title });
        }
      }
    }
    return matches;
  }, [normalizedQuery]);

  const matchingCategorySections = useMemo(() => {
    if (!normalizedQuery) return [];
    return EFFECTS_CATALOG.filter((section) =>
      section.title.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const activeCategoryEffects = useMemo(() => {
    if (!activeSection) return [];
    if (!normalizedQuery || skipFilterInCategory) {
      return activeSection.effects;
    }
    return activeSection.effects.filter((fx) =>
      fx.name.toLowerCase().includes(normalizedQuery)
    );
  }, [activeSection, normalizedQuery, skipFilterInCategory]);

  const otherCategoryMatches: SearchMatch[] = useMemo(() => {
    if (!activeSection || !normalizedQuery || skipFilterInCategory) return [];
    return globalEffectMatches.filter(
      (match) => match.effect.categoryId !== activeSection.id
    );
  }, [activeSection, normalizedQuery, skipFilterInCategory, globalEffectMatches]);

  const selectedEffect = selectedEffectId ? EFFECTS_BY_ID[selectedEffectId] ?? null : null;
  const selectedSection = selectedEffect
    ? EFFECTS_CATALOG.find((s) => s.id === selectedEffect.categoryId) ?? null
    : null;

  const handleOpenCategory = (categoryId: EffectCategoryId) => {
    if (scrollContainerRef?.current) {
      savedMainScrollTopRef.current = scrollContainerRef.current.scrollTop;
    }
    setSkipFilterInCategory(false);
    pendingScrollActionRef.current = { type: 'top' };
    setActiveCategoryId(categoryId);
  };

  const handleBackToLibrary = () => {
    setSkipFilterInCategory(false);
    pendingScrollActionRef.current = { type: 'restore' };
    setActiveCategoryId(null);
  };

  const handleSelectSearchResult = (effect: EffectItem) => {
    if (activeCategoryId === null && scrollContainerRef?.current) {
      savedMainScrollTopRef.current = scrollContainerRef.current.scrollTop;
    }
    onSelectEffect(effect.id);
    setSkipFilterInCategory(true);
    pendingScrollActionRef.current = { type: 'locate', effectId: effect.id };
    setActiveCategoryId(effect.categoryId);
  };

  return (
    <div className="space-y-2.5">
      {/* Selected effect status strip (honest preview selection without interrupting workspace) */}
      {selectedEffect && (
        <div className="flex items-center justify-between gap-3 py-1.5 px-3 rounded-md bg-[#0B111B] border border-[#1E2A3D]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-white font-medium truncate">
              <span className="truncate">{selectedEffect.name}</span>
              {selectedSection && (
                <>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-[11px] text-[#7DD3FC] truncate">
                    {selectedSection.title}
                  </span>
                </>
              )}
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              Visual preview selected. Timeline effect rendering is not active in this frontend preview.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectEffect(null)}
            className="text-[11px] text-slate-400 hover:text-white whitespace-nowrap shrink-0 px-2 py-1"
          >
            Clear
          </button>
        </div>
      )}

      {/* VIEW 1: MAIN EFFECTS LIBRARY (Text-based navigation for 10 categories or cross-category search results) */}
      {activeSection === null ? (
        normalizedQuery === '' ? (
          <nav
            aria-label="Effect Categories"
            className="divide-y divide-[#151D2B] border-y border-[#151D2B]"
          >
            {EFFECTS_CATALOG.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => handleOpenCategory(section.id)}
                className="w-full flex items-center justify-between py-1.5 px-2 text-left hover:bg-[#0E1522] transition-colors group focus-visible:outline-none focus-visible:bg-[#0F1828]"
              >
                <span className="text-[13px] font-medium text-slate-100 group-hover:text-[#7DD3FC] transition-colors truncate min-w-0 pr-3">
                  {section.title}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {section.effects.length}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#38BDF8] transition-colors" />
                </div>
              </button>
            ))}
          </nav>
        ) : (
          <div className="space-y-3">
            {matchingCategorySections.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-slate-400">
                  Matching Categories
                </div>
                <div className="divide-y divide-[#151D2B] border-y border-[#151D2B]">
                  {matchingCategorySections.map((section) => (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => handleOpenCategory(section.id)}
                      className="w-full flex items-center justify-between py-1.5 px-2 text-left hover:bg-[#0E1522] transition-colors group"
                    >
                      <span className="text-xs font-medium text-slate-100 group-hover:text-[#7DD3FC] truncate">
                        {section.title}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {section.effects.length}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#38BDF8]" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Search Results
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {globalEffectMatches.length} effects
                </span>
              </div>

              {globalEffectMatches.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-xs text-slate-400">
                    No effects match &ldquo;{searchQuery.trim()}&rdquo;.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-1.5 w-full">
                  {globalEffectMatches.map(({ effect, categoryTitle }) => {
                    const isSelected = selectedEffectId === effect.id;
                    return (
                      <button
                        key={`${effect.categoryId}-${effect.id}`}
                        type="button"
                        onClick={() => handleSelectSearchResult(effect)}
                        title={`${effect.name} (${categoryTitle})`}
                        className={`group flex flex-col w-full p-1 rounded-md border text-left transition-colors min-w-0 overflow-hidden focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8] ${
                          isSelected
                            ? 'bg-[#0F1B2D] border-[#38BDF8] ring-1 ring-[#38BDF8]/40'
                            : 'bg-[#0D121B] hover:bg-[#131B2A] border-[#1A2230] hover:border-[#38BDF8]/50'
                        }`}
                      >
                        <EffectGifPreview
                          effectId={effect.id}
                          categoryId={effect.categoryId}
                          gifSrc={effect.gifSrc}
                          name={effect.name}
                          isPanelVisible={isPanelVisible}
                        />
                        <span
                          className={`mt-1.5 text-[11px] font-medium leading-tight truncate w-full px-0.5 ${
                            isSelected ? 'text-[#BAE6FD]' : 'text-slate-100'
                          }`}
                        >
                          {effect.name}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate w-full px-0.5 mt-0.5">
                          {categoryTitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )
      ) : (
        /* VIEW 2: DEDICATED INDIVIDUAL CATEGORY VIEW */
        <section
          aria-labelledby={`category-heading-${activeSection.id}`}
          className="space-y-2.5"
        >
          {/* Clear Back Navigation + Visible Category Heading above effects */}
          <div className="space-y-1 pb-2 border-b border-[#161C27]">
            <button
              type="button"
              onClick={handleBackToLibrary}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7DD3FC] hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Back to Effects Library</span>
            </button>

            <div className="flex items-baseline justify-between gap-3">
              <h2
                id={`category-heading-${activeSection.id}`}
                className="text-sm font-semibold text-white tracking-tight"
              >
                {activeSection.title}
              </h2>
              <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                {activeCategoryEffects.length} effects
              </span>
            </div>
          </div>

          {/* Responsive horizontal GIF grid (~6-7 per row on wider panels, wrapping naturally) */}
          {activeCategoryEffects.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-xs text-slate-400">
                No effects in {activeSection.title} match &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-1.5 w-full">
              {activeCategoryEffects.map((effect) => {
                const isSelected = selectedEffectId === effect.id;
                return (
                  <button
                    key={effect.id}
                    ref={(el) => {
                      effectButtonRefs.current[effect.id] = el;
                    }}
                    type="button"
                    onClick={() =>
                      onSelectEffect(isSelected ? null : effect.id)
                    }
                    title={effect.name}
                    className={`group flex flex-col w-full p-1 rounded-md border text-left transition-colors min-w-0 overflow-hidden focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8] ${
                      isSelected
                        ? 'bg-[#0F1B2D] border-[#38BDF8] ring-1 ring-[#38BDF8]/50'
                        : 'bg-[#0D121B] hover:bg-[#131B2A] border-[#1A2230] hover:border-[#38BDF8]/50'
                    }`}
                  >
                    <EffectGifPreview
                      effectId={effect.id}
                      categoryId={effect.categoryId}
                      gifSrc={effect.gifSrc}
                      name={effect.name}
                      isPanelVisible={isPanelVisible}
                    />
                    <span
                      className={`mt-1.5 text-[11px] font-medium leading-tight truncate w-full px-0.5 ${
                        isSelected ? 'text-[#BAE6FD]' : 'text-slate-200'
                      }`}
                    >
                      {effect.name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Cross-category matches when searching while inside an individual category */}
          {otherCategoryMatches.length > 0 && (
            <div className="pt-2.5 border-t border-[#161C27] space-y-1.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Matches in Other Categories
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {otherCategoryMatches.length}
                </span>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-1.5 w-full">
                {otherCategoryMatches.map(({ effect, categoryTitle }) => {
                  const isSelected = selectedEffectId === effect.id;
                  return (
                    <button
                      key={`other-${effect.categoryId}-${effect.id}`}
                      type="button"
                      onClick={() => handleSelectSearchResult(effect)}
                      title={`${effect.name} (${categoryTitle})`}
                      className={`group flex flex-col w-full p-1 rounded-md border text-left transition-colors min-w-0 overflow-hidden focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8] ${
                        isSelected
                          ? 'bg-[#0F1B2D] border-[#38BDF8] ring-1 ring-[#38BDF8]/40'
                          : 'bg-[#0D121B] hover:bg-[#131B2A] border-[#1A2230] hover:border-[#38BDF8]/50'
                      }`}
                    >
                      <EffectGifPreview
                        effectId={effect.id}
                        categoryId={effect.categoryId}
                        gifSrc={effect.gifSrc}
                        name={effect.name}
                        isPanelVisible={isPanelVisible}
                      />
                      <span
                        className={`mt-1.5 text-[11px] font-medium leading-tight truncate w-full px-0.5 ${
                          isSelected ? 'text-[#BAE6FD]' : 'text-slate-100'
                        }`}
                      >
                        {effect.name}
                      </span>
                      <span className="text-[10px] text-slate-400 truncate w-full px-0.5 mt-0.5">
                        {categoryTitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
