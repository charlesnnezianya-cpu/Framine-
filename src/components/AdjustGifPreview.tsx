import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  CircleDot,
  Contrast,
  Droplets,
  Moon,
  Palette,
  Rainbow,
  Sliders,
  Sparkles,
  Sun,
  SunMedium,
  Thermometer,
  Triangle,
} from 'lucide-react';
import { AdjustToolId } from '../data/adjustCatalog';

interface AdjustGifPreviewProps {
  toolId: AdjustToolId;
  gifSrc: string;
  label: string;
  isPanelVisible: boolean;
}

const FALLBACK_ICON_MAP: Record<AdjustToolId, React.ReactNode> = {
  brightness: <Sun className="w-5 h-5 text-[#38BDF8]" />,
  contrast: <Contrast className="w-5 h-5 text-[#38BDF8]" />,
  exposure: <SunMedium className="w-5 h-5 text-[#38BDF8]" />,
  hue: <Rainbow className="w-5 h-5 text-[#38BDF8]" />,
  saturation: <Droplets className="w-5 h-5 text-[#38BDF8]" />,
  'hsl-adjustment': <Palette className="w-5 h-5 text-[#38BDF8]" />,
  'color-curves': <Activity className="w-5 h-5 text-[#38BDF8]" />,
  highlights: <Sparkles className="w-5 h-5 text-[#38BDF8]" />,
  shadows: <Moon className="w-5 h-5 text-[#38BDF8]" />,
  temperature: <Thermometer className="w-5 h-5 text-[#38BDF8]" />,
  tint: <Sliders className="w-5 h-5 text-[#38BDF8]" />,
  vignette: <CircleDot className="w-5 h-5 text-[#38BDF8]" />,
  sharpness: <Triangle className="w-5 h-5 text-[#38BDF8]" />,
};

export const AdjustGifPreview: React.FC<AdjustGifPreviewProps> = ({
  toolId,
  gifSrc,
  label,
  isPanelVisible,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(
    typeof document !== 'undefined' ? document.visibilityState !== 'hidden' : true
  );
  const [staticPosterUrl, setStaticPosterUrl] = useState<string | null>(null);

  useEffect(() => {
    const onVisibility = () => {
      setDocVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const shouldAnimate = isPanelVisible && inView && docVisible;

  const handleLoad = () => {
    setLoaded(true);
    setErrored(false);
    const img = imgRef.current;
    if (img && !staticPosterUrl && img.naturalWidth > 0 && img.naturalHeight > 0) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          setStaticPosterUrl(canvas.toDataURL('image/jpeg', 0.82));
        }
      } catch {
        // Fallback smoothly if canvas capture is restricted
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="w-full aspect-video rounded-md bg-[#05070B] border border-[#1B2434] overflow-hidden relative flex items-center justify-center"
    >
      {!loaded && !errored && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#090D15] flex flex-col items-center justify-center gap-1.5"
        >
          <div className="w-7 h-7 rounded-md bg-[#101724] border border-[#1E2B40] flex items-center justify-center opacity-70">
            {FALLBACK_ICON_MAP[toolId]}
          </div>
          <div className="w-14 h-1 rounded-full bg-[#151E2E] overflow-hidden">
            <div className="w-1/2 h-full bg-[#38BDF8]/40 rounded-full" />
          </div>
        </div>
      )}

      {errored ? (
        <div className="w-full h-full bg-[#070A10] flex flex-col items-center justify-center gap-1.5 p-2">
          <div className="w-8 h-8 rounded-lg bg-[#0F1724] border border-[#22324B] flex items-center justify-center">
            {FALLBACK_ICON_MAP[toolId]}
          </div>
          <span className="text-[10px] font-mono text-slate-400 truncate max-w-full">
            {label}
          </span>
        </div>
      ) : (
        <img
          ref={imgRef}
          src={shouldAnimate || !staticPosterUrl ? gifSrc : staticPosterUrl}
          alt={`${label} adjustment demonstration`}
          loading="lazy"
          decoding="async"
          onLoad={handleLoad}
          onError={() => {
            setErrored(true);
            setLoaded(true);
          }}
          className={`w-full h-full object-cover block transition-opacity duration-200 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};
