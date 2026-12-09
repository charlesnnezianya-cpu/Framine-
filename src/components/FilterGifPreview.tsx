import React from 'react';
import { Palette } from 'lucide-react';
import { FilterCategoryId } from '../data/filtersCatalog';
import { AnimatedToolGifFrame } from './ToolGifGrid';

interface FilterGifPreviewProps {
  filterId: string;
  categoryId: FilterCategoryId;
  gifSrc: string;
  name: string;
  isPanelVisible?: boolean;
}

export const FilterGifPreview: React.FC<FilterGifPreviewProps> = ({
  gifSrc,
  name,
}) => (
  <AnimatedToolGifFrame
    gifSrc={gifSrc}
    alt={`${name} filter preview`}
    fallbackIcon={<Palette className="w-3.5 h-3.5 text-[#38BDF8]" />}
    fallbackLabel={name}
  />
);
