import React, { useState } from 'react';
import framineLogoAsset from '../assets/images/framine_studio_emblem_1796651114267.jpg';

interface FramineEmblemSvgProps {
  className?: string;
}

/**
 * Custom glossy electric-blue 3D F-play emblem wrapped with a metallic-silver & obsidian filmstrip.
 */
export const FramineEmblemSvg: React.FC<FramineEmblemSvgProps> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="framineGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#1D9BF0" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#05070B" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="framineBlueBody" x1="12" y1="8" x2="50" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#7DD3FC" />
        <stop offset="35%" stopColor="#1D9BF0" />
        <stop offset="75%" stopColor="#0369A1" />
        <stop offset="100%" stopColor="#082F49" />
      </linearGradient>
      <linearGradient id="framineBlueBevel" x1="16" y1="10" x2="52" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#BAE6FD" />
        <stop offset="50%" stopColor="#38BDF8" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
      <linearGradient id="framineFilmStrip" x1="6" y1="42" x2="58" y2="18" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0B0F17" />
        <stop offset="45%" stopColor="#1E293B" />
        <stop offset="75%" stopColor="#64748B" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>
      <linearGradient id="framineSilverEdge" x1="6" y1="44" x2="58" y2="16" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#475569" />
        <stop offset="50%" stopColor="#E2E8F0" />
        <stop offset="100%" stopColor="#64748B" />
      </linearGradient>
    </defs>

    {/* Subtle controlled blue ambient glow */}
    <circle cx="32" cy="32" r="30" fill="url(#framineGlow)" />

    {/* Back loop of wrapping filmstrip */}
    <path
      d="M45 14C52 13 57 17 55 24C53 31 40 38 24 43"
      stroke="url(#framineSilverEdge)"
      strokeWidth="6"
      strokeLinecap="round"
      opacity="0.45"
    />

    {/* F-shaped glossy electric-blue 3D spine & top bar */}
    <path
      d="M19 12H46L41 21H27V28H36V36H27V51L19 55V12Z"
      fill="url(#framineBlueBody)"
      stroke="url(#framineBlueBevel)"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />

    {/* Integrated forward play-triangle */}
    <path
      d="M32 23L51 34L32 45V23Z"
      fill="url(#framineBlueBody)"
      stroke="#BAE6FD"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Specular glass reflection across play-triangle */}
    <path
      d="M33.5 25.5L47.5 33.8L33.5 34.5V25.5Z"
      fill="#E0F2FE"
      opacity="0.32"
    />

    {/* Front diagonal wrapping cinematic filmstrip */}
    <path
      d="M9 43C15 35 31 28 53 21L56 29C35 36 19 42 13 50L9 43Z"
      fill="url(#framineFilmStrip)"
      stroke="url(#framineSilverEdge)"
      strokeWidth="1.2"
    />
    {/* Filmstrip sprocket perforations */}
    <g fill="#CBD5E1" opacity="0.85">
      <rect x="14" y="42.5" width="2.2" height="1.5" rx="0.4" transform="rotate(-24 14 42.5)" />
      <rect x="20" y="39.5" width="2.2" height="1.5" rx="0.4" transform="rotate(-22 20 39.5)" />
      <rect x="26" y="36.8" width="2.2" height="1.5" rx="0.4" transform="rotate(-20 26 36.8)" />
      <rect x="33" y="34" width="2.2" height="1.5" rx="0.4" transform="rotate(-19 33 34)" />
      <rect x="40" y="31.2" width="2.2" height="1.5" rx="0.4" transform="rotate(-18 40 31.2)" />
      <rect x="47" y="28.6" width="2.2" height="1.5" rx="0.4" transform="rotate(-17 47 28.6)" />
    </g>
  </svg>
);

interface FramineHeaderBrandProps {
  compact?: boolean;
}

export const FramineHeaderBrand: React.FC<FramineHeaderBrandProps> = ({ compact = false }) => (
  <div className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 select-none">
    <FramineEmblemSvg className={compact ? 'w-7 h-7 shrink-0' : 'w-7 h-7 shrink-0'} />
    <div className="flex flex-col leading-none">
      <span className="text-[13px] sm:text-[14px] font-bold tracking-[0.14em] bg-gradient-to-b from-white via-[#CBD5E1] to-[#94A3B8] bg-clip-text text-transparent font-[var(--font-display)]">
        FRAMINE
      </span>
      <span className="text-[8px] font-semibold tracking-[0.44em] text-[#38BDF8] mt-0.5 pl-[1px]">
        STUDIO
      </span>
    </div>
  </div>
);

export const FramineShowcaseBadge: React.FC<{ subtitle?: string }> = ({ subtitle }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex flex-col items-center text-center select-none">
      {!imgFailed ? (
        <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-xl overflow-hidden bg-black border border-[#1E2634]">
          <img
            src={framineLogoAsset}
            alt="FRAMINE STUDIO Official Emblem"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover mix-blend-screen"
          />
        </div>
      ) : (
        <div className="flex flex-col items-center p-4 rounded-2xl bg-black border border-[#1B2638]">
          <FramineEmblemSvg className="w-20 h-20" />
          <div className="mt-2 text-lg font-bold tracking-[0.14em] bg-gradient-to-b from-white via-[#CBD5E1] to-[#94A3B8] bg-clip-text text-transparent font-[var(--font-display)]">
            FRAMINE
          </div>
          <div className="text-[10px] font-semibold tracking-[0.46em] text-[#38BDF8] mt-0.5">
            STUDIO
          </div>
        </div>
      )}
      {subtitle && (
        <p className="text-xs text-slate-400 mt-3 max-w-xs leading-relaxed">{subtitle}</p>
      )}
    </div>
  );
};
