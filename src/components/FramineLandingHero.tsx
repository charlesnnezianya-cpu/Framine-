import React, { useCallback, useState } from 'react';
import { Play } from 'lucide-react';
import {
  ConstructionPhase,
  FramineLogoConstruction,
} from './FramineLogoConstruction';

interface FramineLandingHeroProps {
  onLaunchStudio: () => void;
}

export const FramineLandingHero: React.FC<FramineLandingHeroProps> = ({
  onLaunchStudio,
}) => {
  const [playKey, setPlayKey] = useState(0);
  const [isSettled, setIsSettled] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
  const [, setPhase] = useState<ConstructionPhase>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 'settled'
      : 'darkness'
  );

  const handleComplete = useCallback(() => {
    setIsSettled(true);
    setPhase('settled');
  }, []);

  return (
    <div className="relative min-h-[100dvh] w-full bg-black text-[#E6ECF5] flex flex-col items-center justify-center px-5 py-12 overflow-x-hidden select-none">
      {/* Clean, premium black background with subtle electric-blue atmospheric lighting */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 55% at 50% 45%, rgba(29, 155, 240, 0.13) 0%, rgba(6, 26, 50, 0.05) 45%, rgba(0, 0, 0, 1) 85%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-xl mx-auto flex flex-col items-center justify-center">
        {/* Choreographed Construction Intro -> Finished Logo */}
        <FramineLogoConstruction
          playKey={playKey}
          isSettled={isSettled}
          onComplete={handleComplete}
          onPhaseChange={setPhase}
        />

        {/* Primary Bold Button: LAUNCH EDITING STUDIO */}
        <div
          className={`mt-8 sm:mt-10 flex flex-col items-center transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isSettled
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-4 pointer-events-none'
          }`}
          aria-hidden={!isSettled}
        >
          <button
            type="button"
            onClick={onLaunchStudio}
            tabIndex={isSettled ? 0 : -1}
            className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-xl bg-[#1D9BF0] hover:bg-[#38BDF8] text-[#040810] text-sm sm:text-base font-bold tracking-wide transition-all shadow-[0_0_35px_rgba(29,155,240,0.35)] hover:shadow-[0_0_45px_rgba(56,189,248,0.55)] whitespace-nowrap cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>LAUNCH EDITING STUDIO</span>
          </button>
        </div>
      </div>
    </div>
  );
};
