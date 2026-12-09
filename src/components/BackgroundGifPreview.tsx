import React from 'react';
import { UserCheck } from 'lucide-react';
import { BackgroundCategoryId } from '../data/backgroundCatalog';
import { AnimatedToolGifFrame } from './ToolGifGrid';

interface BackgroundGifPreviewProps {
  toolId: string;
  categoryId: BackgroundCategoryId;
  gifSrc: string;
  name: string;
  isPanelVisible?: boolean;
}

export const BackgroundGifPreview: React.FC<BackgroundGifPreviewProps> = ({
  gifSrc,
  name,
}) => (
  <AnimatedToolGifFrame
    gifSrc={gifSrc}
    alt={`${name} background preview`}
    fallbackIcon={<UserCheck className="w-3.5 h-3.5 text-[#38BDF8]" />}
    fallbackLabel={name}
  />
);
