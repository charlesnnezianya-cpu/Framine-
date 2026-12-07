import React, { useEffect, useMemo, useRef, useState } from 'react';
import framineLogoAsset from '../assets/images/framine_studio_emblem_1796651114267.jpg';

export type ConstructionPhase =
  | 'darkness'
  | 'wireframe'
  | 'transform3d'
  | 'wordmark'
  | 'sweep'
  | 'settled';

interface FramineLogoConstructionProps {
  /** Incremented to replay the full 5-scene sequence from Scene 1 */
  playKey: number;
  /** True once animation completes, is skipped, or reduced-motion is preferred */
  isSettled: boolean;
  /** Called automatically when Scene 5 finishes or user skips */
  onComplete: () => void;
  /** Reports active phase for subtle UI coordination */
  onPhaseChange?: (phase: ConstructionPhase) => void;
}

interface LightParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
}

// Total sequence timing in milliseconds:
// Scene 1 (Darkness & anticipation):      0    -> 950ms
// Scene 2 (Beam wireframe construction):  950  -> 3050ms
// Scene 3 (3D surface transformation):    2850 -> 4250ms
// Scene 4 (FRAMINE & STUDIO wordmark):    4050 -> 5150ms
// Scene 5 (Light sweep & tagline hold):   5050 -> 6450ms -> settled
const TOTAL_SEQUENCE_MS = 6450;

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuart(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

/**
 * Exact SVG paths calibrated 1:1 to the 1024x1024 official FRAMINE STUDIO logo asset
 * (/src/assets/images/framine_studio_emblem_1796651114267.jpg).
 * ViewBox: 0 0 1024 1024.
 */
const EMBLEM_PATHS = {
  // Primary F outer perimeter
  fOuter: 'M 336 200 L 700 200 L 637 276 L 432 276 L 432 598 L 350 676 L 336 668 Z',
  // Inner precision bevel of the F
  fInnerBevel: 'M 351 215 L 676 215 L 626 262 L 418 262 L 418 591 L 351 655 Z',
  // F middle bridge connecting spine into play triangle
  fMidBridge: 'M 418 368 L 496 368 L 496 474 L 418 474',
  // Play button triangle outer perimeter
  playOuter: 'M 495 300 L 735 444 L 495 588 Z',
  // Play button inner glass bevel
  playInnerBevel: 'M 510 325 L 710 444 L 510 563 Z',
  // Play button upper glossy facet
  playSpecular: 'M 513 331 L 697 441 L 513 444 Z',
  // Wrapping cinematic filmstrip top-right orbital curl
  filmTopArcOuter: 'M 684 178 C 756 196, 804 248, 804 304 C 804 342, 756 374, 676 398',
  filmTopArcInner: 'M 678 196 C 738 214, 774 256, 772 300 C 770 330, 728 356, 650 378',
  // Wrapping cinematic filmstrip diagonal front sweep across stem & lower left loop
  filmFrontTop: 'M 494 404 C 368 424, 240 448, 214 504 C 194 548, 232 608, 336 632',
  filmFrontBottom: 'M 494 486 C 378 504, 286 520, 268 552 C 254 576, 282 606, 336 618',
};

const SPROCKET_MARKS: Array<{ x: number; y: number; rot: number }> = [
  { x: 228, y: 504, rot: -32 },
  { x: 254, y: 478, rot: -26 },
  { x: 288, y: 458, rot: -21 },
  { x: 326, y: 444, rot: -17 },
  { x: 368, y: 432, rot: -14 },
  { x: 412, y: 424, rot: -12 },
  { x: 454, y: 416, rot: -10 },
  { x: 242, y: 562, rot: 22 },
  { x: 274, y: 590, rot: 18 },
  { x: 312, y: 608, rot: 14 },
  { x: 734, y: 204, rot: 34 },
  { x: 766, y: 234, rot: 48 },
  { x: 786, y: 272, rot: 68 },
  { x: 784, y: 314, rot: 112 },
];

export const FramineLogoConstruction: React.FC<FramineLogoConstructionProps> = ({
  playKey,
  isSettled,
  onComplete,
  onPhaseChange,
}) => {
  const particleCanvasRef = useRef<HTMLCanvasElement>(null);
  const completedRef = useRef(false);
  const lastPhaseRef = useRef<ConstructionPhase>('darkness');

  const [elapsedMs, setElapsedMs] = useState<number>(() => (isSettled ? TOTAL_SEQUENCE_MS : 0));

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    []
  );

  // Sync immediate completion for reduced-motion or already-settled state
  useEffect(() => {
    if (prefersReducedMotion && !completedRef.current) {
      completedRef.current = true;
      setElapsedMs(TOTAL_SEQUENCE_MS);
      onPhaseChange?.('settled');
      onComplete();
    }
  }, [prefersReducedMotion, onComplete, onPhaseChange]);

  // Reset & run deterministic rAF choreography whenever playKey changes
  useEffect(() => {
    if (prefersReducedMotion || isSettled) {
      setElapsedMs(TOTAL_SEQUENCE_MS);
      completedRef.current = true;
      return;
    }

    completedRef.current = false;
    lastPhaseRef.current = 'darkness';
    onPhaseChange?.('darkness');
    setElapsedMs(0);

    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const nextElapsed = Math.min(TOTAL_SEQUENCE_MS, now - startTime);
      setElapsedMs(nextElapsed);

      const nextPhase: ConstructionPhase =
        nextElapsed < 950
          ? 'darkness'
          : nextElapsed < 2850
          ? 'wireframe'
          : nextElapsed < 4050
          ? 'transform3d'
          : nextElapsed < 5050
          ? 'wordmark'
          : nextElapsed < TOTAL_SEQUENCE_MS
          ? 'sweep'
          : 'settled';

      if (nextPhase !== lastPhaseRef.current) {
        lastPhaseRef.current = nextPhase;
        onPhaseChange?.(nextPhase);
      }

      if (nextElapsed >= TOTAL_SEQUENCE_MS) {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    // Failsafe guarantee so animation never gets stuck on throttled background tabs
    const failsafe = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        setElapsedMs(TOTAL_SEQUENCE_MS);
        onPhaseChange?.('settled');
        onComplete();
      }
    }, TOTAL_SEQUENCE_MS + 450);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(failsafe);
    };
  }, [playKey, prefersReducedMotion, isSettled, onComplete, onPhaseChange]);

  // Subtle GPU-light electric-blue particle atmosphere canvas (Scene 1 -> Settled)
  useEffect(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas || prefersReducedMotion) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 560;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const particles: LightParticle[] = Array.from({ length: 34 }, (_, idx) => {
      const angle = (idx / 34) * Math.PI * 2;
      const dist = 60 + (idx % 5) * 38;
      return {
        x: size / 2 + Math.cos(angle) * dist,
        y: size * 0.43 + Math.sin(angle) * dist * 0.72,
        vx: (Math.cos(angle + 1.2) * 0.14),
        vy: -0.12 - (idx % 4) * 0.06,
        radius: 0.9 + (idx % 3) * 0.55,
        alpha: 0.25 + (idx % 5) * 0.12,
        phase: idx * 0.7,
      };
    });

    let rafId = 0;
    let lastNow = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      ctx.clearRect(0, 0, size, size);

      for (const p of particles) {
        p.x += p.vx * dt * 32;
        p.y += p.vy * dt * 32;
        p.phase += dt * 1.8;

        if (p.y < 36) {
          p.y = size * 0.72;
          p.x = size / 2 + Math.sin(p.phase) * 165;
        }
        if (p.x < 30 || p.x > size - 30) {
          p.vx *= -1;
        }

        const pulse = 0.45 + 0.55 * Math.sin(p.phase);
        const a = p.alpha * pulse;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 195, 255, ${a.toFixed(3)})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [prefersReducedMotion]);

  // Compute exact normalized progress per scene
  const t = isSettled ? TOTAL_SEQUENCE_MS : elapsedMs;

  // Scene 1: Atmospheric blue glow fades in softly from pure black
  const ambientGlow = easeOutCubic((t - 150) / 1100);
  const particleOpacity = clamp01((t - 250) / 800) * (isSettled ? 0.35 : 0.85);

  // Scene 2: Progressive laser-beam drawing of the exact FRAMINE emblem sections
  const drawFOuter = easeInOutQuart((t - 950) / 900);
  const drawFInner = easeInOutQuart((t - 1400) / 750);
  const drawPlay = easeInOutQuart((t - 1750) / 800);
  const drawFilm = easeInOutQuart((t - 2150) / 900);
  const drawSprockets = easeOutCubic((t - 2550) / 500);

  // Beam highlight fades naturally once 3D metallic forms take over
  const wireframeFadeOut = 1 - easeInOutQuart((t - 3450) / 800);

  // Scene 3: 3D metallic fill & real official emblem reveal
  const mesh3DFill = easeInOutQuart((t - 2850) / 850);
  const officialEmblemOpacity = easeInOutQuart((t - 3200) / 1000);

  // Scene 4: FRAMINE metallic silver & STUDIO blue wordmark reveal (from official asset)
  const framineWordmarkProgress = easeInOutQuart((t - 4050) / 680);
  const studioWordmarkProgress = easeInOutQuart((t - 4450) / 600);

  // Scene 5: Controlled diagonal blue light sweep across completed logo + tagline reveal
  const sweepProgress = clamp01((t - 5050) / 950);
  const sweepActive = sweepProgress > 0 && sweepProgress < 1;
  const taglineOpacity = easeOutCubic((t - 5400) / 650);

  // Calculate stroke-dashoffset lengths safely using pathLength={1}
  const fOuterDashOffset = 1 - drawFOuter;
  const fInnerDashOffset = 1 - drawFInner;
  const playDashOffset = 1 - drawPlay;
  const filmDashOffset = 1 - drawFilm;

  return (
    <div className="relative flex flex-col items-center justify-center select-none w-full">
      {/* Aspect-locked Logo Stage prevents any layout shift during construction */}
      <div
        className={`relative w-[290px] sm:w-[370px] md:w-[420px] aspect-square transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isSettled ? 'scale-[0.94] sm:scale-[0.96]' : 'scale-100'
        }`}
      >
        {/* Scene 1: Deep Black + Controlled Electric-Blue Atmospheric Lighting */}
        <div
          style={{
            opacity: isSettled ? 0.72 : ambientGlow,
            background:
              'radial-gradient(circle at 50% 42%, rgba(29, 155, 240, 0.24) 0%, rgba(12, 74, 138, 0.11) 36%, rgba(0, 0, 0, 0) 68%)',
          }}
          className="absolute inset-0 pointer-events-none transition-opacity duration-500"
        />

        {/* Scene 1->5: Subtle Electric-Blue Micro-Particles */}
        {!prefersReducedMotion && (
          <canvas
            ref={particleCanvasRef}
            style={{ opacity: particleOpacity }}
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          />
        )}

        {/* Scene 3 & 4: Official FRAMINE STUDIO Logo Asset (Emblem + FRAMINE + STUDIO masked progressively) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            WebkitMaskImage:
              'radial-gradient(circle at 50% 49%, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 94%)',
            maskImage:
              'radial-gradient(circle at 50% 49%, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 94%)',
          }}
        >
          {/* Official Emblem Layer (y = 0%..69.5%) */}
          <img
            src={framineLogoAsset}
            alt="FRAMINE STUDIO official 3D emblem"
            referrerPolicy="no-referrer"
            style={{
              opacity: isSettled ? 1 : officialEmblemOpacity,
              clipPath: 'inset(0% 0% 30.5% 0%)',
              filter: isSettled
                ? 'contrast(1.04) brightness(1.02)'
                : `contrast(1.04) brightness(${0.88 + 0.16 * officialEmblemOpacity})`,
            }}
            className="absolute inset-0 w-full h-full object-contain mix-blend-screen"
          />

          {/* Scene 4 Layer A: Official FRAMINE Metallic Silver Wordmark (y = 70%..81.5%) */}
          <img
            src={framineLogoAsset}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            style={{
              opacity: isSettled ? 1 : clamp01(framineWordmarkProgress * 1.35),
              clipPath: isSettled
                ? 'inset(70% 0% 18.5% 0%)'
                : `inset(70% ${(1 - framineWordmarkProgress) * 50}% 18.5% ${
                    (1 - framineWordmarkProgress) * 50
                  }%)`,
            }}
            className="absolute inset-0 w-full h-full object-contain mix-blend-screen"
          />

          {/* Scene 4 Layer B: Official STUDIO Spaced Blue Wordmark (y = 81.5%..92%) */}
          <img
            src={framineLogoAsset}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            style={{
              opacity: isSettled ? 1 : clamp01(studioWordmarkProgress * 1.35),
              clipPath: isSettled
                ? 'inset(81.5% 0% 8% 0%)'
                : `inset(81.5% ${(1 - studioWordmarkProgress) * 46}% 8% ${
                    (1 - studioWordmarkProgress) * 46
                  }%)`,
            }}
            className="absolute inset-0 w-full h-full object-contain mix-blend-screen"
          />
        </div>

        {/* Scene 2 & 3: Precision SVG Wireframe Beam + 3D Facet Materialization aligned 1:1 to Official Asset */}
        <svg
          viewBox="0 0 1024 1024"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ opacity: isSettled ? 0 : wireframeFadeOut }}
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="beamBlueGrad" x1="220" y1="180" x2="780" y2="680" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="45%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#1D9BF0" />
            </linearGradient>
            <linearGradient id="mesh3dBlue" x1="330" y1="200" x2="720" y2="660" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.88" />
              <stop offset="40%" stopColor="#1D9BF0" stopOpacity="0.82" />
              <stop offset="85%" stopColor="#0369A1" stopOpacity="0.86" />
              <stop offset="100%" stopColor="#082F49" stopOpacity="0.92" />
            </linearGradient>
            <linearGradient id="mesh3dFilm" x1="210" y1="540" x2="800" y2="260" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0F172A" stopOpacity="0.92" />
              <stop offset="50%" stopColor="#334155" stopOpacity="0.86" />
              <stop offset="100%" stopColor="#090D16" stopOpacity="0.95" />
            </linearGradient>
            <filter id="beamBloom" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Scene 3: 3D Shaded Interior Volumes Materializing Under Wireframe */}
          <g style={{ opacity: mesh3DFill }}>
            <path d={EMBLEM_PATHS.fOuter} fill="url(#mesh3dBlue)" />
            <path
              d={EMBLEM_PATHS.filmTopArcOuter + ' L 650 378 ' + EMBLEM_PATHS.filmTopArcInner}
              fill="url(#mesh3dFilm)"
            />
            <path
              d="M 494 404 C 368 424, 240 448, 214 504 C 194 548, 232 608, 336 632 L 336 618 C 282 606, 254 576, 268 552 C 286 520, 378 504, 494 486 Z"
              fill="url(#mesh3dFilm)"
            />
            <path d={EMBLEM_PATHS.playOuter} fill="url(#mesh3dBlue)" />
            <path d={EMBLEM_PATHS.playSpecular} fill="#E0F2FE" opacity="0.28" />
          </g>

          {/* Scene 2: Electric-Blue Precision Beam Outlines */}
          <g filter="url(#beamBloom)">
            {/* F Outer Frame */}
            <path
              d={EMBLEM_PATHS.fOuter}
              pathLength={1}
              stroke="url(#beamBlueGrad)"
              strokeWidth="4.5"
              strokeLinejoin="round"
              strokeDasharray="1"
              strokeDashoffset={fOuterDashOffset}
            />
            {/* F Inner Bevel & Bridge */}
            <path
              d={EMBLEM_PATHS.fInnerBevel}
              pathLength={1}
              stroke="#BAE6FD"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeDasharray="1"
              strokeDashoffset={fInnerDashOffset}
              opacity="0.9"
            />
            <path
              d={EMBLEM_PATHS.fMidBridge}
              pathLength={1}
              stroke="#7DD3FC"
              strokeWidth="3"
              strokeDasharray="1"
              strokeDashoffset={fInnerDashOffset}
            />

            {/* Play Button Triangle + Inner Glass Bevel */}
            <path
              d={EMBLEM_PATHS.playOuter}
              pathLength={1}
              stroke="url(#beamBlueGrad)"
              strokeWidth="4.5"
              strokeLinejoin="round"
              strokeDasharray="1"
              strokeDashoffset={playDashOffset}
            />
            <path
              d={EMBLEM_PATHS.playInnerBevel}
              pathLength={1}
              stroke="#E0F2FE"
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeDasharray="1"
              strokeDashoffset={playDashOffset}
              opacity="0.88"
            />

            {/* Cinematic Filmstrip Ribbons */}
            <path
              d={EMBLEM_PATHS.filmTopArcOuter}
              pathLength={1}
              stroke="#93C5FD"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray="1"
              strokeDashoffset={filmDashOffset}
            />
            <path
              d={EMBLEM_PATHS.filmTopArcInner}
              pathLength={1}
              stroke="#64748B"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="1"
              strokeDashoffset={filmDashOffset}
            />
            <path
              d={EMBLEM_PATHS.filmFrontTop}
              pathLength={1}
              stroke="#CBD5E1"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray="1"
              strokeDashoffset={filmDashOffset}
            />
            <path
              d={EMBLEM_PATHS.filmFrontBottom}
              pathLength={1}
              stroke="#93C5FD"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray="1"
              strokeDashoffset={filmDashOffset}
            />

            {/* Filmstrip Sprockets */}
            <g style={{ opacity: drawSprockets }}>
              {SPROCKET_MARKS.map((sp, i) => (
                <rect
                  key={i}
                  x={sp.x}
                  y={sp.y}
                  width="12"
                  height="9"
                  rx="2"
                  fill="#E2E8F0"
                  opacity="0.8"
                  transform={`rotate(${sp.rot} ${sp.x} ${sp.y})`}
                />
              ))}
            </g>
          </g>

          {/* Scene 4: Horizontal Light-Beam Edge Scan over FRAMINE Wordmark */}
          {t >= 4000 && t < 5050 && (
            <g opacity={Math.sin(clamp01((t - 4000) / 1000) * Math.PI)}>
              <line
                x1={512 - framineWordmarkProgress * 355}
                y1="768"
                x2={512 + framineWordmarkProgress * 355}
                y2="768"
                stroke="#7DD3FC"
                strokeWidth="3"
                opacity="0.55"
              />
            </g>
          )}
        </svg>

        {/* Scene 5: Controlled Specular Blue Light Sweep across Finished Logo */}
        {sweepActive && (
          <div
            className="absolute inset-0 pointer-events-none overflow-hidden"
            style={{
              WebkitMaskImage:
                'radial-gradient(circle at 50% 48%, rgba(0,0,0,1) 46%, rgba(0,0,0,0) 76%)',
              maskImage:
                'radial-gradient(circle at 50% 48%, rgba(0,0,0,1) 46%, rgba(0,0,0,0) 76%)',
            }}
          >
            <div
              style={{
                transform: `translateX(${-120 + sweepProgress * 260}%) skewX(-22deg)`,
                background:
                  'linear-gradient(90deg, rgba(56,189,248,0) 0%, rgba(56,189,248,0.28) 42%, rgba(224,242,254,0.68) 50%, rgba(56,189,248,0.28) 58%, rgba(56,189,248,0) 100%)',
              }}
              className="absolute inset-y-0 w-1/2 mix-blend-screen"
            />
          </div>
        )}
      </div>

      {/* Scene 5: Signature Brand Tagline */}
      <div
        style={{
          opacity: isSettled ? 1 : taglineOpacity,
          transform: isSettled
            ? 'translateY(0px)'
            : `translateY(${(1 - taglineOpacity) * 8}px)`,
        }}
        className="-mt-3 sm:-mt-4 text-center transition-[opacity,transform] duration-500"
      >
        <p className="text-[11px] sm:text-xs font-semibold tracking-[0.34em] text-[#BAE6FD] font-[var(--font-display)] uppercase">
          CREATE BEYOND THE FRAME.
        </p>
      </div>
    </div>
  );
};
