import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, RotateCcw } from 'lucide-react';
import {
  FILTERS_BY_ID,
  FILTERS_CATALOG,
  FilterCategoryId,
  FilterItem,
} from '../data/filtersCatalog';
import { BUILT_IN_COLOR_PRESETS } from '../utils/presets';
import { ColorAdjustments, TimelineClip } from '../types/studio';
import { FilterGifPreview } from './FilterGifPreview';
import { ToolGifGrid, toolGifCardClassName } from './ToolGifGrid';

interface FiltersLibraryProps {
  searchQuery: string;
  selectedClip: TimelineClip | null;
  isAudioOnly: boolean;
  onPatchAdjustments: (patch: Partial<ColorAdjustments>, recordHistory?: boolean) => void;
  onApplyToAllClips?: (patch: Partial<ColorAdjustments>) => void;
  eligibleClipCount?: number;
  isPanelVisible: boolean;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
}

interface SearchMatch {
  filter: FilterItem;
  categoryTitle: string;
}

export const FiltersLibrary: React.FC<FiltersLibraryProps> = ({
  searchQuery,
  selectedClip,
  isAudioOnly,
  onPatchAdjustments,
  onApplyToAllClips,
  eligibleClipCount = 0,
  isPanelVisible,
  scrollContainerRef,
}) => {
  const [activeCategoryId, setActiveCategoryId] = useState<FilterCategoryId | null>(null);
  const [skipFilterInCategory, setSkipFilterInCategory] = useState(false);
  const [noClipNotice, setNoClipNotice] = useState(false);
  const [showApplyAllConfirm, setShowApplyAllConfirm] = useState(false);

  const savedMainScrollTopRef = useRef<number>(0);
  const pendingScrollActionRef = useRef<
    | { type: 'top' }
    | { type: 'restore' }
    | { type: 'locate'; filterId: string }
    | null
  >(null);
  const filterButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const prevQueryRef = useRef<string>(searchQuery);
  const intensityDragRecordedRef = useRef(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  useEffect(() => {
    if (selectedClip && !isAudioOnly && noClipNotice) {
      setNoClipNotice(false);
    }
  }, [selectedClip, isAudioOnly, noClipNotice]);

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
      const targetEl = filterButtonRefs.current[action.filterId];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (container) {
        container.scrollTop = 0;
      }
    }
  }, [activeCategoryId, scrollContainerRef, selectedClip?.adjustments.presetId]);

  const activeSection = useMemo(
    () =>
      activeCategoryId
        ? FILTERS_CATALOG.find((section) => section.id === activeCategoryId) ?? null
        : null,
    [activeCategoryId]
  );

  // Global search across all 6 categories & 79 filters
  const globalFilterMatches: SearchMatch[] = useMemo(() => {
    if (!normalizedQuery) return [];
    const matches: SearchMatch[] = [];
    for (const section of FILTERS_CATALOG) {
      for (const filter of section.filters) {
        if (
          filter.name.toLowerCase().includes(normalizedQuery) ||
          section.title.toLowerCase().includes(normalizedQuery)
        ) {
          matches.push({ filter, categoryTitle: section.title });
        }
      }
    }
    return matches;
  }, [normalizedQuery]);

  const matchingCategorySections = useMemo(() => {
    if (!normalizedQuery) return [];
    return FILTERS_CATALOG.filter((section) =>
      section.title.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const activeCategoryFilters = useMemo(() => {
    if (!activeSection) return [];
    if (!normalizedQuery || skipFilterInCategory) {
      return activeSection.filters;
    }
    return activeSection.filters.filter((flt) =>
      flt.name.toLowerCase().includes(normalizedQuery)
    );
  }, [activeSection, normalizedQuery, skipFilterInCategory]);

  const otherCategoryMatches: SearchMatch[] = useMemo(() => {
    if (!activeSection || !normalizedQuery || skipFilterInCategory) return [];
    return globalFilterMatches.filter(
      (match) => match.filter.categoryId !== activeSection.id
    );
  }, [activeSection, normalizedQuery, skipFilterInCategory, globalFilterMatches]);

  const activePresetId = selectedClip?.adjustments.presetId ?? 'none';
  const activeFilterIntensity = selectedClip?.adjustments.filterIntensity ?? 100;

  const activeFilterItem =
    activePresetId !== 'none' ? FILTERS_BY_ID[activePresetId] ?? null : null;
  const legacyPreset =
    activePresetId !== 'none' && !activeFilterItem
      ? BUILT_IN_COLOR_PRESETS.find((p) => p.id === activePresetId) ?? null
      : null;

  const activeFilterSection = activeFilterItem
    ? FILTERS_CATALOG.find((s) => s.id === activeFilterItem.categoryId) ?? null
    : null;

  const hasActiveFilter = activePresetId !== 'none' && (activeFilterItem !== null || legacyPreset !== null);

  const handleOpenCategory = (categoryId: FilterCategoryId) => {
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

  const applyFilterSelection = (filterId: string, allowToggleOff = true) => {
    if (!selectedClip || isAudioOnly) {
      setNoClipNotice(true);
      return;
    }
    setNoClipNotice(false);
    if (allowToggleOff && activePresetId === filterId) {
      onPatchAdjustments({ presetId: 'none', filterIntensity: 100 }, true);
      return;
    }
    onPatchAdjustments(
      {
        presetId: filterId,
        filterIntensity:
          activePresetId === 'none'
            ? 100
            : selectedClip.adjustments.filterIntensity ?? 100,
      },
      true
    );
  };

  const handleSelectSearchResult = (filter: FilterItem) => {
    if (activeCategoryId === null && scrollContainerRef?.current) {
      savedMainScrollTopRef.current = scrollContainerRef.current.scrollTop;
    }
    applyFilterSelection(filter.id, false);
    setSkipFilterInCategory(true);
    pendingScrollActionRef.current = { type: 'locate', filterId: filter.id };
    setActiveCategoryId(filter.categoryId);
  };

  const handleResetFilter = () => {
    if (!selectedClip) return;
    onPatchAdjustments({ presetId: 'none', filterIntensity: 100 }, true);
  };

  return (
    <div className="space-y-2.5">
      {/* Notice when user clicks a filter without an active visual clip */}
      {noClipNotice && (!selectedClip || isAudioOnly) && (
        <div className="flex items-center justify-between gap-2 py-1.5 px-3 rounded-md bg-[#0B111B] border border-[#1E2A3D]">
          <p className="text-[11px] text-slate-300">
            Select a video or image clip on the timeline to apply filters.
          </p>
          <button
            type="button"
            onClick={() => setNoClipNotice(false)}
            className="text-[11px] text-slate-400 hover:text-white whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Active filter strip with live Intensity slider & Reset Filter button */}
      {selectedClip && !isAudioOnly && hasActiveFilter && (
        <div className="py-2 px-3 rounded-md bg-[#0B111B] border border-[#1E2A3D] space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex items-center gap-2 text-xs text-white font-medium truncate">
              <span className="truncate">
                {activeFilterItem?.name ?? legacyPreset?.name ?? activePresetId}
              </span>
              {activeFilterSection && (
                <>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-[11px] text-[#7DD3FC] truncate">
                    {activeFilterSection.title}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onApplyToAllClips && eligibleClipCount > 1 && (
                <button
                  type="button"
                  onClick={() => setShowApplyAllConfirm((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#38BDF8] hover:text-[#7DD3FC] whitespace-nowrap px-2 py-0.5 rounded bg-[#101E30] hover:bg-[#142640] border border-[#1E395E] transition-colors"
                >
                  Apply to All ({eligibleClipCount})
                </button>
              )}
              <button
                type="button"
                onClick={handleResetFilter}
                className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white whitespace-nowrap px-2 py-0.5 rounded bg-[#111927] hover:bg-[#192438] border border-[#1F2C42] transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Filter</span>
              </button>
            </div>
          </div>

          {showApplyAllConfirm && (
            <div className="p-2 rounded bg-[#070D18] border border-[#1D3558] space-y-1.5">
              <p className="text-[11px] text-slate-200">
                Apply this filter to all {eligibleClipCount} video & image clips across all visual tracks?
              </p>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowApplyAllConfirm(false)}
                  className="px-2 py-0.5 rounded text-[10px] text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApplyToAllClips?.({
                      presetId: activePresetId,
                      filterIntensity: activeFilterIntensity,
                    });
                    setShowApplyAllConfirm(false);
                  }}
                  className="px-2.5 py-0.5 rounded text-[10px] bg-[#1D9BF0] text-black font-semibold hover:bg-[#38BDF8]"
                >
                  Confirm Apply to All
                </button>
              </div>
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300 font-medium">Intensity</span>
              <span className="font-mono text-[#38BDF8] tabular-nums">
                {activeFilterIntensity}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Filter Intensity"
              min={0}
              max={100}
              step={1}
              value={activeFilterIntensity}
              onPointerDown={() => {
                intensityDragRecordedRef.current = false;
              }}
              onPointerUp={() => {
                intensityDragRecordedRef.current = false;
              }}
              onChange={(e) => {
                const val = Number(e.target.value);
                const shouldRecord = !intensityDragRecordedRef.current;
                intensityDragRecordedRef.current = true;
                onPatchAdjustments({ filterIntensity: val }, shouldRecord);
              }}
              className="w-full studio-slider"
            />
          </div>
        </div>
      )}

      {/* VIEW 1: MAIN FILTERS LIBRARY (Text-based navigation for 6 categories or cross-category search results) */}
      {activeSection === null ? (
        normalizedQuery === '' ? (
          <nav
            aria-label="Filter Categories"
            className="divide-y divide-[#151D2B] border-y border-[#151D2B]"
          >
            {FILTERS_CATALOG.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => handleOpenCategory(section.id)}
                className="w-full flex items-center justify-between py-1.5 px-2 text-left hover:bg-[#0E1522] transition-colors group focus-visible:outline-none focus-visible:bg-[#0F1828]"
              >
                <span className="text-[13px] font-medium text-slate-100 group-hover:text-[#7DD3FC] transition-colors truncate min-w-0 pr-3">
                  {section.title}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#38BDF8] transition-colors shrink-0" />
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
                      <span className="text-xs font-medium text-slate-100 group-hover:text-[#7DD3FC] truncate pr-3">
                        {section.title}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#38BDF8] shrink-0" />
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
              </div>

              {globalFilterMatches.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-xs text-slate-400">
                    No filters match &ldquo;{searchQuery.trim()}&rdquo;.
                  </p>
                </div>
              ) : (
                <ToolGifGrid>
                  {globalFilterMatches.map(({ filter, categoryTitle }) => {
                    const isSelected = activePresetId === filter.id;
                    return (
                      <button
                        key={`${filter.categoryId}-${filter.id}`}
                        type="button"
                        onClick={() => handleSelectSearchResult(filter)}
                        title={`${filter.name} (${categoryTitle})`}
                        className={toolGifCardClassName(isSelected)}
                      >
                        <FilterGifPreview
                          filterId={filter.id}
                          categoryId={filter.categoryId}
                          gifSrc={filter.gifSrc}
                          name={filter.name}
                          isPanelVisible={isPanelVisible}
                        />
                        <span
                          className={`mt-1.5 text-[11px] font-medium leading-tight truncate w-full px-0.5 ${
                            isSelected ? 'text-[#BAE6FD]' : 'text-slate-100'
                          }`}
                        >
                          {filter.name}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate w-full px-0.5 mt-0.5">
                          {categoryTitle}
                        </span>
                      </button>
                    );
                  })}
                </ToolGifGrid>
              )}
            </div>
          </div>
        )
      ) : (
        /* VIEW 2: DEDICATED INDIVIDUAL CATEGORY VIEW */
        <section
          aria-labelledby={`filter-category-heading-${activeSection.id}`}
          className="space-y-2.5"
        >
          {/* Clear Back Navigation + Visible Category Heading */}
          <div className="space-y-1 pb-2 border-b border-[#161C27]">
            <button
              type="button"
              onClick={handleBackToLibrary}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7DD3FC] hover:text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Back to Filters Library</span>
            </button>

            <div className="flex items-baseline justify-between gap-3">
              <h2
                id={`filter-category-heading-${activeSection.id}`}
                className="text-sm font-semibold text-white tracking-tight"
              >
                {activeSection.title}
              </h2>
            </div>
          </div>

          {/* Four-column animated GIF grid for individual filters */}
          {activeCategoryFilters.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-xs text-slate-400">
                No filters in {activeSection.title} match &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
            </div>
          ) : (
            <ToolGifGrid>
              {activeCategoryFilters.map((filter) => {
                const isSelected = activePresetId === filter.id;
                return (
                  <button
                    key={filter.id}
                    ref={(el) => {
                      filterButtonRefs.current[filter.id] = el;
                    }}
                    type="button"
                    onClick={() => applyFilterSelection(filter.id, true)}
                    title={filter.name}
                    className={toolGifCardClassName(isSelected)}
                  >
                    <FilterGifPreview
                      filterId={filter.id}
                      categoryId={filter.categoryId}
                      gifSrc={filter.gifSrc}
                      name={filter.name}
                      isPanelVisible={isPanelVisible}
                    />
                    <span
                      className={`mt-1.5 text-[11px] font-medium leading-tight truncate w-full px-0.5 ${
                        isSelected ? 'text-[#BAE6FD]' : 'text-slate-200'
                      }`}
                    >
                      {filter.name}
                    </span>
                  </button>
                );
              })}
            </ToolGifGrid>
          )}

          {/* Cross-category matches when searching while inside an individual category */}
          {otherCategoryMatches.length > 0 && (
            <div className="pt-2.5 border-t border-[#161C27] space-y-1.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Matches in Other Categories
                </span>
              </div>
              <ToolGifGrid>
                {otherCategoryMatches.map(({ filter, categoryTitle }) => {
                  const isSelected = activePresetId === filter.id;
                  return (
                    <button
                      key={`other-${filter.categoryId}-${filter.id}`}
                      type="button"
                      onClick={() => handleSelectSearchResult(filter)}
                      title={`${filter.name} (${categoryTitle})`}
                      className={toolGifCardClassName(isSelected)}
                    >
                      <FilterGifPreview
                        filterId={filter.id}
                        categoryId={filter.categoryId}
                        gifSrc={filter.gifSrc}
                        name={filter.name}
                        isPanelVisible={isPanelVisible}
                      />
                      <span
                        className={`mt-1.5 text-[11px] font-medium leading-tight truncate w-full px-0.5 ${
                          isSelected ? 'text-[#BAE6FD]' : 'text-slate-100'
                        }`}
                      >
                        {filter.name}
                      </span>
                      <span className="text-[10px] text-slate-400 truncate w-full px-0.5 mt-0.5">
                        {categoryTitle}
                      </span>
                    </button>
                  );
                })}
              </ToolGifGrid>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
