import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { TransitionCategoryId } from '../data/transitionsCatalog';

interface TransitionGifPreviewProps {
  transitionId: string;
  categoryId: TransitionCategoryId;
  gifSrc: string;
  name: string;
  isPopupVisible: boolean;
}

export const TransitionGifPreview: React.FC<TransitionGifPreviewProps> = ({
  transitionId,
  categoryId,
  gifSrc,
  name,
  isPopupVisible,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const [hasEnteredViewport, setHasEnteredViewport] = useState(true);
  const [inView, setInView] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const [staticPosterUrl, setStaticPosterUrl] = useState<string | null>(null);
  const [docVisible, setDocVisible] = useState(
    typeof document !== 'undefined' ? document.visibilityState !== 'hidden' : true
  );

  useEffect(() => {
    setErrored(false);
    setStaticPosterUrl(null);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [gifSrc, transitionId, categoryId]);

  useEffect(() => {
    const onVisibility = () => {
      setDocVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setHasEnteredViewport(true);
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setHasEnteredViewport(true);
            setInView(true);
          } else {
            setInView(false);
          }
        }
      },
      { rootMargin: '120px 0px', threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [transitionId, categoryId]);

  const shouldAnimate = isPopupVisible && inView && docVisible;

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
          setStaticPosterUrl(canvas.toDataURL('image/jpeg', 0.78));
        }
      } catch {
        // Ignore if canvas capture is unavailable
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="w-full aspect-video rounded bg-[#05070B] border border-[#1B2434] overflow-hidden relative flex items-center justify-center shrink-0"
    >
      {!loaded && !errored && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#090D15] flex items-center justify-center"
        >
          <div className="w-5 h-5 rounded bg-[#101724] border border-[#1E2B40] flex items-center justify-center opacity-70">
            <Sparkles className="w-2.5 h-2.5 text-[#38BDF8]" />
          </div>
        </div>
      )}

      {errored ? (
        <div className="w-full h-full bg-[#070A10] flex flex-col items-center justify-center gap-1 p-1 text-center">
          <Sparkles className="w-3 h-3 text-[#38BDF8]" />
          <span className="text-[9px] text-slate-400 leading-tight line-clamp-2">
            {name}
          </span>
        </div>
      ) : hasEnteredViewport ? (
        <img
          ref={imgRef}
          src={shouldAnimate || !staticPosterUrl ? gifSrc : staticPosterUrl}
          alt={`${name} transition preview`}
          loading="lazy"
          decoding="async"
          onLoad={handleLoad}
          onError={() => {
            setErrored(true);
            setLoaded(true);
          }}
          className={`w-full h-full object-cover block transition-opacity duration-150 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : null}
    </div>
  );
};
