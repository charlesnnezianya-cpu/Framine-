import React from 'react';
import {
  Copy,
  Crop,
  PauseCircle,
  RotateCw,
  ScissorsLineDashed,
  SlidersHorizontal,
  Undo2,
} from 'lucide-react';
import { AnimatedToolGifFrame } from './ToolGifGrid';

export type CutToolId =
  | 'trim'
  | 'crop'
  | 'ripple-delete'
  | 'duplicate'
  | 'reverse'
  | 'freeze-frame'
  | 'rotate-flip';

interface CutToolGifPreviewProps {
  toolId: CutToolId;
  gifSrc: string;
  label: string;
  isPanelVisible?: boolean;
}

const FALLBACK_ICON_MAP: Record<CutToolId, React.ReactNode> = {
  trim: <SlidersHorizontal className="w-4 h-4 text-[#38BDF8]" />,
  crop: <Crop className="w-4 h-4 text-[#38BDF8]" />,
  'ripple-delete': <ScissorsLineDashed className="w-4 h-4 text-[#38BDF8]" />,
  duplicate: <Copy className="w-4 h-4 text-[#38BDF8]" />,
  reverse: <Undo2 className="w-4 h-4 text-[#38BDF8]" />,
  'freeze-frame': <PauseCircle className="w-4 h-4 text-[#38BDF8]" />,
  'rotate-flip': <RotateCw className="w-4 h-4 text-[#38BDF8]" />,
};

export const CutToolGifPreview: React.FC<CutToolGifPreviewProps> = ({
  toolId,
  gifSrc,
  label,
}) => (
  <AnimatedToolGifFrame
    gifSrc={gifSrc}
    alt={`${label} tool demonstration`}
    fallbackIcon={FALLBACK_ICON_MAP[toolId]}
    fallbackLabel={label}
  />
);
