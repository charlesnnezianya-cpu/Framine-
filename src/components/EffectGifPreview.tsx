import React from 'react';
import { Sparkles } from 'lucide-react';
import { EffectCategoryId } from '../data/effectsCatalog';
import { AnimatedToolGifFrame } from './ToolGifGrid';

interface EffectGifPreviewProps {
  effectId: string;
  categoryId: EffectCategoryId;
  gifSrc: string;
  name: string;
  isPanelVisible?: boolean;
}

export const EffectGifPreview: React.FC<EffectGifPreviewProps> = ({
  gifSrc,
  name,
}) => (
  <AnimatedToolGifFrame
    gifSrc={gifSrc}
    alt={`${name} effect preview`}
    fallbackIcon={<Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />}
    fallbackLabel={name}
  />
);
