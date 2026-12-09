import React from 'react';
import { Zap } from 'lucide-react';
import { AnimatedToolGifFrame } from './ToolGifGrid';

interface EnhanceGifPreviewProps {
  toolId: string;
  gifSrc: string;
  name: string;
  isPanelVisible?: boolean;
}

export const EnhanceGifPreview: React.FC<EnhanceGifPreviewProps> = ({
  gifSrc,
  name,
}) => (
  <AnimatedToolGifFrame
    gifSrc={gifSrc}
    alt={`${name} enhance preview`}
    fallbackIcon={<Zap className="w-3.5 h-3.5 text-[#38BDF8]" />}
    fallbackLabel={name}
  />
);
