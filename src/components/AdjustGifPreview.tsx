import React from 'react';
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
import { AnimatedToolGifFrame } from './ToolGifGrid';

interface AdjustGifPreviewProps {
  toolId: AdjustToolId;
  gifSrc: string;
  label: string;
  isPanelVisible?: boolean;
}

const FALLBACK_ICON_MAP: Record<AdjustToolId, React.ReactNode> = {
  brightness: <Sun className="w-4 h-4 text-[#38BDF8]" />,
  contrast: <Contrast className="w-4 h-4 text-[#38BDF8]" />,
  exposure: <SunMedium className="w-4 h-4 text-[#38BDF8]" />,
  hue: <Rainbow className="w-4 h-4 text-[#38BDF8]" />,
  saturation: <Droplets className="w-4 h-4 text-[#38BDF8]" />,
  'hsl-adjustment': <Palette className="w-4 h-4 text-[#38BDF8]" />,
  'color-curves': <Activity className="w-4 h-4 text-[#38BDF8]" />,
  highlights: <Sparkles className="w-4 h-4 text-[#38BDF8]" />,
  shadows: <Moon className="w-4 h-4 text-[#38BDF8]" />,
  temperature: <Thermometer className="w-4 h-4 text-[#38BDF8]" />,
  tint: <Sliders className="w-4 h-4 text-[#38BDF8]" />,
  vignette: <CircleDot className="w-4 h-4 text-[#38BDF8]" />,
  sharpness: <Triangle className="w-4 h-4 text-[#38BDF8]" />,
};

export const AdjustGifPreview: React.FC<AdjustGifPreviewProps> = ({
  toolId,
  gifSrc,
  label,
}) => (
  <AnimatedToolGifFrame
    gifSrc={gifSrc}
    alt={`${label} adjustment demonstration`}
    fallbackIcon={FALLBACK_ICON_MAP[toolId]}
    fallbackLabel={label}
  />
);
