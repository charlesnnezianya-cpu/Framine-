import React, { useEffect, useRef, useState } from 'react';

export const TOOL_GIF_GRID_CLASS = 'grid grid-cols-4 gap-2 w-full';

export function toolGifCardClassName(isSelected: boolean): string {
  return `group flex flex-col w-full min-w-0 overflow-hidden p-1.5 rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8] ${
    isSelected
      ? 'bg-[#0F1B2D] border-[#38BDF8] ring-1 ring-[#38BDF8]/50 shadow-sm'
      : 'bg-[#0D121B] hover:bg-[#131B2A] border-[#1A2230] hover:border-[#38BDF8]/50'
  }`;
}

interface ToolGifGridProps {
  children: React.ReactNode;
  className?: string;
}

export const ToolGifGrid: React.FC<ToolGifGridProps> = ({ children, className = '' }) => {
  return (
    <div className={className ? `${TOOL_GIF_GRID_CLASS} ${className}` : TOOL_GIF_GRID_CLASS}>
      {children}
    </div>
  );
};

interface AnimatedToolGifFrameProps {
  gifSrc: string;
  alt: string;
  fallbackIcon: React.ReactNode;
  fallbackLabel: string;
}

/**
 * Shared 16:9 animated GIF thumbnail frame used across Cut, Adjust, Effects, Filters,
 * Background, and Enhance tool grids. Always renders the original animated GIF directly
 * without replacing src with static posters or restarting playback on scroll/updates.
 */
export const AnimatedToolGifFrame: React.FC<AnimatedToolGifFrameProps> = ({
  gifSrc,
  alt,
  fallbackIcon,
  fallbackLabel,
}) => {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [gifSrc]);

  return (
    <div className="w-full aspect-video rounded bg-[#05070B] border border-[#1B2434] overflow-hidden relative flex items-center justify-center shrink-0">
      {!loaded && !errored && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#090D15] flex items-center justify-center"
        >
          <div className="w-6 h-6 rounded bg-[#101724] border border-[#1E2B40] flex items-center justify-center opacity-70">
            {fallbackIcon}
          </div>
        </div>
      )}

      {errored ? (
        <div className="w-full h-full bg-[#070A10] flex flex-col items-center justify-center gap-1 p-1.5 text-center">
          {fallbackIcon}
          <span className="text-[9px] text-slate-400 leading-tight line-clamp-2">
            {fallbackLabel}
          </span>
        </div>
      ) : (
        <img
          ref={imgRef}
          src={gifSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onLoad={() => {
            setLoaded(true);
            setErrored(false);
          }}
          onError={() => {
            setErrored(true);
            setLoaded(true);
          }}
          className={`w-full h-full object-contain block transition-opacity duration-150 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};
